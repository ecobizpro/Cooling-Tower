import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  FileCode2,
  GitFork,
  Image as ImageIcon,
  Pause,
  Play,
  Printer,
  RotateCcw,
  ShieldAlert,
  Square,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BPMN_DIAGRAMS,
  type BpmnDiagramId,
  type BpmnEdge,
  type BpmnNode,
  type BpmnPort,
} from '../data/bpmnWorkflowData';
import type { Lang, SimParams, SimResults } from '../types/engineering';
import { MST_WATERMARK_TEXT, applyWatermarkToDataUrl } from '../utils/watermark';

interface WorkflowBpmnViewProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
}

const POOL_HDR_W = 40;
const LANE_HDR_W = 152;
const PAD_RIGHT = 36;
const TOP_BAND = 42;
const BOT_BAND = 24;

const TASK_W = 144;
const TASK_H = 68;
const EVENT_R = 17;
const GW_HALF = 25;
const DOC_W = 36;
const DOC_H = 42;

interface NodeRect {
  cx: number;
  cy: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  w: number;
  h: number;
}

function getPortPoint(r: NodeRect, port: BpmnPort): [number, number] {
  if (port === 'left') return [r.left, r.cy];
  if (port === 'right') return [r.right, r.cy];
  if (port === 'top') return [r.cx, r.top];
  return [r.cx, r.bottom];
}

function getNodeTypeLabel(type: BpmnNode['type'], isId: boolean): string {
  switch (type) {
    case 'start':
      return isId ? 'Start Event' : 'Start Event';
    case 'end':
      return isId ? 'End Event' : 'End Event';
    case 'intermediate':
      return isId ? 'Intermediate Event' : 'Intermediate Event';
    case 'userTask':
      return isId ? 'User Task (Keputusan / Review)' : 'User Task';
    case 'manualTask':
      return isId ? 'Manual Task (Lapangan)' : 'Manual Task';
    case 'serviceTask':
      return isId ? 'Service Task (Sistem / Kontrol)' : 'Service Task';
    case 'subProcess':
      return isId ? 'Sub-Process (Paket Kerja)' : 'Sub-Process';
    case 'xor':
      return isId ? 'Exclusive Gateway (XOR)' : 'Exclusive Gateway (XOR)';
    case 'and':
      return isId ? 'Parallel Gateway (AND)' : 'Parallel Gateway (AND)';
    case 'dataObject':
      return isId ? 'Data Object (Dokumen)' : 'Data Object';
    default:
      return isId ? 'Activity Task' : 'Activity Task';
  }
}

function loadCheckedMap(diagramId: BpmnDiagramId): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(`cw_bpmn_checks_${diagramId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCheckedMap(diagramId: BpmnDiagramId, map: Record<string, boolean>) {
  try {
    window.localStorage.setItem(`cw_bpmn_checks_${diagramId}`, JSON.stringify(map));
  } catch {
    // Ignore storage errors inside restricted iframes
  }
}

/** Orthogonal polyline routing for crisp OMG BPMN 2.0 connectors */
function computeEdgePath(
  edge: BpmnEdge,
  rects: Record<string, NodeRect>,
  laneBounds: Record<string, { top: number; bottom: number; cy: number }>,
  nodesById: Record<string, BpmnNode>,
): { d: string; points: [number, number][]; lx: number; ly: number } {
  const src = rects[edge.from];
  const dst = rects[edge.to];
  if (!src || !dst) return { d: '', points: [], lx: 0, ly: 0 };

  const [x1, y1] = getPortPoint(src, edge.fromPort);
  const [x2, y2] = getPortPoint(dst, edge.toPort);
  let pts: [number, number][] = [[x1, y1], [x2, y2]];

  if (edge.route === 'ortho-hv') {
    pts = [
      [x1, y1],
      [x2, y1],
      [x2, y2],
    ];
  } else if (edge.route === 'ortho-vh') {
    pts = [
      [x1, y1],
      [x1, y2],
      [x2, y2],
    ];
  } else if (edge.route === 'step-x') {
    const mx = x1 + (edge.midXOffset ?? 16);
    if (edge.fromPort === 'right' && edge.toPort === 'top') {
      pts = [
        [x1, y1],
        [mx, y1],
        [mx, y2 - 14],
        [x2, y2 - 14],
        [x2, y2],
      ];
    } else if (edge.fromPort === 'left' && edge.toPort === 'left') {
      pts = [
        [x1, y1],
        [mx, y1],
        [mx, y2],
        [x2, y2],
      ];
    } else {
      const midX = (x1 + x2) / 2;
      pts = [
        [x1, y1],
        [midX, y1],
        [midX, y2],
        [x2, y2],
      ];
    }
  } else if (edge.route === 'drop-bus') {
    const srcLane = laneBounds[nodesById[edge.from]?.laneId ?? ''];
    const my = srcLane ? srcLane.bottom + 14 : (y1 + y2) / 2;
    pts = [
      [x1, y1],
      [x1, my],
      [x2, my],
      [x2, y2],
    ];
  } else if (edge.route === 'loop-top') {
    if (edge.fromPort === 'top' && edge.toPort === 'top') {
      const loopY = Math.min(y1, y2) - 34;
      pts = [
        [x1, y1],
        [x1, loopY],
        [x2, loopY],
        [x2, y2],
      ];
    } else if (edge.fromPort === 'top' && edge.toPort === 'right') {
      pts = [
        [x1, y1],
        [x1, y2],
        [x2, y2],
      ];
    }
  } else if (Math.abs(x1 - x2) > 4 && Math.abs(y1 - y2) > 4) {
    // Fallback orthogonal dogleg so no diagonal sequence flows appear
    if (edge.fromPort === 'bottom' || edge.fromPort === 'top') {
      const my = (y1 + y2) / 2;
      pts = [
        [x1, y1],
        [x1, my],
        [x2, my],
        [x2, y2],
      ];
    } else {
      const mx = (x1 + x2) / 2;
      pts = [
        [x1, y1],
        [mx, y1],
        [mx, y2],
        [x2, y2],
      ];
    }
  }

  const d = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');

  // Label anchor: pick center of longest segment
  let bestLen = -1;
  let lx = (x1 + x2) / 2;
  let ly = (y1 + y2) / 2;
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0];
    const dy = pts[i + 1][1] - pts[i][1];
    const len = Math.hypot(dx, dy);
    if (len > bestLen) {
      bestLen = len;
      lx = (pts[i][0] + pts[i + 1][0]) / 2;
      ly = (pts[i][1] + pts[i + 1][1]) / 2;
    }
  }
  return { d, points: pts, lx, ly };
}

/** Crisp BPMN 2.0 small top-left task marker glyph */
function BpmnTaskMarker({ type, x, y }: { type: BpmnNode['type']; x: number; y: number }) {
  if (type === 'userTask') {
    return (
      <g transform={`translate(${x}, ${y})`} stroke="#0f172a" strokeWidth="1.2" fill="none">
        <circle cx="6" cy="4" r="2.7" />
        <path d="M 1.5 11.5 C 1.5 8.5, 10.5 8.5, 10.5 11.5 Z" />
      </g>
    );
  }
  if (type === 'manualTask') {
    return (
      <g transform={`translate(${x}, ${y})`} stroke="#475569" strokeWidth="1.15" fill="none">
        <path d="M 2 8 L 2 4.5 Q 2 3 3.2 3 L 4.4 3 L 4.4 6 M 4.4 3.5 L 4.4 2.2 Q 4.4 1.3 5.5 1.3 L 6.5 1.3 L 6.5 6 M 6.5 2.5 L 7.6 2.5 Q 8.6 2.5 8.6 3.5 L 8.6 6.2 M 8.6 4.2 L 9.8 4.2 Q 10.8 4.2 10.8 5.4 L 10.8 8.8 Q 10.8 11 8.5 11 L 4.5 11 Q 2 11 2 8 Z" />
      </g>
    );
  }
  if (type === 'serviceTask') {
    return (
      <g transform={`translate(${x}, ${y})`} stroke="#0369a1" strokeWidth="1.2" fill="none">
        <circle cx="6" cy="6" r="2.4" />
        <path d="M6 1.5v1.3M6 9.2v1.3M1.5 6h1.3M9.2 6h1.3M2.8 2.8l.9.9M8.3 8.3l.9.9M9.2 2.8l-.9.9M3.7 8.3l-.9.9" />
      </g>
    );
  }
  return null;
}

export function WorkflowBpmnView({ lang, params, results }: WorkflowBpmnViewProps) {
  const isId = lang === 'id';
  const [diagramId, setDiagramId] = useState<BpmnDiagramId>('install');
  const [zoom, setZoom] = useState<number>(0.88);
  const [laneFilter, setLaneFilter] = useState<string>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('i-design');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() =>
    loadCheckedMap('install'),
  );

  const svgRef = useRef<SVGSVGElement | null>(null);
  const scrollWrapRef = useRef<HTMLDivElement | null>(null);

  const diagram = BPMN_DIAGRAMS[diagramId];

  useEffect(() => {
    setCheckedMap(loadCheckedMap(diagramId));
    setLaneFilter('all');
    setIsPlaying(false);
    setSelectedNodeId(diagram.happyPathOrder[1] ?? diagram.nodes[0]?.id ?? '');
  }, [diagramId, diagram.happyPathOrder, diagram.nodes]);

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setSelectedNodeId((prev) => {
        const idx = diagram.happyPathOrder.indexOf(prev);
        const nextIdx = idx < 0 ? 0 : (idx + 1) % diagram.happyPathOrder.length;
        return diagram.happyPathOrder[nextIdx];
      });
    }, 2200);
    return () => window.clearInterval(id);
  }, [isPlaying, diagram.happyPathOrder]);

  const layout = useMemo(() => {
    const laneBounds: Record<string, { top: number; bottom: number; cy: number; height: number }> = {};
    let curY = TOP_BAND;
    for (const lane of diagram.lanes) {
      laneBounds[lane.id] = {
        top: curY,
        bottom: curY + lane.height,
        cy: curY + lane.height / 2,
        height: lane.height,
      };
      curY += lane.height;
    }
    const contentX0 = POOL_HDR_W + LANE_HDR_W;
    const totalW = contentX0 + diagram.numCols * diagram.colPitch + PAD_RIGHT;
    const totalH = curY + BOT_BAND;

    const nodesById: Record<string, BpmnNode> = {};
    const rects: Record<string, NodeRect> = {};

    for (const node of diagram.nodes) {
      nodesById[node.id] = node;
      const lb = laneBounds[node.laneId];
      const cx = contentX0 + node.col * diagram.colPitch + diagram.colPitch / 2;
      const cy = lb.cy + (node.yOffset ?? 0);

      let w = TASK_W;
      let h = TASK_H;
      if (node.type === 'start' || node.type === 'end' || node.type === 'intermediate') {
        w = EVENT_R * 2;
        h = EVENT_R * 2;
      } else if (node.type === 'xor' || node.type === 'and') {
        w = GW_HALF * 2;
        h = GW_HALF * 2;
      } else if (node.type === 'dataObject') {
        w = DOC_W;
        h = DOC_H;
      }
      rects[node.id] = {
        cx,
        cy,
        w,
        h,
        left: cx - w / 2,
        right: cx + w / 2,
        top: cy - h / 2,
        bottom: cy + h / 2,
      };
    }

    const edgePaths = diagram.edges.map((edge) => ({
      edge,
      ...computeEdgePath(edge, rects, laneBounds, nodesById),
    }));

    return { laneBounds, contentX0, totalW, totalH, poolBottom: curY, nodesById, rects, edgePaths };
  }, [diagram]);

  const selectedNode = layout.nodesById[selectedNodeId] ?? diagram.nodes[0];
  const happyIdx = diagram.happyPathOrder.indexOf(selectedNode?.id ?? '');

  // Checklist progress summary
  const progress = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const n of diagram.nodes) {
      const items = isId ? n.checklistId : n.checklistEn;
      items.forEach((_, idx) => {
        total++;
        if (checkedMap[`${n.id}::${idx}`]) done++;
      });
    }
    return { total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  }, [diagram.nodes, checkedMap, isId]);

  const toggleCheck = (nodeId: string, idx: number) => {
    const key = `${nodeId}::${idx}`;
    setCheckedMap((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveCheckedMap(diagramId, next);
      return next;
    });
  };

  const resetChecklist = () => {
    setCheckedMap({});
    saveCheckedMap(diagramId, {});
  };

  const jumpStep = (delta: number) => {
    setIsPlaying(false);
    const list = diagram.happyPathOrder;
    const cur = list.indexOf(selectedNodeId);
    const nextIdx = cur < 0 ? 0 : (cur + delta + list.length) % list.length;
    setSelectedNodeId(list[nextIdx]);
  };

  const handleExportSvg = () => {
    if (!svgRef.current) return;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const serialized = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CoolWorks_Series_XF_BPMN_${diagramId}_${lang.toUpperCase()}.svg`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportPng = () => {
    if (!svgRef.current) return;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const serialized = new XMLSerializer().serializeToString(clone);
    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = async () => {
      const scale = 1.6;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(layout.totalW * scale);
      canvas.height = Math.round(layout.totalH * scale);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);
        const rawUrl = canvas.toDataURL('image/png');
        const wmUrl = await applyWatermarkToDataUrl(rawUrl);
        const a = document.createElement('a');
        a.href = wmUrl || rawUrl;
        a.download = `CoolWorks_Series_XF_BPMN_${diagramId}_${lang.toUpperCase()}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  const handleExportCsv = () => {
    const esc = (s: string) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const rows = [
      [
        esc('CODE'),
        esc('LANE'),
        esc('BPMN_TYPE'),
        esc('ACTIVITY'),
        esc('CHECKLIST_ITEM'),
        esc('DONE'),
        esc('DURATION'),
        esc('STANDARD'),
        esc('DELIVERABLE'),
      ].join(','),
    ];
    for (const n of diagram.nodes) {
      const lane = diagram.lanes.find((l) => l.id === n.laneId);
      const checks = isId ? n.checklistId : n.checklistEn;
      checks.forEach((chk, idx) => {
        rows.push(
          [
            esc(n.code),
            esc(lane ? (isId ? lane.labelId : lane.labelEn) : n.laneId),
            esc(getNodeTypeLabel(n.type, isId)),
            esc(isId ? n.labelId : n.labelEn),
            esc(chk),
            esc(checkedMap[`${n.id}::${idx}`] ? 'YES' : 'NO'),
            esc(isId ? n.durationId : n.durationEn),
            esc(n.standard),
            esc(isId ? n.deliverableId : n.deliverableEn),
          ].join(','),
        );
      });
    }
    rows.push('');
    rows.push(`${esc('MODEL')},${esc(`${params.seriesModelId ?? 'XF-250'} (${params.seriesCells ?? 1} Cell)`)}`);
    rows.push(`${esc('SOURCE')},${esc(MST_WATERMARK_TEXT)}`);

    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CoolWorks_BPMN_Checklist_${diagramId}_${lang.toUpperCase()}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-3 sm:p-5">
      <div className="mx-auto max-w-[1600px] space-y-4">
        {/* Header & Primary Controls */}
        <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-3xl">
              <div className="flex items-center gap-2">
                <GitFork className="h-5 w-5 shrink-0 text-sky-700" />
                <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  {isId ? diagram.titleId : diagram.titleEn}
                </h2>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {isId ? diagram.subtitleId : diagram.subtitleEn}
              </p>
              <p className="mt-1.5 text-[11px] text-slate-500">
                {diagram.standardRef}
                <span className="mx-1.5 text-slate-300">·</span>
                <span className="font-mono tabular-nums text-slate-700">
                  {params.seriesModelId ?? 'XF-250'} ({params.seriesCells ?? 1} {isId ? 'sel' : 'cell'})
                </span>
                <span className="mx-1.5 text-slate-300">·</span>
                <span className="font-mono tabular-nums text-slate-700">
                  {progress.done}/{progress.total} ({progress.pct}%)
                </span>
              </p>
            </div>

            <div className="no-print flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleExportSvg}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                SVG
              </button>
              <button
                type="button"
                onClick={handleExportPng}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                PNG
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

          {/* Workflow Switcher + Walkthrough + Lane Filter + Zoom */}
          <div className="no-print mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3">
            {/* Diagram Switcher */}
            <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setDiagramId('install')}
                className={`whitespace-nowrap rounded px-3 py-1 text-xs font-semibold transition-colors ${
                  diagramId === 'install'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isId ? 'Instalasi & Commissioning (6 Lane)' : 'Installation & Commissioning (6 Lanes)'}
              </button>
              <button
                type="button"
                onClick={() => setDiagramId('om')}
                className={`whitespace-nowrap rounded px-3 py-1 text-xs font-semibold transition-colors ${
                  diagramId === 'om'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isId ? 'Operasi & Maintenance (4 Lane)' : 'Operation & Maintenance (4 Lanes)'}
              </button>
            </div>

            {/* Walkthrough & Zoom */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => jumpStep(-1)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                aria-label={isId ? 'Langkah sebelumnya' : 'Previous step'}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((v) => !v)}
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  isPlaying
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? (isId ? 'Jeda' : 'Pause') : isId ? 'Simulasi Alur' : 'Play Flow'}</span>
              </button>
              <button
                type="button"
                onClick={() => jumpStep(1)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                aria-label={isId ? 'Langkah berikutnya' : 'Next step'}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>

              <span className="mx-1 h-4 w-px bg-slate-200" />

              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.12).toFixed(2)))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="w-11 text-center font-mono text-[11px] font-semibold tabular-nums text-slate-700">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.12).toFixed(2)))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(0.88)}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
          </div>

          {/* Lane Filter Bar */}
          <div className="no-print mt-2.5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLaneFilter('all')}
              className={`whitespace-nowrap rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                laneFilter === 'all'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isId ? 'Semua Swimlane' : 'All Swimlanes'}
            </button>
            {diagram.lanes.map((lane) => (
              <button
                key={lane.id}
                type="button"
                onClick={() => setLaneFilter(laneFilter === lane.id ? 'all' : lane.id)}
                className={`whitespace-nowrap rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  laneFilter === lane.id
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {isId ? lane.labelId : lane.labelEn}
              </button>
            ))}

            <div className="ml-auto flex items-center gap-2 text-[11px] text-slate-500">
              <span>{isId ? 'Progres Checklist' : 'Checklist Progress'}</span>
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-200"
                  style={{ width: `${progress.pct}%` }}
                />
              </div>
              <button
                type="button"
                onClick={resetChecklist}
                className="text-[11px] font-medium text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
              >
                {isId ? 'Reset' : 'Reset'}
              </button>
            </div>
          </div>
        </section>

        {/* Main Workspace: Swimlane Canvas + Selected Node Inspector */}
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          {/* BPMN 2.0 SVG Swimlane Sheet */}
          <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div
              ref={scrollWrapRef}
              className="cad-scroll overflow-auto bg-white p-2 sm:p-3"
              style={{ maxHeight: '72vh' }}
            >
              <svg
                ref={svgRef}
                viewBox={`0 0 ${layout.totalW} ${layout.totalH}`}
                width={Math.round(layout.totalW * zoom)}
                height={Math.round(layout.totalH * zoom)}
                className="block select-none bg-white"
                role="img"
                aria-label={isId ? diagram.titleId : diagram.titleEn}
              >
                <defs>
                  <pattern
                    id="bpmn-grid"
                    width="22"
                    height="22"
                    patternUnits="userSpaceOnUse"
                  >
                    <circle cx="1" cy="1" r="0.7" fill="#e2e8f0" />
                  </pattern>
                  <marker
                    id="arr-seq"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="6.5"
                    markerHeight="6.5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 9 5 L 0 9 z" fill="#334155" />
                  </marker>
                  <marker
                    id="arr-active"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 9 5 L 0 9 z" fill="#0284c7" />
                  </marker>
                  <marker
                    id="arr-rework"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="6.5"
                    markerHeight="6.5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 9 5 L 0 9 z" fill="#be123c" />
                  </marker>
                  <marker
                    id="arr-assoc"
                    viewBox="0 0 10 10"
                    refX="8.5"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 1 1 L 8.5 5 L 1 9" fill="none" stroke="#64748b" strokeWidth="1.4" />
                  </marker>
                </defs>

                {/* Top ISO Title Band */}
                <text
                  x="0"
                  y="24"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                  fontSize="12"
                  fontWeight="700"
                  fill="#0f172a"
                >
                  {isId ? diagram.titleId : diagram.titleEn}
                </text>
                <text
                  x={layout.totalW - 6}
                  y="24"
                  textAnchor="end"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                  fontSize="10"
                  fill="#64748b"
                >
                  {`${params.seriesModelId ?? 'XF-250'} · Q=${(results.heatDutyKw / 1000).toFixed(2)} MW · OMG BPMN 2.0`}
                </text>

                {/* Pool Outer Frame */}
                <rect
                  x="0"
                  y={TOP_BAND}
                  width={layout.totalW}
                  height={layout.poolBottom - TOP_BAND}
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth="1.8"
                />

                {/* Pool Vertical Header */}
                <rect
                  x="0"
                  y={TOP_BAND}
                  width={POOL_HDR_W}
                  height={layout.poolBottom - TOP_BAND}
                  fill="#0f172a"
                />
                <text
                  x={POOL_HDR_W / 2 + 4}
                  y={(TOP_BAND + layout.poolBottom) / 2}
                  transform={`rotate(-90 ${POOL_HDR_W / 2 + 4} ${(TOP_BAND + layout.poolBottom) / 2})`}
                  textAnchor="middle"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                  fontSize="11"
                  fontWeight="700"
                  letterSpacing="1.6"
                  fill="#f8fafc"
                >
                  {isId ? diagram.poolTitleId : diagram.poolTitleEn}
                </text>

                {/* Swimlanes */}
                {diagram.lanes.map((lane) => {
                  const lb = layout.laneBounds[lane.id];
                  const dimmed = laneFilter !== 'all' && laneFilter !== lane.id;
                  return (
                    <g key={lane.id} opacity={dimmed ? 0.25 : 1}>
                      {/* Lane Background */}
                      <rect
                        x={layout.contentX0}
                        y={lb.top}
                        width={layout.totalW - layout.contentX0}
                        height={lb.height}
                        fill={lane.bgTint}
                      />
                      <rect
                        x={layout.contentX0}
                        y={lb.top}
                        width={layout.totalW - layout.contentX0}
                        height={lb.height}
                        fill="url(#bpmn-grid)"
                        opacity="0.7"
                      />
                      {/* Lane Header */}
                      <rect
                        x={POOL_HDR_W}
                        y={lb.top}
                        width={LANE_HDR_W}
                        height={lb.height}
                        fill="#ffffff"
                        stroke="#cbd5e1"
                        strokeWidth="1"
                      />
                      <rect
                        x={POOL_HDR_W}
                        y={lb.top}
                        width="5"
                        height={lb.height}
                        fill={lane.accent}
                      />
                      <text
                        x={POOL_HDR_W + 14}
                        y={lb.cy - 6}
                        fontFamily="ui-sans-serif, system-ui, sans-serif"
                        fontSize="12"
                        fontWeight="700"
                        fill="#0f172a"
                      >
                        {isId ? lane.labelId : lane.labelEn}
                      </text>
                      <text
                        x={POOL_HDR_W + 14}
                        y={lb.cy + 11}
                        fontFamily="ui-sans-serif, system-ui, sans-serif"
                        fontSize="9.5"
                        fill="#64748b"
                      >
                        {isId ? lane.roleId : lane.roleEn}
                      </text>

                      {/* Horizontal Lane Separator */}
                      <line
                        x1={POOL_HDR_W}
                        y1={lb.bottom}
                        x2={layout.totalW}
                        y2={lb.bottom}
                        stroke="#94a3b8"
                        strokeWidth="1"
                      />
                    </g>
                  );
                })}

                {/* Column Subtle Guide Labels at bottom of Pool */}
                {Array.from({ length: diagram.numCols }).map((_, c) => {
                  const cx = layout.contentX0 + c * diagram.colPitch + diagram.colPitch / 2;
                  return (
                    <text
                      key={c}
                      x={cx}
                      y={layout.poolBottom + 15}
                      textAnchor="middle"
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                      fontSize="9"
                      fill="#94a3b8"
                    >
                      {`ST-${String(c + 1).padStart(2, '0')}`}
                    </text>
                  );
                })}

                {/* Footer Attribution */}
                <text
                  x={layout.totalW - 6}
                  y={layout.poolBottom + 15}
                  textAnchor="end"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                  fontSize="9.5"
                  fill="#64748b"
                >
                  {MST_WATERMARK_TEXT}
                </text>

                {/* Connectors / Sequence Flows */}
                {layout.edgePaths.map(({ edge, d, lx, ly }) => {
                  const isAssoc = edge.kind === 'association';
                  const isRework = edge.kind === 'rework';
                  const isConnected =
                    edge.from === selectedNodeId || edge.to === selectedNodeId;
                  const srcLane = layout.nodesById[edge.from]?.laneId;
                  const dstLane = layout.nodesById[edge.to]?.laneId;
                  const dimmed =
                    laneFilter !== 'all' &&
                    srcLane !== laneFilter &&
                    dstLane !== laneFilter;

                  const stroke = isConnected
                    ? '#0284c7'
                    : isRework
                      ? '#be123c'
                      : isAssoc
                        ? '#64748b'
                        : '#334155';
                  const marker = isConnected
                    ? 'url(#arr-active)'
                    : isRework
                      ? 'url(#arr-rework)'
                      : isAssoc
                        ? 'url(#arr-assoc)'
                        : 'url(#arr-seq)';
                  const lbl = isId ? edge.labelId : edge.labelEn;

                  return (
                    <g key={edge.id} opacity={dimmed ? 0.16 : 1}>
                      <path
                        d={d}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={isConnected ? 2.2 : isRework ? 1.5 : 1.45}
                        strokeDasharray={
                          isAssoc ? '4 3' : isRework ? '6 3.5' : undefined
                        }
                        markerEnd={marker}
                      />
                      {lbl && (
                        <g transform={`translate(${lx}, ${ly - 2})`}>
                          <rect
                            x={-(lbl.length * 3.1 + 6)}
                            y="-9"
                            width={lbl.length * 6.2 + 12}
                            height="14"
                            rx="3"
                            fill="#ffffff"
                            stroke={isRework ? '#fecdd3' : '#e2e8f0'}
                            strokeWidth="0.8"
                          />
                          <text
                            textAnchor="middle"
                            y="1"
                            fontFamily="ui-sans-serif, system-ui, sans-serif"
                            fontSize="9"
                            fontWeight="600"
                            fill={isRework ? '#be123c' : '#334155'}
                          >
                            {lbl}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}

                {/* BPMN 2.0 Nodes */}
                {diagram.nodes.map((node) => {
                  const r = layout.rects[node.id];
                  const lane = diagram.lanes.find((l) => l.id === node.laneId);
                  const isSelected = node.id === selectedNodeId;
                  const dimmed = laneFilter !== 'all' && node.laneId !== laneFilter;
                  const checks = isId ? node.checklistId : node.checklistEn;
                  const checkedCount = checks.filter(
                    (_, idx) => checkedMap[`${node.id}::${idx}`],
                  ).length;
                  const allDone = checks.length > 0 && checkedCount === checks.length;
                  const lbl = isId ? node.labelId : node.labelEn;
                  const sub = isId ? node.subLabelId : node.subLabelEn;

                  return (
                    <g
                      key={node.id}
                      opacity={dimmed ? 0.22 : 1}
                      className="cursor-pointer"
                      onClick={() => {
                        setIsPlaying(false);
                        setSelectedNodeId(node.id);
                      }}
                    >
                      {/* Selection Halo */}
                      {isSelected && (
                        <rect
                          x={r.left - 5}
                          y={r.top - 5}
                          width={r.w + 10}
                          height={r.h + 10}
                          rx={node.type === 'start' || node.type === 'end' ? 99 : 11}
                          fill="rgba(2,132,199,0.08)"
                          stroke="#0284c7"
                          strokeWidth="1.8"
                          strokeDasharray="4 2"
                        />
                      )}

                      {/* START / END / INTERMEDIATE EVENT */}
                      {(node.type === 'start' ||
                        node.type === 'end' ||
                        node.type === 'intermediate') && (
                        <>
                          <circle
                            cx={r.cx}
                            cy={r.cy}
                            r={EVENT_R}
                            fill={
                              node.type === 'start'
                                ? '#ecfdf5'
                                : node.type === 'end'
                                  ? '#fff1f2'
                                  : '#fffbeb'
                            }
                            stroke={
                              node.type === 'start'
                                ? '#15803d'
                                : node.type === 'end'
                                  ? '#be123c'
                                  : '#b45309'
                            }
                            strokeWidth={node.type === 'end' ? 4 : 2}
                          />
                          {node.type === 'intermediate' && (
                            <circle
                              cx={r.cx}
                              cy={r.cy}
                              r={EVENT_R - 3.5}
                              fill="none"
                              stroke="#b45309"
                              strokeWidth="1.3"
                            />
                          )}
                          <text
                            x={r.cx}
                            y={
                              node.labelPos === 'above'
                                ? r.top - 8
                                : r.bottom + 13
                            }
                            textAnchor="middle"
                            fontFamily="ui-sans-serif, system-ui, sans-serif"
                            fontSize="10"
                            fontWeight="700"
                            fill="#0f172a"
                          >
                            {lbl}
                          </text>
                        </>
                      )}

                      {/* EXCLUSIVE (XOR) / PARALLEL (AND) GATEWAY */}
                      {(node.type === 'xor' || node.type === 'and') && (
                        <>
                          <polygon
                            points={`${r.cx},${r.top} ${r.right},${r.cy} ${r.cx},${r.bottom} ${r.left},${r.cy}`}
                            fill="#fffbeb"
                            stroke={isSelected ? '#0284c7' : '#b45309'}
                            strokeWidth="2"
                          />
                          {node.type === 'xor' ? (
                            <path
                              d={`M ${r.cx - 8} ${r.cy - 8} L ${r.cx + 8} ${r.cy + 8} M ${r.cx + 8} ${r.cy - 8} L ${r.cx - 8} ${r.cy + 8}`}
                              stroke="#92400e"
                              strokeWidth="2.8"
                              strokeLinecap="round"
                            />
                          ) : (
                            <path
                              d={`M ${r.cx} ${r.cy - 10} L ${r.cx} ${r.cy + 10} M ${r.cx - 10} ${r.cy} L ${r.cx + 10} ${r.cy}`}
                              stroke="#0f172a"
                              strokeWidth="3"
                              strokeLinecap="round"
                            />
                          )}
                          <rect
                            x={r.cx - 42}
                            y={node.labelPos === 'above' ? r.top - 17 : r.bottom + 3}
                            width="84"
                            height="13"
                            rx="2"
                            fill="#ffffff"
                            opacity="0.92"
                          />
                          <text
                            x={r.cx}
                            y={node.labelPos === 'above' ? r.top - 7 : r.bottom + 13}
                            textAnchor="middle"
                            fontFamily="ui-sans-serif, system-ui, sans-serif"
                            fontSize="9.5"
                            fontWeight="700"
                            fill="#0f172a"
                          >
                            {lbl}
                          </text>
                        </>
                      )}

                      {/* DATA OBJECT */}
                      {node.type === 'dataObject' && (
                        <>
                          <path
                            d={`M ${r.left} ${r.top} L ${r.right - 10} ${r.top} L ${r.right} ${r.top + 10} L ${r.right} ${r.bottom} L ${r.left} ${r.bottom} Z`}
                            fill="#f8fafc"
                            stroke="#475569"
                            strokeWidth="1.4"
                          />
                          <path
                            d={`M ${r.right - 10} ${r.top} L ${r.right - 10} ${r.top + 10} L ${r.right} ${r.top + 10}`}
                            fill="none"
                            stroke="#475569"
                            strokeWidth="1.2"
                          />
                          <line x1={r.left + 6} y1={r.top + 16} x2={r.right - 6} y2={r.top + 16} stroke="#94a3b8" strokeWidth="1" />
                          <line x1={r.left + 6} y1={r.top + 22} x2={r.right - 6} y2={r.top + 22} stroke="#94a3b8" strokeWidth="1" />
                          <line x1={r.left + 6} y1={r.top + 28} x2={r.right - 12} y2={r.top + 28} stroke="#94a3b8" strokeWidth="1" />
                          <text
                            x={r.cx}
                            y={r.bottom + 12}
                            textAnchor="middle"
                            fontFamily="ui-sans-serif, system-ui, sans-serif"
                            fontSize="9.2"
                            fontWeight="600"
                            fill="#334155"
                          >
                            {lbl}
                          </text>
                        </>
                      )}

                      {/* TASK / USER / MANUAL / SERVICE / SUB-PROCESS */}
                      {(node.type === 'task' ||
                        node.type === 'userTask' ||
                        node.type === 'manualTask' ||
                        node.type === 'serviceTask' ||
                        node.type === 'subProcess') && (
                        <>
                          <rect
                            x={r.left}
                            y={r.top}
                            width={r.w}
                            height={r.h}
                            rx="8"
                            fill={allDone ? '#f0fdf4' : '#ffffff'}
                            stroke={
                              isSelected
                                ? '#0284c7'
                                : allDone
                                  ? '#15803d'
                                  : lane?.accent ?? '#334155'
                            }
                            strokeWidth={isSelected ? 2.2 : 1.5}
                          />
                          {/* Top-left authentic BPMN marker */}
                          <BpmnTaskMarker type={node.type} x={r.left + 7} y={r.top + 6} />

                          {/* Top-right step code */}
                          <text
                            x={r.right - 8}
                            y={r.top + 14}
                            textAnchor="end"
                            fontFamily="ui-monospace, SFMono-Regular, monospace"
                            fontSize="8.5"
                            fontWeight="700"
                            fill={allDone ? '#15803d' : '#64748b'}
                          >
                            {allDone ? `${node.code} ✓` : node.code}
                          </text>

                          {/* Main Activity Label */}
                          <text
                            x={r.cx}
                            y={sub ? r.cy + 1 : r.cy + 5}
                            textAnchor="middle"
                            fontFamily="ui-sans-serif, system-ui, sans-serif"
                            fontSize="11.5"
                            fontWeight="700"
                            fill="#0f172a"
                          >
                            {lbl}
                          </text>

                          {/* Optional Sub-label */}
                          {sub && (
                            <text
                              x={r.cx}
                              y={r.cy + 16}
                              textAnchor="middle"
                              fontFamily="ui-sans-serif, system-ui, sans-serif"
                              fontSize="9.2"
                              fill="#475569"
                            >
                              {sub}
                            </text>
                          )}

                          {/* Sub-Process bottom-center [+] marker (OMG BPMN 2.0) */}
                          {node.type === 'subProcess' && (
                            <g transform={`translate(${r.cx - 6}, ${r.bottom - 14})`}>
                              <rect
                                width="12"
                                height="12"
                                rx="1.5"
                                fill="#ffffff"
                                stroke="#334155"
                                strokeWidth="1.2"
                              />
                              <path
                                d="M 6 2.5 L 6 9.5 M 2.5 6 L 9.5 6"
                                stroke="#334155"
                                strokeWidth="1.3"
                              />
                            </g>
                          )}

                          {/* Progress counter tiny bottom-right */}
                          {checks.length > 0 && (
                            <text
                              x={r.right - 7}
                              y={r.bottom - 5}
                              textAnchor="end"
                              fontFamily="ui-monospace, SFMono-Regular, monospace"
                              fontSize="8.2"
                              fill={allDone ? '#15803d' : '#94a3b8'}
                            >
                              {`${checkedCount}/${checks.length}`}
                            </text>
                          )}
                        </>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* BPMN 2.0 Notation Legend */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-600">
              <span className="font-semibold text-slate-800">
                {isId ? 'Legenda BPMN 2.0:' : 'BPMN 2.0 Legend:'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="16" height="16" viewBox="0 0 18 18">
                  <circle cx="9" cy="9" r="7" fill="#ecfdf5" stroke="#15803d" strokeWidth="1.8" />
                </svg>
                Start Event
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="16" height="16" viewBox="0 0 18 18">
                  <circle cx="9" cy="9" r="6.5" fill="#fff1f2" stroke="#be123c" strokeWidth="3.2" />
                </svg>
                End Event
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="20" height="14" viewBox="0 0 22 16">
                  <rect x="1" y="1" width="20" height="14" rx="3" fill="#fff" stroke="#0369a1" strokeWidth="1.5" />
                </svg>
                Task
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="20" height="14" viewBox="0 0 22 16">
                  <rect x="1" y="1" width="20" height="14" rx="3" fill="#fff" stroke="#334155" strokeWidth="1.5" />
                  <rect x="8.5" y="9.5" width="5" height="5" fill="#fff" stroke="#334155" strokeWidth="0.9" />
                  <path d="M11 10.5v3M9.5 12h3" stroke="#334155" strokeWidth="0.8" />
                </svg>
                Sub-Process [+]
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="16" height="16" viewBox="0 0 18 18">
                  <polygon points="9,1 17,9 9,17 1,9" fill="#fffbeb" stroke="#b45309" strokeWidth="1.6" />
                  <path d="M6.5 6.5l5 5M11.5 6.5l-5 5" stroke="#92400e" strokeWidth="1.6" />
                </svg>
                XOR Gateway
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="16" height="16" viewBox="0 0 18 18">
                  <polygon points="9,1 17,9 9,17 1,9" fill="#fffbeb" stroke="#b45309" strokeWidth="1.6" />
                  <path d="M9 5.5v7M5.5 9h7" stroke="#0f172a" strokeWidth="1.8" />
                </svg>
                AND Parallel
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="22" height="10" viewBox="0 0 24 10">
                  <line x1="0" y1="5" x2="18" y2="5" stroke="#334155" strokeWidth="1.5" />
                  <path d="M17 1.5L23 5l-6 3.5z" fill="#334155" />
                </svg>
                Sequence Flow
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="22" height="10" viewBox="0 0 24 10">
                  <line x1="0" y1="5" x2="18" y2="5" stroke="#be123c" strokeWidth="1.5" strokeDasharray="4 2" />
                  <path d="M17 1.5L23 5l-6 3.5z" fill="#be123c" />
                </svg>
                {isId ? 'Loop Rework / Alert' : 'Rework / Alert'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="14" height="16" viewBox="0 0 16 18">
                  <path d="M2 1h8l4 4v12H2z" fill="#f8fafc" stroke="#475569" strokeWidth="1.3" />
                  <path d="M10 1v4h4" fill="none" stroke="#475569" strokeWidth="1.1" />
                </svg>
                Data Object
              </span>
            </div>
          </div>

          {/* Right Node Inspector Panel */}
          {selectedNode && (() => {
            const lane = diagram.lanes.find((l) => l.id === selectedNode.laneId);
            const checks = isId ? selectedNode.checklistId : selectedNode.checklistEn;
            const liveText = selectedNode.liveSpecFn?.(results, params);

            return (
              <aside className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <p className="font-mono text-[11px] font-semibold text-slate-500">
                      {selectedNode.code}
                      <span className="mx-1.5 text-slate-300">·</span>
                      {getNodeTypeLabel(selectedNode.type, isId)}
                    </p>
                    <h3 className="mt-1 text-base font-bold text-slate-900">
                      {isId ? selectedNode.labelId : selectedNode.labelEn}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {lane ? (isId ? lane.labelId : lane.labelEn) : selectedNode.laneId}
                      <span className="mx-1.5 text-slate-300">·</span>
                      {isId ? selectedNode.durationId : selectedNode.durationEn}
                    </p>
                  </div>
                  {happyIdx >= 0 && (
                    <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-sky-700">
                      {happyIdx + 1}/{diagram.happyPathOrder.length}
                    </span>
                  )}
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-700">
                  {isId ? selectedNode.descId : selectedNode.descEn}
                </p>

                {liveText && (
                  <div className="mt-3 rounded-md border border-sky-200 bg-sky-50/70 px-3 py-2">
                    <div className="text-[10.5px] font-semibold text-sky-900">
                      {isId ? 'Data Aktual Model Aktif' : 'Live Active Model Data'}
                    </div>
                    <div className="mt-0.5 font-mono text-xs font-bold tabular-nums text-sky-950">
                      {liveText}
                    </div>
                  </div>
                )}

                {/* Interactive Verification Checklist */}
                <div className="mt-4">
                  <div className="text-xs font-bold text-slate-900">
                    {isId ? 'Checklist Verifikasi Lapangan' : 'Field Verification Checklist'}
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {checks.map((item, idx) => {
                      const done = Boolean(checkedMap[`${selectedNode.id}::${idx}`]);
                      return (
                        <li key={idx}>
                          <button
                            type="button"
                            onClick={() => toggleCheck(selectedNode.id, idx)}
                            className={`flex w-full items-start gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition-colors ${
                              done
                                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                                : 'border-slate-200 bg-slate-50/60 text-slate-800 hover:bg-slate-100'
                            }`}
                          >
                            {done ? (
                              <CheckSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                            ) : (
                              <Square className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                            )}
                            <span className={done ? 'line-through opacity-80' : ''}>
                              {item}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Safety Warning */}
                {(selectedNode.safetyId || selectedNode.safetyEn) && (
                  <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11.5px] text-amber-950">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <span>{isId ? selectedNode.safetyId : selectedNode.safetyEn}</span>
                  </div>
                )}

                {/* Deliverable & Standard */}
                <dl className="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-xs">
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-slate-500">{isId ? 'Dokumen / Output' : 'Deliverable'}</dt>
                    <dd className="text-right font-semibold text-slate-900">
                      {isId ? selectedNode.deliverableId : selectedNode.deliverableEn}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-slate-500">{isId ? 'Referensi Standar' : 'Standard Ref'}</dt>
                    <dd className="text-right font-mono text-[11px] font-semibold text-slate-800">
                      {selectedNode.standard}
                    </dd>
                  </div>
                </dl>

                {/* Step Navigation */}
                <div className="no-print mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => jumpStep(-1)}
                    className="flex-1 rounded-md border border-slate-300 bg-white py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    {isId ? '← Sebelumnya' : '← Previous'}
                  </button>
                  <button
                    type="button"
                    onClick={() => jumpStep(1)}
                    className="flex-1 rounded-md bg-slate-900 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    {isId ? 'Berikutnya →' : 'Next Step →'}
                  </button>
                </div>
              </aside>
            );
          })()}
        </div>

        {/* Summary Execution Matrix Table */}
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <h3 className="text-sm font-bold text-slate-900">
              {isId
                ? 'Matriks Tahapan & Penanggung Jawab (RACI Ringkas)'
                : 'Execution Stage & Swimlane Responsibility Matrix'}
            </h3>
            <span className="font-mono text-[11px] text-slate-500">
              {diagram.nodes.length} {isId ? 'elemen BPMN' : 'BPMN elements'} · {diagram.edges.length} {isId ? 'arus' : 'flows'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="px-4 py-2.5">Kode</th>
                  <th className="px-4 py-2.5">Swimlane</th>
                  <th className="px-4 py-2.5">{isId ? 'Elemen BPMN' : 'BPMN Element'}</th>
                  <th className="px-4 py-2.5">{isId ? 'Aktivitas / Gateway' : 'Activity / Gateway'}</th>
                  <th className="px-4 py-2.5">{isId ? 'Durasi' : 'Duration'}</th>
                  <th className="px-4 py-2.5">{isId ? 'Output / Dokumen' : 'Deliverable'}</th>
                  <th className="px-4 py-2.5 text-right">{isId ? 'Checklist' : 'Checklist'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {diagram.nodes.map((node) => {
                  const lane = diagram.lanes.find((l) => l.id === node.laneId);
                  const checks = isId ? node.checklistId : node.checklistEn;
                  const done = checks.filter((_, i) => checkedMap[`${node.id}::${i}`]).length;
                  const active = node.id === selectedNodeId;
                  return (
                    <tr
                      key={node.id}
                      onClick={() => {
                        setIsPlaying(false);
                        setSelectedNodeId(node.id);
                      }}
                      className={`cursor-pointer transition-colors ${
                        active ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-2 font-mono text-[11px] font-bold text-slate-800">
                        {node.code}
                      </td>
                      <td className="px-4 py-2 font-medium text-slate-700">
                        {lane ? (isId ? lane.labelId : lane.labelEn) : node.laneId}
                      </td>
                      <td className="px-4 py-2 text-slate-500">
                        {getNodeTypeLabel(node.type, isId)}
                      </td>
                      <td className="px-4 py-2 font-semibold text-slate-900">
                        {isId ? node.labelId : node.labelEn}
                      </td>
                      <td className="px-4 py-2 font-mono text-[11px] text-slate-600 tabular-nums">
                        {isId ? node.durationId : node.durationEn}
                      </td>
                      <td className="px-4 py-2 text-slate-600">
                        {isId ? node.deliverableId : node.deliverableEn}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-[11px] font-semibold tabular-nums text-slate-700">
                        {done}/{checks.length}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <p className="pb-2 text-center text-[10.5px] text-slate-500">
          {MST_WATERMARK_TEXT} · CoolWorks Series XF BPMN 2.0 Swimlane Workflow
        </p>
      </div>
    </div>
  );
}
