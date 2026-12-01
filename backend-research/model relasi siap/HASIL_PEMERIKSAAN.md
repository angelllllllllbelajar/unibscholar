# Pemeriksaan paket backend — 10 November 2026

Paket dapat dikirim sebagai bahan integrasi teknis. Pemeriksaan dilakukan dari folder paket, tanpa ketergantungan file proyek induk saat runtime.

## Perbaikan

- Default server sekarang memakai model.json paket dan port 8768, bukan file demo yang tidak disertakan.
- Contoh ID dan URL API disesuaikan dengan model paket. Lokasi contoh JSON dan instruksi evaluator lama diperbaiki.
- Ditambahkan check_integration.py untuk verifikasi CSV, SQL dan bukti relasi.
- verify_package.py diperluas untuk filter tahun, mode verified, parameter tidak valid, parameter ganda dan ID tidak dikenal.
- Manifest checksum diperbarui setelah perubahan. Model.json dan mesin network_model.py tidak diubah.

## Hasil

- 1.000 karya, 2.252 label/kemunculan penulis, 4.006 relasi kandidat berhasil dimuat.
- Graf dari CSV setara dengan graf JSON; field identitas dan bukti khusus karya tetap sama.
- Data inti berhasil dimasukkan ke SQLite in-memory menggunakan schema.sql. Foreign key valid.
- Query SQL independen menghasilkan pasangan dan bobot yang sama dengan mesin graf.
- Jumlah karya bukti sesuai bobot relasi. Perubahan objek respons tidak merusak cache model.
- 18 permintaan HTTP diperiksa: lima endpoint utama, tiga aset frontend, dan sepuluh kasus filter/error. Semua memenuhi hasil yang diharapkan.
- Model subset institusi berhasil dimuat dengan empat relasi; disimpan terpisah dari model utama.
- Checksum berkas diverifikasi sebelum pengujian HTTP. Hasil rinci: verification_result.json dan integration_checks.json.

## Batas pemeriksaan

Ini belum instalasi ke framework/DBMS produksi milik tim backend. server.py adalah adapter preview localhost. Tim perlu memasang route, autentikasi, akses layanan dan migrasi database sesuai sistemnya. Tidak ada pemeriksaan visual interaktif browser pada putaran ini; yang diuji adalah respons API dan ketersediaan aset.

schema.sql adalah skema inti, bukan importer otomatis seluruh CSV. topics dan sdgs dipisahkan ke work_topics dan work_sdgs. Kolom raw_authors, journal_raw, authors_truncated, source_csv_record, source_page dan metadata dataset perlu penyimpanan tambahan bila backend mengimpor ke SQL. model.json tetap salinan lengkap sumber paket.

Status identitas dan relasi belum terverifikasi secara menyeluruh. Mode verified menghasilkan nol relasi sesuai status bukti saat ini. Siap integrasi tidak berarti akurasi populasi telah disahkan atau layanan siap produksi tanpa adaptasi.
