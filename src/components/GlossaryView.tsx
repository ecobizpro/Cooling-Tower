import { useMemo, useState } from 'react';
import { BookA, Download, Printer, Search, X } from 'lucide-react';
import {
  COOLING_TOWER_GLOSSARY,
  GLOSSARY_CATEGORIES,
  type GlossaryCategory,
} from '../data/glossaryData';
import type { Lang } from '../types/engineering';
import { MST_WATERMARK_TEXT } from '../utils/watermark';

interface GlossaryViewProps {
  lang: Lang;
}

const CAT_BADGE: Record<GlossaryCategory, string> = {
  thermo: 'bg-sky-50 text-sky-800 border-sky-200',
  structure: 'bg-slate-100 text-slate-800 border-slate-200',
  cfd: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  fea: 'bg-amber-50 text-amber-800 border-amber-200',
  acoustic: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  water: 'bg-teal-50 text-teal-800 border-teal-200',
  standards: 'bg-rose-50 text-rose-800 border-rose-200',
};

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export function GlossaryView({ lang }: GlossaryViewProps) {
  const isId = lang === 'id';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<GlossaryCategory | 'all'>('all');
  const [letter, setLetter] = useState<string>('ALL');

  const sortedAll = useMemo(
    () =>
      [...COOLING_TOWER_GLOSSARY].sort((a, b) =>
        a.term.localeCompare(b.term, 'en', { sensitivity: 'base' }),
      ),
    [],
  );

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    sortedAll.forEach((item) => {
      if (category !== 'all' && item.category !== category) return;
      const ch = item.term.trim().charAt(0).toUpperCase();
      if (/[A-Z]/.test(ch)) set.add(ch);
    });
    return set;
  }, [sortedAll, category]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortedAll.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (letter !== 'ALL' && !item.term.toUpperCase().startsWith(letter)) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        (item.abbr ?? '').toLowerCase().includes(q) ||
        item.defId.toLowerCase().includes(q) ||
        item.defEn.toLowerCase().includes(q) ||
        (item.formula ?? '').toLowerCase().includes(q) ||
        (item.standard ?? '').toLowerCase().includes(q)
      );
    });
  }, [sortedAll, category, letter, query]);

  const catLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    GLOSSARY_CATEGORIES.forEach((c) => {
      map[c.id] = isId ? c.labelId : c.labelEn;
    });
    return map;
  }, [isId]);

  const handleExportCsv = () => {
    const esc = (s: string) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const rows = [
      [esc('TERM'), esc('ABBR'), esc('CATEGORY'), esc('DEFINITION_ID'), esc('DEFINITION_EN'), esc('UNIT_OR_RANGE'), esc('FORMULA'), esc('STANDARD')].join(','),
      ...filtered.map((item) =>
        [
          esc(item.term),
          esc(item.abbr ?? ''),
          esc(catLabelMap[item.category] ?? item.category),
          esc(item.defId),
          esc(item.defEn),
          esc(item.unitOrRange ?? ''),
          esc(item.formula ?? ''),
          esc(item.standard ?? ''),
        ].join(','),
      ),
      '',
      `${esc('SOURCE')},${esc(MST_WATERMARK_TEXT)}`,
    ];
    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CoolWorks_Series_XF_Glossary_${lang.toUpperCase()}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* Header */}
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <BookA className="h-5 w-5 text-sky-700" />
                <h2 className="text-xl font-bold tracking-tight text-slate-900">
                  {isId
                    ? 'Glosarium Istilah Teknik Cooling Tower'
                    : 'Cooling Tower Engineering Glossary'}
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                {isId
                  ? `Kamus bilingual lengkap (${COOLING_TOWER_GLOSSARY.length} istilah) mencakup termodinamika, konstruksi & komponen mekanikal, CFD/fan, FEA struktural, akustik, kualitas air & kimia, serta standar uji industri.`
                  : `Complete bilingual reference (${COOLING_TOWER_GLOSSARY.length} terms) covering thermodynamics, construction & mechanical parts, CFD/fan, structural FEA, acoustics, water chemistry, and industry standards.`}
              </p>
            </div>
            <div className="no-print flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" />
                {isId ? 'Cetak' : 'Print'}
              </button>
            </div>
          </div>

          {/* Search & Category Controls */}
          <div className="no-print mt-4 space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (letter !== 'ALL') setLetter('ALL');
                }}
                placeholder={
                  isId
                    ? 'Cari istilah, singkatan (LSI, KaV/L, CoC, BPF), rumus, atau standar...'
                    : 'Search term, abbreviation (LSI, KaV/L, CoC, BPF), formula, or standard...'
                }
                className="w-full rounded-md border border-slate-300 bg-slate-50 py-2 pr-9 pl-9 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none sm:text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Category filter strip */}
            <div className="flex flex-wrap gap-1.5">
              {GLOSSARY_CATEGORIES.map((c) => {
                const active = category === c.id;
                const count =
                  c.id === 'all'
                    ? sortedAll.length
                    : sortedAll.filter((x) => x.category === c.id).length;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setCategory(c.id);
                      setLetter('ALL');
                    }}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {isId ? c.labelId : c.labelEn}{' '}
                    <span className={`ml-0.5 font-mono text-[10px] ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* A–Z Quick Jump Strip */}
            <div className="flex flex-wrap items-center gap-1 border-t border-slate-100 pt-2.5">
              <button
                type="button"
                onClick={() => setLetter('ALL')}
                className={`rounded px-2 py-0.5 font-mono text-[10.5px] font-bold transition-colors ${
                  letter === 'ALL'
                    ? 'bg-sky-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                ALL
              </button>
              {ALPHABET.map((ch) => {
                const has = availableLetters.has(ch);
                const active = letter === ch;
                return (
                  <button
                    key={ch}
                    type="button"
                    disabled={!has}
                    onClick={() => setLetter(ch)}
                    className={`w-6 rounded py-0.5 font-mono text-[10.5px] font-semibold transition-colors ${
                      active
                        ? 'bg-sky-700 text-white'
                        : has
                          ? 'bg-white text-slate-800 ring-1 ring-slate-200 hover:bg-slate-100'
                          : 'cursor-not-allowed bg-slate-50 text-slate-300'
                    }`}
                  >
                    {ch}
                  </button>
                );
              })}
              <span className="ml-auto font-mono text-[11px] text-slate-500">
                {filtered.length} / {sortedAll.length} {isId ? 'istilah' : 'terms'}
              </span>
            </div>
          </div>
        </div>

        {/* Terms Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            {isId
              ? 'Tidak ada istilah yang cocok dengan pencarian Anda.'
              : 'No glossary terms match your current filter.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 break-inside-avoid transition-colors hover:border-slate-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      {item.term}
                      {item.abbr && (
                        <span className="ml-1.5 font-mono text-[11px] font-semibold text-sky-700">
                          [{item.abbr}]
                        </span>
                      )}
                    </h3>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide ${CAT_BADGE[item.category]}`}
                    >
                      {catLabelMap[item.category]}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-700">
                    {isId ? item.defId : item.defEn}
                  </p>
                </div>

                {(item.formula || item.unitOrRange || item.standard) && (
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-[10.5px]">
                    {item.formula && (
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-800">
                        {item.formula}
                      </code>
                    )}
                    {item.unitOrRange && (
                      <span className="font-mono text-slate-600">
                        {isId ? 'Rentang/Satuan:' : 'Unit/Range:'} <b>{item.unitOrRange}</b>
                      </span>
                    )}
                    {item.standard && (
                      <span className="text-slate-500 italic">Ref: {item.standard}</span>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

        <div className="pb-2 text-center text-[10.5px] text-slate-500">
          {MST_WATERMARK_TEXT} · CoolWorks Series XF Glossary ({COOLING_TOWER_GLOSSARY.length} {isId ? 'istilah' : 'terms'})
        </div>
      </div>
    </div>
  );
}
