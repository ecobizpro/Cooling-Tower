import { X } from 'lucide-react';
import type {
  FillType,
  InspectorTab,
  Lang,
  ScenarioId,
  SimParams,
  SimResults,
} from '../types/engineering';
import { I18N } from '../i18n/translations';
import { SERIES_MODELS, getSeriesModelById } from '../data/towerSeriesData';

interface RightInspectorPanelProps {
  lang: Lang;
  tab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  params: SimParams;
  results: SimResults;
  activeScenario: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  onUpdateParam: <K extends keyof SimParams>(key: K, val: SimParams[K]) => void;
  onSelectSeriesModel?: (modelId: string) => void;
  onCloseMobile?: () => void;
}

interface SliderRowProps {
  label: string;
  valueText: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}

function SliderRow({ label, valueText, value, min, max, step, onChange }: SliderRowProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-slate-600">{label}</span>
        <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-900">{valueText}</span>
      </div>
      <input
        type="range"
        className="cad-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
}

export function RightInspectorPanel({
  lang,
  tab,
  onTabChange,
  params,
  results,
  activeScenario,
  onSelectScenario,
  onUpdateParam,
  onSelectSeriesModel,
  onCloseMobile,
}: RightInspectorPanelProps) {
  const dict = I18N[lang];
  const tabs: InspectorTab[] = ['geom', 'thermo', 'fea', 'cfd', 'noise'];
  const activeSeriesModel = getSeriesModelById(params.seriesModelId);

  return (
    <aside className="flex h-full w-full flex-col border-l border-slate-200 bg-white">
      {/* Inspector Tab Strip */}
      <div className="flex items-center justify-between border-b border-slate-200 px-2 py-1.5">
        <div className="flex flex-wrap items-center gap-0.5">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onTabChange(t)}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                tab === t
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {dict.inspectorTabs[t]}
            </button>
          ))}
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close inspector"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="cad-scroll flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
        {/* Scenario Presets (matching screenshot blue/amber pills) */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900">
              {lang === 'id' ? 'Kondisi Operasi & Skenario' : 'Operating Conditions'}
            </span>
            <span className="font-mono text-[10px] tabular-nums text-slate-500">
              ρ {results.airDensity.toFixed(3)} kg/m³
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(['standard', 'peak', 'summer', 'eco', 'fanTrip'] as ScenarioId[]).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => onSelectScenario(sc)}
                className={`truncate rounded-md border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                  activeScenario === sc
                    ? sc === 'summer' || sc === 'peak'
                      ? 'border-amber-400 bg-amber-50 text-amber-900'
                      : sc === 'fanTrip'
                        ? 'border-rose-400 bg-rose-50 text-rose-900'
                        : 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {dict.scenarios[sc]}
              </button>
            ))}
          </div>
        </div>

        <hr className="border-slate-100" />

        {/* Tab Specific Controls */}
        {tab === 'geom' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-slate-700">
                  {lang === 'id' ? 'Model Katalog Seri XF' : 'Series XF Catalog Model'}
                </label>
                <span className="font-mono text-[10.5px] font-semibold text-sky-700">
                  {activeSeriesModel.cells} {lang === 'id' ? 'Sel' : 'Cell'} · {activeSeriesModel.motorHp} HP
                </span>
              </div>
              <select
                value={activeSeriesModel.id}
                onChange={(e) => onSelectSeriesModel?.(e.target.value)}
                className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-sky-500 focus:bg-white focus:outline-none"
              >
                {SERIES_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id} — {m.cells} {lang === 'id' ? 'Sel' : 'Cell'} · {(m.widthMm / 1000).toFixed(1)}×{(m.lengthMm / 1000).toFixed(2)}×{(m.totalHMm / 1000).toFixed(2)} m
                  </option>
                ))}
              </select>
            </div>
            <SliderRow
              label={lang === 'id' ? 'Lebar Menara (W)' : 'Tower Width (W)'}
              valueText={`${params.towerWidth.toFixed(2)} m`}
              value={params.towerWidth}
              min={3.5}
              max={4.2}
              step={0.05}
              onChange={(v) => onUpdateParam('towerWidth', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Tinggi Total (H)' : 'Total Height (H)'}
              valueText={`${params.towerHeight.toFixed(2)} m`}
              value={params.towerHeight}
              min={3.7}
              max={4.26}
              step={0.01}
              onChange={(v) => onUpdateParam('towerHeight', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Tinggi Media Fill' : 'Fill Pack Height'}
              valueText={`${params.fillHeight.toFixed(2)} m`}
              value={params.fillHeight}
              min={1.82}
              max={2.33}
              step={0.01}
              onChange={(v) => onUpdateParam('fillHeight', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Diameter Fan Aksial' : 'Axial Fan Diameter'}
              valueText={`${params.fanDiameter.toFixed(2)} m`}
              value={params.fanDiameter}
              min={1.3}
              max={2.0}
              step={0.05}
              onChange={(v) => onUpdateParam('fanDiameter', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Sudut Pitch Bilah' : 'Blade Pitch Angle'}
              valueText={`${params.bladePitchDeg.toFixed(1)}°`}
              value={params.bladePitchDeg}
              min={8}
              max={22}
              step={0.5}
              onChange={(v) => onUpdateParam('bladePitchDeg', v)}
            />
            <div className="space-y-1.5">
              <label className="block text-xs text-slate-600">
                {lang === 'id' ? 'Tipe Media Fill' : 'Fill Media Type'}
              </label>
              <select
                value={params.fillType}
                onChange={(e) => onUpdateParam('fillType', e.target.value as FillType)}
                className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-sky-500 focus:bg-white focus:outline-none"
              >
                <option value="film_pvc">{lang === 'id' ? 'PVC Film Cross-Flute (150 m²/m³)' : 'PVC Cross-Flute Film (150 m²/m³)'}</option>
                <option value="high_eff">{lang === 'id' ? 'High-Efficiency Micro-Flute (190 m²/m³)' : 'High-Efficiency Micro-Flute (190 m²/m³)'}</option>
                <option value="splash_grid">{lang === 'id' ? 'Splash Grid Anti-Fouling (68 m²/m³)' : 'Anti-Fouling Splash Grid (68 m²/m³)'}</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs text-slate-600">
                {lang === 'id' ? 'Jumlah Bilah Fan' : 'Number of Fan Blades'}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[4, 6, 8].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onUpdateParam('fanBlades', n)}
                    className={`rounded-md border py-1.5 text-xs font-mono font-medium ${
                      params.fanBlades === n
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {n} {lang === 'id' ? 'Bilah' : 'Blades'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'thermo' && (
          <div className="space-y-4">
            <SliderRow
              label={lang === 'id' ? 'Debit Sirkulasi Air' : 'Water Flow Rate'}
              valueText={`${params.waterFlowM3h.toFixed(0)} m³/h`}
              value={params.waterFlowM3h}
              min={78}
              max={1170}
              step={1}
              onChange={(v) => onUpdateParam('waterFlowM3h', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Suhu Air Masuk (T_hot)' : 'Hot Water Inlet (T_hot)'}
              valueText={`${params.tHot.toFixed(1)} °C`}
              value={params.tHot}
              min={30}
              max={52}
              step={0.5}
              onChange={(v) => onUpdateParam('tHot', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Target Air Dingin (T_cold)' : 'Target Cold Water'}
              valueText={`${params.tColdTarget.toFixed(1)} °C`}
              value={params.tColdTarget}
              min={22}
              max={38}
              step={0.5}
              onChange={(v) => onUpdateParam('tColdTarget', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Suhu Bola Kering (T_db)' : 'Ambient Dry-Bulb (T_db)'}
              valueText={`${params.tDryBulb.toFixed(1)} °C`}
              value={params.tDryBulb}
              min={20}
              max={46}
              step={0.5}
              onChange={(v) => onUpdateParam('tDryBulb', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Suhu Bola Basah (T_wb)' : 'Ambient Wet-Bulb (T_wb)'}
              valueText={`${params.tWetBulb.toFixed(1)} °C`}
              value={params.tWetBulb}
              min={15}
              max={33}
              step={0.5}
              onChange={(v) => onUpdateParam('tWetBulb', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Siklus Konsentrasi (CoC)' : 'Cycles of Concentration'}
              valueText={`${params.cyclesOfConc.toFixed(1)}×`}
              value={params.cyclesOfConc}
              min={2}
              max={8}
              step={0.5}
              onChange={(v) => onUpdateParam('cyclesOfConc', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Elevasi Lokasi' : 'Site Elevation'}
              valueText={`${params.elevationM} m`}
              value={params.elevationM}
              min={0}
              max={2000}
              step={50}
              onChange={(v) => onUpdateParam('elevationM', v)}
            />
          </div>
        )}

        {tab === 'cfd' && (
          <div className="space-y-4">
            <SliderRow
              label={lang === 'id' ? 'Kecepatan Fan (VFD)' : 'Fan VFD Speed'}
              valueText={`${params.vfdPercent}% (${results.fanRpm.toFixed(0)} RPM)`}
              value={params.vfdPercent}
              min={0}
              max={110}
              step={2}
              onChange={(v) => onUpdateParam('vfdPercent', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Putaran Rated Fan' : 'Rated Fan RPM'}
              valueText={`${params.fanRatedRpm} RPM`}
              value={params.fanRatedRpm}
              min={320}
              max={520}
              step={5}
              onChange={(v) => onUpdateParam('fanRatedRpm', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Sudut Louver Inlet' : 'Inlet Louver Angle'}
              valueText={`${params.louverAngleDeg}°`}
              value={params.louverAngleDeg}
              min={25}
              max={65}
              step={1}
              onChange={(v) => onUpdateParam('louverAngleDeg', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Kecepatan Angin Silang' : 'Cross-Wind Speed'}
              valueText={`${params.windSpeedMs.toFixed(0)} m/s`}
              value={params.windSpeedMs}
              min={0}
              max={45}
              step={1}
              onChange={(v) => onUpdateParam('windSpeedMs', v)}
            />
          </div>
        )}

        {tab === 'fea' && (
          <div className="space-y-4">
            <SliderRow
              label={lang === 'id' ? 'Kecepatan Angin Desain' : 'Design Wind Speed'}
              valueText={`${params.windSpeedMs.toFixed(0)} m/s`}
              value={params.windSpeedMs}
              min={10}
              max={48}
              step={1}
              onChange={(v) => onUpdateParam('windSpeedMs', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Koefisien Gempa (Ss)' : 'Seismic Factor (Ss)'}
              valueText={`${params.seismicZone.toFixed(2)} g`}
              value={params.seismicZone}
              min={0.1}
              max={1.2}
              step={0.05}
              onChange={(v) => onUpdateParam('seismicZone', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Tebal Casing FRP' : 'FRP Casing Thickness'}
              valueText={`${params.casingThicknessMm} mm`}
              value={params.casingThicknessMm}
              min={6}
              max={16}
              step={1}
              onChange={(v) => onUpdateParam('casingThicknessMm', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Target Safety Factor' : 'Target Safety Factor'}
              valueText={`${params.safetyFactorTarget.toFixed(1)}×`}
              value={params.safetyFactorTarget}
              min={1.5}
              max={3.5}
              step={0.1}
              onChange={(v) => onUpdateParam('safetyFactorTarget', v)}
            />
          </div>
        )}

        {tab === 'noise' && (
          <div className="space-y-4">
            <SliderRow
              label={lang === 'id' ? 'Jarak Pengamat (r)' : 'Observer Distance (r)'}
              valueText={`${params.observerDistM} m`}
              value={params.observerDistM}
              min={1}
              max={200}
              step={1}
              onChange={(v) => onUpdateParam('observerDistM', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Atenuasi Acoustic Louver' : 'Acoustic Barrier Atten.'}
              valueText={`-${params.barrierAttenDb} dB`}
              value={params.barrierAttenDb}
              min={0}
              max={15}
              step={1}
              onChange={(v) => onUpdateParam('barrierAttenDb', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Kecepatan Fan (VFD)' : 'Fan VFD Speed'}
              valueText={`${params.vfdPercent}%`}
              value={params.vfdPercent}
              min={0}
              max={110}
              step={2}
              onChange={(v) => onUpdateParam('vfdPercent', v)}
            />
            <SliderRow
              label={lang === 'id' ? 'Jumlah Bilah Fan' : 'Fan Blades (BPF)'}
              valueText={`${params.fanBlades} (${results.bpfHz.toFixed(1)} Hz)`}
              value={params.fanBlades}
              min={4}
              max={8}
              step={2}
              onChange={(v) => onUpdateParam('fanBlades', v)}
            />
          </div>
        )}

        <hr className="border-slate-100" />

        {/* Live Calculated Delta Summary */}
        <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] tabular-nums">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">T<sub>cold</sub> / Approach:</span>
            <span className="font-mono font-semibold text-sky-800">
              {results.tColdPredicted.toFixed(1)}°C / {results.approachC.toFixed(1)}°C
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">KaV/L avail / req:</span>
            <span className={`font-mono font-semibold ${results.capabilityPct >= 98 ? 'text-emerald-700' : 'text-amber-700'}`}>
              {results.kaVLAvailable.toFixed(2)} / {results.kaVLRequired.toFixed(2)} ({results.capabilityPct.toFixed(0)}%)
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Fan kW / ΔP<sub>stat</sub>:</span>
            <span className="font-mono font-semibold text-slate-900">
              {results.motorPowerKw.toFixed(1)} kW / {results.totalStaticPressurePa.toFixed(0)} Pa
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">FEA σ<sub>max</sub> / SF<sub>min</sub>:</span>
            <span className={`font-mono font-semibold ${results.minFos >= params.safetyFactorTarget ? 'text-emerald-700' : results.minFos >= 1.25 ? 'text-amber-700' : 'text-rose-700'}`}>
              {results.maxVonMisesMpa.toFixed(1)} MPa / {results.minFos.toFixed(2)}×
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">SPL @{params.observerDistM}m:</span>
            <span className={`font-mono font-semibold ${results.noiseStatus === 'compliant' ? 'text-emerald-700' : results.noiseStatus === 'caution' ? 'text-amber-700' : 'text-rose-700'}`}>
              {results.splAtObserverDba.toFixed(1)} dBA
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
