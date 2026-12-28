import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import {
  Bug,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  AlertTriangle,
  Info,
} from 'lucide-react';
import type { Lang, SimParams, SimResults } from '../types/engineering';
import { MathTex } from './MathTex';

interface WaterTreatmentCalcProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
}

interface BiocideAgent {
  id: string;
  nameId: string;
  nameEn: string;
  type: 'oxidizing' | 'non_oxidizing' | 'dispersant';
  defaultActivePct: number;
  defaultSg: number;
  defaultDosePpm: number; // product ppm for non-ox / active residual ppm for ox
  doseMin: number;
  doseMax: number;
  doseStep: number;
  defaultFreqPerWeek: number;
  defaultShockHours: number;
  defaultPriceIdrKg: number;
  contactHours: string;
  limitNoteId: string;
  limitNoteEn: string;
  unitMode: 'active' | 'product';
  maxDischargePpm?: number;
}

const BIOCIDE_AGENTS: BiocideAgent[] = [
  {
    id: 'chlorine',
    nameId: 'Chlorine / NaOCl (Bleach 12.5%)',
    nameEn: 'Chlorine / NaOCl (Bleach 12.5%)',
    type: 'oxidizing',
    defaultActivePct: 12.5,
    defaultSg: 1.2,
    defaultDosePpm: 0.5,
    doseMin: 0.2,
    doseMax: 3.0,
    doseStep: 0.1,
    defaultFreqPerWeek: 7,
    defaultShockHours: 4,
    defaultPriceIdrKg: 12000,
    contactHours: '1–4 jam/hari (shock) · 0.2–0.5 ppm kontinu',
    limitNoteId: 'Batas residu buangan JEA: ≤ 0.5 mg/L free chlorine.',
    limitNoteEn: 'JEA blowdown residual limit: ≤ 0.5 mg/L free chlorine.',
    unitMode: 'active',
    maxDischargePpm: 0.5,
  },
  {
    id: 'bromine',
    nameId: 'Bromine / BCDMH (60%)',
    nameEn: 'Bromine / BCDMH (60%)',
    type: 'oxidizing',
    defaultActivePct: 60,
    defaultSg: 1.0,
    defaultDosePpm: 0.2,
    doseMin: 0.1,
    doseMax: 2.0,
    doseStep: 0.05,
    defaultFreqPerWeek: 7,
    defaultShockHours: 4,
    defaultPriceIdrKg: 58000,
    contactHours: 'Efektif pada pH tinggi (>8.0) · 1–4 jam/hari',
    limitNoteId: 'Batas residu buangan JEA: ≤ 0.2 mg/L bromine.',
    limitNoteEn: 'JEA blowdown residual limit: ≤ 0.2 mg/L bromine.',
    unitMode: 'active',
    maxDischargePpm: 0.2,
  },
  {
    id: 'isothiazolin',
    nameId: 'Isothiazolinone (CMIT/MIT 1.5%)',
    nameEn: 'Isothiazolinone (CMIT/MIT 1.5%)',
    type: 'non_oxidizing',
    defaultActivePct: 1.5,
    defaultSg: 1.05,
    defaultDosePpm: 35,
    doseMin: 15,
    doseMax: 80,
    doseStep: 5,
    defaultFreqPerWeek: 1,
    defaultShockHours: 6,
    defaultPriceIdrKg: 48000,
    contactHours: 'Lockout blowdown 4–6 jam (min. 1×/minggu)',
    limitNoteId: 'Catatan izin: mengandung stabilizer tembaga (cek District II).',
    limitNoteEn: 'Permit note: contains copper stabilizer (check District II).',
    unitMode: 'product',
  },
  {
    id: 'glutaraldehyde',
    nameId: 'Glutaraldehyde (50%)',
    nameEn: 'Glutaraldehyde (50%)',
    type: 'non_oxidizing',
    defaultActivePct: 50,
    defaultSg: 1.13,
    defaultDosePpm: 80,
    doseMin: 40,
    doseMax: 200,
    doseStep: 10,
    defaultFreqPerWeek: 1,
    defaultShockHours: 6,
    defaultPriceIdrKg: 52000,
    contactHours: 'Lockout blowdown 4–8 jam (sangat kuat untuk biofilm)',
    limitNoteId: 'Efektif menembus lendir & bakteri pereduksi sulfat (SRB).',
    limitNoteEn: 'Effective against slime & sulfate-reducing bacteria (SRB).',
    unitMode: 'product',
  },
  {
    id: 'dbnpa',
    nameId: 'DBNPA (20%) — Fast Acting',
    nameEn: 'DBNPA (20%) — Fast Acting',
    type: 'non_oxidizing',
    defaultActivePct: 20,
    defaultSg: 1.25,
    defaultDosePpm: 20,
    doseMin: 10,
    doseMax: 50,
    doseStep: 2,
    defaultFreqPerWeek: 2,
    defaultShockHours: 3,
    defaultPriceIdrKg: 68000,
    contactHours: 'Lockout blowdown 2–4 jam (degradasi cepat)',
    limitNoteId: 'Cepat terurai menjadi produk non-toksik; ideal untuk fouling akut.',
    limitNoteEn: 'Rapidly degrades; ideal for acute biofouling shocks.',
    unitMode: 'product',
  },
  {
    id: 'quat',
    nameId: 'Quaternary Amines / Quat (50%)',
    nameEn: 'Quaternary Amines / Quat (50%)',
    type: 'non_oxidizing',
    defaultActivePct: 50,
    defaultSg: 0.98,
    defaultDosePpm: 50,
    doseMin: 25,
    doseMax: 120,
    doseStep: 5,
    defaultFreqPerWeek: 1,
    defaultShockHours: 6,
    defaultPriceIdrKg: 42000,
    contactHours: 'Lockout blowdown 4–6 jam (efek surfaktan/alga)',
    limitNoteId: 'Waspada busa bila overdosis di menara aliran tinggi.',
    limitNoteEn: 'Watch for foaming if overdosed in high-flow towers.',
    unitMode: 'product',
  },
  {
    id: 'dispersant',
    nameId: 'Bio-Dispersant Polimer (100%)',
    nameEn: 'Polymer Bio-Dispersant (100%)',
    type: 'dispersant',
    defaultActivePct: 100,
    defaultSg: 1.06,
    defaultDosePpm: 15,
    doseMin: 5,
    doseMax: 40,
    doseStep: 1,
    defaultFreqPerWeek: 1,
    defaultShockHours: 2,
    defaultPriceIdrKg: 65000,
    contactHours: 'Dosis 1–2 jam sebelum injeksi biosida utama',
    limitNoteId: 'Melepas matriks EPS biofilm agar biosida jauh lebih efektif.',
    limitNoteEn: 'Penetrates biofilm EPS matrix prior to primary biocide slug.',
    unitMode: 'product',
  },
];

interface ScaleAgent {
  id: string;
  nameId: string;
  nameEn: string;
  defaultActivePct: number;
  defaultSg: number;
  po4Ratio: number; // fraction of active that converts to equivalent PO4
  defaultPriceIdrKg: number;
  bestForId: string;
  bestForEn: string;
  maxCaLimit: number;
  maxSilicaLimit: number;
  maxGypsumProduct: number;
}

const SCALE_AGENTS: ScaleAgent[] = [
  {
    id: 'hedp',
    nameId: 'HEDP Fosfonat (60%) — Mo-Free',
    nameEn: 'HEDP Phosphonate (60%) — Mo-Free',
    defaultActivePct: 60,
    defaultSg: 1.44,
    po4Ratio: 0.92,
    defaultPriceIdrKg: 38000,
    bestForId: 'Kerak CaCO₃ umum & stabilitas termal standar (pH 7.0–8.8).',
    bestForEn: 'General CaCO₃ scaling & standard thermal stability (pH 7.0–8.8).',
    maxCaLimit: 900,
    maxSilicaLimit: 150,
    maxGypsumProduct: 850000,
  },
  {
    id: 'pbtc',
    nameId: 'PBTC Fosfonat (50%) — High-Stress',
    nameEn: 'PBTC Phosphonate (50%) — High-Stress',
    defaultActivePct: 50,
    defaultSg: 1.28,
    po4Ratio: 0.35,
    defaultPriceIdrKg: 54000,
    bestForId: 'pH tinggi (>8.5), suhu tinggi & tahan oksidasi klorin/bromin.',
    bestForEn: 'High pH (>8.5), high temp & chlorine/bromine-resistant.',
    maxCaLimit: 1200,
    maxSilicaLimit: 165,
    maxGypsumProduct: 1100000,
  },
  {
    id: 'polymer',
    nameId: 'Polimer Terpolimer/Akrilat (40%)',
    nameEn: 'Terpolymer / Acrylate Dispersant (40%)',
    defaultActivePct: 40,
    defaultSg: 1.15,
    po4Ratio: 0.0,
    defaultPriceIdrKg: 46000,
    bestForId: 'Bebas fosfat: dispersi CaSO₄ (gipsum), silt, besi & fosfat.',
    bestForEn: 'Phosphate-free: disperses CaSO₄ (gypsum), silt, iron & phosphate.',
    maxCaLimit: 800,
    maxSilicaLimit: 190,
    maxGypsumProduct: 1350000,
  },
  {
    id: 'silica_blend',
    nameId: 'Blend Anti-Silica & Multi-Scale (35%)',
    nameEn: 'Silica & Multi-Scale Blend (35%)',
    defaultActivePct: 35,
    defaultSg: 1.18,
    po4Ratio: 0.22,
    defaultPriceIdrKg: 58000,
    bestForId: 'Air makeup silika tinggi & operasi CoC tinggi (bebas molibdat).',
    bestForEn: 'High-silica makeup & high-CoC operation (Mo-free).',
    maxCaLimit: 1100,
    maxSilicaLimit: 240,
    maxGypsumProduct: 1200000,
  },
];

function formatIdr(n: number): string {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`;
}

export function WaterTreatmentCalc({ lang, params, results }: WaterTreatmentCalcProps) {
  const isId = lang === 'id';
  const wq = results.waterQuality;

  // Shared system volume synced to active Series XF unit operating water mass (1 t ≈ 1 m³)
  const autoVolumeM3 = Math.max(2, Number(results.operatingWaterMassTon.toFixed(1)));
  const [volumeM3, setVolumeM3] = useState<number>(autoVolumeM3);

  // Anti-microbial / biofilm state
  const [biocideId, setBiocideId] = useState<string>('isothiazolin');
  const biocide = BIOCIDE_AGENTS.find((a) => a.id === biocideId) ?? BIOCIDE_AGENTS[2];
  const [bioDosePpm, setBioDosePpm] = useState<number>(biocide.defaultDosePpm);
  const [bioActivePct, setBioActivePct] = useState<number>(biocide.defaultActivePct);
  const [bioSg, setBioSg] = useState<number>(biocide.defaultSg);
  const [bioSeverity, setBioSeverity] = useState<'low' | 'medium' | 'high'>('medium');
  const [bioFreqPerWeek, setBioFreqPerWeek] = useState<number>(biocide.defaultFreqPerWeek);
  const [bioShockHours, setBioShockHours] = useState<number>(biocide.defaultShockHours);
  const [bioPriceIdr, setBioPriceIdr] = useState<number>(biocide.defaultPriceIdrKg);

  const selectBiocide = (id: string) => {
    const next = BIOCIDE_AGENTS.find((a) => a.id === id);
    if (!next) return;
    setBiocideId(next.id);
    setBioDosePpm(next.defaultDosePpm);
    setBioActivePct(next.defaultActivePct);
    setBioSg(next.defaultSg);
    setBioFreqPerWeek(next.defaultFreqPerWeek);
    setBioShockHours(next.defaultShockHours);
    setBioPriceIdr(next.defaultPriceIdrKg);
  };

  // Anti-scale state
  const [scaleId, setScaleId] = useState<string>('pbtc');
  const scaleAgent = SCALE_AGENTS.find((a) => a.id === scaleId) ?? SCALE_AGENTS[1];
  const [scaleDoseOverride, setScaleDoseOverride] = useState<number | null>(null);
  const [scaleActivePct, setScaleActivePct] = useState<number>(scaleAgent.defaultActivePct);
  const [scaleSg, setScaleSg] = useState<number>(scaleAgent.defaultSg);
  const [scalePriceIdr, setScalePriceIdr] = useState<number>(scaleAgent.defaultPriceIdrKg);
  const [acidTargetPh, setAcidTargetPh] = useState<number>(7.6);
  const [acidPriceIdr, setAcidPriceIdr] = useState<number>(9500);

  const selectScaleAgent = (id: string) => {
    const next = SCALE_AGENTS.find((a) => a.id === id);
    if (!next) return;
    setScaleId(next.id);
    setScaleActivePct(next.defaultActivePct);
    setScaleSg(next.defaultSg);
    setScalePriceIdr(next.defaultPriceIdrKg);
    setScaleDoseOverride(null);
  };

  // Live Hydraulic Turnover & Holding Time Index (HTI)
  const lossM3h = Math.max(0.05, results.blowdownM3h + results.driftM3h);
  const htiHours = (0.693 * volumeM3) / lossM3h; // Half-life of slug dose if blowdown NOT locked out

  // Anti-Microbial / Biofilm Calculations
  const bioCalc = useMemo(() => {
    const sevMult = bioSeverity === 'low' ? 1.0 : bioSeverity === 'medium' ? 1.35 : 1.75;
    const effectiveDosePpm = bioDosePpm * sevMult;

    // Biofilm risk index (0..100) using circulating water temp window (Legionella 25–45 °C), TDS, and severity
    const tAvg = (params.tHot + results.tColdPredicted) / 2;
    const tempScore = tAvg >= 25 && tAvg <= 45 ? 42 : tAvg >= 20 && tAvg <= 50 ? 28 : 12;
    const tdsScore = Math.min(28, (wq.tdsPpm / 2500) * 28);
    const sevScore = bioSeverity === 'low' ? 10 : bioSeverity === 'medium' ? 20 : 30;
    const riskScore = Math.min(100, Math.round(tempScore + tdsScore + sevScore));

    // Mass per single shock/slug dose (kg commercial product)
    let productKgPerDose = 0;
    if (biocide.unitMode === 'active') {
      // Active chlorine/bromine demand includes organic/biofilm demand factor (2.2× baseline)
      const demandFactor = bioSeverity === 'low' ? 1.8 : bioSeverity === 'medium' ? 2.4 : 3.2;
      const activeKgSlug = (volumeM3 * effectiveDosePpm * demandFactor) / 1000;
      productKgPerDose = activeKgSlug / Math.max(0.01, bioActivePct / 100);
    } else {
      productKgPerDose = (volumeM3 * effectiveDosePpm) / 1000;
    }
    const productLPerDose = productKgPerDose / Math.max(0.5, bioSg);

    // Monthly consumption (30 days)
    let monthlyKg = 0;
    let continuousKgH = 0;
    if (biocide.type === 'oxidizing') {
      const demandMult = bioSeverity === 'low' ? 1.6 : bioSeverity === 'medium' ? 2.2 : 3.0;
      // Continuous blowdown replenishment + daily shock dose during shock hours
      const activeKgPerHr = ((lossM3h * bioDosePpm * demandMult) / 1000);
      continuousKgH = activeKgPerHr / Math.max(0.01, bioActivePct / 100);
      const shockMonthlyKg = productKgPerDose * (bioShockHours / 4) * 30;
      monthlyKg = continuousKgH * 24 * 30 + shockMonthlyKg;
    } else {
      monthlyKg = productKgPerDose * (bioFreqPerWeek * (30 / 7));
    }
    const monthlyL = monthlyKg / Math.max(0.5, bioSg);
    const monthlyCostIdr = monthlyKg * bioPriceIdr;

    // Optional paired bio-dispersant dose (10–20 ppm product prior to main slug)
    const dispersantPpm = bioSeverity === 'low' ? 8 : bioSeverity === 'medium' ? 15 : 22;
    const dispersantKg = (volumeM3 * dispersantPpm) / 1000;
    const dispersantL = dispersantKg / 1.06;

    const residualOk =
      biocide.maxDischargePpm === undefined || bioDosePpm <= biocide.maxDischargePpm;

    return {
      sevMult,
      effectiveDosePpm,
      riskScore,
      tAvg,
      productKgPerDose,
      productLPerDose,
      continuousKgH,
      monthlyKg,
      monthlyL,
      monthlyCostIdr,
      dispersantPpm,
      dispersantKg,
      dispersantL,
      residualOk,
    };
  }, [
    biocide,
    bioActivePct,
    bioDosePpm,
    bioFreqPerWeek,
    bioPriceIdr,
    bioSeverity,
    bioSg,
    bioShockHours,
    lossM3h,
    params.tHot,
    results.tColdPredicted,
    volumeM3,
    wq.tdsPpm,
  ]);

  // Anti-Scale & Deposit Calculations
  const scaleCalc = useMemo(() => {
    const gypsumProduct = wq.caPpm * wq.sulfatePpm;
    // Smart recommended product dose (ppm circulating water) driven by live LSI, Silica, Ca, and Gypsum
    let recDose = 15;
    if (wq.lsi > 2.2) recDose = 65;
    else if (wq.lsi > 1.5) recDose = 45;
    else if (wq.lsi > 0.8) recDose = 30;
    else if (wq.lsi > 0.2) recDose = 20;
    if (wq.silicaPpm > 150) recDose += 20;
    else if (wq.silicaPpm > 110) recDose += 10;
    if (gypsumProduct > 600000) recDose += 15;
    recDose = Math.min(120, Math.max(10, Math.round(recDose / 5) * 5));

    const doseCircPpm = scaleDoseOverride ?? recDose;
    // Steady-state dosing mass balance: enters via dosing pump, exits via blowdown + drift
    const productKgPerHr = (lossM3h * doseCircPpm) / 1000;
    const productLPerHr = productKgPerHr / Math.max(0.5, scaleSg);
    const startupSlugKg = (volumeM3 * doseCircPpm) / 1000;
    const startupSlugL = startupSlugKg / Math.max(0.5, scaleSg);
    const monthlyKg = productKgPerHr * 24 * 30;
    const monthlyL = monthlyKg / Math.max(0.5, scaleSg);
    const monthlyCostIdr = monthlyKg * scalePriceIdr;

    // Makeup-proportional ppm equivalent (handy for controller proportional pump!)
    const makeupRatioPpm = doseCircPpm / Math.max(1.5, params.cyclesOfConc);

    // Equivalent PO4 discharged in blowdown vs JEA 20 mg/L limit
    const activeCircPpm = doseCircPpm * (scaleActivePct / 100);
    const equivPo4Ppm = activeCircPpm * scaleAgent.po4Ratio;
    const po4Compliant = equivPo4Ppm <= 20;

    // Sulfuric acid (98% H2SO4) estimate when circulating pH exceeds target
    const phDropNeeded = Math.max(0, wq.effectivePh - acidTargetPh);
    // Empirical cooling-water alkalinity consumption: ~35% of M-alkalinity per 0.8 pH unit near pH 7.5–8.8
    const alkToRemovePpm =
      phDropNeeded > 0.05 ? Math.min(wq.alkPpm * 0.78, wq.alkPpm * (1 - Math.pow(10, -phDropNeeded * 0.42))) : 0;
    // Stoichiometry: 0.98 mg/L H2SO4 (100%) per 1.0 mg/L CaCO3 alkalinity destroyed
    const acidKgPerHr = (lossM3h * alkToRemovePpm * 0.98) / (1000 * 0.98); // 98% cancels!
    const acidLPerHr = acidKgPerHr / 1.84; // SG H2SO4 98% = 1.84
    const acidMonthlyKg = acidKgPerHr * 24 * 30;
    const acidMonthlyCostIdr = acidMonthlyKg * acidPriceIdr;

    // Max safe CoC allowed by silica & calcium with chosen inhibitor
    const maxCocSilica = scaleAgent.maxSilicaLimit / Math.max(1, params.makeupSilicaPpm);
    const maxCocCa = scaleAgent.maxCaLimit / Math.max(1, params.makeupCaPpm);
    const maxCocGypsum = Math.sqrt(
      scaleAgent.maxGypsumProduct / Math.max(100, params.makeupCaPpm * params.makeupSulfatePpm),
    );
    const maxSafeCoc = Math.max(1.5, Math.min(8.0, Math.min(maxCocSilica, maxCocCa, maxCocGypsum)));

    // Scaling stress chart across CoC 2×..8×
    const riskCurve = [2, 3, 4, 5, 6, 7, 8].map((coc) => {
      const ca = params.makeupCaPpm * coc;
      const sio2 = params.makeupSilicaPpm * coc;
      const so4 = params.makeupSulfatePpm * coc;
      const gypPct = ((ca * so4) / scaleAgent.maxGypsumProduct) * 100;
      const silPct = (sio2 / scaleAgent.maxSilicaLimit) * 100;
      const caPct = (ca / scaleAgent.maxCaLimit) * 100;
      return {
        coc: `${coc}×`,
        caPct: Math.round(caPct),
        silPct: Math.round(silPct),
        gypPct: Math.round(gypPct),
      };
    });

    const overallScaleSafe =
      wq.caPpm <= scaleAgent.maxCaLimit &&
      wq.silicaPpm <= scaleAgent.maxSilicaLimit &&
      gypsumProduct <= scaleAgent.maxGypsumProduct &&
      po4Compliant;

    return {
      gypsumProduct,
      recDose,
      doseCircPpm,
      makeupRatioPpm,
      productKgPerHr,
      productLPerHr,
      startupSlugKg,
      startupSlugL,
      monthlyKg,
      monthlyL,
      monthlyCostIdr,
      equivPo4Ppm,
      po4Compliant,
      alkToRemovePpm,
      acidKgPerHr,
      acidLPerHr,
      acidMonthlyKg,
      acidMonthlyCostIdr,
      maxCocSilica,
      maxCocCa,
      maxCocGypsum,
      maxSafeCoc,
      riskCurve,
      overallScaleSafe,
    };
  }, [
    acidPriceIdr,
    acidTargetPh,
    lossM3h,
    params.cyclesOfConc,
    params.makeupCaPpm,
    params.makeupSilicaPpm,
    params.makeupSulfatePpm,
    scaleActivePct,
    scaleAgent,
    scaleDoseOverride,
    scalePriceIdr,
    scaleSg,
    volumeM3,
    wq.alkPpm,
    wq.caPpm,
    wq.effectivePh,
    wq.lsi,
    wq.silicaPpm,
    wq.sulfatePpm,
  ]);

  const totalMonthlyBudgetIdr =
    bioCalc.monthlyCostIdr +
    scaleCalc.monthlyCostIdr +
    (params.useAcidControl ? scaleCalc.acidMonthlyCostIdr : 0);

  return (
    <div className="space-y-5">
      {/* Shared Live Hydraulic Context Strip */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {isId
                ? 'Basis Hidrolik Unit Aktif (Volume & Neraca Air)'
                : 'Active Unit Hydraulic Basis (Volume & Water Balance)'}
            </h3>
            <p className="text-[11px] text-slate-500">
              {isId
                ? `Tersinkronisasi dengan ${params.seriesModelId ?? 'XF-250'} (${params.seriesCells ?? 1} sel) · Blowdown ${results.blowdownM3h.toFixed(2)} m³/h · Drift ${results.driftM3h.toFixed(3)} m³/h · CoC ${params.cyclesOfConc.toFixed(1)}×`
                : `Synced to ${params.seriesModelId ?? 'XF-250'} (${params.seriesCells ?? 1} cell) · Blowdown ${results.blowdownM3h.toFixed(2)} m³/h · Drift ${results.driftM3h.toFixed(3)} m³/h · CoC ${params.cyclesOfConc.toFixed(1)}×`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setVolumeM3(autoVolumeM3)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {isId ? `Sync Volume (${autoVolumeM3} m³)` : `Sync Volume (${autoVolumeM3} m³)`}
          </button>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 rounded-md border border-slate-200 bg-slate-50/70 p-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{isId ? 'Volume Air Sistem (V_sys)' : 'System Volume (V_sys)'}</span>
              <span className="font-mono font-bold tabular-nums text-slate-900">{volumeM3.toFixed(1)} m³</span>
            </div>
            <input
              type="range"
              className="cad-slider"
              min={2}
              max={250}
              step={1}
              value={volumeM3}
              onChange={(e) => setVolumeM3(+e.target.value)}
            />
          </label>
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
            <div className="text-[11px] text-slate-500">{isId ? 'Holding Time Index (T½)' : 'Holding Time Index (T½)'}</div>
            <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-900">
              {htiHours.toFixed(1)} {isId ? 'jam' : 'hrs'}
            </div>
            <div className="text-[10px] text-slate-500">
              <MathTex tex="T_{1/2}=\frac{0.693\cdot V}{B+D}" className="text-[10px]" />
            </div>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
            <div className="text-[11px] text-slate-500">{isId ? 'Risiko Biofilm / Suhu Avg' : 'Biofilm Risk / Avg Temp'}</div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span
                className={`font-mono text-base font-bold tabular-nums ${
                  bioCalc.riskScore >= 70
                    ? 'text-rose-700'
                    : bioCalc.riskScore >= 45
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}
              >
                {bioCalc.riskScore}/100
              </span>
              <span className="font-mono text-[10.5px] text-slate-500">{bioCalc.tAvg.toFixed(1)} °C</span>
            </div>
            <div className="text-[10px] text-slate-500">
              {bioCalc.tAvg >= 25 && bioCalc.tAvg <= 45
                ? isId
                  ? 'Rentang rawan Legionella (25–45 °C)'
                  : 'Legionella window (25–45 °C)'
                : isId
                  ? 'Di luar puncak tumbuh Legionella'
                  : 'Outside peak Legionella band'}
            </div>
          </div>
          <div className="rounded-md border border-emerald-200 bg-emerald-50/70 p-2.5">
            <div className="text-[11px] text-emerald-800">{isId ? 'Estimasi Total Biaya Kimia/Bln' : 'Est. Monthly Chemical Budget'}</div>
            <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-emerald-950">
              {formatIdr(totalMonthlyBudgetIdr)}
            </div>
            <div className="text-[10px] text-emerald-700">
              {isId ? 'Biosida + Anti-Scale' : 'Biocide + Antiscalant'}
              {params.useAcidControl ? (isId ? ' + Asam' : ' + Acid') : ''}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 1: ANTI-MICROBIAL & BIOFILM CALCULATOR */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Bug className="h-4.5 w-4.5 text-rose-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {isId ? '1. Kalkulator Anti-Mikroba & Pengendalian Biofilm' : '1. Anti-Microbial & Biofilm Control Calculator'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {isId
                  ? 'Perhitungan dosis slug / kontinu oksidator, non-oksidator & bio-dispersant beserta waktu lockout blowdown'
                  : 'Oxidizing, non-oxidizing slug & bio-dispersant dosing with blowdown lockout guidance'}
              </p>
            </div>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${
              bioCalc.residualOk
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-300 bg-amber-50 text-amber-900'
            }`}
          >
            {bioCalc.residualOk ? <ShieldCheck className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
            {bioCalc.residualOk
              ? isId
                ? 'Sesuai Batas Buangan'
                : 'Within Discharge Limit'
              : isId
                ? 'Waspada Residu Tinggi'
                : 'High Residual Warning'}
          </span>
        </div>

        {/* Agent Selector */}
        <div className="flex flex-wrap gap-1.5">
          {BIOCIDE_AGENTS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => selectBiocide(a.id)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                biocideId === a.id
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {isId ? a.nameId : a.nameEn}
            </button>
          ))}
        </div>

        {/* Biocide Inputs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">
                {biocide.unitMode === 'active'
                  ? isId
                    ? 'Target Residu Aktif'
                    : 'Target Active Residual'
                  : isId
                    ? 'Dosis Produk Dasar'
                    : 'Base Product Dose'}
              </span>
              <span className="font-mono font-semibold tabular-nums">{bioDosePpm} ppm</span>
            </div>
            <input
              type="range"
              className="cad-slider"
              min={biocide.doseMin}
              max={biocide.doseMax}
              step={biocide.doseStep}
              value={bioDosePpm}
              onChange={(e) => setBioDosePpm(+e.target.value)}
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="block text-slate-600">{isId ? 'Tingkat Fouling Biofilm' : 'Biofilm Fouling Severity'}</span>
            <select
              value={bioSeverity}
              onChange={(e) => setBioSeverity(e.target.value as 'low' | 'medium' | 'high')}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-sky-500 focus:outline-none"
            >
              <option value="low">{isId ? 'Rendah / Preventif (1.0×)' : 'Low / Preventive (1.0×)'}</option>
              <option value="medium">{isId ? 'Sedang / Berlendir (1.35×)' : 'Moderate / Slimy (1.35×)'}</option>
              <option value="high">{isId ? 'Berat / Fouling Parah (1.75×)' : 'Severe / Heavy Biofilm (1.75×)'}</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{isId ? 'Kadar Aktif Produk (%)' : 'Product Active (%)'}</span>
              <span className="font-mono font-semibold tabular-nums">{bioActivePct}%</span>
            </div>
            <input
              type="range"
              className="cad-slider"
              min={1}
              max={100}
              step={0.5}
              value={bioActivePct}
              onChange={(e) => setBioActivePct(+e.target.value)}
            />
          </label>

          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{isId ? 'Berat Jenis (SG)' : 'Specific Gravity (SG)'}</span>
              <span className="font-mono font-semibold tabular-nums">{bioSg.toFixed(2)} kg/L</span>
            </div>
            <input
              type="range"
              className="cad-slider"
              min={0.9}
              max={1.6}
              step={0.01}
              value={bioSg}
              onChange={(e) => setBioSg(+e.target.value)}
            />
          </label>

          {biocide.type === 'oxidizing' ? (
            <label className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">{isId ? 'Durasi Shock / Hari' : 'Shock Duration / Day'}</span>
                <span className="font-mono font-semibold tabular-nums">{bioShockHours} jam</span>
              </div>
              <input
                type="range"
                className="cad-slider"
                min={0}
                max={8}
                step={0.5}
                value={bioShockHours}
                onChange={(e) => setBioShockHours(+e.target.value)}
              />
            </label>
          ) : (
            <label className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">{isId ? 'Frekuensi Slug / Minggu' : 'Slug Freq / Week'}</span>
                <span className="font-mono font-semibold tabular-nums">{bioFreqPerWeek}×/mgg</span>
              </div>
              <input
                type="range"
                className="cad-slider"
                min={0.5}
                max={7}
                step={0.5}
                value={bioFreqPerWeek}
                onChange={(e) => setBioFreqPerWeek(+e.target.value)}
              />
            </label>
          )}

          <label className="space-y-1 text-xs sm:col-span-2 lg:col-span-2">
            <span className="block text-slate-600">{isId ? 'Harga Produk (Rp / kg)' : 'Product Price (IDR / kg)'}</span>
            <input
              type="number"
              min={0}
              step={1000}
              value={bioPriceIdr}
              onChange={(e) => setBioPriceIdr(Math.max(0, +e.target.value || 0))}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </label>
        </div>

        {/* Biocide Results Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">{isId ? 'Dosis / Slug (Massa)' : 'Dose / Slug (Mass)'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
              {bioCalc.productKgPerDose.toFixed(2)} kg
            </div>
            <div className="text-[10px] font-mono text-slate-500">
              {bioCalc.effectiveDosePpm.toFixed(1)} ppm eff. ({bioCalc.sevMult}×)
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">{isId ? 'Volume / Slug (Cair)' : 'Volume / Slug (Liquid)'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-sky-800">
              {bioCalc.productLPerDose.toFixed(2)} L
            </div>
            <div className="text-[10px] text-slate-500">
              {biocide.type === 'oxidizing'
                ? `${bioCalc.continuousKgH.toFixed(3)} kg/h kontinu`
                : isId
                  ? `Lockout ≤ ${Math.min(8, Math.max(2, Math.round(htiHours * 0.45)))} jam`
                  : `Lockout ≤ ${Math.min(8, Math.max(2, Math.round(htiHours * 0.45)))} hrs`}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">{isId ? 'Kebutuhan / Bulan (30 hr)' : 'Monthly Usage (30 d)'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
              {bioCalc.monthlyKg.toFixed(1)} kg
            </div>
            <div className="text-[10px] font-mono text-slate-500">{bioCalc.monthlyL.toFixed(1)} L / bln</div>
          </div>
          <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3">
            <div className="text-[11px] text-rose-800">{isId ? 'Biaya Biosida / Bulan' : 'Biocide Cost / Month'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-rose-950">
              {formatIdr(bioCalc.monthlyCostIdr)}
            </div>
            <div className="text-[10px] text-rose-700">{isId ? 'Estimasi operasional' : 'Operating estimate'}</div>
          </div>
        </div>

        {/* Practical Biofilm Guidance Banner */}
        <div className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
          <div className="space-y-1">
            <div>
              <strong>{isId ? 'Prosedur & Waktu Kontak:' : 'Procedure & Contact Time:'}</strong>{' '}
              {biocide.contactHours} · {isId ? biocide.limitNoteId : biocide.limitNoteEn}
            </div>
            {biocide.type !== 'dispersant' && (
              <div className="text-slate-600">
                <strong>{isId ? 'Saran Pendamping Bio-Dispersant:' : 'Recommended Bio-Dispersant Pairing:'}</strong>{' '}
                {isId
                  ? `Tambahkan ${bioCalc.dispersantKg.toFixed(2)} kg (${bioCalc.dispersantL.toFixed(2)} L · ${bioCalc.dispersantPpm} ppm) bio-dispersant 1–2 jam sebelum slug biosida untuk melonggarkan lendir biofilm.`
                  : `Add ${bioCalc.dispersantKg.toFixed(2)} kg (${bioCalc.dispersantL.toFixed(2)} L · ${bioCalc.dispersantPpm} ppm) bio-dispersant 1–2 hrs before the biocide slug to loosen EPS slime.`}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 2: ANTI-SCALE & DEPOSIT CONTROL CALCULATOR */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4.5 w-4.5 text-sky-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {isId ? '2. Kalkulator Anti-Scale & Pengendali Kerak (Bebas Molibdat)' : '2. Anti-Scale & Deposit Control Calculator (Mo-Free)'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {isId
                  ? `Otomatis membaca LSI ${wq.lsi >= 0 ? '+' : ''}${wq.lsi.toFixed(2)}, RSI ${wq.rsi.toFixed(2)}, Ca ${wq.caPpm.toFixed(0)} ppm, SO₄ ${wq.sulfatePpm.toFixed(0)} ppm & SiO₂ ${wq.silicaPpm.toFixed(0)} ppm`
                  : `Auto-reads LSI ${wq.lsi >= 0 ? '+' : ''}${wq.lsi.toFixed(2)}, RSI ${wq.rsi.toFixed(2)}, Ca ${wq.caPpm.toFixed(0)} ppm, SO₄ ${wq.sulfatePpm.toFixed(0)} ppm & SiO₂ ${wq.silicaPpm.toFixed(0)} ppm`}
              </p>
            </div>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${
              scaleCalc.overallScaleSafe
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {scaleCalc.overallScaleSafe ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
            {scaleCalc.overallScaleSafe
              ? isId
                ? 'Terkendali & Patuh PO₄'
                : 'Controlled & PO₄ OK'
              : isId
                ? 'Perlu Penyesuaian CoC / Dosis'
                : 'Adjust CoC / Dose'}
          </span>
        </div>

        {/* Scale Inhibitor Selector */}
        <div className="flex flex-wrap gap-1.5">
          {SCALE_AGENTS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => selectScaleAgent(a.id)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                scaleId === a.id
                  ? 'border-sky-700 bg-sky-700 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {isId ? a.nameId : a.nameEn}
            </button>
          ))}
        </div>

        {/* Scale Inputs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{isId ? 'Dosis Sirkulasi (Produk)' : 'Circulating Dose (Product)'}</span>
              <span className="font-mono font-semibold tabular-nums text-sky-800">
                {scaleCalc.doseCircPpm} ppm
                {scaleDoseOverride === null && (
                  <span className="ml-1 text-[10px] font-normal text-slate-400">auto</span>
                )}
              </span>
            </div>
            <input
              type="range"
              className="cad-slider"
              min={5}
              max={150}
              step={5}
              value={scaleCalc.doseCircPpm}
              onChange={(e) => setScaleDoseOverride(+e.target.value)}
            />
            {scaleDoseOverride !== null && (
              <button
                type="button"
                onClick={() => setScaleDoseOverride(null)}
                className="text-[10px] font-medium text-sky-700 hover:underline"
              >
                {isId ? `Kembali ke saran otomatis (${scaleCalc.recDose} ppm)` : `Reset to auto (${scaleCalc.recDose} ppm)`}
              </button>
            )}
          </label>

          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{isId ? 'Kadar Aktif (%)' : 'Active Content (%)'}</span>
              <span className="font-mono font-semibold tabular-nums">{scaleActivePct}%</span>
            </div>
            <input
              type="range"
              className="cad-slider"
              min={10}
              max={100}
              step={1}
              value={scaleActivePct}
              onChange={(e) => setScaleActivePct(+e.target.value)}
            />
          </label>

          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{isId ? 'Berat Jenis (SG)' : 'Specific Gravity (SG)'}</span>
              <span className="font-mono font-semibold tabular-nums">{scaleSg.toFixed(2)} kg/L</span>
            </div>
            <input
              type="range"
              className="cad-slider"
              min={1.0}
              max={1.6}
              step={0.01}
              value={scaleSg}
              onChange={(e) => setScaleSg(+e.target.value)}
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="block text-slate-600">{isId ? 'Harga Anti-Scale (Rp / kg)' : 'Antiscalant Price (IDR / kg)'}</span>
            <input
              type="number"
              min={0}
              step={1000}
              value={scalePriceIdr}
              onChange={(e) => setScalePriceIdr(Math.max(0, +e.target.value || 0))}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </label>
        </div>

        {/* Scale Results Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">{isId ? 'Injeksi Pompa Kontinu' : 'Continuous Feed Pump'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-sky-800">
              {scaleCalc.productLPerHr.toFixed(3)} L/h
            </div>
            <div className="text-[10px] font-mono text-slate-500">
              {(scaleCalc.productKgPerHr * 24).toFixed(2)} kg/hari · {scaleCalc.makeupRatioPpm.toFixed(1)} ppm M
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">{isId ? 'Dosis Awal (Startup)' : 'Startup Initial Charge'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
              {scaleCalc.startupSlugKg.toFixed(2)} kg
            </div>
            <div className="text-[10px] font-mono text-slate-500">{scaleCalc.startupSlugL.toFixed(2)} L sekali isi</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">{isId ? 'Maks. CoC Aman' : 'Max Safe CoC'}</div>
            <div
              className={`mt-1 font-mono text-base font-bold tabular-nums ${
                params.cyclesOfConc <= scaleCalc.maxSafeCoc ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {scaleCalc.maxSafeCoc.toFixed(1)}×
            </div>
            <div className="text-[10px] text-slate-500">
              {isId ? 'Aktif:' : 'Active:'} {params.cyclesOfConc.toFixed(1)}×
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">{isId ? 'Setara PO₄ Buangan' : 'Equiv. PO₄ Blowdown'}</div>
            <div
              className={`mt-1 font-mono text-base font-bold tabular-nums ${
                scaleCalc.po4Compliant ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {scaleCalc.equivPo4Ppm.toFixed(1)} mg/L
            </div>
            <div className="text-[10px] text-slate-500">
              {isId ? 'Batas JEA ≤ 20 mg/L' : 'JEA Limit ≤ 20 mg/L'}
            </div>
          </div>
          <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3">
            <div className="text-[11px] text-sky-800">{isId ? 'Biaya Anti-Scale / Bln' : 'Antiscalant / Month'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-sky-950">
              {formatIdr(scaleCalc.monthlyCostIdr)}
            </div>
            <div className="text-[10px] font-mono text-sky-700">{scaleCalc.monthlyKg.toFixed(1)} kg ({scaleCalc.monthlyL.toFixed(1)} L)</div>
          </div>
        </div>

        {/* Sulfuric Acid pH Correction Estimator */}
        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div className="text-xs font-semibold text-slate-800">
              {isId ? 'Estimasi Asam Sulfat (H₂SO₄ 98%) untuk Kontrol Kerak CaCO₃' : 'Sulfuric Acid (H₂SO₄ 98%) Estimate for CaCO₃ Scale Control'}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-1.5">
                <span className="text-slate-600">{isId ? 'Target pH:' : 'Target pH:'}</span>
                <input
                  type="number"
                  min={6.5}
                  max={8.4}
                  step={0.1}
                  value={acidTargetPh}
                  onChange={(e) => setAcidTargetPh(Math.min(8.4, Math.max(6.5, +e.target.value || 7.6)))}
                  className="w-16 rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-xs tabular-nums"
                />
              </label>
              <label className="inline-flex items-center gap-1.5">
                <span className="text-slate-600">Rp/kg:</span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={acidPriceIdr}
                  onChange={(e) => setAcidPriceIdr(Math.max(0, +e.target.value || 0))}
                  className="w-24 rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-xs tabular-nums"
                />
              </label>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 text-xs text-slate-700 sm:grid-cols-3">
            <div>
              {isId ? 'Alkalinitas diturunkan:' : 'Alkalinity reduced:'}{' '}
              <span className="font-mono font-semibold">{scaleCalc.alkToRemovePpm.toFixed(0)} ppm CaCO₃</span>
            </div>
            <div>
              {isId ? 'Injeksi H₂SO₄ 98%:' : 'H₂SO₄ 98% feed:'}{' '}
              <span className="font-mono font-semibold">
                {scaleCalc.acidLPerHr.toFixed(3)} L/h ({scaleCalc.acidMonthlyKg.toFixed(1)} kg/bln)
              </span>
            </div>
            <div>
              {isId ? 'Estimasi biaya asam:' : 'Est. acid cost:'}{' '}
              <span className="font-mono font-semibold">{formatIdr(scaleCalc.acidMonthlyCostIdr)}/bln</span>
            </div>
          </div>
        </div>

        {/* Scaling Stress Index Chart vs CoC */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-slate-800">
                {isId ? 'Persentase Beban Batas Kerak vs Siklus (CoC)' : 'Scaling Limit Stress (%) vs Cycles (CoC)'}
              </h4>
              <p className="text-[10.5px] text-slate-500">
                {isId
                  ? `${scaleAgent.bestForId} (≥100% = melewati batas proteksi inhibitor ini)`
                  : `${scaleAgent.bestForEn} (≥100% = exceeds inhibitor protection limit)`}
              </p>
            </div>
            <div className="flex items-center gap-3 font-mono text-[10px] text-slate-600">
              <span>CaCO₃: {wq.caPpm.toFixed(0)}/{scaleAgent.maxCaLimit}</span>
              <span>SiO₂: {wq.silicaPpm.toFixed(0)}/{scaleAgent.maxSilicaLimit}</span>
              <span>Ca×SO₄: {(scaleCalc.gypsumProduct / 1000).toFixed(0)}k/{(scaleAgent.maxGypsumProduct / 1000).toFixed(0)}k</span>
            </div>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scaleCalc.riskCurve} margin={{ top: 8, right: 12, left: 0, bottom: 2 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="coc" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit="%" />
                <Tooltip contentStyle={{ fontSize: 11.5, borderRadius: 8 }} />
                <ReferenceLine y={100} stroke="#dc2626" strokeDasharray="4 4" label={{ value: '100% Limit', position: 'insideTopRight', fontSize: 10, fill: '#dc2626' }} />
                <Bar dataKey="caPct" name="Calcium (%)" fill="#0284c7" radius={[2, 2, 0, 0]} />
                <Bar dataKey="silPct" name="Silica (%)" fill="#f59e0b" radius={[2, 2, 0, 0]} />
                <Bar dataKey="gypPct" name="Gypsum Ca×SO₄ (%)" fill="#0f766e" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}
