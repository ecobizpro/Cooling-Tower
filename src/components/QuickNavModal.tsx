import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Search,
  X,
} from 'lucide-react';
import { NAV_GROUPS } from '../data/navConfig';
import type { Lang, TabId } from '../types/engineering';
import type { OfficeExportFormat } from '../utils/exportOfficeSuite';

interface QuickNavModalProps {
  open: boolean;
  lang: Lang;
  activeTab: TabId;
  modelLabel: string;
  officeFormats: { fmt: OfficeExportFormat; label: string; ext: string; group: string }[];
  onClose: () => void;
  onSelectTab: (tab: TabId) => void;
  onChangeLang: (lang: Lang) => void;
  onPdfExport: () => void;
  onHtmlExport: () => void;
  onSnapshot: () => void;
  onOfficeExport: (fmt: OfficeExportFormat) => void;
}

export function QuickNavModal({
  open,
  lang,
  activeTab,
  modelLabel,
  officeFormats,
  onClose,
  onSelectTab,
  onChangeLang,
  onPdfExport,
  onHtmlExport,
  onSnapshot,
  onOfficeExport,
}: QuickNavModalProps) {
  const isId = lang === 'id';
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NAV_GROUPS;
    return NAV_GROUPS.map((group) => ({
      ...group,
      tabs: group.tabs.filter(
        (t) =>
          t.labelId.toLowerCase().includes(q) ||
          t.labelEn.toLowerCase().includes(q) ||
          t.descId.toLowerCase().includes(q) ||
          t.descEn.toLowerCase().includes(q) ||
          t.keywords.toLowerCase().includes(q) ||
          group.labelId.toLowerCase().includes(q) ||
          group.labelEn.toLowerCase().includes(q),
      ),
    })).filter((g) => g.tabs.length > 0);
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isId ? 'Menu Navigasi & Pencarian Modul' : 'Navigation & Module Search'}
    >
      <button
        type="button"
        aria-label="Close overlay"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />

      <div className="relative z-10 flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:max-h-[82vh] sm:max-w-2xl sm:rounded-xl">
        {/* Mobile grab handle */}
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-slate-300 sm:hidden" />

        {/* Search Header */}
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isId
                ? 'Cari modul (CAD, FEA, BPMN, LSI, Glosarium, Sheet...)'
                : 'Jump to module (CAD, FEA, BPMN, LSI, Glossary, Sheets...)'
            }
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100"
            aria-label={isId ? 'Tutup menu' : 'Close menu'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Directory */}
        <div className="cad-scroll flex-1 overflow-y-auto p-4 space-y-5">
          {filteredGroups.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              {isId ? 'Tidak ada modul yang cocok.' : 'No matching modules found.'}
            </div>
          ) : (
            filteredGroups.map((group) => (
              <section key={group.id}>
                <h3 className="mb-2 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                  {isId ? group.labelId : group.labelEn}
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {group.tabs.map((tab) => {
                    const Icon = tab.icon;
                    const active = tab.id === activeTab;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          onSelectTab(tab.id);
                          onClose();
                        }}
                        className={`flex min-h-[56px] w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                          active
                            ? 'border-sky-600 bg-sky-50/70 text-sky-950'
                            : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                            active
                              ? 'bg-sky-600 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold sm:text-[13px]">
                            {isId ? tab.labelId : tab.labelEn}
                          </div>
                          <div className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                            {isId ? tab.descId : tab.descEn}
                          </div>
                        </div>
                        <ChevronRight
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'text-sky-600' : 'text-slate-300'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}

          {/* Quick Export & Language Controls */}
          {!query && (
            <section className="border-t border-slate-100 pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                  {isId ? 'Ekspor & Pengaturan Cepat' : 'Quick Export & Language'}
                </h3>
                <div className="flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => onChangeLang('id')}
                    className={`rounded px-2.5 py-1 transition-colors ${
                      lang === 'id' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Bahasa ID
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLang('en')}
                    className={`rounded px-2.5 py-1 transition-colors ${
                      lang === 'en' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPdfExport();
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onHtmlExport();
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2 text-xs font-semibold text-sky-900 hover:bg-sky-100"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span>HTML</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSnapshot();
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <Camera className="h-3.5 w-3.5 shrink-0" />
                  <span>PNG 3D</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {officeFormats.map((item) => (
                  <button
                    key={item.fmt}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOfficeExport(item.fmt);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900"
                  >
                    <FileSpreadsheet className="h-3 w-3 text-emerald-700" />
                    <span className="font-mono font-semibold">{item.ext}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Footer Info */}
        <div className="safe-pb flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
          <span className="truncate font-medium text-slate-700">{modelLabel}</span>
          <span className="hidden font-mono text-[10.5px] sm:inline">Ctrl / ⌘ + K</span>
        </div>
      </div>
    </div>
  );
}
