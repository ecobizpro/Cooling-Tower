import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import { buildCoolingCurveData, evalWallBypassEffect } from '../engine/physics';
import type { Lang, SimParams, SimResults } from '../types/engineering';
import { MathTex } from './MathTex';

interface ThermoViewProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
  onUpdateParam: <K extends keyof SimParams>(key: K, val: SimParams[K]) => void;
}

export function ThermoView({ lang, params, results, onUpdateParam }: ThermoViewProps) {
  const [wallBypassPct, setWallBypassPct] = useState(3.3);
  const curveData = useMemo(() => buildCoolingCurveData(params, results), [params, results]);
  const bypassRes = useMemo(
    () => evalWallBypassEffect(params, results, wallBypassPct),
    [params, results, wallBypassPct],
  );
  const td = results.thermalDesign;

  const waterBalanceData = useMemo(
    () => [
      { name: lang === 'id' ? 'Penguapan (E)' : 'Evaporation (E)', val: Number(results.evaporationM3h.toFixed(2)), color: '#0284c7' },
      { name: 'Blowdown (B)', val: Number(results.blowdownM3h.toFixed(2)), color: '#f59e0b' },
      { name: 'Drift (D)', val: Number(results.driftM3h.toFixed(3)), color: '#0f766e' },
      { name: 'Makeup (M)', val: Number(results.makeupM3h.toFixed(2)), color: '#0f172a' },
    ],
    [results, lang],
  );

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              {lang === 'id' ? 'Analisis Termodinamika & Metode Merkel' : 'Thermodynamic Analysis & Merkel Method'}
            </h2>
            <p className="text-xs text-slate-600">
              {lang === 'id'
                ? 'Integrasi numerik Chebyshev 4-titik untuk KaV/L, psikrometrik udara lembap, serta neraca massa & energi air sirkulasi.'
                : '4-point Chebyshev numerical integration for KaV/L, moist air psychrometrics, and circulating water heat-mass balance.'}
            </p>
          </div>
          <div className="font-mono text-xs tabular-nums text-slate-600">
            P_atm {results.atmPressureKpa.toFixed(2)} kPa · RH {results.relHumidityPct.toFixed(1)}% · L/G {results.lgRatio.toFixed(2)}
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { k: lang === 'id' ? 'Beban Kalor (Q)' : 'Heat Duty (Q)', v: `${(results.heatDutyKw / 1000).toFixed(2)} MW`, s: `${results.heatDutyRt.toFixed(0)} RT` },
            { k: 'Range (ΔT)', v: `${results.rangeC.toFixed(2)} °C`, s: `${params.tHot.toFixed(1)} → ${results.tColdPredicted.toFixed(1)}°C` },
            { k: 'Approach', v: `${results.approachC.toFixed(2)} °C`, s: `T_wb ${results.tWetBulbActual.toFixed(1)}°C` },
            { k: lang === 'id' ? 'Efisiensi Termal' : 'Effectiveness', v: `${results.thermalEfficiencyPct.toFixed(1)} %`, s: 'ASHRAE Ch.40' },
            { k: 'KaV/L Avail / Req', v: `${results.kaVLAvailable.toFixed(2)} / ${results.kaVLRequired.toFixed(2)}`, s: `${results.capabilityPct.toFixed(0)}% cap.` },
            { k: 'Makeup Air (M)', v: `${results.makeupM3h.toFixed(1)} m³/h`, s: `CoC ${params.cyclesOfConc.toFixed(1)}×` },
          ].map((item) => (
            <div key={item.k} className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="text-[11px] text-slate-500">{item.k}</div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">{item.v}</div>
              <div className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-500">{item.s}</div>
            </div>
          ))}
        </div>

        {/* Inline Live Tuning Bar */}
        <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{lang === 'id' ? 'Debit Air' : 'Water Flow'}</span>
              <span className="font-mono font-semibold tabular-nums">{params.waterFlowM3h} m³/h</span>
            </div>
            <input type="range" className="cad-slider" min={350} max={2000} step={10} value={params.waterFlowM3h} onChange={(e) => onUpdateParam('waterFlowM3h', +e.target.value)} />
          </label>
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">T_hot Inlet</span>
              <span className="font-mono font-semibold tabular-nums">{params.tHot.toFixed(1)} °C</span>
            </div>
            <input type="range" className="cad-slider" min={30} max={52} step={0.5} value={params.tHot} onChange={(e) => onUpdateParam('tHot', +e.target.value)} />
          </label>
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">T_wb Ambient</span>
              <span className="font-mono font-semibold tabular-nums">{params.tWetBulb.toFixed(1)} °C</span>
            </div>
            <input type="range" className="cad-slider" min={15} max={33} step={0.5} value={params.tWetBulb} onChange={(e) => onUpdateParam('tWetBulb', +e.target.value)} />
          </label>
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Cycles of Conc.</span>
              <span className="font-mono font-semibold tabular-nums">{params.cyclesOfConc.toFixed(1)}×</span>
            </div>
            <input type="range" className="cad-slider" min={2} max={8} step={0.5} value={params.cyclesOfConc} onChange={(e) => onUpdateParam('cyclesOfConc', +e.target.value)} />
          </label>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="mb-1 text-sm font-semibold text-slate-900">
              {lang === 'id' ? 'Kurva Pendinginan Merkel: h_s(T) vs h_a(T)' : 'Merkel Enthalpy Diagram: h_s(T) vs h_a(T)'}
            </h3>
            <p className="mb-3 text-[11px] text-slate-500">
              {lang === 'id' ? 'Selisih vertikal adalah gaya dorong perpindahan panas laten & sensibel (kJ/kg udara kering).' : 'Vertical gap equals total latent + sensible enthalpy driving force (kJ/kg dry air).'}
            </p>
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={curveData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="temp" tick={{ fontSize: 11 }} label={{ value: 'T (°C)', position: 'insideBottom', offset: -2, fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} label={{ value: 'h (kJ/kg)', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="hSat" name="h_s (Jenuh)" stroke="#dc2626" strokeWidth={2.4} dot={{ r: 2.5 }} />
                  <Line type="monotone" dataKey="hAir" name="h_a (Operasi)" stroke="#0284c7" strokeWidth={2.4} dot={{ r: 2.5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="mb-1 text-sm font-semibold text-slate-900">
              {lang === 'id' ? 'Neraca Aliran Air Makeup (m³/jam)' : 'Water Balance Breakdown (m³/h)'}
            </h3>
            <p className="mb-3 text-[11px] text-slate-500">
              {lang === 'id' ? `Rasio penguapan ${results.evapPct.toFixed(2)}% dari debit sirkulasi · Drift loss < 0.002%` : `Evaporation ratio ${results.evapPct.toFixed(2)}% of circulating flow · Drift loss < 0.002%`}
            </p>
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={waterBalanceData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit=" m³" />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Bar dataKey="val" name="Flow (m³/h)" radius={[4, 4, 0, 0]}>
                    {waterBalanceData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Chebyshev 4-point integration table + equation */}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <h3 className="text-sm font-semibold text-slate-900">
              {lang === 'id' ? 'Tabel Integrasi Numerik Chebyshev 4-Titik (CTI ATC-105)' : '4-Point Chebyshev Numerical Integration Table (CTI ATC-105)'}
            </h3>
            <MathTex tex="KaV/L = \frac{c_{p,w}\,R}{4}\sum_{i=1}^{4}\frac{1}{h_s(T_i)-h_a(T_i)}" className="text-xs text-slate-800" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Node (i)</th>
                  <th className="py-2 pr-3 font-medium">T_water (°C)</th>
                  <th className="py-2 pr-3 font-medium">h_s(T) (kJ/kg)</th>
                  <th className="py-2 pr-3 font-medium">h_a(T) (kJ/kg)</th>
                  <th className="py-2 pr-3 font-medium">Δh = h_s − h_a (kJ/kg)</th>
                  <th className="py-2 font-medium">1 / Δh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {results.merkelSteps.map((st) => (
                  <tr key={st.i}>
                    <td className="py-2 pr-3 font-semibold text-slate-800">P{st.i}</td>
                    <td className="py-2 pr-3">{st.tWater.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-rose-700">{st.hSat.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-sky-700">{st.hAir.toFixed(2)}</td>
                    <td className="py-2 pr-3">{st.drivingForce.toFixed(2)}</td>
                    <td className="py-2">{st.invDeltaH.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Thermal Design Manual (Ch. 1, 2, 5 & 12): Exact Exit Air, Latent Fraction & Wall Bypass */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              {lang === 'id' ? 'Psikrometrik Lanjutan & Fraksi Panas Laten (Ch. 1, 2 & 12)' : 'Exact Exit Air & Latent Heat Fraction (Ch. 1, 2 & 12)'}
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-md bg-slate-50 p-2.5">
                <div className="text-[10.5px] text-slate-500">{lang === 'id' ? 'Volume Spesifik Masuk (v_s)' : 'Inlet Specific Vol. (v_s)'}</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">{td.specificVolumeInM3Kg.toFixed(3)} m³/kg</div>
                <div className="text-[10px] text-slate-400">1/ρ = {(1 / results.airDensity).toFixed(3)} (sama hanya RH 0%)</div>
              </div>
              <div className="rounded-md bg-slate-50 p-2.5">
                <div className="text-[10.5px] text-slate-500">{lang === 'id' ? 'Suhu Udara Keluar (Iterasi)' : 'Exit Air Sat. Temp (Iter.)'}</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">{td.exitAirTempActualC.toFixed(2)} °C</div>
                <div className="text-[10px] text-slate-400">h_out = {results.hOutletAir.toFixed(1)} kJ/kg</div>
              </div>
              <div className="rounded-md bg-slate-50 p-2.5">
                <div className="text-[10.5px] text-slate-500">{lang === 'id' ? 'Evaporasi Sisi Udara (Ch. 12)' : 'Air-Side Evap. Loss (Ch. 12)'}</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-sky-800">{td.evapAirSidePct.toFixed(2)}%</div>
                <div className="text-[10px] text-slate-400">(ω₂−ω₁)/(L/G)</div>
              </div>
              <div className="rounded-md bg-slate-50 p-2.5">
                <div className="text-[10.5px] text-slate-500">{lang === 'id' ? 'Porsi Panas Laten' : 'Latent Heat Removal'}</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-emerald-700">{td.latentHeatRemovalPct.toFixed(1)}%</div>
                <div className="text-[10px] text-slate-400">{lang === 'id' ? 'Tipikal 60–95%' : 'Typical 60–95%'}</div>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                {lang === 'id' ? 'Analisis By-Pass Air Dinding (Ch. 5)' : 'Wall & Column Water Bypass (Ch. 5)'}
              </h3>
              <span className="font-mono text-xs font-bold text-amber-700">
                +{bypassRes.ntuPenaltyPct.toFixed(1)}% NTU
              </span>
            </div>
            <label className="block space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">{lang === 'id' ? 'Persentase Bypass Dinding/Kolom' : 'Wall / Column Bypass %'}</span>
                <span className="font-mono font-semibold tabular-nums">{wallBypassPct.toFixed(1)}%</span>
              </div>
              <input type="range" className="cad-slider" min={0} max={15} step={0.1} value={wallBypassPct} onChange={(e) => setWallBypassPct(+e.target.value)} />
            </label>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded bg-slate-50 p-2">
                <div className="text-[10px] text-slate-500">Range Fill</div>
                <div className="font-mono font-bold text-slate-900">{bypassRes.actualRangeC.toFixed(2)}°C</div>
              </div>
              <div className="rounded bg-slate-50 p-2">
                <div className="text-[10px] text-slate-500">CWT Fill</div>
                <div className="font-mono font-bold text-slate-900">{bypassRes.towerColdTempC.toFixed(2)}°C</div>
              </div>
              <div className="rounded bg-slate-50 p-2">
                <div className="text-[10px] text-slate-500">NTU Fill</div>
                <div className="font-mono font-bold text-sky-800">{bypassRes.ntuWithBypass.toFixed(3)}</div>
              </div>
            </div>
            <p className="text-[10.5px] text-slate-500">
              {lang === 'id'
                ? 'Menara besar umumnya mengalami 2–5% bypass dinding (setengah terdinginkan), menaikkan kebutuhan KaV/L fill.'
                : 'Large towers typically lose 2–5% water to wall/column bypass (assumed half-cooled), raising required fill KaV/L.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
