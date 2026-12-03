"""HTTP microservice wrapper for the UNIB SDG candidate classification model."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys

DEFAULT_MODEL_DIR = Path(__file__).resolve().parent / "model-sdgs"
MAX_BODY_BYTES = 1024 * 1024


def make_handler(bundle, policy, model_hash):
    classifier = bundle["model"]["classifier"]
    classes_count = len(getattr(classifier, "classes_", []))

    class SdgHandler(BaseHTTPRequestHandler):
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
                        "model_sha256": model_hash,
                        "classes_count": classes_count,
                    },
                )
                return
            self._send_json(404, {"error": "Not found"})

        def do_POST(self):  # noqa: N802
            if self.path.split("?", 1)[0] != "/predict":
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

            if not isinstance(payload, dict) or "items" not in payload:
                self._send_json(400, {"error": "request must be an object containing items"})
                return

            try:
                results = predict_items(bundle, policy, model_hash, payload["items"])
                self._send_json(
                    200,
                    {
                        "items": results,
                        "model_sha256": model_hash,
                        "format": bundle.get("format"),
                    },
                )
            except ValueError as error:
                self._send_json(400, {"error": str(error)})
            except Exception as error:  # noqa: BLE001
                self._send_json(500, {"error": f"SDG prediction failed: {error}"})

    return SdgHandler


def main():
    parser = argparse.ArgumentParser(description="UNIB SDG candidate model HTTP microservice")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8770)
    parser.add_argument("--model-dir", default=str(DEFAULT_MODEL_DIR))
    args = parser.parse_args()

    model_dir = Path(args.model_dir).resolve()
    if str(model_dir) in sys.path:
        sys.path.remove(str(model_dir))
    sys.path.insert(0, str(model_dir))

    global predict_items  # noqa: PLW0603
    from service_adapter import load_service, predict_items

    bundle, policy, model_hash = load_service(model_dir)
    server = ThreadingHTTPServer((args.host, args.port), make_handler(bundle, policy, model_hash))
    print(
        f"SDG candidate model server listening on http://{args.host}:{args.port} "
        f"(format={bundle.get('format')})",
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
