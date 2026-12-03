# Paket integrasi model kandidat SDG UNIB

Folder ini berisi berkas minimum untuk mengintegrasikan model ke Backend secara lokal. Adapter tidak terikat pada framework tertentu; Backend dapat memanggil `predict_request()` dari endpoint atau memetakan fungsi tersebut ke framework yang dipakai.

## Isi paket

| Berkas | Fungsi |
|---|---|
| `model.joblib` | Model terpilih yang sudah dilatih pada 2.987 judul train+validation. |
| `predict_source_model.py` | Pemuat/inferensi model dan peringkat kandidat. |
| `service_adapter.py` | Validasi payload sederhana dan pemetaan ID input ke hasil. |
| `blended_svm.py`, `nb_weighted_svm.py` | Kelas Python yang diperlukan saat `model.joblib` dimuat. |
| `margin_policy.json` | Ambang margin untuk mengurutkan kandidat yang layak ditinjau lebih dulu; bukan persetujuan otomatis. |
| `requirements.txt` | Dependensi runtime yang dipin ke versi saat artefak dibuat. |
| `MODEL_CARD.md` | Ringkasan tujuan, metrik dan batas model. |
| `manifest_sha256.json` | Checksum berkas paket untuk pemeriksaan integritas saat serah-terima. |

Data sumber, data test, antrean audit, model ITB, dan artefak eksperimen lain tidak disertakan karena Backend tidak memerlukannya untuk inferensi.

## Runtime

Artefak dibuat dengan Python 3.14.2, scikit-learn 1.7.2, NumPy 2.3.4, SciPy 1.16.3 dan joblib 1.5.2. Gunakan versi ini untuk memuat artefak. Format joblib memakai pickle; muat hanya berkas `model.joblib` yang tepercaya dari paket ini. Jangan mengunggah atau memuat joblib dari pengguna.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Salin seluruh isi folder ini bersama-sama ke service Backend. Jangan memisahkan `model.joblib` dari kedua modul classifier.

## Kontrak request/response

Request JSON ke adapter:

```json
{
  "items": [
    {"id": "pub-123", "title": "Pemanfaatan energi surya untuk akses listrik desa"}
  ]
}
```

Panggilan framework-agnostic:

```python
from service_adapter import predict_request

result = predict_request(request_json)
```

Response berisi satu saran SDG per item, maksimal tiga kandidat berperingkat, margin mentah, dan status tinjauan. Contoh bentuk response:

```json
{
  "items": [
    {
      "id": "pub-123",
      "candidate_sdg": 7,
      "ranked_alternatives": [
        {"sdg": 7, "margin": 0.82},
        {"sdg": 11, "margin": 0.21},
        {"sdg": 9, "margin": -0.08}
      ],
      "status": "needs_human_review",
      "human_verified": false,
      "reason": "source_trained_model_suggestion",
      "note": "One-label suggestion; alternatives are not verified multilabel assignments. Margins are not probabilities.",
      "margin_gap": 0.61,
      "passes_margin_screen": false,
      "margin_screen_note": "Validation-selected screen against unverified source labels; not verified accuracy. Human review remains required."
    }
  ]
}
```

Nilai margin di atas hanya contoh bentuk response, bukan output terukur untuk judul contoh. `passes_margin_screen` hanya prioritas antrean pemeriksaan. Backend wajib tetap menyimpan hasil sebagai kandidat (`human_verified=false`) dan tidak menulisnya sebagai label final tanpa pemeriksaan manusia.

## Integrasi endpoint

Framework Backend belum ditentukan, jadi paket ini tidak menjalankan server atau mengikat dependensi FastAPI/Flask. Buat endpoint POST di Backend yang memvalidasi body, memanggil `predict_request(body)`, lalu mengembalikan hasilnya sebagai JSON. Muat bundle dan policy sekali saat aplikasi mulai, bukan pada setiap request jika proses server bersifat persisten; untuk pola itu Backend dapat memakai `load_service()` dan `predict_items()` langsung.

Simpan judul yang dipakai, ID karya, versi/hash model, kandidat, margin, `human_verified=false`, serta keputusan reviewer. Jangan simpan `margin` sebagai probabilitas.

## Batas penggunaan

Ini model kandidat satu-label untuk membantu review. Ia tidak memprediksi semua SDG yang relevan untuk satu publikasi. Label latih berasal dari label otomatis/kata kunci yang belum diverifikasi manusia. Model belum dinyatakan layak sebagai pelabel final otomatis atau sebagai hasil resmi kampus. Rincian angka dan keterbatasan ada pada `MODEL_CARD.md`.
