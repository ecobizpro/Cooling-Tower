import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Download,
  Play,
  Printer,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DEFAULT_SOLVER_OPTIONS,
  STAGE_LABELS,
  runRecursiveSolver,
  type SolverOptions,
} from '../engine/recursiveSystems';
import type { Lang, SimParams, TabId } from '../types/engineering';
import { MST_WATERMARK_TEXT } from '../utils/watermark';

interface RecursiveSolverViewProps {
  lang: Lang;
  params: SimParams;
  onApplyParams: (patch: Partial<SimParams>) => void;
  onJumpTab: (tab: TabId) => void;
}

export function RecursiveSolverView({
  lang,
  params,
  onApplyParams,
  onJumpTab,
}: RecursiveSolverViewProps) {
  const isId = lang === 'id';
  const [options, setOptions] = useState<SolverOptions>(DEFAULT_SOLVER_OPTIONS);
  const [solveNonce, setSolveNonce] = useState(0);

  const solved = useMemo(
    () => runRecursiveSolver(params, options),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [params, options, solveNonce],
  );

  const statusMeta =
    solved.status === 'already_optimal'
      ? {
          labelId: 'SUDAH OPTIMAL',
          labelEn: 'ALREADY OPTIMAL',
          cls: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        }
      : solved.status === 'converged'
        ? {
            labelId: 'KONVERGEN PENUH',
            labelEn: 'CONVERGED',
            cls: 'border-emerald-200 bg-emerald-50 text-emerald-800',
          }
        : solved.status === 'max_depth'
          ? {
              labelId: 'BATAS ITERASI',
              labelEn: 'MAX DEPTH',
              cls: 'border-amber-200 bg-amber-50 text-amber-900',
            }
          : {
              labelId: 'MENINGKAT (OPTIMAL LOKAL)',
              labelEn: 'IMPROVED',
              cls: 'border-sky-200 bg-sky-50 text-sky-900',
            };

  const chartData = solved.trace.map((step) => ({
    step: `D${step.depth}`,
    score: step.auditScore,
    issues: step.failCount + step.warnCount,
    cap: +step.capabilityPct.toFixed(1),
  }));

  const compareRows = [
    {
      label: isId ? 'Skor Audit Rekursif' : 'Recursive Audit Score',
      before: `${solved.initialAudit.overallScore}%`,
      after: `${solved.finalAudit.overallScore}%`,
      delta: `${solved.finalAudit.overallScore - solved.initialAudit.overallScore >= 0 ? '+' : ''}${solved.finalAudit.overallScore - solved.initialAudit.overallScore}%`,
      improved: solved.finalAudit.overallScore >= solved.initialAudit.overallScore,
    },
    {
      label: isId ? 'Capability Termal' : 'Thermal Capability',
      before: `${solved.initialResults.capabilityPct.toFixed(1)}%`,
      after: `${solved.finalResults.capabilityPct.toFixed(1)}%`,
      delta: `${(solved.finalResults.capabilityPct - solved.initialResults.capabilityPct) >= 0 ? '+' : ''}${(solved.finalResults.capabilityPct - solved.initialResults.capabilityPct).toFixed(1)}%`,
      improved: solved.finalResults.capabilityPct >= options.targetCapabilityPct,
    },
    {
      label: 'Min FEA FoS',
      before: `${solved.initialResults.minFos.toFixed(2)}×`,
      after: `${solved.finalResults.minFos.toFixed(2)}×`,
      delta: `${(solved.finalResults.minFos - solved.initialResults.minFos) >= 0 ? '+' : ''}${(solved.finalResults.minFos - solved.initialResults.minFos).toFixed(2)}×`,
      improved: solved.finalResults.minFos >= options.minFos,
    },
    {
      label: `SPL @ ${params.observerDistM} m`,
      before: `${solved.initialResults.splAtObserverDba.toFixed(1)} dBA`,
      after: `${solved.finalResults.splAtObserverDba.toFixed(1)} dBA`,
      delta: `${(solved.finalResults.splAtObserverDba - solved.initialResults.splAtObserverDba) >= 0 ? '+' : ''}${(solved.finalResults.splAtObserverDba - solved.initialResults.splAtObserverDba).toFixed(1)} dBA`,
      improved: solved.finalResults.splAtObserverDba <= options.maxSplDba,
    },
    {
      label: 'Fan Tip Speed',
      before: `${solved.initialResults.tipSpeedMs.toFixed(1)} m/s`,
      after: `${solved.finalResults.tipSpeedMs.toFixed(1)} m/s`,
      delta: `${(solved.finalResults.tipSpeedMs - solved.initialResults.tipSpeedMs) >= 0 ? '+' : ''}${(solved.finalResults.tipSpeedMs - solved.initialResults.tipSpeedMs).toFixed(1)}`,
      improved: solved.finalResults.tipSpeedMs <= options.maxTipSpeedMs,
    },
    {
      label: 'LSI (Water Chemistry)',
      before: `${solved.initialResults.waterQuality.lsi.toFixed(2)}`,
      after: `${solved.finalResults.waterQuality.lsi.toFixed(2)}`,
      delta: `${(solved.finalResults.waterQuality.lsi - solved.initialResults.waterQuality.lsi) >= 0 ? '+' : ''}${(solved.finalResults.waterQuality.lsi - solved.initialResults.waterQuality.lsi).toFixed(2)}`,
      improved:
        solved.finalResults.waterQuality.lsi >= -0.5 &&
        solved.finalResults.waterQuality.lsi <= 1.2,
    },
    {
      label: isId ? 'Daya Motor Fan' : 'Fan Motor Power',
      before: `${solved.initialResults.motorPowerKw.toFixed(1)} kW`,
      after: `${solved.finalResults.motorPowerKw.toFixed(1)} kW`,
      delta: `${(solved.finalResults.motorPowerKw - solved.initialResults.motorPowerKw) >= 0 ? '+' : ''}${(solved.finalResults.motorPowerKw - solved.initialResults.motorPowerKw).toFixed(1)} kW`,
      improved: solved.finalResults.motorPowerKw <= solved.initialResults.motorPowerKw + 0.1,
    },
    {
      label: isId ? 'Makeup Water' : 'Makeup Water',
      before: `${solved.initialResults.makeupM3h.toFixed(2)} m³/h`,
      after: `${solved.finalResults.makeupM3h.toFixed(2)} m³/h`,
      delta: `${(solved.finalResults.makeupM3h - solved.initialResults.makeupM3h) >= 0 ? '+' : ''}${(solved.finalResults.makeupM3h - solved.initialResults.makeupM3h).toFixed(2)}`,
      improved: true,
    },
  ];

  const handleExportCsv = () => {
    const esc = (s: string) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const rows = [
      [
        esc('ITERATION'),
        esc('DEPTH'),
        esc('RULE'),
        esc('PARAM'),
        esc('BEFORE'),
        esc('AFTER'),
        esc('AUDIT_SCORE'),
        esc('CAP_PCT'),
        esc('MIN_FOS'),
        esc('SPL_DBA'),
        esc('LSI'),
        esc('POWER_KW'),
        esc('REASON'),
      ].join(','),
      ...solved.trace.map((t) =>
        [
          esc(String(t.iteration)),
          esc(String(t.depth)),
          esc(t.ruleCode),
          esc(t.paramLabel),
          esc(t.beforeVal),
          esc(t.afterVal),
          esc(`${t.auditScore}%`),
          esc(`${t.capabilityPct.toFixed(1)}%`),
          esc(`${t.minFos.toFixed(2)}`),
          esc(`${t.splDba.toFixed(1)}`),
          esc(`${t.lsi.toFixed(2)}`),
          esc(`${t.motorPowerKw.toFixed(1)}`),
          esc(isId ? t.reasonId : t.reasonEn),
        ].join(','),
      ),
      '',
      `${esc('SOURCE')},${esc(MST_WATERMARK_TEXT)}`,
    ];
    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CoolWorks_Recursive_Solver_Trace_${params.seriesModelId ?? 'XF'}_${lang.toUpperCase()}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-3 sm:p-5">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* Header */}
        <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="h-5 w-5 shrink-0 text-sky-700" />
                <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  {isId
                    ? 'Recursive Solver System Komprehensif'
                    : 'Comprehensive Recursive Solver System'}
                </h2>
                <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${statusMeta.cls}`}>
                  {isId ? statusMeta.labelId : statusMeta.labelEn}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {isId
                  ? 'Solver loop-tertutup deterministik yang mengoptimalkan parameter desain, Thermo, CFD, FEA, akustik, dan kimia air secara rekursif hingga seluruh kendala konvergen, lalu memetakan antrean tindakan perakitan & dokumentasi.'
                  : 'Deterministic closed-loop recursive solver that iteratively tunes design, Thermo, CFD, FEA, noise, and water chemistry parameters until constraints converge, alongside remaining field/docs actions.'}
              </p>
            </div>

            <div className="no-print flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSolveNonce((n) => n + 1)}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Play className="h-3.5 w-3.5" />
                {isId ? 'Hitung Ulang' : 'Re-Solve'}
              </button>
              <button
                type="button"
                disabled={solved.diffs.length === 0}
                onClick={() => onApplyParams(solved.patch)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  solved.diffs.length > 0
                    ? 'bg-sky-700 text-white hover:bg-sky-800'
                    : 'cursor-not-allowed bg-slate-200 text-slate-500'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
                {isId
                  ? `Terapkan Solusi (${solved.diffs.length})`
                  : `Apply Patch (${solved.diffs.length})`}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" />
                {isId ? 'Cetak' : 'Print'}
              </button>
            </div>
          </div>

          {/* Target Sliders & Allowed Levers */}
          <div className="no-print mt-4 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 lg:grid-cols-2">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Target Capability</span>
                  <span className="font-mono font-semibold tabular-nums">{options.targetCapabilityPct}%</span>
                </div>
                <input
                  type="range"
                  className="cad-slider"
                  min={90}
                  max={115}
                  step={1}
                  value={options.targetCapabilityPct}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, targetCapabilityPct: +e.target.value }))
                  }
                />
              </label>

              <label className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Min FEA FoS</span>
                  <span className="font-mono font-semibold tabular-nums">{options.minFos.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  className="cad-slider"
                  min={1.4}
                  max={3.0}
                  step={0.1}
                  value={options.minFos}
                  onChange={(e) => setOptions((o) => ({ ...o, minFos: +e.target.value }))}
                />
              </label>

              <label className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Max SPL</span>
                  <span className="font-mono font-semibold tabular-nums">{options.maxSplDba} dBA</span>
                </div>
                <input
                  type="range"
                  className="cad-slider"
                  min={55}
                  max={82}
                  step={1}
                  value={options.maxSplDba}
                  onChange={(e) => setOptions((o) => ({ ...o, maxSplDba: +e.target.value }))}
                />
              </label>

              <label className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">{isId ? 'Kedalaman Rekursi' : 'Max Recursion'}</span>
                  <span className="font-mono font-semibold tabular-nums">{options.maxDepth}</span>
                </div>
                <input
                  type="range"
                  className="cad-slider"
                  min={2}
                  max={24}
                  step={1}
                  value={options.maxDepth}
                  onChange={(e) => setOptions((o) => ({ ...o, maxDepth: +e.target.value }))}
                />
              </label>
            </div>

            <div className="flex flex-col justify-between gap-2">
              <div className="flex flex-wrap gap-2 text-xs">
                {[
                  { key: 'allowHighEffFill' as const, labelId: 'Upgrade Fill', labelEn: 'Upgrade Fill' },
                  { key: 'allowAcidControl' as const, labelId: 'Kontrol pH Asam', labelEn: 'Acid pH Control' },
                  { key: 'allowBarrierAtten' as const, labelId: 'Peredam Akustik', labelEn: 'Acoustic Barrier' },
                  { key: 'autoDisableMolybdate' as const, labelId: 'Blokir Molybdate', labelEn: 'Block Molybdate' },
                  { key: 'trimExcessVfd' as const, labelId: 'Hemat Daya VFD', labelEn: 'Trim Excess VFD' },
                ].map((opt) => (
                  <label
                    key={opt.key}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-medium transition-colors ${
                      options[opt.key]
                        ? 'border-sky-300 bg-sky-50 text-sky-900'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={options[opt.key]}
                      onChange={(e) =>
                        setOptions((o) => ({ ...o, [opt.key]: e.target.checked }))
                      }
                      className="accent-sky-700"
                    />
                    <span>{isId ? opt.labelId : opt.labelEn}</span>
                  </label>
                ))}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  {solved.iterations} {isId ? 'iterasi rekursif dijalankan' : 'recursive iterations run'}
                </span>
                <button
                  type="button"
                  onClick={() => setOptions(DEFAULT_SOLVER_OPTIONS)}
                  className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
                >
                  <RotateCcw className="h-3 w-3" />
                  {isId ? 'Reset Target' : 'Reset Targets'}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Convergence Chart + Before/After Comparison */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="text-sm font-bold text-slate-900">
              {isId ? 'Kurva Konvergensi Rekursif (Audit Score %)' : 'Recursive Convergence Curve (Audit Score %)'}
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {isId
                ? 'Peningkatan skor audit & penurunan jumlah pelanggaran dari D0 (awal) ke iterasi akhir.'
                : 'Audit score lift and issue count across recursion depth D0 to convergence.'}
            </p>
            <div className="mt-3 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="step" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      fontSize: 11,
                      borderRadius: 8,
                      borderColor: '#cbd5e1',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name={isId ? 'Skor Audit (%)' : 'Audit Score (%)'}
                    stroke="#0284c7"
                    strokeWidth={2.2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="issues"
                    name={isId ? 'Warn + Fail' : 'Warn + Fail'}
                    stroke="#be123c"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    dot={{ r: 2.5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="text-sm font-bold text-slate-900">
                {isId ? 'Perbandingan Sebelum vs Sesudah Solver' : 'Before vs After Solver Comparison'}
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="px-4 py-2">{isId ? 'Metrik' : 'Metric'}</th>
                    <th className="px-3 py-2 text-right">{isId ? 'Awal' : 'Before'}</th>
                    <th className="px-3 py-2 text-right">{isId ? 'Hasil' : 'After'}</th>
                    <th className="px-4 py-2 text-right">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px] tabular-nums">
                  {compareRows.map((row) => (
                    <tr key={row.label} className="hover:bg-slate-50">
                      <td className="px-4 py-2 font-sans text-xs font-medium text-slate-800">
                        {row.label}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-500">{row.before}</td>
                      <td className="px-3 py-2 text-right font-bold text-slate-900">{row.after}</td>
                      <td
                        className={`px-4 py-2 text-right font-semibold ${
                          row.improved ? 'text-emerald-700' : 'text-amber-800'
                        }`}
                      >
                        {row.delta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Recommended Parameter Patch */}
        {solved.diffs.length > 0 && (
          <section className="rounded-lg border border-sky-200 bg-sky-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-sky-950">
                {isId
                  ? `Rekomendasi Perubahan Parameter (${solved.diffs.length} variabel)`
                  : `Recommended Parameter Patch (${solved.diffs.length} variables)`}
              </h3>
              <button
                type="button"
                onClick={() => onApplyParams(solved.patch)}
                className="no-print inline-flex items-center gap-1.5 rounded-md bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800"
              >
                <Check className="h-3.5 w-3.5" />
                {isId ? 'Terapkan ke Simulasi 3D' : 'Apply to 3D Simulation'}
              </button>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {solved.diffs.map((d) => (
                <div
                  key={d.key}
                  className="flex items-center justify-between gap-2 rounded-md border border-sky-200 bg-white px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-slate-800">
                    {isId ? d.labelId : d.labelEn}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                    <span className="text-slate-500">{d.before}</span>
                    <ArrowRight className="h-3 w-3 text-sky-600" />
                    <span className="font-bold text-sky-800">{d.after}</span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Full Recursion Trace Table */}
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3">
            <h3 className="text-sm font-bold text-slate-900">
              {isId
                ? 'Jejak Iterasi Solver Rekursif (Step-by-Step Trace)'
                : 'Recursive Solver Iteration Trace'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="px-3 py-2">Depth</th>
                  <th className="px-3 py-2">Rule</th>
                  <th className="px-3 py-2">{isId ? 'Perubahan' : 'Change'}</th>
                  <th className="px-3 py-2">{isId ? 'Alasan Rekursi' : 'Rationale'}</th>
                  <th className="px-3 py-2 text-right">Cap %</th>
                  <th className="px-3 py-2 text-right">FoS</th>
                  <th className="px-3 py-2 text-right">SPL</th>
                  <th className="px-3 py-2 text-right">LSI</th>
                  <th className="px-3 py-2 text-right">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {solved.trace.map((t) => (
                  <tr key={t.iteration} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono text-[11px] font-bold text-slate-700">
                      D{t.depth}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] font-semibold text-sky-700">
                      {t.ruleCode}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-800 whitespace-nowrap">
                      {t.paramKey === 'none'
                        ? 'Baseline'
                        : `${t.paramLabel}: ${t.beforeVal} → ${t.afterVal}`}
                    </td>
                    <td className="px-3 py-2 text-[11.5px] text-slate-600">
                      {isId ? t.reasonId : t.reasonEn}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-[11px] tabular-nums">
                      {t.capabilityPct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-[11px] tabular-nums">
                      {t.minFos.toFixed(2)}×
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-[11px] tabular-nums">
                      {t.splDba.toFixed(1)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-[11px] tabular-nums">
                      {t.lsi.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-[11px] font-bold tabular-nums text-slate-900">
                      {t.auditScore}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Remaining Manual Field / Docs Actions */}
        {solved.manualActions.length > 0 && (
          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {isId
                    ? 'Antrean Tindakan Manual (Perakitan, Commissioning & Dokumentasi)'
                    : 'Remaining Field & Documentation Actions'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {isId
                    ? 'Tahapan fisik & tanda tangan dokumen yang tidak bisa dioptimalkan otomatis oleh slider fisika.'
                    : 'Physical site checks & document sign-offs requiring human verification in BPMN Workflow.'}
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-slate-700">
                {solved.manualActions.length} {isId ? 'item' : 'items'}
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {solved.manualActions.map((act) => (
                <div
                  key={act.code}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2">
                      <span className="font-mono text-[10.5px] font-bold text-slate-500">
                        {act.code}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {isId ? act.titleId : act.titleEn}
                      </span>
                      <span className="text-[10.5px] text-slate-400">
                        · {isId ? STAGE_LABELS[act.stage].id : STAGE_LABELS[act.stage].en}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {isId ? act.detailId : act.detailEn}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpTab(act.targetTab)}
                    className="no-print inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-900"
                  >
                    <span>{isId ? 'Buka BPMN' : 'Open BPMN'}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        <p className="pb-2 text-center text-[10.5px] text-slate-500">
          {MST_WATERMARK_TEXT} · Comprehensive Recursive Solver System
        </p>
      </div>
    </div>
  );
}
