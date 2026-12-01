# Research Repository UNIB

Backend Node.js/Express dan skema MySQL untuk mengelola data peneliti, publikasi, proyek, penelitian, pengabdian, serta kekayaan intelektual Universitas Bengkulu.

## Persyaratan

- Node.js 20 atau lebih baru
- Python 3.10 atau lebih baru untuk service model relasi/network
- MySQL 8 atau MariaDB yang mendukung InnoDB dan FULLTEXT
- MySQL Server aktif sebelum API atau importer dijalankan

## Persiapan

1. Buat database dengan menjalankan [research_repository_updated (1).sql](research_repository_updated%20(1).sql) satu kali di MySQL Workbench. File ini membuat database `research_repository`, seluruh tabel, dan data awal kategori/SDG.
2. Salin [.env.example](.env.example) menjadi `.env`, lalu sesuaikan host, port, pengguna, kata sandi, dan nama database dengan konfigurasi MySQL lokal.
3. Jalankan `npm install`.
4. Jalankan `npm start`, lalu cek `http://localhost:3000/health`.

Jangan jalankan migration data pada database baru; skema utama sudah mencakupnya. [migration_excel_data.sql](migration_excel_data.sql) hanya untuk database lama yang belum memiliki tabel/kolom dataset Excel dan hanya dijalankan satu kali. Jika database sudah memakai skema lengkap versi sebelumnya tetapi belum memiliki kolom `import_key`, jalankan [migration_publication_import_key.sql](migration_publication_import_key.sql) satu kali saja. Jalankan [migration_study_center_sdg.sql](migration_study_center_sdg.sql) satu kali sebelum impor jika tabel `study_centers` belum memiliki `sdg_id`. Untuk database lama, jalankan [migration_project_metadata.sql](migration_project_metadata.sql) satu kali agar tabel penelitian dan pengabdian menyimpan keywords serta SDG sumber. Cadangkan database sebelum migrasi.

Untuk mengaktifkan login Admin/Operator dan antrean persetujuan, jalankan [admin_workflow_migration.sql](admin_workflow_migration.sql) satu kali setelah skema utama dibuat. Kelola akun aktif dengan peran `admin` atau `operator` menggunakan `node create-admin-account.js` dari folder backend, lalu pilih `create`, `update`, atau `disable`. `update` mengganti identitas/kredensial pada akun yang sama dan mencabut sesi lama tanpa menghapus riwayat persetujuan; `disable` menonaktifkan akun dan mencabut sesinya. Login menggunakan email akun atau bagian sebelum `@`; tidak ada akun demo bawaan.

Operator dapat mengusulkan tambah, edit, dan hapus data peneliti, publikasi, proyek, serta IPR. Perubahan baru diterapkan ke tabel data dan endpoint publik setelah Admin menyetujuinya. Impor CSV membuat usulan tambah/edit berdasarkan kunci record; data lain yang tidak ada di file tidak dihapus.

Admin dapat melihat permintaan pending, approved, dan rejected. Riwayat yang sudah resolved dapat dihapus dari antrean; penghapusan ini hanya menghapus catatan permintaan dan tidak membatalkan atau menghapus data publik yang sebelumnya disetujui.

## API

- `GET /health` — memeriksa koneksi database.
- `POST /auth/change-password` — Admin/Operator yang sudah login mengirim `currentPassword` dan `newPassword`; password baru harus 8–128 karakter dengan setidaknya satu angka dan satu simbol. Sesi lain akun tersebut dicabut, sementara sesi yang sedang digunakan tetap aktif.
- `GET /home/summary` — ringkasan total peneliti, akumulasi skor SINTA, publikasi, serta kegiatan proyek untuk kartu statistik halaman Home. Bagian `data.dashboard` juga menyediakan jumlah publikasi berstatus `published` pada tahun berjalan, proyek berstatus `ongoing`, dan total anggaran proyek berjalan dalam IDR dan USD bila kedua kolom anggaran tersedia (`budget_data_available` menunjukkan ketersediaannya; nilainya `null` bila tidak tersedia). Jumlah peneliti adalah seluruh profil yang tercatat karena tabel peneliti belum memiliki status aktif/nonaktif. Hibah dan dana dashboard hanya dihitung dari tabel `projects`; data kekayaan intelektual tidak memiliki kolom funding/budget dan tidak ikut dihitung.
- `GET /sdgs` — daftar 17 SDG beserta jumlah publikasi dan peneliti tertaut untuk mengisi filter.
- `GET /researchers?page=1&limit=25&search=nama` — daftar peneliti berhalaman; `limit` maksimum 100.
- `GET /researchers?sdg=4` — peneliti dengan SDG yang tercatat pada publikasi tertaut atau rekaman penelitian/pengabdian yang cocok dengan peneliti; filter dapat digabung dengan `search`. Daftar dan detail peneliti menyertakan `publications_count`, `projects_count`, `citations_count`, dan `sdg_numbers`. Publikasi dan sitasi dihitung dari semua publikasi yang memiliki relasi eksplisit ke peneliti; proyek dihitung dari relasi peneliti atau kecocokan nama lengkap yang unik secara global. Nama dosen yang ambigu tidak dipasangkan otomatis.
- `GET /researchers/:id/contact` — informasi nama, NIP, email UNIB, dan unit dari sheet `Dosen` pada `DATA BARU/Dokumen dari FIKRAN ALFARIZI.xlsx`; kontak hanya dikembalikan bila nama lengkap cocok secara unik setelah normalisasi kapitalisasi dan spasi.
- `GET /researchers/:id` — detail seorang peneliti, termasuk `scopus_h_index`, `google_scholar_h_index`, daftar publikasi tertaut dari semua sumber, `publication_counts` per sumber, dan metrik agregat. Publikasi Scholar diimpor dengan tautan SINTA ID; sumber lain tanpa kunci peneliti tidak dicocokkan berdasarkan nama secara otomatis. `sdg_numbers` menggabungkan SDG dari publikasi tertaut dan kegiatan penelitian/pengabdian yang cocok.
- `GET /researchers/:id/similar` — maksimal enam peneliti yang memiliki proyek atau publikasi bersama, diurutkan berdasarkan `similarity_percent`, yaitu rata-rata proporsi proyek dan publikasi bersama dari peneliti yang sedang dilihat pada dimensi yang tersedia. Proyek memakai tabel relasi atau fallback nama lengkap unik; publikasi memakai relasi `publication_researchers` serta nama lengkap/inisial unik dari `authors_text`. Alias penulis yang ambigu tidak dipetakan. Respons memuat `shared_projects`, `shared_publications`, dan metrik total kandidat.
- `GET /publications?sdg=4` — publikasi yang tertaut ke SDG tersebut; filter dapat digabung dengan `search`. Parameter `sdg` menerima angka 1–17.
- `GET /projects?page=1&limit=25&search=air&year=2025&type=research` — feed kegiatan untuk bagian Projects, menggabungkan penelitian dan pengabdian tanpa menyalin data sumber. Setiap item memiliki `source_type`/`source_label`, `keywords`, `sdg_numbers`, dan `topics` hasil klasifikasi judul/ringkasan; filter `sdg` memakai SDG yang tercatat pada kegiatan. `type` dapat bernilai `research` atau `community_service`, `limit` maksimum 100.
- `GET /projects/:id/similar?exclude=research:510,community_service:12` — maksimal empat kegiatan serupa, dengan daftar ID opsional yang dikecualikan sebelum pemeringkatan. Skor berbobot relasi anggota tim (30%), riwayat proyek berulang antaranggota (30%), kesamaan topik (25%), SDG (10%), dan kata judul (5%). Keanggotaan memakai ID peneliti pada tabel penghubung serta fallback nama lengkap yang cocok secara unik; riwayat mencakup proyek bersama antaranggota maupun proyek lain oleh peneliti yang sama, tanpa menghitung kedua proyek yang sedang dibandingkan. Bobot dinormalisasi bila suatu sinyal tidak tersedia; `:id` memakai ID feed seperti `research:510` atau `community_service:12`.
- `GET /intellectual-properties?page=1&limit=5&search=judul&type=Hak%20Cipta&year=2026` — daftar kekayaan intelektual berhalaman; pencarian mencakup judul, inventor, pemegang, dan nomor permohonan.
- `GET /intellectual-properties/filters` — daftar jenis IPR dan tahun pendaftaran yang tersedia.
- `GET /study-centers?search=nama` — daftar pusat studi aktif beserta jumlah anggota, publikasi dan proyek yang berstatus publik, `sdgs`, dan `topics`.
- `GET /study-centers/:id` — profil pusat studi aktif beserta anggota dan `sdgs`/`topics`. SDG dan topik dihimpun dari relasi publikasi serta proyek yang berstatus publik; array kosong berarti belum ada relasi yang tercatat.
- `GET /researchers/collaboration-network/api/health`, `/catalog`, `/network`, `/path`, dan `/evidence` — API untuk subbagian Collaboration Network pada Researchers. Parameter dan respons mengikuti [kontrak model](<model relasi siap/KONTRAK_API.md>); metadata provisional dan batas verifikasi tetap diteruskan apa adanya. Alias `/collaboration-network/api/...` tetap tersedia.

Alamat email dan NIP hanya tersedia melalui endpoint kontak dosen, bukan pada respons daftar atau detail peneliti umum.

## Model relasi/network

Model dari paket `model relasi siap` dijalankan sebagai service Python lokal terpisah; `npm start` tidak menjalankannya otomatis. Dari root proyek, buka terminal pertama dan jalankan:

```powershell
python ".\model relasi siap\server.py" --model ".\model relasi siap\model.json" --port 8768
```

Kemudian jalankan backend seperti biasa dengan `npm start`. Halaman jejaring global dapat dibuka di `/researchers/collaboration-network/`; halaman ini memakai visualisasi dan data dari paket model. API-nya juga tersedia melalui `/researchers/collaboration-network/api/...`, misalnya `/researchers/collaboration-network/api/catalog`. `focal_id` harus memakai `author_id` dari katalog, bukan ID atau nama tampilan peneliti MySQL. Alias `/collaboration-network/api/...` tetap berfungsi untuk API. Jika service berjalan pada alamat lain, atur `COLLABORATION_NETWORK_SERVICE_URL` di `.env` ke alamat dasarnya. Jika service belum aktif, endpoint proxy mengembalikan HTTP 503.

Data relasi masih provisional dan identitas penulis belum disahkan. Data model tidak menyediakan SINTA ID untuk memetakan label penulis ke baris `researchers` MySQL, jadi jangan cocokkan berdasarkan nama; gunakan ID katalog dan tampilkan identitas sebagai label sumber sampai ada pemetaan terkurasi. Gunakan `evidence_scope=verified` untuk hasil yang hanya memenuhi syarat verifikasi; jangan menganggap hasil kandidat sebagai relasi terverifikasi. Skema pada paket tersebut adalah referensi SQLite dan tidak dijalankan pada database MySQL backend.

## Impor seluruh data Excel

1. Pastikan skema sudah dibuat dan `.env` menunjuk ke database yang benar.
2. Jalankan `npm run import:all:dry` untuk memeriksa workbook, sheet, kolom penting, dan jumlah baris yang akan diproses. Perintah ini tidak menulis ke database.
3. Jika hasil pemeriksaan sesuai, jalankan `npm run import:all`. Pastikan MySQL aktif; impor Google Scholar yang berisi lebih dari 68 ribu baris dapat memerlukan waktu.

Untuk menyelaraskan hanya keywords dan SDG pada penelitian/pengabdian yang sudah diimpor, jalankan `npm run import:project-metadata`. Perintah ini hanya memperbarui dua kolom metadata berdasarkan nomor baris workbook; tidak menghapus atau menulis ulang record lainnya.

Untuk mengimpor hanya kekayaan intelektual dari `DATA BARU/sinta_ipr_402_SDGs.xlsx`, jalankan `npm run import:ipr:dry` untuk validasi tanpa perubahan database, lalu `npm run import:ipr`. Impor ini menyelaraskan record berdasarkan nomor baris workbook dan tidak mengubah dataset lain. Delapan kelompok nomor permohonan IPR yang telah dikonfirmasi digabung menjadi satu record; pasangan yang masih ambigu tetap terpisah.

Importer membaca workbook terbaru dari `DATA BARU`. Profil dosen disinkronkan berdasarkan SINTA ID; profil lama Universitas Bengkulu yang tidak ada di workbook dihapus, kecuali profil yang terhubung ke akun pengguna. Penelitian, pengabdian, dan IPR diganti berdasarkan file dan nomor baris sumber. Publikasi impor dari file lama diganti dengan isi workbook baru; DOI yang sudah tercatat dari sumber lain tidak dimasukkan sebagai publikasi kedua. SDG dari workbook publikasi ditautkan ke publikasi.

Pusat studi disinkronkan menjadi 17 pusat berbasis SDG; anggota diambil dari sheet `Semua SDG-Dosen` dan dicocokkan melalui SINTA ID. Pusat studi aktif lama yang tidak memiliki SDG dinonaktifkan. Feed `/projects` berasal dari workbook penelitian dan pengabdian, bukan dari tabel `projects`.

Untuk hanya mengimpor pusat studi beserta anggota tanpa mengubah dataset lain, jalankan `npm run import:study-centers`. Perintah ini memperbarui 17 pusat berbasis SDG dan mengganti relasi anggota dari workbook; pusat studi aktif lama yang tidak memiliki SDG akan dinonaktifkan.

## Inventaris data sumber

Hitungan berikut diperiksa dari workbook di `DATA BARU` pada 13 November 2026; jumlah baris bukan jaminan semua record sudah tervalidasi atau bebas duplikat.

| Data | Workbook / sheet utama | Baris |
| --- | --- | ---: |
| Profil dosen | `Nama dan ID Dosen UNIB_SDGs.xlsx` / DATA_KESELURUHAN | 1.146 |
| Penelitian | `semua_researches_UNIB_SDGs.xlsx` / Data (unik) | 4.671 |
| Pengabdian | `semua_services_UNIB_SDGs.xlsx` / Tanpa Duplikat | 4.219 |
| Hak kekayaan intelektual | `sinta_ipr_402_SDGs.xlsx` / SINTA IPR | 2.407 |
| Publikasi Scopus | `export_scopus_publication_lengkap_SDGs.xlsx` / Data | 1.389 |
| Publikasi Web of Science | `export_wos_publication_lengkap_SDGs.xlsx` / Data | 160 |
| Buku | `export_book_lengkap_SDGs.xlsx` / Data | 1.009 |
| Google Scholar dan SDG | `GOOGLE SCHOLAR UNIB SDGs_SDGs.xlsx` / GOOGLE SCHOLAR | 68.546 |
| Garuda | `hasil_garuda_SDGs.xlsx` / Garuda | 11.748 |
| Pusat studi dan anggota SDG | `17_SDGs_dan_Dosen_UNIB.xlsx` / Ringkasan 17 SDGs, Semua SDG-Dosen | 17 SDG; 13.539 relasi SDG-dosen |

## Perintah

- `npm start` — menjalankan API.
- `npm run import:researchers` — mengimpor data dosen.
- `npm run import:all:dry` — memeriksa rencana impor seluruh dataset tanpa menulis ke database.
- `npm run import:all` — mengimpor seluruh dataset ke MySQL.
- `npm run check` — memeriksa sintaks JavaScript.
- `npm audit` — memeriksa dependency.