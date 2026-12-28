import { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { buildNoiseDistanceData } from '../engine/physics';
import type { Lang, SimParams, SimResults } from '../types/engineering';

interface NoiseViewProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
  onUpdateParam: <K extends keyof SimParams>(key: K, val: SimParams[K]) => void;
}

export function NoiseView({ lang, params, results, onUpdateParam }: NoiseViewProps) {
  const distData = useMemo(() => buildNoiseDistanceData(params, results), [params, results]);

  const polarPoints = useMemo(() => {
    const pts: string[] = [];
    const base = results.splAtObserverDba;
    for (let deg = 0; deg <= 360; deg += 15) {
      const rad = (deg * Math.PI) / 180;
      // Directivity: louder at louver inlet axes (0,90,180,270) vs corners (45 deg)
      const dirDelta = Math.cos(4 * rad) * 2.4;
      const rVal = Math.max(25, Math.min(95, base + dirDelta));
      const radiusPx = ((rVal - 25) / 70) * 86;
      const x = 110 + radiusPx * Math.cos(rad);
      const y = 110 + radiusPx * Math.sin(rad);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [results.splAtObserverDba]);

  const statusLabel =
    results.noiseStatus === 'compliant'
      ? lang === 'id' ? 'MEMENUHI AMBANG (< 65 dBA)' : 'COMPLIANT (< 65 dBA)'
      : results.noiseStatus === 'caution'
        ? lang === 'id' ? 'BATAS INDUSTRI (65–72 dBA)' : 'INDUSTRIAL LIMIT (65–72 dBA)'
        : lang === 'id' ? 'MELEBIHI BATAS (> 72 dBA)' : 'EXCEEDS LIMIT (> 72 dBA)';

  const statusColor =
    results.noiseStatus === 'compliant'
      ? 'text-emerald-700'
      : results.noiseStatus === 'caution'
        ? 'text-amber-700'
        : 'text-rose-700';

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              {lang === 'id' ? 'Analisis Kebisingan Akustik (CTI ATC-128 & ISO 9613-2)' : 'Acoustic & Noise Analysis (CTI ATC-128 & ISO 9613-2)'}
            </h2>
            <p className="text-xs text-slate-600">
              {lang === 'id'
                ? 'Spektrum pita oktaf 63 Hz–8 kHz, pembobotan-A (dBA), frekuensi lewat bilah (BPF), atenuasi jarak & direktivitas polar.'
                : '63 Hz–8 kHz octave-band spectrum, A-weighting (dBA), Blade Passing Frequency (BPF), distance decay, and polar directivity.'}
            </p>
          </div>
          <div className={`font-mono text-xs font-semibold tabular-nums ${statusColor}`}>{statusLabel}</div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { k: lang === 'id' ? 'Daya Bunyi Total' : 'Total LwA', v: `${results.totalSoundPowerDba.toFixed(1)} dBA`, s: 'ISO 3744' },
            { k: `SPL @ ${params.observerDistM} m`, v: `${results.splAtObserverDba.toFixed(1)} dBA`, s: 'A-weighted' },
            { k: lang === 'id' ? 'Sumber Fan' : 'Fan Source', v: `${results.soundPowerFanDba.toFixed(1)} dBA`, s: `BPF ${results.bpfHz.toFixed(1)} Hz` },
            { k: lang === 'id' ? 'Percikan Air' : 'Water Splash', v: `${results.soundPowerWaterDba.toFixed(1)} dBA`, s: 'Louver/Basin' },
            { k: lang === 'id' ? 'Motor & Gearbox' : 'Mechanical', v: `${results.soundPowerMechDba.toFixed(1)} dBA`, s: 'TEFC + Bevel' },
            { k: 'SPL @ 50 m', v: `${results.splAt50mDba.toFixed(1)} dBA`, s: 'KepmenLH 70' },
          ].map((item) => (
            <div key={item.k} className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="text-[11px] text-slate-500">{item.k}</div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">{item.v}</div>
              <div className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-500">{item.s}</div>
            </div>
          ))}
        </div>

        {/* Live Sliders */}
        <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{lang === 'id' ? 'Jarak Pengamat' : 'Observer Distance'}</span>
              <span className="font-mono font-semibold tabular-nums">{params.observerDistM} m</span>
            </div>
            <input type="range" className="cad-slider" min={1} max={200} step={1} value={params.observerDistM} onChange={(e) => onUpdateParam('observerDistM', +e.target.value)} />
          </label>
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{lang === 'id' ? 'Atenuasi Acoustic Louver' : 'Acoustic Barrier'}</span>
              <span className="font-mono font-semibold tabular-nums">-{params.barrierAttenDb} dB</span>
            </div>
            <input type="range" className="cad-slider" min={0} max={15} step={1} value={params.barrierAttenDb} onChange={(e) => onUpdateParam('barrierAttenDb', +e.target.value)} />
          </label>
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">VFD Speed</span>
              <span className="font-mono font-semibold tabular-nums">{params.vfdPercent}%</span>
            </div>
            <input type="range" className="cad-slider" min={0} max={110} step={2} value={params.vfdPercent} onChange={(e) => onUpdateParam('vfdPercent', +e.target.value)} />
          </label>
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{lang === 'id' ? 'Jumlah Bilah Fan' : 'Fan Blades'}</span>
              <span className="font-mono font-semibold tabular-nums">{params.fanBlades} ({results.bpfHz.toFixed(1)} Hz)</span>
            </div>
            <input type="range" className="cad-slider" min={4} max={8} step={2} value={params.fanBlades} onChange={(e) => onUpdateParam('fanBlades', +e.target.value)} />
          </label>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-4 lg:col-span-2">
            <h3 className="mb-1 text-sm font-semibold text-slate-900">
              {lang === 'id' ? `Spektrum Pita Oktaf (63 Hz – 8 kHz) @ ${params.observerDistM} m` : `Octave-Band Spectrum (63 Hz – 8 kHz) @ ${params.observerDistM} m`}
            </h3>
            <p className="mb-3 text-[11px] text-slate-500">
              {lang === 'id' ? 'Perbandingan tingkat tekanan bunyi linear (dB) vs terboboti-A (dBA).' : 'Comparison of linear sound pressure (dB) vs A-weighted (dBA).'}
            </p>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={results.octaveBands} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} domain={[20, 100]} unit=" dB" />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="splAtDist" name="SPL (dB)" fill="#94a3b8" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="splAtDistA" name="SPL (dBA)" fill="#0369a1" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Directivity Polar Plot */}
          <div className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col items-center justify-center">
            <h3 className="mb-1 w-full text-sm font-semibold text-slate-900">
              {lang === 'id' ? 'Direktivitas Polar (360°)' : 'Polar Directivity (360°)'}
            </h3>
            <p className="mb-2 w-full text-[11px] text-slate-500">
              {lang === 'id' ? 'Puncak radiasi pada sumbu louver (0°, 90°, 180°, 270°).' : 'Peak radiation along louver axes (0°, 90°, 180°, 270°).'}
            </p>
            <svg viewBox="0 0 220 220" className="h-[220px] w-[220px]">
              {[28, 56, 84].map((r, i) => (
                <g key={r}>
                  <circle cx="110" cy="110" r={r} fill="none" stroke="#cbd5e1" strokeDasharray="3 3" />
                  <text x="114" y={110 - r + 10} fontSize="8.5" fill="#64748b">{45 + i * 22} dBA</text>
                </g>
              ))}
              <line x1="18" y1="110" x2="202" y2="110" stroke="#e2e8f0" />
              <line x1="110" y1="18" x2="110" y2="202" stroke="#e2e8f0" />
              <polygon points={polarPoints} fill="rgba(3,105,161,0.22)" stroke="#0369a1" strokeWidth="2.2" />
              <rect x="99" y="99" width="22" height="22" fill="#0f172a" rx="2" />
              <text x="110" y="13" fontSize="9.5" fontWeight="600" fill="#334155" textAnchor="middle">0° (North)</text>
              <text x="110" y="214" fontSize="9.5" fontWeight="600" fill="#334155" textAnchor="middle">180° (South)</text>
            </svg>
          </div>
        </div>

        {/* Distance Decay Curve */}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">
            {lang === 'id' ? 'Peluruhan Tingkat Kebisingan terhadap Jarak (1–200 m)' : 'Noise Attenuation vs Distance (1–200 m)'}
          </h3>
          <p className="mb-3 text-[11px] text-slate-500">
            {lang === 'id'
              ? `Garis batas KepmenLH No. 48/1996: Industri 70 dBA · Permukiman 55 dBA. Estimasi ekuivalen ruangan @ ${params.observerDistM} m: ${results.fundamentals.recommendedNcBand}.`
              : `Reference limits: Industrial 70 dBA · Residential 55 dBA. Equivalent indoor band @ ${params.observerDistM} m: ${results.fundamentals.recommendedNcBand}.`}
          </p>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={distData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="distance" tick={{ fontSize: 11 }} label={{ value: 'r (m)', position: 'insideBottom', offset: -2, fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} domain={[35, 95]} unit=" dBA" />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <ReferenceLine y={70} stroke="#dc2626" strokeDasharray="4 4" label={{ value: 'Industri 70 dBA', fontSize: 10, fill: '#dc2626' }} />
                <ReferenceLine y={55} stroke="#16a34a" strokeDasharray="4 4" label={{ value: 'Permukiman 55 dBA', fontSize: 10, fill: '#16a34a' }} />
                <Line type="monotone" dataKey="spl" name="SPL (dBA)" stroke="#0f172a" strokeWidth={2.4} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
