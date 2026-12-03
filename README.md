# UNIB Scholar

Portal terpadu untuk menjelajahi profil peneliti, publikasi ilmiah, proyek penelitian dan pengabdian, kekayaan intelektual (HKI/IPR), serta jejaring kolaborasi Universitas Bengkulu.

---

## Fitur Utama

- **Researchers & Collaboration Network** — Direktori peneliti lengkap dengan profil akademik, metrik SINTA/Scopus/Google Scholar, topik riset, SDG, daftar karya, kontak dosen, serta visualisasi jejaring kolaborasi.
- **Publications** — Katalog publikasi ilmiah lintas sumber (Scopus, Web of Science, Google Scholar, Garuda, dan Buku) dengan filter SDG dan pencarian.
- **Projects** — Direktori kegiatan penelitian dan pengabdian kepada masyarakat beserta kata kunci, SDG, topik, dan rekomendasi proyek serupa.
- **Intellectual Property (HKI/IPR)** — Daftar kekayaan intelektual terdaftar beserta filter jenis dan tahun pendaftaran.
- **Panel Admin & Operator** — Alur login berbasis peran (`admin` dan `operator`) lengkap dengan antrean persetujuan (approval workflow) untuk pengelolaan data.

---

## Struktur Folder

```text
unibscholar/
├── src/                                  # Source code frontend (React + Vite + Tailwind CSS)
├── public/                               # Aset statis publik (foto peneliti, gambar SDG, logo)
├── backend-research/                     # Backend API (Node.js + Express + MySQL)
│   ├── DATA BARU/                        # Sumber data Excel & foto dosen
│   ├── model relasi siap/                # Service Python untuk jejaring kolaborasi (port 8768)
│   ├── research_repository_updated (1).sql
│   ├── admin_workflow_migration.sql
│   ├── .env.example
│   └── README.md                         # Dokumentasi detail API, skema DB, impor Excel & akun admin
├── Normal/                               # Arsip dataset sumber
├── index.html
├── package.json
└── vite.config.js
```

---

## Prasyarat

- **Node.js** 20 atau lebih baru
- **Python** 3.10 atau lebih baru (hanya memakai pustaka standar, tidak perlu `pip install`)
- **MySQL 8** atau **MariaDB** (aktif sebelum menjalankan backend atau script impor data)

---

## Persiapan Lokal

### 1. Siapkan Database MySQL
1. Aktifkan MySQL / MariaDB lokal (misalnya melalui MySQL Server, XAMPP, atau Laragon).
2. Buat database dengan mengimpor `backend-research/research_repository_updated (1).sql` satu kali (lewat MySQL Workbench atau phpMyAdmin).
3. *(Opsional, untuk fitur login Admin/Operator)* Impor juga `backend-research/admin_workflow_migration.sql` satu kali setelah skema utama selesai dibuat.
4. Salin `backend-research/.env.example` menjadi `backend-research/.env`, lalu sesuaikan `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, dan `DB_NAME` dengan konfigurasi MySQL Anda.

### 2. Pasang Dependensi
Jalankan perintah berikut dari folder root (`unibscholar`):

```bash
npm install
npm --prefix backend-research install
```

> **Catatan Windows PowerShell:** Jika perintah `npm` diblokir oleh Execution Policy (`npm.ps1 cannot be loaded`), gunakan `npm.cmd` (misalnya `npm.cmd install`) atau jalankan melalui Command Prompt (CMD).

---

## Menjalankan Aplikasi di Localhost

Untuk menjalankan seluruh layanan sekaligus (Backend API, Frontend Vite, dan Collaboration Network Python) dari folder root:

```bash
npm run dev
```

Atau jalankan masing-masing secara terpisah di 3 terminal dari folder root:

1. **Backend API** (`http://localhost:3000`):
   ```bash
   npm run start-backend
   ```
2. **Service Collaboration Network** (`http://127.0.0.1:8768`):
   ```bash
   npm run start-collaboration-network
   ```
3. **Frontend** (`http://localhost:5173`):
   ```bash
   npm run start-frontend
   ```

Setelah berjalan, buka **`http://localhost:5173`** di browser.

---

## Dokumentasi Lanjutan

Untuk detail lengkap mengenai endpoint API, impor data Excel ke MySQL (`npm run import:all`), serta pembuatan akun Admin/Operator (`create-admin-account.js`), silakan baca [backend-research/README.md](backend-research/README.md).
