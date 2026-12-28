import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import {
  BookMarked,
  Calculator,
  Gauge,
  RefreshCw,
  Search,
  Wrench,
  CheckCircle2,
  AlertTriangle,
  ArrowRightLeft,
  Layers,
} from 'lucide-react';
import {
  TOWER_TYPES,
  GLOSSARY_TERMS,
  EQUIPMENT_HEAT_LOADS,
  NC_CRITERIA_TABLE,
  TEST_CODE_TOLERANCES,
  UNIT_CONVERSIONS,
  convertUnitValue,
  buildApproachSizeCurve,
  buildRecirculationCurve,
  MOTOR_AND_OM_RULES,
  WATER_MATERIAL_LIMITS,
  FAN_INLET_K_FACTORS,
  TIP_CLEARANCE_TABLE,
  BLADE_LOADING_AND_MIN_TABLE,
} from '../data/fundamentalsData';
import {
  evalBypassMixingFlow,
  evalFreezeHeaterKw,
  evalThermalCapabilityTest,
  evalCtiKavlCapability,
  evalFieldPumpHeadTest,
  evalLineVoltageLoss,
  evalCharSlopeTwoPoints,
  getFillCharacteristics,
} from '../engine/physics';
import type { Lang, SimParams, SimResults } from '../types/engineering';
import { MathTex } from './MathTex';

interface FundamentalsViewProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
}

type SubTab = 'types' | 'testing' | 'design' | 'tables' | 'om';

export function FundamentalsView({ lang, params, results }: FundamentalsViewProps) {
  const isId = lang === 'id';
  const [subTab, setSubTab] = useState<SubTab>('types');

  // Filter / search states
  const [typeFilter, setTypeFilter] = useState<'all' | 'draft' | 'airflow' | 'shape' | 'transfer'>('all');
  const [glossaryQuery, setGlossaryQuery] = useState('');

  const computeDefaults = () => {
    const flowGpm = Math.max(10, Math.round(params.waterFlowM3h * 4.40287));
    const fanHp = Math.max(1, Number((results.motorPowerKw / 0.7457).toFixed(1)));
    const tHotF = Number(((params.tHot * 9) / 5 + 32).toFixed(1));
    const tColdF = Number(((results.tColdPredicted * 9) / 5 + 32).toFixed(1));
    const tWbF = Number(((results.tWetBulbActual * 9) / 5 + 32).toFixed(1));
    const fillChar = getFillCharacteristics(params.fillType, params.fillHeight);
    const cells = Math.max(1, params.seriesCells ?? 1);
    const planAreaM2 = cells * params.towerWidth * (params.towerWidth * 0.618);
    const amps = Math.max(
      2,
      Math.round(
        (results.motorPowerKw * 1000) /
          (Math.sqrt(3) * 460 * 0.87 * Math.max(0.7, results.motorEfficiencyPct / 100)),
      ),
    );
    const rDc =
      amps <= 20 ? 0.641 : amps <= 35 ? 0.407 : amps <= 55 ? 0.253 : amps <= 80 ? 0.162 : amps <= 120 ? 0.102 : 0.064;
    const lg1 = Number(results.lgRatio.toFixed(3));
    const ntu1 = Number(results.kaVLAvailable.toFixed(3));
    const lg2 = Number((results.lgRatio * 1.1).toFixed(3));
    const ntu2 = Number((fillChar.c * Math.pow(results.lgRatio * 1.1, -fillChar.n)).toFixed(3));
    return {
      flowGpm,
      fanHp,
      tHotF,
      tColdF,
      tWbF,
      slopeM: Number(fillChar.n.toFixed(2)),
      freezeLossBtuHr: Math.max(10000, Math.round((planAreaM2 * 1650) / 1000) * 1000),
      staticLiftFt: Number((results.fundamentals.towerPumpHeadM * 3.28084 * 0.55).toFixed(1)),
      gaugePsig: Number((results.fundamentals.towerPumpHeadM * 3.28084 * 0.36).toFixed(1)),
      pipeIdIn: Number(Math.min(18, Math.max(5, Math.sqrt(cells) * 7.98)).toFixed(2)),
      amps,
      rDc,
      effPct: Number(results.motorEfficiencyPct.toFixed(1)),
      lg1,
      ntu1,
      lg2,
      ntu2,
    };
  };

  const initDef = computeDefaults();

  // Thermal Capability Test Calculator (Eqs. 23–25)
  const [testDesignFlow, setTestDesignFlow] = useState(initDef.flowGpm);
  const [testDesignBhp, setTestDesignBhp] = useState(initDef.fanHp);
  const [testDesignRf, setTestDesignRf] = useState(1.0);
  const [testActFlow, setTestActFlow] = useState(Math.round(initDef.flowGpm * 0.98));
  const [testActBhp, setTestActBhp] = useState(Number((initDef.fanHp * 0.96).toFixed(1)));
  const [testActRf, setTestActRf] = useState(1.04);

  // Hot-Water Bypass Flow Calculator (Eq. 17)
  const [bpProcessGpm, setBpProcessGpm] = useState(initDef.flowGpm);
  const [bpHotF, setBpHotF] = useState(initDef.tHotF);
  const [bpAllowF, setBpAllowF] = useState(120);
  const [bpColdF, setBpColdF] = useState(initDef.tColdF);

  // Freeze Protection Electric Immersion Heater (Eq. 20)
  const [freezeLossBtuHr, setFreezeLossBtuHr] = useState(initDef.freezeLossBtuHr);

  // Unit Converter (Table 9)
  const [unitCatId, setUnitCatId] = useState(UNIT_CONVERSIONS[0].id);
  const [unitVal, setUnitVal] = useState(String(initDef.flowGpm));
  const [fromUnit, setFromUnit] = useState(UNIT_CONVERSIONS[0].units[0].id);
  const [toUnit, setToUnit] = useState(UNIT_CONVERSIONS[0].units[1].id);

  // Ch. 21 CTI-KaV/L Capability Calculator (synced to active Series XF unit)
  const [kavlDsnFlow, setKavlDsnFlow] = useState(initDef.flowGpm);
  const [kavlDsnHotF, setKavlDsnHotF] = useState(initDef.tHotF);
  const [kavlDsnColdF, setKavlDsnColdF] = useState(initDef.tColdF);
  const [kavlDsnWbF, setKavlDsnWbF] = useState(initDef.tWbF);
  const [kavlDsnLg, setKavlDsnLg] = useState(Number(results.lgRatio.toFixed(2)));
  const [kavlDsnHp, setKavlDsnHp] = useState(initDef.fanHp);
  const [kavlSlopeM, setKavlSlopeM] = useState(initDef.slopeM);
  const [kavlTstFlow, setKavlTstFlow] = useState(Math.round(initDef.flowGpm * 0.96));
  const [kavlTstHotF, setKavlTstHotF] = useState(Number((initDef.tHotF - 0.5).toFixed(1)));
  const [kavlTstColdF, setKavlTstColdF] = useState(Number((initDef.tColdF - 0.7).toFixed(1)));
  const [kavlTstWbF, setKavlTstWbF] = useState(Number((initDef.tWbF - 0.5).toFixed(1)));
  const [kavlTstHp, setKavlTstHp] = useState(Number((initDef.fanHp * 0.97).toFixed(1)));

  // Ch. 19 Field Pumping Head Test Calculator (synced to active Series XF unit)
  const [phStaticLiftFt, setPhStaticLiftFt] = useState(initDef.staticLiftFt);
  const [phGaugeHtFt, setPhGaugeHtFt] = useState(3);
  const [phGaugePsig, setPhGaugePsig] = useState(initDef.gaugePsig);
  const [phPipeIdIn, setPhPipeIdIn] = useState(initDef.pipeIdIn);
  const [phEqLenFt, setPhEqLenFt] = useState(40);
  const [phFricPer100, setPhFricPer100] = useState(1.4);
  const [phTestGpm, setPhTestGpm] = useState(Math.round(initDef.flowGpm * 1.04));
  const [phDesignGpm, setPhDesignGpm] = useState(initDef.flowGpm);

  // Ch. 20 Motor Feeder Line Loss Calculator (synced to active Series XF unit)
  const [lnLenFt, setLnLenFt] = useState(150);
  const [lnRdc, setLnRdc] = useState(initDef.rDc);
  const [lnAcFactor, setLnAcFactor] = useState(1.04);
  const [lnAmps, setLnAmps] = useState(initDef.amps);
  const [lnVolts, setLnVolts] = useState(460);
  const [lnPf, setLnPf] = useState(0.87);
  const [lnEffPct, setLnEffPct] = useState(initDef.effPct);

  // Ch. 14 Two-Point Characteristic Slope m Calculator (synced to active Series XF fill)
  const [slLg1, setSlLg1] = useState(initDef.lg1);
  const [slNtu1, setSlNtu1] = useState(initDef.ntu1);
  const [slLg2, setSlLg2] = useState(initDef.lg2);
  const [slNtu2, setSlNtu2] = useState(initDef.ntu2);

  const syncAllCalculators = () => {
    const d = computeDefaults();
    setTestDesignFlow(d.flowGpm);
    setTestDesignBhp(d.fanHp);
    setTestDesignRf(1.0);
    setTestActFlow(Math.round(d.flowGpm * 0.98));
    setTestActBhp(Number((d.fanHp * 0.96).toFixed(1)));
    setTestActRf(1.04);
    setBpProcessGpm(d.flowGpm);
    setBpHotF(d.tHotF);
    setBpAllowF(120);
    setBpColdF(d.tColdF);
    setFreezeLossBtuHr(d.freezeLossBtuHr);
    setUnitVal(String(d.flowGpm));
    setKavlDsnFlow(d.flowGpm);
    setKavlDsnHotF(d.tHotF);
    setKavlDsnColdF(d.tColdF);
    setKavlDsnWbF(d.tWbF);
    setKavlDsnLg(Number(results.lgRatio.toFixed(2)));
    setKavlDsnHp(d.fanHp);
    setKavlSlopeM(d.slopeM);
    setKavlTstFlow(Math.round(d.flowGpm * 0.96));
    setKavlTstHotF(Number((d.tHotF - 0.5).toFixed(1)));
    setKavlTstColdF(Number((d.tColdF - 0.7).toFixed(1)));
    setKavlTstWbF(Number((d.tWbF - 0.5).toFixed(1)));
    setKavlTstHp(Number((d.fanHp * 0.97).toFixed(1)));
    setPhStaticLiftFt(d.staticLiftFt);
    setPhGaugeHtFt(3);
    setPhGaugePsig(d.gaugePsig);
    setPhPipeIdIn(d.pipeIdIn);
    setPhEqLenFt(40);
    setPhFricPer100(1.4);
    setPhTestGpm(Math.round(d.flowGpm * 1.04));
    setPhDesignGpm(d.flowGpm);
    setLnLenFt(150);
    setLnRdc(d.rDc);
    setLnAcFactor(1.04);
    setLnAmps(d.amps);
    setLnVolts(460);
    setLnPf(0.87);
    setLnEffPct(d.effPct);
    setSlLg1(d.lg1);
    setSlNtu1(d.ntu1);
    setSlLg2(d.lg2);
    setSlNtu2(d.ntu2);
  };

  useEffect(() => {
    syncAllCalculators();
    // Auto-sync calculator presets whenever active Series XF catalog model changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.seriesModelId]);

  const f = results.fundamentals;
  const wq = results.waterQuality;

  const approachSizeData = useMemo(() => buildApproachSizeCurve(), []);
  const recircData = useMemo(() => buildRecirculationCurve(), []);

  const filteredTypes = useMemo(
    () => (typeFilter === 'all' ? TOWER_TYPES : TOWER_TYPES.filter((t) => t.category === typeFilter)),
    [typeFilter],
  );

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return GLOSSARY_TERMS;
    return GLOSSARY_TERMS.filter(
      (g) =>
        g.term.toLowerCase().includes(q) ||
        g.defId.toLowerCase().includes(q) ||
        g.defEn.toLowerCase().includes(q) ||
        g.catId.toLowerCase().includes(q) ||
        g.catEn.toLowerCase().includes(q),
    );
  }, [glossaryQuery]);

  const capResult = useMemo(
    () =>
      evalThermalCapabilityTest({
        designFlow: testDesignFlow,
        designFanPower: testDesignBhp,
        designRatingFactor: testDesignRf,
        testFlow: testActFlow,
        testFanPower: testActBhp,
        testRatingFactor: testActRf,
      }),
    [testDesignFlow, testDesignBhp, testDesignRf, testActFlow, testActBhp, testActRf],
  );

  const bpResult = useMemo(
    () => evalBypassMixingFlow(bpProcessGpm, bpHotF, bpAllowF, bpColdF),
    [bpProcessGpm, bpHotF, bpAllowF, bpColdF],
  );

  const freezeKw = useMemo(() => evalFreezeHeaterKw(freezeLossBtuHr), [freezeLossBtuHr]);

  const kavlResult = useMemo(
    () =>
      evalCtiKavlCapability({
        designFlowGpm: kavlDsnFlow,
        designHotF: kavlDsnHotF,
        designColdF: kavlDsnColdF,
        designWbF: kavlDsnWbF,
        designLg: kavlDsnLg,
        designFanHp: kavlDsnHp,
        slopeM: kavlSlopeM,
        testFlowGpm: kavlTstFlow,
        testHotF: kavlTstHotF,
        testColdF: kavlTstColdF,
        testWbF: kavlTstWbF,
        testFanHp: kavlTstHp,
      }),
    [kavlDsnFlow, kavlDsnHotF, kavlDsnColdF, kavlDsnWbF, kavlDsnLg, kavlDsnHp, kavlSlopeM, kavlTstFlow, kavlTstHotF, kavlTstColdF, kavlTstWbF, kavlTstHp],
  );

  const pumpHeadResult = useMemo(
    () =>
      evalFieldPumpHeadTest({
        staticLiftFt: phStaticLiftFt,
        gaugeHeightFt: phGaugeHtFt,
        gaugePsig: phGaugePsig,
        pipeIdIn: phPipeIdIn,
        eqLengthFt: phEqLenFt,
        frictionPer100Ft: phFricPer100,
        testGpm: phTestGpm,
        designGpm: phDesignGpm,
      }),
    [phStaticLiftFt, phGaugeHtFt, phGaugePsig, phPipeIdIn, phEqLenFt, phFricPer100, phTestGpm, phDesignGpm],
  );

  const lineLossResult = useMemo(
    () =>
      evalLineVoltageLoss({
        cableLengthFt: lnLenFt,
        rDcPer1000Ft: lnRdc,
        acFactor: lnAcFactor,
        currentAmps: lnAmps,
        voltageV: lnVolts,
        powerFactor: lnPf,
        motorEffPct: lnEffPct,
      }),
    [lnLenFt, lnRdc, lnAcFactor, lnAmps, lnVolts, lnPf, lnEffPct],
  );

  const charSlopeM = useMemo(
    () => evalCharSlopeTwoPoints(slLg1, slNtu1, slLg2, slNtu2),
    [slLg1, slNtu1, slLg2, slNtu2],
  );

  const activeUnitCat = useMemo(
    () => UNIT_CONVERSIONS.find((c) => c.id === unitCatId) ?? UNIT_CONVERSIONS[0],
    [unitCatId],
  );

  const handleUnitCatChange = (newCatId: string) => {
    const cat = UNIT_CONVERSIONS.find((c) => c.id === newCatId) ?? UNIT_CONVERSIONS[0];
    setUnitCatId(cat.id);
    setFromUnit(cat.units[0].id);
    setToUnit(cat.units[1]?.id ?? cat.units[0].id);
  };

  const convertedOutput = useMemo(() => {
    const parsed = parseFloat(unitVal);
    if (Number.isNaN(parsed)) return '—';
    const out = convertUnitValue(activeUnitCat, parsed, fromUnit, toUnit);
    if (Math.abs(out) >= 10000 || (Math.abs(out) > 0 && Math.abs(out) < 0.001)) {
      return out.toExponential(4);
    }
    return out.toFixed(4).replace(/\.?0+$/, '');
  }, [activeUnitCat, unitVal, fromUnit, toUnit]);

  const rsiBadgeCls =
    wq.rsiStatus === 'balanced'
      ? 'text-emerald-700'
      : wq.rsiStatus === 'scaling'
        ? 'text-amber-700'
        : 'text-sky-700';

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header */}
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              {isId
                ? 'Fundamental Cooling Tower (Referensi Rekayasa)'
                : 'Cooling Tower Fundamentals (Engineering Reference)'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {isId
                ? 'Adaptasi prinsip inti dari Cooling Tower Fundamentals (2nd Ed., Hensley, 2009): klasifikasi, glosarium, uji kapabilitas CTI/ASME, bypass, konversi satuan & O&M.'
                : 'Core engineering adaptation from Cooling Tower Fundamentals (2nd Ed., Hensley, 2009): types, nomenclature, CTI/ASME capability testing, bypass, conversions & O&M.'}
            </p>
          </div>
          <span className="font-mono text-[11px] font-medium text-slate-500">
            Eqs. 1–25 · Tables 1–9
          </span>
        </div>

        {/* Live Fundamental Metrics Strip linked to active Series XF simulation */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">{isId ? 'Rasio Vj / Va' : 'Velocity Ratio Vj/Va'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
              {f.velocityRatioVjVa.toFixed(2)}
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-slate-500">
              {isId ? `Resirk. ~${f.recirculationRectPct.toFixed(1)}%` : `Recirc ~${f.recirculationRectPct.toFixed(1)}%`}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">{isId ? 'Indeks Ryznar (RSI)' : 'Ryznar Index (RSI)'}</div>
            <div className={`mt-1 font-mono text-base font-bold tabular-nums ${rsiBadgeCls}`}>
              {wq.rsi.toFixed(2)}
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-slate-500">
              {isId ? '6–7 seimbang' : '6–7 balanced'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">{isId ? 'Head / Daya Pompa' : 'Pump Head / Power'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
              {f.pumpPowerKw.toFixed(1)} kW
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-slate-500">
              H_t {f.towerPumpHeadM.toFixed(1)} m (E_p 78%)
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">{isId ? 'Getaran Izin (A_d)' : 'Allow. Vibration A_d'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
              {f.allowableVibDoubleAmpMils.toFixed(1)} mil
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-slate-500">
              @ BPF {results.bpfHz.toFixed(1)} Hz
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">{isId ? 'Evaporasi (Eq. 3)' : 'Evap Rule (Eq. 3)'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
              {f.evapRuleM3h.toFixed(1)} m³/h
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-slate-500">
              {isId ? `Merkel: ${results.evaporationM3h.toFixed(1)}` : `Merkel: ${results.evaporationM3h.toFixed(1)}`}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">{isId ? 'Faktor Ukuran Approach' : 'Approach Size Factor'}</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
              {f.sizeFactorVs10F.toFixed(2)}×
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-slate-500">
              {isId ? 'Relatif vs 10°F' : 'Rel. to 10°F app.'}
            </div>
          </div>
        </div>

        {/* Sub-Navigation */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto rounded-lg border border-slate-200 bg-white p-1">
          {[
            { id: 'types' as SubTab, icon: BookMarked, labelId: 'Klasifikasi & Glosarium', labelEn: 'Types & Glossary' },
            { id: 'testing' as SubTab, icon: Gauge, labelId: 'Uji Performa & Bypass', labelEn: 'Testing & Bypass' },
            { id: 'design' as SubTab, icon: Layers, labelId: 'Desain Termal (Ch. 1–22)', labelEn: 'Thermal Design (Ch. 1–22)' },
            { id: 'tables' as SubTab, icon: Calculator, labelId: 'Beban Panas & Konversi', labelEn: 'Heat Loads & Units' },
            { id: 'om' as SubTab, icon: Wrench, labelId: 'Akustik NC, Motor & O&M', labelEn: 'NC Noise, Motors & O&M' },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {isId ? tab.labelId : tab.labelEn}
              </button>
            );
          })}
        </div>

        {/* SUB-TAB 1: TOWER TYPES & GLOSSARY */}
        {subTab === 'types' && (
          <div className="space-y-5">
            <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  {isId ? 'Klasifikasi Tipe Cooling Tower (Bab I)' : 'Cooling Tower Classification (Ch. I)'}
                </h3>
                <div className="flex flex-wrap gap-1 text-[11px]">
                  {(
                    [
                      ['all', isId ? 'Semua' : 'All'],
                      ['draft', isId ? 'Draft / Fan' : 'Draft / Fan'],
                      ['airflow', isId ? 'Arah Aliran' : 'Airflow'],
                      ['shape', isId ? 'Geometri' : 'Shape'],
                      ['transfer', isId ? 'Mode Panas' : 'Heat Transfer'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setTypeFilter(val)}
                      className={`rounded-md border px-2 py-0.5 font-medium ${
                        typeFilter === val
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {filteredTypes.map((t) => (
                  <div key={t.id} className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5 text-xs">
                    <div className="font-bold text-slate-900">{isId ? t.nameId : t.nameEn}</div>
                    <p className="text-slate-700 leading-relaxed">{isId ? t.summaryId : t.summaryEn}</p>
                    <div className="pt-1 space-y-1 text-[11px]">
                      <div>
                        <span className="font-semibold text-emerald-700">{isId ? 'Kelebihan: ' : 'Pros: '}</span>
                        <span className="text-slate-600">{isId ? t.prosId : t.prosEn}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-amber-700">{isId ? 'Keterbatasan: ' : 'Limits: '}</span>
                        <span className="text-slate-600">{isId ? t.consId : t.consEn}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-sky-700">{isId ? 'Aplikasi: ' : 'Use: '}</span>
                        <span className="text-slate-600">{isId ? t.typicalUseId : t.typicalUseEn}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Searchable Nomenclature / Glossary */}
            <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <h3 className="text-sm font-bold text-slate-900">
                  {isId ? 'Glosarium & Nomenklatur Kunci' : 'Core Nomenclature & Glossary'}
                </h3>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={glossaryQuery}
                    onChange={(e) => setGlossaryQuery(e.target.value)}
                    placeholder={isId ? 'Cari istilah...' : 'Search terms...'}
                    className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-sky-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredGlossary.map((g) => (
                  <div key={g.term} className="rounded-md border border-slate-200 bg-white p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-slate-900">{g.term}</span>
                      <span className="shrink-0 font-mono text-[10px] text-slate-400">
                        {isId ? g.catId : g.catEn}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                      {isId ? g.defId : g.defEn}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* SUB-TAB 2: PERFORMANCE TESTING, BYPASS & SENSITIVITY CURVES */}
        {subTab === 'testing' && (
          <div className="space-y-5">
            {/* Thermal Capability Test Calculator (Eqs. 23–25) */}
            <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {isId ? 'Kalkulator Uji Kapabilitas Termal (CTI ATC-105 / ASME PTC-23)' : 'Thermal Capability Test Calculator (CTI ATC-105 / ASME PTC-23)'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isId ? 'Persamaan (23–25), hal. 99–102: mengoreksi debit air uji berdasarkan daya fan aktual.' : 'Eqs. (23–25), pp. 99–102: adjusts test flow for measured fan power variance.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <MathTex tex="Q_{adj} = Q_{test}\left(\frac{\mathrm{bhp}_{d}}{\mathrm{bhp}_{t}}\right)^{1/3}" className="text-xs text-slate-700" />
                  <button
                    type="button"
                    onClick={syncAllCalculators}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3 w-3" />
                    {isId ? `Sync ${params.seriesModelId ?? 'XF-250'}` : `Sync ${params.seriesModelId ?? 'XF-250'}`}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
                <label className="space-y-1">
                  <span className="text-slate-500">Design Flow (gpm)</span>
                  <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={testDesignFlow} onChange={(e) => setTestDesignFlow(Number(e.target.value) || 0)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Design Fan (bhp)</span>
                  <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={testDesignBhp} onChange={(e) => setTestDesignBhp(Number(e.target.value) || 1)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Design Rating F.</span>
                  <input type="number" step="0.01" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={testDesignRf} onChange={(e) => setTestDesignRf(Number(e.target.value) || 0.1)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Test Flow (gpm)</span>
                  <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={testActFlow} onChange={(e) => setTestActFlow(Number(e.target.value) || 0)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Test Fan (bhp)</span>
                  <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={testActBhp} onChange={(e) => setTestActBhp(Number(e.target.value) || 1)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Test Rating F.</span>
                  <input type="number" step="0.01" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={testActRf} onChange={(e) => setTestActRf(Number(e.target.value) || 0.1)} />
                </label>
              </div>

              <div className={`flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-xs ${
                capResult.passes ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}>
                <div className="flex items-center gap-2 font-bold">
                  {capResult.passes ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <AlertTriangle className="h-4 w-4 text-rose-600" />}
                  {isId ? `Kapabilitas Menara: ${capResult.capabilityPct.toFixed(1)}%` : `Tower Capability: ${capResult.capabilityPct.toFixed(1)}%`}
                  <span className="font-normal">
                    ({capResult.passes ? (isId ? 'MEMENUHI GARANSI' : 'MEETS GUARANTEE') : (isId ? 'DI BAWAH GARANSI' : 'BELOW GUARANTEE')})
                  </span>
                </div>
                <div className="font-mono tabular-nums text-[11px]">
                  Q_adj = {capResult.adjustedTestFlow.toFixed(0)} gpm · CU_avail = {capResult.cuAvailable.toFixed(0)} / CU_req = {capResult.cuRequired.toFixed(0)}
                </div>
              </div>
            </section>

            {/* Bypass Mixing & Freeze Protection Row */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {isId ? 'Kalkulator Bypass Air Panas (Eq. 17)' : 'Hot-Water Bypass Flow (Eq. 17)'}
                  </h3>
                  <MathTex tex="B=\frac{P(H-C)}{A-C}-P" className="text-xs text-slate-700" />
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-500">Process Flow P (gpm)</span>
                    <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={bpProcessGpm} onChange={(e) => setBpProcessGpm(Number(e.target.value) || 0)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Hot Temp H (°F)</span>
                    <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={bpHotF} onChange={(e) => setBpHotF(Number(e.target.value) || 0)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Max Allowable A (°F)</span>
                    <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={bpAllowF} onChange={(e) => setBpAllowF(Number(e.target.value) || 0)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Cold Basin C (°F)</span>
                    <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={bpColdF} onChange={(e) => setBpColdF(Number(e.target.value) || 0)} />
                  </label>
                </div>
                <div className="rounded-md bg-slate-50 p-3 font-mono text-xs text-slate-800">
                  {bpResult.needed ? (
                    <>
                      <div>Bypass B = <strong>{bpResult.bypassFlow.toFixed(1)} gpm</strong> ({(bpResult.bypassFlow * 0.2271).toFixed(1)} m³/h)</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Total Tower Flow = {bpResult.totalTowerFlow.toFixed(1)} gpm
                      </div>
                    </>
                  ) : (
                    <span className="text-emerald-700 font-sans font-medium">
                      {isId ? 'Tidak perlu bypass — suhu masuk masih dalam batas aman fill.' : 'No bypass required — inlet temperature is within allowable limit.'}
                    </span>
                  )}
                </div>
              </section>

              <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {isId ? 'Pemanas Anti-Beku Basin (Eq. 20)' : 'Basin Freeze Protection Heater (Eq. 20)'}
                  </h3>
                  <MathTex tex="\mathrm{kW}=\frac{\dot{Q}_{loss}}{3412}" className="text-xs text-slate-700" />
                </div>
                <label className="block space-y-1 text-xs">
                  <span className="text-slate-500">
                    {isId ? 'Estimasi Kehilangan Panas Basin (Btu/hr)' : 'Estimated Basin Heat Loss (Btu/hr)'}
                  </span>
                  <input
                    type="number"
                    step={5000}
                    className="w-full rounded border border-slate-300 px-2 py-1.5 font-mono"
                    value={freezeLossBtuHr}
                    onChange={(e) => setFreezeLossBtuHr(Number(e.target.value) || 0)}
                  />
                </label>
                <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-800 space-y-1">
                  <div className="font-mono">
                    {isId ? 'Daya Heater Elektrik: ' : 'Electric Immersion Heater: '}
                    <strong className="text-base text-slate-900">{freezeKw.toFixed(1)} kW</strong>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    {isId
                      ? 'Target suhu air basin minimum ≥ 40°F (4.4°C) saat unit standby di iklim beku (hal. 89–92).'
                      : 'Target minimum idle cold-water basin temperature ≥ 40°F (4.4°C) in freezing climates (pp. 89–92).'}
                  </p>
                </div>
              </section>
            </div>

            {/* Curves Row: Fig 27 Approach vs Tower Size & Fig 35 Recirculation vs Vj/Va */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  {isId ? 'Sensitivitas Ukuran Menara vs Approach (Fig. 27)' : 'Relative Tower Size vs Approach (Fig. 27)'}
                </h3>
                <p className="mb-3 text-[11px] text-slate-500">
                  {isId ? 'Memperkecil approach setengahnya (±15°F→7°F) kira-kira menggandakan ukuran menara.' : 'Halving approach (~15°F→7°F) roughly doubles required tower size.'}
                </p>
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={approachSizeData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="appC" tick={{ fontSize: 11 }} unit="°C" />
                      <YAxis tick={{ fontSize: 11 }} unit="×" />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                      <ReferenceLine y={1} stroke="#94a3b8" strokeDasharray="4 4" />
                      <Line type="monotone" dataKey="sizeFactor" name={isId ? 'Faktor Ukuran' : 'Size Factor'} stroke="#0f172a" strokeWidth={2.4} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  {isId ? 'Resirkulasi Udara vs Rasio Kecepatan Vj/Va (Fig. 35)' : 'Plume Recirculation vs Velocity Ratio Vj/Va (Fig. 35)'}
                </h3>
                <p className="mb-3 text-[11px] text-slate-500">
                  {isId ? `Posisi aktif Series XF: Vj/Va = ${f.velocityRatioVjVa.toFixed(2)} (Induced draft unggul jauh atas forced draft).` : `Active Series XF: Vj/Va = ${f.velocityRatioVjVa.toFixed(2)} (induced draft sharply outperforms forced draft).`}
                </p>
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={recircData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="ratio" tick={{ fontSize: 11 }} label={{ value: 'Vj / Va', position: 'insideBottom', offset: -2, fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} unit="%" />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="rectilinear" name={isId ? 'Persegi (Rectilinear)' : 'Rectilinear'} stroke="#dc2626" strokeWidth={2.2} dot={{ r: 2.5 }} />
                      <Line type="monotone" dataKey="round" name={isId ? 'Bundar (RMD)' : 'Round (RMD)'} stroke="#0284c7" strokeWidth={2.2} dot={{ r: 2.5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Test Code Tolerances Table */}
            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="mb-2.5 text-sm font-bold text-slate-900">
                {isId ? 'Batas Toleransi Uji Performa Lapangan (hal. 99)' : 'Thermal Test Code Operating Limits (p. 99)'}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">{isId ? 'Parameter Uji' : 'Test Parameter'}</th>
                      <th className="py-2 pr-3 font-medium">CTI ATC-105</th>
                      <th className="py-2 font-medium">ASME PTC-23</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {TEST_CODE_TOLERANCES.map((r) => (
                      <tr key={r.paramEn}>
                        <td className="py-1.5 pr-3 font-medium text-slate-800">{isId ? r.paramId : r.paramEn}</td>
                        <td className="py-1.5 pr-3 font-mono text-slate-700">{r.ctiLimit}</td>
                        <td className="py-1.5 font-mono text-slate-700">{r.asmeLimit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* SUB-TAB 3: THERMAL DESIGN MANUAL (CH. 1–22) */}
        {subTab === 'design' && (
          <div className="space-y-5">
            {/* Ch. 21: CTI-KaV/L Capability Intersection Calculator */}
            <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {isId ? 'Kalkulator Kapabilitas CTI-KaV/L (Ch. 21)' : 'CTI-KaV/L Tower Capability Calculator (Ch. 21)'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isId
                      ? `Perpotongan kurva karakteristik uji terhadap kurva kebutuhan desain (tersinkron ke ${params.seriesModelId ?? 'XF-250'}).`
                      : `Intersection of test characteristic curve with design demand curve (synced to ${params.seriesModelId ?? 'XF-250'}).`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <MathTex tex="\mathrm{Cap}=\frac{(L/G)_{\mathrm{int}}}{(L/G)_{\mathrm{dsn}}}\times 100\%" className="text-xs text-slate-700" />
                  <button
                    type="button"
                    onClick={syncAllCalculators}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3 w-3" />
                    {isId ? `Sync ${params.seriesModelId ?? 'XF-250'}` : `Sync ${params.seriesModelId ?? 'XF-250'}`}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 text-xs">
                <label className="space-y-1">
                  <span className="text-slate-500">Dsn Flow (gpm)</span>
                  <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={kavlDsnFlow} onChange={(e) => setKavlDsnFlow(Number(e.target.value) || 1)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Dsn Hot (°F)</span>
                  <input type="number" step="0.1" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={kavlDsnHotF} onChange={(e) => setKavlDsnHotF(Number(e.target.value) || 0)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Dsn Cold (°F)</span>
                  <input type="number" step="0.1" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={kavlDsnColdF} onChange={(e) => setKavlDsnColdF(Number(e.target.value) || 0)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Dsn WB (°F)</span>
                  <input type="number" step="0.1" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={kavlDsnWbF} onChange={(e) => setKavlDsnWbF(Number(e.target.value) || 0)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Dsn L/G</span>
                  <input type="number" step="0.01" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={kavlDsnLg} onChange={(e) => setKavlDsnLg(Number(e.target.value) || 0.1)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Dsn Fan (hp)</span>
                  <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={kavlDsnHp} onChange={(e) => setKavlDsnHp(Number(e.target.value) || 1)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Test Flow (gpm)</span>
                  <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={kavlTstFlow} onChange={(e) => setKavlTstFlow(Number(e.target.value) || 1)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Test Hot (°F)</span>
                  <input type="number" step="0.1" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={kavlTstHotF} onChange={(e) => setKavlTstHotF(Number(e.target.value) || 0)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Test Cold (°F)</span>
                  <input type="number" step="0.1" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={kavlTstColdF} onChange={(e) => setKavlTstColdF(Number(e.target.value) || 0)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Test WB (°F)</span>
                  <input type="number" step="0.1" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={kavlTstWbF} onChange={(e) => setKavlTstWbF(Number(e.target.value) || 0)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Slope m</span>
                  <input type="number" step="0.05" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={kavlSlopeM} onChange={(e) => setKavlSlopeM(Number(e.target.value) || 0.2)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Test Fan (hp)</span>
                  <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={kavlTstHp} onChange={(e) => setKavlTstHp(Number(e.target.value) || 1)} />
                </label>
              </div>

              <div className={`flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-xs ${
                kavlResult.passes ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-950'
              }`}>
                <div className="flex items-center gap-2 font-bold">
                  {kavlResult.passes ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <AlertTriangle className="h-4 w-4 text-amber-600" />}
                  {isId ? `Kapabilitas KaV/L: ${kavlResult.capabilityPct.toFixed(2)}%` : `KaV/L Capability: ${kavlResult.capabilityPct.toFixed(2)}%`}
                  <span className="font-normal">
                    ({kavlResult.passes ? (isId ? 'LULUS' : 'PASS') : (isId ? 'DI BAWAH 100%' : 'BELOW 100%')})
                  </span>
                </div>
                <div className="font-mono text-[11px] tabular-nums">
                  L/G_test={kavlResult.lgTest.toFixed(4)} · NTU_t={kavlResult.ntuTest.toFixed(3)} · C_t={kavlResult.cTest.toFixed(3)} · L/G_int={kavlResult.lgIntersection.toFixed(4)}
                </div>
              </div>
            </section>

            {/* Ch. 19 Pump Head & Ch. 20 Line Loss Row */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {isId ? 'Koreksi Head Pompa Lapangan (Ch. 19)' : 'Field Pumping Head Correction (Ch. 19)'}
                  </h3>
                  <MathTex tex="H_d = D + (H_t - D)(Q_d/Q_t)^2" className="text-[11px] text-slate-700" />
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-500">Static Lift (ft)</span>
                    <input type="number" step="0.5" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={phStaticLiftFt} onChange={(e) => setPhStaticLiftFt(Number(e.target.value) || 0)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Gauge h (ft)</span>
                    <input type="number" step="0.5" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={phGaugeHtFt} onChange={(e) => setPhGaugeHtFt(Number(e.target.value) || 0)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Gauge (psig)</span>
                    <input type="number" step="0.5" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={phGaugePsig} onChange={(e) => setPhGaugePsig(Number(e.target.value) || 0)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Pipe ID (in)</span>
                    <input type="number" step="0.1" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={phPipeIdIn} onChange={(e) => setPhPipeIdIn(Number(e.target.value) || 1)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Eq. Len (ft)</span>
                    <input type="number" step="0.5" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={phEqLenFt} onChange={(e) => setPhEqLenFt(Number(e.target.value) || 0)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">f / 100 ft</span>
                    <input type="number" step="0.05" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={phFricPer100} onChange={(e) => setPhFricPer100(Number(e.target.value) || 0)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Test gpm</span>
                    <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={phTestGpm} onChange={(e) => setPhTestGpm(Number(e.target.value) || 1)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Design gpm</span>
                    <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={phDesignGpm} onChange={(e) => setPhDesignGpm(Number(e.target.value) || 0)} />
                  </label>
                </div>
                <div className="rounded-md bg-slate-50 p-3 font-mono text-xs text-slate-800 space-y-1">
                  <div className="flex justify-between">
                    <span>H_design (Corrected):</span>
                    <strong className="text-sky-900">{pumpHeadResult.correctedDesignHeadFt.toFixed(2)} ft ({(pumpHeadResult.correctedDesignHeadFt * 0.3048).toFixed(2)} m)</strong>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    H_test={pumpHeadResult.testPumpHeadFt.toFixed(2)} ft · SP_t={pumpHeadResult.staticPressAtInletFt.toFixed(2)} ft · V={pumpHeadResult.velocityFtS.toFixed(2)} ft/s · h_v={pumpHeadResult.velocityHeadFt.toFixed(2)} ft · h_f={pumpHeadResult.frictionLossFt.toFixed(2)} ft
                  </div>
                </div>
              </section>

              <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {isId ? 'Rugi Daya Kabel Motor MCC (Ch. 20)' : 'Motor Feeder Line Loss (Ch. 20)'}
                  </h3>
                  <MathTex tex="P_{loss}=\frac{3I^2 R_{AC}}{1000}" className="text-[11px] text-slate-700" />
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-500">Length (ft)</span>
                    <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={lnLenFt} onChange={(e) => setLnLenFt(Number(e.target.value) || 0)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">R_DC Ω/kft</span>
                    <input type="number" step="0.001" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={lnRdc} onChange={(e) => setLnRdc(Number(e.target.value) || 0)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">AC Factor</span>
                    <input type="number" step="0.01" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={lnAcFactor} onChange={(e) => setLnAcFactor(Number(e.target.value) || 1)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Current (A)</span>
                    <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={lnAmps} onChange={(e) => setLnAmps(Number(e.target.value) || 0)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Voltage (V)</span>
                    <input type="number" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={lnVolts} onChange={(e) => setLnVolts(Number(e.target.value) || 0)} />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Power Factor</span>
                    <input type="number" step="0.01" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={lnPf} onChange={(e) => setLnPf(Number(e.target.value) || 0)} />
                  </label>
                  <label className="space-y-1 col-span-2">
                    <span className="text-slate-500">Motor Eff. (%)</span>
                    <input type="number" step="0.1" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={lnEffPct} onChange={(e) => setLnEffPct(Number(e.target.value) || 0)} />
                  </label>
                </div>
                <div className="rounded-md bg-slate-50 p-3 font-mono text-xs text-slate-800 space-y-1">
                  <div className="flex justify-between">
                    <span>Net Motor Input / Shaft:</span>
                    <strong className="text-sky-900">{lineLossResult.netMotorKwInput.toFixed(2)} kW · {lineLossResult.motorShaftBhp.toFixed(2)} HP</strong>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    R_AC={lineLossResult.acResistanceOhm.toFixed(5)} Ω · Loss={lineLossResult.kwLineLoss.toFixed(2)} kW · MCC={lineLossResult.measuredKwMcc.toFixed(2)} kW
                  </div>
                </div>
              </section>
            </div>

            {/* Ch. 14 Two-Point Slope Calculator */}
            <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {isId ? 'Penentuan Kemiringan Karakteristik Fill (m) dari 2 Titik Uji (Ch. 14)' : 'Two-Point Characteristic Slope (m) Calculator (Ch. 14)'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isId ? 'Umumnya bernilai 0.48–0.85 untuk kurva KaV/L = C · (L/G)⁻ᵐ.' : 'Typically 0.48–0.85 for the KaV/L = C · (L/G)⁻ᵐ fill characteristic.'}
                  </p>
                </div>
                <MathTex tex="m=\frac{\log(\mathrm{NTU}_1/\mathrm{NTU}_2)}{\log((L/G)_2/(L/G)_1)}" className="text-xs text-slate-700" />
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 items-end text-xs">
                <label className="space-y-1">
                  <span className="text-slate-500">L/G₁ (100% flow)</span>
                  <input type="number" step="0.001" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={slLg1} onChange={(e) => setSlLg1(Number(e.target.value) || 0.1)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">NTU₁ (100% flow)</span>
                  <input type="number" step="0.001" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={slNtu1} onChange={(e) => setSlNtu1(Number(e.target.value) || 0.1)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">L/G₂ (110% flow)</span>
                  <input type="number" step="0.001" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={slLg2} onChange={(e) => setSlLg2(Number(e.target.value) || 0.1)} />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">NTU₂ (110% flow)</span>
                  <input type="number" step="0.001" className="w-full rounded border border-slate-300 px-2 py-1 font-mono" value={slNtu2} onChange={(e) => setSlNtu2(Number(e.target.value) || 0.1)} />
                </label>
                <div className="rounded-md border border-sky-200 bg-sky-50 px-3 py-1.5">
                  <div className="text-[10px] font-medium text-sky-700">{isId ? 'Slope m (Negatif: −m)' : 'Slope m (−m)'}</div>
                  <div className="font-mono text-sm font-bold tabular-nums text-sky-950">
                    {charSlopeM.toFixed(4)}
                  </div>
                </div>
              </div>
            </section>

            {/* 3 Reference Tables: Ch. 6 Inlet K, Ch. 7–8 Tip Clearance, Ch. 9 Blade Loading */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <section className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="mb-2 text-xs font-bold text-slate-900">
                  {isId ? 'Faktor K Inlet Fan Stack (Ch. 6, hal. 39)' : 'Fan Inlet K-Factors (Ch. 6, p. 39)'}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[260px] text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-1.5 pr-2 font-medium">{isId ? 'Profil Inlet' : 'Inlet Shape'}</th>
                        <th className="py-1.5 pr-2 font-medium">K</th>
                        <th className="py-1.5 pr-2 font-medium">Extra</th>
                        <th className="py-1.5 font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {FAN_INLET_K_FACTORS.map((r) => (
                        <tr key={r.shapeEn}>
                          <td className="py-1.5 pr-2 text-slate-800">{isId ? r.shapeId : r.shapeEn}</td>
                          <td className="py-1.5 pr-2 font-mono text-slate-600">{r.kBase}</td>
                          <td className="py-1.5 pr-2 font-mono text-slate-600">{r.kExtra}</td>
                          <td className="py-1.5 font-mono font-bold text-slate-900">{r.kTotal}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="mb-2 text-xs font-bold text-slate-900">
                  {isId ? 'Celah Ujung Bilah & Faktor Daya (Ch. 7–8)' : 'Tip Clearance & Power Factor (Ch. 7–8)'}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[260px] text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-1.5 pr-2 font-medium">Dia.</th>
                        <th className="py-1.5 pr-2 font-medium">Min / Max</th>
                        <th className="py-1.5 font-medium">{isId ? 'Koreksi Daya' : 'Mult. Factor'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {TIP_CLEARANCE_TABLE.map((r) => (
                        <tr key={r.diaRange}>
                          <td className="py-1.5 pr-2 font-medium text-slate-800">{r.diaRange}</td>
                          <td className="py-1.5 pr-2 font-mono text-slate-700">{r.minIn} – {r.maxIn}</td>
                          <td className="py-1.5 font-mono text-[10px] text-slate-600">{r.pctRule}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="mb-2 text-xs font-bold text-slate-900">
                  {isId ? 'Batas BHP/Bilah & Min. Bilah (Ch. 9)' : 'BHP/Blade Limits & Min. Blades (Ch. 9)'}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[240px] text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-1.5 pr-2 font-medium">Dia.</th>
                        <th className="py-1.5 pr-2 font-medium">Max / Safe BHP</th>
                        <th className="py-1.5 font-medium">Conc / FRP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {BLADE_LOADING_AND_MIN_TABLE.map((r) => (
                        <tr key={r.diaFt}>
                          <td className="py-1.5 pr-2 font-medium text-slate-800">{r.diaFt}</td>
                          <td className="py-1.5 pr-2 font-mono text-slate-700">{r.maxBhp} / {r.safeBhp}</td>
                          <td className="py-1.5 font-mono text-slate-900">{r.minConc} / {r.minFrp}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* SUB-TAB 4: EQUIPMENT HEAT LOADS & UNIT CONVERTER */}
        {subTab === 'tables' && (
          <div className="space-y-5">
            {/* Live Interactive Engineering Unit Converter (Table 9) */}
            <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="h-4 w-4 text-sky-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  {isId ? 'Konverter Satuan Rekayasa Interaktif (Tabel 9, hal. 112–113)' : 'Interactive Engineering Unit Converter (Table 9, pp. 112–113)'}
                </h3>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {UNIT_CONVERSIONS.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleUnitCatChange(cat.id)}
                    className={`rounded-md border px-2.5 py-1 font-medium ${
                      unitCatId === cat.id
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {isId ? cat.nameId : cat.nameEn}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 items-end text-xs">
                <label className="space-y-1">
                  <span className="text-slate-500">{isId ? 'Nilai Masukan' : 'Input Value'}</span>
                  <input
                    type="number"
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-sm"
                    value={unitVal}
                    onChange={(e) => setUnitVal(e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">{isId ? 'Dari Satuan' : 'From Unit'}</span>
                  <select className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium" value={fromUnit} onChange={(e) => setFromUnit(e.target.value)}>
                    {activeUnitCat.units.map((u) => (
                      <option key={u.id} value={u.id}>{u.label}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">{isId ? 'Ke Satuan' : 'To Unit'}</span>
                  <select className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium" value={toUnit} onChange={(e) => setToUnit(e.target.value)}>
                    {activeUnitCat.units.map((u) => (
                      <option key={u.id} value={u.id}>{u.label}</option>
                    ))}
                  </select>
                </label>
                <div className="rounded-md border border-sky-200 bg-sky-50 px-3 py-1.5">
                  <div className="text-[10px] font-medium text-sky-700">{isId ? 'Hasil Konversi' : 'Result'}</div>
                  <div className="font-mono text-sm font-bold tabular-nums text-sky-950">
                    {convertedOutput} {activeUnitCat.units.find((u) => u.id === toUnit)?.label}
                  </div>
                </div>
              </div>
            </section>

            {/* Table 1: Heat Absorbed by Cooling Water */}
            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="mb-2.5 text-sm font-bold text-slate-900">
                {isId ? 'Tabel 1: Beban Panas Tipikal Peralatan Industri (hal. 107)' : 'Table 1: Typical Heat Absorbed by Cooling Water (p. 107)'}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">{isId ? 'Peralatan / Aplikasi' : 'Equipment / Application'}</th>
                      <th className="py-2 pr-3 font-medium">{isId ? 'Nilai IP (Buku)' : 'IP Value (Book)'}</th>
                      <th className="py-2 pr-3 font-medium">{isId ? 'Ekuivalen SI' : 'SI Approx.'}</th>
                      <th className="py-2 font-medium">{isId ? 'Catatan' : 'Notes'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {EQUIPMENT_HEAT_LOADS.map((row) => (
                      <tr key={row.equipEn}>
                        <td className="py-2 pr-3 font-semibold text-slate-900">{isId ? row.equipId : row.equipEn}</td>
                        <td className="py-2 pr-3 font-mono text-slate-700">{isId ? row.heatId : row.heatEn}</td>
                        <td className="py-2 pr-3 font-mono text-sky-800">{row.metricApprox}</td>
                        <td className="py-2 text-slate-600">{row.factorNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Water Quality Limits for Standard Materials (p. 30) */}
            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="mb-2.5 text-sm font-bold text-slate-900">
                {isId ? 'Batas Kimia Air Sirkulasi untuk Material Standar (hal. 30)' : 'Circulating Water Limits for Standard Materials (p. 30)'}
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                {WATER_MATERIAL_LIMITS.map((w) => (
                  <div key={w.param} className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <div className="font-semibold text-slate-900">{w.param}</div>
                    <div className="mt-0.5 font-mono text-sky-800 font-bold">{w.limit}</div>
                    <div className="mt-1 text-[11px] text-slate-600">{w.note}</div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* SUB-TAB 4: NC NOISE CRITERIA, MOTORS & O&M */}
        {subTab === 'om' && (
          <div className="space-y-5">
            {/* NC Table (Tables 5–6, p. 110) */}
            <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {isId ? 'Kriteria Kebisingan Ruangan — Kurva NC (Tabel 5–6, hal. 110)' : 'Recommended Indoor Noise Criteria — NC Curves (Tables 5–6, p. 110)'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isId
                      ? `Menara tipikal ~70 dBA @ 50 ft (15 m); turun ~5 dBA setiap penggandaan jarak. Estimasi posisi aktif (@ ${params.observerDistM} m): ${results.splAtObserverDba.toFixed(1)} dBA → ${f.recommendedNcBand}`
                      : `Typical tower ~70 dBA @ 50 ft (15 m); loses ~5 dBA per distance doubling. Live estimate (@ ${params.observerDistM} m): ${results.splAtObserverDba.toFixed(1)} dBA → ${f.recommendedNcBand}`}
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">{isId ? 'Tipe Ruangan / Kantor' : 'Space Type'}</th>
                      <th className="py-2 pr-3 font-medium">{isId ? 'Kelompok' : 'Group'}</th>
                      <th className="py-2 pr-3 font-medium">{isId ? 'Rentang NC' : 'Recommended NC'}</th>
                      <th className="py-2 font-medium">{isId ? 'Perkiraan dBA' : 'Approx. dBA'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {NC_CRITERIA_TABLE.map((row) => (
                      <tr key={row.spaceEn}>
                        <td className="py-1.5 pr-3 font-medium text-slate-800">{isId ? row.spaceId : row.spaceEn}</td>
                        <td className="py-1.5 pr-3 text-slate-500">{row.group === 'office' ? (isId ? 'Perkantoran' : 'Offices') : (isId ? 'Ruang Publik' : 'Rooms')}</td>
                        <td className="py-1.5 pr-3 font-mono font-semibold text-slate-900">{row.ncRange}</td>
                        <td className="py-1.5 font-mono text-slate-600">{row.approxDba}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Engineering Rules Cards: Motors, Basin/Sump, Drive Safety, Disinfection */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {MOTOR_AND_OM_RULES.map((card) => (
                <section key={card.titleEn} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
                  <h3 className="text-sm font-bold text-slate-900">
                    {isId ? card.titleId : card.titleEn}
                  </h3>
                  <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700">
                    {(isId ? card.itemsId : card.itemsEn).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
