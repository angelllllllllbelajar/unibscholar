import csv
import os
import re
import shutil
import unicodedata
from collections import Counter
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
DATA_BARU = ROOT / "backend-research" / "DATA BARU"
DATA_FINAL = ROOT / "Data-Unibscholar" / "DATA FINAL"
CSV_OUT_DIR = DATA_FINAL / "output_upload" / "data_csv"

DOSEN_XLSX = DATA_BARU / "Nama dan ID Dosen UNIB_SDGs.xlsx"
GS_XLSX_PRIMARY = DATA_BARU / "GOOGLE SCHOLAR UNIB SDGs_SDGs.xlsx"
GS_XLSX_COPY = DATA_FINAL / "GOOGLE SCHOLAR UNIB SDGs_SDGs.xlsx"
GS_CSV = CSV_OUT_DIR / "GOOGLE SCHOLAR UNIB SDGs_SDGs__GOOGLE SCHOLAR.csv"
SUMMARY_CSV = CSV_OUT_DIR / "GOOGLE SCHOLAR UNIB SDGs_SDGs__Ringkasan SDGs.csv"
AUDIT_CSV = Path(
    r"C:\Users\rofid\.gemini\antigravity\brain\49b4c7be-052d-4daf-8972-ad847b710b74\scratch\removed_non_unib_google_scholar.csv"
)

GARBAGE_AUTHORS = {
    "iv bab",
    "bab iv",
    "bab i",
    "bab ii",
    "bab iii",
    "bab v",
    "daftar pustaka",
    "lampiran",
}


def norm(value):
    s = unicodedata.normalize("NFKC", str(value or ""))
    s = re.sub(r"[\'’`´ʻʼ]", "", s)
    s = re.sub(r"[¹²³⁴⁵⁶⁷⁸⁹⁰*†‡§]+", " ", s)
    s = re.sub(r"(?<=[A-Za-z])\d+", " ", s)
    s = s.lower()
    s = re.sub(r"[^a-z\s]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def squeeze(value):
    return re.sub(r"(.)\1+", r"\1", value)


def build_aliases(dosen_rows):
    strong = set()
    reversed_al = set()
    squeezed_strong = set()
    single_word = set()
    squeezed_single = set()
    unib_sinta_ids = set()

    for row in dosen_rows:
        sid = str(row.get("SINTA_ID") or "").strip()
        if sid:
            unib_sinta_ids.add(sid)
        n = norm(row.get("NAMA_LENGKAP"))
        raw_parts = [p for p in n.split() if p]
        if not raw_parts:
            continue

        variants = [raw_parts]
        trimmed = list(raw_parts)
        while len(trimmed) >= 2 and len(trimmed[-1]) == 1:
            trimmed.pop()
            variants.append(list(trimmed))
        if len(raw_parts) >= 2 and len(raw_parts[0]) == 1:
            variants.append(raw_parts[1:])

        for parts in variants:
            joined = " ".join(parts)
            strong.add(joined)
            squeezed_strong.add(squeeze(joined))
            if len(parts) == 1:
                if len(parts[0]) >= 4:
                    single_word.add(parts[0])
                    squeezed_single.add(squeeze(parts[0]))
                    strong.add(parts[0])
                    strong.add(parts[0][0] + " " + parts[0])
                    strong.add(parts[0] + " " + parts[0])
                    squeezed_strong.add(parts[0][0] + " " + squeeze(parts[0]))
                continue

            first = parts[0]
            surname = parts[-1]
            inits_before_last = "".join(p[0] for p in parts[:-1])
            inits_after_first = "".join(p[0] for p in parts[1:])
            for f_str in (
                inits_before_last + " " + surname,
                " ".join(p[0] for p in parts[:-1]) + " " + surname,
                first[0] + " " + surname,
                first + " " + surname,
                surname + " " + inits_before_last,
                surname + " " + first[0],
                surname + " " + first,
            ):
                strong.add(f_str)
                squeezed_strong.add(squeeze(f_str))

            for r_str in (
                surname[0] + " " + first,
                inits_after_first + " " + first,
                "".join(reversed(inits_after_first)) + " " + first,
                first[0] + surname[0] + " " + first,
            ):
                reversed_al.add(r_str)

            if len(parts) >= 3:
                for f_str in (
                    first + " " + parts[1],
                    parts[1] + " " + surname,
                    first + " " + parts[1][0] + " " + surname,
                    first[0] + " " + parts[1] + " " + surname,
                    parts[0][0] + parts[1][0] + " " + surname,
                    parts[1][0] + " " + surname,
                ):
                    strong.add(f_str)
                    squeezed_strong.add(squeeze(f_str))
                reversed_al.add(parts[1][0] + " " + first)
                reversed_al.add(surname[0] + parts[1][0] + " " + first)

    return strong, reversed_al, squeezed_strong, single_word, squeezed_single, unib_sinta_ids


def match_penulis(penulis_str, matcher):
    strong, reversed_al, squeezed_strong, single_word, squeezed_single, _ = matcher
    all_aliases = strong | reversed_al
    raw_text = str(penulis_str or "")
    if norm(raw_text) in GARBAGE_AUTHORS or not raw_text.strip():
        return "unmatched"

    has_ellipsis = "..." in raw_text or "…" in raw_text
    for raw in re.split(r"[;,|\r\n]+", raw_text):
        cleaned = raw.strip()
        if not cleaned or "..." in cleaned or "…" in cleaned:
            continue
        n = norm(cleaned)
        if not n:
            continue
        if n in all_aliases or squeeze(n) in squeezed_strong:
            return "matched"
        parts = n.split()
        for start in range(1, len(parts)):
            suf = " ".join(parts[start:])
            if len(parts) - start >= 2 and (suf in strong or squeeze(suf) in squeezed_strong):
                return "matched"
        for end in range(len(parts) - 1, 1, -1):
            pref = " ".join(parts[:end])
            if pref in strong or squeeze(pref) in squeezed_strong:
                return "matched"
        if len(parts) >= 2:
            canon = "".join(p[0] for p in parts[:-1]) + " " + parts[-1]
            if canon in all_aliases or squeeze(canon) in squeezed_strong:
                return "matched"
            fi_sur = parts[0][0] + " " + parts[-1]
            if fi_sur in strong or squeeze(fi_sur) in squeezed_strong:
                return "matched"
            if (
                len(parts[-1]) >= 5
                and len(parts[0]) <= 3
                and (parts[-1] in single_word or squeeze(parts[-1]) in squeezed_single)
            ):
                return "matched"
            if (
                len(parts[0]) >= 5
                and len(parts[-1]) <= 3
                and (parts[0] in single_word or squeeze(parts[0]) in squeezed_single)
            ):
                return "matched"
    return "truncated_unmatched" if has_ellipsis else "unmatched"


def has_valid_unib_profile(raw_id, unib_sinta_ids):
    text = str(raw_id or "").strip()
    if not text or text == "Belum tersedia":
        return False
    return any(sid.strip() in unib_sinta_ids for sid in re.split(r"[|;,\s]+", text))


def load_dosen_rows():
    wb = openpyxl.load_workbook(DOSEN_XLSX, read_only=True, data_only=True)
    ws = wb["DATA_KESELURUHAN"]
    rows_iter = ws.iter_rows(values_only=True)
    headers = [str(c or "").strip() for c in next(rows_iter)]
    sinta_idx = headers.index("SINTA_ID")
    name_idx = headers.index("NAMA_LENGKAP")
    dosen_rows = []
    for r in rows_iter:
        sid = r[sinta_idx] if sinta_idx < len(r) else None
        name = r[name_idx] if name_idx < len(r) else None
        if sid or name:
            dosen_rows.append({"SINTA_ID": sid, "NAMA_LENGKAP": name})
    wb.close()
    return dosen_rows


def csv_cell(val):
    if val is None:
        return ""
    return val


def main():
    dosen_rows = load_dosen_rows()
    matcher = build_aliases(dosen_rows)
    unib_sinta_ids = matcher[5]
    print(f"Loaded {len(dosen_rows)} UNIB lecturers ({len(unib_sinta_ids)} SINTA IDs).")

    wb_in = openpyxl.load_workbook(GS_XLSX_PRIMARY, read_only=True, data_only=True)
    ws_summary_in = wb_in["Ringkasan SDGs"]
    summary_template = [list(r) for r in ws_summary_in.iter_rows(values_only=True)]

    ws_gs = wb_in["GOOGLE SCHOLAR"]
    gs_iter = ws_gs.iter_rows(values_only=True)
    headers = [str(c or "").strip() for c in next(gs_iter)]

    idx_no = headers.index("No")
    idx_title = headers.index("Judul Artikel")
    idx_penulis = headers.index("Penulis")
    idx_sinta = headers.index("ID SINTA")
    idx_sdg_utama = headers.index("SDG_UTAMA")
    idx_metode = headers.index("METODE_KLASIFIKASI")
    idx_keyakinan = headers.index("TINGKAT_KEYAKINAN")

    kept_rows = []
    removed_rows = []
    drop_reasons = Counter()
    kept_via_truncated = 0

    total_rows = 0
    for row in gs_iter:
        row_list = list(row)
        if not any(v is not None and str(v).strip() != "" for v in row_list):
            continue
        total_rows += 1
        while len(row_list) < len(headers):
            row_list.append(None)

        penulis = row_list[idx_penulis]
        sinta_id = row_list[idx_sinta]
        match_status = match_penulis(penulis, matcher)

        if match_status == "matched":
            kept_rows.append(row_list)
        elif match_status == "truncated_unmatched" and has_valid_unib_profile(sinta_id, unib_sinta_ids):
            kept_rows.append(row_list)
            kept_via_truncated += 1
        else:
            reason = (
                "truncated_authors_without_unib_profile"
                if match_status == "truncated_unmatched"
                else "no_unib_author_match"
            )
            drop_reasons[reason] += 1
            removed_rows.append((reason, row_list))

    wb_in.close()

    # Renumber No (1..N) and collect summary counts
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

    # Rebuild Ringkasan SDGs preserving exact layout & labels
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

    # Audit CSV in scratch directory
    AUDIT_CSV.parent.mkdir(parents=True, exist_ok=True)
    with open(AUDIT_CSV, "w", encoding="utf-8-sig", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["removal_reason", *headers])
        for reason, row_list in removed_rows:
            writer.writerow([reason, *[csv_cell(v) for v in row_list]])

    # Write cleaned Excel atomically using write_only mode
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

    # Write matching CSV exports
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

    print(f"Total before: {total_rows}")
    print(f"Kept: {total_kept} (includes {kept_via_truncated} truncated rows with verified UNIB SINTA profile)")
    print(f"Removed: {len(removed_rows)} -> {dict(drop_reasons)}")
    print(f"Audit CSV written to: {AUDIT_CSV}")
    print("Sample 10 removed rows:")
    for reason, row_list in removed_rows[:10]:
        print(f"  [{reason}] No={row_list[idx_no]} | Penulis={str(row_list[idx_penulis])[:50]} | Judul={str(row_list[idx_title])[:60]}")


if __name__ == "__main__":
    main()
