# Pemeriksaan ulang relasi — 8 November 2026

**Kesimpulan: mesin graf sesuai input, tetapi akurasi jejaring orang nyata belum terbukti 99–100%.**

## Tiga lapisan pemeriksaan

1. Struktur: seluruh 4006 relasi dan daftar karya pendukung cocok dengan proyeksi SQL independen. Tidak ada perbedaan bobot, self-loop, atau relasi ganda.
2. Sumber: hasil audit lama direproduksi persis, 77/77 pasangan pada 17 karya menghasilkan precision/recall/F1 100%. Tiga dari 20 karya tetap pending; cakupan sampel 85%. Ini audit ulang anotasi tersimpan, bukan 17 pemeriksaan sumber baru.
3. Identitas: belum ada ground truth identitas antar-karya. Kecocokan nama/inisial tidak membuktikan orang yang sama. Akurasi populasi dan identitas tetap null.

## Cakupan dan kelemahan

Audit tersebut mencakup 17 dari 1000 karya model (1.7%). 77 relasi kandidat memiliki setidaknya satu karya dalam audit, dan 69 memiliki seluruh karya pendukung dalam audit. Angka ini cakupan bukti, bukan ketepatan identitas.
Semua 2252 label/kemunculan penulis belum berstatus identitas terverifikasi. 436 label digunakan pada lebih dari satu karya; 2585 relasi menyentuh label tersebut. Ini risiko salah gabung atau identitas belum pasti, bukan jumlah kesalahan yang terbukti.
Graf dengan filter verifikasi ketat berisi 0 relasi. Nol relasi terverifikasi tidak berarti nol kolaborasi; bukti dan status verifikasinya belum memenuhi syarat.
77 pasangan bukan 77 pengamatan independen: satu artikel dengan banyak penulis menyumbang banyak pasangan. Karena itu tidak dibuat klaim confidence interval populasi dari 77 pasangan. Sampel yang sudah dipakai memperbaiki data juga tidak dicampur dengan holdout.

## Pemeriksaan sumber ulang terbatas

Dua halaman penerbit dibaca ulang pada sesi ini, dan daftar penulisnya konsisten dengan anotasi tersimpan:
- [Kontestasi Pesan Politik](https://jurnal.upnyk.ac.id/index.php/komunikasi/article/view/2681): empat penulis; enam pasangan.
- [Growth, Yield and Uptake of P](https://ejournal.unib.ac.id/terrajournal/article/view/35236): tiga penulis; tiga pasangan.
Pemeriksaan ulang dua halaman ini bukan sampel baru dan tidak menambah ukuran audit. Bukti afiliasi hanya berlaku pada karya terkait.

## Pengujian dan tindakan

112 tes sebelumnya lulus setelah tes API diberi akses localhost. Percobaan sandbox pertama mengalami 17 error izin socket (WinError 10013), bukan kegagalan hasil prediksi. Ada peringatan penutupan resource pada tes lama; tidak memengaruhi hasil perbandingan graf.
Model asli dipertahankan tanpa perubahan hash. identity_review_queue.json mengurutkan label lintas karya menurut banyaknya karya, untuk memprioritaskan verifikasi identitas. Jangan otomatis memecah atau menggabungkan orang hanya dari nama.
Untuk publikasi resmi: pertahankan status kandidat; verifikasi identitas dosen dengan ID dan bukti kepengarangan, selesaikan tiga sumber pending, lalu audit sampel baru yang tidak dipakai untuk koreksi dengan penilai manusia. Tidak ada angka 99% yang dapat disahkan dari bukti saat ini.

Pengujian akhir setelah penambahan dua tes audit: **114/114 lulus**, nol kegagalan dan nol error. Peringatan resource tes lama masih ada. Ringkasan tersimpan pada test_summary.json.
