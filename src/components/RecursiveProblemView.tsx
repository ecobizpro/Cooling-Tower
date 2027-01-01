import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  GitBranch,
  Printer,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildRecursiveProblemTree,
  runRecursiveAudit,
  type ProblemNode,
} from '../engine/recursiveSystems';
import type { Lang, SimParams, SimResults, TabId } from '../types/engineering';
import { MST_WATERMARK_TEXT } from '../utils/watermark';

interface RecursiveProblemViewProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
  onJumpTab: (tab: TabId) => void;
}

function collectProblemIds(node: ProblemNode, maxDepth: number, acc: Set<string>) {
  if (node.depth <= maxDepth) acc.add(node.id);
  node.children?.forEach((c) => collectProblemIds(c, maxDepth, acc));
}

function flattenProblemNodes(node: ProblemNode, out: ProblemNode[]) {
  out.push(node);
  node.children?.forEach((c) => flattenProblemNodes(c, out));
}

export function RecursiveProblemView({
  lang,
  params,
  results,
  onJumpTab,
}: RecursiveProblemViewProps) {
  const isId = lang === 'id';
  const [onlyActive, setOnlyActive] = useState(false);
  const [query, setQuery] = useState('');

  const audit = useMemo(() => runRecursiveAudit(params, results), [params, results]);
  const tree = useMemo(
    () => buildRecursiveProblemTree(params, results, audit),
    [params, results, audit],
  );

  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const s = new Set<string>();
    collectProblemIds(tree.root, 3, s);
    return s;
  });

  const toggle = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const setDepthView = (maxDepth: number) => {
    const s = new Set<string>();
    collectProblemIds(tree.root, maxDepth, s);
    setExpanded(s);
  };

  const filterProblem = (node: ProblemNode): ProblemNode | null => {
    const q = query.trim().toLowerCase();
    const matchesSelf =
      (!onlyActive || node.isActive) &&
      (!q ||
        node.titleId.toLowerCase().includes(q) ||
        node.titleEn.toLowerCase().includes(q) ||
        node.symptomId.toLowerCase().includes(q) ||
        node.symptomEn.toLowerCase().includes(q) ||
        node.code.toLowerCase().includes(q) ||
        (node.solverLever ?? '').toLowerCase().includes(q));

    if (!node.children || node.children.length === 0) {
      return matchesSelf ? node : null;
    }

    const filteredChildren = node.children
      .map(filterProblem)
      .filter((c): c is ProblemNode => c !== null);

    if (filteredChildren.length > 0) {
      return { ...node, children: filteredChildren };
    }
    return matchesSelf ? { ...node, children: [] } : null;
  };

  const visibleBranches = useMemo(
    () =>
      (tree.root.children ?? [])
        .map(filterProblem)
        .filter((n): n is ProblemNode => n !== null),
    [tree.root.children, onlyActive, query],
  );

  const handleExportCsv = () => {
    const all: ProblemNode[] = [];
    flattenProblemNodes(tree.root, all);
    const esc = (s: string) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const rows = [
      [
        esc('CODE'),
        esc('DEPTH'),
        esc('SEVERITY'),
        esc('ACTIVE'),
        esc('TITLE'),
        esc('SYMPTOM'),
        esc('MEASURED'),
        esc('LIMIT'),
        esc('ACTION'),
        esc('SOLVER_LEVER'),
      ].join(','),
      ...all
        .filter((n) => n.depth >= 1)
        .map((n) =>
          [
            esc(n.code),
            esc(String(n.depth)),
            esc(n.severity.toUpperCase()),
            esc(n.isActive ? 'YES' : 'NO'),
            esc(isId ? n.titleId : n.titleEn),
            esc(isId ? n.symptomId : n.symptomEn),
            esc(n.measured ?? ''),
            esc(n.limit ?? ''),
            esc(isId ? n.actionId ?? '' : n.actionEn ?? ''),
            esc(n.solverLever ?? ''),
          ].join(','),
        ),
      '',
      `${esc('SOURCE')},${esc(MST_WATERMARK_TEXT)}`,
    ];
    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CoolWorks_Problem_Tree_${params.seriesModelId ?? 'XF'}_${lang.toUpperCase()}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const renderBranch = (node: ProblemNode): React.ReactNode => {
    const hasChildren = Boolean(node.children && node.children.length > 0);
    const isOpen = expanded.has(node.id) || Boolean(query.trim()) || onlyActive;

    const badgeCls =
      node.severity === 'critical'
        ? 'border-rose-200 bg-rose-50 text-rose-800'
        : node.severity === 'warning'
          ? 'border-amber-200 bg-amber-50 text-amber-900'
          : 'border-emerald-200 bg-emerald-50 text-emerald-800';

    const sevLabel =
      node.severity === 'critical'
        ? isId
          ? 'KRITIS'
          : 'CRITICAL'
        : node.severity === 'warning'
          ? isId
            ? 'WASPADA'
            : 'WARNING'
          : isId
            ? 'NORMAL'
            : 'HEALTHY';

    return (
      <div
        key={node.id}
        className={
          node.depth === 1
            ? 'rounded-lg border border-slate-200 bg-white overflow-hidden'
            : 'mt-2 ml-4 border-t border-slate-100 pt-2 sm:ml-6'
        }
      >
        <div
          className={`flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:px-4 ${
            node.depth === 1 ? 'bg-slate-50/90' : ''
          }`}
        >
          <div className="flex min-w-0 flex-1 items-start gap-2">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggle(node.id)}
                className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                aria-label="Toggle subtree"
              >
                {isOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
            ) : (
              <span className="mt-0.5 shrink-0">
                {node.severity === 'critical' ? (
                  <AlertOctagon className="h-4 w-4 text-rose-600" />
                ) : node.severity === 'warning' ? (
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                )}
              </span>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-mono text-[10.5px] font-bold text-slate-500">
                  {node.code}
                </span>
                <span
                  className={
                    node.depth === 1
                      ? 'text-sm font-bold text-slate-900'
                      : 'text-xs font-bold text-slate-900'
                  }
                >
                  {isId ? node.titleId : node.titleEn}
                </span>
                <span
                  className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-bold ${badgeCls}`}
                >
                  {sevLabel}
                </span>
              </div>

              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {isId ? node.symptomId : node.symptomEn}
              </p>

              {(node.impactId || node.actionId) && (
                <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-700">
                  {(node.impactId || node.impactEn) && (
                    <p>
                      <span className="font-semibold text-slate-500">
                        {isId ? 'Dampak: ' : 'Impact: '}
                      </span>
                      {isId ? node.impactId : node.impactEn}
                    </p>
                  )}
                  {(node.actionId || node.actionEn) && (
                    <p>
                      <span className="font-semibold text-sky-800">
                        {isId ? 'Tindakan: ' : 'Fix: '}
                      </span>
                      {isId ? node.actionId : node.actionEn}
                    </p>
                  )}
                </div>
              )}

              {node.solverLever && (
                <p className="mt-1 font-mono text-[10.5px] text-slate-500">
                  {isId ? 'Variabel Solver:' : 'Solver Lever:'}{' '}
                  <span className="font-semibold text-slate-800">{node.solverLever}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 pl-7 sm:pl-0">
            {node.measured && (
              <div className="text-right font-mono text-[11px] tabular-nums">
                <div className="font-bold text-slate-900">{node.measured}</div>
                {node.limit && (
                  <div className="text-[10px] text-slate-400">
                    {isId ? 'Batas' : 'Limit'} {node.limit}
                  </div>
                )}
              </div>
            )}
            {node.targetTab && (
              <button
                type="button"
                onClick={() => onJumpTab(node.targetTab!)}
                className="no-print inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-900"
              >
                <span className="hidden sm:inline">{isId ? 'Cek' : 'Open'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {hasChildren && isOpen && (
          <div className={node.depth === 1 ? 'px-2 pb-3 sm:px-3' : ''}>
            {node.children!.map((c) => renderBranch(c))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-3 sm:p-5">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* Header */}
        <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-3xl">
              <div className="flex items-center gap-2">
                <GitBranch className="h-5 w-5 shrink-0 text-rose-700" />
                <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  {isId
                    ? 'Recursive Problem & Fault-Tree System'
                    : 'Comprehensive Recursive Problem System'}
                </h2>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {isId
                  ? 'Dekomposisi akar masalah secara rekursif dari gejala utama menuju disiplin (Termal/CFD, FEA/Akustik, Air/Kimia, Perakitan & Dokumentasi) lengkap dengan nilai aktual dan lever solver.'
                  : 'Recursive fault-tree root-cause decomposition linking top-level symptoms to thermal/CFD, FEA/noise, water chemistry, assembly, and handover gaps with live solver levers.'}
              </p>
            </div>

            <div className="no-print flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onJumpTab('solver')}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-100"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {isId ? 'Auto-Solve di Solver' : 'Solve Automatically'}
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

          {/* Summary Row */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                {isId ? 'Total Simpul Pohon' : 'Fault-Tree Nodes'}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                {tree.totalNodes}
              </div>
            </div>
            <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3">
              <div className="text-[11px] font-medium text-rose-800">
                {isId ? 'Akar Masalah Kritis' : 'Active Critical'}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-rose-950">
                {tree.activeCritical}
              </div>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
              <div className="text-[11px] font-medium text-amber-900">
                {isId ? 'Peringatan Aktif' : 'Active Warnings'}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-950">
                {tree.activeWarning}
              </div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
              <div className="text-[11px] font-medium text-emerald-800">
                {isId ? 'Cabang Sehat' : 'Healthy Branches'}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-950">
                {tree.healthyLeaves}
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="no-print mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  isId
                    ? 'Cari gejala, kode (PT-11, PT-33), atau variabel solver...'
                    : 'Search symptom, code (PT-11, PT-33), or solver lever...'
                }
                className="w-full rounded-md border border-slate-300 bg-slate-50 py-1.5 pr-8 pl-8 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label="Clear"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setOnlyActive((v) => !v)}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                onlyActive
                  ? 'border-rose-700 bg-rose-700 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isId ? 'Hanya Masalah Aktif' : 'Active Issues Only'}
            </button>

            <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setDepthView(1)}
                className="rounded px-2 py-1 text-slate-700 hover:bg-white"
              >
                L1
              </button>
              <button
                type="button"
                onClick={() => setDepthView(2)}
                className="rounded px-2 py-1 text-slate-700 hover:bg-white"
              >
                L2
              </button>
              <button
                type="button"
                onClick={() => setDepthView(4)}
                className="rounded px-2 py-1 text-slate-700 hover:bg-white"
              >
                {isId ? 'Semua' : 'All'}
              </button>
            </div>
          </div>
        </section>

        {/* Fault Tree Branches */}
        <div className="space-y-3">
          {visibleBranches.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {onlyActive
                ? isId
                  ? 'Seluruh cabang desain & analisis saat ini dalam kondisi sehat.'
                  : 'All design and analysis branches are currently healthy.'
                : isId
                  ? 'Tidak ada simpul pohon masalah yang cocok dengan pencarian.'
                  : 'No fault-tree nodes match your search.'}
            </div>
          ) : (
            visibleBranches.map((branch) => renderBranch(branch))
          )}
        </div>

        <p className="pb-2 text-center text-[10.5px] text-slate-500">
          {MST_WATERMARK_TEXT} · Recursive Problem &amp; Fault-Tree System
        </p>
      </div>
    </div>
  );
}
