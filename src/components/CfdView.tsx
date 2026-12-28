import { useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
  ReferenceDot,
} from 'recharts';
import { buildFanSystemCurveData } from '../engine/physics';
import type { Lang, SimParams, SimResults } from '../types/engineering';

interface CfdViewProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
  onUpdateParam: <K extends keyof SimParams>(key: K, val: SimParams[K]) => void;
}

export function CfdView({ lang, params, results, onUpdateParam }: CfdViewProps) {
  const pqData = useMemo(() => buildFanSystemCurveData(params, results), [params, results]);

  const dpChartData = results.pressureDrops.map((d) => ({
    name: lang === 'id' ? d.nameId : d.nameEn,
    dp: Number(d.dpPa.toFixed(1)),
    color: d.color,
  }));

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              {lang === 'id' ? 'Simulasi Fluida & Aerodinamika (CFD / Fan PQ)' : 'CFD Airflow & Fan Aerodynamics Analysis'}
            </h2>
            <p className="text-xs text-slate-600">
              {lang === 'id'
                ? 'Profil kecepatan inlet louver, fill, stack exit, kehilangan tekanan statis tiap zona, titik kerja fan, dan kenaikan plume Briggs.'
                : 'Velocity profile from louvers through fill to fan stack exit, component static pressure drops, fan operating point, and Briggs plume rise.'}
            </p>
          </div>
          <div className="font-mono text-xs tabular-nums text-slate-600">
            Re_fill {results.reynoldsFill.toFixed(0)} · η_fan {results.fanEfficiencyPct.toFixed(1)}% · Regain +{results.velocityRegainPa.toFixed(1)} Pa
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { k: lang === 'id' ? 'Debit Udara (Q_a)' : 'Airflow (Q_a)', v: `${results.airflowM3s.toFixed(0)} m³/s`, s: `${(results.airflowCfm / 1000).toFixed(0)}k CFM` },
            { k: lang === 'id' ? 'Tekanan Statis' : 'Static Pressure', v: `${results.totalStaticPressurePa.toFixed(1)} Pa`, s: `Tot ${results.fanTotalPressurePa.toFixed(0)} Pa` },
            { k: lang === 'id' ? 'Kecepatan Fill' : 'Fill Velocity', v: `${results.fillFaceVelocityMs.toFixed(2)} m/s`, s: `Lvr ${results.louverVelocityMs.toFixed(2)} m/s` },
            { k: lang === 'id' ? 'Kecepatan Exit' : 'Stack Exit Vel.', v: `${results.stackExitVelocityMs.toFixed(2)} m/s`, s: `Tip ${results.tipSpeedMs.toFixed(1)} m/s` },
            { k: lang === 'id' ? 'Daya Motor Fan' : 'Fan Motor Power', v: `${results.motorPowerKw.toFixed(1)} kW`, s: `Shaft ${results.shaftPowerKw.toFixed(1)} kW` },
            { k: 'Plume Rise (ΔH)', v: `${results.plumeRiseM.toFixed(1)} m`, s: `Briggs (x=50m)` },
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
              <span className="text-slate-600">VFD Speed</span>
              <span className="font-mono font-semibold tabular-nums">{params.vfdPercent}%</span>
            </div>
            <input type="range" className="cad-slider" min={0} max={110} step={2} value={params.vfdPercent} onChange={(e) => onUpdateParam('vfdPercent', +e.target.value)} />
          </label>
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{lang === 'id' ? 'Sudut Pitch Bilah' : 'Blade Pitch'}</span>
              <span className="font-mono font-semibold tabular-nums">{params.bladePitchDeg.toFixed(1)}°</span>
            </div>
            <input type="range" className="cad-slider" min={8} max={22} step={0.5} value={params.bladePitchDeg} onChange={(e) => onUpdateParam('bladePitchDeg', +e.target.value)} />
          </label>
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{lang === 'id' ? 'Sudut Louver' : 'Louver Angle'}</span>
              <span className="font-mono font-semibold tabular-nums">{params.louverAngleDeg}°</span>
            </div>
            <input type="range" className="cad-slider" min={25} max={65} step={1} value={params.louverAngleDeg} onChange={(e) => onUpdateParam('louverAngleDeg', +e.target.value)} />
          </label>
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{lang === 'id' ? 'Diameter Fan' : 'Fan Diameter'}</span>
              <span className="font-mono font-semibold tabular-nums">{params.fanDiameter.toFixed(1)} m</span>
            </div>
            <input type="range" className="cad-slider" min={3.6} max={8.5} step={0.1} value={params.fanDiameter} onChange={(e) => onUpdateParam('fanDiameter', +e.target.value)} />
          </label>
        </div>

        {/* SVG CFD 2D Flow Contour + Fan PQ Curve */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="mb-2 text-sm font-semibold text-slate-900">
              {lang === 'id' ? 'Distribusi Streamline & Kecepatan Aliran 2D' : '2D CFD Streamline & Velocity Distribution'}
            </h3>
            <svg viewBox="0 0 420 260" className="h-[260px] w-full rounded border border-slate-100 bg-slate-900/5">
              <defs>
                <linearGradient id="cfdVelGrad" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#0284c7" stopOpacity="0.22" />
                  <stop offset="50%" stopColor="#10b981" stopOpacity="0.30" />
                  <stop offset="85%" stopColor="#f59e0b" stopOpacity="0.42" />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity="0.56" />
                </linearGradient>
              </defs>
              {/* Open H.D.G.S. Steel Legs & Ground line */}
              <rect x="92" y="202" width="10" height="44" fill="#94a3b8" stroke="#334155" strokeWidth="1" />
              <rect x="318" y="202" width="10" height="44" fill="#94a3b8" stroke="#334155" strokeWidth="1" />
              <line x1="20" y1="246" x2="400" y2="246" stroke="#334155" strokeWidth="1.5" />
              {/* Full-height smoothly filleted OPEN-TOP Inverted Trapezoidal FRP Cold Water Basin */}
              <path
                d="M102,202 L318,202 Q318,212 308,220 L282,238 Q272,245 258,245 L162,245 Q148,245 138,238 L112,220 Q102,212 102,202 Z"
                fill="#eeece5"
                stroke="#334155"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              {/* Cooled water pool inside lower open cavity of FRP basin */}
              <path
                d="M116,220 L304,220 L282,237 Q272,243 258,243 L162,243 Q148,243 138,237 Z"
                fill="rgba(14,165,233,0.42)"
                stroke="#0284c7"
                strokeWidth="0.9"
              />
              {/* FRP fiberglass-wrapped header nozzles integrated into basin walls */}
              <g>
                <path d="M126,227 L108,227 L108,236 L138,236 Z" fill="#e6e4dc" stroke="#334155" strokeWidth="1" />
                <rect x="104" y="224" width="4" height="15" rx="0.8" fill="#cbd5e1" stroke="#334155" strokeWidth="0.9" />
                <path d="M294,227 L312,227 L312,236 L282,236 Z" fill="#e6e4dc" stroke="#334155" strokeWidth="1" />
                <rect x="312" y="224" width="4" height="15" rx="0.8" fill="#cbd5e1" stroke="#334155" strokeWidth="0.9" />
              </g>
              {/* Short perimeter collar tabs on outer edges only — center cooling box floor opens directly into basin */}
              <rect x="86" y="198" width="22" height="6" rx="1.5" fill="#e6e4dc" stroke="#334155" strokeWidth="1.1" />
              <rect x="312" y="198" width="22" height="6" rx="1.5" fill="#e6e4dc" stroke="#334155" strokeWidth="1.1" />
              {/* Main Crossflow Plenum + Low-Profile Venturi Stack (open bottom into basin!) */}
              <path d="M88,202 L88,88 L152,88 L160,44 L260,44 L268,88 L332,88 L332,202" fill="url(#cfdVelGrad)" stroke="#334155" strokeWidth="1.5" />
              {/* Twin Top Gravity Hot Water Basins (FRP) */}
              <rect x="90" y="76" width="54" height="12" fill="#f1efe9" stroke="#334155" strokeWidth="1.1" />
              <rect x="276" y="76" width="54" height="12" fill="#f1efe9" stroke="#334155" strokeWidth="1.1" />
              {/* Left & Right Outer Angled Crossflow Air-Inlet Louvers */}
              <g stroke="#334155" strokeWidth="1.2" strokeLinecap="round">
                <rect x="83" y="90" width="6" height="108" fill="#cbd5e1" strokeWidth="0.9" />
                <rect x="331" y="90" width="6" height="108" fill="#cbd5e1" strokeWidth="0.9" />
                {[98, 108, 118, 128, 138, 148, 158, 168, 178, 188].map((ly) => (
                  <g key={ly}>
                    <line x1="89" y1={ly - 3} x2="82" y2={ly + 3} stroke="#475569" strokeWidth="1.6" />
                    <line x1="331" y1={ly - 3} x2="338" y2={ly + 3} stroke="#475569" strokeWidth="1.6" />
                  </g>
                ))}
              </g>
              {/* Left & Right Crossflow Rigid PVC Fill Banks */}
              <rect x="90" y="92" width="52" height="106" fill="rgba(14,165,233,0.18)" stroke="#0369a1" strokeDasharray="4 2" />
              <rect x="278" y="92" width="52" height="106" fill="rgba(14,165,233,0.18)" stroke="#0369a1" strokeDasharray="4 2" />
              {/* Inner X-bracing tie-rod indicator mounted strictly on INNER face of filler banks */}
              <g stroke="#64748b" strokeWidth="1.6" strokeDasharray="3 2">
                <line x1="145" y1="95" x2="145" y2="191" />
                <line x1="275" y1="95" x2="275" y2="191" />
              </g>
              <g fill="#475569">
                <circle cx="145" cy="143" r="2.2" />
                <circle cx="275" cy="143" r="2.2" />
              </g>
              <text x="116" y="146" fontSize="8.5" fontWeight="700" fill="#0f172a" textAnchor="middle" transform="rotate(-90 116 146)">
                PVC FILL ({results.fillFaceVelocityMs.toFixed(1)} m/s)
              </text>
              <text x="304" y="146" fontSize="8.5" fontWeight="700" fill="#0f172a" textAnchor="middle" transform="rotate(90 304 146)">
                PVC FILL ({results.fillFaceVelocityMs.toFixed(1)} m/s)
              </text>
              {/* Internal H.D.G.S. floor-level steel tie-beam only (no wall bracing) */}
              <g stroke="#334155" fill="#94a3b8">
                <rect x="142" y="191" width="136" height="5" strokeWidth="0.9" />
                <rect x="142" y="189" width="10" height="3" fill="#475569" strokeWidth="0.7" />
                <rect x="268" y="189" width="10" height="3" fill="#475569" strokeWidth="0.7" />
              </g>
              <text x="210" y="160" fontSize="9.5" fontWeight="600" fill="#334155" textAnchor="middle">
                Crossflow Plenum
              </text>
              <text x="210" y="173" fontSize="8.5" fill="#475569" textAnchor="middle">
                {params.seriesModelId ?? 'XF-250'} ({params.seriesCells ?? 1} {lang === 'id' ? 'Sel' : 'Cell'})
              </text>
              {/* Animated Dual-Side Crossflow CFD Streamlines */}
              {[108, 144, 180].map((entryY, idx) => {
                const isRunning = params.vfdPercent > 1 && results.stackExitVelocityMs > 0.2;
                const durSec = Math.max(0.45, Math.min(2.8, 10.5 / Math.max(1.5, results.stackExitVelocityMs) + idx * 0.05));
                const color = idx === 0 ? '#dc2626' : idx === 1 ? '#f59e0b' : '#0284c7';
                const leftPath = `M18,${entryY} L142,${entryY} Q182,${entryY} ${178 + idx * 14},44 Q${180 + idx * 14},18 ${196 + idx * 14 + params.windSpeedMs * 0.32},6`;
                const rightPath = `M402,${entryY} L278,${entryY} Q238,${entryY} ${242 - idx * 14},44 Q${240 - idx * 14},18 ${256 - idx * 14 + params.windSpeedMs * 0.32},6`;
                return (
                  <g key={entryY}>
                    <path d={leftPath} fill="none" stroke={color} strokeOpacity="0.22" strokeWidth="2.1" strokeLinecap="round" />
                    <path d={leftPath} fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeDasharray="15 11" className={isRunning ? 'cfd-streamline-flow' : undefined} style={isRunning ? { animationDuration: `${durSec.toFixed(2)}s` } : undefined} />
                    <path d={rightPath} fill="none" stroke={color} strokeOpacity="0.22" strokeWidth="2.1" strokeLinecap="round" />
                    <path d={rightPath} fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeDasharray="15 11" className={isRunning ? 'cfd-streamline-flow' : undefined} style={isRunning ? { animationDuration: `${durSec.toFixed(2)}s` } : undefined} />
                  </g>
                );
              })}
              <text x="50" y="98" fontSize="9" fontWeight="700" fill="#0369a1" textAnchor="middle">
                INLET ±Z
              </text>
              <text x="370" y="98" fontSize="9" fontWeight="700" fill="#0369a1" textAnchor="middle">
                INLET ±Z
              </text>
              <text x="210" y="31" fontSize="9.5" fontWeight="700" fill="#b91c1c" textAnchor="middle">
                v_exit {results.stackExitVelocityMs.toFixed(1)} m/s ↑ Plume {results.plumeRiseM.toFixed(0)} m
              </text>
            </svg>
          </div>

          {/* Fan P-Q vs System Resistance Curve */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="mb-1 text-sm font-semibold text-slate-900">
              {lang === 'id' ? 'Kurva Karakteristik Fan (P-Q) vs Tahanan Sistem' : 'Fan Performance Curve (P-Q) vs System Resistance'}
            </h3>
            <p className="mb-3 text-[11px] text-slate-500">
              {lang === 'id' ? 'Titik temu merah menandakan titik operasi aktual saat ini.' : 'Red dot marks the live aerodynamic operating point.'}
            </p>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={pqData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="q" tick={{ fontSize: 11 }} label={{ value: 'Q (m³/s)', position: 'insideBottom', offset: -2, fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} label={{ value: 'ΔP (Pa)', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="fanStatic" name="Fan Static ΔP" stroke="#0369a1" strokeWidth={2.4} dot={false} />
                  <Line type="monotone" dataKey="systemRes" name="System Curve" stroke="#f59e0b" strokeWidth={2.2} strokeDasharray="5 3" dot={false} />
                  <ReferenceDot x={Number(results.airflowM3s.toFixed(1))} y={Number(results.totalStaticPressurePa.toFixed(1))} r={5.5} fill="#dc2626" stroke="#ffffff" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Pressure Drop Breakdown Bar Chart */}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">
            {lang === 'id' ? 'Rincian Kehilangan Tekanan Statis Tiap Komponen (Pa)' : 'Component Static Pressure Drop Breakdown (Pa)'}
          </h3>
          <p className="mb-3 text-[11px] text-slate-500">
            {lang === 'id' ? `Termasuk recovery diffuser stack hiperbolik (+${results.velocityRegainPa.toFixed(1)} Pa regain)` : `Including hyperbolic velocity-recovery stack regain (+${results.velocityRegainPa.toFixed(1)} Pa)`}
          </p>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dpChartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit=" Pa" />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Bar dataKey="dp" name="ΔP (Pa)" radius={[4, 4, 0, 0]}>
                  {dpChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Ch. 7–10 Aerodynamic Distribution & Fan Sizing Checks */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            {lang === 'id'
              ? 'Verifikasi Desain Aerodinamika, Fan Stack & Axial Thrust (Ch. 7–10)'
              : 'Aerodynamic Distribution, Fan Stack & Axial Thrust Checks (Ch. 7–10)'}
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
            {[
              {
                k: lang === 'id' ? 'Pressure Ratio' : 'Pressure Ratio',
                v: results.thermalDesign.pressureRatio.toFixed(1),
                s: results.thermalDesign.pressureRatio >= 5 ? (lang === 'id' ? 'OK (≥ 5.0)' : 'OK (≥ 5.0)') : (lang === 'id' ? 'Rendah (< 5.0)' : 'Low (< 5.0)'),
                ok: results.thermalDesign.pressureRatio >= 5,
              },
              {
                k: lang === 'id' ? 'Fan Coverage' : 'Fan Coverage',
                v: `${results.thermalDesign.fanCoveragePct.toFixed(1)}%`,
                s: results.thermalDesign.fanCoveragePct >= 30 ? 'OK (≥ 30%)' : (lang === 'id' ? 'Kurang (< 30%)' : 'Low (< 30%)'),
                ok: results.thermalDesign.fanCoveragePct >= 30,
              },
              {
                k: lang === 'id' ? 'V_exit / 10 mph' : 'V_exit / 10 mph',
                v: `${results.thermalDesign.exitVelVs10MphRatio.toFixed(2)}×`,
                s: results.thermalDesign.exitVelVs10MphRatio >= 1.4 ? 'OK (≥ 1.4×)' : (lang === 'id' ? 'Cek Angin' : 'Wind Risk'),
                ok: results.thermalDesign.exitVelVs10MphRatio >= 1.4,
              },
              {
                k: lang === 'id' ? 'Efis. Stack MRL' : 'MRL Stack Eff.',
                v: `${results.thermalDesign.mrlStackEffPct.toFixed(1)}%`,
                s: `Hudson: 70.0% · H/D ${results.thermalDesign.stackHeightRatio.toFixed(2)}`,
                ok: true,
              },
              {
                k: lang === 'id' ? 'Gaya Aksial Fan' : 'Fan Axial Thrust',
                v: `${results.thermalDesign.fanAxialThrustKn.toFixed(1)} kN`,
                s: lang === 'id' ? 'Beban bearing gearbox' : 'Gearbox bearing load',
                ok: true,
              },
              {
                k: lang === 'id' ? 'BHP/Bilah & Seal' : 'BHP/Blade & Seal',
                v: `${results.thermalDesign.bhpPerBlade.toFixed(1)} hp`,
                s: `Seal ${(results.thermalDesign.airSealDiskMinM).toFixed(2)}–${(results.thermalDesign.airSealDiskMaxM).toFixed(2)} m`,
                ok: results.thermalDesign.bhpPerBlade <= 20,
              },
            ].map((item) => (
              <div key={item.k} className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
                <div className="text-[10.5px] text-slate-500">{item.k}</div>
                <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900">{item.v}</div>
                <div className={`mt-0.5 font-mono text-[10px] font-medium ${item.ok ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {item.s}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
