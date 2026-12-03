<div align="center">

<img src="public/logo-unib.png" alt="Logo Universitas Bengkulu" width="92" />

# UNIB Scholar

### Portal Kepakaran, Riset, Pengabdian, dan Kekayaan Intelektual Universitas Bengkulu

*Single point of access* untuk menelusuri profil kepakaran dosen, publikasi ilmiah, proyek penelitian & pengabdian kepada masyarakat, kekayaan intelektual (HKI), peta kolaborasi peneliti, serta pemetaan tema Sustainable Development Goals (SDGs) guna mendukung kesejahteraan masyarakat pesisir dan pelestarian hutan hujan tropis.

[![Universitas Bengkulu](https://img.shields.io/badge/Universitas%20Bengkulu-SINTA%20ID%20402-0D47A1?style=for-the-badge)](https://www.unib.ac.id/)
[![Capstone Project](https://img.shields.io/badge/Capstone%20Project-Informatika%20FT%20UNIB%202026-1565C0?style=for-the-badge)](#-tim-pengembang-capstone)
[![React + Vite](https://img.shields.io/badge/Frontend-React%20%2B%20Vite%20%2B%20TS-0288D1?style=for-the-badge&logo=react&logoColor=white)](#-arsitektur-sistem)
[![Node.js + Express](https://img.shields.io/badge/Backend-Express%20%2B%20MySQL-2E7D32?style=for-the-badge&logo=nodedotjs&logoColor=white)](#-arsitektur-sistem)
[![Python AI Services](https://img.shields.io/badge/AI%20Microservices-Python%203-F9A825?style=for-the-badge&logo=python&logoColor=white)](#-model-analitik--pembelajaran-mesin)

</div>

---

## Daftar Isi

- [Latar Belakang & Tujuan](#-latar-belakang--tujuan)
- [Skala Data Portal](#-skala-data-portal)
- [Fitur Utama & Hak Akses](#-fitur-utama--hak-akses)
- [Arsitektur Sistem](#-arsitektur-sistem)
- [Model Analitik & Pembelajaran Mesin](#-model-analitik--pembelajaran-mesin)
- [Ringkasan Pengujian Sistem](#-ringkasan-pengujian-sistem)
- [Struktur Proyek](#-struktur-proyek)
- [Panduan Menjalankan di Komputer Lokal](#-panduan-menjalankan-di-komputer-lokal)
- [Tim Pengembang Capstone](#-tim-pengembang-capstone)
- [Dokumentasi Lanjutan](#-dokumentasi-lanjutan)

---

## Latar Belakang & Tujuan

Provinsi Bengkulu memiliki bentang geografis strategis berupa **garis pantai sepanjang ±525 km** yang berbatasan langsung dengan Samudra Hindia serta kawasan **hutan hujan tropis Pegunungan Bukit Barisan** dan **Taman Nasional Kerinci Seblat (TNKS)**. Tantangan pembangunan daerah pesisir dan pelestarian ekosistem hutan tropis menuntut sinergi antara riset akademik, pengabdian kepada masyarakat, inovasi berbasis kekayaan intelektual, dan mitra eksternal.

Sebelumnya, data kinerja akademik Universitas Bengkulu (**SINTA Affiliation ID: `402`**) tersebar di berbagai platform terpisah—seperti SINTA, Google Scholar, Scopus, Web of Science, dan Garuda—sehingga sulit ditelusuri secara utuh maupun dipetakan ke topik prioritas dan target **Sustainable Development Goals (SDGs)**. **UNIB Scholar** hadir sebagai portal terpadu (*single point of access*) yang mengintegrasikan data kepakaran dan karya ilmiah ke dalam satu sistem interaktif, lengkap dengan rekomendasi berbasis kecerdasan buatan dan alur kurasi data internal kampus.

### Target Pengguna

| Peran Pengguna | Kebutuhan Utama |
| :--- | :--- |
| **Masyarakat, Pemerintah Daerah & Mitra Industri** | Menemukan pakar UNIB, riset pesisir/hutan hujan tropis, teknologi paten/HKI, dan potensi kolaborasi pengabdian secara cepat. |
| **Peneliti & Dosen UNIB** | Menelusuri jejaring kolaborasi antar-peneliti maupun antar-universitas, serta menemukan karya ilmiah serupa sebagai referensi. |
| **Operator Fakultas / Unit** | Memverifikasi usulan pembaruan data peneliti, mengimpor katalog karya ilmiah melalui CSV, serta meninjau klasifikasi kandidat SDGs. |
| **Administrator Sistem** | Mengelola akun pengguna, otorisasi berbasis peran (RBAC), persetujuan (*approval*) kurasi data, serta memantau status layanan portal. |

---

## Skala Data Portal

Basis data UNIB Scholar mengintegrasikan portofolio riset lintas **8 fakultas resmi Universitas Bengkulu** (`FKIP`, `FH`, `FEB`, `FISIP`, `FP`, `FMIPA`, `FT`, `FKIK`):

| Kategori Data | Cakupan Terintegrasi | Keterangan |
| :--- | :---: | :--- |
| **Peneliti & Dosen** | **1.146** peneliti | Akumulasi SINTA Score mencapai **391.297** lintas 8 fakultas UNIB |
| **Publikasi Ilmiah** | **73.789** publikasi | Gabungan indeks Scopus, Web of Science, Google Scholar, Garuda, dan Buku |
| **Proyek Riset & Pengabdian** | **8.890** proyek | Terdiri atas **4.671** Penelitian dan **4.219** Pengabdian kepada Masyarakat |
| **Kekayaan Intelektual (HKI)** | **2.406** HKI | Hak Cipta, Paten, Paten Sederhana, Merek, Desain Industri, dan Perlindungan Varietas Tanaman |
| **Pemetaan SDGs** | **17** tujuan | Klasifikasi otomatis kandidat SDGs beserta verifikasi manual (*human-in-the-loop*) |

---

## Fitur Utama & Hak Akses

### Fitur Portal Publik & Analitik
- **Beranda & Ringkasan Kepakaran**: Statistik agregat universitas, distribusi kinerja per fakultas, dan akses cepat ke direktori pakar.
- **Direktori Peneliti (*Experts Directory*)**: Pencarian dan penyaringan peneliti berdasarkan nama, fakultas, departemen, kepakaran, dan skor SINTA, lengkap dengan halaman profil peneliti beserta daftar publikasi, proyek, dan HKI-nya.
- **Katalog Publikasi, Proyek, & HKI**: Penjelajahan karya ilmiah lintas sumber indeks dengan tampilan detail lengkap dan pencarian terstruktur.
- **Eksplorasi 17 Tujuan SDGs**: Penelusuran tema pembangunan berkelanjutan serta keterkaitannya dengan portofolio riset UNIB.
- **Peta Jejaring Kolaborasi (*Collaboration Network*)**: Visualisasi graf kolaborasi penulis serta pencarian jalur kolaborasi terpendek maupun terkuat antar-peneliti.
- **Rekomendasi Karya Serupa (*Content Similarity*)**: Pencarian karya ilmiah terkait secara dwibahasa (Indonesia–Inggris) langsung dari detail karya atau kueri pencarian.

### Alur Kurasi & Role-Based Access Control (RBAC)

| Peran | Kemampuan & Batasan Akses |
| :--- | :--- |
| **User (Publik / Peneliti)** | Mengakses seluruh halaman eksplorasi publik, profil peneliti, detail karya, jejaring kolaborasi, serta pencarian karya serupa tanpa harus masuk ke panel admin. |
| **Operator** | Masuk melalui portal autentikasi untuk mengimpor data CSV tervalidasi, mengajukan perubahan data peneliti/karya, dan meninjau kandidat prediksi SDGs (`needs_human_review`). |
| **Admin** | Memiliki kendali penuh terhadap manajemen akun, persetujuan (*approve/reject*) pengajuan kurasi dari Operator, validasi akhir label SDGs, dan pengawasan sistem. |

---

## Arsitektur Sistem

Seluruh layanan dijalankan secara orkestrasi terpadu dalam satu perintah pengembangan lokal (`npm run dev`), menghubungkan antarmuka **React + Vite**, server API **Express.js + MySQL**, serta **3 layanan mikro Python** untuk graf kolaborasi, kesamaan konten, dan klasifikasi SDGs.

```mermaid
flowchart LR
    U["Pengguna Browser (User, Operator, Admin)"] --> FE["Frontend React + Vite (:5173)"]
    FE -->|REST API & Proxy| BE["Backend API Express + Auth RBAC (:3000)"]
    BE -->|SQL Queries| DB[("Database MySQL")]
    BE -->|"/api/collaboration-network"| M1["Model 1: Collaboration Network (:8768)"]
    BE -->|"/api/similarity"| M2["Model 2: Content Similarity v11 (:8769)"]
    BE -->|"/api/sdg-classifier"| M3["Model 3: SDG Classifier (:8770)"]
```

### Tumpukan Teknologi (*Tech Stack*)

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, serta komponen UI interaktif untuk direktori, dashboard kurasi, dan visualisasi graf.
- **Backend API**: Node.js, Express.js, MySQL (`mysql2`), autentikasi berbasis sesi/token dengan pemisahan hak akses RBAC (`User`, `Operator`, `Admin`), serta proxy internal ke seluruh layanan model Python.
- **Data & AI Services**: Python 3, `numpy`, `scipy`, `scikit-learn`, `joblib` (disarankan melalui `.venv` terisolasi untuk layanan klasifikasi SDGs).

---

## Model Analitik & Pembelajaran Mesin

UNIB Scholar mengintegrasikan tiga layanan analitik di balik Backend API:

### 1. Collaboration Network (`127.0.0.1:8768`)
- **Pendekatan**: Pemodelan graf kolaborasi penulis berbobot menggunakan **Algoritma Dijkstra** dengan dua mode penelusuran: **jumlah perantara minimum** (*minimum hops*) dan **kekuatan kolaborasi** (*collaboration strength*).
- **Cakupan Data**: Memetakan **2.307 label penulis** pada katalog model (`1.000`–`1.100` karya kolaborasi dan `4.006` sisi kandidat), dilengkapi sub-paket opsional jejaring kolaborasi antar-universitas (`opsional_jejaring_kampus`: 6 karya, 8 institusi, 4 relasi).
- **Dokumentasi**: [README Model Jejaring Kolaborasi](<backend-research/model relasi siap/README.md>)

### 2. Content Similarity `v11` (`127.0.0.1:8769`)
- **Pendekatan**: Sistem rekomendasi karya ilmiah serupa (`unib-content-similarity-11`) berbasis normalisasi teks dwibahasa **Indonesia–Inggris** dan **PPMI Embedding** tanpa ketergantungan *deep learning* berat sehingga ringan dijalankan secara lokal.
- **Cakupan Data**: Mengindeks **19.665 judul unik** (**17.328 publikasi** + **2.337 proyek**).
- **Evaluasi Kinerja**:
  - Pada **165 kueri uji**: **Precision@5** meningkat dari **36,36% → 50,18%**, **HitRate@5** mencapai **84,85%** (vs baseline 75,15%), dan **nDCG@5** mencapai **0,8901** (vs baseline 0,8008).
  - Pada **30 kueri holdout baru**: **Precision@5** meningkat dari **44,00% → 58,00%**, **HitRate@5** mencapai **93,33%**, dan **nDCG@5** mencapai **0,8509**.
- **Implementasi Layanan**: [similarity-server.py](backend-research/similarity-server.py)

### 3. Klasifikasi Kandidat SDGs (`127.0.0.1:8770`)
- **Pendekatan**: Ekstraksi fitur **TF-IDF tingkat kata (1–3 gram) + tingkat karakter (3–6 gram)** menggunakan model ensemble **BlendedSVM** (`LinearSVC` 60% + `NB-SVM` 40%) untuk memetakan teks judul karya ke **17 tujuan SDGs** (`sdg-source-single-label-2`).
- **Cakupan Pelatihan**: Dilatih pada **2.987 judul** berlabel SDGs dengan mekanisme kebijakan ambang keyakinan (*margin policy*): prediksi ditandai `needs_human_review` (`human_verified: false`) agar tetap melalui kurasi manusia.
- **Evaluasi Kinerja**:
  - Akurasi kecocokan keseluruhan pada data uji: **80,19%** (**421/525** data uji).
  - Akurasi pada prediksi berkeyakinan tinggi (`margin_gap >= 2,4817`): **96,39%** (**240/249** data).
- **Implementasi & Dokumentasi**: [sdg-server.py](backend-research/sdg-server.py) · [README Model SDGs](backend-research/model-sdgs/README_BACKEND.md)

---

## Ringkasan Pengujian Sistem

Pengujian menyeluruh dilakukan pada sisi fungsional maupun nonfungsional untuk memastikan keandalan sistem:

| Kategori Pengujian | Cakupan Pengujian | Hasil |
| :--- | :--- | :---: |
| **Fungsional Black-Box & UI (Playwright Chromium)** | Navigasi portal publik, filter direktori peneliti, pencarian karya, simulasi graf kolaborasi, rekomendasi similarity, dan alur login/kurasi. | **14 / 14 lulus (100%)** |
| **Verifikasi Otomatis Layanan** | Kesiapan endpoint backend Express, build/render frontend Vite, serta respon *health check* dan inferensi 3 model Python. | **5 / 5 lulus (100%)** |
| **Nonfungsional & Keamanan** | Penegakan otorisasi RBAC (`HTTP 403` pada endpoint terproteksi), validasi parameter, manajemen sesi/kata sandi, serta ketahanan terhadap uji SQL injection (`' OR 1=1 --`). | **4 / 5 lulus** *(NF-01 disengaja: login mengembalikan `HTTP 401` saat peran dipilih keliru untuk mencegah enumerasi peran)* |
| **Total Keseluruhan** | **Seluruh skenario uji terpadu** | **23 / 24 lulus (95,83%)** |

---

## Struktur Proyek

```text
unibscholar/
├── public/                        # Aset statis publik (logo UNIB, ikon)
├── src/                           # Kode sumber Frontend (React + TypeScript + Vite)
├── backend-research/              # Backend API Express, skema SQL, & layanan model Python
│   ├── model relasi siap/         # Model 1: Graf Jejaring Kolaborasi & algoritma Dijkstra
│   ├── model-sdgs/                # Model 3: BlendedSVM klasifikasi 17 SDGs & margin policy
│   ├── similarity-server.py       # Model 2: Layanan HTTP rekomendasi Content Similarity v11
│   ├── sdg-server.py              # Pembungkus layanan HTTP untuk Model 3 (SDGs)
│   ├── research_repository_updated (1).sql   # Skema & dump awal database MySQL
│   ├── admin_workflow_migration.sql          # Migrasi tabel kurasi Operator & Admin
│   └── README.md                  # Panduan setup backend, database, dan akun admin
├── contoh csv import/             # Template & panduan CSV untuk fitur impor data Operator
├── Data-Unibscholar/              # Aset & berkas pendukung pengolahan data portal
├── package.json                   # Konfigurasi dependensi & orkestrasi `npm run dev`
└── README.md
```

---

## Panduan Menjalankan di Komputer Lokal

### Prasyarat Lingkungan

- **Node.js** (disarankan v18+) dan **npm**
- **MySQL Server** (atau MariaDB yang kompatibel)
- **Python 3.10+** (disarankan memakai virtual environment `.venv` untuk Model 3)

### 1. Instalasi Dependensi & Konfigurasi Awal

1. **Pasang dependensi Frontend dan Backend**:
   ```bash
   npm install
   cd backend-research && npm install
   ```
   *(Di PowerShell Windows yang membatasi skrip, gunakan `npm.cmd install`.)*

2. **Siapkan Virtual Environment Python untuk Model 3 (SDGs)**:
   ```bash
   python -m venv .venv
   # Windows PowerShell:
   .\.venv\Scripts\Activate.ps1
   pip install -r backend-research/model-sdgs/requirements.txt
   ```

3. **Konfigurasi Database & Environment Backend**:
   - Salin [backend-research/.env.example](backend-research/.env.example) menjadi `backend-research/.env` dan sesuaikan kredensial MySQL serta `JWT_SECRET`.
   - Impor skema awal dari [research_repository_updated (1).sql](<backend-research/research_repository_updated (1).sql>) lalu jalankan [admin_workflow_migration.sql](backend-research/admin_workflow_migration.sql).
   - Untuk langkah lengkap pembuatan akun Admin/Operator dan pengisian dataset awal, ikuti panduan pada [backend-research/README.md](backend-research/README.md).

### 2. Menjalankan Seluruh Layanan Sekaligus

Dari direktori root proyek, jalankan satu perintah berikut untuk menyalakan **Frontend**, **Backend API**, dan **3 layanan model Python** secara bersamaan:

```bash
npm run dev
```

Atau di Windows PowerShell (jika `ExecutionPolicy` memblokir wrapper `npm.ps1`):

```powershell
npm.cmd run dev
```

### Peta Layanan & Port Lokal

| Layanan | Peran | Alamat Lokal |
| :--- | :--- | :--- |
| **Frontend Portal** | Antarmuka utama React + Vite | `http://localhost:5173` |
| **Backend API** | Server Express, MySQL & Auth RBAC | `http://localhost:3000` |
| **Model 1 — Collaboration Network** | Graf kolaborasi peneliti (Dijkstra) | `http://127.0.0.1:8768` |
| **Model 2 — Content Similarity v11** | Rekomendasi karya ilmiah serupa | `http://127.0.0.1:8769` |
| **Model 3 — SDG Classifier** | Prediksi kandidat 17 tujuan SDGs | `http://127.0.0.1:8770` |

> [!TIP]
> Gunakan template resmi pada [contoh csv import/README.md](contoh%20csv%20import/README.md) saat menguji fitur impor data melalui dashboard Operator agar nama kolom dan validasi fakultas UNIB terbaca dengan benar.

---

## Tim Pengembang Capstone

Proyek ini dikembangkan sebagai **Capstone Project Program Studi Informatika, Fakultas Teknik, Universitas Bengkulu (2026)** — Peminatan **Rekayasa Perangkat Lunak**, di bawah bimbingan:

- **Dosen Pembimbing**: **Ir. Tiara Eka Putri, S.T., M.Kom.** (`NIDN: 0419089303`)

| Divisi | Nama Anggota | NPM | Kelompok | Fokus Kontribusi |
| :--- | :--- | :---: | :---: | :--- |
| **Frontend** | **Nayla Viona Azahra** | `G1A024045` | 3A | Antarmuka pengguna portal publik, eksplorasi data, dan tampilan responsif React |
| **Frontend** | **Angelita Rahmatun Annisa** | `G1A024067` | 4A | Dashboard kurasi Operator & Admin, integrasi UI profil/katalog, dan visualisasi interaktif |
| **Backend** | **Muhammad Fikran Al Farizi** | `G1A024025` | 4A | Arsitektur REST API Express, skema MySQL, autentikasi RBAC, dan integrasi layanan model |
| **Backend** | **Muhammad Arif Rahman Hakim** | `G1A024109` | 3A | Endpoint kurasi & manajemen data, alur impor CSV, serta pengujian integrasi backend |
| **Data & ML** | **Gusti Revalion Putrada** | `G1A024081` | 4A | Pembersihan dataset riset UNIB, model rekomendasi & klasifikasi SDGs, serta evaluasi metrik |
| **Data & ML** | **Rofid Fadhil** | `G1A024065` | 3A | Rekayasa data SINTA/publikasi/HKI, pemodelan graf kolaborasi, dan pengujian kualitas data |

---

## Dokumentasi Lanjutan

- [Panduan Backend, Database & Akun Admin](backend-research/README.md)
- [Template & Panduan Impor CSV](contoh%20csv%20import/README.md)
- [Dokumentasi Model Jejaring Kolaborasi](<backend-research/model relasi siap/README.md>)
- [Dokumentasi Model Klasifikasi SDGs](backend-research/model-sdgs/README_BACKEND.md)

---

<div align="center">
  <sub>Dikembangkan oleh Tim Capstone UNIB Scholar · Program Studi Informatika, Fakultas Teknik, Universitas Bengkulu (2026)</sub>
</div>
