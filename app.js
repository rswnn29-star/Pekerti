/**
 * CapBud XR — Orkestrator Utama Aplikasi Web AR/VR & GenAI
 * Menggabungkan Scene 3D, Mesin Perhitungan Keuangan, Kurikulum 15–20 menit,
 * Engine Generative AI dua-lapis, Mode WebAR, dan Bukti Belajar Cetak.
 */
(function (global) {
  'use strict';

  const FE = global.CapBudXR.FinanceEngine;
  const CUR = global.CapBudXR.Curriculum;
  const AI = global.CapBudXR.GenAIEngine;
  const Scene3D = global.CapBudXR.Scene3D;

  const STORAGE_KEY_PROGRESS = 'capbud_xr_progress_v1';

  // ==================== STATE UTAMA ====================
  const state = {
    scenario: deepClone(CUR.INITIAL_SCENARIO),
    activeModuleIdx: 0,
    activeTab: 'explore',
    focusedProjectId: CUR.INITIAL_SCENARIO.projects[0].id,
    selectedYear: null, // { projectId, yearIndex }
    portfolioSelectedIds: ['proj-a'],
    showNominalGhost: true,
    activeShockId: 'normal',
    params: {
      wacc: CUR.INITIAL_SCENARIO.wacc,
      cfShockPct: 0,
      rateShockPct: 0,
      capexShockPct: 0,
      inflationShiftPct: 0,
      growthBoostPct: 0
    },
    mood: 'calm',
    lastAnalysis: null,
    geminiDeepNote: null,
    isGenerating: false,
    arActive: false,
    arStream: null,
    arModeKind: 'desk', // 'camera' | 'desk'
    // Tracking Pembelajaran & 5 Titik Interaksi
    timerSec: 0,
    timerRunning: true,
    inspectedProjects: new Set([CUR.INITIAL_SCENARIO.projects[0].id]),
    toggledNominal: false,
    adjustedWacc: false,
    editedCashFlow: false,
    lockedDecisionCount: 0,
    testedShocks: new Set(['normal']),
    generatedCasesCount: 0,
    usedAR: false,
    quizAnswers: {}, // moduleId -> { selectedIndex, correct }
    cpmkScores: {
      tvm_discounting: 35,
      npv_vs_irr: 30,
      capital_rationing: 30,
      risk_sensitivity: 25
    },
    studentName: '',
    reflectionText: '',
    decisionHistory: [],
    // Draft form GenAI
    aiForm: {
      difficulty: 'Menengah',
      macroRegime: 'Normal',
      sector: 'mixed',
      customPrompt: ''
    }
  };

  let sceneApi = null;
  let toastTimer = null;
  let timerInterval = null;

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg, duration = 2900) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), duration);
  }

  function getEvaluations() {
    return state.scenario.projects.map((p) => FE.evaluateProject(p, state.params));
  }

  function bumpCpmk(key, delta) {
    const cur = state.cpmkScores[key] ?? 0;
    state.cpmkScores[key] = Math.max(0, Math.min(100, Math.round(cur + delta)));
  }

  function getWeakestCpmk() {
    const entries = Object.entries(state.cpmkScores);
    entries.sort((a, b) => a[1] - b[1]);
    return entries[0][0];
  }

  function saveProgress() {
    try {
      const payload = {
        timerSec: state.timerSec,
        cpmkScores: state.cpmkScores,
        quizAnswers: state.quizAnswers,
        lockedDecisionCount: state.lockedDecisionCount,
        generatedCasesCount: state.generatedCasesCount,
        testedShocks: Array.from(state.testedShocks),
        inspectedProjects: Array.from(state.inspectedProjects),
        adjustedWacc: state.adjustedWacc,
        editedCashFlow: state.editedCashFlow,
        toggledNominal: state.toggledNominal,
        usedAR: state.usedAR,
        studentName: state.studentName,
        reflectionText: state.reflectionText,
        decisionHistory: state.decisionHistory.slice(-8)
      };
      global.localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify(payload));
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
  }

  function loadProgress() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY_PROGRESS);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (typeof p.timerSec === 'number') state.timerSec = p.timerSec;
      if (p.cpmkScores) state.cpmkScores = { ...state.cpmkScores, ...p.cpmkScores };
      if (p.quizAnswers) state.quizAnswers = p.quizAnswers;
      if (typeof p.lockedDecisionCount === 'number') state.lockedDecisionCount = p.lockedDecisionCount;
      if (typeof p.generatedCasesCount === 'number') state.generatedCasesCount = p.generatedCasesCount;
      if (Array.isArray(p.testedShocks)) state.testedShocks = new Set(p.testedShocks);
      if (Array.isArray(p.inspectedProjects)) state.inspectedProjects = new Set(p.inspectedProjects);
      state.adjustedWacc = Boolean(p.adjustedWacc);
      state.editedCashFlow = Boolean(p.editedCashFlow);
      state.toggledNominal = Boolean(p.toggledNominal);
      state.usedAR = Boolean(p.usedAR);
      state.studentName = p.studentName || '';
      state.reflectionText = p.reflectionText || '';
      state.decisionHistory = Array.isArray(p.decisionHistory) ? p.decisionHistory : [];
    } catch {
      // Abaikan data lama tidak valid
    }
  }

  // ==================== TIMER 15–20 MENIT ====================
  function formatClock(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function startTimerLoop() {
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (state.timerRunning) {
        state.timerSec += 1;
        const el = document.getElementById('sessionTimer');
        if (el) el.textContent = formatClock(state.timerSec);
        if (state.timerSec % 15 === 0) saveProgress();
      }
    }, 1000);
  }

  // ==================== SINKRONISASI VISUAL 3D & HUD ====================
  function syncSceneAndHUD() {
    const evaluations = getEvaluations();
    const effectiveWacc = evaluations[0]?.effectiveWacc ?? state.params.wacc;

    if (sceneApi) {
      sceneApi.updateState({
        scenario: state.scenario,
        evaluations,
        focusedProjectId: state.focusedProjectId,
        selectedYear: state.selectedYear,
        portfolioSelectedIds: state.portfolioSelectedIds,
        showNominalGhost: state.showNominalGhost,
        mood: state.mood
      });
    }

    // Update HUD atas
    document.getElementById('hudSourceBadge').textContent = (state.scenario.sourceLabel || 'KASUS').toUpperCase();
    document.getElementById('hudMacroBadge').textContent = state.scenario.macroRegime || 'Normal';
    document.getElementById('hudScenarioTitle').textContent = state.scenario.title;
    document.getElementById('hudWacc').textContent = FE.formatPct(effectiveWacc, 1);
    document.getElementById('hudBudget').textContent = FE.formatIDR(state.scenario.budget);
    document.getElementById('hudSelectedCount').textContent = `${state.portfolioSelectedIds.length}/${state.scenario.projects.length} dipilih`;

    // Update badge AI
    const aiBadge = document.getElementById('btnOpenAiModal');
    const aiLabel = document.getElementById('aiModeLabel');
    if (AI.hasLiveKey()) {
      aiBadge.classList.add('live');
      aiLabel.textContent = 'Live Gemini AI Aktif';
    } else {
      aiBadge.classList.remove('live');
      aiLabel.textContent = 'Mode Demo Lokal (GenAI)';
    }

    // Tombol Nominal vs PV
    const btnNom = document.getElementById('btnToggleNominal');
    btnNom.textContent = state.showNominalGhost ? '👁 Sembunyikan Nominal' : '👁 Tampilkan Nominal vs PV';
  }

  // ==================== RENDER BAR MODUL ====================
  function renderModuleStrip() {
    const wrap = document.getElementById('moduleStrip');
    wrap.innerHTML = CUR.MODULES.map((m, idx) => {
      const isActive = idx === state.activeModuleIdx;
      const isDone = m.quiz ? Boolean(state.quizAnswers[m.id]?.correct) : state.lockedDecisionCount > 0 && idx === 4 && state.reflectionText.length > 5;
      return `
        <button class="module-step ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}" data-mod-idx="${idx}">
          <span class="step-num">${isDone ? '✓' : m.number}</span>
          <span class="step-meta">
            <span class="step-title">${escapeHtml(m.title)}</span>
            <span class="step-time">${escapeHtml(m.timeRange)}</span>
          </span>
        </button>
      `;
    }).join('');

    wrap.querySelectorAll('.module-step').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.modIdx);
        state.activeModuleIdx = idx;
        const mod = CUR.MODULES[idx];
        state.activeTab = mod.tab;
        if (sceneApi && mod.cameraPreset) sceneApi.setCameraPreset(mod.cameraPreset);
        updateActiveTabUI();
        renderModuleStrip();
        renderPanel();
        showToast(`Modul ${mod.number}: ${mod.title}`);
      });
    });
  }

  // ==================== RENDER BAR KEJUTAN EKONOMI ====================
  function renderShockBar() {
    const bar = document.getElementById('shockBar');
    const pills = CUR.ECONOMIC_SHOCKS.map(
      (s) => `
        <button class="shock-pill ${state.activeShockId === s.id ? 'active' : ''}"
                data-shock-id="${s.id}"
                title="${escapeHtml(s.description)}">
          ${escapeHtml(s.label)}
        </button>
      `
    ).join('');
    bar.innerHTML = `<span class="shock-label">⚡ Kejutan Ekonomi:</span>${pills}`;

    bar.querySelectorAll('.shock-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const shock = CUR.ECONOMIC_SHOCKS.find((s) => s.id === btn.dataset.shockId);
        if (!shock) return;
        state.activeShockId = shock.id;
        state.params.cfShockPct = shock.cfShockPct;
        state.params.rateShockPct = shock.rateShockPct;
        state.params.capexShockPct = shock.capexShockPct;
        state.params.inflationShiftPct = shock.inflationShiftPct;
        state.params.growthBoostPct = shock.growthBoostPct;
        state.mood = shock.mood;
        if (!state.testedShocks.has(shock.id)) {
          state.testedShocks.add(shock.id);
          bumpCpmk('risk_sensitivity', 10);
        }
        state.lastAnalysis = null;
        renderShockBar();
        syncSceneAndHUD();
        renderPanel();
        saveProgress();
        showToast(`Simulasi: ${shock.label} — ${shock.description}`, 3600);
      });
    });
  }

  function updateActiveTabUI() {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
    });
  }

  // ==================== GRAFIK SVG KURVA PROFIL NPV 2D ====================
  function buildNPVProfileSVG(evaluations, effectiveWacc) {
    const W = 356;
    const H = 190;
    const padL = 44;
    const padR = 14;
    const padT = 14;
    const padB = 26;
    const maxRate = 0.36;

    const profiles = evaluations.map((ev, i) => ({
      ev,
      accent: state.scenario.projects[i].accent,
      pts: FE.calcNPVProfile(ev.effectiveCF, maxRate, 36)
    }));

    let minY = -200;
    let maxY = 400;
    profiles.forEach((p) => {
      p.pts.forEach((pt) => {
        if (pt.npv < minY) minY = pt.npv;
        if (pt.npv > maxY) maxY = pt.npv;
      });
    });
    if (Math.abs(maxY - minY) < 1) {
      maxY += 100;
      minY -= 100;
    }
    const padY = (maxY - minY) * 0.1;
    minY -= padY;
    maxY += padY;

    const sx = (r) => padL + (r / maxRate) * (W - padL - padR);
    const sy = (v) => padT + ((maxY - v) / (maxY - minY)) * (H - padT - padB);
    const zeroY = sy(0);

    // Cari crossover A vs B dan A vs C jika ada
    const crossPoints = [];
    for (let i = 0; i < evaluations.length; i++) {
      for (let j = i + 1; j < evaluations.length; j++) {
        const cr = FE.findCrossoverRate(evaluations[i].effectiveCF, evaluations[j].effectiveCF);
        if (cr !== null && cr <= maxRate) {
          crossPoints.push({
            label: `${evaluations[i].code}=${evaluations[j].code}`,
            rate: cr,
            npv: FE.calcNPV(evaluations[i].effectiveCF, cr)
          });
        }
      }
    }

    const linesSvg = profiles
      .map((p) => {
        const d = p.pts.map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${sx(pt.rate).toFixed(1)},${sy(pt.npv).toFixed(1)}`).join(' ');
        const curX = sx(Math.min(maxRate, effectiveWacc)).toFixed(1);
        const curY = sy(p.ev.npv).toFixed(1);
        return `
          <path d="${d}" fill="none" stroke="${p.accent}" stroke-width="2.4" stroke-linejoin="round" />
          <circle cx="${curX}" cy="${curY}" r="4.5" fill="${p.accent}" stroke="#06101e" stroke-width="1.5" />
        `;
      })
      .join('');

    const crossSvg = crossPoints
      .map(
        (cp) => `
          <circle cx="${sx(cp.rate).toFixed(1)}" cy="${sy(cp.npv).toFixed(1)}" r="3.6" fill="#ffffff" stroke="#0f172a" stroke-width="1.2" />
          <text x="${sx(cp.rate).toFixed(1)}" y="${(sy(cp.npv) - 7).toFixed(1)}" fill="#e2e8f0" font-size="8.5" text-anchor="middle">${cp.label} (${(cp.rate * 100).toFixed(1)}%)</text>
        `
      )
      .join('');

    const ticksX = [0, 0.09, 0.18, 0.27, 0.36]
      .map((r) => `<text x="${sx(r).toFixed(1)}" y="${H - 8}" fill="#94a3b8" font-size="9" text-anchor="middle">${Math.round(r * 100)}%</text>`)
      .join('');

    const waccX = sx(Math.min(maxRate, effectiveWacc)).toFixed(1);

    return `
      <div class="svg-chart-wrap">
        <svg viewBox="0 0 ${W} ${H}" aria-label="Grafik Kurva Profil NPV">
          <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="#334155" stroke-width="1" />
          <line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" stroke="#64748b" stroke-dasharray="4 3" stroke-width="1" />
          <text x="${padL - 5}" y="${(zeroY + 3).toFixed(1)}" fill="#94a3b8" font-size="8.5" text-anchor="end">0</text>
          <text x="${padL - 5}" y="${padT + 6}" fill="#94a3b8" font-size="8.5" text-anchor="end">${Math.round(maxY)}</text>
          <text x="${padL - 5}" y="${H - padB}" fill="#94a3b8" font-size="8.5" text-anchor="end">${Math.round(minY)}</text>
          <line x1="${waccX}" y1="${padT}" x2="${waccX}" y2="${H - padB}" stroke="#facc15" stroke-width="1.5" stroke-dasharray="3 2" />
          <text x="${waccX}" y="${padT + 9}" fill="#fde047" font-size="8.5" font-weight="700" text-anchor="middle">WACC</text>
          ${linesSvg}
          ${crossSvg}
          ${ticksX}
        </svg>
        <div style="display:flex;justify-content:center;gap:12px;font-size:10.5px;color:#cbd5e1;margin-top:4px;flex-wrap:wrap;">
          ${profiles
            .map(
              (p) =>
                `<span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${p.accent};margin-right:4px;"></i>${escapeHtml(p.ev.code)} (${escapeHtml(p.ev.shortName)})</span>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  // ==================== KARTU PROYEK ====================
  function renderProjectCards(evaluations, showTogglePortfolio = false) {
    return evaluations
      .map((ev, idx) => {
        const proj = state.scenario.projects[idx];
        const focused = state.focusedProjectId === ev.projectId;
        const inPort = state.portfolioSelectedIds.includes(ev.projectId);
        const statusTag = ev.status === 'LAYAK' ? 'tag-emerald' : ev.status === 'TOLAK' ? 'tag-danger' : 'tag-amber';
        return `
          <div class="proj-card ${focused ? 'focused' : ''} ${inPort ? 'in-portfolio' : ''}" data-select-proj="${ev.projectId}">
            <div class="proj-head">
              <div>
                <div class="proj-name">
                  <span style="color:${proj.accent};">●</span> Proyek ${proj.code}: ${escapeHtml(proj.name)}
                </div>
                <div class="proj-sector">${escapeHtml(proj.sectorLabel)} • Modal Awal ${FE.formatIDR(ev.initialInvestment)}</div>
              </div>
              <span class="tag ${statusTag}">${ev.status}</span>
            </div>
            <div class="metric-grid">
              <div class="metric-box">
                <div class="metric-lbl">NPV</div>
                <div class="metric-val ${ev.npv >= 0 ? 'val-pos' : 'val-neg'}">${FE.formatIDR(ev.npv, true)}</div>
              </div>
              <div class="metric-box">
                <div class="metric-lbl">IRR</div>
                <div class="metric-val ${ev.irr !== null && ev.irr >= ev.effectiveWacc ? 'val-pos' : 'val-warn'}">${FE.formatPct(ev.irr, 1)}</div>
              </div>
              <div class="metric-box">
                <div class="metric-lbl">PI</div>
                <div class="metric-val">${Number.isFinite(ev.pi) ? ev.pi.toFixed(2) : '—'}</div>
              </div>
              <div class="metric-box">
                <div class="metric-lbl">Payback</div>
                <div class="metric-val">${ev.payback !== null ? ev.payback.toFixed(2) + ' th' : 'N/A'}</div>
              </div>
            </div>
            ${
              showTogglePortfolio
                ? `<div style="margin-top:8px;display:flex;justify-content:space-between;align-items:center;">
                     <span class="proj-sector">DPP: ${FE.formatYears(ev.discountedPayback)} • MIRR: ${FE.formatPct(ev.mirr, 1)}</span>
                     <button class="btn btn-sm ${inPort ? 'btn-emerald' : ''}" data-toggle-port="${ev.projectId}">
                       ${inPort ? '✓ Dalam Portofolio' : '+ Pilih'}
                     </button>
                   </div>`
                : `<div class="proj-sector" style="margin-top:6px;">${escapeHtml(proj.riskNote)}</div>`
            }
          </div>
        `;
      })
      .join('');
  }

  // ==================== RENDER PANEL KANAN ====================
  function renderPanel() {
    const body = document.getElementById('panelBody');
    const evaluations = getEvaluations();
    const effectiveWacc = evaluations[0]?.effectiveWacc ?? state.params.wacc;
    const mod = CUR.MODULES[state.activeModuleIdx];

    if (state.activeTab === 'explore') {
      const answered = mod.quiz ? state.quizAnswers[mod.id] : null;
      const quizHtml = mod.quiz
        ? `
          <div class="card">
            <h4 class="card-title">
              <span>Checkpoint Pemahaman</span>
              <span class="tag tag-cyan">${escapeHtml(mod.interactionTag)}</span>
            </h4>
            <p class="card-sub">${escapeHtml(mod.quiz.question)}</p>
            <div>
              ${mod.quiz.options
                .map((opt, idx) => {
                  let cls = '';
                  if (answered) {
                    if (idx === mod.quiz.correctIndex) cls = 'correct';
                    else if (idx === answered.selectedIndex && !answered.correct) cls = 'wrong';
                  }
                  return `<button class="quiz-opt ${cls}" data-quiz-opt="${idx}">${String.fromCharCode(65 + idx)}. ${escapeHtml(opt)}</button>`;
                })
                .join('')}
            </div>
            ${
              answered
                ? `<p class="card-sub" style="margin-top:8px;color:${answered.correct ? '#6ee7b7' : '#fde68a'};">
                     ${answered.correct ? '✅ ' : '💡 '} ${escapeHtml(mod.quiz.explanation)}
                   </p>`
                : ''
            }
          </div>
        `
        : '';

      body.innerHTML = `
        <div class="card">
          <h4 class="card-title">
            <span>Modul ${mod.number}: ${escapeHtml(mod.title)}</span>
            <span class="tag tag-amber">${escapeHtml(mod.timeRange)}</span>
          </h4>
          <p class="card-sub">${escapeHtml(mod.goal)}</p>
          <ul class="mission-list">
            ${mod.instructions.map((ins) => `<li>${escapeHtml(ins)}</li>`).join('')}
          </ul>
          <div class="row-actions" style="margin-top:10px;justify-content:space-between;">
            <button class="btn btn-sm" id="btnPrevMod" ${state.activeModuleIdx === 0 ? 'disabled' : ''}>← Sebelumnya</button>
            <button class="btn btn-sm btn-primary" id="btnNextMod">${state.activeModuleIdx === CUR.MODULES.length - 1 ? 'Lihat Hasil →' : 'Modul Berikutnya →'}</button>
          </div>
        </div>

        <div class="card">
          <h4 class="card-title">
            <span>Narasi Kasus Aktif</span>
            <span class="tag tag-violet">${escapeHtml(state.scenario.sourceLabel)}</span>
          </h4>
          <p class="card-sub">${escapeHtml(state.scenario.context)}</p>
          <p class="proj-sector" style="margin-top:6px;">🎯 <strong>Tujuan:</strong> ${escapeHtml(state.scenario.learningObjective)}</p>
        </div>

        ${renderProjectCards(evaluations, false)}
        ${quizHtml}
      `;
    } else if (state.activeTab === 'controls') {
      const focusedIdx = Math.max(
        0,
        state.scenario.projects.findIndex((p) => p.id === state.focusedProjectId)
      );
      const focusedProj = state.scenario.projects[focusedIdx];
      const focusedEval = evaluations[focusedIdx];
      const sensMatrix = FE.calcSensitivityMatrix(focusedProj, state.params);

      body.innerHTML = `
        <div class="card">
          <h4 class="card-title">
            <span>Kontrol WACC &amp; Parameter</span>
            <span class="tag tag-cyan">Titik Interaksi #2</span>
          </h4>
          <div class="slider-row">
            <div class="slider-head">
              <span>Biaya Modal Dasar (WACC)</span>
              <span class="slider-val" id="valWacc">${FE.formatPct(state.params.wacc, 1)}</span>
            </div>
            <input type="range" id="sliderWacc" min="4" max="24" step="0.5" value="${(state.params.wacc * 100).toFixed(1)}" />
          </div>
          <div class="slider-row">
            <div class="slider-head">
              <span>Pertumbuhan Kas Tahunan</span>
              <span class="slider-val" id="valGrowth">${(state.params.growthBoostPct * 100).toFixed(0)}%</span>
            </div>
            <input type="range" id="sliderGrowth" min="-10" max="15" step="1" value="${(state.params.growthBoostPct * 100).toFixed(0)}" />
          </div>
          <div class="slider-row">
            <div class="slider-head">
              <span>Tekanan Inflasi Riil</span>
              <span class="slider-val" id="valInfl">${(state.params.inflationShiftPct * 100).toFixed(1)}%</span>
            </div>
            <input type="range" id="sliderInfl" min="-2" max="8" step="0.5" value="${(state.params.inflationShiftPct * 100).toFixed(1)}" />
          </div>
          <p class="proj-sector" style="margin-top:6px;">WACC Efektif (termasuk kejutan makro): <strong>${FE.formatPct(effectiveWacc, 1)}</strong></p>
        </div>

        <div class="card">
          <h4 class="card-title">
            <span>Kurva Profil NPV (NPV vs WACC)</span>
            <span class="tag tag-emerald">Real-Time</span>
          </h4>
          ${buildNPVProfileSVG(evaluations, effectiveWacc)}
        </div>

        <div class="card">
          <h4 class="card-title">
            <span>Edit Arus Kas: Proyek ${focusedProj.code}</span>
            <span class="tag tag-amber">Juta Rp</span>
          </h4>
          <div style="display:flex;gap:6px;margin-bottom:6px;">
            ${state.scenario.projects
              .map(
                (p) =>
                  `<button class="btn btn-sm ${p.id === focusedProj.id ? 'btn-primary' : ''}" data-select-proj="${p.id}">Proyek ${p.code}</button>`
              )
              .join('')}
          </div>
          <div class="cf-grid">
            ${focusedProj.cashFlows
              .map((cf, t) => {
                const hi = state.selectedYear?.projectId === focusedProj.id && state.selectedYear?.yearIndex === t;
                return `
                  <div class="cf-field ${hi ? 'highlight' : ''}">
                    <label for="cfInput_${t}">${t === 0 ? 'CF₀ (Modal)' : `CF${t} (Thn ${t})`}</label>
                    <input id="cfInput_${t}" type="number" step="10" data-cf-year="${t}" value="${Math.round(cf)}" />
                  </div>
                `;
              })
              .join('')}
          </div>
          <p class="proj-sector" style="margin-top:7px;">
            NPV: <strong>${FE.formatIDR(focusedEval.npv)}</strong> • IRR: <strong>${FE.formatPct(focusedEval.irr, 1)}</strong> • DPP: <strong>${FE.formatYears(focusedEval.discountedPayback)}</strong>
          </p>
        </div>

        <div class="card">
          <h4 class="card-title">
            <span>Matriks Sensitivitas NPV (${focusedProj.code})</span>
            <span class="tag tag-violet">WACC × Arus Kas</span>
          </h4>
          <table class="sens-table">
            <thead>
              <tr>
                <th>CF \\ WACC</th>
                <th>-4%</th>
                <th>-2%</th>
                <th>Base</th>
                <th>+2%</th>
                <th>+4%</th>
              </tr>
            </thead>
            <tbody>
              ${sensMatrix
                .map(
                  (row) => `
                    <tr>
                      <th>${row.cfShock >= 0 ? '+' : ''}${Math.round(row.cfShock * 100)}%</th>
                      ${row.values
                        .map((cell) => {
                          const bg =
                            cell.npv < -10
                              ? 'rgba(239,68,68,0.28)'
                              : cell.npv <= 25
                              ? 'rgba(245,158,11,0.24)'
                              : 'rgba(16,185,129,0.22)';
                          return `<td style="background:${bg};font-variant-numeric:tabular-nums;">${Math.round(cell.npv)}</td>`;
                        })
                        .join('')}
                    </tr>
                  `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (state.activeTab === 'portfolio') {
      const selEvals = evaluations.filter((e) => state.portfolioSelectedIds.includes(e.projectId));
      const totalCost = selEvals.reduce((a, e) => a + e.initialInvestment, 0);
      const totalNpv = selEvals.reduce((a, e) => a + e.npv, 0);
      const pct = state.scenario.budget > 0 ? (totalCost / state.scenario.budget) * 100 : 0;
      const over = totalCost > state.scenario.budget + 0.01;
      const fillBg = over ? '#ef4444' : pct > 82 ? '#f59e0b' : '#10b981';

      const analysisHtml = state.lastAnalysis
        ? `
          <div class="coach-box ${state.lastAnalysis.tone}">
            <div class="flex-between" style="margin-bottom:4px;">
              <strong>${escapeHtml(state.lastAnalysis.verdict)}</strong>
              <span class="tag tag-violet">${escapeHtml(state.lastAnalysis.sourceLabel)}</span>
            </div>
            <div>${escapeHtml(state.lastAnalysis.headline)}</div>
            <ul>
              ${state.lastAnalysis.insights.map((it) => `<li>${escapeHtml(it)}</li>`).join('')}
            </ul>
            ${
              state.lastAnalysis.nextAction.length
                ? `<div style="margin-top:7px;color:#fde68a;"><strong>Saran Aksi:</strong> ${escapeHtml(state.lastAnalysis.nextAction[0])}</div>`
                : ''
            }
            ${
              state.geminiDeepNote
                ? `<div class="divider"></div>
                   <div style="color:#a7f3d0;"><strong>✨ Catatan Live Gemini:</strong> ${escapeHtml(state.geminiDeepNote.coachComment)}</div>
                   <div style="margin-top:4px;color:#cbd5e1;"><em>Pertanyaan Refleksi:</em> ${escapeHtml(state.geminiDeepNote.socraticQuestion)}</div>`
                : ''
            }
          </div>
        `
        : '';

      body.innerHTML = `
        <div class="card">
          <h4 class="card-title">
            <span>Capital Rationing (Batas Modal)</span>
            <span class="tag tag-amber">Titik Interaksi #3</span>
          </h4>
          <div class="flex-between" style="font-size:12px;">
            <span>Terpakai: <strong>${FE.formatIDR(totalCost)}</strong></span>
            <span>Pagu: <strong>${FE.formatIDR(state.scenario.budget)}</strong></span>
          </div>
          <div class="budget-meter">
            <div class="budget-fill" style="width:${Math.min(100, pct)}%;background:${fillBg};"></div>
          </div>
          <div class="flex-between" style="font-size:12px;">
            <span>Total NPV Portofolio: <strong class="${totalNpv >= 0 ? 'val-pos' : 'val-neg'}">${FE.formatIDR(totalNpv)}</strong></span>
            <span class="${over ? 'val-neg' : 'val-pos'}">${over ? 'OVER BUDGET!' : `${pct.toFixed(1)}%`}</span>
          </div>
          <div class="row-actions" style="margin-top:10px;">
            <button class="btn btn-emerald btn-full" id="btnLockDecision">🔒 Kunci Keputusan &amp; Evaluasi AI</button>
          </div>
        </div>

        ${analysisHtml}
        ${renderProjectCards(evaluations, true)}
      `;
    } else if (state.activeTab === 'genai') {
      const macroScenarios = FE.calcMacroScenarios(state.scenario.projects, state.params);
      const weaknessKey = getWeakestCpmk();
      const weaknessLabel = CUR.CPMK_LABELS[weaknessKey];

      body.innerHTML = `
        <div class="card">
          <h4 class="card-title">
            <span>Studio Generative AI Fungsional</span>
            <span class="tag ${AI.hasLiveKey() ? 'tag-emerald' : 'tag-violet'}">${AI.hasLiveKey() ? 'Live Gemini' : 'Simulasi Lokal'}</span>
          </h4>
          <p class="card-sub" style="margin-bottom:10px;">
            AI tidak sekadar menjawab chat — AI menghasilkan <strong>studi kasus baru yang valid secara matematis</strong> sekaligus <strong>merender ulang bangunan 3D, warna tema, dan risiko makro</strong> secara otomatis!
          </p>
          <div class="form-grid" style="margin-bottom:8px;">
            <div class="field">
              <label for="aiDiffSelect">Tingkat Kesulitan</label>
              <select id="aiDiffSelect">
                ${['Dasar', 'Menengah', 'Menantang']
                  .map((v) => `<option value="${v}" ${state.aiForm.difficulty === v ? 'selected' : ''}>${v}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="field">
              <label for="aiMacroSelect">Kondisi Makro</label>
              <select id="aiMacroSelect">
                ${['Normal', 'Ekspansi', 'Inflasi Tinggi', 'Resesi']
                  .map((v) => `<option value="${v}" ${state.aiForm.macroRegime === v ? 'selected' : ''}>${v}</option>`)
                  .join('')}
              </select>
            </div>
          </div>
          <div class="field" style="margin-bottom:8px;">
            <label for="aiSectorSelect">Fokus Sektor 3D</label>
            <select id="aiSectorSelect">
              <option value="mixed" ${state.aiForm.sector === 'mixed' ? 'selected' : ''}>Campuran 3 Sektor (Otomatis)</option>
              <option value="energy" ${state.aiForm.sector === 'energy' ? 'selected' : ''}>Energi Hijau (PLTS &amp; Turbin)</option>
              <option value="tech" ${state.aiForm.sector === 'tech' ? 'selected' : ''}>Teknologi AI (Data Center)</option>
              <option value="fnb" ${state.aiForm.sector === 'fnb' ? 'selected' : ''}>F&amp;B / Ritel (Paviliun Kafe)</option>
              <option value="logistics" ${state.aiForm.sector === 'logistics' ? 'selected' : ''}>Logistik Pintar (Gudang Crane)</option>
              <option value="manufacturing" ${state.aiForm.sector === 'manufacturing' ? 'selected' : ''}>Manufaktur Modern (Pabrik)</option>
            </select>
          </div>
          <div class="field" style="margin-bottom:10px;">
            <label for="aiCustomPrompt">Arahan Khusus (Opsional)</label>
            <textarea id="aiCustomPrompt" placeholder="Mis. startup kampus dengan modal kecil dan risiko suku bunga tinggi...">${escapeHtml(state.aiForm.customPrompt)}</textarea>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            <button class="btn btn-violet btn-full" id="btnGenNewCase" ${state.isGenerating ? 'disabled' : ''}>
              ${state.isGenerating ? '⏳ Menghasilkan Kasus & Visual 3D...' : '✨ Generate Kasus & Visual 3D Baru'}
            </button>
            <button class="btn btn-primary btn-full" id="btnGenAdaptive" ${state.isGenerating ? 'disabled' : ''}>
              🎯 Buat Variasi Adaptif (${escapeHtml(weaknessLabel.split(' ')[0])}…)
            </button>
          </div>
          <p class="proj-sector" style="margin-top:8px;">
            Area terlemah terdeteksi: <strong>${escapeHtml(weaknessLabel)}</strong> (${state.cpmkScores[weaknessKey]}%)
          </p>
        </div>

        <div class="card">
          <h4 class="card-title">
            <span>Proyeksi 3 Skenario Otomatis</span>
            <span class="tag tag-cyan">Optimis / Moderat / Pesimis</span>
          </h4>
          <table class="sens-table">
            <thead>
              <tr>
                <th style="text-align:left;">Proyek</th>
                <th>Optimis</th>
                <th>Moderat</th>
                <th>Pesimis</th>
              </tr>
            </thead>
            <tbody>
              ${state.scenario.projects
                .map((p, idx) => {
                  const vals = macroScenarios.map((ms) => ms.evals[idx].npv);
                  return `
                    <tr>
                      <th style="text-align:left;">${p.code} • ${escapeHtml(p.shortName)}</th>
                      ${vals
                        .map(
                          (v) =>
                            `<td style="color:${v >= 0 ? '#6ee7b7' : '#fca5a5'};font-weight:700;">${FE.formatIDR(v, true)}</td>`
                        )
                        .join('')}
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>

        <div class="card">
          <div class="flex-between">
            <span class="proj-sector">Ingin menghubungkan kunci API Google Gemini Anda?</span>
            <button class="btn btn-sm" id="btnOpenAiFromTab">Atur API Key</button>
          </div>
        </div>
      `;
    } else {
      // TAB RINGKASAN & BUKTI BELAJAR
      const interactionChecklist = [
        { label: '#1 Inspeksi Menara 3D (≥2 proyek)', done: state.inspectedProjects.size >= 2 },
        { label: '#2 Manipulasi WACC / Nominal vs PV', done: state.adjustedWacc || state.toggledNominal },
        { label: '#3 Kunci Keputusan Portofolio Modal', done: state.lockedDecisionCount >= 1 },
        { label: '#4 Uji Kejutan Ekonomi (≥2 kondisi)', done: state.testedShocks.size >= 2 },
        { label: '#5 Generate Kasus Baru via GenAI', done: state.generatedCasesCount >= 1 }
      ];
      const completedCount = interactionChecklist.filter((i) => i.done).length;
      const avgCpmk = Math.round(
        Object.values(state.cpmkScores).reduce((a, b) => a + b, 0) / Object.keys(state.cpmkScores).length
      );

      body.innerHTML = `
        <div class="card">
          <h4 class="card-title">
            <span>Skor Penguasaan CPMK</span>
            <span class="tag ${avgCpmk >= 75 ? 'tag-emerald' : 'tag-cyan'}">Rata-rata ${avgCpmk}%</span>
          </h4>
          ${Object.entries(CUR.CPMK_LABELS)
            .map(
              ([k, label]) => `
                <div class="cpmk-row">
                  <div class="cpmk-head">
                    <span>${escapeHtml(label)}</span>
                    <strong>${state.cpmkScores[k]}%</strong>
                  </div>
                  <div class="cpmk-bar">
                    <div class="cpmk-fill" style="width:${state.cpmkScores[k]}%;"></div>
                  </div>
                </div>
              `
            )
            .join('')}
        </div>

        <div class="card">
          <h4 class="card-title">
            <span>Checklist Interaksi Aktif</span>
            <span class="tag tag-amber">${completedCount}/5 Selesai</span>
          </h4>
          ${interactionChecklist
            .map(
              (c) => `
                <div style="font-size:12px;margin-bottom:5px;color:${c.done ? '#6ee7b7' : '#94a3b8'};">
                  ${c.done ? '✅' : '⬜'} ${escapeHtml(c.label)}
                </div>
              `
            )
            .join('')}
          <div class="proj-sector" style="margin-top:6px;">
            Durasi belajar: <strong>${formatClock(state.timerSec)}</strong> • Mode AR dicoba: <strong>${state.usedAR ? 'Ya' : 'Belum'}</strong>
          </div>
        </div>

        <div class="card">
          <h4 class="card-title"><span>Bukti Belajar &amp; Refleksi Mahasiswa</span></h4>
          <div class="field" style="margin-bottom:8px;">
            <label for="studentNameInput">Nama / NIM</label>
            <input id="studentNameInput" type="text" placeholder="Contoh: Rina Pratama / 202410123" value="${escapeHtml(state.studentName)}" />
          </div>
          <div class="field" style="margin-bottom:10px;">
            <label for="reflectionInput">Kesimpulan Singkat (Mengapa NPV lebih unggul dari IRR saat konflik?)</label>
            <textarea id="reflectionInput" placeholder="Tuliskan refleksi pembelajaran Anda...">${escapeHtml(state.reflectionText)}</textarea>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            <button class="btn btn-primary btn-full" id="btnPrintReport">🖨 Cetak / Simpan PDF Bukti Belajar</button>
            <button class="btn btn-sm btn-full" id="btnResetProgress">↺ Reset Progres &amp; Kasus Awal</button>
          </div>
        </div>
      `;
    }

    bindPanelEvents();
  }

  // ==================== EVENT BINDING PANEL ====================
  function bindPanelEvents() {
    const body = document.getElementById('panelBody');

    // Klik kartu proyek
    body.querySelectorAll('[data-select-proj]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-toggle-port]')) return;
        selectProject(el.dataset.selectProj);
      });
    });

    // Toggle masuk/keluar portofolio
    body.querySelectorAll('[data-toggle-port]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pid = btn.dataset.togglePort;
        if (state.portfolioSelectedIds.includes(pid)) {
          state.portfolioSelectedIds = state.portfolioSelectedIds.filter((id) => id !== pid);
        } else {
          state.portfolioSelectedIds = [...state.portfolioSelectedIds, pid];
        }
        state.lastAnalysis = null;
        syncSceneAndHUD();
        renderPanel();
      });
    });

    // Navigasi Modul
    const prevBtn = document.getElementById('btnPrevMod');
    const nextBtn = document.getElementById('btnNextMod');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (state.activeModuleIdx > 0) {
          state.activeModuleIdx -= 1;
          const m = CUR.MODULES[state.activeModuleIdx];
          state.activeTab = m.tab;
          if (sceneApi) sceneApi.setCameraPreset(m.cameraPreset);
          updateActiveTabUI();
          renderModuleStrip();
          renderPanel();
        }
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (state.activeModuleIdx < CUR.MODULES.length - 1) {
          state.activeModuleIdx += 1;
          const m = CUR.MODULES[state.activeModuleIdx];
          state.activeTab = m.tab;
          if (sceneApi) sceneApi.setCameraPreset(m.cameraPreset);
        } else {
          state.activeTab = 'summary';
        }
        updateActiveTabUI();
        renderModuleStrip();
        renderPanel();
      });
    }

    // Quiz checkpoint
    body.querySelectorAll('[data-quiz-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mod = CUR.MODULES[state.activeModuleIdx];
        if (!mod.quiz) return;
        const selectedIndex = Number(btn.dataset.quizOpt);
        const alreadyCorrect = Boolean(state.quizAnswers[mod.id]?.correct);
        const correct = selectedIndex === mod.quiz.correctIndex;
        state.quizAnswers[mod.id] = { selectedIndex, correct };
        if (correct && !alreadyCorrect) {
          bumpCpmk(mod.quiz.conceptTag, 35);
          showToast('🎉 Jawaban tepat! Skor CPMK meningkat.');
        } else if (!correct) {
          bumpCpmk(mod.quiz.conceptTag, -5);
          showToast('💡 Belum tepat — baca penjelasan & coba lagi.');
        }
        saveProgress();
        renderModuleStrip();
        renderPanel();
      });
    });

    // Slider WACC / Growth / Inflasi
    const sWacc = document.getElementById('sliderWacc');
    if (sWacc) {
      sWacc.addEventListener('input', () => {
        state.params.wacc = Number(sWacc.value) / 100;
        state.adjustedWacc = true;
        document.getElementById('valWacc').textContent = FE.formatPct(state.params.wacc, 1);
        syncSceneAndHUD();
      });
      sWacc.addEventListener('change', () => {
        bumpCpmk('npv_vs_irr', 8);
        state.lastAnalysis = null;
        renderPanel();
        saveProgress();
      });
    }

    const sGrowth = document.getElementById('sliderGrowth');
    if (sGrowth) {
      sGrowth.addEventListener('input', () => {
        state.params.growthBoostPct = Number(sGrowth.value) / 100;
        document.getElementById('valGrowth').textContent = `${sGrowth.value}%`;
        syncSceneAndHUD();
      });
      sGrowth.addEventListener('change', () => renderPanel());
    }

    const sInfl = document.getElementById('sliderInfl');
    if (sInfl) {
      sInfl.addEventListener('input', () => {
        state.params.inflationShiftPct = Number(sInfl.value) / 100;
        document.getElementById('valInfl').textContent = `${Number(sInfl.value).toFixed(1)}%`;
        syncSceneAndHUD();
      });
      sInfl.addEventListener('change', () => renderPanel());
    }

    // Editor arus kas CF0..CF5
    body.querySelectorAll('[data-cf-year]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const y = Number(inp.dataset.cfYear);
        const val = Number(inp.value);
        if (!Number.isFinite(val)) return;
        const proj = state.scenario.projects.find((p) => p.id === state.focusedProjectId);
        if (!proj) return;
        proj.cashFlows[y] = y === 0 ? -Math.abs(val) : val;
        state.editedCashFlow = true;
        state.lastAnalysis = null;
        bumpCpmk('tvm_discounting', 8);
        syncSceneAndHUD();
        renderPanel();
        saveProgress();
      });
    });

    // Kunci Keputusan Portofolio
    const btnLock = document.getElementById('btnLockDecision');
    if (btnLock) {
      btnLock.addEventListener('click', handleLockDecision);
    }

    // Form GenAI
    const bindAiInput = (id, key) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', () => (state.aiForm[key] = el.value));
    };
    bindAiInput('aiDiffSelect', 'difficulty');
    bindAiInput('aiMacroSelect', 'macroRegime');
    bindAiInput('aiSectorSelect', 'sector');
    bindAiInput('aiCustomPrompt', 'customPrompt');

    const btnGenNew = document.getElementById('btnGenNewCase');
    if (btnGenNew) btnGenNew.addEventListener('click', () => handleGenerateScenario(false));
    const btnGenAdp = document.getElementById('btnGenAdaptive');
    if (btnGenAdp) btnGenAdp.addEventListener('click', () => handleGenerateScenario(true));
    const btnAiTab = document.getElementById('btnOpenAiFromTab');
    if (btnAiTab) btnAiTab.addEventListener('click', openAiModal);

    // Input Refleksi & Nama
    const nameIn = document.getElementById('studentNameInput');
    if (nameIn) {
      nameIn.addEventListener('input', () => {
        state.studentName = nameIn.value;
        saveProgress();
      });
    }
    const refIn = document.getElementById('reflectionInput');
    if (refIn) {
      refIn.addEventListener('input', () => {
        state.reflectionText = refIn.value;
        saveProgress();
      });
    }

    const btnPrint = document.getElementById('btnPrintReport');
    if (btnPrint) btnPrint.addEventListener('click', printLearningReport);
    const btnReset = document.getElementById('btnResetProgress');
    if (btnReset) btnReset.addEventListener('click', resetAllProgress);
  }

  // ==================== AKSI UTAMA ====================
  function selectProject(projectId) {
    state.focusedProjectId = projectId;
    if (!state.inspectedProjects.has(projectId)) {
      state.inspectedProjects.add(projectId);
      bumpCpmk('tvm_discounting', 8);
    }
    syncSceneAndHUD();
    renderPanel();
    saveProgress();
  }

  function selectYearFrom3D(projectId, yearIndex) {
    state.focusedProjectId = projectId;
    state.selectedYear = { projectId, yearIndex };
    state.activeTab = 'controls';
    updateActiveTabUI();
    syncSceneAndHUD();
    renderPanel();
    showToast(`Edit arus kas Tahun ke-${yearIndex} untuk proyek terpilih`);
    setTimeout(() => {
      const el = document.getElementById(`cfInput_${yearIndex}`);
      if (el) el.focus();
    }, 80);
  }

  async function handleLockDecision() {
    const evaluations = getEvaluations();
    const effectiveWacc = evaluations[0]?.effectiveWacc ?? state.params.wacc;
    const analysis = AI.analyzeDecision({
      scenario: state.scenario,
      evaluations,
      selectedIds: state.portfolioSelectedIds,
      budget: state.scenario.budget,
      wacc: effectiveWacc,
      params: state.params
    });

    state.lastAnalysis = analysis;
    state.geminiDeepNote = null;
    state.lockedDecisionCount += 1;

    if (analysis.isOptimal) {
      bumpCpmk('capital_rationing', 30);
      bumpCpmk('npv_vs_irr', 15);
    } else if (!analysis.overBudget) {
      bumpCpmk('capital_rationing', 8);
    }

    state.decisionHistory.push({
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      scenario: state.scenario.title,
      chosen: evaluations
        .filter((e) => state.portfolioSelectedIds.includes(e.projectId))
        .map((e) => e.code)
        .join('+') || 'Kosong',
      verdict: analysis.verdict,
      totalNpv: FE.formatIDR(analysis.totalNpv)
    });

    renderPanel();
    renderModuleStrip();
    saveProgress();
    showToast(analysis.verdict);

    // Jika Live Gemini API aktif, tambahkan komentar Socratic dosen AI
    if (AI.hasLiveKey()) {
      const extra = await AI.enhanceFeedbackWithGemini(
        analysis,
        state.scenario,
        evaluations,
        state.portfolioSelectedIds
      );
      if (extra) {
        state.geminiDeepNote = extra;
        renderPanel();
      }
    }
  }

  async function handleGenerateScenario(adaptive) {
    state.isGenerating = true;
    renderPanel();
    const weakness = adaptive ? getWeakestCpmk() : null;

    const result = await AI.generateScenario({
      difficulty: state.aiForm.difficulty,
      macroRegime: state.aiForm.macroRegime,
      sector: state.aiForm.sector,
      customPrompt: state.aiForm.customPrompt,
      weakness
    });

    state.isGenerating = false;
    state.scenario = result.scenario;
    state.focusedProjectId = result.scenario.projects[0].id;
    state.selectedYear = null;
    state.portfolioSelectedIds = [result.scenario.projects[0].id];
    state.activeShockId = 'normal';
    state.params = {
      wacc: result.scenario.wacc,
      cfShockPct: 0,
      rateShockPct: 0,
      capexShockPct: 0,
      inflationShiftPct: 0,
      growthBoostPct: 0
    };
    state.mood = result.scenario.visualTheme?.weatherMode || 'calm';
    state.lastAnalysis = null;
    state.geminiDeepNote = null;
    state.generatedCasesCount += 1;
    bumpCpmk('risk_sensitivity', 10);

    renderShockBar();
    syncSceneAndHUD();
    renderPanel();
    saveProgress();

    if (result.fallbackReason) {
      showToast(`Live Gemini terkendala (${result.fallbackReason}); beralih ke Generator Lokal.`, 4200);
    } else {
      showToast(
        `${result.usedLive ? '✨ Live Gemini AI' : '✨ GenAI Lokal'}: "${result.scenario.title}" & adegan 3D baru siap!`,
        3800
      );
    }
  }

  // ==================== MODE WEBAR ====================
  function openARModal() {
    const modal = document.getElementById('arModal');
    const xrStatus = document.getElementById('webxrStatusText');
    const btnXR = document.getElementById('btnStartWebXR');
    const modeBadge = document.getElementById('rendererModeBadge');

    modeBadge.textContent = sceneApi?.mode === 'webgl-three' ? 'WebGL 3D' : 'Isometrik 2.5D';
    btnXR.style.display = 'none';

    if (navigator.xr && navigator.xr.isSessionSupported) {
      navigator.xr
        .isSessionSupported('immersive-ar')
        .then((ok) => {
          xrStatus.textContent = ok
            ? 'Didukung penuh (WebXR immersive-ar tersedia)'
            : 'Perangkat tidak mendukung WebXR — gunakan AR Kamera / Simulasi Meja.';
          if (ok) btnXR.style.display = 'flex';
        })
        .catch(() => {
          xrStatus.textContent = 'WebXR tidak tersedia — gunakan AR Kamera / Simulasi Meja.';
        });
    } else {
      xrStatus.textContent = 'Browser desktop/standar — gunakan AR Kamera atau Simulasi Meja.';
    }

    modal.classList.add('open');
  }

  async function startARMode(kind) {
    document.getElementById('arModal').classList.remove('open');
    const wrap = document.getElementById('sceneWrap');
    const video = document.getElementById('arVideoBg');
    const desk = document.getElementById('arDeskBackdrop');
    const lbl = document.getElementById('arSourceLabel');

    stopARStream();
    state.arModeKind = kind;

    if (kind === 'camera') {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' } },
            audio: false
          });
          state.arStream = stream;
          video.srcObject = stream;
          video.classList.add('live-cam');
          desk.classList.remove('sim-desk');
          lbl.textContent = 'Kamera Live';
        } catch {
          showToast('Izin kamera ditolak/tidak tersedia. Beralih ke Simulasi AR Meja.', 3500);
          video.classList.remove('live-cam');
          desk.classList.add('sim-desk');
          lbl.textContent = 'Simulasi Meja';
          state.arModeKind = 'desk';
        }
      } else {
        showToast('Kamera tidak tersedia di browser ini. Menggunakan Simulasi AR Meja.');
        video.classList.remove('live-cam');
        desk.classList.add('sim-desk');
        lbl.textContent = 'Simulasi Meja';
        state.arModeKind = 'desk';
      }
    } else {
      video.classList.remove('live-cam');
      desk.classList.add('sim-desk');
      lbl.textContent = 'Simulasi Meja';
    }

    state.arActive = true;
    state.usedAR = true;
    wrap.classList.add('ar-active');
    if (sceneApi) {
      sceneApi.setARMode(true);
      sceneApi.setARTransform(
        Number(document.getElementById('arScaleSlider').value),
        Number(document.getElementById('arRotSlider').value)
      );
    }
    saveProgress();
    showToast('Mode AR aktif! Atur skala & rotasi untuk menempatkan model 3D.');
  }

  function stopARStream() {
    if (state.arStream) {
      state.arStream.getTracks().forEach((t) => t.stop());
      state.arStream = null;
    }
  }

  function exitARMode() {
    stopARStream();
    state.arActive = false;
    const wrap = document.getElementById('sceneWrap');
    wrap.classList.remove('ar-active');
    document.getElementById('arVideoBg').classList.remove('live-cam');
    document.getElementById('arDeskBackdrop').classList.remove('sim-desk');
    if (sceneApi) sceneApi.setARMode(false);
  }

  function captureARSnapshot() {
    if (!sceneApi) return;
    const srcCanvas = sceneApi.getCanvas();
    const out = document.createElement('canvas');
    out.width = srcCanvas.width;
    out.height = srcCanvas.height;
    const ctx = out.getContext('2d');

    if (state.arModeKind === 'camera') {
      const video = document.getElementById('arVideoBg');
      if (video && video.readyState >= 2) {
        ctx.drawImage(video, 0, 0, out.width, out.height);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, out.width, out.height);
      }
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, out.height);
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(0.5, '#334155');
      grad.addColorStop(1, '#1e293b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, out.width, out.height);
    }

    ctx.drawImage(srcCanvas, 0, 0, out.width, out.height);
    ctx.fillStyle = 'rgba(7,17,32,0.75)';
    ctx.fillRect(16, out.height - 48, 430, 32);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 16px Segoe UI, sans-serif';
    ctx.fillText(`ArthaLab XR Snapshot — ${state.scenario.title}`, 28, out.height - 26);

    const link = document.createElement('a');
    link.download = `arthalab-xr-ar-snapshot-${Date.now()}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
    showToast('📸 Snapshot AR berhasil diunduh!');
  }

  // ==================== MODAL PENGATURAN AI ====================
  function openAiModal() {
    const cfg = AI.getConfig();
    document.getElementById('aiApiKeyInput').value = cfg.apiKey;
    document.getElementById('aiModelSelect').value = cfg.model;
    document.getElementById('aiPersistCheck').checked = cfg.persist;
    document.getElementById('aiModal').classList.add('open');
  }

  // ==================== CETAK BUKTI BELAJAR ====================
  function printLearningReport() {
    const evaluations = getEvaluations();
    const report = document.getElementById('printReport');
    const avgCpmk = Math.round(
      Object.values(state.cpmkScores).reduce((a, b) => a + b, 0) / Object.keys(state.cpmkScores).length
    );

    report.innerHTML = `
      <h1>Bukti Penyelesaian Belajar — ArthaLab XR</h1>
      <p><strong>STIMI-YAPMI Makassar • Media Pembelajaran AR/VR &amp; Generative AI — Manajemen Keuangan (Capital Budgeting)</strong></p>
      <hr />
      <p><strong>Nama / NIM:</strong> ${escapeHtml(state.studentName || '—')}<br />
      <strong>Tanggal:</strong> ${new Date().toLocaleString('id-ID')}<br />
      <strong>Durasi Sesi:</strong> ${formatClock(state.timerSec)} • <strong>Skor Rata-rata CPMK:</strong> ${avgCpmk}%<br />
      <strong>Mode AR Dicoba:</strong> ${state.usedAR ? 'Ya' : 'Tidak'} • <strong>Kasus GenAI Dibuat:</strong> ${state.generatedCasesCount}</p>

      <h3>Penguasaan CPMK</h3>
      <table>
        <thead><tr><th>Indikator CPMK</th><th>Skor</th></tr></thead>
        <tbody>
          ${Object.entries(CUR.CPMK_LABELS)
            .map(([k, l]) => `<tr><td>${escapeHtml(l)}</td><td>${state.cpmkScores[k]}%</td></tr>`)
            .join('')}
        </tbody>
      </table>

      <h3>Ringkasan Evaluasi Kasus Terakhir: ${escapeHtml(state.scenario.title)}</h3>
      <table>
        <thead><tr><th>Proyek</th><th>Modal Awal</th><th>NPV</th><th>IRR</th><th>PI</th><th>Payback</th><th>Status</th></tr></thead>
        <tbody>
          ${evaluations
            .map(
              (e) =>
                `<tr><td>${e.code} - ${escapeHtml(e.name)}</td><td>${FE.formatIDR(e.initialInvestment)}</td><td>${FE.formatIDR(e.npv)}</td><td>${FE.formatPct(e.irr, 1)}</td><td>${Number.isFinite(e.pi) ? e.pi.toFixed(2) : '—'}</td><td>${FE.formatYears(e.payback)}</td><td>${e.status}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>

      <h3>Riwayat Keputusan Portofolio</h3>
      <table>
        <thead><tr><th>Waktu</th><th>Kasus</th><th>Pilihan</th><th>Total NPV</th><th>Putusan AI</th></tr></thead>
        <tbody>
          ${
            state.decisionHistory.length
              ? state.decisionHistory
                  .map(
                    (d) =>
                      `<tr><td>${escapeHtml(d.time)}</td><td>${escapeHtml(d.scenario)}</td><td>${escapeHtml(d.chosen)}</td><td>${escapeHtml(d.totalNpv)}</td><td>${escapeHtml(d.verdict)}</td></tr>`
                  )
                  .join('')
              : '<tr><td colspan="5">Belum ada keputusan dikunci.</td></tr>'
          }
        </tbody>
      </table>

      <h3>Refleksi Mahasiswa</h3>
      <p>${escapeHtml(state.reflectionText || '(Belum diisi)')}</p>
    `;

    global.print();
  }

  function resetAllProgress() {
    global.localStorage.removeItem(STORAGE_KEY_PROGRESS);
    state.scenario = deepClone(CUR.INITIAL_SCENARIO);
    state.activeModuleIdx = 0;
    state.activeTab = 'explore';
    state.focusedProjectId = CUR.INITIAL_SCENARIO.projects[0].id;
    state.selectedYear = null;
    state.portfolioSelectedIds = ['proj-a'];
    state.activeShockId = 'normal';
    state.params = { wacc: CUR.INITIAL_SCENARIO.wacc, cfShockPct: 0, rateShockPct: 0, capexShockPct: 0, inflationShiftPct: 0, growthBoostPct: 0 };
    state.mood = 'calm';
    state.lastAnalysis = null;
    state.geminiDeepNote = null;
    state.timerSec = 0;
    state.inspectedProjects = new Set([CUR.INITIAL_SCENARIO.projects[0].id]);
    state.testedShocks = new Set(['normal']);
    state.toggledNominal = false;
    state.adjustedWacc = false;
    state.editedCashFlow = false;
    state.lockedDecisionCount = 0;
    state.generatedCasesCount = 0;
    state.usedAR = false;
    state.quizAnswers = {};
    state.cpmkScores = { tvm_discounting: 35, npv_vs_irr: 30, capital_rationing: 30, risk_sensitivity: 25 };
    state.decisionHistory = [];
    state.studentName = '';
    state.reflectionText = '';
    updateActiveTabUI();
    renderModuleStrip();
    renderShockBar();
    syncSceneAndHUD();
    renderPanel();
    if (sceneApi) sceneApi.setCameraPreset('overview');
    showToast('Progres & skenario direset ke awal.');
  }

  // ==================== INISIALISASI ====================
  function init() {
    loadProgress();

    const host = document.getElementById('sceneCanvasHost');
    sceneApi = Scene3D.create(host, {
      onSelectProject: (projectId) => {
        selectProject(projectId);
        const proj = state.scenario.projects.find((p) => p.id === projectId);
        if (proj) showToast(`Fokus: Proyek ${proj.code} — ${proj.name}`);
      },
      onSelectYear: (projectId, yearIndex) => {
        selectYearFrom3D(projectId, yearIndex);
      }
    });

    // Bind tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.tab;
        updateActiveTabUI();
        renderPanel();
      });
    });

    // Bind kamera presets
    document.querySelectorAll('[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-cam]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (sceneApi) sceneApi.setCameraPreset(btn.dataset.cam);
      });
    });

    // Toggle Nominal vs PV
    document.getElementById('btnToggleNominal').addEventListener('click', () => {
      state.showNominalGhost = !state.showNominalGhost;
      state.toggledNominal = true;
      bumpCpmk('tvm_discounting', 5);
      syncSceneAndHUD();
      saveProgress();
      showToast(state.showNominalGhost ? 'Menampilkan selubung Nilai Nominal di atas Present Value (PV)' : 'Menampilkan batang Present Value (PV) saja');
    });

    // Timer pause/play
    document.getElementById('btnToggleTimer').addEventListener('click', (e) => {
      state.timerRunning = !state.timerRunning;
      e.currentTarget.textContent = state.timerRunning ? '⏸' : '▶';
    });

    // Modals close buttons
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.dataset.close).classList.remove('open');
      });
    });
    document.querySelectorAll('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) bd.classList.remove('open');
      });
    });

    // Topbar buttons
    document.getElementById('btnOpenAiModal').addEventListener('click', openAiModal);
    document.getElementById('btnOpenGuide').addEventListener('click', () => {
      document.getElementById('guideModal').classList.add('open');
    });
    document.getElementById('btnToggleAR').addEventListener('click', () => {
      if (state.arActive) exitARMode();
      else openARModal();
    });

    // AR controls
    document.getElementById('btnStartCamAR').addEventListener('click', () => startARMode('camera'));
    document.getElementById('btnStartDeskAR').addEventListener('click', () => startARMode('desk'));
    document.getElementById('btnStartWebXR').addEventListener('click', () => {
      showToast('Membuka fallback AR kamera beresolusi tinggi dengan overlay 3D.');
      startARMode('camera');
    });
    document.getElementById('btnExitAR').addEventListener('click', exitARMode);
    document.getElementById('btnArSnapshot').addEventListener('click', captureARSnapshot);

    const updateARXf = () => {
      if (sceneApi) {
        sceneApi.setARTransform(
          Number(document.getElementById('arScaleSlider').value),
          Number(document.getElementById('arRotSlider').value)
        );
      }
    };
    document.getElementById('arScaleSlider').addEventListener('input', updateARXf);
    document.getElementById('arRotSlider').addEventListener('input', updateARXf);

    // AI Modal save/clear
    document.getElementById('btnSaveAiConfig').addEventListener('click', () => {
      AI.saveConfig({
        apiKey: document.getElementById('aiApiKeyInput').value,
        model: document.getElementById('aiModelSelect').value,
        persist: document.getElementById('aiPersistCheck').checked
      });
      document.getElementById('aiModal').classList.remove('open');
      syncSceneAndHUD();
      if (state.activeTab === 'genai') renderPanel();
      showToast(AI.hasLiveKey() ? 'Live Gemini AI diaktifkan!' : 'Beralih ke Mode Demo Lokal (GenAI).');
    });

    document.getElementById('btnClearAiKey').addEventListener('click', () => {
      AI.saveConfig({ apiKey: '', persist: false, model: 'gemini-2.5-flash' });
      document.getElementById('aiApiKeyInput').value = '';
      syncSceneAndHUD();
      if (state.activeTab === 'genai') renderPanel();
      showToast('API Key dihapus dari browser.');
    });

    // Render perdana
    document.getElementById('sessionTimer').textContent = formatClock(state.timerSec);
    renderModuleStrip();
    renderShockBar();
    syncSceneAndHUD();
    renderPanel();
    startTimerLoop();

    if (sceneApi.mode === 'canvas-fallback') {
      showToast('WebGL/CDN offline — menjalankan mode visual Isometrik 2.5D otomatis.', 4000);
    }

    // Dukung deep-link ?mode=ar dari landing page
    try {
      const qs = new URLSearchParams(global.location.search);
      if (qs.get('mode') === 'ar') {
        openARModal();
      }
    } catch {
      // Abaikan jika browser tidak mendukung URLSearchParams
    }
  }

  global.addEventListener('DOMContentLoaded', init);
})(window);
