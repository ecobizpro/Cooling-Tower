import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Printer,
  RotateCcw,
  Search,
  Box,
} from 'lucide-react';
import { TOWER_PARTS, getPartById } from '../data/parts';
import { getPartDrawingSpec } from '../data/partDrawingSpecs';
import type { DesignRevisionEntry, Lang, SimParams, SimResults } from '../types/engineering';
import { Part3DPreview, type Part3DPreviewHandle } from './Part3DPreview';
import { PartDetailDrawingSvg } from './PartDetailDrawingSvg';
import {
  exportGaSheet00Pdf,
  exportSinglePartSheetPdf,
  exportAllPartSheetsPdfBook,
} from '../utils/partDrawingPdf';
import { MST_WATERMARK_SRC, MST_WATERMARK_TEXT, ensureWatermarkAsset } from '../utils/watermark';

interface Drawing2DViewProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
  initialPartId?: string | null;
  revisionLog?: DesignRevisionEntry[];
  onResetDesign?: () => void;
}

export function Drawing2DView({
  lang,
  params,
  results,
  initialPartId,
  revisionLog = [],
  onResetDesign,
}: Drawing2DViewProps) {
  const isId = lang === 'id';
  const gaSvgRef = useRef<SVGSVGElement | null>(null);
  const part3dRef = useRef<Part3DPreviewHandle | null>(null);

  const latestRev = revisionLog.length > 0 ? revisionLog[revisionLog.length - 1] : null;
  const revCode = latestRev ? latestRev.revCode : 'REV A';
  const revSourceTag = latestRev
    ? latestRev.source === 'solver'
      ? 'SOLVER SYNCED'
      : latestRev.source === 'calculator'
        ? 'CALC SYNCED'
        : 'MODIFIED'
    : 'AS-BUILT 3D SYNCED';
  const revStamp = `${revCode} · ${revSourceTag}`;

  // 'ga' = Sheet 00 General Assembly, otherwise part.id = Sheet 01..26
  const [selectedSheet, setSelectedSheet] = useState<string>(initialPartId || 'ga');
  const [search, setSearch] = useState('');
  const [live3dInteractive, setLive3dInteractive] = useState(true);
  const [capturedSnap, setCapturedSnap] = useState<string>('');
  const [bookProgress, setBookProgress] = useState<string | null>(null);

  useEffect(() => {
    if (initialPartId) {
      setSelectedSheet(initialPartId);
    }
  }, [initialPartId]);

  // Capture crisp 3D image after part loads for SVG/Print fallback
  useEffect(() => {
    if (selectedSheet === 'ga') return;
    const t = window.setTimeout(() => {
      const snap = part3dRef.current?.capturePng();
      if (snap) setCapturedSnap(snap);
    }, 320);
    return () => clearTimeout(t);
  }, [selectedSheet]);

  const filteredParts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return TOWER_PARTS;
    return TOWER_PARTS.filter(
      (p) =>
        p.nameId.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        getPartDrawingSpec(p.id).drawingNo.toLowerCase().includes(q),
    );
  }, [search]);

  const totalH = (params.towerHeight + Math.max(0.95, params.fanDiameter * 0.72)).toFixed(2);
  const topBom = TOWER_PARTS.slice(0, 12);

  const activePart = selectedSheet === 'ga' ? undefined : getPartById(selectedSheet);
  const activeSpec = activePart ? getPartDrawingSpec(activePart.id) : undefined;
  const activeIndex = activePart ? TOWER_PARTS.findIndex((p) => p.id === activePart.id) : -1;

  const goPrev = () => {
    if (selectedSheet === 'ga') return;
    if (activeIndex <= 0) setSelectedSheet('ga');
    else setSelectedSheet(TOWER_PARTS[activeIndex - 1].id);
  };

  const goNext = () => {
    if (selectedSheet === 'ga') setSelectedSheet(TOWER_PARTS[0].id);
    else if (activeIndex < TOWER_PARTS.length - 1) setSelectedSheet(TOWER_PARTS[activeIndex + 1].id);
  };

  const inlineWatermarkInSvg = async (clone: SVGSVGElement) => {
    const asset = await ensureWatermarkAsset();
    if (!asset?.pngDataUrl) return;
    clone.querySelectorAll('image[data-wm="mst"]').forEach((img) => {
      img.setAttribute('href', asset.pngDataUrl);
    });
  };

  const downloadGaSvg = async () => {
    const svg = gaSvgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    await inlineWatermarkInSvg(clone);
    const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'CoolWorks_XF_GA_Sheet00.svg';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPartSvg = async () => {
    const svgEl = document.getElementById('active-part-svg') as SVGSVGElement | null;
    if (!svgEl || !activeSpec) return;
    // Ensure latest watermarked 3D image is embedded before export (never clobber watermark <image>)
    const liveSnap = part3dRef.current?.capturePng() || capturedSnap;
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    await inlineWatermarkInSvg(clone);
    if (liveSnap) {
      const partImg = clone.querySelector('image:not([data-wm="mst"])');
      if (partImg) partImg.setAttribute('href', liveSnap);
    }
    const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeSpec.drawingNo}_${activePart?.code}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSinglePdf = async () => {
    if (selectedSheet === 'ga') {
      await exportGaSheet00Pdf(lang, params, results, { revCode, revStamp });
      return;
    }
    if (!activePart) return;
    const liveSnap = part3dRef.current?.capturePng() || capturedSnap;
    await exportSinglePartSheetPdf(lang, activePart, liveSnap);
  };

  const handleExportAllBook = () => {
    const total = TOWER_PARTS.length + 1;
    setBookProgress(`0 / ${total}`);
    window.setTimeout(async () => {
      try {
        await exportAllPartSheetsPdfBook(
          lang,
          params,
          results,
          (cur, tot) => {
            setBookProgress(`${cur} / ${tot}`);
          },
          { revCode, revStamp },
        );
      } finally {
        setBookProgress(null);
      }
    }, 60);
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-slate-100">
      {/* Left Sheet Browser Sidebar (26 Individual Part Sheets + GA Sheet 00) */}
      <aside className="no-print hidden h-full w-[264px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="border-b border-slate-200 px-3 py-2.5">
          <div className="text-xs font-bold text-slate-900">
            {isId ? 'Daftar Lembar Gambar (27 Sheet)' : 'Drawing Sheet Index (27 Sheets)'}
          </div>
          <div className="mt-0.5 text-[10.5px] text-slate-500">
            {isId ? '1 Assembly + 26 Detail Parts (ISO A3)' : '1 Assembly + 26 Part Details (ISO A3)'}
          </div>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isId ? 'Cari DWG / part...' : 'Search DWG / part...'}
              className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pr-2 pl-8 text-xs focus:border-sky-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="cad-scroll flex-1 overflow-y-auto p-1.5 space-y-0.5">
          <button
            type="button"
            onClick={() => setSelectedSheet('ga')}
            className={`w-full rounded-md px-2.5 py-2 text-left transition-colors ${
              selectedSheet === 'ga'
                ? 'bg-slate-900 text-white'
                : 'text-slate-800 hover:bg-slate-100'
            }`}
          >
            <div className="text-[10px] font-mono opacity-80">SHEET 00 · CW-XF-GA-001</div>
            <div className="truncate text-xs font-semibold">
              {isId ? 'General Assembly (Utama)' : 'General Assembly (Main)'}
            </div>
          </button>

          <div className="px-2 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            {isId ? 'Detail Tiap Komponen (1 Sheet / Part)' : 'Individual Part Details (1 Sheet / Part)'}
          </div>

          {filteredParts.map((p) => {
            const sp = getPartDrawingSpec(p.id);
            const active = selectedSheet === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedSheet(p.id)}
                className={`w-full rounded-md px-2.5 py-1.5 text-left transition-colors ${
                  active ? 'bg-sky-600 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <div className={`flex items-center justify-between font-mono text-[10px] ${active ? 'text-sky-100' : 'text-slate-500'}`}>
                  <span>SH {String(sp.sheetNo).padStart(2, '0')} · {p.code}</span>
                  <span>{sp.scale}</span>
                </div>
                <div className="truncate text-[11.5px] font-medium">
                  {isId ? p.nameId : p.nameEn}
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Sheet Viewer Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Sheet Toolbar */}
        <div className="no-print flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            {/* Mobile Sheet Dropdown */}
            <select
              value={selectedSheet}
              onChange={(e) => setSelectedSheet(e.target.value)}
              className="max-w-[210px] rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-900 lg:hidden"
            >
              <option value="ga">SH 00 · General Assembly</option>
              {TOWER_PARTS.map((p) => {
                const sp = getPartDrawingSpec(p.id);
                return (
                  <option key={p.id} value={p.id}>
                    SH {String(sp.sheetNo).padStart(2, '0')} · {isId ? p.nameId : p.nameEn}
                  </option>
                );
              })}
            </select>

            <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={goPrev}
                disabled={selectedSheet === 'ga'}
                className="rounded p-1 text-slate-700 hover:bg-white disabled:opacity-35"
                title="Previous Sheet"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-mono text-[11px] font-semibold tabular-nums text-slate-800">
                {activeSpec ? `${String(activeSpec.sheetNo).padStart(2, '0')} / 26` : 'GA 00'}
              </span>
              <button
                type="button"
                onClick={goNext}
                disabled={activeIndex === TOWER_PARTS.length - 1}
                className="rounded p-1 text-slate-700 hover:bg-white disabled:opacity-35"
                title="Next Sheet"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="hidden min-w-0 sm:block">
              <div className="truncate text-xs font-bold text-slate-900">
                {activePart ? (isId ? activePart.nameId : activePart.nameEn) : `General Assembly ${params.seriesModelId ?? 'Series XF'}`}
              </div>
              <div className="font-mono text-[10px] text-slate-500">
                {activeSpec ? `${activeSpec.drawingNo} · Scale ${activeSpec.scale} · ISO A3` : 'CW-XF-GA-001 · Scale 1:75 · ISO A3'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {activePart && (
              <button
                type="button"
                onClick={() => setLive3dInteractive((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium ${
                  live3dInteractive ? 'border-sky-400 bg-sky-50 text-sky-900' : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                {live3dInteractive ? '3D Live Orbit' : '3D Static Print'}
              </button>
            )}

            <button
              type="button"
              onClick={selectedSheet === 'ga' ? downloadGaSvg : downloadPartSvg}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              SVG
            </button>

            <button
              type="button"
              onClick={handleExportSinglePdf}
              className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900 hover:bg-amber-100"
            >
              <FileText className="h-3.5 w-3.5" />
              {selectedSheet === 'ga' ? 'PDF Sheet 00' : 'PDF Sheet'}
            </button>

            <button
              type="button"
              onClick={handleExportAllBook}
              disabled={bookProgress !== null}
              className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <BookOpen className="h-3.5 w-3.5" />
              {bookProgress ? `Building ${bookProgress}...` : (isId ? 'PDF Semua (27)' : 'All 27 PDF Book')}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
              title="Print current A3 sheet"
            >
              <Printer className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Drawing Sheet Canvas */}
        <div className="cad-scroll flex-1 overflow-auto p-3 sm:p-5">
          {selectedSheet === 'ga' ? (
            <div className="mx-auto max-w-[1220px] overflow-x-auto rounded-lg border border-slate-300 bg-white p-2 shadow-sm">
              {(() => {
                const cells = Math.max(1, Math.min(5, params.seriesCells ?? 1));
                const modelId = params.seriesModelId ?? 'XF-250';
                const fillFrac = Math.max(0.45, Math.min(0.9, (params.fillHeight / 1.8) * 0.72));
                const fillBoxH = Math.round(96 * fillFrac);
                const fillTopY = 190 - fillBoxH;
                const fillColor =
                  params.fillType === 'high_eff' ? '#5b7c99' : params.fillType === 'splash_grid' ? '#b87333' : '#94a3b8';
                const lvRad = (params.louverAngleDeg * Math.PI) / 180;
                const lvDy = Math.sin(lvRad) * 7.5;
                const louverCount = Math.max(5, Math.round(fillBoxH / 10));
                const fanRPlan = Math.max(18, Math.min(34, (params.fanDiameter / 2.0) * 26));
                const casingMm = params.casingThicknessMm;
                const totalHeightMm = Math.round(Number(totalH) * 1000);
                const casingHeightMm = Math.round(params.towerHeight * 1000);
                const widthMm = Math.round(params.towerWidth * 1000);
                const lengthMm = Math.round(params.towerWidth * cells * 1000);
                const stackDiaMm = Math.round(params.fanDiameter * 1000);
                const louverPitch = louverCount > 1 ? (fillBoxH - 8) / (louverCount - 1) : 10;

                // Reusable ISO dimension line helper
                const DimH = ({ x1, x2, y, extY, label }: { x1: number; x2: number; y: number; extY: number; label: string }) => (
                  <g>
                    <line x1={x1} y1={extY} x2={x1} y2={y + (y > extY ? 5 : -5)} stroke="#475569" strokeWidth="0.55" />
                    <line x1={x2} y1={extY} x2={x2} y2={y + (y > extY ? 5 : -5)} stroke="#475569" strokeWidth="0.55" />
                    <line x1={x1} y1={y} x2={x2} y2={y} stroke="#0f172a" strokeWidth="0.65" markerStart="url(#arrS)" markerEnd="url(#arrE)" />
                    <rect x={(x1 + x2) / 2 - 26} y={y - 5.5} width="52" height="9" fill="#fff" />
                    <text x={(x1 + x2) / 2} y={y + 1.5} fontSize="7.2" fontWeight="700" fontFamily="monospace" fill="#0f172a" textAnchor="middle">{label}</text>
                  </g>
                );
                const DimV = ({ y1, y2, x, extX, label }: { y1: number; y2: number; x: number; extX: number; label: string }) => (
                  <g>
                    <line x1={extX} y1={y1} x2={x + (x > extX ? 5 : -5)} y2={y1} stroke="#475569" strokeWidth="0.55" />
                    <line x1={extX} y1={y2} x2={x + (x > extX ? 5 : -5)} y2={y2} stroke="#475569" strokeWidth="0.55" />
                    <line x1={x} y1={y1} x2={x} y2={y2} stroke="#0f172a" strokeWidth="0.65" markerStart="url(#arrS)" markerEnd="url(#arrE)" />
                    <text x={x - 4} y={(y1 + y2) / 2} fontSize="7.2" fontWeight="700" fontFamily="monospace" fill="#0f172a" textAnchor="middle" transform={`rotate(-90 ${x - 4} ${(y1 + y2) / 2})`}>{label}</text>
                  </g>
                );
                const Balloon = ({ cx, cy, tx, ty, n }: { cx: number; cy: number; tx: number; ty: number; n: number }) => (
                  <g>
                    <line x1={cx} y1={cy} x2={tx} y2={ty} stroke="#0369a1" strokeWidth="0.65" />
                    <circle cx={tx} cy={ty} r="1.4" fill="#0369a1" />
                    <circle cx={cx} cy={cy} r="6.8" fill="#fff" stroke="#0369a1" strokeWidth="1" />
                    <text x={cx} y={cy + 2.4} fontSize="6.8" fontWeight="700" fill="#0369a1" textAnchor="middle">{n}</text>
                  </g>
                );

                return (
                  <svg
                    ref={gaSvgRef}
                    viewBox="0 0 1188 840"
                    className="min-w-[880px] w-full bg-white"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <defs>
                      <marker id="arrE" viewBox="0 0 8 6" refX="7" refY="3" markerWidth="5.5" markerHeight="4.2" orient="auto">
                        <path d="M0,0 L8,3 L0,6 Z" fill="#0f172a" />
                      </marker>
                      <marker id="arrS" viewBox="0 0 8 6" refX="1" refY="3" markerWidth="5.5" markerHeight="4.2" orient="auto">
                        <path d="M8,0 L0,3 L8,6 Z" fill="#0f172a" />
                      </marker>
                      <marker id="arrCut" viewBox="0 0 8 6" refX="7" refY="3" markerWidth="6.5" markerHeight="5" orient="auto">
                        <path d="M0,0 L8,3 L0,6 Z" fill="#0369a1" />
                      </marker>
                      <marker id="arrAir" viewBox="0 0 8 6" refX="7" refY="3" markerWidth="5.5" markerHeight="4.5" orient="auto">
                        <path d="M0,0 L8,3 L0,6 Z" fill="#0284c7" />
                      </marker>
                      <pattern id="hatchSteel" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                        <line x1="0" y1="0" x2="0" y2="5" stroke="#334155" strokeWidth="0.9" />
                      </pattern>
                      <pattern id="hatchFrp" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
                        <line x1="0" y1="0" x2="0" y2="6" stroke="#64748b" strokeWidth="0.8" />
                      </pattern>
                      <pattern id="hatchFill" width="5" height="5" patternUnits="userSpaceOnUse">
                        <path d="M0,5 L5,0 M0,0 L5,5" stroke={fillColor} strokeWidth="0.55" strokeOpacity="0.65" />
                      </pattern>
                    </defs>

                    {/* ISO A3 Double Border & Alphanumeric Zone Grid */}
                    <rect x="16" y="16" width="1156" height="808" fill="none" stroke="#0f172a" strokeWidth="2.4" />
                    <rect x="24" y="24" width="1140" height="792" fill="none" stroke="#0f172a" strokeWidth="0.9" />
                    {/* Zone ticks */}
                    {['A', 'B', 'C', 'D', 'E', 'F'].map((ch, i) => (
                      <g key={ch}>
                        <text x="20" y={90 + i * 132} fontSize="7.2" fontWeight="700" fill="#475569" textAnchor="middle">{ch}</text>
                        <text x="1168" y={90 + i * 132} fontSize="7.2" fontWeight="700" fill="#475569" textAnchor="middle">{ch}</text>
                        {i < 5 && <line x1="16" y1={156 + i * 132} x2="24" y2={156 + i * 132} stroke="#0f172a" strokeWidth="0.7" />}
                        {i < 5 && <line x1="1164" y1={156 + i * 132} x2="1172" y2={156 + i * 132} stroke="#0f172a" strokeWidth="0.7" />}
                      </g>
                    ))}
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n, i) => (
                      <g key={n}>
                        <text x={95 + i * 142} y="22.5" fontSize="7.2" fontWeight="700" fill="#475569" textAnchor="middle">{n}</text>
                        <text x={95 + i * 142} y="822" fontSize="7.2" fontWeight="700" fill="#475569" textAnchor="middle">{n}</text>
                        {i < 7 && <line x1={166 + i * 142} y1="16" x2={166 + i * 142} y2="24" stroke="#0f172a" strokeWidth="0.7" />}
                        {i < 7 && <line x1={166 + i * 142} y1="816" x2={166 + i * 142} y2="824" stroke="#0f172a" strokeWidth="0.7" />}
                      </g>
                    ))}
                    {/* Sheet header bar */}
                    <text x="38" y="42" fontSize="9.5" fontWeight="800" fill="#0f172a" letterSpacing="0.6">
                      GENERAL ARRANGEMENT · {modelId} ({cells} {cells > 1 ? 'CELLS' : 'CELL'} KNOCKDOWN CROSSFLOW COOLING TOWER)
                    </text>
                    <text x="748" y="42" fontSize="7.8" fontFamily="monospace" fill="#475569" textAnchor="end">
                      UNITS: mm · ALL FASTENERS SS316 · ISO 2768-mK
                    </text>
                    <line x1="34" y1="48" x2="752" y2="48" stroke="#cbd5e1" strokeWidth="0.8" />

                    {/* ============================================================ */}
                    {/* VIEW 1: FRONT ELEVATION (+X END VIEW, DOOR, LADDER, LOUVERS) */}
                    {/* ============================================================ */}
                    <g transform="translate(50, 74)">
                      {/* Datum Floor Line */}
                      <line x1="8" y1="274" x2="310" y2="274" stroke="#0f172a" strokeWidth="1.2" />
                      <polygon points="18,274 14,267 22,267" fill="#0f172a" />
                      <text x="26" y="269" fontSize="6.2" fontFamily="monospace" fill="#334155">EL. ±0.000</text>
                      {/* Centerline */}
                      <line x1="158" y1="6" x2="158" y2="282" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="12 3 2 3" />

                      {/* Open H.D.G.S. Steel Legs & Bolted Baseplates */}
                      {[58, 250].map((lx) => (
                        <g key={lx}>
                          <rect x={lx} y="220" width="9" height="50" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.2" />
                          <rect x={lx - 6} y="270" width="21" height="4" fill="#64748b" stroke="#0f172a" strokeWidth="1.1" />
                          <circle cx={lx - 2} cy="269" r="1.1" fill="#0f172a" />
                          <circle cx={lx + 11} cy="269" r="1.1" fill="#0f172a" />
                        </g>
                      ))}
                      {/* Exposed lower steel chassis crossbeam girder */}
                      <rect x="56" y="216" width="205" height="8" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.2" />

                      {/* Inverted Trapezoidal Molded FRP Cold Water Basin + Rounded Fillets */}
                      <path
                        d="M54,198 L262,198 L244,260 Q241,269 231,269 L85,269 Q75,269 72,260 Z"
                        fill="#f4f2ec" stroke="#0f172a" strokeWidth="1.6"
                      />
                      {/* Basin top stiffening rim collar + KD bolt ticks */}
                      <rect x="51" y="196" width="214" height="6" rx="1" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.1" />
                      {[62, 82, 102, 122, 142, 162, 182, 202, 222, 242, 256].map((bx) => (
                        <circle key={bx} cx={bx} cy="199" r="1.0" fill="#334155" />
                      ))}
                      {/* Fiberglass-wrapped flanged outlet header nozzle integrated on left of basin */}
                      <path d="M68,242 L42,242 L42,254 L72,254 Z" fill="#e6e4dc" stroke="#0f172a" strokeWidth="1.1" />
                      <rect x="37" y="238" width="5" height="20" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1" />
                      {/* Drain / Make-up flange right side */}
                      <path d="M248,248 L268,248 L268,256 L245,256 Z" fill="#e6e4dc" stroke="#0f172a" strokeWidth="1" />
                      <rect x="268" y="245" width="4" height="14" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.9" />

                      {/* Outer Angled Crossflow Louvers protruding symmetrically on ±Z */}
                      {[-1, 1].map((side) => {
                        const baseX = side === -1 ? 54 : 262;
                        const xOut = baseX + side * 9;
                        return (
                          <g key={side}>
                            <rect x={Math.min(baseX, xOut)} y={fillTopY} width="9" height={fillBoxH} fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.1" />
                            {Array.from({ length: louverCount }).map((_, i) => {
                              const ly = fillTopY + 4 + i * louverPitch;
                              return (
                                <line key={i} x1={baseX} y1={ly - lvDy * 0.35} x2={xOut} y2={ly + lvDy * 0.35} stroke="#334155" strokeWidth="1.1" />
                              );
                            })}
                          </g>
                        );
                      })}

                      {/* Main Corrugated FRP End Casing Wall + Hidden Steel Frame Lines */}
                      <rect x="54" y="84" width="208" height="112" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.8" />
                      {/* Corrugation horizontal lines */}
                      {[96, 108, 120, 132, 144, 156, 168, 180].map((cy) => (
                        <line key={cy} x1="56" y1={cy} x2="260" y2={cy} stroke="#cbd5e1" strokeWidth="0.7" />
                      ))}
                      {/* Mid-panel horizontal knockdown seam strip + KD bolts */}
                      <rect x="54" y="137" width="208" height="5" fill="#e2e8f0" stroke="#475569" strokeWidth="0.8" />
                      {[64, 80, 96, 112, 196, 212, 228, 244, 254].map((bx) => (
                        <circle key={bx} cx={bx} cy="139.5" r="0.9" fill="#0f172a" />
                      ))}
                      {/* Hidden steel main portal frame columns & rafters */}
                      <line x1="65" y1="84" x2="65" y2="196" stroke="#64748b" strokeWidth="0.8" strokeDasharray="4 2" />
                      <line x1="251" y1="84" x2="251" y2="196" stroke="#64748b" strokeWidth="0.8" strokeDasharray="4 2" />
                      <line x1="54" y1="90" x2="262" y2="90" stroke="#64748b" strokeWidth="0.8" strokeDasharray="4 2" />
                      {/* Corner angle trims + vertical KD bolt rows */}
                      <rect x="52" y="82" width="7" height="116" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1" />
                      <rect x="257" y="82" width="7" height="116" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1" />
                      {[92, 108, 124, 140, 156, 172, 188].map((by) => (
                        <g key={by}>
                          <circle cx="55.5" cy={by} r="0.85" fill="#0f172a" />
                          <circle cx="260.5" cy={by} r="0.85" fill="#0f172a" />
                        </g>
                      ))}

                      {/* Molded FRP Access Door (Clean, No Emblem!) */}
                      <rect x="132" y="114" width="54" height="72" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.2" />
                      <rect x="136" y="118" width="46" height="64" fill="#fff" stroke="#0f172a" strokeWidth="1.1" />
                      {/* Hinges & latch */}
                      <rect x="135" y="128" width="3" height="8" fill="#64748b" />
                      <rect x="135" y="164" width="3" height="8" fill="#64748b" />
                      <rect x="176" y="147" width="3" height="8" fill="#0f172a" />
                      {[136, 148, 160, 172, 182].map((bx) => (
                        <g key={bx}>
                          <circle cx={bx} cy="116" r="0.7" fill="#0f172a" />
                          <circle cx={bx} cy="184" r="0.7" fill="#0f172a" />
                        </g>
                      ))}

                      {/* Top curved white header shrouds + Fan Deck Slab + Grab-Rail Stanchions */}
                      <rect x="50" y="76" width="216" height="10" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.3" />
                      <line x1="56" y1="62" x2="260" y2="62" stroke="#334155" strokeWidth="1.2" />
                      {[60, 100, 216, 256].map((px) => (
                        <line key={px} x1={px} y1="62" x2={px} y2="76" stroke="#334155" strokeWidth="1.1" />
                      ))}

                      {/* Low-Profile White FRP Venturi Fan Stack (4-quadrant bolted flange seams) */}
                      <path
                        d={`M${158 - fanRPlan * 1.45},76 Q${158 - fanRPlan * 1.1},52 ${158 - fanRPlan * 1.25},34 L${158 + fanRPlan * 1.25},34 Q${158 + fanRPlan * 1.1},52 ${158 + fanRPlan * 1.45},76 Z`}
                        fill="#f1f5f9" stroke="#0f172a" strokeWidth="1.6"
                      />
                      {/* Molded bolted base flange ring */}
                      <rect x={158 - fanRPlan * 1.56} y="73" width={fanRPlan * 3.12} height="3" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.9" />
                      {/* Wire fan guard dome + top shroud motor peeking */}
                      <path d={`M${158 - fanRPlan * 1.2},34 Q158,24 ${158 + fanRPlan * 1.2},34`} fill="none" stroke="#475569" strokeWidth="0.9" />
                      <rect x="148" y="21" width="20" height="10" rx="2" fill="#e2e8f0" stroke="#0f172a" strokeWidth="0.9" />
                      <rect x="172" y="23" width="22" height="10" rx="1" fill="#0f766e" stroke="#0f172a" strokeWidth="0.9" />
                      {/* Stack quadrant seam rib lines */}
                      <line x1={158 - fanRPlan * 0.72} y1="34" x2={158 - fanRPlan * 0.85} y2="74" stroke="#475569" strokeWidth="0.9" strokeDasharray="3 2" />
                      <line x1={158 + fanRPlan * 0.72} y1="34" x2={158 + fanRPlan * 0.85} y2="74" stroke="#475569" strokeWidth="0.9" strokeDasharray="3 2" />

                      {/* H.D.G.S. Vertical Access Ladder (EXACTLY 2 CHASSIS TIE-BRACKETS!) */}
                      <g>
                        {/* Vertical rails + top gooseneck */}
                        <rect x="275" y="54" width="3" height="220" fill="#94a3b8" stroke="#0f172a" strokeWidth="0.9" />
                        <rect x="270" y="271" width="12" height="3" fill="#475569" stroke="#0f172a" strokeWidth="0.8" />
                        <path d="M276.5,54 Q276.5,46 266,46 Q254,46 254,76" fill="none" stroke="#334155" strokeWidth="1.8" />
                        {/* Rungs */}
                        {[86, 100, 114, 128, 142, 156, 170, 184, 198, 212, 226, 240, 254].map((ry) => (
                          <line key={ry} x1="273" y1={ry} x2="279" y2={ry} stroke="#334155" strokeWidth="1.1" />
                        ))}
                        {/* Bracket 1: Lower Exposed Steel Chassis Girder */}
                        <rect x="256" y="217" width="20" height="4.5" fill="#475569" stroke="#0f172a" strokeWidth="0.8" />
                        <circle cx="258" cy="219.2" r="1.1" fill="#0f172a" />
                        <circle cx="275" cy="219.2" r="1.1" fill="#0f172a" />
                        {/* Bracket 2: Upper Steel Chassis Portal Rafter */}
                        <rect x="259" y="83" width="17" height="4.5" fill="#475569" stroke="#0f172a" strokeWidth="0.8" />
                        <circle cx="261" cy="85.2" r="1.1" fill="#0f172a" />
                        <circle cx="275" cy="85.2" r="1.1" fill="#0f172a" />
                      </g>

                      {/* ISO Arrowhead Dimensions */}
                      <DimH x1={54} x2={262} y={292} extY={270} label={`W = ${widthMm}`} />
                      <DimH x1={158 - fanRPlan * 1.25} x2={158 + fanRPlan * 1.25} y={11} extY={34} label={`Ø${stackDiaMm}`} />
                      <DimV y1={34} y2={274} x={22} extX={54} label={`H_tot=${totalHeightMm}`} />
                      <DimV y1={84} y2={196} x={35} extX={54} label={`H2=${casingHeightMm}`} />

                      {/* Leader Balloons linked to BOM */}
                      <Balloon cx={114} cy={22} tx={126} ty={44} n={1} />
                      <Balloon cx={28} cy={138} tx={47} ty={138} n={5} />
                      <Balloon cx={292} cy={196} tx={269} ty={218} n={9} />
                      <Balloon cx={18} cy={246} tx={39} ty={246} n={12} />

                      <text x="158" y="314" fontSize="9.5" fontWeight="800" fill="#0f172a" textAnchor="middle">
                        FRONT ELEVATION (+X) · SCALE 1:75
                      </text>
                    </g>

                    {/* ============================================================ */}
                    {/* VIEW 2: SECTION A-A (OPEN BASIN, PORTAL FRAME, INNER X-BRACE)*/}
                    {/* ============================================================ */}
                    <g transform="translate(405, 74)">
                      <line x1="8" y1="274" x2="310" y2="274" stroke="#0f172a" strokeWidth="1.2" />
                      <line x1="158" y1="6" x2="158" y2="282" stroke="#0369a1" strokeWidth="0.7" strokeDasharray="12 3 2 3" />

                      {/* Open Steel Support Legs */}
                      {[58, 250].map((lx) => (
                        <rect key={lx} x={lx} y="220" width="9" height="54" fill="url(#hatchSteel)" stroke="#0f172a" strokeWidth="1.2" />
                      ))}
                      {/* Double-Walled Hatched Inverted Trapezoidal Hollow FRP Basin */}
                      <path
                        d="M52,196 L64,196 L64,202 L59,202 L77,258 Q79,264 87,264 L229,264 Q237,264 239,258 L257,202 L252,202 L252,196 L264,196 L245,261 Q242,270 231,270 L85,270 Q74,270 71,261 Z"
                        fill="url(#hatchFrp)" stroke="#0f172a" strokeWidth="1.4"
                      />
                      {/* Cooled Water Pool INSIDE open hollow basin */}
                      <path d="M70,236 L246,236 L239,258 Q237,264 229,264 L87,264 Q79,264 77,258 Z" fill="rgba(14,165,233,0.34)" stroke="#0284c7" strokeWidth="1" />
                      <text x="158" y="253" fontSize="6.6" fontWeight="700" fontFamily="monospace" fill="#0c4a6e" textAnchor="middle">
                        WL · T_out = {results.tColdPredicted.toFixed(1)}°C
                      </text>
                      {/* FRP-wrapped hollow outlet header penetrating basin */}
                      <path d="M74,244 L36,244 L36,254 L76,254 Z" fill="#e6e4dc" stroke="#0f172a" strokeWidth="1" />
                      <rect x="36" y="246.5" width="38" height="5" fill="#fff" stroke="none" />
                      <rect x="31" y="240" width="5" height="18" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1" />

                      {/* Main H.D.G.S. Steel Box Portal Frame (Outer cols, inner fill cols, top rafters, end knee-braces, floor tie-beam ONLY) */}
                      <g fill="url(#hatchSteel)" stroke="#0f172a" strokeWidth="1.1">
                        {/* Outer columns */}
                        <rect x="54" y="84" width="7" height="112" />
                        <rect x="255" y="84" width="7" height="112" />
                        {/* Inner filler-edge columns */}
                        <rect x="108" y="84" width="6" height="112" />
                        <rect x="202" y="84" width="6" height="112" />
                        {/* Top transverse portal rafters (leaves fan opening hollow!) */}
                        <rect x="54" y="84" width="62" height="7" />
                        <rect x="200" y="84" width="62" height="7" />
                        {/* Floor-level horizontal steel tie-beam ONLY spanning left/right inner frames */}
                        <rect x="108" y="191" width="100" height="6" />
                      </g>
                      {/* 45° End Corner Knee-Braces (top outer corners) */}
                      <line x1="61" y1="112" x2="86" y2="91" stroke="#334155" strokeWidth="2.8" />
                      <line x1="255" y1="112" x2="230" y2="91" stroke="#334155" strokeWidth="2.8" />

                      {/* Outer Angled Louvers on BOTH Left & Right Sides (live louverAngleDeg!) */}
                      {[-1, 1].map((side) => {
                        const baseX = side === -1 ? 54 : 262;
                        const xOut = baseX + side * 9;
                        return (
                          <g key={side}>
                            <rect x={Math.min(baseX, xOut)} y={fillTopY} width="9" height={fillBoxH} fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.1" />
                            {Array.from({ length: louverCount }).map((_, i) => {
                              const ly = fillTopY + 4 + i * louverPitch;
                              return (
                                <line key={i} x1={baseX} y1={ly - lvDy * 0.35} x2={xOut} y2={ly + lvDy * 0.35} stroke="#334155" strokeWidth="1.2" />
                              );
                            })}
                          </g>
                        );
                      })}

                      {/* Left & Right PVC Fill Banks + Drift Eliminator (#0f766e) */}
                      <rect x="61" y={fillTopY} width="41" height={fillBoxH} fill="url(#hatchFill)" stroke="#0369a1" strokeWidth="1.1" />
                      <rect x="214" y={fillTopY} width="41" height={fillBoxH} fill="url(#hatchFill)" stroke="#0369a1" strokeWidth="1.1" />
                      {/* Drift eliminators behind fill */}
                      <rect x="102" y={fillTopY} width="6" height={fillBoxH} fill="#0f766e" fillOpacity="0.82" stroke="#0f172a" strokeWidth="0.7" />
                      <rect x="208" y={fillTopY} width="6" height={fillBoxH} fill="#0f766e" fillOpacity="0.82" stroke="#0f172a" strokeWidth="0.7" />
                      {/* Inner X-bracing indicator strictly on INNER side of filler (turnbuckle dot!) */}
                      <g stroke="#334155" strokeWidth="1.4" strokeDasharray="3 1.5">
                        <line x1="115" y1={fillTopY + 4} x2="115" y2="188" />
                        <line x1="201" y1={fillTopY + 4} x2="201" y2="188" />
                      </g>
                      <circle cx="115" cy={fillTopY + fillBoxH / 2} r="2.2" fill="#475569" stroke="#0f172a" strokeWidth="0.6" />
                      <circle cx="201" cy={fillTopY + fillBoxH / 2} r="2.2" fill="#475569" stroke="#0f172a" strokeWidth="0.6" />

                      {/* Twin Top Gravity Hot Water Basins + FRP-wrapped Riser Pipe */}
                      <rect x="56" y="72" width="52" height="12" fill="#f4f2ec" stroke="#0f172a" strokeWidth="1.1" />
                      <rect x="208" y="72" width="52" height="12" fill="#f4f2ec" stroke="#0f172a" strokeWidth="1.1" />
                      <rect x="78" y="54" width="6" height="18" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.9" />
                      <rect x="232" y="54" width="6" height="18" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.9" />
                      <rect x="74" y="51" width="14" height="3.5" fill="#94a3b8" stroke="#0f172a" strokeWidth="0.7" />
                      <rect x="228" y="51" width="14" height="3.5" fill="#94a3b8" stroke="#0f172a" strokeWidth="0.7" />

                      {/* Hollow Punched Fan Deck + Cutaway Fan Stack + Shaft/Hub/Blades + Gearbox/Motor */}
                      <path
                        d={`M${158 - fanRPlan * 1.45},76 Q${158 - fanRPlan * 1.1},52 ${158 - fanRPlan * 1.25},34 L${158 + fanRPlan * 1.25},34 Q${158 + fanRPlan * 1.1},52 ${158 + fanRPlan * 1.45},76`}
                        fill="none" stroke="#0f172a" strokeWidth="1.6"
                      />
                      {/* Vertical shaft connecting hub straight to gearbox pedestal */}
                      <rect x="155" y="29" width="6" height="31" fill="#e2e8f0" stroke="#0f172a" strokeWidth="0.8" />
                      {/* Gearbox + white shroud + drive shaft + cantilevered TEFC motor */}
                      <rect x="148" y="24" width="20" height="10" rx="1.5" fill="#334155" stroke="#0f172a" strokeWidth="0.9" />
                      <line x1="168" y1="29" x2="188" y2="29" stroke="#0f172a" strokeWidth="2.2" />
                      <rect x="186" y="24" width="20" height="10" rx="1" fill="#0d6e66" stroke="#0f172a" strokeWidth="0.9" />
                      <rect x="182" y="34" width="28" height="3" fill="#475569" />
                      {/* Hub + airfoil blades */}
                      <rect x={158 - fanRPlan * 1.02} y="56" width={fanRPlan * 2.04} height="5" rx="1.5" fill="#0369a1" stroke="#0f172a" strokeWidth="0.8" />
                      <rect x="151" y="53" width="14" height="11" rx="1" fill="#64748b" stroke="#0f172a" strokeWidth="0.9" />

                      {/* Crossflow Air Streamline Arrows */}
                      <path d="M18,144 L106,144 Q142,144 146,56 L146,16" fill="none" stroke="#0284c7" strokeWidth="1.2" strokeDasharray="5 3" markerEnd="url(#arrAir)" />
                      <path d="M298,144 L210,144 Q174,144 170,56 L170,16" fill="none" stroke="#0284c7" strokeWidth="1.2" strokeDasharray="5 3" markerEnd="url(#arrAir)" />

                      {/* Section Dimensions */}
                      <DimV y1={fillTopY} y2={190} x={282} extX={262} label={`FILL=${(params.fillHeight * 1000).toFixed(0)}`} />
                      <text x="81" y={fillTopY - 4} fontSize="5.8" fontWeight="700" fill="#0f172a" textAnchor="middle">FILL</text>
                      <text x="234" y={fillTopY - 4} fontSize="5.8" fontWeight="700" fill="#0f172a" textAnchor="middle">FILL</text>
                      <text x="36" y="128" fontSize="6" fontFamily="monospace" fill="#334155" textAnchor="middle">LV {params.louverAngleDeg}°</text>
                      <text x="158" y="178" fontSize="6.4" fontWeight="700" fill="#475569" textAnchor="middle">OPEN FLOOR → BASIN</text>
                      <text x="158" y="114" fontSize="6" fill="#0f766e" fontWeight="700" textAnchor="middle">DRIFT ELIM.</text>
                      <text x="158" y="125" fontSize="5.8" fill="#475569" textAnchor="middle">X-BRACE INNER</text>

                      <text x="158" y="314" fontSize="9.5" fontWeight="800" fill="#0f172a" textAnchor="middle">
                        SECTION A-A (CROSSFLOW INTERNAL) · SCALE 1:75
                      </text>
                    </g>

                    {/* ============================================================ */}
                    {/* VIEW 3: TOP PLAN VIEW (MULTI-CELL 1..5, BLADE COUNT, CUT A-A)*/}
                    {/* ============================================================ */}
                    <g transform="translate(50, 442)">
                      {(() => {
                        const planW = 300;
                        const cellW = planW / cells;
                        const planH = 190;
                        const planX = 28;
                        const planY = 36;
                        const rBlade = Math.min(cellW * 0.34, fanRPlan * 1.15, 36);
                        return (
                          <g>
                            {/* Outer Perimeter Frame */}
                            <rect x={planX} y={planY} width={planW} height={planH} fill="#f8fafc" stroke="#0f172a" strokeWidth="1.8" />
                            {/* Twin Outer Gravity Hot Water Basins */}
                            <rect x={planX + 4} y={planY + 4} width={planW - 8} height="34" fill="#f1efe9" stroke="#334155" strokeWidth="1" />
                            <rect x={planX + 4} y={planY + planH - 38} width={planW - 8} height="34" fill="#f1efe9" stroke="#334155" strokeWidth="1" />
                            {/* Per-cell Hollow Fan Stack Openings + Actual Blade Count (4/6/8) + Motor Skid */}
                            {Array.from({ length: cells }).map((_, c) => {
                              const cx = planX + cellW * (c + 0.5);
                              const cy = planY + planH / 2;
                              return (
                                <g key={c}>
                                  {c > 0 && <line x1={planX + cellW * c} y1={planY} x2={planX + cellW * c} y2={planY + planH} stroke="#334155" strokeWidth="1" strokeDasharray="5 2" />}
                                  {/* Riser flanges on hot water basins */}
                                  <circle cx={cx} cy={planY + 21} r="5.5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.9" />
                                  <circle cx={cx} cy={planY + 21} r="2.8" fill="#fff" stroke="#0f172a" strokeWidth="0.7" />
                                  <circle cx={cx} cy={planY + planH - 21} r="5.5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.9" />
                                  <circle cx={cx} cy={planY + planH - 21} r="2.8" fill="#fff" stroke="#0f172a" strokeWidth="0.7" />
                                  {/* Bolted base flange ring */}
                                  <circle cx={cx} cy={cy} r={rBlade + 8} fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.2" />
                                  <circle cx={cx} cy={cy} r={rBlade + 4} fill="none" stroke="#334155" strokeWidth="0.5" strokeDasharray="2 3" />
                                  {/* Hollow fan throat */}
                                  <circle cx={cx} cy={cy} r={rBlade + 1} fill="#fff" stroke="#0369a1" strokeWidth="1" />
                                  {/* Fan Blades (exact params.fanBlades!) */}
                                  {Array.from({ length: params.fanBlades }).map((__, bi) => (
                                    <rect
                                      key={bi}
                                      x={cx + 5}
                                      y={cy - 3.6}
                                      width={Math.max(8, rBlade - 7)}
                                      height="7.2"
                                      rx="2.5"
                                      fill="#0369a1"
                                      fillOpacity="0.82"
                                      stroke="#0f172a"
                                      strokeWidth="0.45"
                                      transform={`rotate(${(bi / params.fanBlades) * 360} ${cx} ${cy})`}
                                    />
                                  ))}
                                  {/* Hub + Gearbox + Drive Shaft + Motor Skid */}
                                  <circle cx={cx} cy={cy} r="6.5" fill="#334155" stroke="#0f172a" strokeWidth="0.9" />
                                  <line x1={cx} y1={cy + 6} x2={cx} y2={cy + rBlade + 12} stroke="#0f172a" strokeWidth="1.8" />
                                  <rect x={cx - 10} y={cy + rBlade + 9} width="20" height="10" rx="1.5" fill="#0d6e66" stroke="#0f172a" strokeWidth="0.8" />
                                  <text x={cx} y={planY + 13} fontSize="5.8" fontFamily="monospace" fill="#475569" textAnchor="middle">CELL {c + 1}</text>
                                </g>
                              );
                            })}
                            {/* Vertical Cutting Plane Line A — A */}
                            <line x1={planX + planW / 2} y1={planY - 22} x2={planX + planW / 2} y2={planY + planH + 22} stroke="#0369a1" strokeWidth="1.1" strokeDasharray="10 3 2 3" />
                            <line x1={planX + planW / 2} y1={planY - 16} x2={planX + planW / 2 + 16} y2={planY - 16} stroke="#0369a1" strokeWidth="1.4" markerEnd="url(#arrCut)" />
                            <line x1={planX + planW / 2} y1={planY + planH + 16} x2={planX + planW / 2 + 16} y2={planY + planH + 16} stroke="#0369a1" strokeWidth="1.4" markerEnd="url(#arrCut)" />
                            <text x={planX + planW / 2 - 8} y={planY - 12} fontSize="9" fontWeight="800" fill="#0369a1" textAnchor="end">A</text>
                            <text x={planX + planW / 2 - 8} y={planY + planH + 20} fontSize="9" fontWeight="800" fill="#0369a1" textAnchor="end">A</text>

                            <DimH x1={planX} x2={planX + planW} y={planY + planH + 34} extY={planY + planH} label={`L = ${lengthMm} mm`} />
                            <DimV y1={planY} y2={planY + planH} x={planX - 16} extX={planX} label={`W=${widthMm}`} />
                            <text x={planX + planW / 2} y={planY + planH + 56} fontSize="9.5" fontWeight="800" fill="#0f172a" textAnchor="middle">
                              TOP PLAN VIEW ({params.fanBlades} BLADES · Ø{stackDiaMm}) · SCALE 1:100
                            </text>
                          </g>
                        );
                      })()}
                    </g>

                    {/* ============================================================ */}
                    {/* RIGHT SIDE: DESIGN SCHEDULE, GENERAL NOTES, BOM & TITLE BLOCK */}
                    {/* ============================================================ */}
                    {/* Design & Operating Schedule */}
                    <g transform="translate(768, 48)">
                      <rect x="0" y="0" width="386" height="252" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.3" />
                      <rect x="0" y="0" width="386" height="22" fill="#0f172a" />
                      <text x="12" y="14.5" fontSize="9" fontWeight="700" fill="#fff" letterSpacing="0.4">DESIGN &amp; OPERATING SCHEDULE</text>
                      {[
                        ['Model / Cell Count', `${modelId} (${cells} ${cells > 1 ? 'Cells' : 'Cell'})`],
                        ['Overall L × W × H', `${lengthMm} × ${widthMm} × ${totalHeightMm} mm`],
                        ['Fill Height / Media', `${(params.fillHeight * 1000).toFixed(0)} mm · ${params.fillType}`],
                        ['Axial Fan Ø / Blades', `Ø${stackDiaMm} mm · ${params.fanBlades} Blades @ ${params.bladePitchDeg.toFixed(1)}°`],
                        ['Inlet Louver Angle', `${params.louverAngleDeg}° (Both ±Z Faces)`],
                        ['FRP Casing Thickness', `${casingMm} mm (Corrugated KD)`],
                        ['Water Flow Rate', `${params.waterFlowM3h} m³/h`],
                        ['T_hot → T_cold (T_wb)', `${params.tHot.toFixed(1)} → ${results.tColdPredicted.toFixed(1)} °C (${params.tWetBulb.toFixed(1)}°C)`],
                        ['Thermal Duty (Q)', `${(results.heatDutyKw / 1000).toFixed(2)} MW / ${results.heatDutyRt.toFixed(0)} RT`],
                        ['Fan Speed / Power / ΔP', `${results.fanRpm.toFixed(0)} RPM · ${results.motorPowerKw.toFixed(1)} kW · ${results.totalStaticPressurePa.toFixed(0)} Pa`],
                        ['FEA SF_min / SPL', `${results.minFos.toFixed(2)}× · ${results.splAtObserverDba.toFixed(1)} dBA @${params.observerDistM}m`],
                      ].map(([k, v], i) => (
                        <g key={k} transform={`translate(12, ${38 + i * 19.2})`}>
                          <text x="0" y="0" fontSize="8" fill="#334155">{k}</text>
                          <text x="362" y="0" fontSize="8" fontWeight="700" fontFamily="monospace" fill="#0f172a" textAnchor="end">{v}</text>
                          <line x1="0" y1="5.5" x2="362" y2="5.5" stroke="#e2e8f0" strokeWidth="0.65" />
                        </g>
                      ))}
                    </g>

                    {/* General Notes (ME Standards) */}
                    <g transform="translate(768, 312)">
                      <rect x="0" y="0" width="386" height="92" fill="#fff" stroke="#0f172a" strokeWidth="1.1" />
                      <rect x="0" y="0" width="386" height="18" fill="#e2e8f0" stroke="#0f172a" strokeWidth="0.8" />
                      <text x="10" y="12.5" fontSize="8" fontWeight="800" fill="#0f172a">GENERAL ENGINEERING NOTES</text>
                      <text x="10" y="32" fontSize="7.1" fill="#334155">1. DIMENSIONS IN mm UNLESS NOTED. TOLERANCE: ISO 2768-mK.</text>
                      <text x="10" y="45" fontSize="7.1" fill="#334155">2. KNOCKDOWN SYSTEM: ALL JOINTS BOLTED W/ SS316 + EPDM GROMMETS.</text>
                      <text x="10" y="58" fontSize="7.1" fill="#334155">3. OPEN-TOP INVERTED TRAPEZOID FRP BASIN W/ FRP-WRAPPED NOZZLES.</text>
                      <text x="10" y="71" fontSize="7.1" fill="#334155">4. X-BRACING ON INNER FILLER FACE; FLOOR TIE-BEAM ONLY IN PLENUM.</text>
                      <text x="10" y="84" fontSize="7.1" fill="#334155">5. ACCESS LADDER TIED AT 2 CHASSIS BEAMS ONLY (NO MID-WALL BOLTS).</text>
                    </g>

                    {/* Clickable Bill of Materials (BOM) */}
                    <g transform="translate(415, 424)">
                      <rect x="0" y="0" width="739" height="270" fill="#fff" stroke="#0f172a" strokeWidth="1.3" />
                      <rect x="0" y="0" width="739" height="22" fill="#0f172a" />
                      <text x="12" y="14.5" fontSize="8.5" fontWeight="700" fill="#fff">ITEM</text>
                      <text x="52" y="14.5" fontSize="8.5" fontWeight="700" fill="#fff">PART CODE</text>
                      <text x="152" y="14.5" fontSize="8.5" fontWeight="700" fill="#fff">COMPONENT DESCRIPTION (CLICK TO OPEN SHEET)</text>
                      <text x="458" y="14.5" fontSize="8.5" fontWeight="700" fill="#fff">MATERIAL SPEC</text>
                      <text x="642" y="14.5" fontSize="8.5" fontWeight="700" fill="#fff">QTY</text>
                      <text x="684" y="14.5" fontSize="8.5" fontWeight="700" fill="#fff">MASS</text>
                      {topBom.map((p, idx) => (
                        <g
                          key={p.id}
                          transform={`translate(0, ${22 + idx * 20.6})`}
                          onClick={() => setSelectedSheet(p.id)}
                          style={{ cursor: 'pointer' }}
                        >
                          <rect x="0" y="0" width="739" height="20.6" fill={idx % 2 === 1 ? '#f8fafc' : '#fff'} />
                          <line x1="0" y1="20.6" x2="739" y2="20.6" stroke="#cbd5e1" strokeWidth="0.65" />
                          <text x="17" y="13.5" fontSize="8" fontWeight="700" fill="#0369a1">{String(idx + 1).padStart(2, '0')}</text>
                          <text x="52" y="13.5" fontSize="8" fontFamily="monospace" fontWeight="600" fill="#0369a1">{p.code}</text>
                          <text x="152" y="13.5" fontSize="8.2" fill="#0f172a">{isId ? p.nameId : p.nameEn}</text>
                          <text x="458" y="13.5" fontSize="7.6" fill="#475569">{p.material.slice(0, 34)}</text>
                          <text x="648" y="13.5" fontSize="8" fill="#0f172a">{p.qty}</text>
                          <text x="684" y="13.5" fontSize="8" fontFamily="monospace" fill="#0f172a">{p.massKg}kg</text>
                        </g>
                      ))}
                    </g>

                    {/* ISO 7200 Title Block with 3rd Angle Projection Symbol & Revision Table */}
                    <g transform="translate(415, 706)">
                      <rect x="0" y="0" width="739" height="98" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.8" />
                      <line x1="286" y1="0" x2="286" y2="98" stroke="#0f172a" strokeWidth="1" />
                      <line x1="510" y1="0" x2="510" y2="98" stroke="#0f172a" strokeWidth="1" />
                      <line x1="636" y1="0" x2="636" y2="98" stroke="#0f172a" strokeWidth="1" />
                      <line x1="286" y1="48" x2="739" y2="48" stroke="#0f172a" strokeWidth="0.9" />

                      {/* Col 1: Project Title */}
                      <text x="16" y="29" fontSize="14.5" fontWeight="800" fill="#0f172a">CoolWorks {modelId}</text>
                      <text x="16" y="49" fontSize="9.5" fontWeight="600" fill="#0369a1">GENERAL ASSEMBLY DRAWING</text>
                      <text x="16" y="68" fontSize="8" fill="#475569">Crossflow Knockdown FRP Cooling Tower</text>
                      <text x="16" y="84" fontSize="7.4" fontFamily="monospace" fill="#64748b">{revStamp}</text>

                      {/* Col 2: Drawing Number & Standard */}
                      <text x="298" y="18" fontSize="6.8" fill="#64748b">DRAWING NO.</text>
                      <text x="298" y="36" fontSize="11" fontWeight="800" fontFamily="monospace" fill="#0f172a">CW-{modelId}-GA-001</text>
                      <text x="298" y="65" fontSize="6.8" fill="#64748b">STANDARD / TOLERANCE</text>
                      <text x="298" y="83" fontSize="8.8" fontWeight="700" fill="#0f172a">ISO 128 · ASME Y14.5</text>

                      {/* Col 3: True 3rd Angle Projection Symbol */}
                      <text x="573" y="16" fontSize="6.5" fontWeight="700" fill="#64748b" textAnchor="middle">3RD ANGLE PROJ.</text>
                      <polygon points="528,31 552,25 552,39 528,33" fill="none" stroke="#0f172a" strokeWidth="1.2" />
                      <circle cx="578" cy="32" r="7.5" fill="none" stroke="#0f172a" strokeWidth="1.2" />
                      <circle cx="578" cy="32" r="3.8" fill="none" stroke="#0f172a" strokeWidth="1" />
                      <line x1="523" y1="32" x2="590" y2="32" stroke="#0369a1" strokeWidth="0.6" strokeDasharray="4 2" />
                      <line x1="578" y1="21" x2="578" y2="43" stroke="#0369a1" strokeWidth="0.6" strokeDasharray="4 2" />
                      <text x="522" y="65" fontSize="6.8" fill="#64748b">SCALE</text>
                      <text x="522" y="83" fontSize="9.5" fontWeight="800" fontFamily="monospace" fill="#0f172a">1:75 / 1:100</text>

                      {/* Col 4: Sheet & Mass */}
                      <text x="648" y="18" fontSize="6.8" fill="#64748b">SHEET / SIZE</text>
                      <text x="648" y="36" fontSize="11" fontWeight="800" fontFamily="monospace" fill="#0f172a">00/26 · A3</text>
                      <text x="648" y="65" fontSize="6.8" fill="#64748b">OP. MASS</text>
                      <text x="648" y="83" fontSize="9.5" fontWeight="800" fontFamily="monospace" fill="#0f172a">{results.totalOperatingMassTon.toFixed(1)} t</text>

                      {/* MST Pasti Nempel title-block stamp */}
                      <image
                        data-wm="mst"
                        href={MST_WATERMARK_SRC}
                        x="202"
                        y="10"
                        width="76"
                        height="38"
                        preserveAspectRatio="xMidYMid meet"
                      />
                      <text x="16" y="94" fontSize="6.2" fill="#64748b">{MST_WATERMARK_TEXT}</text>
                    </g>

                    {/* Subtle diagonal center watermark on GA Sheet 00 */}
                    <g pointerEvents="none" opacity="0.085" transform="translate(594, 410) rotate(-18)">
                      <image
                        data-wm="mst"
                        href={MST_WATERMARK_SRC}
                        x="-220"
                        y="-105"
                        width="440"
                        height="210"
                        preserveAspectRatio="xMidYMid meet"
                      />
                    </g>
                  </svg>
                );
              })()}

              {/* Compact Printable Revision History Table (ISO 7200 companion) */}
              <div className="mt-3 overflow-hidden rounded-md border border-slate-300 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1.5">
                  <div className="text-[11px] font-bold tracking-wide text-slate-900 uppercase">
                    {isId ? 'Riwayat Revisi Gambar & Spesifikasi' : 'Drawing & Spec Revision History'}
                    <span className="ml-2 font-mono text-[10.5px] font-semibold text-sky-700">
                      {revCode}
                    </span>
                  </div>
                  {revisionLog.length > 0 && onResetDesign && (
                    <button
                      type="button"
                      onClick={onResetDesign}
                      className="no-print inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <RotateCcw className="h-3 w-3" />
                      {isId ? 'Reset ke REV A' : 'Reset to REV A'}
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-100/70 text-slate-600">
                        <th className="px-3 py-1.5 font-semibold">REV</th>
                        <th className="px-3 py-1.5 font-semibold">{isId ? 'Tanggal (UTC)' : 'Date (UTC)'}</th>
                        <th className="px-3 py-1.5 font-semibold">Model</th>
                        <th className="px-3 py-1.5 font-semibold">{isId ? 'Sumber' : 'Source'}</th>
                        <th className="px-3 py-1.5 font-semibold">{isId ? 'Deskripsi Perubahan' : 'Change Summary'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr className="text-slate-600">
                        <td className="px-3 py-1.5 font-mono font-bold text-slate-800">REV A</td>
                        <td className="px-3 py-1.5 font-mono text-[10.5px]">Baseline</td>
                        <td className="px-3 py-1.5 font-mono">{params.seriesModelId ?? 'XF-250'}</td>
                        <td className="px-3 py-1.5">{isId ? 'Katalog Standar' : 'Catalog Baseline'}</td>
                        <td className="px-3 py-1.5">
                          {isId
                            ? 'Rilis gambar kerja awal General Assembly & 26 lembar detail komponen.'
                            : 'Initial General Assembly & 26 component detail drawing release.'}
                        </td>
                      </tr>
                      {revisionLog.map((rev) => (
                        <tr key={rev.id} className="hover:bg-sky-50/40">
                          <td className="px-3 py-1.5 font-mono font-bold text-sky-700">{rev.revCode}</td>
                          <td className="px-3 py-1.5 font-mono text-[10.5px] text-slate-600">{rev.timestamp}</td>
                          <td className="px-3 py-1.5 font-mono text-slate-800">{rev.modelId}</td>
                          <td className="px-3 py-1.5 font-medium text-slate-700">
                            {rev.source === 'solver'
                              ? 'Recursive Solver'
                              : rev.source === 'calculator'
                                ? isId ? 'Kalkulator Rumus' : 'Formula Calc'
                                : 'Manual'}
                          </td>
                          <td className="px-3 py-1.5 text-slate-800">
                            {rev.changes
                              .map((c) => `${isId ? c.labelId : c.labelEn}: ${c.before} → ${c.after}`)
                              .join(' · ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : activePart && activeSpec ? (
            <div className="mx-auto max-w-[1200px] overflow-x-auto rounded-lg border border-slate-300 bg-white p-2 shadow-sm">
              {/* Relative container allows live interactive 3D Part Orbit to sit right inside the ISO 3D frame! */}
              <div className="relative min-w-[840px] w-full">
                <PartDetailDrawingSvg
                  svgId="active-part-svg"
                  lang={lang}
                  part={activePart}
                  spec={activeSpec}
                  snapshotDataUrl={live3dInteractive ? undefined : capturedSnap}
                />
                {/* Live 3D CAD Orbit overlay aligned exactly over the top-right ISO 3D VIEW frame (viewBox 1188×840: x=766, y=48+24=72, w=372, h=262) */}
                {live3dInteractive && (
                  <div
                    className="no-print absolute overflow-hidden bg-[#f8fafc]"
                    style={{
                      left: `${(768 / 1188) * 100}%`,
                      top: `${(73 / 840) * 100}%`,
                      width: `${(368 / 1188) * 100}%`,
                      height: `${(259 / 840) * 100}%`,
                    }}
                  >
                    <Part3DPreview ref={part3dRef} partId={activePart.id} />
                    <button
                      type="button"
                      onClick={() => {
                        const s = selectedSheet;
                        setSelectedSheet('ga');
                        window.setTimeout(() => setSelectedSheet(s), 10);
                      }}
                      className="absolute right-1.5 bottom-1.5 rounded bg-white/90 p-1 text-slate-600 shadow-xs hover:text-slate-900"
                      title="Reset 3D view"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
