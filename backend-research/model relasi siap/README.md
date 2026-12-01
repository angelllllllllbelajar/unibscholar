# Model relasi siap integrasi backend

Model utama mempertahankan 1.005 karya Google Scholar awal dan kini memuat 95 karya tambahan dari 96 publikasi kolaboratif yang tercatat pada relasi peneliti portal. Total model menjadi 1.100 karya kandidat. Sebanyak 48 profil yang sebelumnya belum terpetakan kini terhubung langsung melalui foreign key peneliti dan publikasi. Catatan review publikasi portal masih berstatus pending; relasi tambahan tetap berstatus belum terverifikasi dan tidak masuk ke graf ketat. Data latihan ITB dan model SDGs tidak dimasukkan.

## Berkas utama

- `model.json`: sumber utama model, berisi lima tabel dan metadata. Pertahankan seluruh field.
- `network_model.py`: mesin graf berbobot, filter, ego network, Dijkstra, dan bukti karya.
- `server.py`: adapter HTTP dan preview localhost; bukan server produksi.
- `researcher_mappings.json`: mapping terkurasi dari ID profil web ke `author_id` model; jangan isi dengan tebakan nama.
- `KONTRAK_API.md`: kontrak masukan dan respons.
- `schema.sql`: referensi skema SQLite, adaptasikan migrasi ke DBMS tim. Jangan jalankan untuk menimpa database lama. Simpan juga metadata dataset dan field tambahan JSON agar informasi sumber tidak hilang.
- `tables/`: CSV relasional alternatif. Metadata tingkat dataset tetap di `model.json`.
- `full_graph.json`: ekspor graf kandidat; `verified_graph.json`: graf dengan syarat verifikasi ketat, saat ini nol relasi.
- `web/`: contoh visual untuk frontend, dapat diganti sesuai framework; logo `logo-unib.png` disamakan dengan aset frontend UNIB.
- `audit/`: hasil pemeriksaan dan batas klaim kualitas.
- `opsional_jejaring_kampus/`: model TERPISAH enam karya dengan afiliasi, delapan institusi dan empat relasi. Jangan digabung ke model utama hanya berdasarkan nama.
- `verify_package.py`: pemeriksaan paket dan contoh respons aktual tanpa akses internet.
- `manifest_sha256.json`: checksum salinan berkas paket.

## Mencoba

Gunakan Python 3.10 atau lebih baru. Tidak perlu instal paket pip.

```powershell
python verify_package.py
python server.py --model model.json --port 8768
```

Buka http://127.0.0.1:8768. Alternatif Windows: klik JALANKAN_PREVIEW.cmd. Server tetap berjalan sampai Ctrl+C. Jalankan dari folder paket. `python server.py` juga langsung memakai model.json paket ini pada port 8768. Lokasi default dihitung dari lokasi skrip, sehingga tetap bekerja jika dipanggil dari direktori lain.

## Menyambungkan ke backend

Backend Python dapat mengimpor CollaborationModel dan memuat model sekali saat startup:

```python
from pathlib import Path
from network_model import CollaborationModel
model = CollaborationModel.load(Path(__file__).parent / 'model.json')
# Ambil author_id asli dari model.catalog(), jangan memakai nama sebagai ID.
result = model.network(author_id, level='author', depth=1, max_nodes=100)
```

Untuk Laravel/PHP, Node, Java, atau framework lain: panggil layanan Python internal melalui kontrak HTTP, atau implementasikan proyeksi tabel yang sama. Untuk produksi, adaptasikan handler ke framework layanan tim dan atur autentikasi, akses, logging serta caching. Adapter bawaan hanya mendengarkan 127.0.0.1. Tidak diperlukan perubahan file model berdasarkan framework.

Endpoint GET: /api/health, /api/catalog, /api/researcher-mappings, /api/network?focal_id=ID, /api/path?source=ID&target=ID, /api/evidence?source=ID&target=ID. Contoh ID dan respons yang valid dibuat oleh verify_package.py dalam examples/. Gunakan parameter filter sama untuk graf dan bukti.

Halaman profil web dapat membuka `/` dengan parameter `researcher_id` untuk memilih mapping dari `researcher_mappings.json`. UI hanya menampilkan pilihan **Tampilan**: **Antar-peneliti** dan **Antar-fakultas**. Filter lain disembunyikan; jejaring antar-peneliti tetap dimuat dengan kedalaman **3 tingkat**. Mode antar-fakultas tersedia ketika profil dibuka dari halaman peneliti dan katalog pemetaan fakultas tersedia. Profil 652 memiliki mapping terkonfirmasi. Kandidat tambahan dibuat dari `DATA BARU/Nama dan ID Dosen UNIB_SDGs.xlsx` dengan menghubungkan SINTA ID ke profil web, lalu mencocokkan label model melalui nama persis atau pola inisial + nama belakang yang unik. Label inisial yang cocok ke beberapa profil hanya dipasangkan jika tepat satu profil memiliki kecocokan judul publikasi dan tahun dengan karya model; ID karya dan publikasi pendukung ikut disimpan. Semua hasil tersebut tetap kandidat, bukan identitas terverifikasi. Ambiguitas tanpa bukti publikasi unik tidak dipasangkan. Jalankan `npm run sync:researcher-mappings` setelah data profil atau model diperbarui, lalu restart `server.py` agar mapping baru dimuat. Untuk profil tanpa mapping ke model, jejaring antar-peneliti dibentuk saat diminta dari publikasi berstatus `published`, relasi `publication_researchers`, dan alias byline yang cocok unik dengan nama profil di basis data. Kecocokan byline ambigu/tidak dikenal diabaikan; hubungan ditandai sebagai kandidat dan detail bukti publikasi dapat dibuka. Graf ini hanya mencakup kolaborator langsung dari publikasi profil, tidak menambahkan identitas atau relasi yang tidak didukung data model. Data inti model dan status provisional-nya tetap dipertahankan.

Profil peneliti ID 1052 kini terhubung ke author label `VAS Tolinggar`. Kecocokan didasarkan pada Google Scholar ID `rNvaEfEAAAAJ` yang ditautkan dari profil resmi SINTA 6997673; graf menyertakan lima karya dan byline yang ditampilkan pada profil Google Scholar tersebut. Pencocokan profil mendukung inisial terpisah maupun gabungan (misalnya `V A S` dan `VAS`). Label coauthor tetap berstatus belum terverifikasi. Audit historis pada `audit/` hanya mencakup model 1.000 karya sebelumnya dan tidak mencakup lima tambahan ini.

`import-portal-collaborations.js` memperbarui model dari foreign key `publication_researchers` pada basis data lokal. Jalankan `node import-portal-collaborations.js` hanya dari checkout backend lengkap yang memiliki koneksi DB. Hanya publikasi berstatus `published` dengan sedikitnya dua peneliti yang dimasukkan; karena review portal masih pending, karya dan relasinya tetap kandidat. Data SINTA tambahan tidak diambil massal karena permintaan otomatis ke halaman profil mengembalikan HTTP 403. Profil yang tidak memiliki relasi lokal atau bukti sumber yang dapat dipastikan tetap tidak dipetakan; jangan mengarang jejaring untuk profil tersebut.

Untuk subset jejaring kampus:

```powershell
python server.py --model opsional_jejaring_kampus/model.json --port 8769
```

Gunakan level=institution dan focal_id=unib. Subset ini tidak mewakili seluruh jejaring kampus.

## Relasi dosen ↔ fakultas

Mode ini menghubungkan dosen pada profil yang sedang dibuka dengan fakultas hasil pemetaan program studinya. Katalog profil berasal dari `/api/faculty-network/catalog`; klasifikasi memakai `E:/Backend-Research/faculty-departments.json` dan mengikuti [daftar program studi resmi UNIB](https://www.unib.ac.id/pusat-informasi/daftar-program-studi/). Program yang tidak tercantum tidak dipetakan.

Tabel profil menyimpan satu program studi per dosen, sehingga tampilan ini memiliki paling banyak satu relasi fakultas per profil. Profil dengan program studi kosong atau yang belum terpetakan tetap tanpa edge; fakultas tidak ditebak. Tampilan ini tidak dicampurkan dengan graf kolaborasi.

## Aturan data yang harus dipertahankan

Pertahankan metadata.provisional, identity_status, identity_scope, source_work_id, collaboration_status, authorship_evidence dan bukti sumber. ID work_only tidak boleh dipakai lintas karya. Mode evidence_scope=verified memerlukan bukti dan status terverifikasi; jangan mengubah flag hanya agar graf muncul. Nama/inisial sama bukan bukti identitas.

Bobot relasi = jumlah karya unik bersama. Jarak Dijkstra strength = 1/bobot. Jalur tidak berarti semua simpul menulis artikel yang sama. Seluruh ID adalah string. Tahun/topik/SDG difilter sebelum menghitung bobot.

Audit 77/77 pasangan pada 17 karya adalah hasil subset pemeriksaan AI, bukan akurasi seluruh graf. Model saat ini cocok secara struktural dengan perhitungan independen, tetapi belum mengesahkan identitas orang. Status ini harus tetap ditampilkan di sistem.

## Pemeriksaan detail

Jalankan `python check_integration.py` untuk membandingkan CSV dengan JSON, memeriksa skema SQL dan proyeksi independen, serta memeriksa metadata bukti. Lalu `python verify_package.py --http` untuk endpoint, filter, validasi parameter dan aset frontend. Skema SQL adalah kontrak inti: metadata dataset dan kolom tambahan di model.json harus disimpan oleh backend (misalnya JSON/JSONB tambahan) agar tidak hilang. Jangan memasukkan semua header CSV langsung ke schema.sql karena tidak semuanya merupakan kolom SQL. Tidak ada instalasi atau pengujian pada framework produksi tim dalam paket ini.
