import JSZip from 'jszip';
import type { Lang, SimParams, SimResults } from '../types/engineering';
import { buildFullReportData, type FullReportBundle } from './fullReportData';
import {
  MST_WATERMARK_TEXT,
  applyWatermarkToDataUrl,
  dataUrlToPngBytes,
  ensureWatermarkAsset,
} from './watermark';

export type OfficeExportFormat = 'docx' | 'xlsx' | 'pptx' | 'odt' | 'ods' | 'odp' | 'csv';

type RowKind = 'normal' | 'header' | 'selected' | 'danger' | 'sub';

interface RichRow {
  cells: string[];
  kind?: RowKind;
}

interface RichTable {
  sheetName: string;
  title: string;
  headers: string[];
  rows: RichRow[];
  colWidths?: number[];
}

function xmlEsc(s: string | number | undefined | null): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function colLetter(idx: number): string {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function buildRichTables(
  lang: Lang,
  params: SimParams,
  results: SimResults,
  data: FullReportBundle,
): RichTable[] {
  const isId = lang === 'id';
  const wq = results.waterQuality;
  const am = data.activeModel;
  const bs = data.bioScale;
  const cm = data.catalogMakeup;

  // 01: Catalog, Foundation, Makeup & 9 Features
  const catalogRows: RichRow[] = data.catalogRows.map((m) => ({
    kind: m.isSelected ? 'selected' : 'normal',
    cells: [
      m.isSelected ? `★ ${m.id} [${isId ? 'TERPILIH' : 'SELECTED'}]` : m.id,
      `${m.nominalTons} RT`,
      `${m.nominalFlowLpm} L/min`,
      `${m.widthMm}×${m.lengthMm}×${m.totalHMm}`,
      `Ø${m.fanDiameterMm} / ${m.motorHp} HP × ${m.cells}`,
      `${m.dryWeightKg} / ${m.opWeightKg} kg`,
      `I:${m.connInlet} C:${m.connOutlet}`,
      `A:${m.foundation.aMm} B:${m.foundation.bMm} C:${m.foundation.cMm} D:${m.foundation.dMm} (${m.foundation.anchorQtyE}×W5/8")`,
      `${m.minClearanceM.toFixed(1)} m`,
    ],
  }));
  catalogRows.push({
    kind: 'header',
    cells: [isId ? 'PONDASI & NOTASI INSTALASI' : 'FOUNDATION & CLEARANCE', 'A/B/C/D (mm)', 'E (Bolt)', 'Min L', 'Rule / Note', '', '', '', ''],
  });
  data.clearanceBands.forEach((b) => {
    catalogRows.push({
      cells: [b.label, `${b.minModel}–${b.maxModel}`, `${am.foundation.anchorQtyE}×W5/8"`, `${b.clearanceM} m`, b.ruleText, '', '', '', ''],
    });
  });
  data.placementRules.forEach((r, i) => {
    catalogRows.push({
      cells: [`Rule ${i + 1}`, isId ? r.id : r.en, '', '', '', '', '', '', ''],
    });
  });
  catalogRows.push({
    kind: 'header',
    cells: [isId ? 'KALKULATOR MAKEUP WATER (KATALOG)' : 'CATALOG MAKEUP WATER', isId ? 'Nilai' : 'Value', 'Unit', isId ? 'Rumus' : 'Formula', '', '', '', '', ''],
  });
  catalogRows.push(
    { cells: ['Evaporation (E)', cm.evapLpm.toFixed(2), `L/min (${cm.evapPct.toFixed(2)}%)`, 'E = ((T1-T2)/600)×L', '', '', '', '', ''] },
    { cells: ['Carry-Over (C)', cm.carryOverLpm.toFixed(2), 'L/min (0.20%)', 'C = 0.1–0.3% × L', '', '', '', '', ''] },
    { cells: ['Blowdown (D)', cm.blowdownLpm.toFixed(2), 'L/min (0.30%)', 'D ≈ 0.3% × L', '', '', '', '', ''] },
    { kind: 'selected', cells: ['Total Makeup (M)', cm.makeupLpm.toFixed(2), `L/min (${cm.makeupM3h.toFixed(2)} m³/h | ${cm.makeupPct.toFixed(2)}%)`, 'M = E + C + D', '', '', '', '', ''] },
  );
  catalogRows.push({
    kind: 'header',
    cells: [isId ? '9 FITUR UNGGULAN SERIES XF' : '9 KEY SERIES XF FEATURES', isId ? 'Komponen' : 'Component', 'Material', isId ? 'Deskripsi' : 'Description', '', '', '', '', ''],
  });
  data.features9.forEach((f) => {
    catalogRows.push({
      cells: [`#${f.num}`, isId ? f.titleId : f.titleEn, f.material, isId ? f.descId : f.descEn, '', '', '', '', ''],
    });
  });

  // 02: 2D Drawings (Sheets 01-26)
  const drawingRows: RichRow[] = data.drawingSheets.map((s) => ({
    cells: [s.sheetNo, s.drawingNo, s.code, s.name, s.material, s.dimsMm, `${s.massKg} kg`, String(s.qty), s.scale, s.gdtSummary, s.standard],
  }));

  // 03: Thermodynamics + Integration + Bypass
  const thermoRows: RichRow[] = [
    { kind: 'sub', cells: ['Heat Duty (Q)', `${(results.heatDutyKw / 1000).toFixed(2)} MW (${results.heatDutyRt.toFixed(0)} RT)`, '', '', ''] },
    { cells: ['Water Flow / T_hot → T_cold', `${params.waterFlowM3h} m³/h  |  ${params.tHot.toFixed(1)} → ${results.tColdPredicted.toFixed(2)} °C`, '', '', ''] },
    { cells: ['Range / Approach', `${results.rangeC.toFixed(2)} °C / ${results.approachC.toFixed(2)} °C`, '', '', ''] },
    { cells: ['Ambient T_db / T_wb / RH', `${params.tDryBulb.toFixed(1)} °C / ${results.tWetBulbActual.toFixed(1)} °C / ${results.relHumidityPct.toFixed(1)}%`, '', '', ''] },
    { cells: ['Air Enthalpy h_in → h_out', `${results.hInletAir.toFixed(1)} → ${results.hOutletAir.toFixed(1)} kJ/kg`, '', '', ''] },
    { cells: ['L/G Ratio / Efficiency η', `${results.lgRatio.toFixed(3)}  |  ${results.thermalEfficiencyPct.toFixed(1)}%`, '', '', ''] },
    { cells: ['KaV/L Available / Required', `${results.kaVLAvailable.toFixed(2)} / ${results.kaVLRequired.toFixed(2)} (${results.capabilityPct.toFixed(1)}%)`, '', '', ''] },
    { cells: ['Water Balance (E / D / B / M)', `${results.evaporationM3h.toFixed(2)} / ${results.driftM3h.toFixed(3)} / ${results.blowdownM3h.toFixed(2)} / ${results.makeupM3h.toFixed(2)} m³/h`, '', '', ''] },
    { kind: 'header', cells: ['T_water (°C)', 'h_s(T) kJ/kg', 'h_a(T) kJ/kg', 'Δh = h_s − h_a', '1 / Δh'] },
    ...data.integrationRows.map((r) => ({
      cells: [r.temp.toFixed(2), r.hSat.toFixed(1), r.hAir.toFixed(1), r.dh.toFixed(1), r.invDh.toFixed(4)],
    })),
    { kind: 'header', cells: [isId ? 'ANALISIS BYPASS MIXING' : 'BYPASS MIXING ANALYSIS', isId ? 'Nilai' : 'Value', '', '', ''] },
    { cells: ['Q_tower / Q_bypass', `${data.bypass.totalTowerFlow.toFixed(1)} / ${data.bypass.bypassFlow.toFixed(1)} m³/h`, '', '', ''] },
    { cells: ['Bypass Fraction', `${((data.bypass.bypassFlow / Math.max(0.1, data.bypass.totalTowerFlow)) * 100).toFixed(1)}%`, '', '', ''] },
    { cells: ['Bypass Needed?', data.bypass.needed ? (isId ? 'YA (Aktif)' : 'YES (Active)') : (isId ? 'TIDAK' : 'NO'), '', '', ''] },
  ];

  // 04: FEA Stress Matrix
  const feaRows: RichRow[] = [
    { kind: 'sub', cells: ['Min Safety Factor (FoS)', `${results.minFos.toFixed(2)}×`, `Max σ_VM ${results.maxVonMisesMpa.toFixed(1)} MPa`, '', '', ''] },
    { cells: ['Wind Pressure / Force / Moment', `${results.windPressurePa.toFixed(0)} Pa`, `${results.windForceKn.toFixed(1)} kN`, `${results.overturningMomentKnm.toFixed(0)} kN·m`, '', ''] },
    { cells: ['Seismic Base Shear', `${results.seismicBaseShearKn.toFixed(1)} kN`, `Axial ${results.columnAxialKn.toFixed(1)} kN`, `P_cr ${results.columnBucklingCriticalKn.toFixed(0)} kN`, '', ''] },
    { cells: ['Blade Centrifugal / Deflection', `${results.bladeCentrifugalForceKn.toFixed(1)} kN`, `${results.bladeTipDeflectionMm.toFixed(1)} mm`, `Dry/Op ${results.dryMassTon.toFixed(2)}/${results.totalOperatingMassTon.toFixed(2)} t`, '', ''] },
    { kind: 'header', cells: [isId ? 'Zona / Komponen' : 'Zone / Component', 'σ_VM (MPa)', 'σ_allow (MPa)', 'Util (%)', 'FoS', 'Status'] },
    ...data.feaZones.map((z) => ({
      kind: (z.utilPct > 90 ? 'danger' : 'normal') as RowKind,
      cells: [z.zone, z.stressMpa.toFixed(1), z.allowableMpa.toFixed(0), `${z.utilPct.toFixed(1)}%`, `${z.fos.toFixed(2)}×`, z.status],
    })),
  ];

  // 05: CFD Aerodynamics, Streamlines & Fan P-Q
  const cfdRows: RichRow[] = [
    { kind: 'sub', cells: ['Airflow Rate', `${results.airflowM3s.toFixed(1)} m³/s (${(results.airflowCfm / 1000).toFixed(1)}k CFM)`, `ΔP ${results.totalStaticPressurePa.toFixed(1)} Pa`, ''] },
    { cells: ['Motor Power / Shaft Power', `${results.motorPowerKw.toFixed(2)} kW / ${results.shaftPowerKw.toFixed(2)} kW`, `VFD ${params.vfdPercent}% (${results.fanRpm.toFixed(0)} RPM)`, ''] },
    { cells: ['Annual Energy / Cost / CO2', `${(results.annualEnergyKwh / 1000).toFixed(1)} MWh`, `$${results.annualEnergyCostUsd.toFixed(0)}/yr`, `${results.annualCo2Tons.toFixed(1)} t CO₂`] },
    { cells: ['Tip Speed / Plume Rise (50m)', `${results.tipSpeedMs.toFixed(1)} m/s`, `Regain +${results.velocityRegainPa.toFixed(1)} Pa`, `Plume ${results.plumeRiseM.toFixed(1)} m`] },
    { kind: 'header', cells: [isId ? 'Zona Streamline' : 'Streamline Zone', 'Velocity (m/s)', 'ΔP / Regain (Pa)', 'Notes'] },
    ...data.streamlineProfile.map((s) => ({
      cells: [s.zone, s.velMs.toFixed(2), s.dpPa.toFixed(1), s.dpPa < 0 ? 'Velocity Regain' : 'Pressure Loss'],
    })),
    { kind: 'header', cells: ['Flow (m³/s)', 'Fan Static (Pa)', 'System Curve (Pa)', 'Status'] },
    ...data.fanSystemCurve.map((p) => ({
      cells: [p.q.toFixed(1), p.fanStatic.toFixed(1), p.systemRes.toFixed(1), p.fanStatic >= p.systemRes ? 'OK' : 'Below'],
    })),
  ];

  // 06: Acoustic Noise, Octave, Polar & Decay
  const noiseRows: RichRow[] = [
    { kind: 'sub', cells: ['Total Sound Power (LwA)', `${results.totalSoundPowerDba.toFixed(1)} dBA`, `Fan ${results.soundPowerFanDba.toFixed(1)} / Water ${results.soundPowerWaterDba.toFixed(1)} / Mech ${results.soundPowerMechDba.toFixed(1)}`] },
    { cells: [`SPL @ ${params.observerDistM} m`, `${results.splAtObserverDba.toFixed(1)} dBA`, `Status: ${results.noiseStatus.toUpperCase()} | NC: ${results.fundamentals.recommendedNcBand} | BPF: ${results.bpfHz.toFixed(1)} Hz`] },
    { kind: 'header', cells: ['Octave Band', 'SPL (dBA)', 'Band Spec'] },
    ...results.octaveBands.map((b) => ({
      cells: [b.label, b.splAtDistA.toFixed(1), `${b.freq} Hz`],
    })),
    { kind: 'header', cells: ['Polar Angle', 'Directivity SPL (dBA)', 'Side'] },
    ...data.polarDirectivity.map((p) => ({
      cells: [p.label, p.splDba.toFixed(1), p.angleDeg % 180 === 0 ? 'Louver Side' : 'Closed FRP Wall'],
    })),
    { kind: 'header', cells: ['Distance (m)', 'SPL (dBA)', 'Limit (70 dBA Ind.)'] },
    ...data.noiseDistance.map((d) => ({
      cells: [`${d.distance} m`, d.spl.toFixed(1), d.spl <= d.indLimit ? 'PASS' : 'EXCEED'],
    })),
  ];

  // 07: Performance Curves
  const baseMakeupCoc2 = data.cocCurve[0]?.makeup || 1;
  const baseJeaMakeup2 = data.jeaCurve[0]?.makeupGpm || 1;
  const curveRows: RichRow[] = [
    { kind: 'header', cells: ['[1] L/G Ratio', 'KaV/L Available', 'KaV/L Demand', 'Margin'] },
    ...data.characteristicCurve.map((c) => ({
      cells: [c.lg.toFixed(2), c.available.toFixed(2), c.demand.toFixed(2), (c.available - c.demand).toFixed(2)],
    })),
    { kind: 'header', cells: ['[2] VFD (%)', 'Duty (MW)', 'Power (kW)', 'SPL (dBA)'] },
    ...data.vfdCurve.map((v) => ({
      cells: [`${v.vfd}%`, v.dutyMw.toFixed(2), v.powerKw.toFixed(1), v.spl.toFixed(1)],
    })),
    { kind: 'header', cells: ['[3] CoC (×)', 'Blowdown (m³/h)', 'Makeup (m³/h)', 'Saved vs 2× (%)'] },
    ...data.cocCurve.map((c) => ({
      cells: [`${c.coc.toFixed(1)}×`, c.blowdown.toFixed(2), c.makeup.toFixed(2), `${Math.max(0, (1 - c.makeup / baseMakeupCoc2) * 100).toFixed(1)}%`],
    })),
    { kind: 'header', cells: ['[4] Ambient T_wb (°C)', 'T_cold (°C)', 'Approach (°C)', 'Duty (MW)'] },
    ...data.wetBulbCurve.map((w) => ({
      cells: [`${w.twb.toFixed(1)}`, w.tCold.toFixed(2), w.approach.toFixed(2), w.dutyMw.toFixed(2)],
    })),
  ];

  // 08: Formulas & Equations
  const formulaRows: RichRow[] = data.formulas.map((f) => ({
    cells: [f.category, f.title, f.plainEq, f.liveValue, f.symbols.join('; '), f.reference],
  }));

  // 09: Water Quality, LSI, JEA Table 3 & 4
  const waterRows: RichRow[] = [
    { kind: 'sub', cells: ['pH / pHs / LSI / RSI', `${wq.effectivePh.toFixed(2)} / ${wq.pHs.toFixed(2)} / ${wq.lsi.toFixed(2)} / ${wq.rsi.toFixed(2)}`, wq.lsiStatus.toUpperCase(), `CoC ${params.cyclesOfConc.toFixed(1)}×`, ''] },
    { cells: ['Circ. Ca / Alk / SO4 / SiO2 / TDS', `${wq.caPpm.toFixed(0)} / ${wq.alkPpm.toFixed(0)} / ${wq.sulfatePpm.toFixed(0)} / ${wq.silicaPpm.toFixed(0)} / ${wq.tdsPpm.toFixed(0)} ppm`, `CR=${wq.concentrationRatioCr.toFixed(3)}`, `Saved ${wq.waterSavedVs2CycPct.toFixed(1)}%`, ''] },
    { kind: params.useMolybdate ? 'danger' : 'normal', cells: ['Molybdate Status', params.useMolybdate ? `PROHIBITED ACTIVE (${wq.moDailyLbs.toFixed(2)} lbs/d)` : 'MO-FREE (Compliant)', `Dist. ${params.jeaDistrict || 'I'}`, '40 CFR 503.13', ''] },
    { kind: 'header', cells: ['CoC (×)', 'Makeup (gpm)', 'Blowdown (gpm)', 'LSI Est.', 'Saved (%)'] },
    ...data.jeaCurve.map((j) => ({
      cells: [`${j.coc.toFixed(1)}×`, j.makeupGpm.toFixed(1), j.blowGpm.toFixed(1), j.lsi.toFixed(2), `${Math.max(0, (1 - j.makeupGpm / baseJeaMakeup2) * 100).toFixed(1)}%`],
    })),
    { kind: 'header', cells: ['JEA TABLE 3 (Hypothetical)', ...data.jeaTable3.columns] },
    ...data.jeaTable3.rows.map((r) => ({
      cells: [`${r.param} (${r.unit})`, ...r.vals.map((v) => String(v))],
    })),
    { kind: 'header', cells: ['JEA TABLE 4 (1000 gpm, ΔT=10°F)', 'Blowdown (gpm)', 'Makeup (gpm)', 'Evap (gpm)', ''] },
    ...data.jeaTable4.map((r) => ({
      cells: [`${r.cycles} Cycles`, r.blowdownGpm.toFixed(1), r.makeupGpm.toFixed(1), r.evapGpm.toFixed(1), ''],
    })),
    { kind: 'header', cells: ['Compliance Check', 'Live Value', 'Limit', 'Status', ''] },
    ...wq.complianceChecks.map((c) => ({
      kind: (c.status === 'fail' ? 'danger' : 'normal') as RowKind,
      cells: [isId ? c.paramId : c.paramEn, c.valueLabel, c.limitLabel, c.status.toUpperCase(), ''],
    })),
  ];

  // 10: Anti-Biofilm / Anti-Scale Calculator + Table 1 Chemicals + Table 2 Monitoring
  const bioScaleRows: RichRow[] = [
    { kind: 'sub', cells: ['System Volume (m³)', `${bs.volumeM3.toFixed(1)} m³`, `HTI T½ = ${bs.htiHours.toFixed(1)} h`, `Bio Risk: ${bs.bioRiskScore}/100`] },
    { cells: ['Biocide (Slug)', bs.biocideName, `${bs.bioDosePpm.toFixed(1)} ppm → ${bs.bioSlugKg.toFixed(2)} kg (${bs.bioSlugL.toFixed(2)} L)`, `IDR ${Math.round(bs.bioMonthlyCostIdr).toLocaleString('id-ID')}/bln`] },
    { cells: ['Biodispersant', 'Non-ionic surfactant (15 ppm)', `${bs.dispersantKg.toFixed(2)} kg (${bs.dispersantL.toFixed(2)} L)`, 'Lockout auto blowdown during slug'] },
    { cells: ['Anti-Scale Inhibitor', bs.scaleAgentName, `${bs.recScaleDosePpm} ppm → ${bs.scaleFeedLPerHr.toFixed(3)} L/h (Start ${bs.scaleStartupKg.toFixed(2)} kg)`, `IDR ${Math.round(bs.scaleMonthlyCostIdr).toLocaleString('id-ID')}/bln`] },
    { cells: ['PO4 Limit & Safe CoC', `Equiv PO₄ ${bs.equivPo4Ppm.toFixed(2)} ppm (${bs.po4Compliant ? 'OK ≤20' : 'HIGH'})`, `Max Safe CoC ${bs.maxSafeCoc.toFixed(1)}×`, `Ca×SO₄ = ${Math.round(bs.gypsumProduct).toLocaleString('id-ID')}`] },
    { cells: ['Acid pH Control (H₂SO₄ 98%)', `ΔAlk ${bs.alkToRemovePpm.toFixed(0)} ppm`, `${bs.acidLPerHr.toFixed(3)} L/h (${bs.acidMonthlyKg.toFixed(1)} kg/bln)`, `IDR ${Math.round(bs.acidMonthlyCostIdr).toLocaleString('id-ID')}/bln`] },
    { kind: 'header', cells: ['Scaling Stress vs CoC', 'CaCO₃ (%)', 'Silica (%)', 'Gypsum (%)'] },
    ...bs.riskCurve.map((r) => ({
      cells: [r.coc, `${r.caPct}%`, `${r.silPct}%`, `${r.gypPct}%`],
    })),
    { kind: 'header', cells: ['TABLE 1 — CHEMICALS', isId ? 'Fungsi' : 'Use', isId ? 'Aplikasi / Batas' : 'App / Max Conc', 'Status'] },
    ...data.chemicals.map((ch) => ({
      kind: (ch.status === 'prohibited' ? 'danger' : 'normal') as RowKind,
      cells: [
        isId ? ch.nameId : ch.nameEn,
        isId ? ch.useId : ch.useEn,
        `${isId ? ch.applicationId : ch.applicationEn} | ${ch.maxConc}`,
        ch.status === 'prohibited' ? 'PROHIBITED' : ch.status === 'permit_note' ? 'PERMIT NOTE' : 'ALLOWED',
      ],
    })),
    { kind: 'header', cells: ['TABLE 2 — MONITORING', isId ? 'Tugas Pengujian & Inspeksi' : 'Recommended Minimum Tasks', '', ''] },
    ...data.monitoring.map((m) => ({
      cells: [isId ? m.freqId : m.freqEn, (isId ? m.tasksId : m.tasksEn).join(' • '), '', ''],
    })),
  ];

  return [
    {
      sheetName: '01_Catalog',
      title: isId ? 'Tab 1 — Katalog Series XF, Pondasi, Makeup Water & 9 Fitur' : 'Tab 1 — Series XF Catalog, Foundation, Makeup & 9 Features',
      headers: ['Model', 'Capacity', 'Nominal Flow', 'W×L×H (mm)', 'Fan / Motor / Cells', 'Dry / Op Wt', 'Connections', 'Foundation A/B/C/D', 'Min L'],
      rows: catalogRows,
      colWidths: [24, 12, 16, 18, 22, 18, 22, 34, 10],
    },
    {
      sheetName: '02_Drawings_26',
      title: isId ? 'Tab 2 — Daftar Gambar Teknik 2D (Sheet 01–26)' : 'Tab 2 — 2D Engineering Drawings Index (Sheets 01–26)',
      headers: ['Sheet', 'Drawing No', 'Code', 'Component Name', 'Material', 'Dims (mm)', 'Mass', 'Qty', 'Scale', 'GD&T', 'Standard'],
      rows: drawingRows,
      colWidths: [8, 20, 12, 30, 22, 18, 12, 6, 8, 24, 18],
    },
    {
      sheetName: '03_Thermo',
      title: isId ? 'Tab 3 — Analisis Termodinamika (Merkel), Integrasi & Bypass' : 'Tab 3 — Thermodynamics (Merkel), Integration & Bypass',
      headers: ['Parameter / T (°C)', 'Value / h_s', 'h_a', 'Δh', '1/Δh'],
      rows: thermoRows,
      colWidths: [28, 34, 16, 16, 14],
    },
    {
      sheetName: '04_FEA',
      title: isId ? 'Tab 4 — Analisis FEA Struktural & Matrix Tegangan' : 'Tab 4 — Structural FEA & Stress Matrix',
      headers: ['Parameter / Zone', 'Value / σ_VM', 'Allowable', 'Util (%)', 'FoS', 'Status'],
      rows: feaRows,
      colWidths: [32, 18, 18, 14, 12, 14],
    },
    {
      sheetName: '05_CFD',
      title: isId ? 'Tab 5 — Analisis CFD, Streamline & Kurva Fan P-Q' : 'Tab 5 — CFD Analysis, Streamlines & Fan P-Q Curve',
      headers: ['Zone / Flow', 'Value / Vel', 'Pressure / ΔP', 'Notes / Status'],
      rows: cfdRows,
      colWidths: [28, 22, 22, 24],
    },
    {
      sheetName: '06_Noise',
      title: isId ? 'Tab 6 — Analisis Kebisingan, Spektrum, Polar & Peluruhan' : 'Tab 6 — Acoustic Noise, Spectrum, Polar & Decay',
      headers: ['Metric / Band / Angle', 'Value / SPL (dBA)', 'Details / Limit'],
      rows: noiseRows,
      colWidths: [28, 22, 38],
    },
    {
      sheetName: '07_Curves',
      title: isId ? 'Tab 7 — Kurva Performa (KaV/L, Afinitas VFD, CoC, T_wb)' : 'Tab 7 — Performance Curves (KaV/L, VFD, CoC, T_wb)',
      headers: ['Series / X', 'Y1', 'Y2', 'Y3'],
      rows: curveRows,
      colWidths: [22, 18, 18, 18],
    },
    {
      sheetName: '08_Formulas',
      title: isId ? 'Tab 8 — Rumus & Formulasi Persamaan Teknik' : 'Tab 8 — Engineering Formulas & Equations',
      headers: ['Category', 'Title', 'Equation', 'Live Value', 'Symbols', 'Reference'],
      rows: formulaRows,
      colWidths: [14, 28, 42, 22, 42, 24],
    },
    {
      sheetName: '09_Water_LSI',
      title: isId ? 'Tab 9 — Kualitas Air, LSI, Tabel Referensi JEA 3 & 4' : 'Tab 9 — Water Quality, LSI & JEA Tables 3 & 4',
      headers: ['Parameter', 'Col 1', 'Col 2', 'Col 3', 'Col 4'],
      rows: waterRows,
      colWidths: [32, 20, 18, 18, 18],
    },
    {
      sheetName: '10_Bio_Scale_Chem',
      title: isId ? 'Tab 9B — Kalkulator Anti-Biofilm/Anti-Scale, Kimia & Jadwal Uji' : 'Tab 9B — Anti-Biofilm/Anti-Scale, Chemicals & Monitoring',
      headers: ['Item / Chemical / Freq', 'Details / Dose', 'Limit / Output', 'Status / Cost'],
      rows: bioScaleRows,
      colWidths: [30, 34, 28, 26],
    },
  ];
}

// =========================================================================
// 1. MICROSOFT WORD (.docx) — Full 9-Tab OOXML Report + MST Watermark
// =========================================================================
async function exportWordDocx(
  lang: Lang,
  params: SimParams,
  results: SimResults,
  snapshotUrl: string,
  tables: RichTable[],
) {
  const zip = new JSZip();
  const asset = await ensureWatermarkAsset();
  const wmSnap = snapshotUrl ? await applyWatermarkToDataUrl(snapshotUrl) : '';
  const snapBytes = dataUrlToPngBytes(wmSnap);
  const wmBytes = asset?.pngBytes ?? null;
  const modelId = params.seriesModelId ?? 'XF-250';
  const wmAspect = asset?.aspect ?? 1.9;
  const wmEmuW = 5400000;
  const wmEmuH = Math.round(wmEmuW / wmAspect);

  if (wmBytes) zip.file('word/media/watermark.png', wmBytes);
  if (snapBytes) zip.file('word/media/snapshot.png', snapBytes);

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`,
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  );

  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rIdHdr1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
  <Relationship Id="rIdFtr1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
  ${snapBytes ? '<Relationship Id="rIdSnap" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/snapshot.png"/>' : ''}
  ${wmBytes ? '<Relationship Id="rIdWm" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/watermark.png"/>' : ''}
</Relationships>`,
  );

  zip.file(
    'word/_rels/header1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${wmBytes ? '<Relationship Id="rIdHdrWm" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/watermark.png"/>' : ''}
</Relationships>`,
  );

  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="18"/></w:rPr></w:rPrDefault></w:docDefaults>
</w:styles>`,
  );

  zip.file(
    'word/header1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
       xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
       xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
       xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
       xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:p>
    <w:r><w:rPr><w:sz w:val="14"/><w:color w:val="64748B"/></w:rPr><w:t xml:space="preserve">CoolWorks Series XF (${xmlEsc(modelId)})  |  ${xmlEsc(MST_WATERMARK_TEXT)}</w:t></w:r>
    ${
      wmBytes
        ? `<w:r><w:drawing>
      <wp:anchor behindDoc="1" relativeHeight="0" locked="0" layoutInCell="1" allowOverlap="1" distT="0" distB="0" distL="0" distR="0" simplePos="0">
        <wp:simplePos x="0" y="0"/>
        <wp:positionH relativeFrom="page"><wp:align>center</wp:align></wp:positionH>
        <wp:positionV relativeFrom="page"><wp:align>center</wp:align></wp:positionV>
        <wp:extent cx="${wmEmuW}" cy="${wmEmuH}"/>
        <wp:wrapNone/>
        <wp:docPr id="101" name="MST Watermark"/>
        <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
          <pic:pic>
            <pic:nvPicPr><pic:cNvPr id="101" name="watermark.png"/><pic:cNvPicPr/></pic:nvPicPr>
            <pic:blipFill><a:blip r:embed="rIdHdrWm"><a:alphaModFix amt="12000"/></a:blip><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
            <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${wmEmuW}" cy="${wmEmuH}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
          </pic:pic>
        </a:graphicData></a:graphic>
      </wp:anchor>
    </w:drawing></w:r>`
        : ''
    }
  </w:p>
</w:hdr>`,
  );

  zip.file(
    'word/footer1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:color w:val="64748B"/><w:sz w:val="14"/></w:rPr><w:t>${xmlEsc(MST_WATERMARK_TEXT)}  ·  CoolWorks Series XF (Full 9-Tab Report)</w:t></w:r></w:p>
</w:ftr>`,
  );

  const inlineImageBlock = (relId: string, idNum: number, emuW: number, emuH: number, name: string) =>
    `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing>
      <wp:inline distT="0" distB="0" distL="0" distR="0">
        <wp:extent cx="${emuW}" cy="${emuH}"/>
        <wp:docPr id="${idNum}" name="${name}"/>
        <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
          <pic:pic>
            <pic:nvPicPr><pic:cNvPr id="${idNum}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr>
            <pic:blipFill><a:blip r:embed="${relId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
            <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emuW}" cy="${emuH}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
          </pic:pic>
        </a:graphicData></a:graphic>
      </wp:inline>
    </w:drawing></w:r></w:p>`;

  const renderWordTable = (tbl: RichTable, idx: number) => {
    const colCount = Math.max(tbl.headers.length, ...tbl.rows.map((r) => r.cells.length));
    const totalTwip = 10000;
    const cellW = Math.floor(totalTwip / Math.max(1, colCount));
    const fontSz = colCount >= 9 ? '11' : colCount >= 6 ? '13' : '15';
    const makeRow = (cells: string[], kind: RowKind, rowIdx: number) => {
      const fill =
        kind === 'header'
          ? '0F172A'
          : kind === 'selected'
            ? 'FEF3C7'
            : kind === 'danger'
              ? 'FEE2E2'
              : kind === 'sub'
                ? 'E0F2FE'
                : rowIdx % 2 === 0
                  ? 'F8FAFC'
                  : 'FFFFFF';
      const txtColor =
        kind === 'header' ? 'FFFFFF' : kind === 'danger' ? '991B1B' : kind === 'selected' ? '78350F' : '0F172A';
      const isBold = kind === 'header' || kind === 'selected' || kind === 'danger' || kind === 'sub';
      const padded = [...cells];
      while (padded.length < colCount) padded.push('');
      return `<w:tr>${padded
        .map(
          (val) => `<w:tc>
        <w:tcPr><w:tcW w:w="${cellW}" w:type="dxa"/><w:shd w:val="clear" w:fill="${fill}"/></w:tcPr>
        <w:p><w:pPr><w:spacing w:before="20" w:after="20"/></w:pPr><w:r><w:rPr>${isBold ? '<w:b/>' : ''}<w:sz w:val="${fontSz}"/><w:color w:val="${txtColor}"/></w:rPr><w:t xml:space="preserve">${xmlEsc(val)}</w:t></w:r></w:p>
      </w:tc>`,
        )
        .join('')}</w:tr>`;
    };

    return `
    ${idx > 0 ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : ''}
    <w:p><w:pPr><w:spacing w:before="140" w:after="80"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="0369A1"/><w:sz w:val="22"/></w:rPr><w:t>${xmlEsc(tbl.title)}</w:t></w:r></w:p>
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="${totalTwip}" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="4" w:color="CBD5E1"/>
          <w:left w:val="single" w:sz="4" w:color="CBD5E1"/>
          <w:bottom w:val="single" w:sz="4" w:color="CBD5E1"/>
          <w:right w:val="single" w:sz="4" w:color="CBD5E1"/>
          <w:insideH w:val="single" w:sz="4" w:color="E2E8F0"/>
          <w:insideV w:val="single" w:sz="4" w:color="E2E8F0"/>
        </w:tblBorders>
      </w:tblPr>
      ${makeRow(tbl.headers, 'header', 0)}
      ${tbl.rows.map((r, rIdx) => makeRow(r.cells, r.kind ?? 'normal', rIdx + 1)).join('')}
    </w:tbl>`;
  };

  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
            xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
            xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
            xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:body>
    <w:p><w:pPr><w:spacing w:after="60"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="36"/><w:color w:val="0F172A"/></w:rPr><w:t>CoolWorks Series XF · ${xmlEsc(modelId)}</w:t></w:r></w:p>
    <w:p><w:pPr><w:spacing w:after="100"/></w:pPr><w:r><w:rPr><w:sz w:val="20"/><w:color w:val="475569"/></w:rPr><w:t>${xmlEsc(lang === 'id' ? 'Laporan Rekayasa Lengkap 9 Tab — Katalog, 26 Gambar 2D, Termodinamika, FEA, CFD, Akustik, Kurva, Rumus, Kualitas Air & Anti-Biofilm/Anti-Scale' : 'Complete 9-Tab Engineering Report — Catalog, 26 2D Drawings, Thermo, FEA, CFD, Noise, Curves, Formulas, Water & Anti-Biofilm/Anti-Scale')}</w:t></w:r></w:p>
    <w:p><w:pPr><w:spacing w:after="100"/></w:pPr><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="64748B"/></w:rPr><w:t>${xmlEsc(`Date: ${new Date().toISOString().slice(0, 10)}  |  Heat Duty: ${(results.heatDutyKw / 1000).toFixed(2)} MW (${results.heatDutyRt.toFixed(0)} RT)  |  T_hot→T_cold: ${params.tHot.toFixed(1)}→${results.tColdPredicted.toFixed(2)} °C  |  FoS: ${results.minFos.toFixed(2)}×`)}</w:t></w:r></w:p>
    ${wmBytes ? inlineImageBlock('rIdWm', 1, 2000000, Math.round(2000000 / wmAspect), 'MST Logo') : ''}
    ${snapBytes ? inlineImageBlock('rIdSnap', 2, 5600000, 3200000, '3D Simulation Snapshot') : ''}
    <w:p><w:r><w:br w:type="page"/></w:r></w:p>
    ${tables.map(renderWordTable).join('')}
    <w:sectPr>
      <w:headerReference w:type="default" r:id="rIdHdr1"/>
      <w:footerReference w:type="default" r:id="rIdFtr1"/>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900" w:header="400" w:footer="400"/>
    </w:sectPr>
  </w:body>
</w:document>`,
  );

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  downloadBlob(blob, `CoolWorks_${modelId}_Full9Tab_Report_MST.docx`);
}

// =========================================================================
// 2. MICROSOFT EXCEL (.xlsx) — 10 Styled Worksheets (Amber Active Unit / Rose Prohibited)
// =========================================================================
async function exportExcelXlsx(
  params: SimParams,
  snapshotUrl: string,
  tables: RichTable[],
) {
  const zip = new JSZip();
  const asset = await ensureWatermarkAsset();
  const wmSnap = snapshotUrl ? await applyWatermarkToDataUrl(snapshotUrl) : '';
  const snapBytes = dataUrlToPngBytes(wmSnap);
  const wmBytes = asset?.pngBytes ?? null;
  const modelId = params.seriesModelId ?? 'XF-250';

  if (wmBytes) zip.file('xl/media/watermark.png', wmBytes);
  if (snapBytes) zip.file('xl/media/snapshot.png', snapBytes);

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${tables.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}
  ${wmBytes ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ''}
</Types>`,
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
  );

  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${tables.map((t, i) => `<sheet name="${xmlEsc(t.sheetName)}" sheetId="${i + 1}" r:id="rIdS${i + 1}"/>`).join('')}
  </sheets>
</workbook>`,
  );

  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdSty" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  ${tables.map((_, i) => `<Relationship Id="rIdS${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}
</Relationships>`,
  );

  // cellXfs: 0=normal, 1=dark header white bold, 2=amber bold (selected unit), 3=rose bold red (prohibited), 4=light blue bold subheader
  zip.file(
    'xl/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="5">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF78350F"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF991B1B"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF0369A1"/><name val="Calibri"/></font>
  </fonts>
  <fills count="6">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE0F2FE"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="5">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="0" fontId="4" fillId="5" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`,
  );

  const kindToStyle = (k?: RowKind) =>
    k === 'header' ? 1 : k === 'selected' ? 2 : k === 'danger' ? 3 : k === 'sub' ? 4 : 0;

  tables.forEach((tbl, idx) => {
    const isFirst = idx === 0;
    const colCount = Math.max(tbl.headers.length, ...tbl.rows.map((r) => r.cells.length));
    const colsXml = Array.from({ length: colCount }, (_, ci) => {
      const w = tbl.colWidths?.[ci] ?? 20;
      return `<col min="${ci + 1}" max="${ci + 1}" width="${w}" customWidth="1"/>`;
    }).join('');

    const titleRow = `<row r="1"><c r="A1" t="inlineStr" s="1"><is><t>${xmlEsc(tbl.title)}</t></is></c><c r="B1" t="inlineStr" s="1"><is><t>${xmlEsc(MST_WATERMARK_TEXT)}</t></is></c></row>`;
    const hdrRow = `<row r="2">${tbl.headers
      .map((h, ci) => `<c r="${colLetter(ci)}2" t="inlineStr" s="1"><is><t>${xmlEsc(h)}</t></is></c>`)
      .join('')}</row>`;
    const bodyRows = tbl.rows
      .map((r, rIdx) => {
        const s = kindToStyle(r.kind);
        const sAttr = s > 0 ? ` s="${s}"` : '';
        return `<row r="${rIdx + 3}">${r.cells
          .map((val, ci) => `<c r="${colLetter(ci)}${rIdx + 3}" t="inlineStr"${sAttr}><is><t>${xmlEsc(val)}</t></is></c>`)
          .join('')}</row>`;
      })
      .join('');

    zip.file(
      `xl/worksheets/sheet${idx + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <cols>${colsXml}</cols>
  <sheetData>${titleRow}${hdrRow}${bodyRows}</sheetData>
  <headerFooter><oddFooter>&amp;C${xmlEsc(MST_WATERMARK_TEXT)}</oddFooter></headerFooter>
  ${isFirst && wmBytes ? '<drawing r:id="rIdDrw1"/>' : ''}
</worksheet>`,
    );

    if (isFirst && wmBytes) {
      zip.file(
        `xl/worksheets/_rels/sheet${idx + 1}.xml.rels`,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdDrw1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`,
      );
    }
  });

  if (wmBytes) {
    zip.file(
      'xl/drawings/_rels/drawing1.xml.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdWmImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/watermark.png"/>
  ${snapBytes ? '<Relationship Id="rIdSnapImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/snapshot.png"/>' : ''}
</Relationships>`,
    );

    zip.file(
      'xl/drawings/drawing1.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"
          xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <xdr:twoCellAnchor editAs="oneCell">
    <xdr:from><xdr:col>10</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>
    <xdr:to><xdr:col>13</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>6</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
    <xdr:pic>
      <xdr:nvPicPr><xdr:cNvPr id="1" name="MST Watermark"/><xdr:cNvPicPr/></xdr:nvPicPr>
      <xdr:blipFill><a:blip r:embed="rIdWmImg"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
      <xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>
    </xdr:pic>
    <xdr:clientData/>
  </xdr:twoCellAnchor>
  ${
    snapBytes
      ? `<xdr:twoCellAnchor editAs="oneCell">
    <xdr:from><xdr:col>10</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>7</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>
    <xdr:to><xdr:col>16</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>22</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
    <xdr:pic>
      <xdr:nvPicPr><xdr:cNvPr id="2" name="3D Snapshot"/><xdr:cNvPicPr/></xdr:nvPicPr>
      <xdr:blipFill><a:blip r:embed="rIdSnapImg"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
      <xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>
    </xdr:pic>
    <xdr:clientData/>
  </xdr:twoCellAnchor>`
      : ''
  }
</xdr:wsDr>`,
    );
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  downloadBlob(blob, `CoolWorks_${modelId}_Full9Tab_Data_MST.xlsx`);
}

// =========================================================================
// 3. MICROSOFT POWERPOINT (.pptx) — 12 Widescreen Slides (Tabs 1–9) + Transparent Corner Logo
// =========================================================================
function buildSlideDeck(lang: Lang, params: SimParams, results: SimResults, data: FullReportBundle, hasSnap: boolean) {
  const isId = lang === 'id';
  const am = data.activeModel;
  const wq = results.waterQuality;
  const bs = data.bioScale;
  const cm = data.catalogMakeup;
  return [
    {
      title: `CoolWorks ${am.id} — Series XF (Full 9-Tab Engineering Deck)`,
      lines: [
        MST_WATERMARK_TEXT,
        `${isId ? 'Dimensi' : 'Dimensions'}: ${am.widthMm}×${am.lengthMm}×${am.totalHMm} mm  |  Ø${am.fanDiameterMm} mm  |  ${am.cells} ${isId ? 'sel' : 'cells'}`,
        `Heat Duty: ${(results.heatDutyKw / 1000).toFixed(2)} MW (${results.heatDutyRt.toFixed(0)} RT)`,
        `T_hot → T_cold: ${params.tHot.toFixed(1)} °C → ${results.tColdPredicted.toFixed(2)} °C (App ${results.approachC.toFixed(2)} °C)`,
        `Airflow: ${results.airflowM3s.toFixed(1)} m³/s  |  ΔP: ${results.totalStaticPressurePa.toFixed(1)} Pa  |  ${results.motorPowerKw.toFixed(1)} kW`,
        `FEA Min FoS: ${results.minFos.toFixed(2)}×  |  SPL @ ${params.observerDistM}m: ${results.splAtObserverDba.toFixed(1)} dBA`,
        `Water LSI: ${wq.lsi.toFixed(2)} (${wq.lsiStatus.toUpperCase()})  |  CoC: ${params.cyclesOfConc.toFixed(1)}×`,
      ],
      withSnap: hasSnap,
    },
    {
      title: isId ? 'Tab 1 — Katalog Series XF (Unit Terpilih Ditandai)' : 'Tab 1 — Series XF Catalog (Active Unit Highlighted)',
      lines: data.catalogRows.slice(0, 12).map((m) =>
        `${m.isSelected ? '★ [TERPILIH] ' : ''}${m.id}: ${m.nominalTons} RT | ${m.nominalFlowLpm} L/min | ${m.widthMm}×${m.lengthMm}×${m.totalHMm} mm | ${m.motorHp}HP×${m.cells} | L≥${m.minClearanceM}m`,
      ),
      withSnap: false,
    },
    {
      title: isId ? 'Tab 1 — Pondasi, Makeup Water & 9 Fitur Unggulan' : 'Tab 1 — Foundation, Makeup Water & 9 Key Features',
      lines: [
        `Active Foundation (${am.id}): A=${am.foundation.aMm}, B=${am.foundation.bMm}, C=${am.foundation.cMm}, D=${am.foundation.dMm} mm | E=${am.foundation.anchorQtyE}×W5/8"`,
        `Makeup Calc: E=${cm.evapLpm.toFixed(1)} + C=${cm.carryOverLpm.toFixed(1)} + D=${cm.blowdownLpm.toFixed(1)} = ${cm.makeupLpm.toFixed(1)} L/min (${cm.makeupPct.toFixed(2)}%)`,
        ...data.features9.slice(0, 9).map((f) => `#${f.num} ${isId ? f.titleId : f.titleEn} — ${f.material}`),
      ],
      withSnap: false,
    },
    {
      title: isId ? 'Tab 2 — Gambar Teknik 2D (Sheet 01–26 Ringkasan)' : 'Tab 2 — 2D Engineering Drawings (Sheets 01–26)',
      lines: data.drawingSheets.slice(0, 13).map((s) => `${s.sheetNo} [${s.code}] ${s.name} — ${s.dimsMm} mm (${s.material}, ${s.scale})`),
      withSnap: false,
    },
    {
      title: isId ? 'Tab 2 — Gambar Teknik 2D (Lanjutan Sheet 14–26)' : 'Tab 2 — 2D Engineering Drawings (Sheets 14–26)',
      lines: data.drawingSheets.slice(13, 26).map((s) => `${s.sheetNo} [${s.code}] ${s.name} — ${s.dimsMm} mm (${s.material}, ${s.scale})`),
      withSnap: false,
    },
    {
      title: isId ? 'Tab 3 — Analisis Termodinamika (Merkel), Psikrometrik & Bypass' : 'Tab 3 — Thermodynamics (Merkel), Psychrometrics & Bypass',
      lines: [
        `Heat Duty Q: ${(results.heatDutyKw / 1000).toFixed(2)} MW (${results.heatDutyRt.toFixed(0)} RT)  |  L/G: ${results.lgRatio.toFixed(3)}`,
        `Ambient T_db / T_wb / RH: ${params.tDryBulb.toFixed(1)} / ${results.tWetBulbActual.toFixed(1)} °C / ${results.relHumidityPct.toFixed(1)}%`,
        `Air Enthalpy h_in → h_out: ${results.hInletAir.toFixed(1)} → ${results.hOutletAir.toFixed(1)} kJ/kg`,
        `KaV/L Available / Req.: ${results.kaVLAvailable.toFixed(2)} / ${results.kaVLRequired.toFixed(2)} (${results.capabilityPct.toFixed(1)}%)`,
        `Water Balance: E=${results.evaporationM3h.toFixed(2)}, D=${results.driftM3h.toFixed(3)}, B=${results.blowdownM3h.toFixed(2)}, M=${results.makeupM3h.toFixed(2)} m³/h`,
        `Bypass Mixing: Q_tower=${data.bypass.totalTowerFlow.toFixed(1)}, Q_bypass=${data.bypass.bypassFlow.toFixed(1)} m³/h (${((data.bypass.bypassFlow / Math.max(0.1, data.bypass.totalTowerFlow)) * 100).toFixed(1)}%) — ${data.bypass.needed ? 'ACTIVE' : 'OFF'}`,
        ...data.integrationRows.slice(0, 4).map((r) => `T=${r.temp.toFixed(1)}°C: h_s=${r.hSat.toFixed(1)}, h_a=${r.hAir.toFixed(1)}, 1/Δh=${r.invDh.toFixed(4)}`),
      ],
      withSnap: false,
    },
    {
      title: isId ? 'Tab 4 — Analisis FEA Struktural & Matrix Tegangan' : 'Tab 4 — Structural FEA & Stress Matrix',
      lines: [
        `Min Safety Factor: ${results.minFos.toFixed(2)}×  |  Max σ_VM: ${results.maxVonMisesMpa.toFixed(1)} MPa`,
        `Wind: ${results.windPressurePa.toFixed(0)} Pa | ${results.windForceKn.toFixed(1)} kN | Moment ${results.overturningMomentKnm.toFixed(0)} kN·m`,
        `Seismic Base Shear: ${results.seismicBaseShearKn.toFixed(1)} kN  |  P_cr: ${results.columnBucklingCriticalKn.toFixed(0)} kN`,
        ...data.feaZones.slice(0, 8).map((z) => `${z.zone}: ${z.stressMpa.toFixed(1)} / ${z.allowableMpa.toFixed(0)} MPa (${z.utilPct.toFixed(0)}%) | FoS ${z.fos.toFixed(2)}× [${z.status}]`),
      ],
      withSnap: false,
    },
    {
      title: isId ? 'Tab 5 — Analisis CFD, Streamline & Karakteristik Fan' : 'Tab 5 — CFD Analysis, Streamlines & Fan Curve',
      lines: [
        `Airflow: ${results.airflowM3s.toFixed(1)} m³/s  |  Static ΔP: ${results.totalStaticPressurePa.toFixed(1)} Pa  |  Regain: +${results.velocityRegainPa.toFixed(1)} Pa`,
        `Fan Motor: ${results.motorPowerKw.toFixed(2)} kW @ ${results.fanRpm.toFixed(0)} RPM (${params.vfdPercent}% VFD)  |  Tip: ${results.tipSpeedMs.toFixed(1)} m/s`,
        `Annual Energy: ${(results.annualEnergyKwh / 1000).toFixed(1)} MWh ($${results.annualEnergyCostUsd.toFixed(0)}/yr, ${results.annualCo2Tons.toFixed(1)} t CO₂)`,
        ...data.streamlineProfile.map((s) => `${s.zone}: v = ${s.velMs.toFixed(2)} m/s  |  ΔP = ${s.dpPa.toFixed(1)} Pa`),
      ],
      withSnap: false,
    },
    {
      title: isId ? 'Tab 6 — Analisis Kebisingan, Spektrum, Polar & Peluruhan' : 'Tab 6 — Acoustic Noise, Spectrum, Polar & Decay',
      lines: [
        `Sound Power LwA: ${results.totalSoundPowerDba.toFixed(1)} dBA (Fan ${results.soundPowerFanDba.toFixed(1)} / Water ${results.soundPowerWaterDba.toFixed(1)} / Mech ${results.soundPowerMechDba.toFixed(1)})`,
        `SPL @ ${params.observerDistM}m: ${results.splAtObserverDba.toFixed(1)} dBA [${results.noiseStatus.toUpperCase()}] | NC: ${results.fundamentals.recommendedNcBand} | BPF: ${results.bpfHz.toFixed(1)} Hz`,
        `Octave Bands: ${results.octaveBands.map((b) => `${b.label}=${b.splAtDistA.toFixed(0)}`).join(', ')} dBA`,
        `Polar 0°/90°/180°/270°: ${data.polarDirectivity[0].splDba}/${data.polarDirectivity[3].splDba}/${data.polarDirectivity[6].splDba}/${data.polarDirectivity[9].splDba} dBA`,
        `Decay: ${data.noiseDistance.slice(0, 6).map((d) => `${d.distance}m:${d.spl.toFixed(1)}`).join(' | ')} dBA`,
      ],
      withSnap: false,
    },
    {
      title: isId ? 'Tab 7 — Kurva Performa (KaV/L, VFD, CoC, T_wb)' : 'Tab 7 — Performance Curves (KaV/L, VFD, CoC, T_wb)',
      lines: [
        `Characteristic KaV/L: ${data.characteristicCurve.slice(0, 4).map((c) => `L/G ${c.lg.toFixed(2)}→${c.available.toFixed(2)}`).join(' | ')}`,
        `VFD Affinity: ${data.vfdCurve.slice(0, 5).map((v) => `${v.vfd}%:${v.powerKw.toFixed(1)}kW`).join(' | ')}`,
        `CoC Makeup: ${data.cocCurve.slice(0, 5).map((c) => `${c.coc.toFixed(0)}×:${c.makeup.toFixed(1)}m³/h`).join(' | ')}`,
        `Wet-Bulb Sensitivity: ${data.wetBulbCurve.slice(0, 5).map((w) => `${w.twb.toFixed(0)}°C→Tc ${w.tCold.toFixed(1)}°C`).join(' | ')}`,
      ],
      withSnap: false,
    },
    {
      title: isId ? 'Tab 8 — Rumus & Formulasi Persamaan Teknik' : 'Tab 8 — Engineering Formulas & Equations',
      lines: data.formulas.slice(0, 10).map((f) => `[${f.category}] ${f.title}: ${f.plainEq}  →  ${f.liveValue}`),
      withSnap: false,
    },
    {
      title: isId ? 'Tab 9 — Kualitas Air, LSI, Anti-Biofilm/Anti-Scale & Kimia' : 'Tab 9 — Water Quality, LSI, Anti-Biofilm/Scale & Chemicals',
      lines: [
        `pH ${wq.effectivePh.toFixed(2)} | pHs ${wq.pHs.toFixed(2)} | LSI ${wq.lsi.toFixed(2)} (${wq.lsiStatus.toUpperCase()}) | RSI ${wq.rsi.toFixed(2)} | CR ${wq.concentrationRatioCr.toFixed(3)}`,
        `Biocide (${bs.biocideName}): ${bs.bioDosePpm.toFixed(1)} ppm | Slug ${bs.bioSlugKg.toFixed(2)} kg | HTI ${bs.htiHours.toFixed(1)} h`,
        `Anti-Scale (${bs.scaleAgentName}): ${bs.recScaleDosePpm} ppm | ${bs.scaleFeedLPerHr.toFixed(3)} L/h | Safe CoC ${bs.maxSafeCoc.toFixed(1)}×`,
        `PO₄ Equiv: ${bs.equivPo4Ppm.toFixed(2)} ppm (${bs.po4Compliant ? 'OK ≤20' : 'EXCEED'}) | Acid H₂SO₄: ${bs.acidLPerHr.toFixed(3)} L/h`,
        `Molybdate: ${params.useMolybdate ? 'PROHIBITED ACTIVE (40 CFR 503.13)' : 'MO-FREE (Compliant)'}`,
        `Monitoring: ${data.monitoring.map((m) => isId ? m.freqId : m.freqEn).join(' • ')}`,
      ],
      withSnap: false,
    },
  ];
}

async function exportPowerPointPptx(
  lang: Lang,
  params: SimParams,
  results: SimResults,
  snapshotUrl: string,
  data: FullReportBundle,
) {
  const zip = new JSZip();
  const asset = await ensureWatermarkAsset();
  const wmSnap = snapshotUrl ? await applyWatermarkToDataUrl(snapshotUrl) : '';
  const snapBytes = dataUrlToPngBytes(wmSnap);
  const wmBytes = asset?.pngBytes ?? null;
  const modelId = params.seriesModelId ?? 'XF-250';
  const wmAspect = asset?.aspect ?? 1.9;
  const slideW = 12192000;
  const slideH = 6858000;

  if (wmBytes) zip.file('ppt/media/watermark.png', wmBytes);
  if (snapBytes) zip.file('ppt/media/snapshot.png', snapBytes);

  const slideDefs = buildSlideDeck(lang, params, results, data, Boolean(snapBytes));

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  ${slideDefs.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('')}
</Types>`,
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`,
  );

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rIdMaster"/></p:sldMasterIdLst>
  <p:sldIdLst>${slideDefs.map((_, i) => `<p:sldId id="${256 + i}" r:id="rIdS${i + 1}"/>`).join('')}</p:sldIdLst>
  <p:sldSz cx="${slideW}" cy="${slideH}" type="screen16x9"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`,
  );

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdMaster" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  <Relationship Id="rIdTheme" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
  ${slideDefs.map((_, i) => `<Relationship Id="rIdS${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`).join('')}
</Relationships>`,
  );

  zip.file(
    'ppt/theme/theme1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="CoolWorks">
  <a:themeElements>
    <a:clrScheme name="CoolWorks">
      <a:dk1><a:srgbClr val="0F172A"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="1E293B"/></a:dk2><a:lt2><a:srgbClr val="F1F5F9"/></a:lt2>
      <a:accent1><a:srgbClr val="0369A1"/></a:accent1><a:accent2><a:srgbClr val="DC2626"/></a:accent2>
      <a:accent3><a:srgbClr val="0F766E"/></a:accent3><a:accent4><a:srgbClr val="F59E0B"/></a:accent4>
      <a:accent5><a:srgbClr val="334155"/></a:accent5><a:accent6><a:srgbClr val="64748B"/></a:accent6>
      <a:hlink><a:srgbClr val="0284C7"/></a:hlink><a:folHlink><a:srgbClr val="0369A1"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="CoolWorks"><a:majorFont><a:latin typeface="Calibri"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/></a:minorFont></a:fontScheme>
    <a:fmtScheme name="CoolWorks"><a:fillStyleLst><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln><a:noFill/></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
  </a:themeElements>
</a:theme>`,
  );

  zip.file(
    'ppt/slideMasters/slideMaster1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm/></p:grpSpPr></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rIdL1"/></p:sldLayoutIdLst>
</p:sldMaster>`,
  );
  zip.file(
    'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdL1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rIdTheme1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`,
  );
  zip.file(
    'ppt/slideLayouts/slideLayout1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" type="blank">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm/></p:grpSpPr></p:spTree></p:cSld>
</p:sldLayout>`,
  );
  zip.file(
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdM1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`,
  );

  const picXml = (id: number, relId: string, x: number, y: number, cx: number, cy: number, alphaPct?: number) =>
    `<p:pic>
      <p:nvPicPr><p:cNvPr id="${id}" name="img_${id}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
      <p:blipFill><a:blip r:embed="${relId}">${alphaPct !== undefined ? `<a:alphaModFix amt="${alphaPct * 1000}"/>` : ''}</a:blip><a:stretch><a:fillRect/></a:stretch></p:blipFill>
      <p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
    </p:pic>`;

  slideDefs.forEach((s, i) => {
    const badgeW = 1650000;
    const badgeH = Math.round(badgeW / wmAspect);
    const wmCenterW = 5400000;
    const wmCenterH = Math.round(wmCenterW / wmAspect);

    zip.file(
      `ppt/slides/_rels/slide${i + 1}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdLayout" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  ${wmBytes ? '<Relationship Id="rIdWm" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/watermark.png"/>' : ''}
  ${s.withSnap && snapBytes ? '<Relationship Id="rIdSnap" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/snapshot.png"/>' : ''}
</Relationships>`,
    );

    const fontSz = s.lines.length > 10 ? 1200 : 1400;
    const bodyParas = s.lines
      .map((ln) => {
        const isSel = ln.includes('[TERPILIH]') || ln.includes('★');
        const isBad = ln.includes('PROHIBITED');
        const color = isBad ? '991B1B' : isSel ? '92400E' : '1E293B';
        return `<a:p><a:pPr spaceAfter="60"/><a:r><a:rPr lang="en-US" sz="${fontSz}"${isSel || isBad ? ' b="1"' : ''} dirty="0"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:rPr><a:t>• ${xmlEsc(ln)}</a:t></a:r></a:p>`;
      })
      .join('');

    zip.file(
      `ppt/slides/slide${i + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm/></p:grpSpPr>
      ${wmBytes ? picXml(90, 'rIdWm', Math.round((slideW - wmCenterW) / 2), Math.round((slideH - wmCenterH) / 2), wmCenterW, wmCenterH, 10) : ''}
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="HeaderBar"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${slideW}" cy="860000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></p:spPr>
        <p:txBody><a:bodyPr anchor="ctr" lIns="457200"/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="2100" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>${xmlEsc(s.title)}</a:t></a:r></a:p></p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Body"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="457200" y="1080000"/><a:ext cx="${s.withSnap ? 5200000 : 11200000}" cy="4900000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>${bodyParas}</p:txBody>
      </p:sp>
      ${s.withSnap && snapBytes ? picXml(4, 'rIdSnap', 5900000, 1180000, 5800000, 3900000) : ''}
      ${wmBytes ? picXml(91, 'rIdWm', slideW - badgeW - 360000, slideH - badgeH - 180000, badgeW, badgeH, 62) : ''}
      <p:sp>
        <p:nvSpPr><p:cNvPr id="5" name="Footer"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="457200" y="${slideH - 400000}"/><a:ext cx="7600000" cy="280000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="1000"><a:solidFill><a:srgbClr val="64748B"/></a:solidFill></a:rPr><a:t>${xmlEsc(MST_WATERMARK_TEXT)}  ·  Slide ${i + 1}/${slideDefs.length}</a:t></a:r></a:p></p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>`,
    );
  });

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
  downloadBlob(blob, `CoolWorks_${modelId}_Full9Tab_Deck_MST.pptx`);
}

// =========================================================================
// 4–6. OPENDOCUMENT SUITE (.odt, .ods, .odp) — Full 9-Tab ODF 1.2 + Watermark
// =========================================================================
function addOdfManifest(zip: JSZip, mime: string, extras: string[]) {
  zip.file('mimetype', mime, { compression: 'STORE' });
  zip.file(
    'META-INF/manifest.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="${mime}"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
  <manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>
  ${extras.map((p) => `<manifest:file-entry manifest:full-path="${p}" manifest:media-type="image/png"/>`).join('')}
</manifest:manifest>`,
  );
}

async function exportOpenDocOdt(
  params: SimParams,
  snapshotUrl: string,
  tables: RichTable[],
) {
  const zip = new JSZip();
  const asset = await ensureWatermarkAsset();
  const wmSnap = snapshotUrl ? await applyWatermarkToDataUrl(snapshotUrl) : '';
  const snapBytes = dataUrlToPngBytes(wmSnap);
  const wmBytes = asset?.pngBytes ?? null;
  const modelId = params.seriesModelId ?? 'XF-250';
  const extras: string[] = [];
  if (wmBytes) { zip.file('Pictures/watermark.png', wmBytes); extras.push('Pictures/watermark.png'); }
  if (snapBytes) { zip.file('Pictures/snapshot.png', snapBytes); extras.push('Pictures/snapshot.png'); }
  addOdfManifest(zip, 'application/vnd.oasis.opendocument.text', extras);

  zip.file(
    'styles.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
  xmlns:xlink="http://www.w3.org/1999/xlink" office:version="1.2">
  <office:automatic-styles>
    <style:page-layout style:name="pm1">
      <style:page-layout-properties fo:page-width="21cm" fo:page-height="29.7cm" fo:margin-top="1.5cm" fo:margin-bottom="1.5cm" fo:margin-left="1.2cm" fo:margin-right="1.2cm">
        ${wmBytes ? '<style:background-image xlink:href="Pictures/watermark.png" xlink:type="simple" style:repeat="no-repeat" style:position="center center" style:filter-name="PNG"/>' : ''}
      </style:page-layout-properties>
    </style:page-layout>
  </office:automatic-styles>
  <office:master-styles>
    <style:master-page style:name="Standard" style:page-layout-name="pm1">
      <style:header><text:p xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0">CoolWorks ${xmlEsc(modelId)} | ${xmlEsc(MST_WATERMARK_TEXT)}</text:p></style:header>
      <style:footer><text:p xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0">${xmlEsc(MST_WATERMARK_TEXT)}</text:p></style:footer>
    </style:master-page>
  </office:master-styles>
</office:document-styles>`,
  );

  zip.file(
    'content.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"
  xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0"
  xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"
  xmlns:xlink="http://www.w3.org/1999/xlink" office:version="1.2">
  <office:body><office:text>
    <text:h text:outline-level="1">CoolWorks Series XF (${xmlEsc(modelId)}) — Full 9-Tab Report</text:h>
    <text:p>${xmlEsc(MST_WATERMARK_TEXT)}</text:p>
    ${wmBytes ? `<text:p><draw:frame draw:name="MSTLogo" svg:width="5.5cm" svg:height="${(5.5 / (asset?.aspect ?? 1.9)).toFixed(2)}cm" text:anchor-type="as-char"><draw:image xlink:href="Pictures/watermark.png" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame></text:p>` : ''}
    ${snapBytes ? `<text:p><draw:frame draw:name="CadSnapshot" svg:width="17.8cm" svg:height="10.2cm" text:anchor-type="as-char"><draw:image xlink:href="Pictures/snapshot.png" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame></text:p>` : ''}
    ${tables
      .map((tbl) => {
        const colCount = Math.max(tbl.headers.length, ...tbl.rows.map((r) => r.cells.length));
        return `<text:h text:outline-level="2">${xmlEsc(tbl.title)}</text:h>
    <table:table table:name="${xmlEsc(tbl.sheetName)}">
      <table:table-column table:number-columns-repeated="${colCount}"/>
      <table:table-row>${tbl.headers.map((h) => `<table:table-cell office:value-type="string"><text:p>${xmlEsc(h)}</text:p></table:table-cell>`).join('')}</table:table-row>
      ${tbl.rows
        .map(
          (r) => `<table:table-row>${r.cells
            .map((v) => `<table:table-cell office:value-type="string"><text:p>${xmlEsc(v)}</text:p></table:table-cell>`)
            .join('')}</table:table-row>`,
        )
        .join('')}
    </table:table>`;
      })
      .join('')}
  </office:text></office:body>
</office:document-content>`,
  );

  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.oasis.opendocument.text' });
  downloadBlob(blob, `CoolWorks_${modelId}_Full9Tab_Report_MST.odt`);
}

async function exportOpenDocOds(params: SimParams, tables: RichTable[]) {
  const zip = new JSZip();
  const asset = await ensureWatermarkAsset();
  const wmBytes = asset?.pngBytes ?? null;
  const modelId = params.seriesModelId ?? 'XF-250';
  const extras: string[] = [];
  if (wmBytes) { zip.file('Pictures/watermark.png', wmBytes); extras.push('Pictures/watermark.png'); }
  addOdfManifest(zip, 'application/vnd.oasis.opendocument.spreadsheet', extras);

  zip.file(
    'styles.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:xlink="http://www.w3.org/1999/xlink" office:version="1.2">
  <office:automatic-styles><style:page-layout style:name="pm1"><style:page-layout-properties>${
    wmBytes ? '<style:background-image xlink:href="Pictures/watermark.png" xlink:type="simple" style:repeat="no-repeat" style:position="center center"/>' : ''
  }</style:page-layout-properties></style:page-layout></office:automatic-styles>
  <office:master-styles><style:master-page style:name="Default" style:page-layout-name="pm1"><style:footer><text:p xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0">${xmlEsc(MST_WATERMARK_TEXT)}</text:p></style:footer></style:master-page></office:master-styles>
</office:document-styles>`,
  );

  zip.file(
    'content.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"
  xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0"
  xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"
  xmlns:xlink="http://www.w3.org/1999/xlink" office:version="1.2">
  <office:body><office:spreadsheet>
    ${tables
      .map((tbl, sIdx) => {
        const colCount = Math.max(tbl.headers.length, ...tbl.rows.map((r) => r.cells.length));
        return `<table:table table:name="${xmlEsc(tbl.sheetName)}">
      <table:table-column table:number-columns-repeated="${colCount}"/>
      <table:table-row>
        <table:table-cell office:value-type="string"><text:p>${xmlEsc(tbl.title)}</text:p></table:table-cell>
        <table:table-cell office:value-type="string"><text:p>${xmlEsc(MST_WATERMARK_TEXT)}</text:p></table:table-cell>
      </table:table-row>
      <table:table-row>${tbl.headers.map((h) => `<table:table-cell office:value-type="string"><text:p>${xmlEsc(h)}</text:p></table:table-cell>`).join('')}</table:table-row>
      ${tbl.rows
        .map(
          (r) => `<table:table-row>${r.cells
            .map((v) => `<table:table-cell office:value-type="string"><text:p>${xmlEsc(v)}</text:p></table:table-cell>`)
            .join('')}</table:table-row>`,
        )
        .join('')}
      ${
        sIdx === 0 && wmBytes
          ? `<table:shapes><draw:frame svg:x="14cm" svg:y="0.5cm" svg:width="5.2cm" svg:height="${(5.2 / (asset?.aspect ?? 1.9)).toFixed(2)}cm"><draw:image xlink:href="Pictures/watermark.png" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame></table:shapes>`
          : ''
      }
    </table:table>`;
      })
      .join('')}
  </office:spreadsheet></office:body>
</office:document-content>`,
  );

  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.oasis.opendocument.spreadsheet' });
  downloadBlob(blob, `CoolWorks_${modelId}_Full9Tab_Data_MST.ods`);
}

async function exportOpenDocOdp(
  lang: Lang,
  params: SimParams,
  results: SimResults,
  snapshotUrl: string,
  data: FullReportBundle,
) {
  const zip = new JSZip();
  const asset = await ensureWatermarkAsset();
  const wmSnap = snapshotUrl ? await applyWatermarkToDataUrl(snapshotUrl) : '';
  const snapBytes = dataUrlToPngBytes(wmSnap);
  const wmBytes = asset?.pngBytes ?? null;
  const modelId = params.seriesModelId ?? 'XF-250';
  const extras: string[] = [];
  if (wmBytes) { zip.file('Pictures/watermark.png', wmBytes); extras.push('Pictures/watermark.png'); }
  if (snapBytes) { zip.file('Pictures/snapshot.png', snapBytes); extras.push('Pictures/snapshot.png'); }
  addOdfManifest(zip, 'application/vnd.oasis.opendocument.presentation', extras);

  zip.file(
    'styles.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" office:version="1.2">
  <office:automatic-styles><style:page-layout style:name="PM1"><style:page-layout-properties fo:page-width="28cm" fo:page-height="15.75cm"/></style:page-layout></office:automatic-styles>
  <office:master-styles><style:master-page style:name="Default" style:page-layout-name="PM1"/></office:master-styles>
</office:document-styles>`,
  );

  const slides = buildSlideDeck(lang, params, results, data, Boolean(snapBytes));

  zip.file(
    'content.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"
  xmlns:xlink="http://www.w3.org/1999/xlink" office:version="1.2">
  <office:body><office:presentation>
    ${slides
      .map(
        (sl, i) => `<draw:page draw:name="slide${i + 1}" draw:master-page-name="Default">
      <draw:frame svg:x="1cm" svg:y="0.8cm" svg:width="26cm" svg:height="1.6cm"><draw:text-box><text:p>${xmlEsc(sl.title)}</text:p></draw:text-box></draw:frame>
      <draw:frame svg:x="1cm" svg:y="2.7cm" svg:width="${sl.withSnap ? '11cm' : '25cm'}" svg:height="10.8cm"><draw:text-box>${sl.lines.map((l) => `<text:p>• ${xmlEsc(l)}</text:p>`).join('')}</draw:text-box></draw:frame>
      ${sl.withSnap && snapBytes ? '<draw:frame svg:x="12.6cm" svg:y="2.8cm" svg:width="14.2cm" svg:height="8.8cm"><draw:image xlink:href="Pictures/snapshot.png" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame>' : ''}
      ${wmBytes ? `<draw:frame svg:x="22.0cm" svg:y="12.9cm" svg:width="4.6cm" svg:height="${(4.6 / (asset?.aspect ?? 1.9)).toFixed(2)}cm"><draw:image xlink:href="Pictures/watermark.png" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame>` : ''}
      <draw:frame svg:x="1cm" svg:y="14.4cm" svg:width="19cm" svg:height="0.8cm"><draw:text-box><text:p>${xmlEsc(MST_WATERMARK_TEXT)} · Slide ${i + 1}/${slides.length}</text:p></draw:text-box></draw:frame>
    </draw:page>`,
      )
      .join('')}
  </office:presentation></office:body>
</office:document-content>`,
  );

  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.oasis.opendocument.presentation' });
  downloadBlob(blob, `CoolWorks_${modelId}_Full9Tab_Deck_MST.odp`);
}

// =========================================================================
// 7. CSV DATA EXPORT (Full 9-Tab UTF-8 BOM + MST watermark header/footer)
// =========================================================================
function exportCsvData(params: SimParams, tables: RichTable[]) {
  const modelId = params.seriesModelId ?? 'XF-250';
  const escCsv = (s: string) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const lines: string[] = [
    `${escCsv('WATERMARK')},${escCsv(MST_WATERMARK_TEXT)}`,
    `${escCsv('MODEL')},${escCsv(`CoolWorks ${modelId}`)}`,
    `${escCsv('REPORT')},${escCsv('Full 9-Tab Engineering Report')}`,
    '',
  ];
  tables.forEach((tbl) => {
    lines.push(`${escCsv(tbl.sheetName)},${escCsv(tbl.title)}`);
    lines.push(tbl.headers.map(escCsv).join(','));
    tbl.rows.forEach((r) => lines.push(r.cells.map(escCsv).join(',')));
    lines.push('');
  });
  lines.push(`${escCsv('SOURCE')},${escCsv(MST_WATERMARK_TEXT)}`);
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `CoolWorks_${modelId}_Full9Tab_Data_MST.csv`);
}

export async function exportOfficeSuite(
  format: OfficeExportFormat,
  lang: Lang,
  params: SimParams,
  results: SimResults,
  snapshotUrl: string,
) {
  const data = buildFullReportData(lang, params, results);
  const tables = buildRichTables(lang, params, results, data);
  if (format === 'docx') return exportWordDocx(lang, params, results, snapshotUrl, tables);
  if (format === 'xlsx') return exportExcelXlsx(params, snapshotUrl, tables);
  if (format === 'pptx') return exportPowerPointPptx(lang, params, results, snapshotUrl, data);
  if (format === 'odt') return exportOpenDocOdt(params, snapshotUrl, tables);
  if (format === 'ods') return exportOpenDocOds(params, tables);
  if (format === 'odp') return exportOpenDocOdp(lang, params, results, snapshotUrl, data);
  return exportCsvData(params, tables);
}
