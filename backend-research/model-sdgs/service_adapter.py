"""Framework-neutral adapter for the UNIB SDG candidate model."""
import hashlib
import json
from pathlib import Path
import sys

import joblib

PACKAGE_DIR = Path(__file__).resolve().parent
if str(PACKAGE_DIR) not in sys.path:
    # The serialized sklearn pipeline refers to these helper modules by top-level name.
    sys.path.insert(0, str(PACKAGE_DIR))

from predict_source_model import apply_margin_policy, predict

def load_service(package_dir=PACKAGE_DIR):
    package_dir = Path(package_dir)
    model_path = package_dir / "model.joblib"
    policy_path = package_dir / "margin_policy.json"
    bundle = joblib.load(model_path)  # Load only the trusted artifact delivered with this package.
    policy = json.loads(policy_path.read_text(encoding="utf-8")) if policy_path.exists() else None
    model_hash = hashlib.sha256(model_path.read_bytes()).hexdigest()
    if policy is not None and policy.get("model_sha256") != model_hash:
        raise ValueError("margin_policy.json does not match model.joblib")
    return bundle, policy, model_hash


def predict_items(bundle, policy, model_hash, items):
    """Return one SDG suggestion per item; every result remains for human review."""
    if not isinstance(items, list) or not items:
        raise ValueError("items must be a nonempty list")
    ids, titles = [], []
    for item in items:
        if not isinstance(item, dict):
            raise ValueError("each item must be an object")
        item_id, title = item.get("id"), item.get("title")
        if not isinstance(item_id, (str, int)) or not isinstance(title, str) or not title.strip():
            raise ValueError("each item needs an id and a nonempty title")
        ids.append(item_id)
        titles.append(title)
    results = predict(bundle, titles)
    if policy is not None:
        results = apply_margin_policy(results, policy, model_hash)
    return [{"id": item_id, **result} for item_id, result in zip(ids, results)]


def predict_request(request):
    """Convenience entry point for a JSON request shaped as {\"items\": [...]} ."""
    if not isinstance(request, dict) or "items" not in request:
        raise ValueError("request must be an object containing items")
    return {"items": predict_items(*load_service(), request["items"])}
