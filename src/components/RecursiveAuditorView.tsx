import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Download,
  Printer,
  Search,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import {
  STAGE_LABELS,
  runRecursiveAudit,
  type AuditNode,
  type AuditStatus,
  type LifecycleStageId,
} from '../engine/recursiveSystems';
import type { Lang, SimParams, SimResults, TabId } from '../types/engineering';
import { MST_WATERMARK_TEXT } from '../utils/watermark';

interface RecursiveAuditorViewProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
  onJumpTab: (tab: TabId) => void;
}

const STATUS_STYLE: Record<AuditStatus, { labelId: string; labelEn: string; cls: string }> = {
  pass: {
    labelId: 'PASS',
    labelEn: 'PASS',
    cls: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
  warn: {
    labelId: 'WARN',
    labelEn: 'WARN',
    cls: 'text-amber-900 bg-amber-50 border-amber-200',
  },
  fail: {
    labelId: 'FAIL',
    labelEn: 'FAIL',
    cls: 'text-rose-800 bg-rose-50 border-rose-200',
  },
};

function collectAllIds(node: AuditNode, acc: Set<string>) {
  acc.add(node.id);
  node.children?.forEach((c) => collectAllIds(c, acc));
}

function flattenLeaves(node: AuditNode, out: AuditNode[]) {
  if (!node.children || node.children.length === 0) {
    out.push(node);
  } else {
    node.children.forEach((c) => flattenLeaves(c, out));
  }
}

export function RecursiveAuditorView({
  lang,
  params,
  results,
  onJumpTab,
}: RecursiveAuditorViewProps) {
  const isId = lang === 'id';
  const [stageFilter, setStageFilter] = useState<LifecycleStageId | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<AuditStatus | 'all'>('all');
  const [query, setQuery] = useState('');

  const audit = useMemo(() => runRecursiveAudit(params, results), [params, results]);

  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const s = new Set<string>();
    audit.stages.forEach((st) => {
      s.add(st.id);
      st.children?.forEach((sub) => s.add(sub.id));
    });
    return s;
  });

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    const s = new Set<string>();
    collectAllIds(audit.root, s);
    setExpanded(s);
  };

  const collapseAll = () => {
    setExpanded(new Set());
  };

  const filterNode = (node: AuditNode): AuditNode | null => {
    if (!node.children || node.children.length === 0) {
      if (stageFilter !== 'all' && node.stage !== stageFilter) return null;
      if (statusFilter !== 'all' && node.status !== statusFilter) return null;
      const q = query.trim().toLowerCase();
      if (q) {
        const hit =
          node.titleId.toLowerCase().includes(q) ||
          node.titleEn.toLowerCase().includes(q) ||
          node.code.toLowerCase().includes(q) ||
          (node.standard ?? '').toLowerCase().includes(q) ||
          (node.noteId ?? '').toLowerCase().includes(q) ||
          (node.noteEn ?? '').toLowerCase().includes(q);
        if (!hit) return null;
      }
      return node;
    }
    const keptChildren = node.children
      .map(filterNode)
      .filter((c): c is AuditNode => c !== null);
    if (keptChildren.length === 0) return null;
    return { ...node, children: keptChildren };
  };

  const visibleStages = useMemo(
    () =>
      audit.stages
        .map(filterNode)
        .filter((s): s is AuditNode => s !== null),
    [audit.stages, stageFilter, statusFilter, query],
  );

  const handleExportCsv = () => {
    const leaves: AuditNode[] = [];
    flattenLeaves(audit.root, leaves);
    const esc = (s: string) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const rows = [
      [
        esc('CODE'),
        esc('STAGE'),
        esc('ITEM'),
        esc('STATUS'),
        esc('SCORE'),
        esc('MEASURED'),
        esc('CRITERION'),
        esc('STANDARD'),
        esc('NOTE'),
      ].join(','),
      ...leaves.map((l) =>
        [
          esc(l.code),
          esc(isId ? STAGE_LABELS[l.stage].id : STAGE_LABELS[l.stage].en),
          esc(isId ? l.titleId : l.titleEn),
          esc(l.status.toUpperCase()),
          esc(String(l.score)),
          esc(l.measured ?? ''),
          esc(l.criterion ?? ''),
          esc(l.standard ?? ''),
          esc(isId ? l.noteId ?? '' : l.noteEn ?? ''),
        ].join(','),
      ),
      '',
      `${esc('OVERALL_SCORE')},${audit.overallScore}%`,
      `${esc('SOURCE')},${esc(MST_WATERMARK_TEXT)}`,
    ];
    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CoolWorks_Recursive_Audit_${params.seriesModelId ?? 'XF'}_${lang.toUpperCase()}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const renderTree = (node: AuditNode): React.ReactNode => {
    const hasChildren = Boolean(node.children && node.children.length > 0);
    const isOpen = expanded.has(node.id) || Boolean(query.trim()) || statusFilter !== 'all';
    const st = STATUS_STYLE[node.status];
    const indentPx = Math.max(0, (node.depth - 1) * 18);

    return (
      <div key={node.id} className={node.depth === 1 ? 'border-b border-slate-200 last:border-b-0' : ''}>
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 transition-colors sm:flex-nowrap sm:px-4 ${
            node.depth === 1
              ? 'bg-slate-50/90 hover:bg-slate-100/80'
              : node.depth === 2
                ? 'border-t border-slate-100 bg-white hover:bg-slate-50'
                : 'border-t border-slate-100 bg-white hover:bg-slate-50/70'
          }`}
          style={{ paddingLeft: `${12 + indentPx}px` }}
        >
          <div className="flex min-w-0 flex-1 items-start gap-2">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleExpand(node.id)}
                className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                aria-label="Toggle branch"
              >
                {isOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
            ) : (
              <span className="mt-1 inline-flex h-4 w-4 shrink-0 items-center justify-center">
                {node.status === 'pass' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                ) : node.status === 'warn' ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 text-rose-600" />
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
                      : node.depth === 2
                        ? 'text-xs font-bold text-slate-800'
                        : 'text-xs font-semibold text-slate-900'
                  }
                >
                  {isId ? node.titleId : node.titleEn}
                </span>
                {node.standard && !hasChildren && (
                  <span className="text-[10.5px] text-slate-400">· {node.standard}</span>
                )}
              </div>
              {!hasChildren && (node.noteId || node.noteEn) && (
                <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                  {isId ? node.noteId : node.noteEn}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 pl-7 sm:pl-0">
            {!hasChildren && node.measured && (
              <div className="text-right font-mono text-[11px] tabular-nums">
                <div className="font-semibold text-slate-900">{node.measured}</div>
                {node.criterion && (
                  <div className="text-[10px] text-slate-400">{node.criterion}</div>
                )}
              </div>
            )}

            {hasChildren && (
              <span className="font-mono text-xs font-bold tabular-nums text-slate-700">
                {node.score}%
              </span>
            )}

            <span
              className={`inline-flex min-w-[46px] justify-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${st.cls}`}
            >
              {isId ? st.labelId : st.labelEn}
            </span>

            {node.targetTab && !hasChildren && (
              <button
                type="button"
                onClick={() => onJumpTab(node.targetTab!)}
                className="no-print inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800"
                title={isId ? 'Buka modul terkait' : 'Open related module'}
                aria-label={isId ? 'Buka modul terkait' : 'Open related module'}
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {hasChildren && isOpen && (
          <div>{node.children!.map((child) => renderTree(child))}</div>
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
                <ClipboardCheck className="h-5 w-5 shrink-0 text-sky-700" />
                <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  {isId
                    ? 'Recursive Auditor System Komprehensif'
                    : 'Comprehensive Recursive Auditor System'}
                </h2>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {isId
                  ? 'Audit rekursif 4-level dari desain & geometri, analisis Thermo/CFD/FEA/akustik, kualitas air/LSI, perakitan sipil-MEP, commissioning CTI, hingga dokumentasi akhir & BAST.'
                  : '4-level recursive audit rolling up design geometry, Thermo/CFD/FEA/noise physics, water/LSI compliance, civil-MEP assembly, CTI commissioning, and final handover docs.'}
              </p>
            </div>

            <div className="no-print flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onJumpTab('problem')}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                {isId ? 'Lihat Pohon Masalah' : 'Open Problem Tree'}
              </button>
              <button
                type="button"
                onClick={() => onJumpTab('solver')}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-100"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {isId ? 'Jalankan Solver' : 'Open Solver'}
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

          {/* 4-column Summary KPIs */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                {isId ? 'Skor Audit Rekursif' : 'Recursive Audit Score'}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                {audit.overallScore}%
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-slate-600">
                {params.seriesModelId ?? 'XF-250'} · {audit.overallStatus.toUpperCase()}
              </div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
              <div className="text-[11px] font-medium text-emerald-800">
                {isId ? 'Lulus (Pass)' : 'Passed Checks'}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-900">
                {audit.passCount}
              </div>
              <div className="mt-0.5 text-[11px] text-emerald-700">
                {isId ? `dari ${audit.totalLeaves} titik uji` : `of ${audit.totalLeaves} leaf checks`}
              </div>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
              <div className="text-[11px] font-medium text-amber-900">
                {isId ? 'Perlu Perhatian (Warn)' : 'Warnings'}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-950">
                {audit.warnCount}
              </div>
              <div className="mt-0.5 text-[11px] text-amber-800">
                {isId ? 'margin tipis / checklist' : 'tight margin / checklist'}
              </div>
            </div>
            <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3">
              <div className="text-[11px] font-medium text-rose-800">
                {isId ? 'Gagal / Kritis (Fail)' : 'Critical Failures'}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-rose-950">
                {audit.failCount}
              </div>
              <div className="mt-0.5 text-[11px] text-rose-700">
                {isId ? 'tindakan segera diperlukan' : 'immediate action required'}
              </div>
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="no-print mt-4 space-y-2.5 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    isId
                      ? 'Cari kode (D-11, A-31, W-13), standar, atau temuan...'
                      : 'Search code (D-11, A-31, W-13), standard, or finding...'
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

              <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5 text-[11px] font-semibold">
                {(['all', 'fail', 'warn', 'pass'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded px-2.5 py-1 transition-colors ${
                      statusFilter === st
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'all' ? (isId ? 'Semua' : 'All') : st.toUpperCase()}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={expandAll}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
              >
                {isId ? 'Buka Semua' : 'Expand All'}
              </button>
              <button
                type="button"
                onClick={collapseAll}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
              >
                {isId ? 'Tutup Semua' : 'Collapse All'}
              </button>
            </div>

            {/* Stage Filter Strip */}
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setStageFilter('all')}
                className={`shrink-0 whitespace-nowrap rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  stageFilter === 'all'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {isId ? 'Semua Tahap (6)' : 'All Stages (6)'}
              </button>
              {(Object.keys(STAGE_LABELS) as LifecycleStageId[]).map((sid) => (
                <button
                  key={sid}
                  type="button"
                  onClick={() => setStageFilter(stageFilter === sid ? 'all' : sid)}
                  className={`shrink-0 whitespace-nowrap rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    stageFilter === sid
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {isId ? STAGE_LABELS[sid].id : STAGE_LABELS[sid].en}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Recursive Tree Card */}
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          {visibleStages.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {isId
                ? 'Tidak ada temuan audit yang cocok dengan filter saat ini.'
                : 'No audit findings match the current filter.'}
            </div>
          ) : (
            visibleStages.map((stage) => renderTree(stage))
          )}
        </section>

        <p className="pb-2 text-center text-[10.5px] text-slate-500">
          {MST_WATERMARK_TEXT} · Recursive Auditor System (6 Stages · {audit.totalLeaves} Leaf Checks)
        </p>
      </div>
    </div>
  );
}
