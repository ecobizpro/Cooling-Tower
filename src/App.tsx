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
} from 'lucide-react';
import { DEFAULT_PARAMS, SCENARIO_PRESETS, runSimulation } from './engine/physics';
import { getPartById } from './data/parts';
import { applySeriesModelPreset } from './data/towerSeriesData';
import { I18N } from './i18n/translations';
import type {
  CameraPreset,
  ContourMode,
  CutawayMode,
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
import { SeriesCatalogView } from './components/SeriesCatalogView';
import { generatePdfReport } from './utils/pdfReport';
import { exportStandaloneHtml } from './utils/exportStandaloneHtml';
import { exportOfficeSuite, type OfficeExportFormat } from './utils/exportOfficeSuite';
import { applyWatermarkToDataUrl, preloadWatermark } from './utils/watermark';

const OFFICE_FORMATS: { fmt: OfficeExportFormat; label: string; ext: string; group: string }[] = [
  { fmt: 'docx', label: 'Word Document', ext: '.docx', group: 'MS Office' },
  { fmt: 'xlsx', label: 'Excel Workbook', ext: '.xlsx', group: 'MS Office' },
  { fmt: 'pptx', label: 'PowerPoint Deck', ext: '.pptx', group: 'MS Office' },
  { fmt: 'odt', label: 'OpenDocument Text', ext: '.odt', group: 'OpenData / ODF' },
  { fmt: 'ods', label: 'OpenDocument Sheet', ext: '.ods', group: 'OpenData / ODF' },
  { fmt: 'odp', label: 'OpenDocument Slides', ext: '.odp', group: 'OpenData / ODF' },
  { fmt: 'csv', label: 'CSV Data Table', ext: '.csv', group: 'OpenData / ODF' },
];

const NAV_TABS: TabId[] = [
  'cad',
  'catalog',
  'drawing',
  'thermo',
  'fea',
  'cfd',
  'noise',
  'curves',
  'formulas',
  'water',
  'fundamentals',
  'manual',
  'glossary',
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
    boot.activeTab && NAV_TABS.includes(boot.activeTab) ? boot.activeTab : 'cad',
  );
  const [params, setParams] = useState<SimParams>(() =>
    boot.params ? { ...DEFAULT_PARAMS, ...boot.params } : DEFAULT_PARAMS,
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

  // Responsive mobile & desktop drawer/panel states
  const [mobileTreeOpen, setMobileTreeOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [desktopTreeOpen, setDesktopTreeOpen] = useState(true);
  const [desktopInspectorOpen, setDesktopInspectorOpen] = useState(true);
  const [officeMenu, setOfficeMenu] = useState<{ top: number; left: number } | null>(null);
  const [exportingFmt, setExportingFmt] = useState<string | null>(null);

  useEffect(() => {
    preloadWatermark();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileTreeOpen(false);
        setMobileInspectorOpen(false);
        setOfficeMenu(null);
      }
    };
    const closeMenu = () => setOfficeMenu(null);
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

  const handleSelectTab = (t: TabId) => {
    if (activeTab === 'cad' && t !== 'cad') {
      const snap = viewportRef.current?.captureSnapshot(false);
      if (snap) lastRawSnapshotRef.current = snap;
    }
    setOfficeMenu(null);
    setActiveTab(t);
  };

  const flashToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 2600);
  };

  const updateParam = <K extends keyof SimParams>(key: K, val: SimParams[K]) => {
    setParams((prev) => ({ ...prev, [key]: val }));
  };

  const applyParamsPatch = (patch: Partial<SimParams>) => {
    setParams((prev) => ({ ...prev, ...patch }));
    flashToast(lang === 'id' ? 'Parameter kalkulator diterapkan ke simulasi' : 'Calculator values applied to simulation');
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

  const toggleOfficeMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (officeMenu) {
      setOfficeMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuW = 224;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - menuW - 8));
    setOfficeMenu({ top: rect.bottom + 6, left });
  };

  const handleOfficeExport = async (fmt: OfficeExportFormat) => {
    setOfficeMenu(null);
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
      {/* Top Header Bar: 2 clean rows on mobile, single crisp CAD row on desktop */}
      <header className="no-print shrink-0 border-b border-slate-200 bg-white">
        <div className="flex h-11 items-center justify-between gap-2 px-3 md:h-12 md:gap-4 md:px-4">
          <div className="flex min-w-0 items-center gap-4">
            <span className="whitespace-nowrap shrink-0 text-sm font-bold tracking-tight text-slate-900">
              {dict.appName}
            </span>
            {/* Desktop inline tabs */}
            <nav className="no-scrollbar hidden items-center gap-1 overflow-x-auto md:flex">
              {NAV_TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleSelectTab(t)}
                  className={`whitespace-nowrap shrink-0 border-b-2 px-2 py-2.5 text-xs font-medium transition-colors ${
                    activeTab === t
                      ? 'border-slate-900 text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {dict.tabs[t]}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* ID | EN Switcher */}
            <div className="flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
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
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 sm:px-3"
              aria-label={dict.runSolve}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSolving ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isSolving ? dict.solving : dict.runSolve}</span>
            </button>
          </div>
        </div>

        {/* Mobile full-width scrollable tab row */}
        <nav className="no-scrollbar flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-2 md:hidden">
          {NAV_TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => handleSelectTab(t)}
              className={`whitespace-nowrap shrink-0 border-b-2 px-2.5 py-2 text-xs font-medium transition-colors ${
                activeTab === t
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {dict.tabs[t]}
            </button>
          ))}
        </nav>
      </header>

      {/* Secondary CAD Ribbon Toolbar (visible on CAD tab) */}
      {activeTab === 'cad' && (
        <div className="no-print shrink-0 border-b border-slate-200 bg-white px-2.5 py-1.5 sm:px-3">
          {/* Compact Mobile Quick Strip */}
          <div className="flex items-center gap-1.5 text-[11px] md:hidden">
            <select
              value={activeScenario}
              onChange={(e) => selectScenario(e.target.value as ScenarioId)}
              aria-label={dict.scenarioLabel}
              className="min-w-0 flex-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-800 focus:border-sky-500 focus:outline-none"
            >
              {(['standard', 'peak', 'summer', 'eco', 'fanTrip'] as ScenarioId[]).map((sc) => (
                <option key={sc} value={sc}>{dict.scenarios[sc]}</option>
              ))}
            </select>
            <select
              value={contourMode}
              onChange={(e) => setContourMode(e.target.value as ContourMode)}
              aria-label="Contour mode"
              className="min-w-0 flex-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-800 focus:border-sky-500 focus:outline-none"
            >
              <option value="cad">{dict.contours.cad}</option>
              <option value="cfd">{dict.contours.cfd}</option>
              <option value="thermal">{dict.contours.thermal}</option>
              <option value="fea">{dict.contours.fea}</option>
              <option value="acoustic">{dict.contours.acoustic}</option>
            </select>
            <button
              type="button"
              onClick={() => setMobileToolsOpen((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1.5 font-semibold transition-colors ${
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

            <button
              type="button"
              onClick={handlePdfExport}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-amber-300 bg-amber-50 px-2 py-1 font-medium text-amber-900 hover:bg-amber-100"
            >
              <FileText className="h-3.5 w-3.5" />
              {dict.pdfReport}
            </button>

            <button
              type="button"
              onClick={handleOfflineHtmlExport}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-sky-300 bg-sky-50 px-2 py-1 font-medium text-sky-900 hover:bg-sky-100"
            >
              <Download className="h-3.5 w-3.5" />
              {dict.exportHtml}
            </button>

            <button
              type="button"
              onClick={toggleOfficeMenu}
              aria-expanded={Boolean(officeMenu)}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 font-medium text-emerald-900 hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{exportingFmt ? `.${exportingFmt}...` : lang === 'id' ? 'Office / ODF' : 'Office / ODF'}</span>
              <ChevronDown className="h-3 w-3" />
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
            {/* Compact export strip on analysis pages */}
            <div className="no-print flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-1.5 text-[11px] sm:justify-end sm:px-4">
              <span className="font-mono text-[10.5px] font-medium text-slate-500 sm:hidden">
                Q {(results.heatDutyKw / 1000).toFixed(2)} MW · A {results.approachC.toFixed(1)}°C
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePdfExport}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 font-medium text-amber-900 hover:bg-amber-100 sm:py-1"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {dict.pdfReport}
                </button>
                <button
                  type="button"
                  onClick={handleOfflineHtmlExport}
                  className="inline-flex items-center gap-1 rounded-md border border-sky-300 bg-sky-50 px-2.5 py-1.5 font-medium text-sky-900 hover:bg-sky-100 sm:py-1"
                >
                  <Download className="h-3.5 w-3.5" />
                  {dict.exportHtml}
                </button>
                <button
                  type="button"
                  onClick={toggleOfficeMenu}
                  aria-expanded={Boolean(officeMenu)}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 font-medium text-emerald-900 hover:bg-emerald-100 sm:py-1"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>{exportingFmt ? `.${exportingFmt}...` : 'Office / ODF'}</span>
                  <ChevronDown className="h-3 w-3" />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden">
              {activeTab === 'catalog' && (
                <SeriesCatalogView
                  lang={lang}
                  params={params}
                  onLoadModelToCad={handleLoadSeriesModel}
                />
              )}
              {activeTab === 'drawing' && (
                <Drawing2DView
                  lang={lang}
                  params={params}
                  results={results}
                  initialPartId={drawingTargetPart}
                />
              )}
              {activeTab === 'thermo' && <ThermoView lang={lang} params={params} results={results} onUpdateParam={updateParam} />}
              {activeTab === 'fea' && <FeaView lang={lang} params={params} results={results} onUpdateParam={updateParam} />}
              {activeTab === 'cfd' && <CfdView lang={lang} params={params} results={results} onUpdateParam={updateParam} />}
              {activeTab === 'noise' && <NoiseView lang={lang} params={params} results={results} onUpdateParam={updateParam} />}
              {activeTab === 'curves' && <CurvesView lang={lang} params={params} results={results} />}
              {activeTab === 'formulas' && <FormulasView lang={lang} params={params} results={results} onApplyParams={applyParamsPatch} />}
              {activeTab === 'water' && <WaterBmpView lang={lang} params={params} results={results} onUpdateParam={updateParam} />}
              {activeTab === 'fundamentals' && <FundamentalsView lang={lang} params={params} results={results} />}
              {activeTab === 'manual' && <ManualView lang={lang} />}
              {activeTab === 'glossary' && <GlossaryView lang={lang} />}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Quick-Action Bottom Dock on CAD tab (one-thumb drawer & flow access) */}
      {activeTab === 'cad' && (
        <nav className="no-print safe-pb grid shrink-0 grid-cols-5 border-t border-slate-200 bg-white lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTreeOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 py-2 text-[10.5px] font-medium text-slate-700 active:bg-slate-100"
          >
            <PanelLeftOpen className="h-4 w-4 text-slate-700" />
            <span className="truncate">{dict.componentsBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileInspectorOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 py-2 text-[10.5px] font-medium text-slate-700 active:bg-slate-100"
          >
            <SlidersHorizontal className="h-4 w-4 text-slate-700" />
            <span className="truncate">{dict.parametersBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowStreamlines((v) => !v)}
            className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10.5px] font-medium active:bg-slate-100 ${
              showStreamlines ? 'text-sky-700 font-semibold' : 'text-slate-500'
            }`}
          >
            <Wind className="h-4 w-4" />
            <span className="truncate">{lang === 'id' ? 'Aliran' : 'Flow'}</span>
          </button>
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            className="flex flex-col items-center justify-center gap-0.5 py-2 text-[10.5px] font-medium text-slate-700 active:bg-slate-100"
          >
            {paused ? <Play className="h-4 w-4 text-emerald-700" /> : <Pause className="h-4 w-4 text-slate-700" />}
            <span className="truncate">{paused ? (lang === 'id' ? 'Putar' : 'Play') : (lang === 'id' ? 'Jeda' : 'Pause')}</span>
          </button>
          <button
            type="button"
            onClick={handlePdfExport}
            className="flex flex-col items-center justify-center gap-0.5 py-2 text-[10.5px] font-medium text-amber-800 active:bg-amber-50"
          >
            <FileText className="h-4 w-4" />
            <span className="truncate">PDF</span>
          </button>
        </nav>
      )}

      {/* Bottom Engineering Status Bar (desktop always; mobile only on analysis tabs) */}
      <footer className={`no-print safe-pb shrink-0 items-center justify-between gap-4 border-t border-slate-200 bg-white px-3 text-[11px] tabular-nums text-slate-600 ${activeTab === 'cad' ? 'hidden h-7 lg:flex' : 'flex min-h-7 py-1 lg:h-7 lg:py-0'}`}>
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

      {/* Fixed Office / OpenDocument Export Menu (never clipped by ribbon scroll) */}
      {officeMenu && (
        <>
          <button
            type="button"
            aria-label="Close export menu"
            className="fixed inset-0 z-40 cursor-default bg-transparent"
            onClick={() => setOfficeMenu(null)}
          />
          <div
            className="fixed z-50 w-56 rounded-lg border border-slate-200 bg-white p-1.5 shadow-xl"
            style={{ top: officeMenu.top, left: officeMenu.left }}
            role="menu"
          >
            <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              {lang === 'id' ? 'MS Office & OpenData' : 'MS Office & OpenData'}
            </div>
            {OFFICE_FORMATS.map((item) => (
              <button
                key={item.fmt}
                type="button"
                role="menuitem"
                onClick={() => handleOfficeExport(item.fmt)}
                className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-900"
              >
                <span className="font-medium">{item.label}</span>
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
