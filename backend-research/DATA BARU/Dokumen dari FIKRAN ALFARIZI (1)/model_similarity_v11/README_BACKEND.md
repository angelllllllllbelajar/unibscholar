# Paket Integrasi Backend — Model Similar UNIB `v11` (`unib-content-similarity-11`)

Folder `model_similarity_v11` berisi seluruh berkas minimum dan lengkap yang dibutuhkan tim Backend untuk memuat, memverifikasi, dan menyambungkan model rekomendasi karya serupa **UNIB `v11`** ke layanan API tanpa perlu mengakses data Excel sumber maupun skrip eksperimen/audit.

## 1. Isi Folder

| Berkas | Fungsi |
|---|---|
| `similarity_model.joblib` | Bundel model `v11` siap pakai (`19.665` item: `2.337` proyek dan `17.328` publikasi; embedding PPMI `9.109 × 192`). |
| `catalog.json` | Katalog metadata lengkap (`item_id`, `title`, `item_type`, `year`, `venue`, `contributors`, `source_refs`, `research_topic`). |
| `similarity_model.py` | Mesin scoring `recommend()` (`unib-content-similarity-11`). |
| `service_adapter.py` | Adapter netral framework (`load_service()`, `recommend_request()`) dengan validasi input dan pengecekan SHA-256 bundel. |
| `requirements.txt` | Versi dependensi runtime yang dipin (`joblib==1.5.2`, `numpy==2.3.4`, `scikit-learn==1.7.2`, `scipy==1.16.3`). |
| `verify_package.py` | Skrip pemeriksaan otomatis checksum, kecocokan katalog, contoh payload, dan uji regresi kasus nyata. |
| `manifest_sha256.json` | Daftar checksum SHA-256 seluruh berkas paket untuk verifikasi saat serah-terima. |
| `model_summary.json` | Ringkasan bobot, statistik indeks `v11`, serta hasil metrik evaluasi *offline* & *holdout*. |
| `MODEL_CARD.md` | Dokumentasi kualitas, cakupan data, dan keterbatasan model. |
| `example_project_query.json` & `example_project_recommendations.json` | Contoh request/response proyek riset (`item_id`). |
| `example_publication_query.json` & `example_publication_recommendations.json` | Contoh request/response publikasi (`item_id`). |
| `example_custom_title_query.json` & `example_custom_title_recommendations.json` | Contoh request/response judul bebas di luar katalog dengan `research_topic` & `keywords`. |

> Data sumber Excel SINTA, model historis (`v3`–`v10`), dan berkas audit internal tidak disertakan karena tidak dibutuhkan Backend saat inferensi.

---

## 2. Kebutuhan Runtime & Pemeriksaan Paket

Model dibangun dan diverifikasi pada **Python 3.14.2** dengan versi pustaka pada `requirements.txt` (biner `scikit-learn`/`joblib` harus sesuai versi karena menggunakan format pickle):

```powershell
cd model_similarity_v11
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python verify_package.py
```

Jika seluruh pemeriksaan berhasil, `verify_package.py` akan keluar dengan kode `0` dan mencetak ringkasan status JSON (`"status": "ok"`).

---

## 3. Cara Menyambungkan ke Backend

Salin seluruh folder `model_similarity_v11` secara utuh (jangan memisahkan `similarity_model.joblib` dari `similarity_model.py` dan `service_adapter.py`).

### Pola yang Disarankan (Muat Sekali saat Aplikasi Menyala)

```python
from service_adapter import load_service, recommend_request

# Panggil sekali pada startup aplikasi (Flask/FastAPI/Django/worker)
BUNDLE = load_service(verify_sha256=True)

# Panggil pada handler endpoint HTTP POST
def handle_recommend(payload: dict) -> dict:
    return recommend_request(BUNDLE, payload)
```

- `load_service()` otomatis memverifikasi SHA-256 `similarity_model.joblib`, memeriksa format `unib-content-similarity-11`, dan menyiapkan cache judul ternormalisasi agar request pertama cepat.
- Bila framework membutuhkan panggilan tunggal tanpa mengelola objek `BUNDLE` di luar, tersedia juga `recommend_request(payload)` (memuat dan menyimpan `BUNDLE` di cache internal secara *thread-safe*).
- Untuk Backend non-Python (Laravel/PHP, Node.js, Go, Java), bungkus `load_service()` + `recommend_request()` dalam microservice Python internal (mis. FastAPI/Flask di jaringan internal) lalu konsumsi via endpoint `POST`.

---

## 4. Kontrak Request & Response JSON

### Request Body (`dict`)

```json
{
  "query": {
    "item_id": "project:9dc2bf4c35d883ee611a",
    "title": null,
    "research_topic": null,
    "keywords": null
  },
  "top_k": 5,
  "item_type": null,
  "exclude_item_id": null,
  "min_score": 0.0
}
```

Aturan field input:
- `query` *(wajib, object)*: harus memiliki minimal salah satu `item_id` atau `title`:
  - `item_id` *(string, opsional)*: ID karya di `catalog.json` (contoh: `"project:9dc2bf4c35d883ee611a"` atau `"publication:7315c003cd231de19ca2"`). Jika ditemukan, judul dan `research_topic` (`BIDANG FOKUS`) otomatis diambil dari bundel dan item ini otomatis dikeluarkan dari hasil. Jika `item_id` tidak dikenal, fungsi melempar `KeyError`.
  - `title` *(string tak kosong, opsional jika `item_id` diisi)*: judul karya untuk kueri dinamis / belum masuk katalog.
  - `research_topic` *(string, opsional)*: topik riset/bidang ilmu (nilai placeholder `"FOKUS"` otomatis diperlakukan sebagai kosong).
  - `keywords` *(string atau list of string, opsional)*: kata kunci tambahan dari database Backend.
- `top_k` *(integer `1`–`50`, default `5`)*: jumlah maksimum rekomendasi.
- `item_type` *(`"publication"` | `"project"` | `null`, opsional)*: saring hasil hanya untuk publikasi atau proyek saja; `null` untuk campuran.
- `exclude_item_id` *(string, opsional)*: ID tambahan yang ingin dikecualikan dari hasil.
- `min_score` *(float `0.0`–`1.0`, default `0.0`)*: ambang skor minimum; skor `<= 0` selalu disaring keluar.

Input invalid akan melempar `ValueError` (HTTP `400`), sedangkan `item_id` yang tidak terdaftar melempar `KeyError` (HTTP `404`).

### Response Body (`dict`)

```json
{
  "recommendations": [
    {
      "item_id": "project:2ea5581e3febaed5d60c",
      "title": "...",
      "item_type": "project",
      "year": 2023,
      "venue": "FKIK UNIB - PENELITIAN UNGGULAN",
      "contributors": ["MARDHATILLAH SARIYANTI"],
      "source_refs": [{"source": "research", "source_key": "research:no:1268"}],
      "research_topic": "KEDOKTERAN",
      "keywords": "",
      "similarity_score": 0.473476,
      "similarity_percent": 47.3,
      "title_similarity": 0.301137,
      "research_topic_to_title_similarity": 0.0,
      "keyword_to_title_similarity": null,
      "metadata_to_title_similarity": 0.0,
      "metadata_similarity": 1.0,
      "latent_semantic_similarity": 0.831276,
      "keyword_similarity": 1.0,
      "shared_terms": ["diabetes", "kedokteran", "lactobacillus", "melitus", "norvegicus", "probiotik", "rattus", "tikus"],
      "status": "candidate_recommendation"
    }
  ],
  "count": 5,
  "score_note": "Ranking combines title with research topic and keywords when supplied; scores are not probability or accuracy."
}
```

Penjelasan field penting:
- `source_refs`: referensi ke record sumber asli agar UI/Backend dapat menautkan item.
- `similarity_score` & `similarity_percent`: skor gabungan pembobotan teks/topik (`0.0`–`1.0` dan `× 100`) untuk mengurutkan rekomendasi.
- `research_topic` & `keywords`: metadata kandidat dari katalog (saat ini `keywords` kosong pada ekspor sumber; jangan membuat keyword buatan).
- `shared_terms`: maksimal 8 istilah irisan untuk membantu penjelasan di UI.
- `status`: selalu `"candidate_recommendation"`.

---

## 5. Aturan Penting Tampilan, Evaluasi, & Keamanan

1. **Jangan tampilkan skor sebagai akurasi atau probabilitas.** Gunakan `similarity_percent` hanya untuk pengurutan atau label *skor kemiripan eksplorasi*.
2. **Ringkasan metrik evaluasi `v11`** (rincian di `MODEL_CARD.md` & `model_summary.json`):
   - Kumpulan 165 query audit ketat (`v11_model_candidate_summary.json`): Precision@5 **50,18%**, HitRate@5 **84,85%**, nDCG@5 **0,8901** *(vs baseline `v3`: `36,36% / 75,15% / 0,8008`)*.
   - Audit *holdout* independen 30 query / 232 kandidat (`v11 vs v3`, draf AI ketat — belum diverifikasi manusia): Precision@5 **58,00%**, HitRate@5 **93,33%**, nDCG@5 **0,8509** *(vs `v3`: `44,00% / 76,67% / 0,8056`)*.
3. **Keamanan artefak `joblib`:** `similarity_model.joblib` memakai pickle Python. Pastikan aplikasi hanya memuat artefak resmi tepercaya yang disediakan pada folder ini dengan `verify_sha256=True`, dan jangan pernah menerima unggahan file `.joblib` dari pengguna.
