# Model card — kandidat SDG UNIB

## Tujuan

Memberi kandidat satu nomor SDG (1–17) dari judul publikasi, untuk membantu staf meninjau klasifikasi karya. Model tidak menetapkan label final dan tidak menentukan dampak nyata karya terhadap SDG.

## Data dan pelatihan

- Sumber: gabungan ekspor buku, penelitian, dan publikasi Scopus UNIB, snapshot 1 November 2026.
- Judul yang lolos penyaringan: 3.512; train 2.467, validation 520, test diagnostik 525.
- Model akhir dilatih ulang dengan gabungan train+validation: 2.987 judul.
- Label sumber: otomatis/kata kunci; belum diverifikasi manusia.
- Sasaran pelatihan: satu label sumber per judul. Kelengkapan label multi-SDG tidak diketahui.
- Algoritme: TF-IDF kata (1–3 gram) dan karakter (3–6 gram), digabung; BlendedSVM yang menggabungkan LinearSVC dan NB-SVM.
- Metadata penulis, sumber, bidang dan SDG tidak digunakan sebagai fitur; input runtime hanya judul.

## Evaluasi yang tersedia

Pada set uji diagnostik lama, model cocok dengan label otomatis pada 421/525 karya (**80,19%**) dan macro-F1 **66,16%**. Set yang sama telah dipakai berulang selama eksperimen; angka ini bukan test independen dan bukan ukuran akurasi terhadap penilaian manusia.

Ambang margin tertinggi yang dipilih dari validation untuk sekitar 50% cakupan cocok dengan label sumber pada 240/249 prediksi yang lolos (**96,39%**), dengan cakupan uji diagnostik 249/525 (**47,43%**). Ini hanya kesesuaian bersyarat terhadap label otomatis pada test lama. Margin mentah bukan probabilitas. Ambang disediakan untuk mengurutkan antrian review, bukan auto-approval.

## Keterbatasan dan risiko

- Belum ada gold standard hasil pemeriksaan manusia; akurasi terhadap kebenaran SDG **belum diketahui**.
- Karya dapat mendukung beberapa SDG, tetapi data latih dan model saat ini hanya punya satu label sumber per judul. Recall semua SDG relevan tidak dapat diukur.
- SDG yang jarang dan kelas tanpa/berjumlah sangat sedikit contoh test memiliki estimasi tidak stabil.
- Judul saja bisa kurang bukti; abstrak, tujuan penelitian, dan konteks penuh tidak digunakan.
- Set uji sudah berulang kali diperiksa selama pengembangan, sehingga hasil cenderung optimistis dan tidak menjadi evaluasi independen.
- `human_verified` tetap false untuk seluruh prediksi. Reviewer manusia perlu mengonfirmasi setiap label sebelum dipublikasikan atau dijadikan data final.

## Rekomendasi

Gunakan output sebagai kandidat tinjauan saja. Untuk pengesahan resmi, audit manual label dari sampel berstrata tiap SDG, lakukan pemeriksaan reviewer kedua pada sebagian sampel, kumpulkan contoh multi-label dan contoh SDG langka, lalu evaluasi sekali pada test baru yang tidak dipakai memilih model.
