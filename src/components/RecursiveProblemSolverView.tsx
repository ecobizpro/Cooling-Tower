import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  FlaskConical,
  Layers,
  Play,
  Printer,
  Repeat2,
  RotateCcw,
  SlidersHorizontal,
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
  buildRecursiveProblemTree,
  runRecursiveAudit,
  runRecursiveSolver,
  type ProblemNode,
  type SolverOptions,
} from '../engine/recursiveSystems';
import type {
  DesignRevisionEntry,
  Lang,
  SimParams,
  SimResults,
  TabId,
} from '../types/engineering';
import { MST_WATERMARK_TEXT } from '../utils/watermark';

interface RecursiveProblemSolverViewProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
  revisionLog: DesignRevisionEntry[];
  onApplyParams: (patch: Partial<SimParams>) => void;
  onLoadProblemCase: (patch: Partial<SimParams>, caseLabel: string) => void;
  onResetDesign: () => void;
  onJumpTab: (tab: TabId) => void;
}

interface FailureCasePreset {
  id: string;
  labelId: string;
  labelEn: string;
  descId: string;
  descEn: string;
  patch: Partial<SimParams>;
}

const FAILURE_CASES: FailureCasePreset[] = [
  {
    id: 'overheat',
    labelId: 'Overheat / Defisit Termal',
    labelEn: 'Thermal Deficit / Overheat',
    descId: 'T_hot 42°C, fill 1.30 m, VFD 82%',
    descEn: 'T_hot 42°C, fill 1.30 m, VFD 82%',
    patch: { tHot: 42, fillHeight: 1.3, fillType: 'splash_grid', vfdPercent: 82 },
  },
  {
    id: 'noise',
    labelId: 'Bising Ekstrem > 72 dBA',
    labelEn: 'Excessive Noise > 72 dBA',
    descId: 'VFD 110%, pitch 19°, tanpa barrier',
    descEn: 'VFD 110%, pitch 19°, no barrier',
    patch: { vfdPercent: 110, bladePitchDeg: 19, barrierAttenDb: 0, observerDistM: 10 },
  },
  {
    id: 'scaling',
    labelId: 'Scaling & CoC Kritis',
    labelEn: 'Critical Scaling & High CoC',
    descId: 'CoC 7.5, Ca 260 ppm, tanpa asam',
    descEn: 'CoC 7.5, Ca 260 ppm, acid OFF',
    patch: { cyclesOfConc: 7.5, makeupCaPpm: 260, useAcidControl: false },
  },
  {
    id: 'molybdate',
    labelId: 'Pelanggaran JEA (Molybdate)',
    labelEn: 'JEA Violation (Molybdate)',
    descId: 'Inhibitor molybdate aktif',
    descEn: 'Prohibited molybdate active',
    patch: { useMolybdate: true },
  },
  {
    id: 'structural',
    labelId: 'Beban Angin / Struktur Kritis',
    labelEn: 'Wind Load / Low FoS',
    descId: 'Angin 42 m/s, casing 6 mm',
    descEn: 'Wind 42 m/s, casing 6 mm',
    patch: { windSpeedMs: 42, casingThicknessMm: 6, seismicZone: 0.9 },
  },
];

function collectProblemIds(node: ProblemNode, maxDepth: number, acc: Set<string>) {
  if (node.depth <= maxDepth) acc.add(node.id);
  node.children?.forEach((c) => collectProblemIds(c, maxDepth, acc));
}

function flattenActiveLeaves(node: ProblemNode, out: ProblemNode[]) {
  if (!node.children || node.children.length === 0) {
    if (node.isActive) out.push(node);
    return;
  }
  node.children.forEach((c) => flattenActiveLeaves(c, out));
}

export function RecursiveProblemSolverView({
  lang,
  params,
  results,
  revisionLog,
  onApplyParams,
  onLoadProblemCase,
  onResetDesign,
  onJumpTab,
}: RecursiveProblemSolverViewProps) {
  const isId = lang === 'id';
  const [options, setOptions] = useState<SolverOptions>(DEFAULT_SOLVER_OPTIONS);
  const [onlyActive, setOnlyActive] = useState(true);
  const [showControls, setShowControls] = useState(false);
  const [showTrace, setShowTrace] = useState(true);
  const [selectedProblemId, setSelectedProblemId] = useState<string | null>(null);
  const [solveNonce, setSolveNonce] = useState(0);

  const audit = useMemo(() => runRecursiveAudit(params, results), [params, results]);
  const tree = useMemo(
    () => buildRecursiveProblemTree(params, results, audit),
    [params, results, audit],
  );
  const solved = useMemo(
    () => runRecursiveSolver(params, options),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [params, options, solveNonce],
  );

  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const s = new Set<string>();
    collectProblemIds(tree.root, 3, s);
    return s;
  });

  const activeLeaves = useMemo(() => {
    const list: ProblemNode[] = [];
    flattenActiveLeaves(tree.root, list);
    return list;
  }, [tree.root]);

  const selectedProblem = useMemo(
    () => activeLeaves.find((n) => n.id === selectedProblemId) ?? null,
    [activeLeaves, selectedProblemId],
  );

  const latestRev = revisionLog.length > 0 ? revisionLog[revisionLog.length - 1] : null;
  const activeRevCode = latestRev ? latestRev.revCode : 'REV A';

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filterProblem = (node: ProblemNode): ProblemNode | null => {
    if (onlyActive && !node.isActive) return null;
    if (!node.children || node.children.length === 0) return node;
    const kids = node.children
      .map(filterProblem)
      .filter((c): c is ProblemNode => c !== null);
    if (kids.length > 0) return { ...node, children: kids };
    return onlyActive ? null : { ...node, children: [] };
  };

  const visibleBranches = useMemo(
    () =>
      (tree.root.children ?? [])
        .map(filterProblem)
        .filter((n): n is ProblemNode => n !== null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tree.root.children, onlyActive],
  );

  const chartData = solved.trace.map((step) => ({
    step: `D${step.depth}`,
    score: step.auditScore,
    issues: step.failCount + step.warnCount,
  }));

  const statusMeta =
    solved.status === 'already_optimal'
      ? {
          labelId: 'OPTIMAL',
          labelEn: 'OPTIMAL',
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
              labelId: 'MENINGKAT',
              labelEn: 'IMPROVED',
              cls: 'border-sky-200 bg-sky-50 text-sky-900',
            };

  const kpiCards = [
    {
      label: isId ? 'Skor Audit' : 'Audit Score',
      before: `${solved.initialAudit.overallScore}%`,
      after: `${solved.finalAudit.overallScore}%`,
      ok: solved.finalAudit.overallScore >= 85,
    },
    {
      label: 'Capability',
      before: `${solved.initialResults.capabilityPct.toFixed(1)}%`,
      after: `${solved.finalResults.capabilityPct.toFixed(1)}%`,
      ok: solved.finalResults.capabilityPct >= options.targetCapabilityPct,
    },
    {
      label: 'Min FEA FoS',
      before: `${solved.initialResults.minFos.toFixed(2)}×`,
      after: `${solved.finalResults.minFos.toFixed(2)}×`,
      ok: solved.finalResults.minFos >= options.minFos,
    },
    {
      label: `SPL @${params.observerDistM}m`,
      before: `${solved.initialResults.splAtObserverDba.toFixed(1)}`,
      after: `${solved.finalResults.splAtObserverDba.toFixed(1)} dBA`,
      ok: solved.finalResults.splAtObserverDba <= options.maxSplDba,
    },
    {
      label: 'LSI Air',
      before: solved.initialResults.waterQuality.lsi.toFixed(2),
      after: solved.finalResults.waterQuality.lsi.toFixed(2),
      ok:
        solved.finalResults.waterQuality.lsi >= -0.5 &&
        solved.finalResults.waterQuality.lsi <= 1.2,
    },
    {
      label: isId ? 'Daya Motor' : 'Fan Power',
      before: `${solved.initialResults.motorPowerKw.toFixed(1)}`,
      after: `${solved.finalResults.motorPowerKw.toFixed(1)} kW`,
      ok: solved.finalResults.motorPowerKw <= solved.initialResults.motorPowerKw + 0.1,
    },
  ];

  const handleExportCsv = () => {
    const esc = (s: string) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const rows = [
      [
        esc('SECTION'),
        esc('CODE'),
        esc('STAGE'),
        esc('DETAIL'),
        esc('BEFORE'),
        esc('AFTER'),
        esc('STATUS_OR_SCORE'),
      ].join(','),
      ...activeLeaves.map((n) =>
        [
          esc('PROBLEM'),
          esc(n.code),
          esc(n.stage),
          esc(isId ? n.titleId : n.titleEn),
          esc(n.measured ?? ''),
          esc(n.limit ?? ''),
          esc(n.severity.toUpperCase()),
        ].join(','),
      ),
      ...solved.trace.map((t) =>
        [
          esc('SOLVER_STEP'),
          esc(t.ruleCode),
          esc(t.stage),
          esc(`${t.paramLabel} — ${isId ? t.reasonId : t.reasonEn}`),
          esc(t.beforeVal),
          esc(t.afterVal),
          esc(`${t.auditScore}%`),
        ].join(','),
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CoolWorks_RPS_${params.seriesModelId ?? 'XF'}_${activeRevCode.replace(/\s+/g, '')}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const doesStepMatchSelectedProblem = (reasonText: string, paramKey: string): boolean => {
    if (!selectedProblem) return false;
    const lever = (selectedProblem.solverLever ?? '').toLowerCase();
    const key = paramKey.toLowerCase();
    if (lever && key !== 'none' && lever.includes(key)) return true;
    return (
      selectedProblem.stage !== 'design' &&
      reasonText.toLowerCase().includes(selectedProblem.stage.toLowerCase())
    );
  };

  const renderProblemNode = (node: ProblemNode) => {
    const hasChildren = Boolean(node.children && node.children.length > 0);
    const isOpen = expanded.has(node.id);
    const isSelected = selectedProblemId === node.id;

    const sevIcon =
      node.severity === 'critical' ? (
        <AlertOctagon className="h-3.5 w-3.5 shrink-0 text-rose-600" />
      ) : node.severity === 'warning' ? (
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
      ) : (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
      );

    return (
      <div key={node.id} className={node.depth > 1 ? 'ml-3 border-l border-slate-200 pl-2.5' : ''}>
        <div
          className={`flex items-start gap-1.5 rounded-md border px-2 py-1.5 text-xs transition-colors ${
            isSelected
              ? 'border-sky-500 bg-sky-50'
              : node.severity === 'critical' && !hasChildren
                ? 'border-rose-200/80 bg-rose-50/40 hover:bg-rose-50'
                : node.severity === 'warning' && !hasChildren
                  ? 'border-amber-200/80 bg-amber-50/40 hover:bg-amber-50'
                  : 'border-transparent hover:bg-slate-50'
          }`}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={() => toggleExpand(node.id)}
              className="mt-0.5 shrink-0 text-slate-400 hover:text-slate-700"
              aria-label="Toggle branch"
            >
              {isOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
          ) : (
            <span className="mt-0.5 w-3.5 shrink-0" />
          )}

          {sevIcon}

          <button
            type="button"
            onClick={() => {
              if (hasChildren) toggleExpand(node.id);
              else setSelectedProblemId((curr) => (curr === node.id ? null : node.id));
            }}
            className="min-w-0 flex-1 text-left"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] font-semibold text-slate-500">
                {node.code}
              </span>
              <span className="font-semibold text-slate-900">
                {isId ? node.titleId : node.titleEn}
              </span>
            </div>
            {!hasChildren && (
              <>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                  {isId ? node.symptomId : node.symptomEn}
                </p>
                {(node.measured || node.limit) && (
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[10.5px] tabular-nums text-slate-700">
                    {node.measured && (
                      <span>
                        {isId ? 'Ukur' : 'Now'}: <strong>{node.measured}</strong>
                      </span>
                    )}
                    {node.limit && (
                      <span className="text-slate-500">
                        {isId ? 'Batas' : 'Limit'}: {node.limit}
                      </span>
                    )}
                  </div>
                )}
              </>
            )}
          </button>

          {!hasChildren && node.targetTab && (
            <button
              type="button"
              onClick={() => onJumpTab(node.targetTab!)}
              title={isId ? 'Buka modul terkait' : 'Open related module'}
              className="mt-0.5 shrink-0 rounded p-1 text-slate-400 hover:bg-white hover:text-sky-700"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {hasChildren && isOpen && (
          <div className="mt-1 space-y-1">
            {node.children!.map((child) => renderProblemNode(child))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-3 sm:p-5">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Header + Closed-Loop Pipeline Strip */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:flex-row sm:items-start sm:px-5">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <Repeat2 className="h-5 w-5 shrink-0 text-sky-700" />
                <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  {isId ? 'Recursive Problem Solver' : 'Recursive Problem Solver'}
                </h1>
                <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${statusMeta.cls}`}>
                  {isId ? statusMeta.labelId : statusMeta.labelEn}
                </span>
                <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                  {params.seriesModelId ?? 'XF-250'} · {activeRevCode}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {isId
                  ? 'Pusat diagnosis dan optimasi loop-tertutup: deteksi seluruh kendala desain, multi-fisika, air & dokumentasi, lacak akar masalahnya, jalankan solver rekursif, lalu sinkronkan revisi langsung ke CAD 3D, Katalog, dan Gambar 2D.'
                  : 'Unified closed-loop engineering hub: detect design, physics, water & docs issues, trace root causes, run the recursive solver, and sync revisions directly into 3D CAD, Catalog, and 2D Drawings.'}
              </p>
            </div>

            <div className="no-print flex shrink-0 flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSolveNonce((n) => n + 1)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Play className="h-3.5 w-3.5" />
                {isId ? 'Hitung Ulang' : 'Re-Solve'}
              </button>
              <button
                type="button"
                disabled={solved.diffs.length === 0}
                onClick={() => onApplyParams(solved.patch)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  solved.diffs.length > 0
                    ? 'bg-sky-700 text-white hover:bg-sky-800'
                    : 'cursor-not-allowed bg-slate-200 text-slate-500'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
                {isId
                  ? `Terapkan Solusi (${solved.diffs.length})`
                  : `Apply Solution (${solved.diffs.length})`}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
            </div>
          </div>

          {/* 4-Stage Closed-Loop Pipeline Strip */}
          <div className="grid grid-cols-2 divide-x divide-y divide-slate-200 bg-slate-50/70 text-xs sm:grid-cols-4 sm:divide-y-0">
            <button
              type="button"
              onClick={() => onJumpTab('auditor')}
              className="flex flex-col items-start px-4 py-2.5 text-left hover:bg-white"
            >
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">
                1. Audit Rekursif
              </span>
              <span className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900">
                {audit.overallScore}%
                <span className="ml-1.5 text-[11px] font-medium text-slate-500">
                  ({audit.failCount}F / {audit.warnCount}W)
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => onJumpTab('problem')}
              className="flex flex-col items-start px-4 py-2.5 text-left hover:bg-white"
            >
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">
                2. Pohon Masalah
              </span>
              <span className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900">
                {tree.activeCritical + tree.activeWarning}
                <span className="ml-1.5 text-[11px] font-medium text-rose-700">
                  {tree.activeCritical} {isId ? 'kritis' : 'crit'}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => onJumpTab('solver')}
              className="flex flex-col items-start px-4 py-2.5 text-left hover:bg-white"
            >
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">
                3. Solver Rekursif
              </span>
              <span className="mt-0.5 font-mono text-sm font-bold tabular-nums text-sky-800">
                {solved.iterations} {isId ? 'iterasi' : 'iters'}
                <span className="ml-1.5 text-[11px] font-medium text-slate-500">
                  → {solved.finalAudit.overallScore}%
                </span>
              </span>
            </button>
            <div className="flex flex-col items-start justify-center px-4 py-2.5">
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">
                4. Revisi &amp; Sinkron
              </span>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-bold text-slate-900">{activeRevCode}</span>
                {revisionLog.length > 0 && (
                  <button
                    type="button"
                    onClick={onResetDesign}
                    className="no-print inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-amber-800 hover:underline"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Quick Failure Scenario Injector */}
        <section className="no-print rounded-xl border border-slate-200 bg-white p-3.5 sm:px-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <FlaskConical className="h-3.5 w-3.5 text-sky-700" />
              {isId ? 'Simulasi Uji Kasus Masalah Cepat' : 'Quick Failure Case Injector'}
            </div>
            <span className="text-[11px] text-slate-500">
              {isId
                ? 'Klik satu kasus untuk menguji deteksi akar masalah & optimasi otomatis'
                : 'Click a case to stress-test root-cause diagnosis & auto-solving'}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {FAILURE_CASES.map((fc) => (
              <button
                key={fc.id}
                type="button"
                onClick={() => onLoadProblemCase(fc.patch, isId ? fc.labelId : fc.labelEn)}
                className="flex flex-col items-start rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:border-sky-400 hover:bg-sky-50"
              >
                <span className="text-[11.5px] font-bold text-slate-900">
                  {isId ? fc.labelId : fc.labelEn}
                </span>
                <span className="mt-0.5 text-[10.5px] text-slate-500">
                  {isId ? fc.descId : fc.descEn}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Main 2-Column Split Workbench */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* LEFT: Fault-Tree Problem Diagnosis */}
          <section className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {isId ? 'Diagnosis Akar Masalah' : 'Root-Cause Fault Tree'}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {activeLeaves.length}{' '}
                  {isId ? 'kendala aktif terdeteksi' : 'active issues detected'}
                  {selectedProblem && (
                    <span className="ml-1.5 font-semibold text-sky-700">
                      · {selectedProblem.code}
                    </span>
                  )}
                </p>
              </div>
              <div className="no-print flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setOnlyActive(true)}
                  className={`rounded px-2 py-0.5 ${onlyActive ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
                >
                  {isId ? 'Aktif' : 'Active'}
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyActive(false)}
                  className={`rounded px-2 py-0.5 ${!onlyActive ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
                >
                  {isId ? 'Semua' : 'All'}
                </button>
              </div>
            </div>

            <div className="cad-scroll max-h-[560px] space-y-1.5 overflow-y-auto p-3">
              {visibleBranches.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-8 text-center">
                  <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                  <div className="mt-2 text-sm font-bold text-emerald-900">
                    {isId ? 'Seluruh Kriteria Aman' : 'All Criteria Healthy'}
                  </div>
                  <p className="mt-1 max-w-xs text-xs text-emerald-800/80">
                    {isId
                      ? 'Tidak ada masalah aktif pada parameter saat ini. Coba salah satu kasus uji di atas untuk mensimulasikan gangguan.'
                      : 'No active issues on current parameters. Try a failure case above to test recursive solving.'}
                  </p>
                </div>
              ) : (
                visibleBranches.map((branch) => renderProblemNode(branch))
              )}
            </div>

            {selectedProblem && (
              <div className="border-t border-sky-200 bg-sky-50/70 px-4 py-2.5 text-[11px] text-slate-800">
                <div className="font-bold text-sky-900">
                  {selectedProblem.code} · {isId ? selectedProblem.titleId : selectedProblem.titleEn}
                </div>
                {(selectedProblem.actionId || selectedProblem.actionEn) && (
                  <p className="mt-0.5 text-slate-700">
                    {isId ? selectedProblem.actionId : selectedProblem.actionEn}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* RIGHT: Recursive Solver Controls, Convergence, Patch & Sync */}
          <section className="flex flex-col gap-4 lg:col-span-7">
            {/* Solver Controls (Collapsible to keep viewport clean) */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setShowControls((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-bold text-slate-900 hover:bg-slate-50"
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-sky-700" />
                  {isId ? 'Target & Batasan Solver Rekursif' : 'Solver Targets & Levers'}
                </span>
                <span className="inline-flex items-center gap-2 font-mono text-[10.5px] font-normal text-slate-500">
                  Cap≥{options.targetCapabilityPct}% · FoS≥{options.minFos}× · SPL≤{options.maxSplDba}
                  {showControls ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </span>
              </button>

              {showControls && (
                <div className="border-t border-slate-200 p-4 space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block text-[11px] font-medium text-slate-700">
                      <div className="flex justify-between">
                        <span>Target Capability</span>
                        <span className="font-mono font-bold">{options.targetCapabilityPct}%</span>
                      </div>
                      <input
                        type="range"
                        className="cad-slider mt-1 w-full"
                        min={90}
                        max={115}
                        step={1}
                        value={options.targetCapabilityPct}
                        onChange={(e) =>
                          setOptions((o) => ({ ...o, targetCapabilityPct: +e.target.value }))
                        }
                      />
                    </label>
                    <label className="block text-[11px] font-medium text-slate-700">
                      <div className="flex justify-between">
                        <span>Min FEA FoS</span>
                        <span className="font-mono font-bold">{options.minFos.toFixed(1)}×</span>
                      </div>
                      <input
                        type="range"
                        className="cad-slider mt-1 w-full"
                        min={1.5}
                        max={3.0}
                        step={0.1}
                        value={options.minFos}
                        onChange={(e) => setOptions((o) => ({ ...o, minFos: +e.target.value }))}
                      />
                    </label>
                    <label className="block text-[11px] font-medium text-slate-700">
                      <div className="flex justify-between">
                        <span>Max SPL (dBA)</span>
                        <span className="font-mono font-bold">{options.maxSplDba} dBA</span>
                      </div>
                      <input
                        type="range"
                        className="cad-slider mt-1 w-full"
                        min={55}
                        max={80}
                        step={1}
                        value={options.maxSplDba}
                        onChange={(e) =>
                          setOptions((o) => ({ ...o, maxSplDba: +e.target.value }))
                        }
                      />
                    </label>
                    <label className="block text-[11px] font-medium text-slate-700">
                      <div className="flex justify-between">
                        <span>Max Tip Speed</span>
                        <span className="font-mono font-bold">{options.maxTipSpeedMs} m/s</span>
                      </div>
                      <input
                        type="range"
                        className="cad-slider mt-1 w-full"
                        min={48}
                        max={68}
                        step={1}
                        value={options.maxTipSpeedMs}
                        onChange={(e) =>
                          setOptions((o) => ({ ...o, maxTipSpeedMs: +e.target.value }))
                        }
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-slate-700">
                    {(
                      [
                        ['allowHighEffFill', isId ? 'Fill High-Eff' : 'High-Eff Fill'],
                        ['allowAcidControl', isId ? 'Kontrol pH Asam' : 'Acid pH Control'],
                        ['allowBarrierAtten', isId ? 'Barrier Akustik' : 'Acoustic Barrier'],
                        ['autoDisableMolybdate', isId ? 'Hapus Molybdate' : 'Auto-off Molybdate'],
                        ['trimExcessVfd', isId ? 'Trim VFD Hemat Daya' : 'Trim Excess VFD'],
                      ] as [keyof SolverOptions, string][]
                    ).map(([k, lbl]) => (
                      <label key={k} className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={Boolean(options[k])}
                          onChange={(e) =>
                            setOptions((o) => ({ ...o, [k]: e.target.checked }))
                          }
                          className="h-3.5 w-3.5 rounded border-slate-300 text-sky-700"
                        />
                        <span>{lbl}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Before → After KPI Grid */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {kpiCards.map((k) => (
                <div
                  key={k.label}
                  className={`rounded-lg border px-3 py-2 ${
                    k.ok ? 'border-emerald-200 bg-white' : 'border-amber-200 bg-amber-50/40'
                  }`}
                >
                  <div className="text-[10.5px] font-medium text-slate-500">{k.label}</div>
                  <div className="mt-0.5 flex items-baseline gap-1 font-mono text-xs tabular-nums">
                    <span className="text-slate-400 line-through">{k.before}</span>
                    <ArrowRight className="h-3 w-3 shrink-0 text-slate-400" />
                    <span className="font-bold text-slate-900">{k.after}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Convergence Chart + Proposed Patch */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {isId ? 'Konvergensi Solver & Rekomendasi Patch' : 'Solver Convergence & Patch'}
                </h2>
                <span className="font-mono text-[11px] text-slate-500">
                  {solved.diffs.length} {isId ? 'perubahan siap diterapkan' : 'changes ready'}
                </span>
              </div>

              <div className="h-[170px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="step" tick={{ fontSize: 10, fill: '#64748b' }} />
                    <YAxis yAxisId="left" domain={[0, 100]} tick={{ fontSize: 10, fill: '#0369a1' }} />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      allowDecimals={false}
                      tick={{ fontSize: 10, fill: '#b45309' }}
                    />
                    <Tooltip
                      contentStyle={{
                        fontSize: 11,
                        borderRadius: 6,
                        borderColor: '#cbd5e1',
                      }}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="score"
                      name={isId ? 'Skor Audit (%)' : 'Audit Score (%)'}
                      stroke="#0369a1"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="issues"
                      name={isId ? 'Masalah (F+W)' : 'Issues (F+W)'}
                      stroke="#d97706"
                      strokeWidth={2}
                      strokeDasharray="4 2"
                      dot={{ r: 2.5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {solved.diffs.length > 0 ? (
                <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full min-w-[420px] border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <th className="px-3 py-1.5 font-semibold">{isId ? 'Parameter' : 'Parameter'}</th>
                        <th className="px-2 py-1.5 text-right font-semibold">{isId ? 'Sekarang' : 'Current'}</th>
                        <th className="px-2 py-1.5 text-right font-semibold">{isId ? 'Usulan Solver' : 'Proposed'}</th>
                        <th className="px-3 py-1.5 text-right font-semibold">Delta</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      {solved.diffs.map((d) => (
                        <tr key={d.key}>
                          <td className="px-3 py-1.5 font-sans font-medium text-slate-800">
                            {isId ? d.labelId : d.labelEn}
                          </td>
                          <td className="px-2 py-1.5 text-right text-slate-500">{d.before}</td>
                          <td className="px-2 py-1.5 text-right font-bold text-sky-800">{d.after}</td>
                          <td className="px-3 py-1.5 text-right text-emerald-700">{d.deltaText}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-900">
                  {isId
                    ? 'Tidak ada perubahan parameter tambahan yang diperlukan — desain sudah memenuhi seluruh target solver.'
                    : 'No further parameter changes needed — current design meets all solver targets.'}
                </div>
              )}

              {/* Direct Cross-Module Sync Shortcuts */}
              <div className="no-print mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onJumpTab('cad')}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white"
                  >
                    <Box className="h-3.5 w-3.5 text-sky-700" />
                    CAD 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => onJumpTab('catalog')}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white"
                  >
                    <Layers className="h-3.5 w-3.5 text-sky-700" />
                    {isId ? 'Katalog XF' : 'XF Catalog'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onJumpTab('drawing')}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white"
                  >
                    <FileText className="h-3.5 w-3.5 text-sky-700" />
                    {isId ? `Gambar 2D (${activeRevCode})` : `2D Sheets (${activeRevCode})`}
                  </button>
                </div>

                {solved.diffs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onApplyParams(solved.patch)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {isId ? 'Terapkan & Catat Revisi' : 'Apply & Log Revision'}
                  </button>
                )}
              </div>
            </div>

            {/* Recursive Trace & Manual Field Queue */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setShowTrace((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-bold text-slate-900 hover:bg-slate-50"
              >
                <span>
                  {isId
                    ? `Jejak Iterasi Rekursif (${solved.trace.length} langkah)`
                    : `Recursive Iteration Trace (${solved.trace.length} steps)`}
                </span>
                {showTrace ? (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                )}
              </button>
              {showTrace && (
                <div className="overflow-x-auto border-t border-slate-200">
                  <table className="w-full min-w-[560px] border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <th className="px-3 py-1.5 font-semibold">D</th>
                        <th className="px-2 py-1.5 font-semibold">Rule</th>
                        <th className="px-2 py-1.5 font-semibold">{isId ? 'Tahap' : 'Stage'}</th>
                        <th className="px-2 py-1.5 font-semibold">{isId ? 'Perubahan & Alasan' : 'Change & Reason'}</th>
                        <th className="px-3 py-1.5 text-right font-semibold">Audit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {solved.trace.map((st) => {
                        const reason = isId ? st.reasonId : st.reasonEn;
                        const hl = doesStepMatchSelectedProblem(reason, st.paramKey);
                        return (
                          <tr key={`${st.depth}-${st.ruleCode}`} className={hl ? 'bg-sky-50' : ''}>
                            <td className="px-3 py-1.5 font-mono font-bold text-slate-700">
                              D{st.depth}
                            </td>
                            <td className="px-2 py-1.5 font-mono text-[10.5px] font-semibold text-sky-800">
                              {st.ruleCode}
                            </td>
                            <td className="px-2 py-1.5 text-slate-600">
                              {isId ? STAGE_LABELS[st.stage].id : STAGE_LABELS[st.stage].en}
                            </td>
                            <td className="px-2 py-1.5 text-slate-800">
                              <div className="font-mono text-[10.5px] font-semibold">
                                {st.paramLabel}: {st.beforeVal} → {st.afterVal}
                              </div>
                              <div className="text-[10.5px] text-slate-500">{reason}</div>
                            </td>
                            <td className="px-3 py-1.5 text-right font-mono font-bold tabular-nums text-slate-900">
                              {st.auditScore}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Footer for print watermark */}
        <div className="text-right font-mono text-[10px] text-slate-400">
          {MST_WATERMARK_TEXT} · Recursive Problem Solver · {activeRevCode}
        </div>
      </div>
    </div>
  );
}
