import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  ComposedChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceDot,
} from 'recharts';
import {
  buildCharacteristicCurveData,
  buildVfdCurveData,
  buildWaterCocCurveData,
  buildWetBulbCurveData,
  buildOffDesignPerformanceCurves,
  type OffDesignMethod,
} from '../engine/physics';
import type { Lang, SimParams, SimResults } from '../types/engineering';

interface CurvesViewProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
}

export function CurvesView({ lang, params, results }: CurvesViewProps) {
  const [offDesignMethod, setOffDesignMethod] = useState<OffDesignMethod>('constPitch');
  const charData = useMemo(() => buildCharacteristicCurveData(params, results), [params, results]);
  const vfdData = useMemo(() => buildVfdCurveData(params), [params]);
  const cocData = useMemo(() => buildWaterCocCurveData(params), [params]);
  const wbData = useMemo(() => buildWetBulbCurveData(params), [params]);
  const offDesignData = useMemo(
    () => buildOffDesignPerformanceCurves(params, results, offDesignMethod),
    [params, results, offDesignMethod],
  );

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              {lang === 'id' ? 'Kurva Performa Interaktif Multi-Parameter' : 'Interactive Multi-Parameter Performance Curves'}
            </h2>
            <p className="text-xs text-slate-600">
              {lang === 'id'
                ? 'Kurva karakteristik CTI (KaV/L vs L/G), kurva penghematan energi VFD, sensitivitas suhu bola basah, serta optimasi siklus konsentrasi air.'
                : 'CTI characteristic vs demand curve (KaV/L vs L/G), VFD affinity energy curves, wet-bulb sensitivity, and water Cycles of Concentration.'}
            </p>
          </div>
          <div className="font-mono text-xs tabular-nums text-slate-600">
            Est. ${results.annualEnergyCostUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}/yr · {results.annualCo2Tons.toFixed(0)} tCO₂/yr
          </div>
        </div>

        {/* Summary economics row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">{lang === 'id' ? 'Konsumsi Listrik/Tahun' : 'Annual Fan Energy'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
              {(results.annualEnergyKwh / 1000).toFixed(1)} MWh
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">{lang === 'id' ? 'Biaya Listrik/Tahun' : 'Annual Energy Cost'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
              ${results.annualEnergyCostUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">{lang === 'id' ? 'Emisi Karbon' : 'Estimated CO₂'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
              {results.annualCo2Tons.toFixed(1)} t/yr
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">{lang === 'id' ? 'Makeup Air/Tahun' : 'Annual Makeup Water'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
              {((results.makeupM3h * params.operatingHoursYr) / 1000).toFixed(1)}k m³
            </div>
          </div>
        </div>

        {/* 2x2 Charts Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* 1. CTI KaV/L vs L/G */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="mb-1 text-sm font-semibold text-slate-900">
              {lang === 'id' ? 'Kurva Karakteristik Fill: KaV/L vs Rasio L/G' : 'Fill Characteristic Curve: KaV/L vs L/G Ratio'}
            </h3>
            <p className="mb-3 text-[11px] text-slate-500">
              {lang === 'id' ? 'Kinerja memenuhi target desain saat kurva Available ≥ Demand.' : 'Tower meets design thermal duty when Available ≥ Demand.'}
            </p>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={charData} margin={{ top: 8, right: 14, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="lg" tick={{ fontSize: 11 }} label={{ value: 'L/G', position: 'insideBottom', offset: -2, fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} label={{ value: 'KaV/L', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="available" name="Available (Fill)" stroke="#0369a1" strokeWidth={2.4} dot={false} />
                  <Line type="monotone" dataKey="demand" name="Demand (Merkel)" stroke="#f59e0b" strokeWidth={2.2} strokeDasharray="5 3" dot={false} />
                  <ReferenceDot x={Number(results.lgRatio.toFixed(2))} y={Number(results.kaVLAvailable.toFixed(2))} r={5} fill="#dc2626" stroke="#fff" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 2. VFD Power vs Duty */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="mb-1 text-sm font-semibold text-slate-900">
              {lang === 'id' ? 'Afinitas VFD: Daya Motor (kW) & Kapasitas (MW)' : 'VFD Affinity: Motor Power (kW) vs Thermal Duty (MW)'}
            </h3>
            <p className="mb-3 text-[11px] text-slate-500">
              {lang === 'id' ? 'Hukum kubik: menurunkan VFD ke 70% memangkas daya motor ~65%.' : 'Cubic law: reducing VFD to 70% cuts fan power by ~65%.'}
            </p>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={vfdData} margin={{ top: 8, right: 14, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="vfd" tick={{ fontSize: 11 }} unit="%" />
                  <YAxis yAxisId="left" tick={{ fontSize: 11 }} unit=" kW" />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} unit=" MW" />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar yAxisId="left" dataKey="powerKw" name="Fan Power (kW)" fill="#0284c7" radius={[3, 3, 0, 0]} />
                  <Line yAxisId="right" type="monotone" dataKey="dutyMw" name="Duty (MW)" stroke="#dc2626" strokeWidth={2.4} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 3. Water Balance vs CoC */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="mb-1 text-sm font-semibold text-slate-900">
              {lang === 'id' ? 'Optimasi Air Makeup & Blowdown vs CoC' : 'Makeup & Blowdown Optimization vs CoC'}
            </h3>
            <p className="mb-3 text-[11px] text-slate-500">
              {lang === 'id' ? 'Kenaikan CoC dari 2.5 ke 5.0 menurunkan pemborosan blowdown secara drastis.' : 'Raising CoC from 2.5 to 5.0 substantially reduces blowdown water waste.'}
            </p>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={cocData} margin={{ top: 8, right: 14, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="coc" tick={{ fontSize: 11 }} label={{ value: 'CoC', position: 'insideBottom', offset: -2, fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit=" m³" />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="makeup" name="Makeup (M)" stroke="#0f172a" strokeWidth={2.4} dot={false} />
                  <Line type="monotone" dataKey="evaporation" name="Evaporation (E)" stroke="#0284c7" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="blowdown" name="Blowdown (B)" stroke="#f59e0b" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 4. Ambient Wet-Bulb Sweep */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="mb-1 text-sm font-semibold text-slate-900">
              {lang === 'id' ? 'Sensitivitas T_cold & Approach terhadap T_wb' : 'T_cold & Approach Sensitivity vs Wet-Bulb'}
            </h3>
            <p className="mb-3 text-[11px] text-slate-500">
              {lang === 'id' ? 'Evaluasi kinerja musiman pada rentang suhu bola basah 18–32°C.' : 'Seasonal performance profile across 18–32°C ambient wet-bulb temperatures.'}
            </p>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={wbData} margin={{ top: 8, right: 14, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="twb" tick={{ fontSize: 11 }} unit="°C" />
                  <YAxis tick={{ fontSize: 11 }} unit="°C" />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="tCold" name="T_cold (°C)" stroke="#0369a1" strokeWidth={2.4} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="approach" name="Approach (°C)" stroke="#0f766e" strokeWidth={2.2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Ch. 16–17 Off-Design Performance Curves (90% / 100% / 110% Flow) */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {lang === 'id'
                  ? 'Kurva Performa Off-Design CTI ATC-105: 90% / 100% / 110% Debit (Ch. 16–17)'
                  : 'CTI ATC-105 Off-Design Curves: 90% / 100% / 110% Water Flow (Ch. 16–17)'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {lang === 'id'
                  ? `T_cold prediksi vs T_wb pada Range tetap (${results.rangeC.toFixed(1)}°C) menggunakan 3 metode L/G off-design.`
                  : `Predicted T_cold vs T_wb at fixed Range (${results.rangeC.toFixed(1)}°C) across the 3 off-design L/G methods.`}
              </p>
            </div>
            <div className="flex flex-wrap gap-1 rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
              {(
                [
                  ['constBhp', lang === 'id' ? 'BHP Konstan' : 'Const. BHP'],
                  ['constPitch', lang === 'id' ? 'Pitch Konstan' : 'Const. Pitch'],
                  ['constGas', lang === 'id' ? 'Massa Gas Konstan' : 'Const. Gas'],
                ] as const
              ).map(([m, lbl]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setOffDesignMethod(m)}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    offDesignMethod === m ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={offDesignData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="twb" tick={{ fontSize: 11 }} unit="°C" />
                <YAxis tick={{ fontSize: 11 }} unit="°C" domain={['auto', 'auto']} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="flow90" name="90% Flow" stroke="#059669" strokeWidth={2.2} dot={{ r: 2.5 }} />
                <Line type="monotone" dataKey="flow100" name="100% Design Flow" stroke="#0369a1" strokeWidth={2.6} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="flow110" name="110% Flow" stroke="#dc2626" strokeWidth={2.2} dot={{ r: 2.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
