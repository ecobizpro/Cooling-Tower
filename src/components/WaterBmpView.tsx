import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import {
  AlertTriangle,
  Droplets,
  FlaskConical,
  ShieldAlert,
  ShieldCheck,
  BookOpen,
  ClipboardCheck,
  Calculator,
} from 'lucide-react';
import { buildJeaMakeupCyclesCurve } from '../engine/physics';
import {
  BMP_GUIDANCE_CARDS,
  CONDITIONING_CHEMICALS,
  JEA_RESOURCES,
  JEA_TABLE3_BENCHMARK,
  JEA_TABLE4_MAKEUP_BENCHMARK,
  MONITORING_SCHEDULE,
} from '../data/waterBmpData';
import type { Lang, SimParams, SimResults } from '../types/engineering';
import { MathTex } from './MathTex';
import { WaterTreatmentCalc } from './WaterTreatmentCalc';

interface WaterBmpViewProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
  onUpdateParam: <K extends keyof SimParams>(key: K, val: SimParams[K]) => void;
}

type SubTab = 'overview' | 'calculator' | 'chemicals' | 'guidance';

const STORAGE_CHECKLIST_KEY = 'coolworks_jea_bmp_checklist_v1';

export function WaterBmpView({ lang, params, results, onUpdateParam }: WaterBmpViewProps) {
  const isId = lang === 'id';
  const [subTab, setSubTab] = useState<SubTab>('overview');
  const [checkedTasks, setCheckedTasks] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CHECKLIST_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CHECKLIST_KEY, JSON.stringify(checkedTasks));
    } catch {
      // ignore storage errors in restricted iframes
    }
  }, [checkedTasks]);

  const toggleTask = (key: string) => {
    setCheckedTasks((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const wq = results.waterQuality;
  const cyclesCurve = useMemo(() => buildJeaMakeupCyclesCurve(params, results), [params, results]);

  const lsiBadge =
    wq.lsiStatus === 'corrosive'
      ? { label: isId ? 'Korosif' : 'Corrosive', cls: 'bg-sky-50 text-sky-800 border-sky-200' }
      : wq.lsiStatus === 'balanced'
        ? { label: isId ? 'Seimbang' : 'Balanced', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
        : wq.lsiStatus === 'mild_scale'
          ? { label: isId ? 'Kerak Ringan–Sedang' : 'Scale Forming', cls: 'bg-amber-50 text-amber-800 border-amber-200' }
          : { label: isId ? 'Kerak Berat (Ekstrem)' : 'Severe Scaling', cls: 'bg-rose-50 text-rose-800 border-rose-200' };

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header Banner */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                {isId
                  ? 'Kualitas Air, LSI & Panduan Cooling Tower'
                  : 'Water Quality, LSI & Cooling Tower Guide'}
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${
                  wq.overallCompliant
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                {wq.overallCompliant ? (
                  <ShieldCheck className="h-3.5 w-3.5" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5" />
                )}
                {wq.overallCompliant
                  ? isId
                    ? 'Patuh Batas'
                    : 'Compliant'
                  : isId
                    ? 'Pelanggaran Izin / Batas'
                    : 'Limit Exceeded'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {isId
                ? 'Terhubung langsung dengan simulasi COC, Evaporasi, blowdown & suhu'
                : 'Live-linked to active COC, Evaporation, blowdown & temperature'}
            </p>
          </div>
        </div>

        {/* Sub-Navigation */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar rounded-lg border border-slate-200 bg-white p-1">
          {[
            { id: 'overview' as SubTab, icon: Droplets, labelId: 'LSI, CoC & Neraca Air', labelEn: 'LSI, CoC & Water Balance' },
            { id: 'calculator' as SubTab, icon: Calculator, labelId: 'Anti-Biofilm & Anti-Scale', labelEn: 'Anti-Biofilm & Anti-Scale' },
            { id: 'chemicals' as SubTab, icon: FlaskConical, labelId: 'Bahan Kimia & Jadwal Uji', labelEn: 'Chemicals & Monitoring' },
            { id: 'guidance' as SubTab, icon: BookOpen, labelId: 'Panduan BMP & Sampling', labelEn: 'BMP Guidance & Sampling' },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {isId ? tab.labelId : tab.labelEn}
              </button>
            );
          })}
        </div>

        {/* Dynamic Molybdate Prohibition Banner (always visible if active) */}
        {params.useMolybdate && (
          <div className="flex flex-col gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <div className="font-bold">
                  {isId
                    ? 'LARANGAN JEA: Inhibitor Molibdat (Mo) Aktif!'
                    : 'JEA PROHIBITION: Molybdate (Mo) Inhibitor Active!'}
                </div>
                <p className="mt-0.5 text-rose-800">
                  {isId
                    ? `Estimasi beban buangan Mo unit ini: ${wq.moDailyLbs.toFixed(2)} lbs/hari (${wq.moMahlPct.toFixed(1)}% dari MAHL regional 12.3 lbs/hari). Di bawah 40 CFR 503.13, konsentrasi Mo lumpur biosolids tidak boleh melebihi 75 mg/kg — gunakan inhibitor bebas Mo (fosfonat / ortofosfat / sodium silikat / azole).`
                    : `Estimated Mo discharge mass: ${wq.moDailyLbs.toFixed(2)} lbs/day (${wq.moMahlPct.toFixed(1)}% of regional 12.3 lbs/day MAHL). Under 40 CFR 503.13, biosolids Mo ceiling is 75 mg/kg — switch to Mo-free inhibitors (phosphonates / orthophosphates / sodium silicate / azoles).`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateParam('useMolybdate', false)}
              className="shrink-0 rounded-md bg-rose-700 px-3 py-1.5 font-semibold text-white hover:bg-rose-800"
            >
              {isId ? 'Ganti ke Bebas-Mo' : 'Switch to Mo-Free'}
            </button>
          </div>
        )}

        {/* TAB 1: OVERVIEW, LSI & CYCLES */}
        {subTab === 'overview' && (
          <div className="space-y-5">
            {/* KPI Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="text-[11px] text-slate-500">LSI ({isId ? 'Aktual' : 'Live'})</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
                  {wq.lsi >= 0 ? `+${wq.lsi.toFixed(2)}` : wq.lsi.toFixed(2)}
                </div>
                <span className={`mt-1 inline-block rounded border px-1.5 py-0.5 text-[10px] font-medium ${lsiBadge.cls}`}>
                  {lsiBadge.label}
                </span>
                <div className="mt-1 font-mono text-[10px] text-slate-500">
                  RSI {wq.rsi.toFixed(2)} ({wq.rsiStatus === 'balanced' ? (isId ? 'Seimbang' : 'Balanced') : wq.rsiStatus === 'scaling' ? (isId ? 'Kerak' : 'Scaling') : (isId ? 'Korosif' : 'Corrosive')})
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="text-[11px] text-slate-500">pH / pHs</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
                  {wq.effectivePh.toFixed(2)} / {wq.pHs.toFixed(2)}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                  {params.useAcidControl ? (isId ? 'Injeksi Asam ON' : 'Acid Feed ON') : isId ? 'Alami (CoC)' : 'Natural (CoC)'}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="text-[11px] text-slate-500">TDS Sirkulasi</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
                  {wq.tdsPpm.toFixed(0)} ppm
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                  Ca {wq.caPpm.toFixed(0)} · Alk {wq.alkPpm.toFixed(0)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="text-[11px] text-slate-500">CR (B/M) · CoC</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
                  {wq.concentrationRatioCr.toFixed(3)}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                  {params.cyclesOfConc.toFixed(1)}× ({isId ? 'JEA hal. 9' : 'JEA p. 9'})
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="text-[11px] text-slate-500">Makeup / Blowdown</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
                  {wq.makeupGpm.toFixed(0)} / {wq.blowdownGpm.toFixed(1)}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                  US GPM ({results.makeupM3h.toFixed(1)} m³/h)
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="text-[11px] text-slate-500">{isId ? 'Hemat Air vs 2×' : 'Saved vs 2×'}</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-emerald-700">
                  {wq.waterSavedVs2CycPct.toFixed(1)}%
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                  {wq.waterSavedVs2CycM3h.toFixed(1)} m³/h
                </div>
              </div>
            </div>

            {/* Interactive Controls Panel */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  {isId ? 'Parameter Kimia Air Makeup & Pengendalian (Sinkron Simulasi)' : 'Makeup Water Chemistry & Control Parameters (Live Synced)'}
                </h3>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={params.useAcidControl}
                      onChange={(e) => onUpdateParam('useAcidControl', e.target.checked)}
                      className="rounded border-slate-300 accent-sky-600"
                    />
                    {isId ? 'Kontrol pH Asam Sulfat' : 'Acid pH Control'}
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Cycles of Concentration</span>
                    <span className="font-mono font-semibold tabular-nums">{params.cyclesOfConc.toFixed(1)}×</span>
                  </div>
                  <input type="range" className="cad-slider" min={2} max={8} step={0.5} value={params.cyclesOfConc} onChange={(e) => onUpdateParam('cyclesOfConc', +e.target.value)} />
                </label>
                <label className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Makeup Calcium (CaCO₃)</span>
                    <span className="font-mono font-semibold tabular-nums">{params.makeupCaPpm} ppm</span>
                  </div>
                  <input type="range" className="cad-slider" min={30} max={300} step={5} value={params.makeupCaPpm} onChange={(e) => onUpdateParam('makeupCaPpm', +e.target.value)} />
                </label>
                <label className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Makeup M-Alkalinity</span>
                    <span className="font-mono font-semibold tabular-nums">{params.makeupAlkPpm} ppm</span>
                  </div>
                  <input type="range" className="cad-slider" min={20} max={250} step={5} value={params.makeupAlkPpm} onChange={(e) => onUpdateParam('makeupAlkPpm', +e.target.value)} />
                </label>
                <label className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Makeup TDS</span>
                    <span className="font-mono font-semibold tabular-nums">{params.makeupTdsPpm} ppm</span>
                  </div>
                  <input type="range" className="cad-slider" min={100} max={1200} step={25} value={params.makeupTdsPpm} onChange={(e) => onUpdateParam('makeupTdsPpm', +e.target.value)} />
                </label>
                <label className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Makeup pH</span>
                    <span className="font-mono font-semibold tabular-nums">{params.makeupPh.toFixed(1)} SU</span>
                  </div>
                  <input type="range" className="cad-slider" min={6.2} max={8.6} step={0.1} value={params.makeupPh} onChange={(e) => onUpdateParam('makeupPh', +e.target.value)} />
                </label>
                <label className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Makeup Sulfate (SO₄)</span>
                    <span className="font-mono font-semibold tabular-nums">{params.makeupSulfatePpm} ppm</span>
                  </div>
                  <input type="range" className="cad-slider" min={10} max={300} step={5} value={params.makeupSulfatePpm} onChange={(e) => onUpdateParam('makeupSulfatePpm', +e.target.value)} />
                </label>
                <label className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Makeup Silica (SiO₂)</span>
                    <span className="font-mono font-semibold tabular-nums">{params.makeupSilicaPpm} ppm</span>
                  </div>
                  <input type="range" className="cad-slider" min={5} max={80} step={5} value={params.makeupSilicaPpm} onChange={(e) => onUpdateParam('makeupSilicaPpm', +e.target.value)} />
                </label>
                {params.useAcidControl ? (
                  <label className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-sky-700 font-medium">{isId ? 'Target pH Asam' : 'Acid Target pH'}</span>
                      <span className="font-mono font-semibold tabular-nums">{params.targetPhAcid.toFixed(1)} SU</span>
                    </div>
                    <input type="range" className="cad-slider" min={6.0} max={8.2} step={0.1} value={params.targetPhAcid} onChange={(e) => onUpdateParam('targetPhAcid', +e.target.value)} />
                  </label>
                ) : (
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateParam('makeupCaPpm', 150);
                        onUpdateParam('makeupSulfatePpm', 130);
                        onUpdateParam('makeupAlkPpm', 110);
                        onUpdateParam('makeupSilicaPpm', 30);
                        onUpdateParam('makeupTdsPpm', 500);
                        onUpdateParam('makeupPh', 7.8);
                      }}
                      className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      {isId ? 'Muat Profil Air (Tabel 3)' : 'Reset to Table 3 Makeup'}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  {isId ? 'Kebutuhan Makeup & Blowdown vs Siklus' : 'Makeup & Blowdown Requirement vs Cycles'}
                </h3>
                <p className="mb-3 text-[11px] text-slate-500">
                  {isId
                    ? `Aliran sirkulasi aktif ${params.waterFlowM3h} m³/h (ΔT ${results.rangeC.toFixed(1)}°C) — satuan US GPM`
                    : `Live circulating flow ${params.waterFlowM3h} m³/h (ΔT ${results.rangeC.toFixed(1)}°C) — US GPM`}
                </p>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={cyclesCurve} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="coc" tick={{ fontSize: 11 }} label={{ value: 'Cycles (CoC)', position: 'insideBottom', offset: -2, fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} unit=" gpm" />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <ReferenceLine x={params.cyclesOfConc} stroke="#0f172a" strokeDasharray="4 4" label={{ value: 'Active', position: 'top', fontSize: 10 }} />
                      <Line type="monotone" dataKey="makeupGpm" name="Makeup (GPM)" stroke="#0f172a" strokeWidth={2.4} dot={{ r: 2.5 }} />
                      <Line type="monotone" dataKey="blowGpm" name="Blowdown (GPM)" stroke="#f59e0b" strokeWidth={2.2} dot={{ r: 2.5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  {isId ? 'Profil Indeks Langelier (LSI) vs Siklus Konsentrasi' : 'Langelier Saturation Index (LSI) vs Cycles'}
                </h3>
                <p className="mb-3 text-[11px] text-slate-500">
                  {isId ? 'LSI < 0: korosif · LSI > 0: pembentuk kerak CaCO₃' : 'LSI < 0: corrosive · LSI > 0: CaCO₃ scale-forming'}
                </p>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={cyclesCurve} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="coc" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                      <ReferenceLine y={0} stroke="#0f172a" />
                      <ReferenceLine y={2.0} stroke="#dc2626" strokeDasharray="4 4" label={{ value: 'Severe Scale', position: 'insideTopRight', fontSize: 10, fill: '#dc2626' }} />
                      <Bar dataKey="lsi" name="LSI" fill="#0284c7" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Tables Row: JEA Table 3 + Table 4 */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {isId ? 'Tabel 3: Estimasi Kualitas Air vs Live Sim' : 'Table 3 Benchmark vs Live Simulation'}
                  </h3>
                  <MathTex tex="\mathrm{LSI}=\mathrm{pH}-\mathrm{pH}_s" className="text-xs text-slate-700" />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[440px] text-left text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-2 font-medium">{isId ? 'Parameter' : 'Parameter'}</th>
                        {JEA_TABLE3_BENCHMARK.columns.map((c) => (
                          <th key={c} className="py-2 px-2 text-right font-medium">{c}</th>
                        ))}
                        <th className="py-2 pl-2 text-right font-bold text-sky-700">Live ({params.cyclesOfConc.toFixed(1)}×)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {[
                        { label: 'Calcium (ppm)', vals: JEA_TABLE3_BENCHMARK.rows[0].vals, live: wq.caPpm.toFixed(0) },
                        { label: 'Sulfate (ppm)', vals: JEA_TABLE3_BENCHMARK.rows[1].vals, live: wq.sulfatePpm.toFixed(0) },
                        { label: 'M Alkalinity (ppm)', vals: JEA_TABLE3_BENCHMARK.rows[2].vals, live: wq.alkPpm.toFixed(0) },
                        { label: 'Silica (ppm)', vals: JEA_TABLE3_BENCHMARK.rows[3].vals, live: wq.silicaPpm.toFixed(0) },
                        { label: 'TDS (ppm)', vals: JEA_TABLE3_BENCHMARK.rows[4].vals, live: wq.tdsPpm.toFixed(0) },
                        { label: 'pH (SU)', vals: JEA_TABLE3_BENCHMARK.rows[5].vals, live: wq.effectivePh.toFixed(2) },
                        { label: 'LSI', vals: JEA_TABLE3_BENCHMARK.rows[6].vals, live: wq.lsi.toFixed(2) },
                        { label: 'pHs (SU)', vals: JEA_TABLE3_BENCHMARK.rows[7].vals, live: wq.pHs.toFixed(2) },
                      ].map((row) => (
                        <tr key={row.label}>
                          <td className="py-1.5 pr-2 font-sans font-medium text-slate-700">{row.label}</td>
                          {row.vals.map((v, i) => (
                            <td key={i} className="py-1.5 px-2 text-right text-slate-600">{v}</td>
                          ))}
                          <td className="py-1.5 pl-2 text-right font-bold text-sky-800">{row.live}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="mb-1 text-sm font-semibold text-slate-900">
                  {isId ? 'Tabel 4: Referensi Makeup (1000 gpm, ΔT=10°F)' : 'Table 4: Makeup Reference (1000 gpm, ΔT=10°F)'}
                </h3>
                <p className="mb-2 text-[11px] text-slate-500">
                  {isId
                    ? 'Nilai benchmark (evaporasi tetap 10 gpm).'
                    : 'Reference values (constant 10 gpm evaporation).'}
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-2 font-medium">{isId ? 'Metrik (GPM)' : 'Metric (GPM)'}</th>
                        {JEA_TABLE4_MAKEUP_BENCHMARK.map((b) => (
                          <th key={b.cycles} className="py-2 px-2 text-right font-medium">{b.cycles} cyc</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      <tr>
                        <td className="py-2 pr-2 font-sans font-medium text-slate-700">Blowdown</td>
                        {JEA_TABLE4_MAKEUP_BENCHMARK.map((b) => (
                          <td key={b.cycles} className="py-2 px-2 text-right">{b.blowdownGpm.toFixed(1)}</td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2 pr-2 font-sans font-medium text-slate-700">Makeup</td>
                        {JEA_TABLE4_MAKEUP_BENCHMARK.map((b) => (
                          <td key={b.cycles} className="py-2 px-2 text-right font-semibold text-slate-900">{b.makeupGpm.toFixed(1)}</td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2 pr-2 font-sans font-medium text-slate-700">Evaporation</td>
                        {JEA_TABLE4_MAKEUP_BENCHMARK.map((b) => (
                          <td key={b.cycles} className="py-2 px-2 text-right text-sky-700">{b.evapGpm.toFixed(1)}</td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div className="mt-4 rounded-md bg-slate-50 p-3 text-[11px] text-slate-600">
                  <div className="font-semibold text-slate-800">
                    {isId ? 'Catatan Konversi Rumus PDF (hal. 9):' : 'PDF Formula Note (p. 9):'}
                  </div>
                  <p className="mt-1">
                    {isId
                      ? 'Manual mendefinisikan CR = Blowdown / Makeup (mis. 5 gpm / 15 gpm = 0.333 pada 3 siklus). Secara praktis industri, Siklus Konsentrasi (CoC) = Makeup / Blowdown ≈ 3.0×.'
                      : 'The manual defines CR = Blowdown / Makeup (e.g., 5 / 15 = 0.333 at 3 cycles), while standard industry Cycles of Concentration (CoC) = Makeup / Blowdown ≈ 3.0×.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ANTI-MICROBIAL / BIOFILM & ANTI-SCALE CALCULATOR */}
        {subTab === 'calculator' && (
          <WaterTreatmentCalc lang={lang} params={params} results={results} />
        )}

        {/* TAB 3: CONDITIONING CHEMICALS & MONITORING */}
        {subTab === 'chemicals' && (
          <div className="space-y-5">
            {/* Active Biocide Program Selector */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {isId ? 'Program Biosida Aktif Unit' : 'Active Unit Biocide Program'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isId
                      ? 'Selalu kunci (lock out) kontroler blowdown otomatis saat dosis slug biosida non-oksidator berlangsung.'
                      : 'Always lock out automatic blowdown controllers during non-oxidizing biocide slug doses.'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'chlorine' as const, label: 'Chlorine (≤0.5 mg/L)' },
                    { id: 'bromine' as const, label: 'Bromine (≤0.2 mg/L)' },
                    { id: 'isothiazolin' as const, label: 'Isothiazolin (Cu²⁺)' },
                    { id: 'quat' as const, label: 'Quaternary Amines' },
                    { id: 'ozone' as const, label: 'On-Site Ozone (O₃)' },
                  ].map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onUpdateParam('biocideProgram', b.id)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        params.biocideProgram === b.id
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
              {params.biocideProgram === 'isothiazolin' && params.jeaDistrict === 'II' && (
                <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900">
                  <strong>{isId ? 'Peringatan District II:' : 'District II Permit Alert:'}</strong>{' '}
                  {isId
                    ? 'Isothiazolin mengandung tembaga pada level ppm — di JEA District II wajib memiliki izin pembuangan industri (904-665-8300).'
                    : 'Isothiazolin contains copper at ppm levels — District II facilities require an industrial user discharge permit (904-665-8300).'}
                </div>
              )}
            </div>

            {/* Table 1 Conditioning Chemicals */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="mb-3 text-sm font-semibold text-slate-900">
                {isId ? 'Tabel 1: Bahan Kimia Kondisioning Air Cooling Tower' : 'Table 1: Conditioning Chemicals'}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">{isId ? 'Bahan Kimia' : 'Conditioning Chemical'}</th>
                      <th className="py-2 pr-3 font-medium">{isId ? 'Fungsi' : 'Use'}</th>
                      <th className="py-2 pr-3 font-medium">{isId ? 'Aplikasi' : 'Application'}</th>
                      <th className="py-2 pr-3 font-medium">{isId ? 'Batas Maks. Anjuran' : 'Rec. Max Conc.'}</th>
                      <th className="py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {CONDITIONING_CHEMICALS.map((chem) => (
                      <tr key={chem.id} className={chem.status === 'prohibited' ? 'bg-rose-50/70' : ''}>
                        <td className="py-2.5 pr-3 align-top">
                          <div className="font-semibold text-slate-900">{isId ? chem.nameId : chem.nameEn}</div>
                          {(chem.noteId || chem.noteEn) && (
                            <div className="mt-1 text-[11px] text-slate-600">{isId ? chem.noteId : chem.noteEn}</div>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 align-top text-slate-700">{isId ? chem.useId : chem.useEn}</td>
                        <td className="py-2.5 pr-3 align-top text-slate-700">{isId ? chem.applicationId : chem.applicationEn}</td>
                        <td className="py-2.5 pr-3 align-top font-mono text-slate-800">{chem.maxConc}</td>
                        <td className="py-2.5 align-top">
                          {chem.status === 'prohibited' ? (
                            <span className="inline-block rounded border border-rose-300 bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                              {isId ? 'DILARANG' : 'PROHIBITED'}
                            </span>
                          ) : chem.status === 'permit_note' ? (
                            <span className="inline-block rounded border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              {isId ? 'CEK IZIN' : 'PERMIT CHECK'}
                            </span>
                          ) : (
                            <span className="inline-block rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              {isId ? 'DIIZINKAN' : 'ALLOWED'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Table 2 Interactive Monitoring Checklist */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-slate-700" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    {isId ? 'Tabel 2: Jadwal Pemantauan Minimum (Checklist Interaktif)' : 'Table 2: Recommended Minimum Monitoring Schedule'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckedTasks({})}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-900"
                >
                  {isId ? 'Reset Checklist' : 'Reset Checklist'}
                </button>
              </div>
              <div className="space-y-3">
                {MONITORING_SCHEDULE.map((grp, gi) => (
                  <div key={grp.freqEn} className="rounded-md border border-slate-200 bg-slate-50/60 p-3">
                    <div className="mb-2 text-xs font-bold text-slate-900">{isId ? grp.freqId : grp.freqEn}</div>
                    <div className="space-y-1.5">
                      {(isId ? grp.tasksId : grp.tasksEn).map((task, ti) => {
                        const key = `g${gi}_t${ti}`;
                        const done = !!checkedTasks[key];
                        return (
                          <label key={key} className="flex cursor-pointer items-start gap-2 text-xs text-slate-700">
                            <input
                              type="checkbox"
                              checked={done}
                              onChange={() => toggleTask(key)}
                              className="mt-0.5 rounded border-slate-300 accent-emerald-600"
                            />
                            <span className={done ? 'line-through text-slate-400' : ''}>{task}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: BMP GUIDANCE, ALTERNATIVES, CONSERVATION & SAMPLING */}
        {subTab === 'guidance' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {BMP_GUIDANCE_CARDS.map((card) => (
                <section key={card.id} className="rounded-lg border border-slate-200 bg-white p-4">
                  <h3 className="mb-2.5 text-sm font-bold text-slate-900">
                    {isId ? card.titleId : card.titleEn}
                  </h3>
                  <ul className="space-y-1.5 pl-4 text-xs text-slate-700 list-disc leading-relaxed">
                    {(isId ? card.itemsId : card.itemsEn).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>

            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="mb-2 text-sm font-bold text-slate-900">
                {isId ? 'Kontak & Rujukan Resmi Dokumen Sumber' : 'Official Contact & Source Document References'}
              </h3>
              <div className="space-y-2 text-xs text-slate-700">
                {JEA_RESOURCES.map((res) => (
                  <div key={res.label} className="flex flex-col justify-between gap-1 border-b border-slate-100 pb-1.5 last:border-b-0 sm:flex-row sm:items-center">
                    <span className="font-medium text-slate-800">{res.label}</span>
                    <span className="font-mono text-[11px] text-slate-500">{res.detail}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
