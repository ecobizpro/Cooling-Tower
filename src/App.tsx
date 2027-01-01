/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  FileText,
  Grid,
  Layers,
  Moon,
  Pause,
  Play,
  Scissors,
  SlidersHorizontal,
  Sun,
  Wind,
  ArrowUpRight,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Search,
  Menu,
} from 'lucide-react';
import { DEFAULT_PARAMS, SCENARIO_PRESETS, runSimulation } from './engine/physics';
import { getPartById } from './data/parts';
import { applySeriesModelPreset } from './data/towerSeriesData';
import { I18N } from './i18n/translations';
import type {
  CameraPreset,
  ContourMode,
  CutawayMode,
  DesignRevisionEntry,
  DisplayMode,
  InspectorTab,
  Lang,
  ScenarioId,
  SimParams,
  TabId,
} from './types/engineering';
import { CadViewport, type CadViewportHandle } from './components/CadViewport';
import { LeftTreePanel } from './components/LeftTreePanel';
import { RightInspectorPanel } from './components/RightInspectorPanel';
import { ThermoView } from './components/ThermoView';
import { FeaView } from './components/FeaView';
import { CfdView } from './components/CfdView';
import { NoiseView } from './components/NoiseView';
import { CurvesView } from './components/CurvesView';
import { Drawing2DView } from './components/Drawing2DView';
import { FormulasView } from './components/FormulasView';
import { WaterBmpView } from './components/WaterBmpView';
import { FundamentalsView } from './components/FundamentalsView';
import { ManualView } from './components/ManualView';
import { GlossaryView } from './components/GlossaryView';
import { WorkflowBpmnView } from './components/WorkflowBpmnView';
import { RecursiveAuditorView } from './components/RecursiveAuditorView';
import { RecursiveProblemView } from './components/RecursiveProblemView';
import { RecursiveSolverView } from './components/RecursiveSolverView';
import { RecursiveProblemSolverView } from './components/RecursiveProblemSolverView';
import { SeriesCatalogView } from './components/SeriesCatalogView';
import { QuickNavModal } from './components/QuickNavModal';
import {
  ALL_NAV_TABS,
  NAV_GROUPS,
  getGroupForTab,
  type NavGroupId,
} from './data/navConfig';
import { generatePdfReport } from './utils/pdfReport';
import { exportStandaloneHtml } from './utils/exportStandaloneHtml';
import { exportOfficeSuite, type OfficeExportFormat } from './utils/exportOfficeSuite';
import { applyWatermarkToDataUrl, preloadWatermark } from './utils/watermark';
import {
  clearDesignStorage,
  computeParamDiffs,
  getNextRevCode,
  loadStoredParams,
  loadStoredRevisions,
  saveStoredParams,
  saveStoredRevisions,
} from './utils/revisionTracker';

const OFFICE_FORMATS: { fmt: OfficeExportFormat; label: string; ext: string; group: string }[] = [
  { fmt: 'docx', label: 'Word Document', ext: '.docx', group: 'MS Office' },
  { fmt: 'xlsx', label: 'Excel Workbook', ext: '.xlsx', group: 'MS Office' },
  { fmt: 'pptx', label: 'PowerPoint Deck', ext: '.pptx', group: 'MS Office' },
  { fmt: 'odt', label: 'OpenDocument Text', ext: '.odt', group: 'OpenData / ODF' },
  { fmt: 'ods', label: 'OpenDocument Sheet', ext: '.ods', group: 'OpenData / ODF' },
  { fmt: 'odp', label: 'OpenDocument Slides', ext: '.odp', group: 'OpenData / ODF' },
  { fmt: 'csv', label: 'CSV Data Table', ext: '.csv', group: 'OpenData / ODF' },
];

interface StandaloneBoot {
  lang?: Lang;
  activeTab?: TabId;
  params?: Partial<SimParams>;
  viewportDark?: boolean;
}

function readStandaloneBoot(): StandaloneBoot {
  if (typeof window === 'undefined') return {};
  return (window as unknown as { __COOLWORKS_BOOT__?: StandaloneBoot }).__COOLWORKS_BOOT__ ?? {};
}

export default function App() {
  const boot = useMemo(() => readStandaloneBoot(), []);
  const [lang, setLang] = useState<Lang>(boot.lang === 'en' ? 'en' : 'id');
  const [activeTab, setActiveTab] = useState<TabId>(
    boot.activeTab && ALL_NAV_TABS.includes(boot.activeTab) ? boot.activeTab : 'cad',
  );
  const [lastTabByGroup, setLastTabByGroup] = useState<Partial<Record<NavGroupId, TabId>>>({});
  const [params, setParams] = useState<SimParams>(() => {
    const stored = loadStoredParams();
    return {
      ...DEFAULT_PARAMS,
      ...(stored ?? {}),
      ...(boot.params ?? {}),
    };
  });
  const [revisionLog, setRevisionLog] = useState<DesignRevisionEntry[]>(() =>
    loadStoredRevisions(),
  );
  const [activeScenario, setActiveScenario] = useState<ScenarioId>('standard');

  // CAD Workbench State
  const [displayMode, setDisplayMode] = useState<DisplayMode>('shadedEdges');
  const [contourMode, setContourMode] = useState<ContourMode>('cad');
  const [cutawayMode, setCutawayMode] = useState<CutawayMode>('closed');
  const [sectionView, setSectionView] = useState(false);
  const [sectionOffset, setSectionOffset] = useState(0.5);
  const [explode, setExplode] = useState(0);
  const [paused, setPaused] = useState(false);
  const [showStreamlines, setShowStreamlines] = useState(true);
  const [showMesh, setShowMesh] = useState(false);
  const [showVectors, setShowVectors] = useState(true);
  const [hiddenParts, setHiddenParts] = useState<Set<string>>(new Set());
  const [selectedPart, setSelectedPart] = useState<string | null>(null);
  const [drawingTargetPart, setDrawingTargetPart] = useState<string | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('thermo');
  const [viewportDark, setViewportDark] = useState<boolean>(() => {
    if (typeof boot.viewportDark === 'boolean') return boot.viewportDark;
    try {
      const saved = window.localStorage.getItem('cw_viewport_dark');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('cw_viewport_dark', String(viewportDark));
    } catch {
      // Ignore storage errors inside restricted iframes
    }
  }, [viewportDark]);

  useEffect(() => {
    saveStoredParams(params);
  }, [params]);

  useEffect(() => {
    saveStoredRevisions(revisionLog);
  }, [revisionLog]);

  // Responsive mobile & desktop drawer/panel states
  const [mobileTreeOpen, setMobileTreeOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [desktopTreeOpen, setDesktopTreeOpen] = useState(true);
  const [desktopInspectorOpen, setDesktopInspectorOpen] = useState(true);
  const [exportMenu, setExportMenu] = useState<{ top: number; left: number } | null>(null);
  const [quickNavOpen, setQuickNavOpen] = useState(false);
  const [exportingFmt, setExportingFmt] = useState<string | null>(null);

  useEffect(() => {
    preloadWatermark();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setExportMenu(null);
        setQuickNavOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') {
        setMobileTreeOpen(false);
        setMobileInspectorOpen(false);
        setExportMenu(null);
        setQuickNavOpen(false);
      }
    };
    const closeMenu = () => setExportMenu(null);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', closeMenu);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', closeMenu);
    };
  }, []);

  // Solve feedback toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isSolving, setIsSolving] = useState(false);

  const viewportRef = useRef<CadViewportHandle | null>(null);
  const lastRawSnapshotRef = useRef<string>('');
  const dict = I18N[lang];

  const results = useMemo(() => runSimulation(params), [params]);
  const selectedPartDef = getPartById(selectedPart);

  const handleOpenPartSheet = (partId: string) => {
    const snap = viewportRef.current?.captureSnapshot(false);
    if (snap) lastRawSnapshotRef.current = snap;
    setDrawingTargetPart(partId);
    setActiveTab('drawing');
  };

  const getBestRawSnapshot = () => {
    const live = viewportRef.current?.captureSnapshot(false);
    if (live) {
      lastRawSnapshotRef.current = live;
      return live;
    }
    return lastRawSnapshotRef.current;
  };

  const activeGroup = useMemo(() => getGroupForTab(activeTab), [activeTab]);

  const handleSelectTab = (t: TabId) => {
    if (activeTab === 'cad' && t !== 'cad') {
      const snap = viewportRef.current?.captureSnapshot(false);
      if (snap) lastRawSnapshotRef.current = snap;
    }
    const grp = getGroupForTab(t);
    setLastTabByGroup((prev) => ({ ...prev, [grp.id]: t }));
    setExportMenu(null);
    setActiveTab(t);
  };

  const handleSelectGroup = (groupId: NavGroupId) => {
    const group = NAV_GROUPS.find((g) => g.id === groupId);
    if (!group) return;
    if (activeGroup.id === groupId) return;
    const target = lastTabByGroup[groupId] ?? group.defaultTab;
    handleSelectTab(target);
  };

  const flashToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 2600);
  };

  const updateParam = <K extends keyof SimParams>(key: K, val: SimParams[K]) => {
    setParams((prev) => ({ ...prev, [key]: val }));
  };

  const applyParamsPatch = (
    patch: Partial<SimParams>,
    source: 'solver' | 'calculator' = 'calculator',
  ) => {
    const keys = Object.keys(patch) as (keyof SimParams)[];
    const nextParams: SimParams = { ...params, ...patch };
    const changes = computeParamDiffs(params, nextParams, keys);
    if (changes.length === 0) {
      flashToast(
        lang === 'id'
          ? 'Tidak ada perubahan parameter untuk diterapkan'
          : 'No parameter changes to apply',
      );
      return;
    }

    const revCode = getNextRevCode(revisionLog.length);
    const now = new Date();
    const stamp = now.toISOString().replace('T', ' ').slice(0, 16);
    const entry: DesignRevisionEntry = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      revCode,
      timestamp: stamp,
      modelId: nextParams.seriesModelId ?? 'XF-250',
      source,
      summaryId:
        source === 'solver'
          ? `Optimasi Recursive Solver (${changes.length} parameter)`
          : `Kalkulator Rumus (${changes.length} parameter)`,
      summaryEn:
        source === 'solver'
          ? `Recursive Solver optimization (${changes.length} params)`
          : `Formula Calculator patch (${changes.length} params)`,
      changes,
    };

    setParams(nextParams);
    setRevisionLog((prev) => [...prev, entry]);
    flashToast(
      lang === 'id'
        ? `${revCode} diterapkan & disinkronkan ke Katalog, CAD 3D & Gambar 2D`
        : `${revCode} applied & synced to Catalog, 3D CAD & 2D Drawings`,
    );
  };

  const handleResetDesign = () => {
    clearDesignStorage();
    setParams(DEFAULT_PARAMS);
    setRevisionLog([]);
    setActiveScenario('standard');
    flashToast(
      lang === 'id'
        ? 'Desain & riwayat revisi direset ke baseline REV A'
        : 'Design & revision log reset to baseline REV A',
    );
  };

  const handleLoadProblemCase = (patch: Partial<SimParams>, caseLabel: string) => {
    setParams((prev) => ({ ...prev, ...patch }));
    flashToast(
      lang === 'id'
        ? `Kasus uji "${caseLabel}" dimuat ke Recursive Problem Solver`
        : `Test case "${caseLabel}" loaded into Recursive Problem Solver`,
    );
  };

  const handleLoadSeriesModel = (modelId: string) => {
    const patch = applySeriesModelPreset(modelId);
    setParams((prev) => ({ ...prev, ...patch }));
    setCutawayMode('closed');
    setActiveTab('cad');
    flashToast(
      lang === 'id'
        ? `Model ${modelId} (${patch.seriesCells ?? 1} sel) dimuat ke CAD 3D`
        : `${modelId} (${patch.seriesCells ?? 1} cell) loaded into 3D CAD`,
    );
  };

  const handleSelectSeriesModel = (modelId: string) => {
    const patch = applySeriesModelPreset(modelId);
    setParams((prev) => ({ ...prev, ...patch }));
    flashToast(
      lang === 'id'
        ? `Geometri disesuaikan ke ${modelId} (${patch.seriesCells ?? 1} sel)`
        : `Geometry synced to ${modelId} (${patch.seriesCells ?? 1} cell)`,
    );
  };

  const selectScenario = (id: ScenarioId) => {
    setActiveScenario(id);
    setParams((prev) => ({ ...prev, ...SCENARIO_PRESETS[id] }));
  };

  const togglePartVisibility = (id: string) => {
    setHiddenParts((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleRunSolve = () => {
    setIsSolving(true);
    window.setTimeout(() => {
      setIsSolving(false);
      flashToast(dict.solvedToast);
    }, 360);
  };

  const handleSnapshot = async () => {
    const raw = getBestRawSnapshot();
    if (!raw) {
      flashToast(lang === 'id' ? 'Buka tab Perakitan CAD untuk mengambil snapshot' : 'Open CAD Assembly tab to take snapshot');
      return;
    }
    const watermarked = await applyWatermarkToDataUrl(raw);
    const a = document.createElement('a');
    a.href = watermarked || raw;
    a.download = `CoolWorks_${params.seriesModelId ?? 'XF'}_Snapshot_MST.png`;
    a.click();
    flashToast(lang === 'id' ? 'Snapshot PNG 3D (watermark MST) tersimpan' : 'Watermarked 3D PNG snapshot saved');
  };

  const handlePdfExport = async () => {
    const snap = getBestRawSnapshot();
    await generatePdfReport(lang, params, results, snap);
    flashToast(lang === 'id' ? 'Laporan PDF (watermark MST) diunduh' : 'Watermarked PDF Report downloaded');
  };

  const handleOfflineHtmlExport = async () => {
    const snap = getBestRawSnapshot();
    const mode = await exportStandaloneHtml(lang, params, results, snap, {
      viewportDark,
      activeTab,
    });
    flashToast(
      mode === 'full'
        ? lang === 'id'
          ? 'Webapp standalone HTML offline lengkap diunduh'
          : 'Full standalone offline HTML webapp exported'
        : lang === 'id'
          ? 'Laporan HTML offline (watermark MST) diunduh'
          : 'Offline HTML report exported',
    );
  };

  const toggleExportMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (exportMenu) {
      setExportMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuW = 248;
    const left = Math.max(8, Math.min(rect.right - menuW, window.innerWidth - menuW - 8));
    setExportMenu({ top: rect.bottom + 6, left });
  };

  const handleOfficeExport = async (fmt: OfficeExportFormat) => {
    setExportMenu(null);
    setExportingFmt(fmt);
    try {
      const snap = getBestRawSnapshot();
      await exportOfficeSuite(fmt, lang, params, results, snap);
      flashToast(
        lang === 'id'
          ? `File .${fmt.toUpperCase()} (watermark MST) diunduh`
          : `Watermarked .${fmt.toUpperCase()} file exported`,
      );
    } finally {
      setExportingFmt(null);
    }
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* Top Header Bar: 3-zone clean contract on Desktop + crisp compact bar on Mobile */}
      <header className="no-print shrink-0 border-b border-slate-200 bg-white">
        {/* Row 1: Wordmark — 5 Primary Group Tabs (desktop) — Quick Search / Lang / Run */}
        <div className="flex h-12 items-center justify-between gap-3 px-3 md:gap-6 md:px-4">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleSelectTab('cad')}
            className="shrink-0 whitespace-nowrap text-sm font-bold tracking-tight text-slate-900 hover:text-sky-700 transition-colors"
          >
            {dict.appName}
          </button>

          {/* Zone 2: 5 Primary Group Tabs (zero horizontal scroll on desktop!) */}
          <nav
            aria-label={lang === 'id' ? 'Navigasi Utama' : 'Primary Navigation'}
            className="hidden items-center gap-1 lg:flex"
          >
            {NAV_GROUPS.map((group) => {
              const Icon = group.icon;
              const active = activeGroup.id === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => handleSelectGroup(group.id)}
                  className={`relative inline-flex h-12 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-sky-700 text-slate-950'
                      : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? 'text-sky-700' : 'text-slate-400'}`} />
                  <span>{lang === 'id' ? group.shortLabelId : group.shortLabelEn}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Quick Search/Menu + Lang (desktop) + Primary Action */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setQuickNavOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-900"
              aria-label={lang === 'id' ? 'Cari modul & menu cepat' : 'Search modules & quick menu'}
            >
              <Search className="h-3.5 w-3.5 hidden sm:block text-slate-400" />
              <Menu className="h-4 w-4 sm:hidden text-slate-700" />
              <span className="hidden md:inline">{lang === 'id' ? 'Cari...' : 'Search...'}</span>
              <kbd className="hidden rounded border border-slate-200 bg-white px-1 font-mono text-[10px] text-slate-400 xl:inline">
                ⌘K
              </kbd>
            </button>

            {/* ID | EN Switcher (visible on sm+, also inside mobile QuickNav sheet) */}
            <div className="hidden items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold sm:flex">
              <button
                type="button"
                onClick={() => setLang('id')}
                className={`rounded px-2 py-0.5 transition-colors ${
                  lang === 'id' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded px-2 py-0.5 transition-colors ${
                  lang === 'en' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={handleRunSolve}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-slate-900 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 sm:px-3"
              aria-label={dict.runSolve}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSolving ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isSolving ? dict.solving : dict.runSolve}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Contextual Sub-Tab Strip (always concise: only 2–5 sub-tabs) + Unified Export Button */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/75 px-2.5 py-1.5 sm:px-4">
          <nav
            aria-label={lang === 'id' ? activeGroup.labelId : activeGroup.labelEn}
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
          >
            <span className="mr-1.5 hidden shrink-0 text-[11px] font-medium text-slate-400 md:inline">
              {lang === 'id' ? activeGroup.labelId : activeGroup.labelEn}
            </span>
            {activeGroup.tabs.map((tab) => {
              const SubIcon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors sm:min-h-[30px] ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/90'
                      : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                  }`}
                >
                  <SubIcon className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-sky-700' : 'text-slate-400'}`} />
                  <span className="sm:hidden">{lang === 'id' ? tab.shortLabelId : tab.shortLabelEn}</span>
                  <span className="hidden sm:inline">{lang === 'id' ? tab.labelId : tab.labelEn}</span>
                </button>
              );
            })}
          </nav>

          {/* Single Unified Export Trigger (accessible from EVERY tab!) */}
          <button
            type="button"
            onClick={toggleExportMenu}
            aria-expanded={Boolean(exportMenu)}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 sm:h-7"
          >
            <Download className="h-3.5 w-3.5 text-sky-700" />
            <span>{exportingFmt ? `.${exportingFmt}...` : lang === 'id' ? 'Ekspor' : 'Export'}</span>
            <ChevronDown className="h-3 w-3 text-slate-400" />
          </button>
        </div>
      </header>

      {/* Secondary CAD Ribbon Toolbar (visible only on CAD tab) */}
      {activeTab === 'cad' && (
        <div className="no-print shrink-0 border-b border-slate-200 bg-white px-2.5 py-1.5 sm:px-3">
          {/* Compact Mobile Quick Strip (CAD drawers + quick tools) */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-[11px] lg:hidden">
            <button
              type="button"
              onClick={() => setMobileTreeOpen(true)}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 font-semibold text-slate-800"
            >
              <PanelLeftOpen className="h-3.5 w-3.5" />
              <span>{dict.componentsBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileInspectorOpen(true)}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 font-semibold text-slate-800"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{dict.parametersBtn}</span>
            </button>
            <select
              value={activeScenario}
              onChange={(e) => selectScenario(e.target.value as ScenarioId)}
              aria-label={dict.scenarioLabel}
              className="min-w-[100px] shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-800 focus:border-sky-500 focus:outline-none"
            >
              {(['standard', 'peak', 'summer', 'eco', 'fanTrip'] as ScenarioId[]).map((sc) => (
                <option key={sc} value={sc}>{dict.scenarios[sc]}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setMobileToolsOpen((v) => !v)}
              className={`ml-auto inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1.5 font-semibold transition-colors ${
                mobileToolsOpen
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <span>{lang === 'id' ? 'Alat' : 'Tools'}</span>
              {mobileToolsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>

          {/* Full Ribbon Rows (always shown on md+, collapsible on mobile) */}
          <div className={`${mobileToolsOpen ? 'mt-2 space-y-2 border-t border-slate-100 pt-2' : 'hidden'} md:mt-0 md:block md:space-y-1.5 md:border-t-0 md:pt-0`}>
          {/* Ribbon Row 1: Scenarios + Display + Cutaway + Section + Explode */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto text-[11px]">
            <span className="shrink-0 text-slate-400">{dict.scenarioLabel}:</span>
            <div className="flex shrink-0 items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 p-0.5">
              {(['standard', 'peak', 'summer', 'eco', 'fanTrip'] as ScenarioId[]).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => selectScenario(sc)}
                  className={`whitespace-nowrap rounded px-2 py-0.5 font-medium transition-colors ${
                    activeScenario === sc
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  {dict.scenarios[sc]}
                </button>
              ))}
            </div>

            <span className="h-4 w-px shrink-0 bg-slate-200" />

            <span className="shrink-0 text-slate-400">{dict.cutawayLabel}:</span>
            <div className="flex shrink-0 items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 p-0.5">
              {(['closed', 'half', 'quarter'] as CutawayMode[]).map((cm) => (
                <button
                  key={cm}
                  type="button"
                  onClick={() => setCutawayMode(cm)}
                  className={`whitespace-nowrap rounded px-2 py-0.5 font-medium transition-colors ${
                    cutawayMode === cm ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {dict.cutaways[cm]}
                </button>
              ))}
            </div>

            <select
              value={displayMode}
              onChange={(e) => setDisplayMode(e.target.value as DisplayMode)}
              className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-sky-500 focus:outline-none"
            >
              <option value="shadedEdges">{dict.displayMode.shadedEdges}</option>
              <option value="shaded">{dict.displayMode.shaded}</option>
              <option value="wireframe">{dict.displayMode.wireframe}</option>
              <option value="translucent">{dict.displayMode.translucent}</option>
            </select>

            <button
              type="button"
              onClick={() => setSectionView((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 font-medium transition-colors ${
                sectionView
                  ? 'border-sky-600 bg-sky-50 text-sky-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Scissors className="h-3.5 w-3.5" />
              {dict.sectionView}
            </button>

            {sectionView && (
              <div className="flex shrink-0 items-center gap-1.5">
                <input
                  type="range"
                  className="cad-slider w-20"
                  min={-3.5}
                  max={3.5}
                  step={0.1}
                  value={sectionOffset}
                  onChange={(e) => setSectionOffset(parseFloat(e.target.value))}
                />
              </div>
            )}

            <div className="flex shrink-0 items-center gap-2 pl-1">
              <span className="text-slate-500">{dict.explode}</span>
              <input
                type="range"
                className="cad-slider w-24"
                min={0}
                max={100}
                step={2}
                value={explode}
                onChange={(e) => setExplode(parseInt(e.target.value, 10))}
              />
              <span className="w-8 font-mono tabular-nums text-slate-700">{explode}%</span>
            </div>
          </div>

          {/* Ribbon Row 2: Contour + Overlays + Export Tools */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-[11px]">
            <select
              value={contourMode}
              onChange={(e) => setContourMode(e.target.value as ContourMode)}
              className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-800 focus:border-sky-500 focus:outline-none"
            >
              <option value="cad">{dict.contours.cad}</option>
              <option value="cfd">{dict.contours.cfd}</option>
              <option value="thermal">{dict.contours.thermal}</option>
              <option value="fea">{dict.contours.fea}</option>
              <option value="acoustic">{dict.contours.acoustic}</option>
            </select>

            <button
              type="button"
              onClick={() => setShowStreamlines((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 font-medium ${
                showStreamlines ? 'border-sky-400 bg-sky-50 text-sky-800' : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Wind className="h-3.5 w-3.5" />
              {dict.streamlines}
            </button>

            <button
              type="button"
              onClick={() => setShowMesh((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 font-medium ${
                showMesh ? 'border-sky-400 bg-sky-50 text-sky-800' : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Grid className="h-3.5 w-3.5" />
              {dict.mesh}
            </button>

            <button
              type="button"
              onClick={() => setShowVectors((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 font-medium ${
                showVectors ? 'border-emerald-400 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              {dict.vectors}
            </button>

            <button
              type="button"
              onClick={() => setPaused((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-700 hover:bg-slate-50"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {paused ? dict.resumeFan : dict.pauseFan}
            </button>

            <button
              type="button"
              onClick={() => setViewportDark((v) => !v)}
              aria-pressed={viewportDark}
              title={
                lang === 'id'
                  ? viewportDark
                    ? 'Beralih ke Mode Terang viewport 3D'
                    : 'Beralih ke Mode Gelap viewport 3D'
                  : viewportDark
                    ? 'Switch 3D viewport to Light Mode'
                    : 'Switch 3D viewport to Dark Mode'
              }
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 font-medium transition-colors ${
                viewportDark
                  ? 'border-slate-700 bg-slate-900 text-amber-300 hover:bg-slate-800'
                  : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              {viewportDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              {lang === 'id' ? (viewportDark ? 'Mode Gelap' : 'Mode Terang') : viewportDark ? 'Dark Mode' : 'Light Mode'}
            </button>

            <span className="h-4 w-px shrink-0 bg-slate-200" />

            <button
              type="button"
              onClick={handleSnapshot}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-700 hover:bg-slate-50"
            >
              <Camera className="h-3.5 w-3.5" />
              {dict.snapshot}
            </button>

            {/* Desktop Panel Collapse Toggles */}
            <div className="ml-auto hidden shrink-0 items-center gap-1 lg:flex">
              <button
                type="button"
                onClick={() => setDesktopTreeOpen((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium transition-colors ${
                  desktopTreeOpen
                    ? 'border-slate-300 bg-slate-100 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-500 hover:text-slate-900'
                }`}
                title={lang === 'id' ? 'Tampilkan/sembunyikan pohon komponen' : 'Toggle parts tree'}
              >
                {desktopTreeOpen ? <PanelLeftClose className="h-3.5 w-3.5" /> : <PanelLeftOpen className="h-3.5 w-3.5" />}
                <span>{dict.componentsBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setDesktopInspectorOpen((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium transition-colors ${
                  desktopInspectorOpen
                    ? 'border-slate-300 bg-slate-100 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-500 hover:text-slate-900'
                }`}
                title={lang === 'id' ? 'Tampilkan/sembunyikan panel parameter' : 'Toggle parameters panel'}
              >
                {desktopInspectorOpen ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
                <span>{dict.parametersBtn}</span>
              </button>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {activeTab === 'cad' ? (
          <>
            {/* Desktop Left Assembly Tree (collapsible) */}
            {desktopTreeOpen && (
              <div className="hidden h-full w-[264px] shrink-0 lg:block xl:w-[276px]">
                <LeftTreePanel
                  lang={lang}
                  results={results}
                  selectedPart={selectedPart}
                  hiddenParts={hiddenParts}
                  onSelectPart={setSelectedPart}
                  onToggleVisibility={togglePartVisibility}
                  onShowAll={() => setHiddenParts(new Set())}
                />
              </div>
            )}

            {/* Center 3D CAD Viewport */}
            <div className="relative min-w-0 flex-1 h-full">
              <CadViewport
                ref={viewportRef}
                lang={lang}
                params={params}
                results={results}
                displayMode={displayMode}
                contourMode={contourMode}
                cutawayMode={cutawayMode}
                sectionView={sectionView}
                sectionOffset={sectionOffset}
                explode={explode}
                paused={paused}
                showStreamlines={showStreamlines}
                showMesh={showMesh}
                showVectors={showVectors}
                hiddenParts={hiddenParts}
                selectedPart={selectedPart}
                cameraPreset={cameraPreset}
                onCameraPresetChange={setCameraPreset}
                onSelectPart={setSelectedPart}
                onOpenPartSheet={handleOpenPartSheet}
                darkMode={viewportDark}
              />
            </div>

            {/* Desktop Right Simulation Inspector (collapsible) */}
            {desktopInspectorOpen && (
              <div className="hidden h-full w-[288px] shrink-0 lg:block xl:w-[304px]">
              <RightInspectorPanel
                lang={lang}
                tab={inspectorTab}
                onTabChange={setInspectorTab}
                params={params}
                results={results}
                activeScenario={activeScenario}
                onSelectScenario={selectScenario}
                onUpdateParam={updateParam}
                onSelectSeriesModel={handleSelectSeriesModel}
              />
              </div>
            )}

            {/* Mobile Slide-over Drawers */}
            {mobileTreeOpen && (
              <div className="fixed inset-0 z-40 flex lg:hidden">
                <div className="h-full w-[290px] max-w-[85vw] shadow-xl">
                  <LeftTreePanel
                    lang={lang}
                    results={results}
                    selectedPart={selectedPart}
                    hiddenParts={hiddenParts}
                    onSelectPart={setSelectedPart}
                    onToggleVisibility={togglePartVisibility}
                    onShowAll={() => setHiddenParts(new Set())}
                    onCloseMobile={() => setMobileTreeOpen(false)}
                  />
                </div>
                <button
                  type="button"
                  aria-label="Close overlay"
                  className="flex-1 bg-slate-900/35"
                  onClick={() => setMobileTreeOpen(false)}
                />
              </div>
            )}

            {mobileInspectorOpen && (
              <div className="fixed inset-0 z-40 flex justify-end lg:hidden">
                <button
                  type="button"
                  aria-label="Close overlay"
                  className="flex-1 bg-slate-900/35"
                  onClick={() => setMobileInspectorOpen(false)}
                />
                <div className="h-full w-[300px] max-w-[88vw] shadow-xl">
                  <RightInspectorPanel
                    lang={lang}
                    tab={inspectorTab}
                    onTabChange={setInspectorTab}
                    params={params}
                    results={results}
                    activeScenario={activeScenario}
                    onSelectScenario={selectScenario}
                    onUpdateParam={updateParam}
                    onSelectSeriesModel={handleSelectSeriesModel}
                    onCloseMobile={() => setMobileInspectorOpen(false)}
                  />
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex h-full w-full flex-col overflow-hidden">
            <div className="min-h-0 flex-1 overflow-hidden">
              {activeTab === 'catalog' && (
                <SeriesCatalogView
                  lang={lang}
                  params={params}
                  revisionLog={revisionLog}
                  onLoadModelToCad={handleLoadSeriesModel}
                  onResetDesign={handleResetDesign}
                  onOpenDrawing={() => handleSelectTab('drawing')}
                />
              )}
              {activeTab === 'drawing' && (
                <Drawing2DView
                  lang={lang}
                  params={params}
                  results={results}
                  initialPartId={drawingTargetPart}
                  revisionLog={revisionLog}
                  onResetDesign={handleResetDesign}
                />
              )}
              {activeTab === 'thermo' && <ThermoView lang={lang} params={params} results={results} onUpdateParam={updateParam} />}
              {activeTab === 'fea' && <FeaView lang={lang} params={params} results={results} onUpdateParam={updateParam} />}
              {activeTab === 'cfd' && <CfdView lang={lang} params={params} results={results} onUpdateParam={updateParam} />}
              {activeTab === 'noise' && <NoiseView lang={lang} params={params} results={results} onUpdateParam={updateParam} />}
              {activeTab === 'curves' && <CurvesView lang={lang} params={params} results={results} />}
              {activeTab === 'formulas' && (
                <FormulasView
                  lang={lang}
                  params={params}
                  results={results}
                  onApplyParams={(patch) => applyParamsPatch(patch, 'calculator')}
                />
              )}
              {activeTab === 'water' && <WaterBmpView lang={lang} params={params} results={results} onUpdateParam={updateParam} />}
              {activeTab === 'fundamentals' && <FundamentalsView lang={lang} params={params} results={results} />}
              {activeTab === 'manual' && (
                <ManualView
                  lang={lang}
                  params={params}
                  results={results}
                  revisionLog={revisionLog}
                  onJumpTab={handleSelectTab}
                />
              )}
              {activeTab === 'glossary' && <GlossaryView lang={lang} />}
              {activeTab === 'workflow' && <WorkflowBpmnView lang={lang} params={params} results={results} />}
              {activeTab === 'auditor' && (
                <RecursiveAuditorView
                  lang={lang}
                  params={params}
                  results={results}
                  onJumpTab={handleSelectTab}
                />
              )}
              {activeTab === 'problem' && (
                <RecursiveProblemView
                  lang={lang}
                  params={params}
                  results={results}
                  onJumpTab={handleSelectTab}
                />
              )}
              {activeTab === 'solver' && (
                <RecursiveSolverView
                  lang={lang}
                  params={params}
                  onApplyParams={(patch) => applyParamsPatch(patch, 'solver')}
                  onJumpTab={handleSelectTab}
                />
              )}
              {activeTab === 'rps' && (
                <RecursiveProblemSolverView
                  lang={lang}
                  params={params}
                  results={results}
                  revisionLog={revisionLog}
                  onApplyParams={(patch) => applyParamsPatch(patch, 'solver')}
                  onLoadProblemCase={handleLoadProblemCase}
                  onResetDesign={handleResetDesign}
                  onJumpTab={handleSelectTab}
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Unified 5-Column Mobile Bottom Navigation Bar (one-thumb access on ALL tabs!) */}
      <nav
        aria-label={lang === 'id' ? 'Navigasi Bawah Mobile' : 'Mobile Bottom Navigation'}
        className="no-print safe-pb grid shrink-0 grid-cols-5 border-t border-slate-200 bg-white lg:hidden"
      >
        {NAV_GROUPS.map((group) => {
          const Icon = group.icon;
          const active = activeGroup.id === group.id;
          return (
            <button
              key={group.id}
              type="button"
              onClick={() => handleSelectGroup(group.id)}
              className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10.5px] transition-colors active:bg-slate-100 ${
                active ? 'font-bold text-sky-700' : 'font-medium text-slate-500'
              }`}
            >
              {active && (
                <span className="absolute top-0 left-3 right-3 h-0.5 rounded-full bg-sky-700" />
              )}
              <Icon className={`h-4.5 w-4.5 ${active ? 'text-sky-700' : 'text-slate-500'}`} />
              <span className="max-w-full truncate">
                {lang === 'id' ? group.shortLabelId : group.shortLabelEn}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Engineering Status Bar (desktop) */}
      <footer className="no-print hidden h-7 shrink-0 items-center justify-between gap-4 border-t border-slate-200 bg-white px-3 text-[11px] tabular-nums text-slate-600 lg:flex">
        <div className="flex min-w-0 items-center gap-1.5 truncate">
          <Layers className="h-3 w-3 shrink-0 text-slate-400" />
          <span className="truncate font-medium text-slate-800">
            {selectedPartDef
              ? `${lang === 'id' ? selectedPartDef.nameId : selectedPartDef.nameEn} (${selectedPartDef.code}) · ${selectedPartDef.material}`
              : `${params.seriesModelId ?? 'XF-250'} (${params.seriesCells ?? 1} ${lang === 'id' ? 'Sel' : 'Cell'} Crossflow) · ${params.towerWidth.toFixed(1)}×${params.towerHeight.toFixed(1)} m · ${results.totalOperatingMassTon.toFixed(1)} t op`}
          </span>
        </div>
        <div className="hidden shrink-0 items-center gap-3 font-mono text-[10.5px] text-slate-700 md:flex">
          <span>Q {(results.heatDutyKw / 1000).toFixed(2)} MW</span>
          <span>R {results.rangeC.toFixed(1)}°C</span>
          <span>A {results.approachC.toFixed(1)}°C</span>
          <span>L/G {results.lgRatio.toFixed(2)}</span>
          <span>η {results.thermalEfficiencyPct.toFixed(1)}%</span>
          <span>{results.motorPowerKw.toFixed(1)} kW</span>
          <span>{results.splAtObserverDba.toFixed(1)} dBA</span>
          <span className="font-semibold text-slate-500">SI / MMGS</span>
        </div>
      </footer>

      {/* Unified Export Popover Menu (PDF, Offline HTML, Snapshot PNG, Office / ODF) */}
      {exportMenu && (
        <>
          <button
            type="button"
            aria-label="Close export menu"
            className="fixed inset-0 z-40 cursor-default bg-transparent"
            onClick={() => setExportMenu(null)}
          />
          <div
            className="fixed z-50 w-60 rounded-lg border border-slate-200 bg-white p-1.5 shadow-xl"
            style={{ top: exportMenu.top, left: exportMenu.left }}
            role="menu"
          >
            <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              {lang === 'id' ? 'Laporan & Aplikasi Offline' : 'Reports & Offline App'}
            </div>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setExportMenu(null);
                handlePdfExport();
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-slate-800 transition-colors hover:bg-amber-50 hover:text-amber-950"
            >
              <FileText className="h-3.5 w-3.5 text-amber-700" />
              <span className="flex-1">{dict.pdfReport}</span>
              <span className="font-mono text-[10px] text-slate-400">.pdf</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setExportMenu(null);
                handleOfflineHtmlExport();
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-slate-800 transition-colors hover:bg-sky-50 hover:text-sky-950"
            >
              <Download className="h-3.5 w-3.5 text-sky-700" />
              <span className="flex-1">{dict.exportHtml}</span>
              <span className="font-mono text-[10px] text-slate-400">.html</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setExportMenu(null);
                handleSnapshot();
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100"
            >
              <Camera className="h-3.5 w-3.5 text-slate-600" />
              <span className="flex-1">{dict.snapshot} 3D</span>
              <span className="font-mono text-[10px] text-slate-400">.png</span>
            </button>

            <div className="my-1 border-t border-slate-100" />
            <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              MS Office &amp; OpenData
            </div>
            {OFFICE_FORMATS.map((item) => (
              <button
                key={item.fmt}
                type="button"
                role="menuitem"
                onClick={() => handleOfficeExport(item.fmt)}
                className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-900"
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                  {item.label}
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                  {item.ext}
                </span>
              </button>
            ))}
            <div className="mt-1 border-t border-slate-100 px-2 py-1 text-[9.5px] text-slate-400">
              {lang === 'id' ? 'Watermark MST Pasti Nempel tersemat' : 'Includes MST Pasti Nempel watermark'}
            </div>
          </div>
        </>
      )}

      {/* Quick Jump Command Modal / Mobile Bottom Sheet */}
      <QuickNavModal
        open={quickNavOpen}
        lang={lang}
        activeTab={activeTab}
        modelLabel={`${params.seriesModelId ?? 'XF-250'} (${params.seriesCells ?? 1} ${lang === 'id' ? 'Sel' : 'Cell'}) · Q ${(results.heatDutyKw / 1000).toFixed(2)} MW`}
        officeFormats={OFFICE_FORMATS}
        onClose={() => setQuickNavOpen(false)}
        onSelectTab={handleSelectTab}
        onChangeLang={setLang}
        onPdfExport={handlePdfExport}
        onHtmlExport={handleOfflineHtmlExport}
        onSnapshot={handleSnapshot}
        onOfficeExport={handleOfficeExport}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-16 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white shadow-lg lg:bottom-10">
          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span className="truncate">{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
