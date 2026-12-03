# Contoh File CSV Import Operator — UNIB Scholar

Folder ini berisi contoh file CSV siap pakai untuk fitur **Import CSV** pada akun **Operator** di seluruh kategori data portal.

---

## Daftar File & Halaman Tujuan

| File CSV | Nilai `__entity` | Menu / Halaman Operator | Isi Contoh |
|---|---|---|---|
| `contoh_import_researchers.csv` | `researchers` | `/operator/researchers` | 2 contoh data peneliti/dosen |
| `contoh_import_publications.csv` | `publications` | `/operator/publications` | 2 contoh publikasi (Jurnal & Prosiding) |
| `contoh_import_projects.csv` | `projects` | `/operator/projects` | 1 contoh Penelitian (`research`) + 1 Pengabdian (`community_service`) |
| `contoh_import_ipr.csv` | `ipr` | `/operator/ipr` | 2 contoh HKI/IPR (`Hak Cipta` & `Paten`) |

---

## Aturan Format CSV Import Operator

1. **Kolom Pertama Wajib `__entity`**:
   - Nama kolom pertama harus persis `__entity` dan isi setiap baris pada kolom tersebut harus sesuai kategori halaman tujuan (`researchers`, `publications`, `projects`, atau `ipr`).
2. **Kolom Array & Object Memakai Format JSON**:
   - Kolom bertipe array seperti `researchTopics`, `topics`, `sdgs`, `activeYears`, dan `sdgAssignments` harus ditulis dalam format JSON array, misalnya `["AI","Data Mining"]` atau `[4,9]`.
   - Kolom bertipe object seperti `pi` (pada `projects`) dan `creator` (pada `ipr`) harus ditulis dalam format JSON object, misalnya `{"name":"Dr. Contoh Peneliti Pertama, M.Kom."}`.
3. **Nilai Kosong / `null` Menggunakan `\N`**:
   - Untuk nilai `null` (misalnya `startDate` atau `endDate` yang belum ada), gunakan penanda `\N`.
4. **Kolom `faculty` Dikosongkan Jika Tabel `faculties` Kosong**:
   - Pada database lokal saat ini, tabel `faculties` belum terisi data fakultas, sehingga kolom `faculty` pada `researchers` dan `publications` dikosongkan (`""`) agar tidak ditolak saat disetujui Admin (`The selected faculty does not exist in the database`).
5. **Mekanisme `add` vs `edit` Berdasarkan Kunci Record**:
   - Sistem mencocokkan kunci unik tiap kategori:
     - **Researchers**: `sinta` (atau fallback `nidn`)
     - **Publications**: `doi` (atau fallback `title` + `year`)
     - **Projects**: `code` (atau fallback `sourceType` + `title` + `fiscalYear`)
     - **IPR**: `regNo` / `code` (atau fallback `title` + `creator` + `year`)
   - Jika kunci **belum ada** di database, baris CSV akan dikirim sebagai usulan **Tambah (`add`)**. Jika kunci **sudah ada**, baris CSV akan dikirim sebagai usulan **Ubah (`edit`)**.
   - Semua hasil import Operator masuk ke **antrean persetujuan Admin** terlebih dahulu sebelum tampil di halaman publik.
