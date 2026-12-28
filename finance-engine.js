/**
 * CapBud XR — Mesin Perhitungan Keuangan (Capital Budgeting Engine)
 * Menghitung NPV, IRR, MIRR, Payback Period, Discounted Payback Period,
 * Profitability Index, Kurva Profil NPV, Analisis Sensitivitas,
 * dan Optimasi Portofolio Capital Rationing secara eksak.
 */
(function (global) {
  'use strict';

  const CapBudXR = (global.CapBudXR = global.CapBudXR || {});

  function round(val, digits = 2) {
    if (!Number.isFinite(val)) return val;
    const f = Math.pow(10, digits);
    return Math.round((val + Number.EPSILON) * f) / f;
  }

  /**
   * Format angka rupiah ringkas (basis input: juta rupiah)
   */
  function formatIDR(millions, compact = false) {
    if (!Number.isFinite(millions)) return '—';
    const sign = millions < 0 ? '-' : '';
    const abs = Math.abs(millions);
    if (compact && abs >= 1000) {
      return `${sign}Rp ${(abs / 1000).toLocaleString('id-ID', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })} M`;
    }
    return `${sign}Rp ${abs.toLocaleString('id-ID', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1
    })} jt`;
  }

  function formatPct(rateDecimal, digits = 2) {
    if (!Number.isFinite(rateDecimal)) return '—';
    return `${(rateDecimal * 100).toLocaleString('id-ID', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    })}%`;
  }

  function formatYears(years) {
    if (years === null || !Number.isFinite(years)) return 'Tidak Kembali';
    return `${years.toLocaleString('id-ID', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })} thn`;
  }

  /**
   * Hitung NPV dari array cashFlows [CF0, CF1, ..., CFn] dengan rate desimal (mis. 0.10)
   */
  function calcNPV(cashFlows, rate) {
    if (!Array.isArray(cashFlows) || cashFlows.length === 0) return NaN;
    if (rate <= -0.9999) return NaN;
    let npv = 0;
    for (let t = 0; t < cashFlows.length; t++) {
      npv += cashFlows[t] / Math.pow(1 + rate, t);
    }
    return npv;
  }

  function calcNPVDerivative(cashFlows, rate) {
    let d = 0;
    for (let t = 1; t < cashFlows.length; t++) {
      d += (-t * cashFlows[t]) / Math.pow(1 + rate, t + 1);
    }
    return d;
  }

  /**
   * Hitung Present Value masing-masing tahun
   */
  function calcPVSeries(cashFlows, rate) {
    return cashFlows.map((cf, t) => cf / Math.pow(1 + rate, t));
  }

  /**
   * Hitung IRR dengan kombinasi Newton-Raphson + Bracketed Bisection
   * untuk stabilitas tinggi dan bebas NaN.
   */
  function calcIRR(cashFlows) {
    if (!Array.isArray(cashFlows) || cashFlows.length < 2) return null;
    const hasPos = cashFlows.some((v) => v > 0);
    const hasNeg = cashFlows.some((v) => v < 0);
    if (!hasPos || !hasNeg) return null;

    // 1. Coba Newton-Raphson dari beberapa tebakan awal
    const guesses = [0.12, 0.25, 0.05, 0.45, -0.1, 0.8];
    for (const start of guesses) {
      let r = start;
      for (let i = 0; i < 60; i++) {
        if (r <= -0.95 || r > 5.0) break;
        const npv = calcNPV(cashFlows, r);
        const deriv = calcNPVDerivative(cashFlows, r);
        if (!Number.isFinite(npv) || !Number.isFinite(deriv) || Math.abs(deriv) < 1e-10) break;
        if (Math.abs(npv) < 1e-7) return r;
        const next = r - npv / deriv;
        if (Math.abs(next - r) < 1e-8 && Math.abs(calcNPV(cashFlows, next)) < 1e-4) {
          return next;
        }
        r = next;
      }
    }

    // 2. Fallback scan bracketed bisection pada rentang [-50%, 300%]
    const loBound = -0.5;
    const hiBound = 3.0;
    const steps = 140;
    const dx = (hiBound - loBound) / steps;
    let prevR = loBound;
    let prevV = calcNPV(cashFlows, prevR);

    for (let i = 1; i <= steps; i++) {
      const curR = loBound + i * dx;
      const curV = calcNPV(cashFlows, curR);
      if (Number.isFinite(prevV) && Number.isFinite(curV) && prevV * curV <= 0) {
        let a = prevR;
        let b = curR;
        let va = prevV;
        for (let iter = 0; iter < 80; iter++) {
          const mid = (a + b) / 2;
          const vm = calcNPV(cashFlows, mid);
          if (Math.abs(vm) < 1e-7 || Math.abs(b - a) < 1e-8) return mid;
          if (va * vm <= 0) {
            b = mid;
          } else {
            a = mid;
            va = vm;
          }
        }
        return (a + b) / 2;
      }
      prevR = curR;
      prevV = curV;
    }

    return null;
  }

  /**
   * Hitung Modified IRR (MIRR) dengan finance rate = reinvest rate = wacc
   */
  function calcMIRR(cashFlows, financeRate, reinvestRate) {
    const n = cashFlows.length - 1;
    if (n <= 0) return null;
    let pvNeg = 0;
    let fvPos = 0;
    for (let t = 0; t <= n; t++) {
      const cf = cashFlows[t];
      if (cf < 0) pvNeg += Math.abs(cf) / Math.pow(1 + financeRate, t);
      if (cf > 0) fvPos += cf * Math.pow(1 + reinvestRate, n - t);
    }
    if (pvNeg <= 0 || fvPos <= 0) return null;
    return Math.pow(fvPos / pvNeg, 1 / n) - 1;
  }

  /**
   * Hitung Payback Period (fraksional)
   */
  function calcPayback(series) {
    if (!series || series.length < 2) return null;
    let cumulative = series[0];
    if (cumulative >= 0) return 0;
    for (let t = 1; t < series.length; t++) {
      const prev = cumulative;
      cumulative += series[t];
      if (cumulative >= 0 && series[t] > 0) {
        return (t - 1) + Math.abs(prev) / series[t];
      }
    }
    return null;
  }

  /**
   * Terapkan kejutan ekonomi/skenario ke arus kas proyek
   */
  function getEffectiveCashFlows(project, params) {
    const cfShock = params?.cfShockPct || 0; // misal -0.20 (-20%) s.d. +0.25 (+25%)
    const capexShock = params?.capexShockPct || 0; // misal +0.10 (+10% biaya awal)
    const inflationShift = params?.inflationShiftPct || 0; // mempengaruhi arus kas riil secara bertahap
    const growthBoost = params?.growthBoostPct || 0; // tambahan pertumbuhan per tahun
    const sensitivity = project.riskSensitivity || 1.0;

    return project.cashFlows.map((cf, t) => {
      if (t === 0) {
        return cf * (1 + capexShock * (0.85 + 0.15 * sensitivity));
      }
      // Efek shock proporsional dengan sensitivitas proyek
      const shockFactor = 1 + cfShock * sensitivity;
      const growthFactor = Math.pow(1 + growthBoost, t - 1);
      // Inflasi menekan arus kas riil proyek padat modal / back-loaded sedikit lebih kuat
      const realErosion = Math.pow(1 - Math.max(-0.08, Math.min(0.12, inflationShift * 0.45 * (project.inflationExposure || 1))), t);
      return Math.max(-Math.abs(project.cashFlows[0]) * 0.5, cf * shockFactor * growthFactor * realErosion);
    });
  }

  /**
   * Evaluasi lengkap satu proyek
   */
  function evaluateProject(project, params) {
    const effectiveWacc = Math.max(
      0.01,
      Math.min(0.45, (params.wacc || 0.10) + (params.rateShockPct || 0) + (params.inflationShiftPct || 0) * 0.5)
    );
    const effectiveCF = getEffectiveCashFlows(project, params);
    const pvSeries = calcPVSeries(effectiveCF, effectiveWacc);
    const npv = pvSeries.reduce((acc, v) => acc + v, 0);
    const initialInvestment = Math.abs(Math.min(0, effectiveCF[0]));
    const pvInflows = pvSeries.slice(1).reduce((acc, v) => acc + v, 0);
    const pi = initialInvestment > 0 ? pvInflows / initialInvestment : NaN;
    const irr = calcIRR(effectiveCF);
    const mirr = calcMIRR(effectiveCF, effectiveWacc, effectiveWacc);
    const payback = calcPayback(effectiveCF);
    const discountedPayback = calcPayback(pvSeries);
    const nominalSum = effectiveCF.reduce((acc, v) => acc + v, 0);

    // Status kelayakan finansial
    let status = 'LAYAK';
    let statusColor = '#10b981';
    if (npv < -10) {
      status = 'TOLAK';
      statusColor = '#ef4444';
    } else if (npv <= 25) {
      status = 'MARGINAL';
      statusColor = '#f59e0b';
    }

    // Indeks ketahanan terhadap kenaikan diskonto
    const irrSpread = irr !== null ? irr - effectiveWacc : null;

    // Rasio front-loaded (porsi arus kas Tahun 1-2 terhadap total inflow)
    const totalInflow = effectiveCF.slice(1).reduce((a, b) => a + Math.max(0, b), 0);
    const earlyInflow = effectiveCF.slice(1, 3).reduce((a, b) => a + Math.max(0, b), 0);
    const frontLoadRatio = totalInflow > 0 ? earlyInflow / totalInflow : 0;

    return {
      projectId: project.id,
      name: project.name,
      shortName: project.shortName,
      code: project.code,
      effectiveWacc,
      effectiveCF,
      pvSeries,
      initialInvestment,
      pvInflows,
      nominalSum,
      npv,
      pi,
      irr,
      mirr,
      payback,
      discountedPayback,
      status,
      statusColor,
      irrSpread,
      frontLoadRatio
    };
  }

  /**
   * Hitung kurva profil NPV untuk rentang rate 0% s.d. 36%
   */
  function calcNPVProfile(cashFlows, maxRate = 0.36, steps = 36) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const rate = (maxRate * i) / steps;
      pts.push({ rate, npv: calcNPV(cashFlows, rate) });
    }
    return pts;
  }

  /**
   * Cari kombinasi portofolio optimal untuk masalah Capital Rationing (knapsack eksak)
   */
  function solveCapitalRationing(evaluations, budget) {
    const n = evaluations.length;
    let bestCombo = [];
    let bestNPV = 0;
    let bestCost = 0;

    const totalMasks = 1 << n;
    for (let mask = 0; mask < totalMasks; mask++) {
      let cost = 0;
      let npv = 0;
      const ids = [];
      for (let i = 0; i < n; i++) {
        if (mask & (1 << i)) {
          cost += evaluations[i].initialInvestment;
          npv += evaluations[i].npv;
          ids.push(evaluations[i].projectId);
        }
      }
      if (cost <= budget + 0.01) {
        if (npv > bestNPV + 0.001 || (Math.abs(npv - bestNPV) < 0.001 && cost < bestCost)) {
          bestNPV = npv;
          bestCost = cost;
          bestCombo = ids;
        }
      }
    }

    return {
      optimalIds: bestCombo,
      optimalNPV: bestNPV,
      optimalCost: bestCost
    };
  }

  /**
   * Hitung titik crossover NPV antara dua proyek
   */
  function findCrossoverRate(cfA, cfB) {
    const maxLen = Math.max(cfA.length, cfB.length);
    const diff = [];
    for (let t = 0; t < maxLen; t++) {
      diff.push((cfA[t] || 0) - (cfB[t] || 0));
    }
    const r = calcIRR(diff);
    if (r !== null && r > 0 && r < 0.6) return r;
    return null;
  }

  /**
   * Hitung matriks sensitivitas (WACC x Kejutan Arus Kas) untuk satu proyek
   */
  function calcSensitivityMatrix(project, baseParams) {
    const waccDeltas = [-0.04, -0.02, 0, 0.02, 0.04];
    const cfDeltas = [-0.20, -0.10, 0, 0.10, 0.20];
    return cfDeltas.map((cfD) => ({
      cfShock: cfD,
      values: waccDeltas.map((wD) => {
        const res = evaluateProject(project, {
          ...baseParams,
          wacc: Math.max(0.02, baseParams.wacc + wD),
          cfShockPct: (baseParams.cfShockPct || 0) + cfD
        });
        return { waccDelta: wD, effectiveWacc: res.effectiveWacc, npv: res.npv };
      })
    }));
  }

  /**
   * Hitung dampak 3 skenario makro (Optimis / Moderat / Pesimis)
   */
  function calcMacroScenarios(projects, baseParams) {
    const defs = [
      { key: 'optimis', label: 'Optimis (Ekspansi)', cfShockPct: 0.18, rateShockPct: -0.015, capexShockPct: -0.03 },
      { key: 'moderat', label: 'Moderat (Baseline)', cfShockPct: 0, rateShockPct: 0, capexShockPct: 0 },
      { key: 'pesimis', label: 'Pesimis (Tekanan)', cfShockPct: -0.22, rateShockPct: 0.035, capexShockPct: 0.08 }
    ];
    return defs.map((d) => {
      const evals = projects.map((p) =>
        evaluateProject(p, {
          ...baseParams,
          cfShockPct: d.cfShockPct,
          rateShockPct: d.rateShockPct,
          capexShockPct: d.capexShockPct,
          inflationShiftPct: 0,
          growthBoostPct: 0
        })
      );
      return { ...d, evals };
    });
  }

  CapBudXR.FinanceEngine = {
    round,
    formatIDR,
    formatPct,
    formatYears,
    calcNPV,
    calcPVSeries,
    calcIRR,
    calcMIRR,
    calcPayback,
    getEffectiveCashFlows,
    evaluateProject,
    calcNPVProfile,
    solveCapitalRationing,
    findCrossoverRate,
    calcSensitivityMatrix,
    calcMacroScenarios
  };
})(window);
