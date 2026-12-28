# ArthaLab XR — Media Pembelajaran AR/VR & GenAI Manajemen Keuangan (STIMI-YAPMI Makassar)

**ArthaLab XR** adalah aplikasi web pembelajaran interaktif **tanpa login** (*zero-build*, siap **GitHub Pages** / **Netlify Drop**) untuk mata kuliah **Manajemen Keuangan**, topik **Capital Budgeting** (*NPV, IRR, MIRR, Payback Period, Discounted Payback Period, Profitability Index, Capital Rationing,* dan *Analisis Sensitivitas Risiko*) di **STIMI-YAPMI Makassar**.

* **[index.html](index.html)** — Landing page publik berlogo resmi STIMI-YAPMI Makassar (langsung masuk tanpa username & password).
* **[app.html](app.html)** — Simulator Web VR 3D, WebAR, dan Studio GenAI interaktif (mendukung `app.html?mode=ar`).
* **[assets/](assets/)** — Salinan logo resmi STIMI-YAPMI Makassar (`logo-stimi.jpg`, `logo-stimi.png`, `logo-stimi.ico`).

## Fitur Utama
* **Web VR 3D Eksploratif (Three.js):** 3 menara proyek arsitektural prosedural yang bentuknya mengikuti sektor industri, fondasi $CF_0$ di bawah panggung vs kolom *Present Value* (PV) dan selubung *Nominal*, **Pilar Anggaran 3D**, **Kurva Profil NPV 3D**, serta pencahayaan *stress test* makroekonomi.
* **WebAR Terintegrasi:** Mode kamera belakang (*passthrough* transparan) dengan reticle penempatan, kontrol skala/rotasi, dan unduhan **Snapshot PNG** — dilengkapi **Simulasi AR Meja** untuk evaluasi di laptop tanpa kamera.
* **Fallback Otomatis Offline:** Jika perangkat tidak mendukung WebGL atau CDN Three.js terblokir, aplikasi otomatis beralih ke visualisasi **Isometrik 2.5D Interaktif** yang tetap bisa diklik.
* **Generative AI Dua-Lapis (Fungsional, Bukan Sekadar Chatbot):**
  * **Mode Demo Lokal (Built-In, Tanpa API Key):** Langsung membangkitkan studi kasus baru, angka terkalibrasi, arsitektur bangunan 3D baru, variasi adaptif berbasis CPMK terlemah, serta *coach* diagnostik.
  * **Live Google Gemini API (Opsional):** Pengguna dapat memasukkan kunci API Gemini pribadi melalui tombol status AI di bilah atas (*tidak ada API key yang ditanam di kode sumber*).
* **5 Titik Interaksi Aktif:** Inspeksi menara 3D, kontrol WACC & edit arus kas langsung via pilar 3D, alokasi portofolio *Capital Rationing*, simulator 5 *Kejutan Ekonomi*, dan generator kasus adaptif GenAI.
* **Alur Belajar Terstruktur 15–20 Menit:** 5 modul berwaktu, *session timer*, kuis *checkpoint*, pelacakan 4 indikator CPMK, dan cetak/simpan PDF **Bukti Belajar**.

## Cara Menjalankan Lokal
1. Buka file [index.html](index.html) langsung di browser modern (Chrome / Edge / Firefox / Safari).
   * Aplikasi tidak menggunakan ES module *import* atau server wajib sehingga berjalan lancar baik melalui `file://` maupun `https://`.
   * *Catatan:* Fitur kamera AR langsung membutuhkan konteks aman (`https://` seperti GitHub Pages atau `http://localhost`).

## Cara Publikasi ke GitHub Pages (5 Menit)
1. Buat repositori publik baru di GitHub (mis. `capbud-xr-manajemen-keuangan`).
2. Unggah **seluruh isi folder** `capbud-xr-manajemen-keuangan` ini ke branch `main` (pastikan file `index.html` dan `.nojekyll` berada di root repositori).
3. Buka **Settings → Pages**.
4. Pada bagian **Build and deployment → Source**, pilih **Deploy from a branch**, lalu pilih branch **`main`** dan folder **`/ (root)`**, kemudian klik **Save**.
5. Tunggu ±1–2 menit. Tautan publik HTTPS (`https://<username>.github.io/<nama-repo>/`) siap dibagikan untuk pengumpulan tugas dan uji Mode AR langsung dari smartphone!

## Dokumen Pendukung
* [LAPORAN_ANALISIS.md](LAPORAN_ANALISIS.md) — Draf lengkap Laporan Analisis Singkat (di bawah batas 5.000 kata) yang siap disalin ke Word/Google Docs dan diekspor ke PDF.

## Keamanan & Privasi
* Tidak ada kunci API atau kredensial sensitif di dalam repositori.
* Jika Anda mengaktifkan **Live Gemini AI**, kunci hanya disimpan di browser Anda (*sessionStorage* secara default) dan dapat dihapus kapan saja melalui tombol **Hapus Key**.
