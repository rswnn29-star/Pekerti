/**
 * CapBud XR — Engine Generative AI Dua-Lapis (Fungsional & Aman)
 *
 * Lapis 1: Google Gemini API (Opsional, user memasukkan API Key sendiri di modal
 *          Pengaturan AI — TIDAK ADA API key yang di-hardcode sesuai RULES.md).
 * Lapis 2: Mesin Generator Skenario & Variasi Visual Adaptif Lokal (Zero-Key Fallback)
 *          yang langsung menghasilkan studi kasus realistis, angka terkalibrasi,
 *          parameter visual 3D baru, tantangan adaptif sesuai kelemahan pengguna,
 *          serta umpan balik coach berbasis data finansial aktual.
 */
(function (global) {
  'use strict';

  const CapBudXR = (global.CapBudXR = global.CapBudXR || {});

  const STORAGE_KEY_CFG = 'capbud_xr_ai_config_v1';

  const SECTOR_LIBRARY = {
    energy: {
      label: 'Energi Hijau',
      accent: '#10b981',
      buildingColor: '#0f766e',
      names: [
        ['PLTS Terapung Waduk', 'PLTS Waduk'],
        ['Baterai Microgrid Kampus', 'Microgrid'],
        ['Biodiesel Limbah Sawit', 'Biodiesel'],
        ['Pembangkit Biomassa Kota', 'Biomassa']
      ],
      summaries: [
        'Proyek transisi energi bersih dengan skema kontrak pasokan jangka panjang dan insentif hijau.',
        'Instalasi pembangkit efisiensi tinggi untuk menekan biaya listrik operasional tahunan.'
      ]
    },
    fnb: {
      label: 'F&B / Ritel',
      accent: '#f59e0b',
      buildingColor: '#b45309',
      names: [
        ['Cloud Kitchen Nusantara', 'CloudKit'],
        ['Gerai Matcha & Roti Artisan', 'MatchaHub'],
        ['Minimarket Otonom 24 Jam', 'SmartMart'],
        ['Kafe Drive-Thru Stasiun', 'DriveKafe']
      ],
      summaries: [
        'Ekspansi gerai ritel cepat saji berbasis analisis kepadatan trafik pelanggan.',
        'Model bisnis perputaran kas cepat dengan belanja modal modular yang mudah direplikasi.'
      ]
    },
    tech: {
      label: 'Teknologi AI',
      accent: '#a78bfa',
      buildingColor: '#5b21b6',
      names: [
        ['Data Center Edge Regional', 'Edge DC'],
        ['Platform SaaS Akuntansi UMKM', 'SaaS UMKM'],
        ['Asisten Diagnostik Klinik AI', 'Klinik AI'],
        ['Jaringan IoT Smart Campus', 'IoT Kampus']
      ],
      summaries: [
        'Investasi infrastruktur digital berpendapatan langganan (recurring revenue) dengan skalabilitas tinggi.',
        'Pengembangan produk AI berbasis cloud dengan biaya awal R&D dan akselerasi pasar di tahun ke-3.'
      ]
    },
    logistics: {
      label: 'Logistik Pintar',
      accent: '#38bdf8',
      buildingColor: '#1d4ed8',
      names: [
        ['Armada EV Kurir Perkotaan', 'EV Kurir'],
        ['Cold Storage Ekspor Pangan', 'ColdStore'],
        ['Hub Sortir Robotika Barat', 'Hub AI'],
        ['Terminal Peti Kemas Pintar', 'SmartPort']
      ],
      summaries: [
        'Modernisasi rantai pasok berpendingin dan pengiriman cepat untuk memangkas susut distribusi.',
        'Otomatisasi gudang dan armada listrik guna menurunkan biaya bahan bakar jangka panjang.'
      ]
    },
    manufacturing: {
      label: 'Manufaktur Modern',
      accent: '#fb7185',
      buildingColor: '#9f1239',
      names: [
        ['Pabrik Kemasan Biodegradable', 'EcoPack'],
        ['Lini Perakitan Baterai EV', 'Lini EV'],
        ['Pabrik Komponen Medis Lokal', 'MedikaPro'],
        ['Otomasi CNC Presisi Tinggi', 'CNC Pro']
      ],
      summaries: [
        'Ekspansi kapasitas produksi bernilai tambah tinggi untuk substitusi produk impor.',
        'Investasi lini mesin otomatis berstandar ekspor dengan peningkatan margin bertahap.'
      ]
    }
  };

  const SECTOR_KEYS = Object.keys(SECTOR_LIBRARY);

  const MACRO_PRESETS = {
    Normal: { waccRange: [0.09, 0.12], cfMult: 1.0, skyMood: 'clear-slate', weatherMode: 'calm', gridColor: '#22d3ee' },
    Ekspansi: { waccRange: [0.08, 0.105], cfMult: 1.12, skyMood: 'golden-horizon', weatherMode: 'boom', gridColor: '#34d399' },
    'Inflasi Tinggi': { waccRange: [0.125, 0.16], cfMult: 0.96, skyMood: 'amber-dusk', weatherMode: 'alert', gridColor: '#fbbf24' },
    Resesi: { waccRange: [0.115, 0.15], cfMult: 0.86, skyMood: 'crimson-storm', weatherMode: 'storm', gridColor: '#f87171' }
  };

  function getConfig() {
    try {
      const raw = global.sessionStorage.getItem(STORAGE_KEY_CFG) || global.localStorage.getItem(STORAGE_KEY_CFG);
      if (!raw) return { apiKey: '', persist: false, model: 'gemini-2.5-flash' };
      const parsed = JSON.parse(raw);
      return {
        apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
        persist: Boolean(parsed.persist),
        model: parsed.model || 'gemini-2.5-flash'
      };
    } catch {
      return { apiKey: '', persist: false, model: 'gemini-2.5-flash' };
    }
  }

  function saveConfig(cfg) {
    const clean = {
      apiKey: (cfg.apiKey || '').trim(),
      persist: Boolean(cfg.persist),
      model: cfg.model || 'gemini-2.5-flash'
    };
    try {
      if (clean.persist && clean.apiKey) {
        global.localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(clean));
        global.sessionStorage.removeItem(STORAGE_KEY_CFG);
      } else {
        global.localStorage.removeItem(STORAGE_KEY_CFG);
        if (clean.apiKey) {
          global.sessionStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(clean));
        } else {
          global.sessionStorage.removeItem(STORAGE_KEY_CFG);
        }
      }
    } catch {
      // Ignore storage quota issues
    }
    return clean;
  }

  function hasLiveKey() {
    return getConfig().apiKey.length >= 10;
  }

  function randBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function randInt(min, max) {
    return Math.floor(randBetween(min, max + 1));
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function roundTo(val, step = 10) {
    return Math.round(val / step) * step;
  }

  /**
   * Membuat 3 proyek finansial konsisten berdasarkan profil target pedagogis
   */
  function generateLocalScenario(options = {}) {
    const FE = CapBudXR.FinanceEngine;
    const difficulty = options.difficulty || 'Menengah';
    const macroRegime = options.macroRegime || 'Normal';
    const focusSector = options.sector || 'mixed';
    const weakness = options.weakness || null;
    const customPrompt = (options.customPrompt || '').trim();

    const macro = MACRO_PRESETS[macroRegime] || MACRO_PRESETS.Normal;
    const wacc = Math.round(randBetween(macro.waccRange[0], macro.waccRange[1]) * 200) / 200; // kelipatan 0.5%

    // Pilih 3 sektor berbeda (atau fokus sektor tertentu + 2 sektor pembanding)
    let chosenSectors = [];
    if (focusSector !== 'mixed' && SECTOR_LIBRARY[focusSector]) {
      chosenSectors.push(focusSector);
      const others = SECTOR_KEYS.filter((k) => k !== focusSector);
      while (chosenSectors.length < 3) {
        const next = pick(others);
        if (!chosenSectors.includes(next)) chosenSectors.push(next);
      }
    } else {
      const pool = [...SECTOR_KEYS];
      while (chosenSectors.length < 3 && pool.length) {
        const idx = Math.floor(Math.random() * pool.length);
        chosenSectors.push(pool.splice(idx, 1)[0]);
      }
    }

    // Skala tantangan berdasarkan tingkat kesulitan & kelemahan belajar
    const diffScale = difficulty === 'Dasar' ? 0.9 : difficulty === 'Menantang' ? 1.25 : 1.0;

    // Buat 3 arketipe agar kasus selalu bernilai pedagogis tinggi:
    // A: Skala besar & NPV unggul (atau jebakan NPV tipis bila 'Menantang')
    // B: Skala kecil, front-loaded, IRR & PI sangat tinggi
    // C: Back-loaded (sensitif WACC) atau proyek berisiko NPV negatif di kondisi Resesi/Inflasi
    const capA = roundTo(randBetween(950, 1300) * diffScale, 50);
    const capB = roundTo(randBetween(400, 560) * diffScale, 50);
    const capC = roundTo(randBetween(750, 1050) * diffScale, 50);

    const makeFlows = (capex, archetype) => {
      const baseMult = macro.cfMult * (archetype === 'trap' ? 0.88 : archetype === 'star' ? 1.18 : 1.06);
      const totalTarget = capex * (1 + wacc * 2.5) * baseMult;
      const weights =
        archetype === 'front'
          ? [0.30, 0.27, 0.20, 0.13, 0.10]
          : archetype === 'back'
          ? [0.09, 0.14, 0.20, 0.26, 0.31]
          : archetype === 'trap'
          ? [0.16, 0.18, 0.20, 0.22, 0.24]
          : [0.17, 0.19, 0.21, 0.21, 0.22];

      // Tambahkan variasi stokastik kecil agar unik setiap generasi
      const flows = weights.map((w) =>
        Math.max(40, roundTo(totalTarget * w * randBetween(0.95, 1.06), 10))
      );
      return [-capex, ...flows];
    };

    const forceTrap =
      difficulty === 'Menantang' ||
      macroRegime === 'Resesi' ||
      weakness === 'risk_sensitivity' ||
      Math.random() < 0.38;

    const archetypeA = 'star';
    const archetypeB = 'front';
    const archetypeC = forceTrap ? 'trap' : 'back';

    const usedNames = new Set();
    const pickUniqueName = (sectorKey) => {
      const list = SECTOR_LIBRARY[sectorKey].names;
      for (const pair of list) {
        if (!usedNames.has(pair[0])) {
          usedNames.add(pair[0]);
          return pair;
        }
      }
      return [list[0][0] + ' II', list[0][1] + '2'];
    };

    const caps = [capA, capB, capC];
    const archetypes = [archetypeA, archetypeB, archetypeC];
    const codes = ['A', 'B', 'C'];
    const ids = ['proj-a', 'proj-b', 'proj-c'];
    const riskProfiles = [
      { sens: 0.85, infl: 0.6, note: 'Skala modal besar dengan kontrak pendapatan relatif stabil.' },
      { sens: 1.15, infl: 0.95, note: 'Perputaran kas sangat cepat (front-loaded), cocok menahan risiko bunga.' },
      { sens: 1.4, infl: 1.25, note: 'Eksposur risiko tinggi; arus kas besar terkonsentrasi di tahun-tahun akhir.' }
    ];

    const projects = chosenSectors.map((secKey, idx) => {
      const lib = SECTOR_LIBRARY[secKey];
      const [fullName, shortName] = pickUniqueName(secKey);
      const flows = makeFlows(caps[idx], archetypes[idx]);
      return {
        id: ids[idx],
        code: codes[idx],
        name: fullName,
        shortName,
        sector: secKey,
        sectorLabel: lib.label,
        accent: lib.accent,
        buildingColor: lib.buildingColor,
        summary: pick(lib.summaries),
        riskNote: riskProfiles[idx].note,
        riskSensitivity: roundTo(riskProfiles[idx].sens * 100, 1) / 100,
        inflationExposure: riskProfiles[idx].infl,
        cashFlows: flows
      };
    });

    // Pastikan jika bukan forceTrap tetapi proyek C kebetulan terlalu lemah atau terlalu kuat, tetap valid
    // Atur anggaran Capital Rationing yang menarik: muat A+B atau B+C, tapi TIDAK muat A+C maupun A+B+C
    const budgetCandidates = capA + capB + 50;
    const maxAllowed = capA + capC - 100;
    const budget = roundTo(
      Math.max(capA + 100, Math.min(maxAllowed, budgetCandidates)),
      50
    );

    const companyRoots = ['Cakrawala', 'Surya Karya', 'Mandala', 'Nusantara', 'Garuda Prima', 'Khatulistiwa', 'Samudra'];
    const companySuffix = ['Holdings', 'Ventura', 'Group', 'Investama', 'Capital'];
    const title = customPrompt
      ? `Simulasi: ${customPrompt.slice(0, 38)}${customPrompt.length > 38 ? '…' : ''}`
      : `Portofolio ${pick(companyRoots)} ${pick(companySuffix)}`;

    let weaknessNote = '';
    if (weakness && CapBudXR.Curriculum.CPMK_LABELS[weakness]) {
      weaknessNote = ` Variasi ini diadaptasi khusus untuk melatih penguasaan Anda pada: ${CapBudXR.Curriculum.CPMK_LABELS[weakness]}.`;
    }

    const evals = projects.map((p) =>
      FE.evaluateProject(p, { wacc, cfShockPct: 0, rateShockPct: 0, capexShockPct: 0, inflationShiftPct: 0, growthBoostPct: 0 })
    );
    const bestNpvProj = [...evals].sort((a, b) => b.npv - a.npv)[0];
    const bestIrrProj = [...evals].sort((a, b) => (b.irr || -9) - (a.irr || -9))[0];
    const hasConflict = bestNpvProj.projectId !== bestIrrProj.projectId;

    return {
      id: `genai-local-${Date.now()}`,
      source: 'local-genai',
      sourceLabel: 'Mode Demo Lokal (Simulasi GenAI)',
      title,
      difficulty,
      macroRegime,
      sectorMix: projects.map((p) => p.sectorLabel).join(' • '),
      context:
        `Di tengah kondisi ekonomi ${macroRegime.toLowerCase()} (WACC awal ${FE.formatPct(wacc, 1)}), manajemen memiliki batas anggaran ${FE.formatIDR(budget)}. Bandingkan tiga kandidat proyek baru berikut${customPrompt ? ` sesuai fokus "${customPrompt}"` : ''} dan tentukan keputusan investasi terbaik.` +
        weaknessNote,
      learningObjective: hasConflict
        ? `Temukan konflik skala/durasi antara Proyek ${bestIrrProj.code} (IRR tertinggi) dan Proyek ${bestNpvProj.code} (NPV tertinggi), lalu optimalkan alokasi anggaran.`
        : `Uji ketahanan ketiga proyek terhadap lonjakan WACC +4% dan identifikasi proyek yang paling berisiko turun menjadi NPV negatif.`,
      budget,
      wacc,
      projects,
      visualTheme: {
        skyMood: macro.skyMood,
        weatherMode: macro.weatherMode,
        gridColor: macro.gridColor
      },
      aiNote: hasConflict
        ? `Konflik NPV vs IRR aktif otomatis: ${bestIrrProj.code} unggul IRR, ${bestNpvProj.code} unggul NPV.`
        : `Skenario tekanan & alokasi modal disusun pada tingkat ${difficulty}.`
    };
  }

  /**
   * Sanitasi & validasi JSON keluaran Gemini API agar tidak pernah merusak scene 3D
   */
  function normalizeAIScenario(raw, fallbackOptions) {
    if (!raw || !Array.isArray(raw.projects) || raw.projects.length !== 3) {
      throw new Error('Format proyek dari AI tidak lengkap (harus tepat 3 proyek).');
    }
    const macro = MACRO_PRESETS[raw.macroRegime] || MACRO_PRESETS[fallbackOptions.macroRegime] || MACRO_PRESETS.Normal;
    const codes = ['A', 'B', 'C'];
    const ids = ['proj-a', 'proj-b', 'proj-c'];

    const projects = raw.projects.map((p, idx) => {
      const secKey = SECTOR_LIBRARY[p.sector] ? p.sector : SECTOR_KEYS[idx % SECTOR_KEYS.length];
      const lib = SECTOR_LIBRARY[secKey];
      let flows = Array.isArray(p.cashFlows) ? p.cashFlows.map(Number) : [];
      if (flows.length !== 6 || flows.some((v) => !Number.isFinite(v))) {
        throw new Error(`Arus kas Proyek ${codes[idx]} tidak valid (harus 6 angka: CF0..CF5).`);
      }
      // Pastikan CF0 negatif (investasi awal)
      if (flows[0] > 0) flows[0] = -Math.abs(flows[0]);
      if (flows[0] === 0) flows[0] = -500;
      flows = flows.map((v) => Math.round(v));

      return {
        id: ids[idx],
        code: codes[idx],
        name: String(p.name || lib.names[0][0]).slice(0, 38),
        shortName: String(p.shortName || p.name || lib.names[0][1]).slice(0, 14),
        sector: secKey,
        sectorLabel: lib.label,
        accent: lib.accent,
        buildingColor: lib.buildingColor,
        summary: String(p.summary || lib.summaries[0]).slice(0, 220),
        riskNote: String(p.riskNote || 'Evaluasi sensitivitas terhadap perubahan WACC.').slice(0, 180),
        riskSensitivity: Math.max(0.6, Math.min(1.8, Number(p.riskSensitivity) || 1.0)),
        inflationExposure: Math.max(0.4, Math.min(1.6, Number(p.inflationExposure) || 1.0)),
        cashFlows: flows
      };
    });

    const wacc = Math.max(0.05, Math.min(0.22, Number(raw.wacc) || 0.10));
    const sumCapex = projects.reduce((acc, p) => acc + Math.abs(p.cashFlows[0]), 0);
    const rawBudget = Number(raw.budget) || sumCapex * 0.65;
    const budget = Math.max(
      Math.max(...projects.map((p) => Math.abs(p.cashFlows[0]))) + 50,
      Math.min(sumCapex - 100, Math.round(rawBudget / 50) * 50)
    );

    return {
      id: `genai-gemini-${Date.now()}`,
      source: 'live-gemini',
      sourceLabel: 'Live Gemini AI',
      title: String(raw.title || 'Studi Kasus Investasi AI').slice(0, 56),
      difficulty: fallbackOptions.difficulty || 'Menengah',
      macroRegime: raw.macroRegime || fallbackOptions.macroRegime || 'Normal',
      sectorMix: projects.map((p) => p.sectorLabel).join(' • '),
      context: String(raw.context || 'Evaluasi tiga kandidat proyek investasi berdasarkan NPV, IRR, PI, dan batas anggaran perusahaan.').slice(0, 420),
      learningObjective: String(raw.learningObjective || 'Bandingkan kriteria NPV, IRR, dan risiko arus kas di ruang 3D.').slice(0, 240),
      budget,
      wacc,
      projects,
      visualTheme: {
        skyMood: macro.skyMood,
        weatherMode: macro.weatherMode,
        gridColor: macro.gridColor
      },
      aiNote: String(raw.aiNote || 'Dihasilkan secara langsung oleh Google Gemini AI dengan parameter visual 3D.').slice(0, 200)
    };
  }

  /**
   * Panggil Google Gemini API REST endpoint dengan JSON structured output
   */
  async function callGeminiJSON(promptText) {
    const cfg = getConfig();
    if (!cfg.apiKey) throw new Error('API Key belum diisi.');

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
        generationConfig: {
          temperature: 0.85,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status}: ${errText.slice(0, 140)}`);
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Respons Gemini tidak berisi teks JSON.');
    const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    return JSON.parse(cleaned);
  }

  /**
   * Generator utama skenario + visual 3D (mencoba Live Gemini jika tersedia,
   * atau langsung memakai Smart Local Procedural Generator tanpa gagal).
   */
  async function generateScenario(options = {}) {
    const useLive = hasLiveKey() && options.forceLocal !== true;
    if (useLive) {
      const weaknessLabel =
        options.weakness && CapBudXR.Curriculum.CPMK_LABELS[options.weakness]
          ? CapBudXR.Curriculum.CPMK_LABELS[options.weakness]
          : 'Tidak ada kelemahan spesifik';

      const prompt = [
        'Anda adalah perancang kurikulum Manajemen Keuangan untuk media pembelajaran AR/VR 3D di Indonesia.',
        'Hasilkan SATU objek JSON valid (tanpa teks tambahan) untuk studi kasus Capital Budgeting 3 proyek berumur 5 tahun (satuan: juta Rupiah).',
        `Tingkat kesulitan: ${options.difficulty || 'Menengah'}.`,
        `Kondisi makro: ${options.macroRegime || 'Normal'}.`,
        `Fokus sektor: ${options.sector === 'mixed' ? 'Campuran 3 sektor berbeda' : options.sector}.`,
        `Permintaan khusus pengguna: ${options.customPrompt || 'Buat konflik pedagogis NPV vs IRR atau Capital Rationing yang menarik'}.`,
        `Target adaptif kelemahan mahasiswa: ${weaknessLabel}.`,
        'Sektor yang diizinkan untuk field "sector": "energy", "fnb", "tech", "logistics", "manufacturing".',
        'Skema JSON wajib:',
        '{',
        '  "title": "string pendek bahasa Indonesia",',
        '  "macroRegime": "Normal | Ekspansi | Inflasi Tinggi | Resesi",',
        '  "context": "narasi 2 kalimat kasus bisnis Indonesia",',
        '  "learningObjective": "1 kalimat tujuan belajar",',
        '  "wacc": 0.10,',
        '  "budget": 1500,',
        '  "aiNote": "catatan jebakan konseptual yang dirancang AI",',
        '  "projects": [',
        '    {',
        '      "name": "string max 35 karakter",',
        '      "shortName": "string max 12 karakter",',
        '      "sector": "energy|fnb|tech|logistics|manufacturing",',
        '      "summary": "1 kalimat deskripsi bisnis",',
        '      "riskNote": "1 kalimat catatan risiko arus kas",',
        '      "riskSensitivity": 0.9,',
        '      "inflationExposure": 0.8,',
        '      "cashFlows": [-1000, 300, 320, 340, 360, 380]',
        '    }',
        '  ]',
        '}',
        'Pastikan "projects" berisi tepat 3 proyek, "cashFlows" tepat 6 angka dengan indeks 0 negatif (investasi awal), dan "budget" memungkinkan memilih 2 proyek tetapi tidak ketiganya.'
      ].join('\n');

      try {
        const raw = await callGeminiJSON(prompt);
        return { scenario: normalizeAIScenario(raw, options), usedLive: true, fallbackReason: null };
      } catch (err) {
        return {
          scenario: generateLocalScenario(options),
          usedLive: false,
          fallbackReason: err.message
        };
      }
    }

    // Simulasi latensi singkat agar transisi AI terasa organik
    await new Promise((r) => setTimeout(r, 380));
    return { scenario: generateLocalScenario(options), usedLive: false, fallbackReason: null };
  }

  /**
   * Analisis Keputusan Portofolio & Umpan Balik Coach AI (Explainable, bukan chatbot kosong)
   */
  function analyzeDecision({ scenario, evaluations, selectedIds, budget, wacc, params }) {
    const FE = CapBudXR.FinanceEngine;
    const optimal = FE.solveCapitalRationing(evaluations, budget);
    const selectedEvals = evaluations.filter((e) => selectedIds.includes(e.projectId));
    const totalCost = selectedEvals.reduce((a, e) => a + e.initialInvestment, 0);
    const totalNpv = selectedEvals.reduce((a, e) => a + e.npv, 0);
    const overBudget = totalCost > budget + 0.01;
    const chosenSet = [...selectedIds].sort().join(',');
    const optSet = [...optimal.optimalIds].sort().join(',');
    const isOptimal = !overBudget && chosenSet === optSet;

    const bestSingleNpv = [...evaluations].sort((a, b) => b.npv - a.npv)[0];
    const bestSingleIrr = [...evaluations].sort((a, b) => (b.irr || -9) - (a.irr || -9))[0];
    const negSelected = selectedEvals.filter((e) => e.npv < 0);

    let verdict = 'Perlu Perbaikan';
    let tone = 'warning';
    let headline = '';
    const insights = [];
    const nextAction = [];

    if (selectedIds.length === 0) {
      verdict = 'Belum Ada Proyek Dipilih';
      tone = 'neutral';
      headline = 'Pilih minimal 1 menara proyek untuk dikunci dalam portofolio investasi Anda.';
      nextAction.push('Klik kartu atau menara proyek A, B, atau C lalu tekan Kunci Keputusan.');
    } else if (overBudget) {
      verdict = 'Melebihi Batas Anggaran!';
      tone = 'danger';
      headline = `Total modal ${FE.formatIDR(totalCost)} melampaui pagu ${FE.formatIDR(budget)} sebesar ${FE.formatIDR(totalCost - budget)}.`;
      insights.push(`Di dunia nyata (Capital Rationing), kombinasi ini tidak dapat didanai seluruhnya tanpa penerbitan utang/ekuitas tambahan.`);
      nextAction.push(`Lepas salah satu proyek agar Pilar Anggaran 3D turun di bawah batas ${FE.formatIDR(budget)}.`);
    } else if (isOptimal) {
      verdict = 'Keputusan Optimal! 🏆';
      tone = 'success';
      headline = `Portofolio [${selectedEvals.map((e) => e.code).join(' + ')}] memaksimalkan kekayaan bersih perusahaan sebesar ${FE.formatIDR(totalNpv)}.`;
      if (bestSingleNpv.projectId !== bestSingleIrr.projectId) {
        insights.push(`Anda berhasil menavigasi konflik NPV vs IRR (${bestSingleIrr.code} unggul IRR ${FE.formatPct(bestSingleIrr.irr)}, sedangkan ${bestSingleNpv.code} unggul NPV ${FE.formatIDR(bestSingleNpv.npv)}).`);
      }
      insights.push(`Sisa kas yang tidak terpakai: ${FE.formatIDR(budget - totalCost)} (utilisasi ${FE.formatPct(totalCost / budget, 1)}).`);
      nextAction.push('Coba aktifkan Kejutan "Kenaikan Suku Bunga +4%" untuk menguji apakah portofolio optimal ini tetap tahan banting!');
    } else if (negSelected.length > 0) {
      verdict = 'Memuat Proyek NPV Negatif';
      tone = 'danger';
      headline = `Anda memasukkan proyek ${negSelected.map((e) => e.code).join(', ')} yang justru menggerus nilai perusahaan (NPV < 0).`;
      insights.push(`Pada WACC efektif ${FE.formatPct(wacc, 1)}, arus kas masa depan proyek tersebut tidak cukup menutup biaya modal dan investasi awal.`);
      nextAction.push(`Hapus proyek berwarna merah di panggung 3D. Kombinasi terbaik saat ini menghasilkan ${FE.formatIDR(optimal.optimalNPV)}.`);
    } else {
      const gap = optimal.optimalNPV - totalNpv;
      verdict = 'Layak, Belum Maksimal';
      tone = 'warning';
      headline = `Portofolio Anda menghasilkan ${FE.formatIDR(totalNpv)}, namun masih tertinggal ${FE.formatIDR(gap)} dari kombinasi optimal.`;
      const optCodes = evaluations.filter((e) => optimal.optimalIds.includes(e.projectId)).map((e) => e.code).join(' + ');
      insights.push(`Bandingkan rasio Profitability Index (PI) tiap proyek untuk memaksimalkan nilai per Rupiah anggaran yang diinvestasikan.`);
      insights.push(`Kombinasi optimal saat ini pada WACC ${FE.formatPct(wacc, 1)} adalah [${optCodes}] (Total NPV ${FE.formatIDR(optimal.optimalNPV)}).`);
      nextAction.push('Coba ubah kombinasi proyek pada panel Portofolio dan lihat lonjakan Total NPV di Pilar 3D.');
    }

    // Tambahkan komentar sensitivitas
    if (params.rateShockPct > 0.01) {
      const frag = [...evaluations].sort((a, b) => a.frontLoadRatio - b.frontLoadRatio)[0];
      insights.push(`Efek suku bunga tinggi terlihat paling tajam pada Proyek ${frag.code} karena porsi arus kas awalnya paling kecil (${FE.formatPct(frag.frontLoadRatio, 0)} di Tahun 1–2).`);
    }

    return {
      verdict,
      tone,
      headline,
      insights,
      nextAction,
      isOptimal,
      overBudget,
      totalCost,
      totalNpv,
      optimalIds: optimal.optimalIds,
      optimalNPV: optimal.optimalNPV,
      optimalCost: optimal.optimalCost,
      sourceLabel: hasLiveKey() ? 'Analisis Eksak + Gemini Ready' : 'Coach Diagnostik Adaptif'
    };
  }

  /**
   * Analisis lanjutan via Live Gemini API jika pengguna mengaktifkan API Key
   */
  async function enhanceFeedbackWithGemini(baseAnalysis, scenario, evaluations, selectedIds) {
    if (!hasLiveKey()) return null;
    const FE = CapBudXR.FinanceEngine;
    const summaryLines = evaluations
      .map(
        (e) =>
          `Proyek ${e.code} (${e.name}): Investasi=${FE.formatIDR(e.initialInvestment)}, NPV=${FE.formatIDR(e.npv)}, IRR=${FE.formatPct(e.irr)}, PI=${FE.round(e.pi, 2)}, PP=${FE.formatYears(e.payback)}, Status=${e.status}`
      )
      .join('\n');

    const prompt = [
      'Anda adalah dosen pembimbing Manajemen Keuangan yang memberi umpan balik singkat & tajam (bahasa Indonesia).',
      `Kasus: ${scenario.title} | Anggaran: ${FE.formatIDR(scenario.budget)} | WACC efektif: ${FE.formatPct(evaluations[0].effectiveWacc, 1)}.`,
      summaryLines,
      `Pilihan mahasiswa: ${selectedIds.join(', ') || 'Kosong'}. Putusan matematis: ${baseAnalysis.verdict}.`,
      'Kembalikan JSON valid: {"coachComment":"maks 2 kalimat insight konseptual tajam","socraticQuestion":"1 pertanyaan pancingan singkat untuk eksplorasi WACC/risiko selanjutnya"}'
    ].join('\n');

    try {
      return await callGeminiJSON(prompt);
    } catch {
      return null;
    }
  }

  /**
   * Rekomendasi visual untuk proyek (mengubah bentuk bangunan 3D & ikon sektor)
   */
  function getSectorMeta(sectorKey) {
    return SECTOR_LIBRARY[sectorKey] || SECTOR_LIBRARY.energy;
  }

  CapBudXR.GenAIEngine = {
    getConfig,
    saveConfig,
    hasLiveKey,
    generateScenario,
    analyzeDecision,
    enhanceFeedbackWithGemini,
    getSectorMeta,
    SECTOR_LIBRARY
  };
})(window);
