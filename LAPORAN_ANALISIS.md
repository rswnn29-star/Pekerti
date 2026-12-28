# Laporan Analisis Singkat Prototipe Media Pembelajaran Interaktif

## Identitas Prototipe
* **Nama Aplikasi:** **ArthaLab XR** (*STIMI-YAPMI Makassar — Capital Budgeting XR Lab*)
* **Mata Kuliah:** Manajemen Keuangan
* **Topik Spesifik:** Penganggaran Modal (*Capital Budgeting*) — Nilai Waktu Uang (*Time Value of Money*), *Net Present Value* (NPV), *Internal Rate of Return* (IRR), *Modified IRR* (MIRR), *Payback Period* (PP), *Discounted Payback Period* (DPP), *Profitability Index* (PI), *Capital Rationing*, dan Analisis Sensitivitas Risiko Arus Kas
* **Teknologi Utama:** Web VR 3D Interaktif (**Three.js WebGL**) + Web AR (*Camera Passthrough* dengan kontrol skala/rotasi, deteksi WebXR, *tabletop simulation fallback*, dan *snapshot PNG*) + Fallback Isometrik 2.5D otomatis
* **Integrasi AI:** **Generative AI Dua-Lapis** (*Live Google Gemini API* opsional tanpa *hardcode* kunci + *Smart Adaptive Procedural Generator* built-in sebagai penjamin keberlangsungan demo)
* **Estimasi Durasi Belajar:** 15–20 menit (5 modul terstruktur berwaktu dengan *timer* & evaluasi CPMK)
* **Target Deployment:** Aplikasi web statis (*zero-build*) siap publikasi melalui **GitHub Pages** atau hosting statis HTTPS lainnya

---

## 1. Masalah Pemahaman pada Materi Manajemen Keuangan

Dalam perkuliahan Manajemen Keuangan, topik *Capital Budgeting* merupakan salah satu materi inti sekaligus titik paling sering memunculkan miskonsepsi di kalangan mahasiswa. Berdasarkan praktik pengajaran keuangan perusahaan, terdapat empat hambatan pemahaman utama:

1. **Abstraksi Diskonto Nilai Waktu Uang (*Discounting*):** Mahasiswa sering menghafal rumus $PV = CF_t / (1 + r)^t$ secara mekanis tanpa memiliki intuisi visual tentang seberapa drastis nilai uang masa depan menyusut seiring meningkatnya biaya modal (*WACC*) dan horizon waktu ($t$).
2. **Konflik Kriteria NPV vs IRR (*Scale & Timing Problem*):** Ketika membandingkan proyek *mutually exclusive* dengan skala modal berbeda, mahasiswa cenderung terpikat pada persentase IRR tertinggi atau *Payback Period* tercepat, padahal tujuan utama manajemen keuangan adalah memaksimalkan tambahan kekayaan bersih absolut perusahaan (NPV).
3. **Alokasi Modal Terbatas (*Capital Rationing*):** Saat dana perusahaan terbatas, mahasiswa kerap memilih satu proyek tunggal dengan NPV atau IRR terbesar, alih-alih mengevaluasi kombinasi portofolio yang memaksimalkan **total NPV** di bawah batas anggaran.
4. **Ketidakpekaan terhadap Sensitivitas & Durasi Arus Kas:** Dalam pembelajaran berbasis tabel statis di buku teks, mahasiswa jarang merasakan dampak dinamis lonjakan suku bunga atau guncangan rantai pasok terhadap proyek berkarakteristik arus kas *back-loaded* (manfaat besar baru muncul di tahun ke-4 dan ke-5) dibandingkan proyek *front-loaded*.

---

## 2. Justifikasi Pemilihan Media (Mengapa VR 3D, AR, dan GenAI Tepat?)

Pemilihan kombinasi **Web VR 3D + Web AR + Generative AI** bukan didorong oleh tren teknologi semata, melainkan disesuaikan dengan karakteristik kognitif materi *Capital Budgeting*:

### 2.1 Mengapa VR 3D Web (*Explorative 3D Environment*)?
* **Transformasi Angka Abstrak Menjadi Geometri Spasial:** Dalam tabel Excel biasa, nilai $CF_0$, $CF_1..CF_5$, $PV$, dan $WACC$ tampil seragam sebagai baris angka. Di ruang VR 3D **ArthaLab XR**, investasi awal ($CF_0$) divisualisasikan sebagai **fondasi merah di bawah permukaan tanah**, sedangkan arus kas masuk tahun ke-1 hingga ke-5 berdiri di atasnya dengan selubung nilai nominal transparan membungkus kolom *Present Value* (PV) solid. Mahasiswa seketika *melihat* jurang penyusutan nilai uang akibat diskonto tanpa perlu menghafal dulu.
* **Eksplorasi Multi-Dimensi Secara Simultan:** Panggung 3D menampilkan empat komponen yang saling terhubung dalam satu pandangan spasial: (a) tiga menara proyek dengan arsitektur sektoral berbeda, (b) pilar tinggi **Anggaran Modal** (*Capital Rationing Meter*) dengan cincin batas pagu kuning, (c) **Kurva Profil NPV 3D** di dinding belakang lengkap dengan bidang penanda WACC bergerak, dan (d) atmosfer pencahayaan yang berubah sesuai guncangan makroekonomi.
* **Aksesibilitas Tinggi Tanpa Headset Khusus:** Implementasi berbasis WebGL/Three.js memastikan pengalaman VR 3D eksploratif 360° dapat dijalankan langsung di browser laptop maupun smartphone dosen/mahasiswa tanpa instalasi aplikasi tambahan, bahkan dilengkapi *fallback* Kanvas Isometrik 2.5D otomatis saat *offline* atau tanpa dukungan WebGL.

### 2.2 Mengapa Augmented Reality (WebAR)?
* **Pembelajaran Kontekstual & Kolaboratif:** Mode AR memungkinkan mahasiswa memproyeksikan miniatur pulau keputusan investasi (*diorama*) langsung ke atas meja ruang kelas atau ruang belajar menggunakan kamera perangkat. Hal ini sangat efektif untuk diskusi kelompok kecil di meja kuliah (seolah-olah mahasiswa bertindak sebagai dewan direksi yang mengevaluasi maket proyek fisik secara langsung).
* **Degradasi Anggun (*Graceful Degradation*):** Karena perangkat penilai dapat berupa smartphone AR maupun laptop standar, **ArthaLab XR** menyediakan pemeriksaan kapabilitas WebXR, mode kamera langsung (*passthrough* transparan dengan kontrol skala, rotasi, dan *snapshot PNG*), serta simulasi AR meja untuk perangkat tanpa kamera.

### 2.3 Mengapa Generative AI Fungsional?
* **Melampaui Chatbot Sederhana:** Banyak purwarupa pendidikan hanya menempelkan jendela tanya-jawab AI terpisah. Pada **ArthaLab XR**, Generative AI tertanam langsung ke inti mesin simulasi untuk menghasilkan **objek pembelajaran baru yang lengkap dan saling konsisten**—mulai dari narasi bisnis Indonesia, matriks arus kas 5 tahun yang realistis, kalibrasi batas anggaran, konflik NPV vs IRR yang disengaja, hingga **parameter visual 3D otomatis** (jenis struktur bangunan: PLTS/turbin angin, kafe bertingkat, menara server AI, gudang *crane*, atau pabrik *sawtooth*, serta tema pencahayaan makro).
* **Latihan Tanpa Batas & Personalisasi Adaptif:** Kelemahan lembar soal statis adalah mahasiswa cepat menghafal jawaban ("pilih A+B"). Dengan tombol **Variasi Adaptif**, sistem mendeteksi indikator CPMK terlemah mahasiswa (mis. *Sensitivitas WACC* atau *Capital Rationing*), lalu memerintahkan GenAI menghasilkan variasi tantangan visual baru yang menargetkan celah pemahaman tersebut secara spesifik.

---

## 3. Rancangan Pengalaman Belajar 15–20 Menit

Untuk memenuhi ketentuan durasi pembelajaran bagi pengguna baru, seluruh aktivitas dirangkai ke dalam **5 modul berwaktu** yang dilengkapi *session timer* di bilah atas dan progres pencapaian *checkmark*:

| Modul | Durasi | Fokus Aktivitas | Titik Interaksi | Evaluasi |
| :--- | :--- | :--- | :--- | :--- |
| **1. Orientasi Ruang 3D & PV** | 0–3 mnt | Eksplorasi kamera 360°, inspeksi fondasi $CF_0$ vs kolom PV, serta perbandingan Nominal vs PV | **Interaksi #1** | Kuis konseptual diskonto TVM |
| **2. Eksperimen NPV vs IRR** | 3–7 mnt | Manipulasi slider WACC/inflasi/pertumbuhan, klik & edit arus kas langsung di pilar 3D, baca titik *crossover* Kurva NPV | **Interaksi #2** | Kuis konflik *mutually exclusive* NPV vs IRR |
| **3. Payback, PI & Capital Rationing** | 7–11 mnt | Uji kombinasi proyek terhadap batas pagu modal pada Pilar Anggaran 3D dan kunci keputusan | **Interaksi #3** | Kuis tujuan optimasi *capital rationing* + evaluasi Coach AI |
| **4. Uji Risiko & Variasi GenAI** | 11–16 mnt | Picu skenario guncangan ekonomi (suku bunga +4%, gangguan rantai pasok, *booming*) & bangkitkan studi kasus visual baru via GenAI | **Interaksi #4 & #5** | Kuis sensitivitas arus kas *back-loaded* |
| **5. Refleksi & Bukti Belajar** | 16–20 mnt | Tinjau skor 4 indikator CPMK, coba Mode AR, tulis refleksi akhir, dan cetak/simpan PDF bukti belajar | Sintesis & Refleksi | Bukti belajar cetak & *checklist* 5/5 interaksi |

---

## 4. Mekanisme Interaksi Aktif (5 Titik Interaksi)

Aplikasi melampaui syarat minimal 3 titik interaksi dengan menghadirkan **5 titik interaksi aktif yang menuntut keputusan dan manipulasi objek**:

1. **Inspeksi & Seleksi Menara Proyek 3D (*Raycasting*):** Mahasiswa dapat mengklik langsung bangunan atau alas Proyek A, B, atau C di arena 3D untuk memfokuskan analisis, membandingkan metrik NPV, IRR, PI, PP, DPP, MIRR, serta mengaktifkan/menonaktifkan selubung Nilai Nominal di atas kolom PV.
2. **Manipulasi Langsung WACC & Pilar Arus Kas Tahun 0–5:** Menggeser tuas WACC (4%–24%), pertumbuhan kas, atau inflasi secara *real-time* langsung mengubah ketinggian gedung NPV, warna cincin kelayakan (hijau/kuning/merah), serta posisi bola pada **Kurva Profil NPV 3D** dan **grafik SVG 2D**. Mahasiswa juga dapat mengklik langsung pilar tahun $CF_0..CF_5$ di ruang 3D untuk memodifikasi angka arus kas dan melihat dampaknya seketika.
3. **Alokasi Portofolio *Capital Rationing* & Penguncian Keputusan:** Mahasiswa memutuskan kombinasi proyek untuk didanai di bawah batas anggaran terbatas (default Rp 1.500 juta). Pilar Anggaran 3D berubah menjadi merah jika *over-budget*. Setelah menekan **Kunci Keputusan**, mesin *exact knapsack solver* menilai apakah portofolio mahasiswa optimal atau suboptimal dan menyajikan selisih NPV yang hilang.
4. **Simulator Kejutan Ekonomi (*Stress Test* 3D):** Lima skenario makro (*Normal*, *Kenaikan Suku Bunga +4%*, *Booming Permintaan +18%*, *Gangguan Rantai Pasok*, dan *Efisiensi AI & Bunga Turun*) secara instan memodifikasi seluruh parameter keuangan sekaligus mengubah suasana pencahayaan, kabut atmosfer, dan arah aliran partikel kas di panggung 3D.
5. **Studio Generator Kasus & Mutasi Adaptif GenAI:** Mahasiswa memilih tingkat kesulitan (*Dasar / Menengah / Menantang*), rezim makro, fokus sektor industri, atau menulis arahan khusus, lalu memicu pembuatan ulang seluruh skenario bisnis dan model arsitektur 3D secara dinamis—lengkap dengan umpan balik *explainable* yang memandu eksperimen selanjutnya.

---

## 5. Arsitektur dan Penerapan Generative AI (Fungsional & Aman)

### 5.1 Arsitektur Dua-Lapis (*Hybrid GenAI Engine*)
Implementasi GenAI dirancang dengan pendekatan *graceful hybrid* pada modul `js/genai-engine.js`:

* **Lapis 1 — *Live Google Gemini API* (Opsional):** Ketika pengguna memasukkan *API key* pribadinya di modal Pengaturan AI, aplikasi memanggil endpoint REST `generateContent` menggunakan model `gemini-2.5-flash` dengan `responseMimeType: "application/json"`. Keluaran JSON divalidasi dan disanitasi oleh fungsi `normalizeAIScenario()` (memastikan tepat 3 proyek, 6 titik arus kas dengan $CF_0 < 0$, sektor 3D valid, serta rentang WACC dan anggaran masuk akal) sehingga tidak mungkin merusak panggung 3D. Selain membangkitkan kasus, Gemini juga dapat memberikan komentar dosen *Socratic* dan pertanyaan refleksi atas keputusan portofolio mahasiswa.
* **Lapis 2 — *Smart Adaptive Procedural Generator* (Default Tanpa API Key):** Demi keandalan demonstrasi publik di GitHub Pages (tanpa memaksa penilai menyediakan kunci API berbayar), aplikasi menyediakan mesin pembangkit skenario finansial berbasis arketipe (*star*, *front-loaded*, *back-loaded*, dan *trap*) dengan variasi stokastik terkalibrasi, pemilihan sektor 3D dinamis, deteksi otomatis konflik NPV vs IRR, serta *coach* diagnostik berbasis perhitungan eksak. UI secara transparan menampilkan lencana status (**"Live Gemini AI Aktif"** atau **"Mode Demo Lokal (GenAI)"**).

### 5.2 Keamanan Kredensial & Akurasi Matematis
* **Zero Hardcoded Secrets:** Tidak ada *API key* atau rahasia yang tertanam di kode sumber maupun repositori publik. Kunci opsional pengguna hanya tersimpan di *sessionStorage* (default) atau *localStorage* apabila pengguna memilih opsi "Ingat di perangkat ini", dengan tombol hapus satu klik.
* **Pemisahan Perhitungan dari AI (*Deterministic Math Guardrail*):** Untuk mencegah halusinasi aritmetika LLM—yang sangat fatal dalam pendidikan keuangan—**seluruh angka evaluasi (NPV, IRR melalui Newton-Raphson + *bracketed bisection*, MIRR, PP, DPP, PI, matriks sensitivitas, *crossover rate*, serta optimasi *knapsack Capital Rationing*) dihitung secara eksak oleh `js/finance-engine.js`**, bukan dipercaya begitu saja dari teks AI. AI bertugas merancang konteks bisnis, struktur arus kas awal, parameter visual, dan narasi *coaching*, sedangkan kebenaran finansial selalu dijamin oleh mesin matematis deterministik.

---

## 6. Struktur Teknis & Rencana Publikasi

Aplikasi dibangun dengan arsitektur web statis **tanpa proses build (*zero-build*)** menggunakan HTML5, CSS3, JavaScript modular (`window.CapBudXR`), dan Three.js CDN (`three@0.128.0`) yang mudah dipublikasikan gratis ke **GitHub Pages**:

* `index.html` — Antarmuka utama, HUD 3D, modal WebAR, modal Pengaturan AI, dan layout cetak bukti belajar.
* `styles.css` — Sistem desain responsif (desktop & mobile) bertema *financial command deck* gelap-kontras tinggi serta *print stylesheet*.
* `js/finance-engine.js` — Mesin perhitungan *Capital Budgeting* deterministik presisi tinggi.
* `js/curriculum.js` — Struktur 5 modul 15–20 menit, kasus inti Nusantara Group, 5 skenario kejutan ekonomi, dan rubrik CPMK.
* `js/genai-engine.js` — Integrasi Generative AI dua-lapis (Live Gemini API + generator adaptif lokal & *coach* diagnostik).
* `js/scene3d.js` — Visualisasi Three.js VR 3D, model sektor prosedural, Kurva NPV 3D, Pilar Anggaran 3D, *raycasting*, hook WebAR, dan *fallback* Kanvas Isometrik 2.5D.
* `js/app.js` — Orkestrator state, *timer* belajar, grafik SVG *NPV Profile*, *persistence localStorage*, mode kamera AR + *snapshot PNG*, dan laporan cetak PDF.
* `.nojekyll` & `README.md` — Konfigurasi publikasi GitHub Pages dan panduan penggunaan cepat.

---

## 7. Kesimpulan

**ArthaLab XR** membuktikan bahwa penggabungan **Web VR 3D, WebAR, dan Generative AI fungsional** mampu menjembatani kesenjangan antara rumus abstrak *Capital Budgeting* dan intuisi pengambilan keputusan keuangan di dunia nyata. Melalui lima titik interaksi aktif, durasi terstruktur 15–20 menit, pemisahan tegas antara kreativitas AI dan ketepatan matematis deterministik, serta desain statis siap *hosting* publik di GitHub Pages, prototipe ini memberikan pengalaman belajar mandiri yang mendalam (*immersive*), adaptif, dan siap dievaluasi langsung di lingkungan perkuliahan Manajemen Keuangan.
