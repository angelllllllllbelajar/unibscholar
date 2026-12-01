"""Local demonstration server and reference HTTP adapter; use a production framework for deployment."""
import argparse
import json
import unicodedata
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from network_model import CollaborationModel, ValidationError

ROOT = Path(__file__).resolve().parent
ASSETS = {"/": ("index.html", "text/html"), "/app.js": ("app.js", "text/javascript"),
          "/style.css": ("style.css", "text/css"), "/logo-unib.png": ("logo-unib.png", "image/png")}
FILTERS = {"level", "year_from", "year_to", "kind", "topic", "sdg", "min_weight", "evidence_scope"}
INTEGERS = {"year_from", "year_to", "min_weight", "depth", "max_nodes"}

def _normalized_name_tokens(value):
    normalized = " ".join(unicodedata.normalize("NFKC", str(value or "")).casefold().split())
    return [token.removesuffix(".") for token in normalized.split()]


def _initials_surname_match(source_label, sinta_name):
    label = _normalized_name_tokens(source_label)
    profile = _normalized_name_tokens(sinta_name)
    if len(label) < 2 or len(profile) < 2 or label[-1] != profile[-1]:
        return False
    initials = [initial for token in label[:-1] for initial in token]
    return len(initials) <= len(profile) - 1 and all(
        profile[index].startswith(initial)
        for index, initial in enumerate(initials)
    )


class Handler(BaseHTTPRequestHandler):
    def __init__(self, *args, model, researcher_mappings, **kwargs):
        self.model = model
        self.researcher_mappings = researcher_mappings
        super().__init__(*args, **kwargs)

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path in ASSETS:
            name, mime = ASSETS[parsed.path]
            body = (ROOT / "web" / name).read_bytes()
            self.send_response(200)
            content_type = mime if mime.startswith("image/") else mime + "; charset=utf-8"
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(body)
            return
        try:
            raw = parse_qs(parsed.query, keep_blank_values=True)
            if any(len(v) != 1 for v in raw.values()):
                raise ValidationError("Repeated query parameter")
            query = {k: v[0] for k, v in raw.items()}
            allowed = {
                "/api/health": set(), "/api/catalog": set(),
                "/api/researcher-mappings": set(),
                "/api/network": FILTERS | {"focal_id", "depth", "max_nodes"},
                "/api/path": FILTERS | {"source", "target", "metric"},
                "/api/evidence": FILTERS | {"source", "target"},
            }
            if parsed.path not in allowed:
                self.send_json(404, {"error": "Route not found"})
                return
            if set(query) - allowed[parsed.path]:
                raise ValidationError("Unknown query parameter")
            for key in INTEGERS & query.keys():
                try:
                    query[key] = int(query[key])
                except ValueError:
                    raise ValidationError(f"{key} must be an integer") from None
            filters = {k: v for k, v in query.items() if k in FILTERS}
            if parsed.path == "/api/health":
                payload = {"status": "ok", "is_demo": self.model.is_demo, "schema_version": "1.0"}
            elif parsed.path == "/api/catalog":
                payload = self.model.catalog()
            elif parsed.path == "/api/researcher-mappings":
                payload = {"researchers": self.researcher_mappings}
            elif parsed.path == "/api/network":
                if not query.get("focal_id"):
                    raise ValidationError("focal_id is required")
                payload = self.model.network(query["focal_id"], depth=query.get("depth", 1),
                                             max_nodes=query.get("max_nodes", 100), **filters)
            else:
                if not query.get("source") or not query.get("target"):
                    raise ValidationError("source and target are required")
                if parsed.path == "/api/path":
                    payload = self.model.shortest_path(query["source"], query["target"],
                                                       metric=query.get("metric", "hops"), **filters)
                else:
                    payload = self.model.evidence(query["source"], query["target"], **filters)
            self.send_json(200, payload)
        except KeyError as exc:
            self.send_json(404, {"error": str(exc)})
        except (ValidationError, ValueError, TypeError) as exc:
            self.send_json(400, {"error": str(exc)})


def load_researcher_mappings(model, path):
    path = Path(path)
    if not path.exists():
        return {}
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError("Invalid researcher_mappings.json content")
    mappings = data.get("researchers") if data.get("schema_version") == 1 else None
    if not isinstance(mappings, dict):
        raise ValueError("Invalid researcher_mappings.json schema")
    for researcher_id, mapping in mappings.items():
        if not isinstance(mapping, dict) or not str(researcher_id).strip():
            raise ValueError("Invalid researcher mapping entry")
        author_id = mapping.get("author_id")
        if not isinstance(author_id, str) or author_id not in model.authors:
            raise ValueError(f"Unknown author_id in researcher mapping: {author_id}")
        confirmation = mapping.get("confirmation")
        if confirmation not in {
            "user_confirmed",
            "exact_name_match_candidate",
            "initials_surname_match_candidate",
            "database_researcher_id",
        }:
            raise ValueError(f"Invalid researcher mapping status: {researcher_id}")
        if not mapping.get("display_name") or (
            confirmation != "database_researcher_id" and not mapping.get("sinta_id")
        ):
            raise ValueError(f"Researcher mapping needs display_name and source identity: {researcher_id}")
        if confirmation == "exact_name_match_candidate":
            if not mapping.get("source_label") or _normalized_name_tokens(
                mapping["sinta_name"]
            ) != _normalized_name_tokens(mapping["source_label"]):
                raise ValueError(f"Candidate mapping names must match exactly: {researcher_id}")
        if confirmation == "initials_surname_match_candidate" and not _initials_surname_match(
            mapping.get("source_label"), mapping.get("sinta_name")
        ):
            raise ValueError(f"Candidate mapping initials and surname do not match: {researcher_id}")
        if confirmation == "database_researcher_id":
            author = model.authors[author_id]
            source_publication_ids = mapping.get("source_publication_ids")
            if (
                str(mapping.get("researcher_id")) != str(researcher_id)
                or author.get("identity_status") != "verified_portal_researcher"
                or str(author.get("portal_researcher_id")) != str(researcher_id)
                or not isinstance(source_publication_ids, list)
                or not source_publication_ids
                or author.get("name") != mapping.get("source_label")
                or str(author.get("sinta_id") or "") != str(mapping.get("sinta_id") or "")
            ):
                raise ValueError(f"Database researcher mapping lacks matching relation evidence: {researcher_id}")
    return mappings


def make_server(model, port=8765, researcher_mappings=None):
    if researcher_mappings is None:
        researcher_mappings = load_researcher_mappings(model, ROOT / "researcher_mappings.json")
    return ThreadingHTTPServer(
        ("127.0.0.1", port),
        partial(Handler, model=model, researcher_mappings=researcher_mappings),
    )


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--model", default=str(ROOT / "model.json"))
    p.add_argument("--port", type=int, default=8768)
    args = p.parse_args()
    model_path = Path(args.model).resolve()
    model = CollaborationModel.load(model_path)
    mappings = load_researcher_mappings(model, model_path.parent / "researcher_mappings.json")
    server = make_server(model, args.port, researcher_mappings=mappings)
    print(f"Preview: http://127.0.0.1:{args.port} (local only)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
