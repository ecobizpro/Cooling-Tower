import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';
import type { Lang, SimParams, SimResults } from '../types/engineering';
import { MathTex } from './MathTex';

interface FeaViewProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
  onUpdateParam: <K extends keyof SimParams>(key: K, val: SimParams[K]) => void;
}

export function FeaView({ lang, params, results, onUpdateParam }: FeaViewProps) {
  const chartData = results.feaChecks.map((c) => ({
    name: lang === 'id' ? c.componentId.split(' (')[0] : c.componentEn.split(' (')[0],
    stress: Number(c.stressMpa.toFixed(1)),
    allowable: Number(c.allowableMpa.toFixed(1)),
    fos: Number(c.fos.toFixed(2)),
    status: c.status,
  }));

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              {lang === 'id' ? 'Analisis Elemen Hingga (FEA) Struktural & Bilah Fan' : 'Finite Element Analysis (FEA) — Structure & Fan Blade'}
            </h2>
            <p className="text-xs text-slate-600">
              {lang === 'id'
                ? 'Evaluasi tegangan Von Mises, tekuk Euler kolom FRP, tekanan angin ASCE 7/SNI 1727, beban gempa, hidrostatis basin, dan sentrifugal bilah.'
                : 'Von Mises stress verification, Euler FRP column buckling, ASCE 7/SNI 1727 wind loads, seismic shear, hydrostatic basin, and blade centrifugal stress.'}
            </p>
          </div>
          <div className={`font-mono text-xs font-semibold tabular-nums ${results.minFos >= params.safetyFactorTarget ? 'text-emerald-700' : 'text-amber-700'}`}>
            SF_min {results.minFos.toFixed(2)}× (Target ≥ {params.safetyFactorTarget.toFixed(1)}×)
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { k: lang === 'id' ? 'Beban Operasi' : 'Operating Mass', v: `${results.totalOperatingMassTon.toFixed(1)} t`, s: `Dry ${results.dryMassTon.toFixed(1)} t` },
            { k: lang === 'id' ? 'Gaya Angin (F_w)' : 'Wind Force (F_w)', v: `${results.windForceKn.toFixed(1)} kN`, s: `q ${results.windPressurePa.toFixed(0)} Pa` },
            { k: lang === 'id' ? 'Geser Gempa' : 'Seismic Shear', v: `${results.seismicBaseShearKn.toFixed(1)} kN`, s: `Ss ${params.seismicZone.toFixed(2)}g` },
            { k: lang === 'id' ? 'Tekuk Kritis (P_cr)' : 'Euler Buckling', v: `${results.columnBucklingCriticalKn.toFixed(0)} kN`, s: `Axial ${results.columnAxialKn.toFixed(1)} kN` },
            { k: lang === 'id' ? 'Tegangan Bilah' : 'Blade Root σ', v: `${results.bladeRootStressMpa.toFixed(1)} MPa`, s: `F_c ${results.bladeCentrifugalForceKn.toFixed(1)} kN` },
            { k: lang === 'id' ? 'Defleksi Ujung' : 'Tip Deflection', v: `${results.bladeTipDeflectionMm.toFixed(1)} mm`, s: `Clear. 18 mm` },
          ].map((item) => (
            <div key={item.k} className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="text-[11px] text-slate-500">{item.k}</div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">{item.v}</div>
              <div className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-500">{item.s}</div>
            </div>
          ))}
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{lang === 'id' ? 'Kecepatan Angin' : 'Wind Speed'}</span>
              <span className="font-mono font-semibold tabular-nums">{params.windSpeedMs} m/s</span>
            </div>
            <input type="range" className="cad-slider" min={10} max={48} step={1} value={params.windSpeedMs} onChange={(e) => onUpdateParam('windSpeedMs', +e.target.value)} />
          </label>
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{lang === 'id' ? 'Koefisien Gempa' : 'Seismic Ss'}</span>
              <span className="font-mono font-semibold tabular-nums">{params.seismicZone.toFixed(2)} g</span>
            </div>
            <input type="range" className="cad-slider" min={0.1} max={1.2} step={0.05} value={params.seismicZone} onChange={(e) => onUpdateParam('seismicZone', +e.target.value)} />
          </label>
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{lang === 'id' ? 'Tebal Casing FRP' : 'Casing Thickness'}</span>
              <span className="font-mono font-semibold tabular-nums">{params.casingThicknessMm} mm</span>
            </div>
            <input type="range" className="cad-slider" min={6} max={16} step={1} value={params.casingThicknessMm} onChange={(e) => onUpdateParam('casingThicknessMm', +e.target.value)} />
          </label>
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">VFD Fan RPM</span>
              <span className="font-mono font-semibold tabular-nums">{results.fanRpm.toFixed(0)} RPM</span>
            </div>
            <input type="range" className="cad-slider" min={0} max={110} step={2} value={params.vfdPercent} onChange={(e) => onUpdateParam('vfdPercent', +e.target.value)} />
          </label>
        </div>

        {/* Visual Stress Map + Chart */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Interactive SVG FEA Cross-Section Stress Contour */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                {lang === 'id' ? 'Peta Kontur Tegangan Von Mises (Penampang A-A)' : 'Von Mises Stress Contour Map (Section A-A)'}
              </h3>
              <span className="font-mono text-[10px] text-slate-500">MPa</span>
            </div>
            <svg viewBox="0 0 420 270" className="h-[260px] w-full rounded border border-slate-100 bg-slate-50">
              <defs>
                <linearGradient id="colStress" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#eab308" />
                  <stop offset="55%" stopColor="#f97316" />
                  <stop offset="100%" stopColor="#dc2626" />
                </linearGradient>
                <linearGradient id="casingStress" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#0284c7" />
                  <stop offset="50%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#0284c7" />
                </linearGradient>
                <linearGradient id="bladeStress" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#dc2626" />
                  <stop offset="50%" stopColor="#f97316" />
                  <stop offset="100%" stopColor="#38bdf8" />
                </linearGradient>
              </defs>
              {/* Wind arrows from left */}
              {[75, 115, 155, 195].map((y) => (
                <g key={y}>
                  <line x1="20" y1={y} x2="96" y2={y} stroke="#0369a1" strokeWidth="2" strokeDasharray="5 3" />
                  <polygon points={`96,${y - 4} 106,${y} 96,${y + 4}`} fill="#0369a1" />
                </g>
              ))}
              <text x="58" y="64" fontSize="10" fontWeight="600" fill="#0369a1" textAnchor="middle">
                V={params.windSpeedMs} m/s
              </text>
              {/* Concrete basin */}
              <rect x="108" y="218" width="204" height="32" fill="#3b82f6" stroke="#0f172a" strokeWidth="1.2" opacity="0.82" />
              <text x="210" y="238" fontSize="10" fontWeight="600" fill="#fff" textAnchor="middle">
                Basin {results.basinWallStressMpa.toFixed(1)} MPa
              </text>
              {/* Casing shell */}
              <rect x="114" y="96" width="192" height="100" fill="url(#casingStress)" opacity="0.45" stroke="#0f172a" strokeWidth="1" />
              {/* Vertical FRP columns */}
              {[118, 178, 240, 298].map((x) => (
                <rect key={x} x={x} y="96" width="7" height="122" fill="url(#colStress)" stroke="#0f172a" strokeWidth="0.6" />
              ))}
              {/* Fan deck */}
              <rect x="110" y="90" width="200" height="8" fill="#eab308" stroke="#0f172a" strokeWidth="1" />
              {/* Fan stack */}
              <path d="M148,90 L160,34 L260,34 L272,90 Z" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.2" opacity="0.7" />
              {/* Axial fan blades */}
              <rect x="166" y="66" width="40" height="6" rx="2" fill="url(#bladeStress)" />
              <rect x="214" y="66" width="40" height="6" rx="2" fill="url(#bladeStress)" transform="scale(-1,1) translate(-468,0)" />
              <circle cx="210" cy="69" r="7" fill="#dc2626" stroke="#0f172a" strokeWidth="1" />
              {/* Annotations */}
              <text x="322" y="68" fontSize="10" fontWeight="600" fill="#b91c1c">σ_blade {results.bladeRootStressMpa.toFixed(1)} MPa</text>
              <line x1="254" y1="69" x2="318" y2="66" stroke="#b91c1c" strokeWidth="1" />
              <text x="322" y="138" fontSize="10" fontWeight="600" fill="#b45309">M_ot {results.overturningMomentKnm.toFixed(0)} kN·m</text>
              <line x1="306" y1="136" x2="318" y2="136" stroke="#b45309" strokeWidth="1" />
              <text x="322" y="196" fontSize="10" fontWeight="600" fill="#0369a1">V_seis {results.seismicBaseShearKn.toFixed(0)} kN</text>
            </svg>
          </div>

          {/* Component Utilization / Stress Bar Chart */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="mb-1 text-sm font-semibold text-slate-900">
              {lang === 'id' ? 'Perbandingan Tegangan Aktual vs Batas Ijin (MPa)' : 'Actual Stress vs Allowable Limit (MPa)'}
            </h3>
            <p className="mb-3 text-[11px] text-slate-500">
              {lang === 'id' ? 'Verifikasi kapasitas struktur berdasarkan CTI STD-137 & ASCE 7-22.' : 'Structural capacity check per CTI STD-137 & ASCE 7-22.'}
            </p>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} unit=" MPa" />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <ReferenceLine y={110} stroke="#dc2626" strokeDasharray="4 4" label={{ value: 'FRP Allow', fontSize: 10, fill: '#dc2626' }} />
                  <Bar dataKey="stress" name="σ Actual (MPa)" radius={[4, 4, 0, 0]}>
                    {chartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.status === 'pass' ? '#0284c7' : entry.status === 'warn' ? '#f59e0b' : '#dc2626'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Factor of Safety Matrix */}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <h3 className="text-sm font-semibold text-slate-900">
              {lang === 'id' ? 'Matriks Faktor Keamanan Struktural (FEA Summary)' : 'Structural Safety Factor Matrix (FEA Summary)'}
            </h3>
            <MathTex tex="\mathrm{SF} = \frac{\sigma_{allow}}{\sigma_{VM}} \ge SF_{target}" className="text-xs text-slate-800" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">{lang === 'id' ? 'Komponen' : 'Component'}</th>
                  <th className="py-2 pr-3 font-medium">σ_VM (MPa)</th>
                  <th className="py-2 pr-3 font-medium">σ_allow (MPa)</th>
                  <th className="py-2 pr-3 font-medium">Utilisasi (%)</th>
                  <th className="py-2 pr-3 font-medium">Safety Factor</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.feaChecks.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2 pr-3 font-medium text-slate-800">{lang === 'id' ? row.componentId : row.componentEn}</td>
                    <td className="py-2 pr-3 font-mono">{row.stressMpa.toFixed(1)}</td>
                    <td className="py-2 pr-3 font-mono">{row.allowableMpa.toFixed(1)}</td>
                    <td className="py-2 pr-3 font-mono">{(row.utilization * 100).toFixed(1)}%</td>
                    <td className="py-2 pr-3 font-mono font-semibold">{row.fos.toFixed(2)}×</td>
                    <td className={`py-2 font-semibold ${row.status === 'pass' ? 'text-emerald-700' : row.status === 'warn' ? 'text-amber-700' : 'text-rose-700'}`}>
                      {row.status === 'pass' ? (lang === 'id' ? 'AMAN (PASS)' : 'PASS') : row.status === 'warn' ? (lang === 'id' ? 'WASPADA (WARN)' : 'WARN') : (lang === 'id' ? 'GAGAL (FAIL)' : 'FAIL')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
