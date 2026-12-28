import { useEffect, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { ENGINEERING_FORMULAS } from '../data/formulas';
import {
  computeMerkelKaVL,
  moistAirEnthalpyFromWb,
  atmosphericPressureKpa,
  getFillCharacteristics,
  waterDensityKgM3,
} from '../engine/physics';
import type { Lang, SimParams, SimResults } from '../types/engineering';
import { MathTex } from './MathTex';

interface FormulasViewProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
  onApplyParams: (patch: Partial<SimParams>) => void;
}

export function FormulasView({ lang, params, results, onApplyParams }: FormulasViewProps) {
  const [catFilter, setCatFilter] = useState<'all' | 'thermo' | 'cfd' | 'fea' | 'noise' | 'water'>('all');

  // Interactive Calculator State (synced with simulation)
  const [cFlow, setCFlow] = useState(params.waterFlowM3h);
  const [cTHot, setCTHot] = useState(params.tHot);
  const [cTCold, setCTCold] = useState(Number(results.tColdPredicted.toFixed(1)));
  const [cTWb, setCTWb] = useState(params.tWetBulb);
  const [cTDb, setCTDb] = useState(params.tDryBulb);
  const [cCoc, setCCoc] = useState(params.cyclesOfConc);
  const [cVfd, setCVfd] = useState(params.vfdPercent);
  const [cDist, setCDist] = useState(params.observerDistM);

  const syncFromSim = () => {
    setCFlow(params.waterFlowM3h);
    setCTHot(params.tHot);
    setCTCold(Number(results.tColdPredicted.toFixed(1)));
    setCTWb(params.tWetBulb);
    setCTDb(params.tDryBulb);
    setCCoc(params.cyclesOfConc);
    setCVfd(params.vfdPercent);
    setCDist(params.observerDistM);
  };

  useEffect(() => {
    syncFromSim();
    // Auto-sync manual calculator inputs when switching Series XF catalog model
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.seriesModelId]);

  const applyToSim = () => {
    onApplyParams({
      waterFlowM3h: cFlow,
      tHot: cTHot,
      tColdTarget: cTCold,
      tWetBulb: cTWb,
      tDryBulb: Math.max(cTDb, cTWb + 1),
      cyclesOfConc: cCoc,
      vfdPercent: cVfd,
      observerDistM: cDist,
    });
  };

  // Manual Calculator Live Computation (exact parity with runSimulation water balance)
  const calcPAtm = atmosphericPressureKpa(params.elevationM);
  const calcPsychro = moistAirEnthalpyFromWb(Math.max(cTDb, cTWb + 0.5), cTWb, calcPAtm);
  const calcRange = Math.max(0.4, cTHot - cTCold);
  const calcApproach = Math.max(0.3, cTCold - cTWb);
  const calcWaterDensity = waterDensityKgM3(0.5 * (cTHot + cTCold));
  const calcFillChar = getFillCharacteristics(params.fillType, params.fillHeight);
  const calcDutyKw = (cFlow / 3600) * calcWaterDensity * 4.184 * calcRange;
  const calcMerkel = computeMerkelKaVL(cTCold, cTHot, calcPsychro.h, results.lgRatio, calcPAtm).kaVL;
  const calcEvap = (calcDutyKw * 3600) / (calcWaterDensity * 2410) * 0.86;
  const calcDrift = cFlow * calcFillChar.driftFactor;
  const calcCocEff = Math.max(1.5, cCoc);
  const calcBlowdown = Math.max(0.05, calcEvap / (calcCocEff - 1) - calcDrift);
  const calcMakeup = calcEvap + calcDrift + calcBlowdown;
  const calcVfdPower = results.motorPowerKw * Math.pow(Math.max(0.05, cVfd) / Math.max(5, params.vfdPercent || 100), 3);
  const calcSplDist = results.totalSoundPowerDba - (20 * Math.log10(Math.max(1, cDist)) + 8.0) - cDist * 0.012;

  const filtered = catFilter === 'all' ? ENGINEERING_FORMULAS : ENGINEERING_FORMULAS.filter((f) => f.category === catFilter);

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            {lang === 'id' ? 'Rumus Engineering, Referensi Literatur & Kalkulator Terintegrasi' : 'Engineering Formulas, Literature References & Integrated Calculators'}
          </h2>
          <p className="text-xs text-slate-600">
            {lang === 'id'
              ? 'Notasi matematis LaTeX/MathML offline (KaTeX) lengkap dengan rujukan akademik standar internasional serta kalkulator dua arah.'
              : 'Offline LaTeX/MathML engineering equations (KaTeX) paired with academic/code references and bidirectional simulation calculators.'}
          </p>
        </div>

        {/* Interactive Bidirectional Calculator */}
        <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {lang === 'id' ? 'Kalkulator Teknik Terintegrasi (Manual ↔ Simulasi 3D)' : 'Integrated Engineering Calculator (Manual ↔ 3D Sim)'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {lang === 'id' ? 'Ubah angka untuk menguji cepat, lalu terapkan langsung ke model 3D.' : 'Adjust inputs for rapid sizing, then push directly back into the 3D simulation.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={syncFromSim}
                className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {lang === 'id' ? 'Sync dari Simulasi' : 'Sync from Sim'}
              </button>
              <button
                type="button"
                onClick={applyToSim}
                className="flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                {lang === 'id' ? 'Terapkan ke Simulasi' : 'Apply to Sim'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Water Flow (m³/h)', val: cFlow, set: setCFlow, step: 10 },
              { label: 'T_hot (°C)', val: cTHot, set: setCTHot, step: 0.5 },
              { label: 'T_cold (°C)', val: cTCold, set: setCTCold, step: 0.5 },
              { label: 'T_wb (°C)', val: cTWb, set: setCTWb, step: 0.5 },
              { label: 'T_db (°C)', val: cTDb, set: setCTDb, step: 0.5 },
              { label: 'Cycles (CoC)', val: cCoc, set: setCCoc, step: 0.5 },
              { label: 'VFD Speed (%)', val: cVfd, set: setCVfd, step: 2 },
              { label: 'Observer Dist (m)', val: cDist, set: setCDist, step: 1 },
            ].map((fld) => (
              <label key={fld.label} className="space-y-1 text-xs">
                <span className="text-slate-600">{fld.label}</span>
                <input
                  type="number"
                  step={fld.step}
                  value={fld.val}
                  onChange={(e) => fld.set(parseFloat(e.target.value) || 0)}
                  className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
                />
              </label>
            ))}
          </div>

          {/* Calculated Outputs */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded bg-slate-50 p-2.5">
              <div className="text-[10px] text-slate-500">Heat Duty Q</div>
              <div className="font-mono text-sm font-bold tabular-nums text-slate-900">{(calcDutyKw / 1000).toFixed(2)} MW</div>
            </div>
            <div className="rounded bg-slate-50 p-2.5">
              <div className="text-[10px] text-slate-500">Range / Approach</div>
              <div className="font-mono text-sm font-bold tabular-nums text-slate-900">{calcRange.toFixed(1)} / {calcApproach.toFixed(1)} °C</div>
            </div>
            <div className="rounded bg-slate-50 p-2.5">
              <div className="text-[10px] text-slate-500">Merkel KaV/L</div>
              <div className="font-mono text-sm font-bold tabular-nums text-sky-800">{calcMerkel.toFixed(2)}</div>
            </div>
            <div className="rounded bg-slate-50 p-2.5">
              <div className="text-[10px] text-slate-500">Makeup Water</div>
              <div className="font-mono text-sm font-bold tabular-nums text-slate-900">{calcMakeup.toFixed(1)} m³/h</div>
            </div>
            <div className="rounded bg-slate-50 p-2.5">
              <div className="text-[10px] text-slate-500">VFD Est. Power</div>
              <div className="font-mono text-sm font-bold tabular-nums text-slate-900">{calcVfdPower.toFixed(1)} kW</div>
            </div>
            <div className="rounded bg-slate-50 p-2.5">
              <div className="text-[10px] text-slate-500">SPL @ {cDist}m</div>
              <div className="font-mono text-sm font-bold tabular-nums text-slate-900">{Math.max(20, calcSplDist).toFixed(1)} dBA</div>
            </div>
          </div>
        </section>

        {/* Category filter */}
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['all', lang === 'id' ? 'Semua Rumus' : 'All Formulas'],
            ['thermo', lang === 'id' ? 'Termodinamika' : 'Thermodynamics'],
            ['cfd', 'CFD & Fan'],
            ['fea', 'FEA & Struktur'],
            ['noise', lang === 'id' ? 'Akustik' : 'Acoustics'],
            ['water', lang === 'id' ? 'Kualitas Air & BMP' : 'Water & BMP'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCatFilter(id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                catFilter === id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Formula Cards */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((f) => (
            <article key={f.id} className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {lang === 'id' ? f.titleId : f.titleEn}
                  </h3>
                  <span className="shrink-0 font-mono text-[10px] uppercase text-sky-700">{f.category}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{lang === 'id' ? f.descId : f.descEn}</p>

                <div className="my-3 rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-slate-900">
                  <MathTex tex={f.latex} display />
                </div>

                <div className="space-y-1 text-[11px]">
                  {f.symbols.map((s) => (
                    <div key={s.sym} className="flex items-baseline justify-between gap-2 border-b border-slate-50 pb-0.5">
                      <span className="flex items-baseline gap-2">
                        <MathTex tex={s.sym} className="font-semibold text-slate-800" />
                        <span className="text-slate-600">{lang === 'id' ? s.meaningId : s.meaningEn}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-slate-500">{s.unit}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5">
                {f.liveValueFn && (
                  <div className="font-mono text-[11px] font-semibold tabular-nums text-sky-800">
                    Live: {f.liveValueFn(results, params)}
                  </div>
                )}
                <div className="text-[10.5px] italic text-slate-500">
                  Ref: {f.reference}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
