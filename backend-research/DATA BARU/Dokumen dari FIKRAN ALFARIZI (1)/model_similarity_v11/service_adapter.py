"""Framework-neutral backend service adapter for UNIB similarity model v11."""
import hashlib
from pathlib import Path
import sys
import threading

import joblib

PACKAGE_DIR = Path(__file__).resolve().parent
if str(PACKAGE_DIR) in sys.path:
    sys.path.remove(str(PACKAGE_DIR))
sys.path.insert(0, str(PACKAGE_DIR))

from similarity_model import _cached_normalize_title, recommend  # noqa: E402

EXPECTED_MODEL_FORMAT = "unib-content-similarity-11"
EXPECTED_MODEL_SHA256 = "3c42db69be21f0736dcc648c559245050f2174c837fc6bad1ba9b6483e6390a1"
_SCORE_NOTE = (
    "Ranking combines title with research topic and keywords when supplied; "
    "scores are not probability or accuracy."
)

_UNSET = object()
_BUNDLE_LOCK = threading.Lock()
_DEFAULT_BUNDLE = None


def _file_sha256(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load_service(package_dir=PACKAGE_DIR, verify_sha256=True):
    """Load the trusted v11 similarity bundle and warm up normalized title cache."""
    package_dir = Path(package_dir)
    model_path = package_dir / "similarity_model.joblib"
    if not model_path.exists():
        raise FileNotFoundError(f"Model artifact not found: {model_path}")
    if verify_sha256:
        actual_sha256 = _file_sha256(model_path)
        if actual_sha256 != EXPECTED_MODEL_SHA256:
            raise ValueError(
                f"similarity_model.joblib SHA-256 mismatch: expected {EXPECTED_MODEL_SHA256}, got {actual_sha256}"
            )

    bundle = joblib.load(model_path)
    if not isinstance(bundle, dict) or bundle.get("format") != EXPECTED_MODEL_FORMAT:
        actual_format = bundle.get("format") if isinstance(bundle, dict) else type(bundle).__name__
        raise ValueError(
            f"Unsupported model format: expected {EXPECTED_MODEL_FORMAT}, got {actual_format}"
        )

    if bundle.get("_runtime_normalized_titles") is None:
        bundle["_runtime_normalized_titles"] = [
            _cached_normalize_title(record["title"]) for record in bundle["items"]
        ]
    return bundle


def _get_default_bundle():
    global _DEFAULT_BUNDLE
    with _BUNDLE_LOCK:
        if _DEFAULT_BUNDLE is None:
            _DEFAULT_BUNDLE = load_service()
        return _DEFAULT_BUNDLE


def recommend_request(bundle_or_request, request=_UNSET):
    """Handle either recommend_request(bundle, request) or recommend_request(request)."""
    if request is _UNSET:
        bundle = _get_default_bundle()
        payload = bundle_or_request
    else:
        bundle = bundle_or_request
        payload = request

    if not isinstance(payload, dict):
        raise ValueError("request must be a JSON object")
    query = payload.get("query")
    if not isinstance(query, dict):
        raise ValueError("request.query must be an object")

    results = recommend(
        bundle,
        item_id=query.get("item_id"),
        title=query.get("title"),
        keywords=query.get("keywords"),
        research_topic=query.get("research_topic"),
        top_k=payload.get("top_k", 5),
        exclude_item_id=payload.get("exclude_item_id"),
        item_type=payload.get("item_type"),
        min_score=payload.get("min_score", 0.0),
    )
    return {
        "recommendations": results,
        "count": len(results),
        "score_note": _SCORE_NOTE,
    }
