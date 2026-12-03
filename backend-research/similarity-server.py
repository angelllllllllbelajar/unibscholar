"""HTTP microservice wrapper for UNIB similarity model v11."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys

DEFAULT_MODEL_DIR = (
    Path(__file__).resolve().parent
    / "DATA BARU"
    / "Dokumen dari FIKRAN ALFARIZI (1)"
    / "model_similarity_v11"
)
MAX_BODY_BYTES = 1024 * 1024


def make_handler(bundle):
    class SimilarityHandler(BaseHTTPRequestHandler):
        def log_message(self, format, *args):  # noqa: A002
            return

        def _send_json(self, status_code, payload):
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status_code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):  # noqa: N802
            if self.path.split("?", 1)[0] == "/health":
                self._send_json(
                    200,
                    {
                        "status": "ok",
                        "format": bundle.get("format"),
                        "items_count": len(bundle.get("items", [])),
                    },
                )
                return
            self._send_json(404, {"error": "Not found"})

        def do_POST(self):  # noqa: N802
            if self.path.split("?", 1)[0] != "/recommend":
                self._send_json(404, {"error": "Not found"})
                return

            try:
                content_length = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                self._send_json(400, {"error": "Invalid Content-Length header"})
                return

            if content_length <= 0 or content_length > MAX_BODY_BYTES:
                self._send_json(400, {"error": "Request body size must be between 1 byte and 1 MB"})
                return

            raw_body = self.rfile.read(content_length)
            try:
                payload = json.loads(raw_body.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError):
                self._send_json(400, {"error": "Request body must be valid UTF-8 JSON"})
                return

            try:
                result = recommend_request(bundle, payload)
                self._send_json(200, result)
            except ValueError as error:
                self._send_json(400, {"error": str(error)})
            except KeyError as error:
                self._send_json(404, {"error": str(error)})
            except Exception as error:  # noqa: BLE001
                self._send_json(500, {"error": f"Similarity inference failed: {error}"})

    return SimilarityHandler


def main():
    parser = argparse.ArgumentParser(description="UNIB Similarity v11 HTTP microservice")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8769)
    parser.add_argument("--model-dir", default=str(DEFAULT_MODEL_DIR))
    args = parser.parse_args()

    model_dir = Path(args.model_dir).resolve()
    if str(model_dir) in sys.path:
        sys.path.remove(str(model_dir))
    sys.path.insert(0, str(model_dir))

    global recommend_request  # noqa: PLW0603
    from service_adapter import load_service, recommend_request

    bundle = load_service(model_dir, verify_sha256=True)
    server = ThreadingHTTPServer((args.host, args.port), make_handler(bundle))
    print(
        f"Similarity v11 server listening on http://{args.host}:{args.port} "
        f"(items={len(bundle['items'])})",
        flush=True,
    )
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
