# Kontrak integrasi paket relasi

Versi data aktif dijelaskan di README.md.

Field opsional baru yang **harus dipertahankan bila ada** saat impor, penyimpanan, dan ekspor:

| Field | Nilai dan aturan |
| --- | --- |
| `authors.identity_status` | `verified` berarti identitas telah disahkan; label scraping memakai `unverified_author_label`. Default `unspecified` tidak memenuhi mode terverifikasi. |
| `works.collaboration_status` | `unverified` (default), `verified`, atau `excluded`. Karya `excluded` tidak menyumbang relasi pada mode apa pun. |
| `works.authorship_evidence` | String bukti kepengarangan tidak kosong wajib untuk status `verified`. Flag status dan bukti harus diisi proses kurasi tepercaya, bukan otomatis dari kecocokan nama. |
| `works.review_reason`, `review_source_url`, `review_note` | Jejak alasan penahanan karya. |

`schema.sql` sudah memuat kolom tersebut untuk database baru. Untuk database yang sudah dibuat, tambahkan migrasi setara sesuai framework; jangan membuat ulang database yang berisi data. Query proyeksi Backend wajib menghormati `collaboration_status`; melakukan join seluruh `authorships` tanpa filter akan mengembalikan relasi yang telah dikarantina.

Endpoint `/api/network`, `/api/path`, dan `/api/evidence` menerima `evidence_scope=candidate|verified`. Default `candidate` menjaga preview eksploratif tetap tersedia. Pilih `verified` untuk keluaran yang disebut terverifikasi: karya harus terverifikasi, memiliki bukti byline, dan seluruh identitas penulisnya berstatus `verified`. Sampel sekarang menghasilkan nol relasi pada mode ini. Jangan mengisi flag hanya agar graf muncul. Status ini juga belum membuktikan kelengkapan atau afiliasi per karya.

Respons ketiga endpoint mempertahankan `metadata`, `filters`, dan `eligibility`. `eligibility.eligible_works_before_filters` dihitung sebelum filter tahun/topik; bukan jumlah karya dalam ego network. `excluded_or_unverified_works` adalah jumlah karya yang ditahan oleh mode tersebut. Katalog tetap menyimpan simpul isolat. Pertahankan peringatan `metadata.provisional` pada Frontend, termasuk ketika menampilkan jalur atau bukti. Saat impor CSV tanpa metadata tingkat dataset, jumlah karantina tetap dapat dilihat dari `eligibility`.

Pemeriksaan paket: `python verify_package.py --http`. Evaluasi akurasi terhadap ground truth manusia dilakukan terpisah dari paket integrasi ini. Ground truth wajib disahkan secara independen; hasil salinan model tidak boleh dijadikan bukti akurasi. Karya yang dikeluarkan dari graf tetap dihitung sebagai kehilangan bila ground truth membuktikan hubungan tersebut.

Proyeksi memakai cache LRU; buat instance model baru ketika dataset diperbarui. Peringatan provisional dipulihkan otomatis dari status identitas pada CSV. ID karya berbasis fingerprint bibliografi, stabil terhadap perubahan urutan/file, tetapi koreksi bibliografi masih perlu pemetaan ID permanen saat impor database. Lihat `PERBAIKAN_MODEL.md`.

## Input: lima tabel

Semua ID disimpan sebagai **string**, termasuk ID numerik dari sumber. Jangan memakai nilai float atau nama tampilan sebagai primary key. Gunakan prefix untuk ID dari namespace berbeda, misalnya `gs-label:00196d16b00e9d895b3ceaf5`, `scopus:...`, `ror:...`. Identitas yang belum terverifikasi harus tetap terpisah atau diselesaikan di tahap DE. `author_id` pada contoh adalah ID canonical; `sinta_id` opsional menjadi identitas eksternal tambahan.

CSV memakai UTF-8, koma sebagai delimiter, dan quoting CSV standar jika judul mengandung koma. Semua kolom header template wajib tersedia; beberapa nilainya boleh kosong sebagaimana berikut.

| Tabel | Kolom | Makna |
| --- | --- | --- |
| `institutions` | `institution_id`, `name` | ID dan nama institusi canonical; keduanya wajib |
| `authors` | `author_id`, `name`, `sinta_id`, `faculty`, `department` | ID dan nama wajib; tiga atribut terakhir opsional |
| `works` | `work_id`, `title`, `year`, `kind`, `doi`, `source`, `source_record_id`, `topics`, `sdgs` | ID, judul, jenis wajib; atribut lain boleh kosong |
| `authorships` | `work_id`, `author_id` | Satu baris untuk setiap penulis yang diketahui pada setiap karya |
| `affiliations` | `work_id`, `author_id`, `institution_id` | Afiliasi penulis pada karya tersebut; dapat lebih dari satu baris |

Nilai `kind` adalah `publication`, `research`, atau `service`. `year` adalah bilangan bulat tahun 1000–9999 atau kosong, bukan tahun ekspor. `topics` memakai pemisah `|`, misalnya `Ilmu Komputer|Kesehatan`. `sdgs` juga memakai `|`, misalnya `3|9`; setiap nilai harus 1–17. Data JSON boleh menggunakan array string untuk kedua atribut tersebut.

Dalam basis data, pisahkan `topics` dan `sdgs` menjadi tabel `work_topics` dan `work_sdgs` sebagaimana `schema.sql`. Pada impor SQL, ubah kolom opsional kosong menjadi `NULL`, khususnya DOI, SINTA ID, source, dan source_record_id. DOI canonical menggunakan huruf kecil tanpa prefix URL. Nama sumber dinormalisasi sebelum pengecekan unik.

`schema.sql` kompatibel dengan SQLite dan sudah diperiksa constraint-nya. Backend perlu menerjemahkan tipe dan syntax migrasi ke DBMS pilihannya. Model Python menerima tabel canonical dari SQL langsung sehingga CSV bukan keharusan.

### Contoh membentuk relasi

```json
{
  "institutions": [
    {"institution_id":"u1","name":"Universitas A"},
    {"institution_id":"u2","name":"Universitas B"}
  ],
  "authors": [
    {"author_id":"a1","name":"Peneliti A"},
    {"author_id":"a2","name":"Peneliti B"}
  ],
  "works": [
    {"work_id":"w1","title":"Judul karya bersama","year":2025,"kind":"publication"}
  ],
  "authorships": [
    {"work_id":"w1","author_id":"a1"},
    {"work_id":"w1","author_id":"a2"}
  ],
  "affiliations": [
    {"work_id":"w1","author_id":"a1","institution_id":"u1"},
    {"work_id":"w1","author_id":"a2","institution_id":"u2"}
  ]
}
```

Hasilnya: relasi `a1–a2` berbobot 1 dan relasi `u1–u2` berbobot 1. Menambah anggota UNIB lain di karya yang sama tidak menaikkan bobot pasangan universitas untuk karya itu.

## Integrasi Python

Letakkan `network_model.py` sebagai modul di proyek Backend atau tambahkan direktori paket ke module path. Muat sekali saat startup; buat model baru secara atomik setelah dataset diperbarui. Jangan memodifikasi tabel/model yang sedang digunakan oleh permintaan aktif.

```python
from network_model import CollaborationModel

model = CollaborationModel.load('model.json')
# Alternatif dari query SQL:
# model = CollaborationModel(tables, dataset_label='UNIB - versi data 2026-10')

network = model.network(
    'gs-label:00196d16b00e9d895b3ceaf5', level='author', depth=1, max_nodes=100,
    year_from=2022, year_to=2026, kind='publication'
)
path = model.shortest_path('id-penulis-a', 'id-penulis-b', metric='hops')
evidence = model.evidence('id-penulis-a', 'id-penulis-b', year_from=2022)
# Return dict melalui serializer framework Backend.
```

Gunakan author_id aktual dari /api/catalog. Contoh di bawah memakai ID yang tersedia pada model paket.

Backend berbahasa lain dapat memanggil adapter HTTP setelah dipindahkan ke service produksi, atau membangun proyeksi dengan kontrak dan aturan yang sama. JSON portabel dan tidak memerlukan eksekusi objek pickle.

## Endpoint referensi

| GET | Parameter tambahan | Respons |
| --- | --- | --- |
| `/api/health` | Tidak ada | Status dan versi kontrak |
| `/api/catalog` | Tidak ada | Pilihan penulis, institusi, tahun, topik, SDG, peringatan kualitas |
| `/api/researcher-mappings` | Tidak ada | Mapping profil web terkurasi ke author ID model |
| `/api/network` | `focal_id` wajib; `depth=1`; `max_nodes=100` | Ego network untuk visual |
| `/api/path` | `source`, `target` wajib; `metric=hops` | Dijkstra pada graf penuh sesuai filter |
| `/api/evidence` | `source`, `target` wajib | Daftar karya bersama pada relasi |

Tiga endpoint terakhir menerima filter bersama: `level=author|institution`, `year_from`, `year_to`, `kind`, `topic`, `sdg`, `min_weight=1`. `topic` dicocokkan persis dengan label katalog. Semua filter digabung dengan AND. Kosongkan filter opsional dengan **menghilangkan parameter**. Parameter salah/tidak dikenal atau berulang ditolak. URL-encode ID dan label topik.

Katalog profil dan pemetaan program studi ke fakultas berasal dari backend UNIB pada port 3000, bukan model Python:

| GET | Parameter | Respons |
| --- | --- | --- |
| `/api/faculty-network/catalog` | `researcher_id` opsional | Delapan fakultas, cakupan program, dan nama/program/fakultas profil saat ini |

Klasifikasi program studi mengikuti [daftar program studi resmi UNIB](https://www.unib.ac.id/pusat-informasi/daftar-program-studi/) melalui mapping eksplisit.

Pada profil peneliti, opsi **Dosen ↔ fakultas** memakai objek `researcher` dari katalog untuk menggambar hanya profil yang sedang dibuka dan fakultas hasil pemetaan program studinya. Sumber profil menyimpan satu program studi per dosen, jadi paling banyak ada satu edge fakultas per profil. Jika program studi kosong atau tidak terpetakan, UI menampilkan dosen tanpa edge; tidak ada fakultas yang ditebak. Graf antar-fakultas tidak disediakan.

Integrasi profil web menyimpan pasangan `researcher_id` → `author_id` dalam `researcher_mappings.json`, disertai SINTA ID dan nama. Frontend membuka `/?researcher_id=...`; UI mencari mapping tersebut, lalu meminta graf memakai `author_id`. Mapping terkonfirmasi harus diverifikasi manusia. Kandidat nama persis unik dan inisial + nama belakang unik tetap ditandai belum terverifikasi. Untuk kecocokan inisial yang ambigu, sinkronisasi boleh memilih profil hanya jika tepat satu kandidat mempunyai kecocokan judul publikasi dan tahun yang sama pada karya model serta publikasi profil; ID bukti disimpan bersama mapping dan kandidat tetap belum terverifikasi. Ambiguitas tanpa bukti publikasi unik tidak dipasangkan. Jika mapping belum ada, UI menampilkan keterangan bahwa jejaring belum terhubung dan tidak memilih peneliti default secara diam-diam. Jika mapping ada tetapi `author_id` tidak ada di katalog model, UI menampilkan kesalahan integritas data.

Contoh lokal (port 8768 model utama; port 8769 model opsional jejaring kampus):

```text
http://127.0.0.1:8768/api/network?focal_id=gs-label:00196d16b00e9d895b3ceaf5&depth=2&year_from=2023
http://127.0.0.1:8769/api/network?level=institution&focal_id=unib
http://127.0.0.1:8768/api/path?source=gs-label:00196d16b00e9d895b3ceaf5&target=gs-label:5b469dc0f556beebb20a1000&metric=strength
http://127.0.0.1:8768/api/evidence?source=gs-label:00196d16b00e9d895b3ceaf5&target=gs-label:5b469dc0f556beebb20a1000
```

Kesalahan parameter menghasilkan `400 {"error":"..."}`. ID tak dikenal atau route tidak tersedia menghasilkan 404. Tidak ada jalur merupakan respons 200 dengan `found:false`, `path:[]`, `cost:null`, dan `hops:null`. Relasi tanpa bukti menghasilkan `weight:0` dan `works:[]`. Respons ini tidak boleh ditafsirkan sebagai bukti tidak pernah berkolaborasi di luar cakupan data.

### Respons visual

File `examples/network.json` dan `examples/institution_network.json` berisi respons lengkap yang benar-benar dihasilkan model.

- `nodes[].id`, `label`, `type`: identitas dan label.
- `is_focal`, `hop`: pembeda pusat dan jarak langkah di ego network.
- `degree`, `strength`, `degree_centrality`, `work_count`, `component`: metrik pada seluruh graf setelah filter; `work_count` mencakup karya solo yang diketahui.
- `edges[].source`, `target`: ID simpul; `weight`: jumlah karya bersama; `distance`: `1/weight`; `work_ids`: bukti; `is_focal`: garis yang menyentuh pusat.
- `stats`: statistik graf penuh sebelum pemotongan ego network. `density` menghitung seluruh simpul katalog, termasuk isolat.
- `eligible_nodes`, `displayed_nodes`, `displayed_edges`, `truncated`: cakupan tampilan dan pemotongan.
- `schema_version`, `dataset_label`, `is_demo`, `warnings`, `filters`: versi, sumber dataset, status demo, keterbatasan input, dan filter yang dipakai. `warnings` berlaku pada dataset penuh, tidak dihitung ulang untuk setiap filter.

Frontend dapat menggunakan force layout Canvas seperti contoh ini atau library graf pilihannya. Simpan JSON dari API sebagai data; koordinat tampilan tidak perlu menjadi bagian relasi database. Klik garis mengambil `/api/evidence` dengan **filter yang sama**. Jangan menggunakan label penulis sebagai key.

## Kebutuhan data tahap berikutnya

Percobaan Google Scholar menambahkan field opsional `metadata` pada model, katalog, dan respons graf. Pertahankan `metadata.provisional`, `notice`, dan `accuracy_status` saat meneruskan respons ke Frontend. Node dengan `identity_status="unverified_author_label"` mewakili label teks pada sumber, belum orang unik terverifikasi. `is_demo=false` berarti sumber riil, bukan berarti identitas/relasinya sudah tervalidasi. Jangan menghilangkan status ini saat integrasi. Paket ini menggunakan `model.json`; CSV perantara tidak menyimpan metadata tingkat dataset.

Ekspor yang hanya memberi satu `CREATOR`, nama ketua, atau institusi ketua belum cukup membangun semua relasi. Dibutuhkan daftar seluruh penulis/anggota, ID stabil, afiliasi per karya, serta pemetaan karya lintas sumber. Jangan menganggap seluruh anggota suatu fakultas berkolaborasi atau menurunkan co-author dari kemiripan topik.

Setelah metadata riil siap: audit sampel relasi dengan bukti publikasi, ukur cakupan co-author/afiliasi dan unresolved identity, selesaikan konflik, lalu bandingkan jumlah karya unik dan bobot relasi terhadap sumber. Nilai akurasi pelatihan NLP bukan ukuran validitas graf kolaborasi ini.
