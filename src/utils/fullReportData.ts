import { TOWER_PARTS } from '../data/parts';
import { getPartDrawingSpec } from '../data/partDrawingSpecs';
import { ENGINEERING_FORMULAS } from '../data/formulas';
import {
  SERIES_CLEARANCE_BANDS,
  SERIES_FEATURES_9,
  SERIES_MODELS,
  SERIES_PLACEMENT_RULES,
  evalSeriesMakeupWater,
  getSeriesModelById,
} from '../data/towerSeriesData';
import {
  CONDITIONING_CHEMICALS,
  JEA_TABLE3_BENCHMARK,
  JEA_TABLE4_MAKEUP_BENCHMARK,
  MONITORING_SCHEDULE,
} from '../data/waterBmpData';
import {
  buildCharacteristicCurveData,
  buildCoolingCurveData,
  buildFanSystemCurveData,
  buildJeaMakeupCyclesCurve,
  buildNoiseDistanceData,
  buildVfdCurveData,
  buildWaterCocCurveData,
  buildWetBulbCurveData,
  evalBypassMixingFlow,
} from '../engine/physics';
import type { Lang, SimParams, SimResults } from '../types/engineering';

export interface PolarPoint {
  angleDeg: number;
  label: string;
  splDba: number;
}

export interface SheetSummaryRow {
  sheetNo: string;
  drawingNo: string;
  code: string;
  name: string;
  material: string;
  dimsMm: string;
  massKg: number;
  qty: number;
  scale: string;
  gdtSummary: string;
  standard: string;
}

export interface StressZoneRow {
  zone: string;
  stressMpa: number;
  allowableMpa: number;
  utilPct: number;
  fos: number;
  status: string;
}

export interface BioScaleReportData {
  volumeM3: number;
  htiHours: number;
  bioRiskScore: number;
  tAvgC: number;
  biocideName: string;
  bioDosePpm: number;
  bioSlugKg: number;
  bioSlugL: number;
  bioMonthlyKg: number;
  bioMonthlyCostIdr: number;
  dispersantKg: number;
  dispersantL: number;
  scaleAgentName: string;
  recScaleDosePpm: number;
  scaleFeedLPerHr: number;
  scaleStartupKg: number;
  scaleMonthlyKg: number;
  scaleMonthlyCostIdr: number;
  equivPo4Ppm: number;
  po4Compliant: boolean;
  maxSafeCoc: number;
  gypsumProduct: number;
  alkToRemovePpm: number;
  acidLPerHr: number;
  acidMonthlyKg: number;
  acidMonthlyCostIdr: number;
  riskCurve: { coc: string; caPct: number; silPct: number; gypPct: number }[];
}

export function buildFullReportData(lang: Lang, params: SimParams, results: SimResults) {
  const isId = lang === 'id';
  const activeModel = getSeriesModelById(params.seriesModelId);
  const wq = results.waterQuality;

  // Tab 1: Catalog & Makeup Water
  const catalogRows = SERIES_MODELS.map((m) => ({
    ...m,
    isSelected: m.id === activeModel.id,
  }));
  const catalogMakeup = evalSeriesMakeupWater(
    Math.round(params.waterFlowM3h / 0.06),
    params.tHot,
    results.tColdPredicted,
    0.2,
    0.3,
  );

  // Tab 2: 2D Drawings Sheets 01..26
  const drawingSheets: SheetSummaryRow[] = TOWER_PARTS.map((part) => {
    const spec = getPartDrawingSpec(part.id);
    return {
      sheetNo: String(spec.sheetNo).padStart(2, '0'),
      drawingNo: spec.drawingNo,
      code: part.code,
      name: isId ? part.nameId : part.nameEn,
      material: part.material,
      dimsMm: `${spec.lengthMm}×${spec.widthMm}×${spec.heightMm}`,
      massKg: part.massKg,
      qty: part.qty,
      scale: spec.scale,
      gdtSummary: spec.gdt.map((g) => `${g.symbol.toUpperCase()} ${g.tol}`).join(', '),
      standard: part.standard,
    };
  });

  // Tab 3: Thermodynamics
  const merkelCurve = buildCoolingCurveData(params, results);
  const integrationRows = merkelCurve.map((pt) => {
    const dh = Math.max(0.5, pt.hSat - pt.hAir);
    return {
      temp: pt.temp,
      hSat: pt.hSat,
      hAir: pt.hAir,
      dh: Number(dh.toFixed(1)),
      invDh: Number((1 / dh).toFixed(4)),
    };
  });
  const bypass = evalBypassMixingFlow(
    params.waterFlowM3h,
    params.tHot,
    Math.max(results.tColdPredicted + 2, params.tColdTarget),
    results.tColdPredicted,
  );

  // Tab 4: FEA Stress Contour Zones & Matrix
  const feaZones: StressZoneRow[] = results.feaChecks.map((c) => ({
    zone: isId ? c.componentId : c.componentEn,
    stressMpa: c.stressMpa,
    allowableMpa: c.allowableMpa,
    utilPct: Math.min(150, (c.stressMpa / Math.max(1, c.allowableMpa)) * 100),
    fos: c.fos,
    status: c.status.toUpperCase(),
  }));

  // Tab 5: CFD Aerodynamics
  const fanSystemCurve = buildFanSystemCurveData(params, results);
  const streamlineProfile = [
    { zone: isId ? 'Inlet Louver' : 'Inlet Louver', velMs: Number((results.airflowM3s / Math.max(1, 4 * params.towerWidth * 1.8)).toFixed(2)), dpPa: Number((results.pressureDrops[0]?.dpPa ?? 0).toFixed(1)) },
    { zone: isId ? 'Media Fill' : 'Fill Media', velMs: Number(results.fillFaceVelocityMs.toFixed(2)), dpPa: Number((results.pressureDrops[1]?.dpPa ?? 0).toFixed(1)) },
    { zone: isId ? 'Zona Spray' : 'Spray Zone', velMs: Number((results.fillFaceVelocityMs * 1.05).toFixed(2)), dpPa: Number((results.pressureDrops[2]?.dpPa ?? 0).toFixed(1)) },
    { zone: isId ? 'Drift Elim.' : 'Drift Elim.', velMs: Number((results.fillFaceVelocityMs * 1.12).toFixed(2)), dpPa: Number((results.pressureDrops[3]?.dpPa ?? 0).toFixed(1)) },
    { zone: isId ? 'Plenum' : 'Plenum', velMs: Number((results.fillFaceVelocityMs * 1.45).toFixed(2)), dpPa: Number((results.pressureDrops[4]?.dpPa ?? 0).toFixed(1)) },
    { zone: isId ? 'Fan Stack Exit' : 'Fan Stack Exit', velMs: Number(results.stackExitVelocityMs.toFixed(2)), dpPa: Number((-results.velocityRegainPa).toFixed(1)) },
  ];

  // Tab 6: Acoustic Noise
  const noiseDistance = buildNoiseDistanceData(params, results);
  // Directional SPL pattern around rectangular crossflow tower (louver sides louder +2.5 dBA vs closed FRP walls -2.0 dBA)
  const polarDirectivity: PolarPoint[] = Array.from({ length: 12 }, (_, i) => {
    const angleDeg = i * 30;
    const rad = (angleDeg * Math.PI) / 180;
    const dirOffset = 2.4 * Math.abs(Math.cos(rad)) - 1.8 * Math.abs(Math.sin(rad));
    return {
      angleDeg,
      label: `${angleDeg}°`,
      splDba: Number((results.splAtObserverDba + dirOffset).toFixed(1)),
    };
  });

  // Tab 7: Performance Curves
  const characteristicCurve = buildCharacteristicCurveData(params, results);
  const vfdCurve = buildVfdCurveData(params);
  const cocCurve = buildWaterCocCurveData(params);
  const wetBulbCurve = buildWetBulbCurveData(params);

  // Tab 8: Formulas (clean plain text version alongside LaTeX)
  const formulas = ENGINEERING_FORMULAS.map((f) => ({
    id: f.id,
    category: f.category.toUpperCase(),
    title: isId ? f.titleId : f.titleEn,
    latex: f.latex,
    plainEq: cleanLatexForPrint(f.latex),
    desc: isId ? f.descId : f.descEn,
    symbols: f.symbols.map((s) => `${cleanLatexForPrint(s.sym)} = ${isId ? s.meaningId : s.meaningEn} (${s.unit})`),
    liveValue: f.liveValueFn ? f.liveValueFn(results, params) : '—',
    reference: f.reference,
  }));

  // Tab 9: Water Quality, LSI & Anti-Biofilm / Anti-Scale Calculator Snapshot
  const jeaCurve = buildJeaMakeupCyclesCurve(params, results);
  const volumeM3 = Math.max(2, Number(results.operatingWaterMassTon.toFixed(1)));
  const lossM3h = Math.max(0.05, results.blowdownM3h + results.driftM3h);
  const htiHours = (0.693 * volumeM3) / lossM3h;
  const tAvgC = (params.tHot + results.tColdPredicted) / 2;
  const tempScore = tAvgC >= 25 && tAvgC <= 45 ? 42 : tAvgC >= 20 && tAvgC <= 50 ? 28 : 12;
  const bioRiskScore = Math.min(100, Math.round(tempScore + Math.min(28, (wq.tdsPpm / 2500) * 28) + 20));
  const bioDosePpm = 35 * 1.35; // default Isothiazolinone moderate slug
  const bioSlugKg = (volumeM3 * bioDosePpm) / 1000;
  const bioSlugL = bioSlugKg / 1.05;
  const bioMonthlyKg = bioSlugKg * (30 / 7);
  const dispersantKg = (volumeM3 * 15) / 1000;
  const dispersantL = dispersantKg / 1.06;

  const gypsumProduct = wq.caPpm * wq.sulfatePpm;
  let recScaleDosePpm = 15;
  if (wq.lsi > 2.2) recScaleDosePpm = 65;
  else if (wq.lsi > 1.5) recScaleDosePpm = 45;
  else if (wq.lsi > 0.8) recScaleDosePpm = 30;
  else if (wq.lsi > 0.2) recScaleDosePpm = 20;
  if (wq.silicaPpm > 150) recScaleDosePpm += 20;
  else if (wq.silicaPpm > 110) recScaleDosePpm += 10;
  if (gypsumProduct > 600000) recScaleDosePpm += 15;
  recScaleDosePpm = Math.min(120, Math.max(10, Math.round(recScaleDosePpm / 5) * 5));

  const scaleKgH = (lossM3h * recScaleDosePpm) / 1000;
  const scaleFeedLPerHr = scaleKgH / 1.28; // PBTC SG 1.28
  const scaleStartupKg = (volumeM3 * recScaleDosePpm) / 1000;
  const scaleMonthlyKg = scaleKgH * 24 * 30;
  const equivPo4Ppm = recScaleDosePpm * 0.5 * 0.35; // PBTC 50% active, 0.35 PO4 ratio
  const maxSafeCoc = Math.max(
    1.5,
    Math.min(
      8.0,
      165 / Math.max(1, params.makeupSilicaPpm),
      1200 / Math.max(1, params.makeupCaPpm),
      Math.sqrt(1100000 / Math.max(100, params.makeupCaPpm * params.makeupSulfatePpm)),
    ),
  );
  const phDrop = Math.max(0, wq.effectivePh - 7.6);
  const alkToRemovePpm = phDrop > 0.05 ? Math.min(wq.alkPpm * 0.78, wq.alkPpm * (1 - Math.pow(10, -phDrop * 0.42))) : 0;
  const acidKgH = (lossM3h * alkToRemovePpm) / 1000;
  const acidMonthlyKg = acidKgH * 24 * 30;

  const bioScale: BioScaleReportData = {
    volumeM3,
    htiHours,
    bioRiskScore,
    tAvgC,
    biocideName: 'Isothiazolinone (CMIT/MIT 1.5%)',
    bioDosePpm,
    bioSlugKg,
    bioSlugL,
    bioMonthlyKg,
    bioMonthlyCostIdr: bioMonthlyKg * 48000,
    dispersantKg,
    dispersantL,
    scaleAgentName: 'PBTC Phosphonate (50%, Mo-Free)',
    recScaleDosePpm,
    scaleFeedLPerHr,
    scaleStartupKg,
    scaleMonthlyKg,
    scaleMonthlyCostIdr: scaleMonthlyKg * 54000,
    equivPo4Ppm,
    po4Compliant: equivPo4Ppm <= 20,
    maxSafeCoc,
    gypsumProduct,
    alkToRemovePpm,
    acidLPerHr: acidKgH / 1.84,
    acidMonthlyKg,
    acidMonthlyCostIdr: acidMonthlyKg * 9500,
    riskCurve: [2, 3, 4, 5, 6, 7, 8].map((coc) => {
      const ca = params.makeupCaPpm * coc;
      const sil = params.makeupSilicaPpm * coc;
      const so4 = params.makeupSulfatePpm * coc;
      return {
        coc: `${coc}×`,
        caPct: Math.round((ca / 1200) * 100),
        silPct: Math.round((sil / 165) * 100),
        gypPct: Math.round(((ca * so4) / 1100000) * 100),
      };
    }),
  };

  return {
    activeModel,
    catalogRows,
    clearanceBands: SERIES_CLEARANCE_BANDS,
    placementRules: SERIES_PLACEMENT_RULES,
    features9: SERIES_FEATURES_9,
    catalogMakeup,
    drawingSheets,
    merkelCurve,
    integrationRows,
    bypass,
    feaZones,
    fanSystemCurve,
    streamlineProfile,
    noiseDistance,
    polarDirectivity,
    characteristicCurve,
    vfdCurve,
    cocCurve,
    wetBulbCurve,
    formulas,
    jeaCurve,
    jeaTable3: JEA_TABLE3_BENCHMARK,
    jeaTable4: JEA_TABLE4_MAKEUP_BENCHMARK,
    chemicals: CONDITIONING_CHEMICALS,
    monitoring: MONITORING_SCHEDULE,
    bioScale,
  };
}

export type FullReportBundle = ReturnType<typeof buildFullReportData>;

/** Convert LaTeX equations into clean, readable plain-text formulas for PDF/Office/CSV */
export function cleanLatexForPrint(tex: string): string {
  return tex
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)')
    .replace(/\\sqrt\{([^}]*)\}/g, '√($1)')
    .replace(/\\left|\\right|\\,|\\;|\\quad|\\qquad/g, ' ')
    .replace(/\\mathrm\{([^}]*)\}/g, '$1')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\dot\{m\}/g, 'ṁ')
    .replace(/\\int_\{([^}]*)\}\^\{([^}]*)\}/g, '∫[$1→$2] ')
    .replace(/\\sum_\{([^}]*)\}\^\{([^}]*)\}/g, 'Σ[$1..$2] ')
    .replace(/\\sum_j/g, 'Σ ')
    .replace(/\\sum/g, 'Σ ')
    .replace(/\\approx/g, '≈')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\leq|\\le/g, '≤')
    .replace(/\\geq|\\ge/g, '≥')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\pi/g, 'π')
    .replace(/\\sigma/g, 'σ')
    .replace(/\\eta/g, 'η')
    .replace(/\\rho/g, 'ρ')
    .replace(/\\omega/g, 'ω')
    .replace(/\\alpha/g, 'α')
    .replace(/\\delta/g, 'δ')
    .replace(/\\exp/g, 'exp')
    .replace(/\\log_\{10\}/g, 'log10')
    .replace(/\\log/g, 'log')
    .replace(/\\%/g, '%')
    .replace(/[{}]/g, '')
    .replace(/\\/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
