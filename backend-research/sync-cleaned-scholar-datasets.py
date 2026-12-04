import csv
import hashlib
import json
import os
import re
import shutil
import unicodedata
from collections import Counter
from datetime import datetime
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
DATA_BARU = ROOT / "backend-research" / "DATA BARU"
DATA_FINAL = ROOT / "Data-Unibscholar" / "DATA FINAL"
CSV_OUT_DIR = DATA_FINAL / "output_upload" / "data_csv"

GS_XLSX_PRIMARY = DATA_BARU / "GOOGLE SCHOLAR UNIB SDGs_SDGs.xlsx"
GS_XLSX_COPY = DATA_FINAL / "GOOGLE SCHOLAR UNIB SDGs_SDGs.xlsx"
GS_CSV = CSV_OUT_DIR / "GOOGLE SCHOLAR UNIB SDGs_SDGs__GOOGLE SCHOLAR.csv"
SUMMARY_CSV = CSV_OUT_DIR / "GOOGLE SCHOLAR UNIB SDGs_SDGs__Ringkasan SDGs.csv"
KEYS_JSON = Path(
    r"C:\Users\rofid\.gemini\antigravity\brain\49b4c7be-052d-4daf-8972-ad847b710b74\scratch\removed_homonym_keys.json"
)


def text_trunc(value, max_len=1000):
    if value is None:
        return None
    if isinstance(value, datetime):
        normalized = value.isoformat()
    else:
        normalized = str(value).strip()
    if not normalized:
        return None
    encoded = normalized.encode("utf-8")
    if len(encoded) <= max_len:
        return normalized
    res = []
    byte_len = 0
    for ch in normalized:
        ch_bytes = len(ch.encode("utf-8"))
        if byte_len + ch_bytes > max_len:
            break
        res.append(ch)
        byte_len += ch_bytes
    return "".join(res) or None


def extract_year(value):
    if isinstance(value, datetime):
        return value.year
    normalized = text_trunc(value, 30)
    if not normalized:
        return None
    m = re.search(r"(?:19|20)\d{2}", normalized)
    if m:
        return int(m.group(0))
    return None


def extract_pub_date(value):
    if value is None or str(value).strip() == "":
        return None
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d")
    normalized = str(value).strip()
    if re.fullmatch(r"\d{4}", normalized):
        return f"{normalized}-01-01"
    yr = extract_year(normalized)
    return f"{yr}-01-01" if yr else None


def normalize_title_key(title):
    t = text_trunc(title, 300) or ""
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", t).lower())


def scholar_import_key(title, pub_date):
    norm_title = normalize_title_key(title)
    identity = f"{norm_title}|{pub_date or ''}"
    digest = hashlib.sha256(identity.encode("utf-8")).hexdigest()
    return f"GOOGLE SCHOLAR UNIB SDGs_SDGs.xlsx:GOOGLE SCHOLAR:title:{digest}"


def csv_cell(val):
    if val is None:
        return ""
    return val


def main():
    with open(KEYS_JSON, encoding="utf-8") as f:
        keys_data = json.load(f)

    drop_import_keys = set(keys_data.get("importKeys") or [])
    drop_title_date_keys = set(keys_data.get("titleDateKeys") or [])
    print(
        f"Loaded {len(drop_import_keys)} homonym import_keys and {len(drop_title_date_keys)} title|date keys."
    )

    wb_in = openpyxl.load_workbook(GS_XLSX_PRIMARY, read_only=True, data_only=True)
    ws_summary_in = wb_in["Ringkasan SDGs"]
    summary_template = [list(r) for r in ws_summary_in.iter_rows(values_only=True)]

    ws_gs = wb_in["GOOGLE SCHOLAR"]
    gs_iter = ws_gs.iter_rows(values_only=True)
    headers = [str(c or "").strip() for c in next(gs_iter)]

    idx_no = headers.index("No")
    idx_title = headers.index("Judul Artikel")
    idx_year = headers.index("Tahun")
    idx_sdg_utama = headers.index("SDG_UTAMA")
    idx_metode = headers.index("METODE_KLASIFIKASI")
    idx_keyakinan = headers.index("TINGKAT_KEYAKINAN")

    kept_rows = []
    removed_count = 0
    total_rows = 0

    for row in gs_iter:
        row_list = list(row)
        if not any(v is not None and str(v).strip() != "" for v in row_list):
            continue
        total_rows += 1
        while len(row_list) < len(headers):
            row_list.append(None)

        title = row_list[idx_title]
        pub_date = extract_pub_date(row_list[idx_year])
        imp_key = scholar_import_key(title, pub_date)
        td_key = f"{normalize_title_key(title)}|{pub_date or ''}"

        if imp_key in drop_import_keys or td_key in drop_title_date_keys:
            removed_count += 1
            continue
        kept_rows.append(row_list)

    wb_in.close()

    sdg_counts = Counter()
    method_counts = Counter()
    confidence_counts = Counter()
    for i, row_list in enumerate(kept_rows, start=1):
        row_list[idx_no] = i
        sdg_val = str(row_list[idx_sdg_utama] or "").strip()
        if sdg_val:
            sdg_counts[sdg_val] += 1
        met_val = str(row_list[idx_metode] or "").strip()
        if met_val:
            method_counts[met_val] += 1
        conf_val = str(row_list[idx_keyakinan] or "").strip()
        if conf_val:
            confidence_counts[conf_val] += 1

    total_kept = len(kept_rows)
    summary_rows_out = [summary_template[0][:4]]
    for tmpl_row in summary_template[1:]:
        col0 = tmpl_row[0] if len(tmpl_row) > 0 else None
        col1 = tmpl_row[1] if len(tmpl_row) > 1 else None
        if col0 is None:
            summary_rows_out.append([None, None, None, None])
            continue
        label = str(col0).strip()
        if re.match(r"^SDG\s+\d+$", label):
            cnt = sdg_counts.get(label, 0)
            pct = round((cnt * 100.0 / total_kept), 2) if total_kept else 0.0
            summary_rows_out.append([label, col1, cnt, pct])
        elif label in method_counts or "model" in label.lower() or "kata kunci" in label.lower():
            summary_rows_out.append([label, None, method_counts.get(label, 0), None])
        else:
            summary_rows_out.append([label, None, confidence_counts.get(label, 0), None])

    tmp_xlsx = GS_XLSX_PRIMARY.with_suffix(".tmp.xlsx")
    wb_out = openpyxl.Workbook(write_only=True)
    ws_out_gs = wb_out.create_sheet(title="GOOGLE SCHOLAR")
    ws_out_gs.append(headers)
    for row_list in kept_rows:
        ws_out_gs.append(row_list)

    ws_out_sum = wb_out.create_sheet(title="Ringkasan SDGs")
    for s_row in summary_rows_out:
        ws_out_sum.append(s_row)

    wb_out.save(tmp_xlsx)
    wb_out.close()
    os.replace(tmp_xlsx, GS_XLSX_PRIMARY)
    shutil.copy2(GS_XLSX_PRIMARY, GS_XLSX_COPY)

    with open(GS_CSV, "w", encoding="utf-8-sig", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(headers)
        for row_list in kept_rows:
            writer.writerow([csv_cell(v) for v in row_list])

    with open(SUMMARY_CSV, "w", encoding="utf-8-sig", newline="") as f:
        writer = csv.writer(f)
        writer.writerow([csv_cell(v) for v in summary_rows_out[0]])
        for s_row in summary_rows_out[1:]:
            writer.writerow([csv_cell(v) for v in s_row])

    print(f"Total Excel rows before: {total_rows}")
    print(f"Kept after homonym sync: {total_kept}")
    print(f"Removed from Excel/CSV: {removed_count}")


if __name__ == "__main__":
    main()
