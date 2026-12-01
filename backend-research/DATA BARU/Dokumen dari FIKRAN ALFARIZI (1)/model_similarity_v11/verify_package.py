"""Self-contained verification script for the model_similarity_v11 backend handoff."""
import hashlib
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent
if str(ROOT) in sys.path:
    sys.path.remove(str(ROOT))
sys.path.insert(0, str(ROOT))

from service_adapter import EXPECTED_MODEL_FORMAT, EXPECTED_MODEL_SHA256, load_service, recommend_request  # noqa: E402


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> None:
    manifest_path = ROOT / "manifest_sha256.json"
    assert manifest_path.exists(), "manifest_sha256.json is missing"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest_files = manifest.get("files", manifest)

    for rel_name, expected_hash in manifest_files.items():
        target = ROOT / rel_name
        assert target.exists(), f"Missing packaged file: {rel_name}"
        actual_hash = _sha256(target)
        assert actual_hash == expected_hash, f"Checksum mismatch for {rel_name}: {actual_hash} != {expected_hash}"

    bundle = load_service(ROOT, verify_sha256=True)
    assert bundle.get("format") == EXPECTED_MODEL_FORMAT
    assert len(bundle["items"]) == 19665, f"Expected 19665 bundle items, got {len(bundle['items'])}"

    catalog = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
    assert len(catalog) == 19665, f"Expected 19665 catalog items, got {len(catalog)}"
    assert [x["item_id"] for x in catalog] == [x["item_id"] for x in bundle["items"]]

    example_prefixes = ("example_project", "example_publication", "example_custom_title")
    for prefix in example_prefixes:
        query_payload = json.loads((ROOT / f"{prefix}_query.json").read_text(encoding="utf-8"))
        expected_resp = json.loads((ROOT / f"{prefix}_recommendations.json").read_text(encoding="utf-8"))
        actual_resp = recommend_request(bundle, query_payload)
        assert actual_resp == expected_resp, f"Example output mismatch for {prefix}"

    # Verify single-argument convenience path works cleanly as well
    single_arg_resp = recommend_request(
        json.loads((ROOT / "example_project_query.json").read_text(encoding="utf-8"))
    )
    assert single_arg_resp == json.loads((ROOT / "example_project_recommendations.json").read_text(encoding="utf-8"))

    # Regression check 1: Virtual Tour 3D does not get hijacked by "Bandar Lampung" place name
    res_vt = recommend_request(bundle, {"query": {"item_id": "publication:c314cc8a407efbad9ee3"}, "top_k": 5})
    assert res_vt["count"] == 5
    vt_titles = [r["title"].lower() for r in res_vt["recommendations"]]
    assert "virtual tour" in vt_titles[0]
    assert all("bandar lampung" not in t for t in vt_titles)

    # Regression check 2: Temporal/count boilerplate ("Kejadian", "Periode") preserves 5/5 flood hits
    res_banjir = recommend_request(bundle, {"query": {"item_id": "publication:7315c003cd231de19ca2"}, "top_k": 5})
    assert res_banjir["count"] == 5
    assert all(("banjir" in r["title"].lower() or "flood" in r["title"].lower()) for r in res_banjir["recommendations"])

    # Regression check 3: Shared lab species ("Rattus norvegicus") keeps 5/5 diabetes/probiotic hits
    res_dm = recommend_request(bundle, {"query": {"item_id": "project:9dc2bf4c35d883ee611a"}, "top_k": 5})
    assert res_dm["count"] == 5
    dm_titles = [r["title"].lower() for r in res_dm["recommendations"]]
    assert all(("diabetes melitus" in t or "probiotik" in t) for t in dm_titles)
    assert all("asap rokok" not in t for t in dm_titles)

    # Regression check 4: PGSD Civic/Nilai Moral keeps >= 3 PKn/Civic/Moral hits and 0 literasi sains/kebencanaan
    res_pkn = recommend_request(bundle, {"query": {"item_id": "project:fcce321508196d70f9c2"}, "top_k": 5})
    assert res_pkn["count"] == 5
    pkn_titles = [r["title"].lower() for r in res_pkn["recommendations"]]
    civic_hits = sum(any(k in t for k in ("pkn", "civic", "nilai dan moral")) for t in pkn_titles)
    assert civic_hits >= 3, f"Expected >= 3 Civic/PKn/Moral hits, got {civic_hits}"
    assert all("literasi sains" not in t and "kebencanaan" not in t for t in pkn_titles)

    # Regression check 5: Placeholder "FOKUS" research_topic is treated identically to empty topic
    fokus_req = {
        "query": {
            "title": "FORMULASI OBAT HERBAL TERSTANDAR MENGANDUNG EKSTRAK KUNYIT, JAHE DAN, TEMULAWAK SEBAGAI HEPATOPROTEKTOR",
            "research_topic": "FOKUS",
        },
        "top_k": 5,
        "item_type": "project",
    }
    empty_req = {
        "query": {
            "title": "FORMULASI OBAT HERBAL TERSTANDAR MENGANDUNG EKSTRAK KUNYIT, JAHE DAN, TEMULAWAK SEBAGAI HEPATOPROTEKTOR",
            "research_topic": "",
        },
        "top_k": 5,
        "item_type": "project",
    }
    res_fokus = recommend_request(bundle, fokus_req)
    res_empty = recommend_request(bundle, empty_req)
    assert [
        (r["item_id"], r["similarity_score"]) for r in res_fokus["recommendations"]
    ] == [
        (r["item_id"], r["similarity_score"]) for r in res_empty["recommendations"]
    ]
    assert res_fokus["recommendations"][0]["metadata_similarity"] is None

    summary = {
        "status": "ok",
        "model_format": bundle["format"],
        "model_sha256": EXPECTED_MODEL_SHA256,
        "manifest_files_verified": len(manifest_files),
        "bundle_items": len(bundle["items"]),
        "catalog_items": len(catalog),
        "examples_verified": list(example_prefixes),
        "pgsd_civic_top5_hits": civic_hits,
    }
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
