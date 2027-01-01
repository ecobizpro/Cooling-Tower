import { useMemo, useState } from 'react';
import { Box, CheckCircle2, Compass, Droplets, FileText, Layers, RotateCcw, Ruler, ShieldCheck, Sliders } from 'lucide-react';
import type { DesignRevisionEntry, Lang, SimParams } from '../types/engineering';
import { computeParamDiffs, getBaselineParamsForModel } from '../utils/revisionTracker';
import {
  SERIES_CLEARANCE_BANDS,
  SERIES_FEATURES_9,
  SERIES_GPM_CONDITIONS,
  SERIES_MODELS,
  SERIES_PLACEMENT_RULES,
  SERIES_SELECTION_CONDITIONS,
  evalSeriesMakeupWater,
  getSeriesCapacityGpm,
  getSeriesCapacityLpm,
  getSeriesModelById,
} from '../data/towerSeriesData';

interface SeriesCatalogViewProps {
  lang: Lang;
  params: SimParams;
  revisionLog?: DesignRevisionEntry[];
  onLoadModelToCad: (modelId: string) => void;
  onResetDesign?: () => void;
  onOpenDrawing?: () => void;
}

type LecSubTab = 'specs' | 'foundation' | 'selection' | 'makeup';

export function SeriesCatalogView({
  lang,
  params,
  revisionLog = [],
  onLoadModelToCad,
  onResetDesign,
  onOpenDrawing,
}: SeriesCatalogViewProps) {
  const isId = lang === 'id';
  const [subTab, setSubTab] = useState<LecSubTab>('specs');
  const [selectedId, setSelectedId] = useState<string>(params.seriesModelId ?? 'XF-250');

  // Selection table filters
  const [condId, setCondId] = useState<string>('27_37-32');
  const [targetFlowLpm, setTargetFlowLpm] = useState<number>(3250);
  const [flowUnit, setFlowUnit] = useState<'lpm' | 'm3h' | 'gpm'>('lpm');

  // Make-up water calculator
  const [mkHotC, setMkHotC] = useState<number>(37);
  const [mkColdC, setMkColdC] = useState<number>(32);
  const [mkCarryPct, setMkCarryPct] = useState<number>(0.2);
  const [mkBlowPct, setMkBlowPct] = useState<number>(0.3);

  const activeModel = useMemo(() => getSeriesModelById(selectedId), [selectedId]);
  const activeCond = useMemo(
    () => SERIES_SELECTION_CONDITIONS.find((c) => c.id === condId) ?? SERIES_SELECTION_CONDITIONS[1],
    [condId],
  );

  const recommendedModel = useMemo(() => {
    const match = SERIES_MODELS.find((m) => getSeriesCapacityLpm(m, activeCond) >= targetFlowLpm);
    return match ?? SERIES_MODELS[SERIES_MODELS.length - 1];
  }, [activeCond, targetFlowLpm]);

  const makeup = useMemo(
    () => evalSeriesMakeupWater(activeModel.nominalFlowLpm, mkHotC, mkColdC, mkCarryPct, mkBlowPct),
    [activeModel.nominalFlowLpm, mkHotC, mkColdC, mkCarryPct, mkBlowPct],
  );

  const activeBaseline = useMemo(
    () => getBaselineParamsForModel(params.seriesModelId),
    [params.seriesModelId],
  );
  const baselineDiffs = useMemo(
    () => computeParamDiffs(activeBaseline, params),
    [activeBaseline, params],
  );
  const latestRevision = revisionLog.length > 0 ? revisionLog[revisionLog.length - 1] : null;

  const formatFlow = (lpm: number) => {
    if (flowUnit === 'm3h') return `${(lpm * 0.06).toFixed(1)}`;
    if (flowUnit === 'gpm') return `${Math.round(lpm * 0.264172).toLocaleString()}`;
    return lpm.toLocaleString();
  };

  const unitLabel = flowUnit === 'm3h' ? 'm³/h' : flowUnit === 'gpm' ? 'US GPM' : 'L/min';

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-3 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Hero Catalog Header */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-col justify-between gap-3 bg-gradient-to-r from-[#0b3d91] via-[#1353b3] to-[#1d6fd6] px-4 py-4 text-white sm:flex-row sm:items-center sm:px-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-[#facc15] px-2 py-0.5 text-[11px] font-black tracking-wide text-slate-900">
                  SERIES XF
                </span>
                <span className="text-[11px] font-medium text-sky-100">
                  Induced Draft Crossflow · Low Noise Type
                </span>
              </div>
              <h1 className="mt-1 text-lg font-extrabold tracking-tight sm:text-2xl">
                {isId ? 'Katalog Teknis Crossflow Series XF (100 – 1500 RT)' : 'Crossflow Series XF Technical Catalog (100 – 1500 RT)'}
              </h1>
              <p className="mt-0.5 text-xs text-sky-100/90">
                {isId
                  ? 'Pilih model 1–5 sel untuk memuat geometri crossflow asli, rangka H.D.G.S., fill PVC, dan simulasi CFD langsung ke CAD 3D.'
                  : 'Pick any 1–5 cell model to load authentic crossflow geometry, H.D.G.S. frame, PVC fill, and live CFD streamlines into 3D CAD.'}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <div className="rounded-lg bg-white/12 px-3 py-1.5 text-left backdrop-blur-xs">
                <div className="text-[10px] uppercase tracking-wider text-sky-100">{isId ? 'Model Aktif' : 'Selected Model'}</div>
                <div className="font-mono text-sm font-bold text-[#facc15]">
                  {activeModel.id} · {activeModel.cells} {isId ? 'Sel' : 'Cell'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onLoadModelToCad(activeModel.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#facc15] px-3.5 py-2 text-xs font-bold text-slate-900 shadow-sm transition-colors hover:bg-amber-300"
              >
                <Box className="h-4 w-4" />
                {isId ? 'Tampilkan di CAD 3D' : 'Load in 3D CAD'}
              </button>
            </div>
          </div>

          {/* Active Model Quick Summary Strip */}
          <div className="grid grid-cols-2 gap-px bg-slate-200 text-xs sm:grid-cols-3 lg:grid-cols-6">
            {[
              { k: isId ? 'Debit Nominal' : 'Nominal Flow', v: `${activeModel.nominalFlowLpm.toLocaleString()} L/min`, s: `${activeModel.nominalTons} RT` },
              { k: 'W × L × H', v: `${activeModel.widthMm}×${activeModel.lengthMm}×${activeModel.totalHMm}`, s: 'mm' },
              { k: isId ? 'Diameter Fan' : 'Fan Diameter', v: `${activeModel.fanDiameterMm} mm`, s: `${activeModel.cells} unit` },
              { k: 'Motor TEFC', v: `${activeModel.motorHp} HP × ${activeModel.cells}`, s: isId ? 'Opsi AA: 7.5 HP' : 'Opt. AA: 7.5 HP' },
              { k: isId ? 'Berat Dry / Op' : 'Dry / Op Weight', v: `${activeModel.dryWeightKg.toLocaleString()} / ${activeModel.opWeightKg.toLocaleString()}`, s: 'kg' },
              { k: isId ? 'Head / Jarak L' : 'Head / Clear. L', v: `${activeModel.towerHeadM} m`, s: `L > ${activeModel.minClearanceM.toFixed(1)} m` },
            ].map((item) => (
              <div key={item.k} className="bg-white px-3 py-2.5">
                <div className="text-[10.5px] font-medium text-slate-500">{item.k}</div>
                <div className="mt-0.5 font-mono text-xs font-bold tabular-nums text-slate-900 sm:text-sm">{item.v}</div>
                <div className="text-[10px] text-slate-500">{item.s}</div>
              </div>
            ))}
          </div>

          {/* Sub-navigation bar */}
          <div className="no-scrollbar flex gap-1 overflow-x-auto border-t border-slate-200 bg-slate-50 px-3 py-1.5 sm:px-4">
            {[
              { id: 'specs' as LecSubTab, icon: Layers, label: isId ? 'Spesifikasi & Dimensi' : 'Specs & Dimensions' },
              { id: 'foundation' as LecSubTab, icon: Ruler, label: isId ? 'Pondasi & Area Instalasi' : 'Foundation & Clearance' },
              { id: 'selection' as LecSubTab, icon: Sliders, label: isId ? 'Tabel Seleksi Termal' : 'Thermal Selection Table' },
              { id: 'makeup' as LecSubTab, icon: Droplets, label: isId ? 'Make-Up & Fitur XF' : 'Make-Up & XF Features' },
            ].map((t) => {
              const Icon = t.icon;
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active ? 'bg-[#0b3d91] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Revision Banner: Baseline Pabrikan vs Spek Revisi Aktif */}
        {(baselineDiffs.length > 0 || latestRevision) && (
          <div className="overflow-hidden rounded-xl border border-amber-300/80 bg-white shadow-xs">
            <div className="flex flex-col justify-between gap-2 border-b border-amber-200/80 bg-amber-50/90 px-4 py-2.5 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-bold text-amber-900">
                    {latestRevision ? latestRevision.revCode : 'MODIFIED'}
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    {isId
                      ? `Baseline Pabrikan (${params.seriesModelId ?? 'XF-250'}) vs Spek Revisi Aktif`
                      : `Factory Baseline (${params.seriesModelId ?? 'XF-250'}) vs Active Revised Spec`}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {latestRevision
                    ? isId
                      ? `Diperbarui oleh ${latestRevision.source === 'solver' ? 'Recursive Solver' : 'Kalkulator'} · ${latestRevision.timestamp} UTC (${baselineDiffs.length} parameter berubah dari baseline)`
                      : `Updated by ${latestRevision.source === 'solver' ? 'Recursive Solver' : 'Calculator'} · ${latestRevision.timestamp} UTC (${baselineDiffs.length} params differ from baseline)`
                    : isId
                      ? `${baselineDiffs.length} parameter simulasi berbeda dari preset katalog pabrikan.`
                      : `${baselineDiffs.length} active parameters differ from the factory catalog preset.`}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                {onOpenDrawing && (
                  <button
                    type="button"
                    onClick={onOpenDrawing}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <FileText className="h-3.5 w-3.5 text-sky-700" />
                    {isId ? 'Gambar 2D' : '2D Drawing'}
                  </button>
                )}
                {onResetDesign && (
                  <button
                    type="button"
                    onClick={onResetDesign}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {isId ? 'Reset REV A' : 'Reset REV A'}
                  </button>
                )}
              </div>
            </div>
            {baselineDiffs.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-4 py-1.5 font-semibold">{isId ? 'Parameter Spesifikasi' : 'Specification Parameter'}</th>
                      <th className="px-3 py-1.5 text-right font-semibold">{isId ? 'Baseline (REV A)' : 'Baseline (REV A)'}</th>
                      <th className="px-4 py-1.5 text-right font-semibold">{isId ? 'Spek Revisi Aktif' : 'Active Revised Spec'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {baselineDiffs.map((diff) => (
                      <tr key={diff.key} className="hover:bg-amber-50/40">
                        <td className="px-4 py-1.5 font-sans font-medium text-slate-800">
                          {isId ? diff.labelId : diff.labelEn}
                        </td>
                        <td className="px-3 py-1.5 text-right text-slate-500">{diff.before}</td>
                        <td className="px-4 py-1.5 text-right font-bold text-amber-900">{diff.after}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 1: SPECIFICATIONS & DIMENSIONS */}
        {subTab === 'specs' && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    {isId ? 'Daftar Lengkap 21 Model Crossflow Series XF' : 'Complete 21-Model Crossflow Series XF Lineup'}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {isId
                      ? 'Nominal Tons = 13 L/min per Ton (37°C → 32°C / 27°C WB). Klik baris untuk memilih atau langsung muat ke CAD 3D.'
                      : 'Nominal Tons = 13 L/min per Ton (37°C → 32°C / 27°C WB). Click any row to inspect or load directly into 3D CAD.'}
                  </p>
                </div>
                <span className="font-mono text-[10.5px] text-slate-500">
                  * {isId ? 'Opsi fan aerofoil AA: motor 10 HP → 7.5 HP' : 'Optional AA aerofoil fan: 10 HP → 7.5 HP'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] border-collapse text-left text-[11px]">
                  <thead>
                    <tr className="bg-[#0b3d91] text-white">
                      <th className="px-2.5 py-2 font-semibold">Model</th>
                      <th className="px-2 py-2 text-right font-semibold">L/min</th>
                      <th className="px-2 py-2 text-right font-semibold">W</th>
                      <th className="px-2 py-2 text-right font-semibold">L</th>
                      <th className="px-2 py-2 text-right font-semibold">h1</th>
                      <th className="px-2 py-2 text-right font-semibold">h2</th>
                      <th className="px-2 py-2 text-right font-semibold">H (mm)</th>
                      <th className="px-2 py-2 text-right font-semibold">Fan (mm)</th>
                      <th className="px-2 py-2 text-center font-semibold">Motor (HP×Sel)</th>
                      <th className="px-2 py-2 text-center font-semibold">I (Inlet)</th>
                      <th className="px-2 py-2 text-center font-semibold">C (Outlet)</th>
                      <th className="px-2 py-2 text-center font-semibold">D / O</th>
                      <th className="px-2 py-2 text-center font-semibold">A / M</th>
                      <th className="px-2 py-2 text-right font-semibold">Dry/Op (kg)</th>
                      <th className="px-2 py-2 text-right font-semibold">Head</th>
                      <th className="px-2.5 py-2 text-center font-semibold">CAD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {SERIES_MODELS.map((m) => {
                      const isSel = m.id === selectedId;
                      return (
                        <tr
                          key={m.id}
                          onClick={() => setSelectedId(m.id)}
                          className={`cursor-pointer transition-colors ${isSel ? 'bg-sky-50 font-semibold text-slate-900' : 'hover:bg-slate-50 text-slate-700'}`}
                        >
                          <td className="px-2.5 py-1.5 font-sans font-bold text-[#0b3d91]">
                            {m.id}
                            {m.id === params.seriesModelId && (
                              <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" title="Active in 3D CAD" />
                            )}
                          </td>
                          <td className="px-2 py-1.5 text-right">{m.nominalFlowLpm.toLocaleString()}</td>
                          <td className="px-2 py-1.5 text-right">{m.widthMm.toLocaleString()}</td>
                          <td className="px-2 py-1.5 text-right">{m.lengthMm.toLocaleString()}</td>
                          <td className="px-2 py-1.5 text-right">{m.h1Mm}</td>
                          <td className="px-2 py-1.5 text-right">{m.h2Mm}</td>
                          <td className="px-2 py-1.5 text-right">{m.totalHMm}</td>
                          <td className="px-2 py-1.5 text-right">{m.fanDiameterMm}</td>
                          <td className="px-2 py-1.5 text-center">{m.motorHp}×{m.cells}</td>
                          <td className="px-2 py-1.5 text-center text-[10px]">{m.connInlet}</td>
                          <td className="px-2 py-1.5 text-center text-[10px]">{m.connOutlet}</td>
                          <td className="px-2 py-1.5 text-center text-[10px]">{m.connDrain}</td>
                          <td className="px-2 py-1.5 text-center text-[10px]">{m.connAutoFill}</td>
                          <td className="px-2 py-1.5 text-right text-[10.5px]">{m.dryWeightKg.toLocaleString()}/{m.opWeightKg.toLocaleString()}</td>
                          <td className="px-2 py-1.5 text-right">{m.towerHeadM} m</td>
                          <td className="px-2.5 py-1.5 text-center font-sans">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedId(m.id);
                                onLoadModelToCad(m.id);
                              }}
                              className="rounded bg-[#0b3d91] px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-sky-700"
                            >
                              3D
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB 2: FOUNDATION & INSTALLATION CLEARANCE */}
        {subTab === 'foundation' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Interactive Foundation Anchor Bolt SVG Plan */}
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {isId ? `Denah Pondasi Beton — ${activeModel.id}` : `Concrete Foundation Plan — ${activeModel.id}`}
                  </h3>
                  <span className="font-mono text-[11px] font-semibold text-[#0b3d91]">
                    E = {activeModel.foundation.anchorQtyE}× W5/8&quot;
                  </span>
                </div>
                <svg viewBox="0 0 420 230" className="h-[220px] w-full rounded border border-slate-100 bg-slate-50">
                  {/* Outer footprint representing B (width along cell array) x D (depth across crossflow) */}
                  <rect x="65" y="42" width="290" height="136" fill="none" stroke="#94a3b8" strokeDasharray="5 3" strokeWidth="1.2" />
                  {/* Dimension B top */}
                  <line x1="65" y1="24" x2="355" y2="24" stroke="#0b3d91" strokeWidth="1.2" />
                  <line x1="65" y1="18" x2="65" y2="30" stroke="#0b3d91" strokeWidth="1.2" />
                  <line x1="355" y1="18" x2="355" y2="30" stroke="#0b3d91" strokeWidth="1.2" />
                  <text x="210" y="19" fontSize="11" fontWeight="700" fill="#0b3d91" textAnchor="middle">
                    B = {activeModel.foundation.bMm.toLocaleString()} mm
                  </text>
                  {/* Dimension D right */}
                  <line x1="378" y1="42" x2="378" y2="178" stroke="#0b3d91" strokeWidth="1.2" />
                  <line x1="372" y1="42" x2="384" y2="42" stroke="#0b3d91" strokeWidth="1.2" />
                  <line x1="372" y1="178" x2="384" y2="178" stroke="#0b3d91" strokeWidth="1.2" />
                  <text x="394" y="114" fontSize="10.5" fontWeight="700" fill="#0b3d91" textAnchor="middle" transform="rotate(90 394 114)">
                    D = {activeModel.foundation.dMm.toLocaleString()} mm
                  </text>
                  {/* Concrete piers & anchor bolts grid */}
                  {Array.from({ length: activeModel.cells + 1 }).map((_, cxIdx) => {
                    const px = 85 + (cxIdx / activeModel.cells) * 250;
                    return [58, 110, 162].map((py) => (
                      <g key={`${cxIdx}-${py}`}>
                        <rect x={px - 12} y={py - 12} width="24" height="24" fill="#cbd5e1" stroke="#334155" strokeWidth="1.1" rx="2" />
                        <circle cx={px - 4} cy={py - 4} r="2" fill="#dc2626" />
                        <circle cx={px + 4} cy={py + 4} r="2" fill="#dc2626" />
                      </g>
                    ));
                  })}
                  {/* Cell pitch A */}
                  <text x="210" y="198" fontSize="10.5" fontWeight="600" fill="#334155" textAnchor="middle">
                    A = {activeModel.foundation.aMm} mm · C = {activeModel.foundation.cMm} mm · {activeModel.cells} {isId ? 'Sel' : 'Cell'}
                  </text>
                  <text x="210" y="214" fontSize="9.5" fill="#64748b" textAnchor="middle">
                    {isId ? 'Baut ekspansi W5/8": tanam 300 mm, proyeksi 40 mm di atas F.L.' : 'W5/8" expansion bolts: 300 mm embed, 40 mm projection above F.L.'}
                  </text>
                </svg>
              </div>

              {/* Installation Area Clearance Diagram */}
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {isId ? 'Jarak Bebas Instalasi Minimum (L)' : 'Minimum Obstacle Clearance (L)'}
                  </h3>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-amber-700">
                    <Compass className="h-3.5 w-3.5" /> L &gt; {activeModel.minClearanceM.toFixed(1)} m
                  </span>
                </div>
                <svg viewBox="0 0 420 230" className="h-[220px] w-full rounded border border-slate-100 bg-slate-50">
                  {/* Ground F.L. */}
                  <line x1="15" y1="196" x2="405" y2="196" stroke="#334155" strokeWidth="2" />
                  {/* Open H.D.G.S. legs */}
                  <rect x="92" y="158" width="6" height="38" fill="#64748b" />
                  <rect x="232" y="158" width="6" height="38" fill="#64748b" />
                  {/* Cooling Tower body */}
                  <rect x="86" y="76" width="158" height="82" fill="#f1efe9" stroke="#334155" strokeWidth="1.6" />
                  {/* Venturi fan stack */}
                  <path d="M126,76 L132,48 L198,48 L204,76 Z" fill="#f8fafc" stroke="#334155" strokeWidth="1.5" />
                  <rect x="148" y="34" width="34" height="14" rx="4" fill="#cbd5e1" stroke="#334155" strokeWidth="1.2" />
                  {/* Corrugation lines */}
                  {[92, 106, 120, 134, 148].map((y) => (
                    <line key={y} x1="88" y1={y} x2="242" y2={y} stroke="#cbd5e1" strokeWidth="1" />
                  ))}
                  {/* Access door */}
                  <rect x="148" y="96" width="32" height="54" fill="#ffffff" stroke="#64748b" strokeWidth="1.2" />
                  {/* Brick obstacle wall */}
                  <rect x="332" y="42" width="48" height="154" fill="#e2e8f0" stroke="#475569" strokeWidth="1.4" />
                  {[62, 82, 102, 122, 142, 162, 182].map((y) => (
                    <line key={y} x1="332" y1={y} x2="380" y2={y} stroke="#94a3b8" strokeWidth="1" />
                  ))}
                  <text x="356" y="34" fontSize="9.5" fontWeight="700" fill="#475569" textAnchor="middle">OBSTACLE</text>
                  {/* Clearance L dimension arrow */}
                  <line x1="244" y1="60" x2="332" y2="60" stroke="#d97706" strokeWidth="1.6" />
                  <line x1="244" y1="48" x2="244" y2="74" stroke="#d97706" strokeWidth="1.2" />
                  <line x1="332" y1="48" x2="332" y2="74" stroke="#d97706" strokeWidth="1.2" />
                  <text x="288" y="54" fontSize="11" fontWeight="700" fill="#b45309" textAnchor="middle">
                    L &gt; {activeModel.minClearanceM.toFixed(1)} m
                  </text>
                  {/* Air inlet arrows */}
                  <path d="M22,126 Q54,126 82,118" fill="none" stroke="#0284c7" strokeWidth="2" strokeDasharray="5 3" className="cfd-streamline-flow" />
                  <text x="48" y="142" fontSize="9" fontWeight="700" fill="#0369a1" textAnchor="middle">AIR INLET</text>
                  <path d="M316,126 Q284,126 248,118" fill="none" stroke="#0284c7" strokeWidth="2" strokeDasharray="5 3" className="cfd-streamline-flow" />
                  <text x="288" y="142" fontSize="9" fontWeight="700" fill="#0369a1" textAnchor="middle">AIR INLET</text>
                  <text x="165" y="216" fontSize="10" fill="#475569" textAnchor="middle">
                    {activeModel.id} · {activeModel.widthMm}×{activeModel.lengthMm} mm
                  </text>
                </svg>
              </div>
            </div>

            {/* Clearance Table + 6 Placement Rules */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="mb-2 text-sm font-bold text-slate-900">
                  {isId ? 'Tabel Jarak Bebas Minimum (L)' : 'Obstacle Clearance Table (L)'}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700">
                        <th className="px-3 py-2 text-left font-semibold">Model Range</th>
                        <th className="px-3 py-2 text-right font-semibold">Minimum L</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {SERIES_CLEARANCE_BANDS.map((b) => {
                        const isMatch = activeModel.code >= b.minModel && activeModel.code <= b.maxModel;
                        return (
                          <tr key={b.label} className={isMatch ? 'bg-amber-50 font-bold text-amber-900' : 'text-slate-700'}>
                            <td className="px-3 py-1.5 font-sans">{b.label}</td>
                            <td className="px-3 py-1.5 text-right">{b.ruleText}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="mb-2 text-sm font-bold text-slate-900">
                  {isId ? '6 Pedoman Penempatan Instalasi' : '6 Installation Guidelines'}
                </h3>
                <ol className="space-y-1.5 text-xs text-slate-700">
                  {SERIES_PLACEMENT_RULES.map((rule, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0b3d91] text-[10px] font-bold text-white">
                        {i + 1}
                      </span>
                      <span>{isId ? rule.id : rule.en}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Full 21-Model Foundation Dimension Table */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="mb-2 text-sm font-bold text-slate-900">
                {isId ? 'Tabel Lengkap Dimensi Pondasi A / B / C / D / E (mm)' : 'Full Foundation Dimension Table A / B / C / D / E (mm)'}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="px-2.5 py-2 text-left">Model</th>
                      <th className="px-2.5 py-2 text-right">A (mm)</th>
                      <th className="px-2.5 py-2 text-right">B (mm)</th>
                      <th className="px-2.5 py-2 text-right">C (mm)</th>
                      <th className="px-2.5 py-2 text-right">D (mm)</th>
                      <th className="px-2.5 py-2 text-right">E (Anchor Qty)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {SERIES_MODELS.map((m) => (
                      <tr
                        key={m.id}
                        onClick={() => setSelectedId(m.id)}
                        className={`cursor-pointer ${m.id === selectedId ? 'bg-sky-50 font-bold text-slate-900' : 'hover:bg-slate-50 text-slate-700'}`}
                      >
                        <td className="px-2.5 py-1.5 font-sans font-semibold text-[#0b3d91]">{m.id}</td>
                        <td className="px-2.5 py-1.5 text-right">{m.foundation.aMm}</td>
                        <td className="px-2.5 py-1.5 text-right">{m.foundation.bMm.toLocaleString()}</td>
                        <td className="px-2.5 py-1.5 text-right">{m.foundation.cMm}</td>
                        <td className="px-2.5 py-1.5 text-right">{m.foundation.dMm.toLocaleString()}</td>
                        <td className="px-2.5 py-1.5 text-right">{m.foundation.anchorQtyE}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB 3: THERMAL SELECTION TABLE */}
        {subTab === 'selection' && (
          <div className="space-y-4">
            {/* Interactive Model Finder */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                <label className="text-xs">
                  <span className="font-semibold text-slate-700">{isId ? 'Kondisi T_wb & T_in→T_out' : 'WB & Temp Condition'}</span>
                  <select
                    value={condId}
                    onChange={(e) => setCondId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
                  >
                    {SERIES_SELECTION_CONDITIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        WB {c.wbC}°C · R{c.rangeC} ({c.tHotC}→{c.tColdC}°C)
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-xs">
                  <span className="font-semibold text-slate-700">
                    {isId ? 'Target Debit Air (L/min)' : 'Target Water Flow (L/min)'}
                  </span>
                  <input
                    type="number"
                    min={500}
                    max={25000}
                    step={100}
                    value={targetFlowLpm}
                    onChange={(e) => setTargetFlowLpm(Math.max(100, Number(e.target.value) || 0))}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                  />
                </label>

                <label className="text-xs">
                  <span className="font-semibold text-slate-700">{isId ? 'Satuan Tampilan' : 'Display Unit'}</span>
                  <div className="mt-1 flex rounded-md border border-slate-300 bg-slate-50 p-0.5">
                    {(['lpm', 'm3h', 'gpm'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setFlowUnit(u)}
                        className={`flex-1 rounded py-1 text-[11px] font-semibold ${
                          flowUnit === u ? 'bg-[#0b3d91] text-white' : 'text-slate-600'
                        }`}
                      >
                        {u === 'lpm' ? 'L/min' : u === 'm3h' ? 'm³/h' : 'GPM'}
                      </button>
                    ))}
                  </div>
                </label>

                <div className="flex flex-col justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
                  <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {isId ? 'Rekomendasi Model' : 'Recommended Model'}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-sm font-bold text-slate-900">{recommendedModel.id}</div>
                      <div className="font-mono text-[10.5px] text-emerald-800">
                        {formatFlow(getSeriesCapacityLpm(recommendedModel, activeCond))} {unitLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(recommendedModel.id);
                        onLoadModelToCad(recommendedModel.id);
                      }}
                      className="rounded bg-emerald-700 px-2.5 py-1.5 text-[10.5px] font-bold text-white hover:bg-emerald-800"
                    >
                      {isId ? 'Buka 3D' : 'Load 3D'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Full Selection Matrix Table */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="mb-2 text-sm font-bold text-slate-900">
                {isId ? `Tabel Seleksi Kapasitas (${unitLabel}) — WB 27–31°C` : `Capacity Selection Matrix (${unitLabel}) — WB 27–31°C`}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1100px] border-collapse text-right text-[10px] font-mono tabular-nums">
                  <thead>
                    <tr className="bg-[#0b3d91] text-white">
                      <th className="sticky left-0 z-10 bg-[#0b3d91] px-2 py-2 text-left font-sans">WB · Range · °C</th>
                      {SERIES_MODELS.map((m) => (
                        <th
                          key={m.id}
                          onClick={() => setSelectedId(m.id)}
                          className={`cursor-pointer px-1.5 py-2 ${m.id === recommendedModel.id ? 'bg-amber-400 text-slate-900 font-bold' : ''}`}
                        >
                          {m.code}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {SERIES_SELECTION_CONDITIONS.map((cond) => {
                      const isRow = cond.id === condId;
                      return (
                        <tr
                          key={cond.id}
                          onClick={() => setCondId(cond.id)}
                          className={`cursor-pointer ${isRow ? 'bg-sky-50 font-semibold text-slate-900' : 'hover:bg-slate-50 text-slate-700'}`}
                        >
                          <td className={`sticky left-0 z-10 whitespace-nowrap px-2 py-1 text-left font-sans font-semibold ${isRow ? 'bg-sky-100 text-[#0b3d91]' : 'bg-white text-slate-800'}`}>
                            {cond.wbC}°C · R{cond.rangeC} · {cond.tHotC}-{cond.tColdC}
                          </td>
                          {SERIES_MODELS.map((m) => {
                            const lpm = getSeriesCapacityLpm(m, cond);
                            const isBest = isRow && m.id === recommendedModel.id;
                            return (
                              <td key={m.id} className={`px-1.5 py-1 ${isBest ? 'bg-emerald-100 font-bold text-emerald-900' : ''}`}>
                                {formatFlow(lpm)}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                    {/* US GPM Section */}
                    {SERIES_GPM_CONDITIONS.map((gc) => (
                      <tr key={gc.id} className="bg-amber-50/50 text-slate-800">
                        <td className="sticky left-0 z-10 whitespace-nowrap bg-amber-100 px-2 py-1 text-left font-sans text-[9.5px] font-bold text-amber-900">
                          {gc.label} (GPM)
                        </td>
                        {SERIES_MODELS.map((m) => (
                          <td key={m.id} className="px-1.5 py-1">
                            {getSeriesCapacityGpm(m, gc).toLocaleString()}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB 4: MAKE-UP WATER CALCULATOR & 9 ENHANCED FEATURES */}
        {subTab === 'makeup' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-bold text-slate-900">
                  {isId ? 'Kalkulator Make-Up Water' : 'Make-Up Water Calculator'}
                </h3>
                <p className="mt-0.5 font-mono text-[11px] text-[#0b3d91]">
                  E = Q / 600 = ((T₁ − T₂) / 600) × L · M = E + C + D
                </p>

                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <label>
                    <span className="text-slate-600">T₁ Inlet Hot (°C)</span>
                    <input type="number" step={0.5} value={mkHotC} onChange={(e) => setMkHotC(Number(e.target.value) || 37)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1 font-mono" />
                  </label>
                  <label>
                    <span className="text-slate-600">T₂ Outlet Cold (°C)</span>
                    <input type="number" step={0.5} value={mkColdC} onChange={(e) => setMkColdC(Number(e.target.value) || 32)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1 font-mono" />
                  </label>
                  <label>
                    <span className="text-slate-600">Carry-Over C (0.1–0.3%)</span>
                    <input type="number" step={0.05} min={0} max={1} value={mkCarryPct} onChange={(e) => setMkCarryPct(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1 font-mono" />
                  </label>
                  <label>
                    <span className="text-slate-600">Blow-Down D (≈ 0.3%)</span>
                    <input type="number" step={0.05} min={0} max={2} value={mkBlowPct} onChange={(e) => setMkBlowPct(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1 font-mono" />
                  </label>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                  <div className="rounded bg-slate-50 p-2.5">
                    <div className="text-[10px] text-slate-500">Evap (E)</div>
                    <div className="font-mono text-sm font-bold text-slate-900">{makeup.evapLpm.toFixed(1)} L/m</div>
                    <div className="text-[10px] text-slate-500">{makeup.evapPct.toFixed(2)}%</div>
                  </div>
                  <div className="rounded bg-slate-50 p-2.5">
                    <div className="text-[10px] text-slate-500">Carry-Over (C)</div>
                    <div className="font-mono text-sm font-bold text-slate-900">{makeup.carryOverLpm.toFixed(1)} L/m</div>
                    <div className="text-[10px] text-slate-500">{mkCarryPct.toFixed(2)}%</div>
                  </div>
                  <div className="rounded bg-slate-50 p-2.5">
                    <div className="text-[10px] text-slate-500">Blow-Down (D)</div>
                    <div className="font-mono text-sm font-bold text-slate-900">{makeup.blowdownLpm.toFixed(1)} L/m</div>
                    <div className="text-[10px] text-slate-500">{mkBlowPct.toFixed(2)}%</div>
                  </div>
                  <div className="rounded bg-[#0b3d91] p-2.5 text-white">
                    <div className="text-[10px] text-sky-200">Total M</div>
                    <div className="font-mono text-sm font-bold text-[#facc15]">{makeup.makeupLpm.toFixed(1)} L/m</div>
                    <div className="text-[10px] text-sky-100">{makeup.makeupPct.toFixed(2)}% ({makeup.makeupM3h.toFixed(2)} m³/h)</div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  {isId ? 'Ringkasan Kinerja & Standar Material' : 'Key Performance & Material Standards'}
                </div>
                <ul className="mt-3 space-y-2 text-xs text-slate-700">
                  <li className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <span>{isId ? 'Tipe Aliran Udara' : 'Airflow Configuration'}</span>
                    <span className="font-semibold text-slate-900">Induced Draft Crossflow</span>
                  </li>
                  <li className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <span>Drift Loss Rate</span>
                    <span className="font-mono font-bold text-emerald-700">&lt; 0.005%</span>
                  </li>
                  <li className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <span>{isId ? 'Rangka Utama & Tangga' : 'Frame, Guards & Ladder'}</span>
                    <span className="font-semibold text-slate-900">Hot-Dip Galvanized Steel (H.D.G.S.)</span>
                  </li>
                  <li className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <span>{isId ? 'Casing, Basin & Fan Stack' : 'Casing, Basins & Stack'}</span>
                    <span className="font-semibold text-slate-900">Anti-Corrosive F.R.P.</span>
                  </li>
                  <li className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <span>{isId ? 'Media Fill & Eliminator' : 'Fill Media & Eliminator'}</span>
                    <span className="font-semibold text-slate-900">Vacuum-Formed Rigid P.V.C.</span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span>{isId ? 'Sertifikasi / Standar' : 'Certification'}</span>
                    <span className="font-semibold text-[#0b3d91]">CTI Member · ISO 9001:2015</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* 9 Enhanced Features Cards */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                {isId ? '9 Fitur Unggulan Crossflow Series XF' : '9 Enhanced Features of Series XF'}
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {SERIES_FEATURES_9.map((f) => (
                  <div key={f.num} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#0b3d91] text-[11px] font-bold text-[#facc15]">
                        {f.num}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-900">{isId ? f.titleId : f.titleEn}</div>
                        <div className="truncate text-[10px] font-medium text-sky-700">{f.material}</div>
                      </div>
                    </div>
                    <p className="mt-2 text-[11.5px] leading-relaxed text-slate-600">{isId ? f.descId : f.descEn}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
