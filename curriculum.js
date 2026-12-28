/**
 * CapBud XR — Kurikulum & Struktur Pembelajaran 15–20 Menit
 * 5 modul terpandu dengan target CPMK, waktu ideal, checkpoint interaktif,
 * preset studi kasus awal (dirancang memicu konflik NPV vs IRR),
 * dan skenario kejutan ekonomi.
 */
(function (global) {
  'use strict';

  const CapBudXR = (global.CapBudXR = global.CapBudXR || {});

  /**
   * Preset awal: Nusantara Energi Group
   * Sengaja dirancang agar Proyek B punya IRR & PI tertinggi (27,1% / 1,42),
   * sedangkan Proyek A punya NPV tertinggi (+Rp 282 jt) pada WACC 10%,
   * dan Proyek C paling rentan kenaikan suku bunga (back-loaded).
   * Capital Rationing (Budget Rp 1.500 jt) → Optimal: Proyek A + B!
   */
  const INITIAL_SCENARIO = {
    id: 'preset-nusantara-01',
    source: 'curated',
    sourceLabel: 'Studi Kasus Inti',
    title: 'Ekspansi Strategis Nusantara Group',
    difficulty: 'Menengah',
    macroRegime: 'Normal',
    sectorMix: 'Energi • F&B • Logistik',
    context:
      'Dewan direksi memiliki batas modal investasi sebesar Rp 1.500 juta pada biaya modal (WACC) awal 10%. Tersedia 3 kandidat proyek berumur 5 tahun dengan karakteristik skala dan pola arus kas yang sangat berbeda. Evaluasi secara 3D untuk memaksimalkan nilai perusahaan.',
    learningObjective:
      'Membedakan kriteria NPV vs IRR saat terjadi konflik skala proyek serta menyusun portofolio optimal di bawah kendala modal terbatas (Capital Rationing).',
    budget: 1500,
    wacc: 0.10,
    projects: [
      {
        id: 'proj-a',
        code: 'A',
        name: 'PLTS Atap Nusantara',
        shortName: 'PLTS Atap',
        sector: 'energy',
        sectorLabel: 'Energi Hijau',
        accent: '#10b981',
        buildingColor: '#0f766e',
        summary: 'Instalasi panel surya skala industri dengan kontrak jual listrik stabil selama 5 tahun.',
        riskNote: 'Investasi awal besar, namun arus kas stabil dan terlindung dari inflasi energi.',
        riskSensitivity: 0.85,
        inflationExposure: 0.55,
        cashFlows: [-1000, 300, 320, 350, 360, 380]
      },
      {
        id: 'proj-b',
        code: 'B',
        name: 'Kafe Modular KopiKita',
        shortName: 'KopiKita',
        sector: 'fnb',
        sectorLabel: 'F&B / Ritel',
        accent: '#f59e0b',
        buildingColor: '#b45309',
        summary: 'Pembukaan 4 gerai kopi ekspres di kawasan kampus & stasiun dengan perputaran kas sangat cepat.',
        riskNote: 'Modal kecil & cepat balik modal (front-loaded), namun skala nilai tambah absolut lebih kecil.',
        riskSensitivity: 1.15,
        inflationExposure: 1.0,
        cashFlows: [-450, 200, 195, 175, 140, 110]
      },
      {
        id: 'proj-c',
        code: 'C',
        name: 'Gudang Otomasi AI',
        shortName: 'Gudang AI',
        sector: 'logistics',
        sectorLabel: 'Logistik Pintar',
        accent: '#38bdf8',
        buildingColor: '#1d4ed8',
        summary: 'Transformasi gudang berbasis robotika dan prediksi permintaan AI. Manfaat terbesar muncul di tahun 4–5.',
        riskNote: 'Arus kas back-loaded — sangat sensitif terhadap lonjakan WACC/suku bunga.',
        riskSensitivity: 1.35,
        inflationExposure: 1.25,
        cashFlows: [-900, 120, 180, 290, 420, 560]
      }
    ],
    visualTheme: {
      skyMood: 'clear-slate',
      weatherMode: 'calm',
      gridColor: '#22d3ee'
    },
    aiNote: 'Dirancang dengan konflik klasik NPV vs IRR dan sensitivitas durasi arus kas.'
  };

  /**
   * 5 Skenario Kejutan Ekonomi (Titik Interaksi #4)
   */
  const ECONOMIC_SHOCKS = [
    {
      id: 'normal',
      label: 'Normal (Baseline)',
      badge: 'Netral',
      description: 'Kondisi ekonomi stabil sesuai asumsi dasar.',
      mood: 'calm',
      cfShockPct: 0,
      rateShockPct: 0,
      capexShockPct: 0,
      inflationShiftPct: 0,
      growthBoostPct: 0
    },
    {
      id: 'rate-hike',
      label: 'Kenaikan Suku Bunga +4%',
      badge: 'Tekanan',
      description: 'BI Rate naik tajam → WACC melonjak +400 bps. Amati proyek back-loaded!',
      mood: 'storm',
      cfShockPct: -0.05,
      rateShockPct: 0.04,
      capexShockPct: 0.02,
      inflationShiftPct: 0.015,
      growthBoostPct: 0
    },
    {
      id: 'boom',
      label: 'Booming Permintaan +18%',
      badge: 'Ekspansi',
      description: 'Pertumbuhan konsumsi & investasi mendorong arus kas masuk naik signifikan.',
      mood: 'boom',
      cfShockPct: 0.18,
      rateShockPct: -0.01,
      capexShockPct: 0,
      inflationShiftPct: 0,
      growthBoostPct: 0.03
    },
    {
      id: 'supply-shock',
      label: 'Gangguan Rantai Pasok',
      badge: 'Risiko',
      description: 'CAPEX membengkak +15% dan pendapatan operasional turun -18%.',
      mood: 'alert',
      cfShockPct: -0.18,
      rateShockPct: 0.015,
      capexShockPct: 0.15,
      inflationShiftPct: 0.025,
      growthBoostPct: -0.02
    },
    {
      id: 'deflation-tech',
      label: 'Efisiensi AI & Bunga Turun',
      badge: 'Peluang',
      description: 'WACC turun -2,5% dan efisiensi operasional mempercepat pertumbuhan kas.',
      mood: 'boom',
      cfShockPct: 0.08,
      rateShockPct: -0.025,
      capexShockPct: -0.04,
      inflationShiftPct: -0.01,
      growthBoostPct: 0.05
    }
  ];

  /**
   * 5 Modul Pembelajaran Terstruktur (Total 15–20 Menit)
   */
  const MODULES = [
    {
      id: 'orientasi',
      number: 1,
      title: 'Orientasi Ruang 3D & PV',
      durationMin: 3,
      timeRange: '0–3 mnt',
      cameraPreset: 'overview',
      tab: 'explore',
      goal: 'Memahami representasi 3D investasi awal (fondasi merah CF₀) vs arus kas masuk terdiskonto (menara PV Tahun 1–5).',
      instructions: [
        'Putar arena 3D dengan drag mouse/jari untuk melihat ketiga menara proyek dari segala sudut.',
        'Klik minimal 2 menara proyek langsung di panggung 3D (A, B, atau C) untuk melihat rincian arus kas per tahun.',
        'Aktifkan tombol "Mode Nominal vs PV" untuk menyaksikan bagaimana nilai waktu uang memendekkan batang tahun ke-5.'
      ],
      interactionTag: 'Titik Interaksi #1: Inspeksi 3D',
      quiz: {
        question: 'Mengapa tinggi batang biru/hijau Tahun ke-5 pada panggung 3D jauh lebih pendek saat ditampilkan sebagai Present Value (PV) dibanding nilai nominalnya?',
        options: [
          'Karena uang yang diterima 5 tahun lagi harus didiskontokan oleh biaya modal (WACC) sehingga nilainya hari ini lebih kecil.',
          'Karena perusahaan wajib memotong pajak sebesar 50% hanya pada tahun ke-5.',
          'Karena investasi awal CF₀ ditambahkan kembali di tahun ke-5.'
        ],
        correctIndex: 0,
        conceptTag: 'tvm_discounting',
        explanation:
          'Tepat! Sesuai prinsip Time Value of Money, PV = CFₜ / (1 + WACC)ᵗ. Semakin jauh waktu penerimaan (t besar) atau semakin tinggi WACC, semakin besar faktor diskontonya.'
      }
    },
    {
      id: 'npv-irr',
      number: 2,
      title: 'Eksperimen NPV vs IRR',
      durationMin: 4,
      timeRange: '3–7 mnt',
      cameraPreset: 'npvCurve',
      tab: 'controls',
      goal: 'Menguji konflik klasik antara NPV dan IRR serta menemukan titik potong crossover dengan menggeser WACC secara real-time.',
      instructions: [
        'Geser tuas WACC ke kanan (mis. dari 10% hingga 18%–22%) dan perhatikan perubahan tinggi menara NPV & bola pada Kurva NPV.',
        'Klik salah satu pilar tahun arus kas di 3D atau ubah nilai arus kas untuk melihat respons IRR secara langsung.',
        'Bandingkan proyek mana yang punya IRR tertinggi vs NPV tertinggi pada WACC dasar.'
      ],
      interactionTag: 'Titik Interaksi #2: Kontrol WACC & Kurva',
      quiz: {
        question: 'Jika dua proyek bersifat mutually exclusive (hanya boleh pilih satu), Proyek B memiliki IRR tertinggi tetapi Proyek A memiliki NPV terbesar pada WACC 10%. Pilihan terbaik bagi kekayaan pemegang saham adalah...',
        options: [
          'Proyek B, karena persentase IRR tinggi selalu berarti laba rupiah lebih besar.',
          'Proyek A, karena NPV mengukur tambahan kekayaan bersih absolut dalam Rupiah di atas biaya modal.',
          'Tolak keduanya karena terjadi pertentangan indikator.'
        ],
        correctIndex: 1,
        conceptTag: 'npv_vs_irr',
        explanation:
          'Benar! Konflik NPV vs IRR sering dipicu oleh perbedaan skala investasi atau waktu arus kas. NPV selalu menjadi acuan utama karena langsung mengukur pertambahan nilai perusahaan dalam satuan uang.'
      }
    },
    {
      id: 'rationing',
      number: 3,
      title: 'Payback, PI & Capital Rationing',
      durationMin: 4,
      timeRange: '7–11 mnt',
      cameraPreset: 'budget',
      tab: 'portfolio',
      goal: 'Mengalokasikan anggaran terbatas (Capital Rationing) untuk memaksimalkan total NPV perusahaan.',
      instructions: [
        'Amati Pilar Anggaran 3D (Budget Meter) yang menunjukkan batas maksimum modal perusahaan.',
        'Aktifkan/nonaktifkan kombinasi Proyek A, B, dan C untuk menguji total investasi terhadap batas anggaran.',
        'Kunci portofolio pilihan Anda dan cek analisis Profitability Index (PI) serta efisiensi modalnya.'
      ],
      interactionTag: 'Titik Interaksi #3: Alokasi Modal 3D',
      quiz: {
        question: 'Dalam kondisi dana terbatas (Capital Rationing), apa tujuan utama manajer keuangan saat memilih kombinasi proyek?',
        options: [
          'Memilih proyek dengan periode balik modal (Payback Period) tercepat saja.',
          'Memilih satu proyek tunggal termahal agar anggaran cepat habis.',
          'Memilih kombinasi proyek yang menghasilkan TOTAL NPV terbesar tanpa melebihi batas anggaran.'
        ],
        correctIndex: 2,
        conceptTag: 'capital_rationing',
        explanation:
          'Sempurna! Payback Period mengabaikan nilai waktu uang dan arus kas setelah balik modal. Di bawah kendala modal, kombinasi proyek dengan total NPV tertinggi (sering dipandu peringkat PI) adalah strategi optimal.'
      }
    },
    {
      id: 'risk-ai',
      number: 4,
      title: 'Uji Risiko & Variasi GenAI',
      durationMin: 5,
      timeRange: '11–16 mnt',
      cameraPreset: 'shock',
      tab: 'genai',
      goal: 'Menganalisis ketahanan arus kas di bawah guncangan makroekonomi dan menyelesaikan studi kasus baru hasil generasi AI.',
      instructions: [
        'Uji minimal 2 tombol Kejutan Ekonomi (mis. Kenaikan Suku Bunga +4% & Gangguan Rantai Pasok) dan amati menara mana yang jatuh menjadi MERAH.',
        'Buka tab GenAI Lab lalu tekan "Generate Kasus Baru" atau "Buat Variasi Adaptif" untuk menghasilkan proyek & visual 3D yang sepenuhnya baru!',
        'Kunci keputusan proyek terbaik Anda pada skenario baru untuk menerima umpan balik diagnostik AI.'
      ],
      interactionTag: 'Titik Interaksi #4 & #5: Shock + GenAI',
      quiz: {
        question: 'Saat suku bunga (WACC) melonjak tajam, proyek dengan karakteristik arus kas seperti apa yang mengalami penurunan NPV paling drastis?',
        options: [
          'Proyek back-loaded (arus kas besar terkonsentrasi di tahun ke-4 dan ke-5).',
          'Proyek front-loaded (arus kas cepat kembali di tahun ke-1 dan ke-2).',
          'Keduanya selalu turun dengan persentase yang persis sama.'
        ],
        correctIndex: 0,
        conceptTag: 'risk_sensitivity',
        explanation:
          'Mantap! Karena faktor diskonto (1 + WACC)ᵗ bersifat eksponensial terhadap waktu (t), lonjakan suku bunga menghukum proyek berdurasi panjang/back-loaded jauh lebih keras.'
      }
    },
    {
      id: 'evaluasi',
      number: 5,
      title: 'Refleksi & Bukti Belajar',
      durationMin: 3,
      timeRange: '16–20 mnt',
      cameraPreset: 'overview',
      tab: 'summary',
      goal: 'Meninjau skor penguasaan CPMK, mencoba Mode AR jika diinginkan, dan mengunduh/mencetak ringkasan hasil belajar.',
      instructions: [
        'Periksa skor 4 indikator penguasaan konsep (TVM/PV, NPV vs IRR, Capital Rationing, dan Risiko/Sensitivitas).',
        'Opsional: Tekan tombol "Mode AR" di bilah atas untuk menempatkan model 3D proyek di meja nyata melalui kamera perangkat.',
        'Isi catatan refleksi singkat lalu unduh/cetak Bukti Belajar sebagai dokumentasi penyelesaian tugas 15–20 menit.'
      ],
      interactionTag: 'Penyelesaian & Evaluasi CPMK',
      quiz: null
    }
  ];

  const CPMK_LABELS = {
    tvm_discounting: 'Nilai Waktu Uang & Diskonto (PV)',
    npv_vs_irr: 'Analisis Konflik NPV vs IRR',
    capital_rationing: 'Payback, PI & Capital Rationing',
    risk_sensitivity: 'Sensitivitas WACC & Risiko Makro'
  };

  CapBudXR.Curriculum = {
    INITIAL_SCENARIO,
    ECONOMIC_SHOCKS,
    MODULES,
    CPMK_LABELS,
    TOTAL_TARGET_MINUTES: 18
  };
})(window);
