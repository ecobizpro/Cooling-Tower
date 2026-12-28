import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Eye, EyeOff, Search, X } from 'lucide-react';
import { PART_CATEGORIES, TOWER_PARTS } from '../data/parts';
import type { Lang, SimResults } from '../types/engineering';
import { I18N } from '../i18n/translations';

interface LeftTreePanelProps {
  lang: Lang;
  results: SimResults;
  selectedPart: string | null;
  hiddenParts: Set<string>;
  onSelectPart: (id: string | null) => void;
  onToggleVisibility: (id: string) => void;
  onShowAll: () => void;
  onCloseMobile?: () => void;
}

export function LeftTreePanel({
  lang,
  results,
  selectedPart,
  hiddenParts,
  onSelectPart,
  onToggleVisibility,
  onShowAll,
  onCloseMobile,
}: LeftTreePanelProps) {
  const dict = I18N[lang];
  const [query, setQuery] = useState('');
  const [collapsedCats, setCollapsedCats] = useState<Set<string>>(new Set());

  const toggleCat = (id: string) => {
    setCollapsedCats((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredParts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TOWER_PARTS;
    return TOWER_PARTS.filter(
      (p) =>
        p.nameId.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <aside className="flex h-full w-full flex-col border-r border-slate-200 bg-white">
      {/* Assembly Header */}
      <div className="flex items-start justify-between border-b border-slate-200 px-3 py-2.5">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-slate-900">{dict.assemblyTitle}</div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] tabular-nums text-slate-500">
            <span>{TOWER_PARTS.length} {dict.subAssemblies}</span>
            <span>·</span>
            <span>{results.totalOperatingMassTon.toFixed(1)} t op</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {hiddenParts.size > 0 && (
            <button
              type="button"
              onClick={onShowAll}
              className="rounded px-1.5 py-0.5 text-[10px] font-medium text-sky-700 hover:bg-sky-50"
            >
              {dict.showAll}
            </button>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
              aria-label="Close parts tree"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="border-b border-slate-100 px-2.5 py-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={dict.searchPlaceholder}
            className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pr-2.5 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Hierarchical Tree */}
      <div className="cad-scroll flex-1 overflow-y-auto px-1.5 py-1.5">
        {PART_CATEGORIES.map((cat) => {
          const items = filteredParts.filter((p) => p.category === cat.id);
          if (items.length === 0) return null;
          const isCollapsed = collapsedCats.has(cat.id);
          return (
            <div key={cat.id} className="mb-1">
              <button
                type="button"
                onClick={() => toggleCat(cat.id)}
                className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <span className="flex items-center gap-1.5 truncate">
                  {isCollapsed ? (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  )}
                  <span className="truncate">{lang === 'id' ? cat.titleId : cat.titleEn}</span>
                </span>
                <span className="ml-1 font-mono text-[10px] font-normal text-slate-400">{items.length}</span>
              </button>
              {!isCollapsed && (
                <div className="ml-2 space-y-0.5 border-l border-slate-200 pl-1.5">
                  {items.map((part) => {
                    const isSelected = selectedPart === part.id;
                    const isHidden = hiddenParts.has(part.id);
                    return (
                      <div
                        key={part.id}
                        className={`group flex items-center justify-between rounded-md px-2 py-1.5 transition-colors ${
                          isSelected
                            ? 'bg-sky-50 text-sky-900'
                            : isHidden
                              ? 'text-slate-400 hover:bg-slate-50'
                              : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectPart(isSelected ? null : part.id);
                            onCloseMobile?.();
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate text-[11.5px] font-medium leading-tight">
                            {lang === 'id' ? part.nameId : part.nameEn}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-500 tabular-nums">
                            <span
                              className="inline-block h-2 w-2 shrink-0 rounded-full border border-slate-300"
                              style={{ backgroundColor: part.color }}
                            />
                            <span className="truncate font-mono">{part.code}</span>
                            <span>·</span>
                            <span>{part.massKg.toLocaleString()} kg</span>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleVisibility(part.id)}
                          className="ml-1 shrink-0 rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-800"
                          title={isHidden ? 'Show part' : 'Hide part'}
                          aria-label={isHidden ? 'Show part' : 'Hide part'}
                        >
                          {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer note */}
      <div className="border-t border-slate-200 px-3 py-2 text-[10.5px] text-slate-500">
        {dict.isolateTip}
      </div>
    </aside>
  );
}
