import type {
  SimParams,
  SimResults,
  ScenarioId,
  MerkelStep,
  OctaveBandPoint,
  PressureDropItem,
  FeaCheckItem,
} from '../types/engineering';
import { JEA_DISTRICTS } from '../data/waterBmpData';

export const DEFAULT_PARAMS: SimParams = {
  seriesModelId: 'XF-250',
  seriesCells: 1,

  towerWidth: 4.2,
  towerHeight: 3.76,
  fillHeight: 1.83,
  fanDiameter: 2.0,
  fanBlades: 6,
  bladePitchDeg: 14.5,
  fillType: 'high_eff',

  waterFlowM3h: 195,
  tHot: 37.0,
  tColdTarget: 32.0,
  tDryBulb: 32.0,
  tWetBulb: 27.0,
  cyclesOfConc: 4.5,
  elevationM: 50,

  vfdPercent: 90,
  fanRatedRpm: 380,
  louverAngleDeg: 45,
  windSpeedMs: 25,

  seismicZone: 0.45,
  safetyFactorTarget: 2.0,
  casingThicknessMm: 8,

  observerDistM: 15,
  barrierAttenDb: 0,

  electricityRateUsd: 0.11,
  operatingHoursYr: 8000,

  jeaDistrict: 'I',
  makeupCaPpm: 150,
  makeupSulfatePpm: 130,
  makeupAlkPpm: 110,
  makeupSilicaPpm: 30,
  makeupTdsPpm: 500,
  makeupPh: 7.8,
  useMolybdate: false,
  useAcidControl: true,
  targetPhAcid: 7.4,
  biocideProgram: 'chlorine',
  copperPpm: 0.15,
  leadPpm: 0.05,
  codPpm: 120,
  tssPpm: 45,
  oilSgtHemPpm: 10,
};

export const SCENARIO_PRESETS: Record<ScenarioId, Partial<SimParams>> = {
  standard: {
    waterFlowM3h: 195,
    tHot: 37.0,
    tColdTarget: 32.0,
    tDryBulb: 32.0,
    tWetBulb: 27.0,
    vfdPercent: 90,
    windSpeedMs: 25,
    bladePitchDeg: 14.5,
  },
  peak: {
    waterFlowM3h: 245,
    tHot: 40.0,
    tColdTarget: 33.0,
    tDryBulb: 35.0,
    tWetBulb: 28.0,
    vfdPercent: 105,
    windSpeedMs: 22,
    bladePitchDeg: 16.5,
  },
  summer: {
    waterFlowM3h: 210,
    tHot: 39.5,
    tColdTarget: 33.5,
    tDryBulb: 39.5,
    tWetBulb: 29.5,
    vfdPercent: 100,
    windSpeedMs: 34,
    bladePitchDeg: 15.5,
  },
  eco: {
    waterFlowM3h: 145,
    tHot: 35.5,
    tColdTarget: 31.0,
    tDryBulb: 28.0,
    tWetBulb: 24.0,
    vfdPercent: 68,
    windSpeedMs: 14,
    bladePitchDeg: 13.0,
  },
  fanTrip: {
    waterFlowM3h: 185,
    tHot: 37.5,
    tColdTarget: 32.5,
    tDryBulb: 32.0,
    tWetBulb: 27.0,
    vfdPercent: 0,
    windSpeedMs: 18,
    bladePitchDeg: 14.5,
  },
};

const CP_WATER = 4.184; // kJ/(kg·K)
const H_FG_0 = 2501.3;  // kJ/kg
const CP_AIR = 1.006;   // kJ/(kg·K)
const CP_VAPOR = 1.86;  // kJ/(kg·K)

/** Buck/Tetens saturation vapor pressure of water (kPa) for T in °C */
export function saturationVaporPressureKpa(tempC: number): number {
  return 0.61094 * Math.exp((17.625 * tempC) / (tempC + 243.04));
}

/** Atmospheric pressure (kPa) at elevation (m) using ISA standard barometric formula */
export function atmosphericPressureKpa(elevM: number): number {
  return 101.325 * Math.pow(1 - 2.25577e-5 * elevM, 5.25588);
}

/** Humidity ratio (kg water / kg dry air) given vapor pressure & atm pressure */
export function humidityRatio(pvKpa: number, pAtmKpa: number): number {
  const denom = Math.max(0.1, pAtmKpa - pvKpa);
  return 0.621945 * (pvKpa / denom);
}

/** Saturated moist air enthalpy (kJ / kg dry air) at temperature T (°C) */
export function saturatedEnthalpyKjKg(tempC: number, pAtmKpa: number): number {
  const pvs = saturationVaporPressureKpa(tempC);
  const ws = humidityRatio(Math.min(pvs, pAtmKpa * 0.95), pAtmKpa);
  return CP_AIR * tempC + ws * (H_FG_0 + CP_VAPOR * tempC);
}

/** Moist air enthalpy from dry-bulb and wet-bulb (°C) using psychrometric relation */
export function moistAirEnthalpyFromWb(
  tDry: number,
  tWet: number,
  pAtmKpa: number,
): { h: number; w: number; rhPct: number } {
  const tW = Math.min(tWet, tDry);
  const pwsWb = saturationVaporPressureKpa(tW);
  const wsWb = humidityRatio(pwsWb, pAtmKpa);
  const w = Math.max(
    0.0005,
    ((2501 - 2.326 * tW) * wsWb - 1.006 * (tDry - tW)) /
      (2501 + 1.86 * tDry - 4.186 * tW),
  );
  const h = CP_AIR * tDry + w * (H_FG_0 + CP_VAPOR * tDry);
  const pwsDb = saturationVaporPressureKpa(tDry);
  const pv = (w * pAtmKpa) / (0.621945 + w);
  const rhPct = Math.min(100, Math.max(5, (pv / pwsDb) * 100));
  return { h, w, rhPct };
}

/** Water density (kg/m³) approx between 5–60 °C */
export function waterDensityKgM3(tempC: number): number {
  return 1000.1 - 0.0178 * tempC - 0.0039 * tempC * tempC;
}

/** Dry-ish moist air density (kg/m³) */
export function airDensityKgM3(tempC: number, pAtmKpa: number, w: number): number {
  const tK = tempC + 273.15;
  return (pAtmKpa / (0.28705 * tK)) * ((1 + w) / (1 + 1.6078 * w));
}

/** Fill media characteristic constants (C and n in KaV/L = C * (L/G)^(-n)) */
export function getFillCharacteristics(fillType: SimParams['fillType'], fillHeightM: number) {
  const base =
    fillType === 'high_eff'
      ? { c: 1.14, n: 0.56, kFactor: 2.35, specArea: 190, driftFactor: 0.00001 }
      : fillType === 'splash_grid'
        ? { c: 0.72, n: 0.48, kFactor: 1.35, specArea: 68, driftFactor: 0.00003 }
        : { c: 0.94, n: 0.52, kFactor: 1.82, specArea: 150, driftFactor: 0.000015 };
  // Scale C with fill height relative to 1.8 m nominal pack
  return {
    ...base,
    c: base.c * Math.pow(Math.max(0.6, fillHeightM) / 1.8, 0.72),
  };
}

/** Merkel 4-point Chebyshev integration for KaV/L */
export function computeMerkelKaVL(
  tCold: number,
  tHot: number,
  hIn: number,
  lgRatio: number,
  pAtmKpa: number,
): { kaVL: number; steps: MerkelStep[] } {
  const range = Math.max(0.2, tHot - tCold);
  // 4-point Chebyshev nodes inside [0, 1]
  const cheb = [0.1, 0.4, 0.6, 0.9];
  let invSum = 0;
  const steps: MerkelStep[] = [];
  for (let i = 0; i < 4; i++) {
    const tW = tCold + cheb[i] * range;
    const hSat = saturatedEnthalpyKjKg(tW, pAtmKpa);
    const hAir = hIn + lgRatio * CP_WATER * (tW - tCold);
    const diff = Math.max(0.8, hSat - hAir);
    const inv = 1 / diff;
    invSum += inv;
    steps.push({
      i: i + 1,
      tWater: tW,
      hSat,
      hAir,
      drivingForce: diff,
      invDeltaH: inv,
    });
  }
  const kaVL = ((CP_WATER * range) / 4) * invSum;
  return { kaVL, steps };
}

/** Find predicted outlet cold water temp for fixed T_hot, L/G, T_wb, and KaV/L_available via bisection */
function solvePredictedTCold(
  tHot: number,
  tWb: number,
  hIn: number,
  lgRatio: number,
  kaVLAvail: number,
  pAtmKpa: number,
): number {
  let lo = tWb + 0.5;
  let hi = tHot - 0.3;
  if (hi <= lo) return tHot - 0.3;
  for (let iter = 0; iter < 24; iter++) {
    const mid = 0.5 * (lo + hi);
    const req = computeMerkelKaVL(mid, tHot, hIn, lgRatio, pAtmKpa).kaVL;
    if (req > kaVLAvail) {
      // need warmer cold water (smaller duty)
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/** Octave band definitions (ISO standard center frequencies) */
const OCTAVE_BANDS = [
  { freq: 63, label: '63 Hz', aWeight: -26.2 },
  { freq: 125, label: '125 Hz', aWeight: -16.1 },
  { freq: 250, label: '250 Hz', aWeight: -8.6 },
  { freq: 500, label: '500 Hz', aWeight: -3.2 },
  { freq: 1000, label: '1 kHz', aWeight: 0.0 },
  { freq: 2000, label: '2 kHz', aWeight: 1.2 },
  { freq: 4000, label: '4 kHz', aWeight: 1.0 },
  { freq: 8000, label: '8 kHz', aWeight: -1.1 },
];

// Atmospheric absorption coefficients (dB per 100 m, ISO 9613-2 typical 30°C / 70% RH)
const ATM_ABS_DB_100M = [0.02, 0.06, 0.14, 0.28, 0.52, 0.96, 2.28, 7.6];

function dbSum(values: number[]): number {
  let sum = 0;
  for (const v of values) sum += Math.pow(10, v / 10);
  return sum > 0 ? 10 * Math.log10(sum) : 0;
}

/** Core Cooling Tower Multiphysics Simulation Engine */
export function runSimulation(params: SimParams): SimResults {
  const pAtmKpa = atmosphericPressureKpa(params.elevationM);
  const tWetBulbActual = Math.min(params.tWetBulb, params.tDryBulb - 0.5);
  const { h: hInletAir, w: humidityRatioIn, rhPct: relHumidityPct } = moistAirEnthalpyFromWb(
    params.tDryBulb,
    tWetBulbActual,
    pAtmKpa,
  );
  const airDensity = airDensityKgM3(params.tDryBulb, pAtmKpa, humidityRatioIn);
  const tAvgWater = 0.5 * (params.tHot + params.tColdTarget);
  const waterDensity = waterDensityKgM3(tAvgWater);

  // Geometry derived areas (Series XF induced-draft crossflow, 1–5 cells)
  const cells = Math.max(1, params.seriesCells ?? 1);
  const cellLenM = params.towerWidth * 0.618; // XF-250 proportion: 2.595 / 4.200 m
  const totalLenM = cellLenM * cells;
  const cellArea = params.towerWidth * totalLenM; // total plan footprint m²
  const inletFaceArea = 2 * cells * params.towerWidth * Math.max(1.0, params.fillHeight); // dual-side ±Z crossflow intake
  const louverArea = inletFaceArea * 0.88; // net free area factor
  const fanArea = Math.PI * (params.fanDiameter * params.fanDiameter) / 4;
  const totalFanArea = fanArea * cells;
  const stackExitDiameter = params.fanDiameter * 1.18;
  const stackExitArea = Math.PI * (stackExitDiameter * stackExitDiameter) / 4;
  const totalStackExitArea = stackExitArea * cells;

  // Fan Airflow via blade pitch + VFD affinity laws (per cell × cells)
  const vfdFrac = Math.max(0, params.vfdPercent) / 100;
  const fanRpm = params.fanRatedRpm * vfdFrac;
  const naturalDraftRatio = 0.085; // ~8.5% buoyant chimney effect when fan tripped
  const pitchFactor = 0.62 + 0.026 * params.bladePitchDeg;
  const baseFanFlowM3s = cells * fanArea * (params.fanDiameter * (params.fanRatedRpm / 60)) * pitchFactor * 0.82;
  const fanFlowM3s = Math.max(baseFanFlowM3s * naturalDraftRatio, baseFanFlowM3s * Math.max(vfdFrac, naturalDraftRatio));

  const airflowM3s = fanFlowM3s;
  const airflowCfm = airflowM3s * 2118.88;
  const tipSpeedMs = (Math.PI * params.fanDiameter * fanRpm) / 60;

  // Velocities
  const louverVelocityMs = airflowM3s / Math.max(1, louverArea);
  const fillFaceVelocityMs = airflowM3s / Math.max(1, inletFaceArea);
  const stackExitVelocityMs = airflowM3s / Math.max(1, totalStackExitArea);
  const fanThroatVelocityMs = airflowM3s / Math.max(1, totalFanArea);

  // Fill characteristics & Mass rates
  const fillChar = getFillCharacteristics(params.fillType, params.fillHeight);
  const massWaterKgS = (params.waterFlowM3h / 3600) * waterDensity;
  const massAirKgS = Math.max(1, airflowM3s * airDensity);
  const lgRatio = massWaterKgS / massAirKgS;

  // Merkel KaV/L
  const designTCold = Math.max(tWetBulbActual + 1.0, Math.min(params.tHot - 1.0, params.tColdTarget));
  const kaVLAvailable = fillChar.c * Math.pow(Math.max(0.25, lgRatio), -fillChar.n);
  const designMerkel = computeMerkelKaVL(designTCold, params.tHot, hInletAir, lgRatio, pAtmKpa);
  const kaVLRequired = designMerkel.kaVL;
  const capabilityPct = (kaVLAvailable / Math.max(0.05, kaVLRequired)) * 100;

  // Predicted cold water temperature with current fan/fill/flow
  const tColdPredicted = solvePredictedTCold(
    params.tHot,
    tWetBulbActual,
    hInletAir,
    lgRatio,
    kaVLAvailable,
    pAtmKpa,
  );
  const rangeC = Math.max(0.4, params.tHot - tColdPredicted);
  const approachC = Math.max(0.3, tColdPredicted - tWetBulbActual);
  const heatDutyKw = massWaterKgS * CP_WATER * rangeC;
  const heatDutyRt = heatDutyKw / 3.51685; // 1 Refrigeration Ton = 3.517 kW
  const thermalEfficiencyPct = Math.min(99, (rangeC / Math.max(0.5, params.tHot - tWetBulbActual)) * 100);

  // Exit air state
  const hOutletAir = hInletAir + (heatDutyKw / massAirKgS);
  const tExitApprox = Math.min(params.tHot - 1.0, tWetBulbActual + 0.72 * rangeC + 2.5);
  const pwsExit = saturationVaporPressureKpa(tExitApprox);
  const humidityRatioOut = Math.max(humidityRatioIn, humidityRatio(Math.min(pwsExit, pAtmKpa * 0.9), pAtmKpa));

  const hSatIn = saturatedEnthalpyKjKg(tColdPredicted, pAtmKpa);
  const hSatOut = saturatedEnthalpyKjKg(params.tHot, pAtmKpa);

  // Water balance (m³/h)
  // Practical rule + enthalpy consistency: E = m_w * cp * R / h_fg (with sensible correction ~0.85)
  const evaporationM3h = (heatDutyKw * 3600) / (waterDensity * 2410) * 0.86;
  const driftM3h = params.waterFlowM3h * fillChar.driftFactor;
  const coc = Math.max(1.5, params.cyclesOfConc);
  const blowdownM3h = Math.max(0.05, evaporationM3h / (coc - 1) - driftM3h);
  const makeupM3h = evaporationM3h + driftM3h + blowdownM3h;
  const evapPct = (evaporationM3h / Math.max(1, params.waterFlowM3h)) * 100;

  // CFD Pressure drops (Pa)
  const qDynFill = 0.5 * airDensity * fillFaceVelocityMs * fillFaceVelocityMs;
  const qDynLouver = 0.5 * airDensity * louverVelocityMs * louverVelocityMs;
  const louverLossCoeff = 1.6 + 2.6 * Math.pow(Math.max(0, (params.louverAngleDeg - 25) / 40), 1.4);
  const dpLouver = louverLossCoeff * qDynLouver;
  const waterLoading = params.waterFlowM3h / Math.max(1, cellArea); // m³/(h·m²)
  const dpFill = fillChar.kFactor * (params.fillHeight / 1.8) * (1 + 0.025 * waterLoading) * qDynFill * 12.5;
  const dpSpray = 0.35 * qDynFill * 6.5 * (1 + 0.02 * waterLoading);
  const dpDrift = 1.45 * qDynFill * 9.5;
  const dpPlenum = 0.65 * qDynFill * 3.5;
  const velocityRegainPa = 0.5 * airDensity * (fanThroatVelocityMs * fanThroatVelocityMs - stackExitVelocityMs * stackExitVelocityMs) * 0.72;
  const dynamicPressurePa = 0.5 * airDensity * stackExitVelocityMs * stackExitVelocityMs;

  const grossStatic = dpLouver + dpFill + dpSpray + dpDrift + dpPlenum;
  const totalStaticPressurePa = Math.max(18, grossStatic - velocityRegainPa * 0.55);
  const fanTotalPressurePa = totalStaticPressurePa + dynamicPressurePa;

  // Reynolds number inside fill channel (dh ~ 0.019 m)
  const kinVisc = 1.6e-5; // m²/s moist air ~32°C
  const reynoldsFill = (fillFaceVelocityMs * 0.019) / kinVisc;

  // Fan & Motor power
  const fanEfficiencyPct = vfdFrac < 0.05 ? 0 : Math.max(48, Math.min(78, 75 - Math.pow(params.bladePitchDeg - 14.5, 2) * 0.45));
  const motorEfficiencyPct = vfdFrac < 0.05 ? 0 : Math.max(82, 94.2 - 3.5 * Math.pow(1 - Math.min(1, vfdFrac), 2));
  const shaftPowerKw = vfdFrac < 0.05 ? 0 : (airflowM3s * fanTotalPressurePa) / (1000 * (fanEfficiencyPct / 100));
  const motorPowerKw = vfdFrac < 0.05 ? 0 : shaftPowerKw / (motorEfficiencyPct / 100);

  const annualEnergyKwh = motorPowerKw * params.operatingHoursYr;
  const annualEnergyCostUsd = annualEnergyKwh * params.electricityRateUsd;
  const annualCo2Tons = (annualEnergyKwh * 0.72) / 1000; // ~0.72 kg CO2/kWh Indonesian grid avg

  // Briggs buoyant plume rise estimate (m)
  const deltaTPlume = Math.max(2, tExitApprox - params.tDryBulb);
  const buoyancyFlux = 9.81 * stackExitVelocityMs * Math.pow(stackExitDiameter / 2, 2) * (deltaTPlume / (tExitApprox + 273.15));
  const uWind = Math.max(1.5, params.windSpeedMs * 0.35);
  const plumeRiseM = Math.min(120, (1.6 * Math.pow(buoyancyFlux, 1 / 3) * Math.pow(50, 2 / 3)) / uWind);

  const pressureDrops: PressureDropItem[] = [
    { id: 'louver', nameId: 'Louver Inlet', nameEn: 'Inlet Louvers', dpPa: dpLouver, pct: 0, color: '#0369a1' },
    { id: 'fill', nameId: 'Media Fill', nameEn: 'Fill Media', dpPa: dpFill, pct: 0, color: '#0284c7' },
    { id: 'spray', nameId: 'Zona Semprot', nameEn: 'Spray Zone', dpPa: dpSpray, pct: 0, color: '#f59e0b' },
    { id: 'drift', nameId: 'Drift Eliminator', nameEn: 'Drift Eliminator', dpPa: dpDrift, pct: 0, color: '#0f766e' },
    { id: 'plenum', nameId: 'Plenum & Frame', nameEn: 'Plenum & Frame', dpPa: dpPlenum, pct: 0, color: '#64748b' },
    { id: 'exit', nameId: 'Rugi Keluar Stack', nameEn: 'Stack Exit Dyn.', dpPa: dynamicPressurePa, pct: 0, color: '#475569' },
  ];
  const pdSum = pressureDrops.reduce((a, b) => a + b.dpPa, 0) || 1;
  pressureDrops.forEach((d) => {
    d.pct = (d.dpPa / pdSum) * 100;
  });

  // FEA Structural & Rotating Blade Analysis (calibrated to Series XF FRP/H.D.G.S. construction)
  const perCellPlan = params.towerWidth * cellLenM;
  const dryMassTon = cells * (0.25 + perCellPlan * 0.072 + params.towerHeight * 0.11);
  const basinWaterVolumeM3 = perCellPlan * cells * 0.095;
  const fillWaterHoldTon = perCellPlan * cells * params.fillHeight * 0.015;
  const operatingWaterMassTon = (basinWaterVolumeM3 * waterDensity) / 1000 + fillWaterHoldTon;
  const totalOperatingMassTon = dryMassTon + operatingWaterMassTon;

  // Wind Load (ASCE 7 / SNI 1727: q = 0.613 * Kz * Kd * V²)
  const windPressurePa = 0.613 * 0.92 * 0.85 * params.windSpeedMs * params.windSpeedMs;
  const projectedArea = Math.max(params.towerWidth, totalLenM) * params.towerHeight;
  const cdTower = 1.35;
  const windForceKn = (windPressurePa * projectedArea * cdTower) / 1000;
  const overturningMomentKnm = windForceKn * (params.towerHeight * 0.56);

  // Seismic base shear (simplified equivalent lateral force Cs = 0.67 * Ss / R)
  const cs = (0.67 * params.seismicZone) / 3.0;
  const seismicBaseShearKn = cs * totalOperatingMassTon * 9.81;

  // Hydrostatic basin wall pressure (at ~0.38 m FRP basin depth)
  const basinDepthM = 0.38;
  const basinHydrostaticKpa = (waterDensity * 9.81 * basinDepthM) / 1000;
  const basinWallStressMpa = (basinHydrostaticKpa * 0.001 * (params.towerWidth * 0.42) * 1.6) / Math.pow(0.18, 2) * 0.25 + 2.8;

  // H.D.G.S. Column Axial + Euler Buckling (actual bay count = cells + 1)
  const numCols = 4 * (cells + 1);
  const superWeightKn = (dryMassTon * 0.58 + fillWaterHoldTon) * 9.81;
  const lateralMomentAxial = (overturningMomentKnm / Math.max(2, params.towerWidth)) * 0.55;
  const columnAxialKn = superWeightKn / numCols + lateralMomentAxial / Math.max(2, cells + 1);
  // 100x100x6 H.D.G.S. / FRP composite column baseline
  const eFrp = 18e9;
  const iCol = 1.68e-5;
  const aCol = 4.3e-3;
  const kEff = 1.0;
  const columnBucklingCriticalKn = ((Math.PI * Math.PI * eFrp * iCol) / Math.pow(kEff * params.towerHeight, 2)) / 1000;
  const colStressMpa = (columnAxialKn * 1000) / aCol / 1e6 + (overturningMomentKnm * 1000) / (numCols * 0.22) / 1e6 * 0.16;

  // FRP Casing panel bending under wind pressure (plate approximation between frame posts)
  const spanM = Math.min(2.2, Math.max(1.2, cellLenM * 0.52));
  const tM = params.casingThicknessMm / 1000;
  const casingMaxStressMpa = ((0.42 * windPressurePa * spanM * spanM) / (tM * tM)) / 1e6 + 2.2;

  // Fan Blade Centrifugal Stress & Bending Deflection (per single blade on 1 cell)
  const omega = (2 * Math.PI * fanRpm) / 60;
  const rBlade = params.fanDiameter / 2;
  const bladeMassKg = 3.2 * Math.pow(params.fanDiameter / 2.0, 2.1);
  const rCg = rBlade * 0.44;
  const bladeCentrifugalForceKn = (bladeMassKg * omega * omega * rCg) / 1000;
  const thrustPerBladeN = ((fanTotalPressurePa * fanArea) / Math.max(1, params.fanBlades)) * (vfdFrac < 0.05 ? 0.02 : 1.0);
  const rootAreaM2 = 0.0024 * Math.pow(params.fanDiameter / 2.0, 1.3);
  const rootModulusM3 = 0.000048 * Math.pow(params.fanDiameter / 2.0, 1.8);
  const bendMomentNm = thrustPerBladeN * (rBlade * 0.56);
  const bladeRootStressMpa =
    (bladeCentrifugalForceKn * 1000) / rootAreaM2 / 1e6 +
    bendMomentNm / rootModulusM3 / 1e6;
  const eBlade = 24e9;
  const iBladeAvg = 2.6e-6 * Math.pow(params.fanDiameter / 2.0, 2.5);
  const bladeTipDeflectionMm =
    vfdFrac < 0.05
      ? 0.4
      : ((thrustPerBladeN * Math.pow(rBlade * 0.85, 3)) / (8 * eBlade * iBladeAvg)) * 1000;

  // Fan Deck grating bending stress under maintenance + per-cell motor load
  const deckStressMpa = 9.5 + ((motorPowerKw / cells) / 18) * 6.5;

  const allowableFrp = 110;
  const allowableBlade = 135;
  const allowableConcrete = 22;

  const buildCheck = (
    id: string,
    componentId: string,
    componentEn: string,
    stress: number,
    allowable: number,
  ): FeaCheckItem => {
    const util = stress / allowable;
    const fos = allowable / Math.max(0.5, stress);
    const status = fos >= params.safetyFactorTarget ? 'pass' : fos >= 1.25 ? 'warn' : 'fail';
    return {
      id,
      componentId,
      componentEn,
      stressMpa: stress,
      allowableMpa: allowable,
      utilization: util,
      fos,
      status,
    };
  };

  const feaChecks: FeaCheckItem[] = [
    buildCheck('blade', 'Bilah Fan Aksial (FRP)', 'Axial Fan Blade (FRP)', bladeRootStressMpa, allowableBlade),
    buildCheck('col', 'Kolom Pultruded FRP', 'Pultruded FRP Column', colStressMpa, allowableFrp),
    buildCheck('casing', 'Panel Casing FRP (Angin)', 'FRP Casing Panel (Wind)', casingMaxStressMpa, allowableFrp * 0.82),
    buildCheck('deck', 'Dek Fan & Skid Motor', 'Fan Deck & Motor Skid', deckStressMpa, allowableFrp * 0.85),
    buildCheck('basin', 'Dinding Basin FRP', 'FRP Cold Water Basin', basinWallStressMpa, allowableConcrete),
  ];
  const maxVonMisesMpa = Math.max(...feaChecks.map((c) => c.stressMpa));
  const minFos = Math.min(...feaChecks.map((c) => c.fos));

  // Acoustics (CTI ATC-128 & Cory-Gough empirical cooling tower noise)
  const bpfHz = (params.fanBlades * fanRpm) / 60;
  const powerKwEff = Math.max(0.8, motorPowerKw);
  // Sound power LwA base: Fan ~ 84 + 10 log10(kW) + 50 log10(tipSpeed/50)
  const soundPowerFanDba =
    vfdFrac < 0.05
      ? 56
      : Math.max(68, 86.2 + 8.5 * Math.log10(powerKwEff) + 18 * Math.log10(Math.max(0.25, tipSpeedMs / 48)) - params.barrierAttenDb * 0.65);
  // Water splash noise ~ 78 + 10 log10(flow_m3h / 500) + height factor
  const soundPowerWaterDba = Math.max(62, 79.5 + 9.5 * Math.log10(Math.max(0.2, params.waterFlowM3h / 600)) + 2.8 * (params.fillHeight / 1.8) - params.barrierAttenDb * 0.85);
  // Gearbox + Motor mechanical noise
  const soundPowerMechDba = vfdFrac < 0.05 ? 45 : 72.5 + 7.5 * Math.log10(powerKwEff) - params.barrierAttenDb * 0.4;
  const totalSoundPowerDba = dbSum([soundPowerFanDba, soundPowerWaterDba, soundPowerMechDba]);

  // Octave band shape deltas relative to overall source Lw
  const fanShape = [-4, -1, 2, 1, -2, -5, -9, -14];
  const waterShape = [-16, -13, -9, -5, -2, 0, -2, -6];
  const mechShape = [-12, -8, -4, -1, -2, -4, -7, -11];

  const distAtten = (r: number) => 20 * Math.log10(Math.max(1, r)) + 8.0; // hemispherical spreading over reflecting ground (+3 dB baked into -8)

  const octaveBands: OctaveBandPoint[] = OCTAVE_BANDS.map((band, idx) => {
    const fLw = soundPowerFanDba + fanShape[idx] - band.aWeight * 0.28;
    const wLw = soundPowerWaterDba + waterShape[idx] - band.aWeight * 0.16;
    const mLw = soundPowerMechDba + mechShape[idx] - band.aWeight * 0.18;
    const totalLw = dbSum([fLw, wLw, mLw]);
    const totalLwA = totalLw + band.aWeight;
    const airAbs = (ATM_ABS_DB_100M[idx] * params.observerDistM) / 100;
    const splAtDist = Math.max(25, totalLw - distAtten(params.observerDistM) - airAbs);
    const splAtDistA = Math.max(18, totalLwA - distAtten(params.observerDistM) - airAbs);
    return {
      freq: band.freq,
      label: band.label,
      aWeight: band.aWeight,
      fanLw: fLw,
      waterLw: wLw,
      mechLw: mLw,
      totalLw,
      totalLwA,
      splAtDist,
      splAtDistA,
    };
  });

  const splAtObserverDba = dbSum(octaveBands.map((b) => b.splAtDistA));
  const splAt1mDba = Math.max(45, totalSoundPowerDba - distAtten(1));
  const splAt15mDba = Math.max(35, totalSoundPowerDba - distAtten(15) - 0.15);
  const splAt50mDba = Math.max(28, totalSoundPowerDba - distAtten(50) - 0.65);

  // Industrial daytime limit (KepmenLH No. 48/1996: 70 dBA industrial, 55 dBA residential buffer)
  const noiseStatus = splAtObserverDba <= 65 ? 'compliant' : splAtObserverDba <= 72 ? 'caution' : 'exceed';

  // Water Chemistry, LSI (ASTM D3739 / Standard Methods 2330B) & JEA BMP Compliance
  const caPpm = params.makeupCaPpm * coc;
  const sulfatePpm = params.makeupSulfatePpm * coc;
  const alkPpm = params.makeupAlkPpm * coc;
  const silicaPpm = params.makeupSilicaPpm * coc;
  const tdsPpm = params.makeupTdsPpm * coc;

  // Natural pH rises gently with CoC due to CO2 stripping & alkalinity concentration (~7.8 -> 8.8 from 1->4x)
  const naturalPh = Math.min(9.4, params.makeupPh + 1.66 * Math.log10(Math.max(1, coc)));
  const effectivePh = params.useAcidControl ? params.targetPhAcid : naturalPh;

  // Langelier Saturation pH (pHs)
  const lsiA = (Math.log10(Math.max(10, tdsPpm)) - 1) / 10;
  const lsiB = -13.12 * Math.log10(Math.max(1, tColdPredicted + 273.15)) + 34.55;
  const lsiC = Math.log10(Math.max(1, caPpm)) - 0.4;
  const lsiD = Math.log10(Math.max(1, alkPpm));
  const pHs = 9.3 + lsiA + lsiB - (lsiC + lsiD);
  const lsi = effectivePh - pHs;
  const lsiStatus: SimResults['waterQuality']['lsiStatus'] =
    lsi < -0.3 ? 'corrosive' : lsi <= 0.5 ? 'balanced' : lsi <= 2.0 ? 'mild_scale' : 'severe_scale';
  // Ryznar Stability Index (Cooling Tower Fundamentals Eq. 8, p. 32)
  const rsi = 2 * pHs - effectivePh;
  const rsiStatus: SimResults['waterQuality']['rsiStatus'] =
    rsi < 6.0 ? 'scaling' : rsi <= 7.0 ? 'balanced' : 'corrosive';

  // Ratios & GPM conversions (1 m³/h = 4.40287 US GPM)
  const M3H_TO_GPM = 4.40287;
  const concentrationRatioCr = blowdownM3h / Math.max(0.05, makeupM3h); // PDF p.9: CR = B / M
  const cocActual = makeupM3h / Math.max(0.05, blowdownM3h);
  const evaporationGpm = evaporationM3h * M3H_TO_GPM;
  const blowdownGpm = blowdownM3h * M3H_TO_GPM;
  const makeupGpm = makeupM3h * M3H_TO_GPM;

  // Water saved relative to 2-cycle baseline operation
  const blowdown2Cyc = Math.max(0.05, evaporationM3h / (2 - 1) - driftM3h);
  const makeup2Cyc = evaporationM3h + driftM3h + blowdown2Cyc;
  const waterSavedVs2CycM3h = makeup2Cyc - makeupM3h;
  const waterSavedVs2CycPct = (waterSavedVs2CycM3h / Math.max(0.1, makeup2Cyc)) * 100;

  // Molybdenum mass loading (assuming avg 7.5 mg/L as molybdate ≈ 4.47 mg/L Mo elemental; 1 m³/h * mg/L * 24 / 453.592 = lbs/day)
  // Note: 1 lb/day = 453.592 g/day; mg/L * m³/h = g/h
  const moConcMgL = params.useMolybdate ? 4.47 : 0; // ~7.5 mg/L Na2MoO4 as MoO4 ≈ 4.47 mg/L Mo
  const moDailyLbs = (blowdownM3h * moConcMgL * 24) / 453.592;
  const moMahlPct = (moDailyLbs / 12.3) * 100; // JEA POTW MAHL = 12.3 lbs/day

  const blowdownTempC = tColdPredicted;
  const blowdownTempF = (blowdownTempC * 9) / 5 + 32;

  const distInfo = JEA_DISTRICTS.find((d) => d.id === params.jeaDistrict) || JEA_DISTRICTS[0];
  const complianceChecks: SimResults['waterQuality']['complianceChecks'] = [
    {
      id: 'molybdate',
      paramId: 'Molibdat (Mo) — Saluran Sanitasi',
      paramEn: 'Molybdate (Mo) — Sanitary Sewer',
      valueLabel: params.useMolybdate ? `${moDailyLbs.toFixed(2)} lbs/d` : '0.00 (Free)',
      limitLabel: 'PROHIBITED (MAHL 12.3)',
      status: params.useMolybdate ? 'fail' : 'pass',
    },
    {
      id: 'ph',
      paramId: 'pH Efluen Blowdown',
      paramEn: 'Blowdown Effluent pH',
      valueLabel: `${effectivePh.toFixed(2)} SU`,
      limitLabel: '5.5 – 12.0 SU',
      status: effectivePh < 5.5 || effectivePh > 12.0 ? 'fail' : effectivePh > 9.0 || effectivePh < 6.5 ? 'warn' : 'pass',
    },
    {
      id: 'temp',
      paramId: 'Suhu Efluen (§2.1 / #6)',
      paramEn: 'Effluent Temp (§2.1 / #6)',
      valueLabel: `${blowdownTempC.toFixed(1)} °C (${blowdownTempF.toFixed(0)} °F)`,
      limitLabel: '≤ 60 °C (40 °C POTW)',
      status: blowdownTempC > 60 ? 'fail' : blowdownTempC > 40 ? 'warn' : 'pass',
    },
    {
      id: 'copper',
      paramId: `Tembaga / Copper (${distInfo.label})`,
      paramEn: `Copper (${distInfo.label})`,
      valueLabel: `${params.copperPpm.toFixed(2)} mg/L`,
      limitLabel: `≤ ${distInfo.copperLimit.toFixed(2)} mg/L`,
      status: params.copperPpm > distInfo.copperLimit ? 'fail' : params.copperPpm > distInfo.copperLimit * 0.8 ? 'warn' : 'pass',
    },
    {
      id: 'lead',
      paramId: `Timbal / Lead (${distInfo.label})`,
      paramEn: `Lead (${distInfo.label})`,
      valueLabel: `${params.leadPpm.toFixed(2)} mg/L`,
      limitLabel: `≤ ${distInfo.leadLimit.toFixed(2)} mg/L`,
      status: params.leadPpm > distInfo.leadLimit ? 'fail' : params.leadPpm > distInfo.leadLimit * 0.8 ? 'warn' : 'pass',
    },
    {
      id: 'cod',
      paramId: 'COD (Ambang Surcharge)',
      paramEn: 'COD (Surcharge Threshold)',
      valueLabel: `${params.codPpm.toFixed(0)} mg/L`,
      limitLabel: '≤ 650 mg/L',
      status: params.codPpm > 650 ? 'warn' : 'pass',
    },
    {
      id: 'tss',
      paramId: 'TSS (Ambang Surcharge)',
      paramEn: 'TSS (Surcharge Threshold)',
      valueLabel: `${params.tssPpm.toFixed(0)} mg/L`,
      limitLabel: '≤ 300 mg/L',
      status: params.tssPpm > 300 ? 'warn' : 'pass',
    },
    {
      id: 'sgt',
      paramId: 'Minyak & Gemuk (SGT-HEM)',
      paramEn: 'Oil & Grease (SGT-HEM)',
      valueLabel: `${params.oilSgtHemPpm.toFixed(0)} mg/L`,
      limitLabel: '≤ 100 mg/L',
      status: params.oilSgtHemPpm > 100 ? 'fail' : params.oilSgtHemPpm > 80 ? 'warn' : 'pass',
    },
    {
      id: 'isothiazolin_d2',
      paramId: 'Biosida Isothiazolin (Izin Dist. II)',
      paramEn: 'Isothiazolin Biocide (Dist. II Permit)',
      valueLabel: params.biocideProgram === 'isothiazolin' ? 'ACTIVE' : params.biocideProgram.toUpperCase(),
      limitLabel: params.jeaDistrict === 'II' ? 'Permit Required' : 'OK (Slug Lockout)',
      status: params.biocideProgram === 'isothiazolin' && params.jeaDistrict === 'II' ? 'warn' : 'pass',
    },
  ];
  const overallCompliant = !complianceChecks.some((c) => c.status === 'fail');
  const hasSurcharge = params.codPpm > 650 || params.tssPpm > 300;

  // Cooling Tower Fundamentals (2nd Ed., Hensley 2009) live derived metrics
  const vWindEff = Math.max(0.8, params.windSpeedMs * 0.35);
  const velocityRatioVjVa = stackExitVelocityMs / vWindEff;
  const recirculationRectPct = Math.max(0.2, Math.min(8, 6.2 * Math.exp(-0.56 * velocityRatioVjVa)));
  const recirculationRoundPct = Math.max(0.05, Math.min(4, 2.6 * Math.exp(-0.68 * velocityRatioVjVa)));
  const vibFreqHz = Math.max(1, bpfHz);
  const allowableVibDoubleAmpMils = Math.min(40, (0.15 / vibFreqHz) * 1000); // Eq. 19: A_d = 0.150 / f (in)
  const peakVibVelocityRefMmS = Math.PI * vibFreqHz * ((allowableVibDoubleAmpMils / 1000) * 25.4); // Eq. 18 (mm/s)

  // Eq. 15-16: Tower-attributable pumping head (static lift + spray nozzle pressure + riser friction)
  const staticLiftM = Math.max(3.5, params.towerHeight * 0.78);
  const nozzlePressureM = 2.8;
  const riserFrictionM = 1.1;
  const towerPumpHeadM = staticLiftM + nozzlePressureM + riserFrictionM;
  const flowGpmTotal = params.waterFlowM3h * M3H_TO_GPM;
  const headFt = towerPumpHeadM * 3.28084;
  const pumpEff = 0.78;
  const pumpBhp = (flowGpmTotal * headFt * 1.0 * 8.33) / (33000 * pumpEff);
  const pumpPowerKw = pumpBhp * 0.7457;

  // Eq. 3 & 4 rule-of-thumb cross-checks
  const rangeF = rangeC * 1.8;
  const evapRuleM3h = (flowGpmTotal * rangeF * 0.0008) / M3H_TO_GPM;
  const driftRuleM3h = (flowGpmTotal * 0.0002) / M3H_TO_GPM;

  // Approach vs Tower Size sensitivity factor (Fig. 27, normalized at 10°F ≈ 5.56°C)
  const approachF = Math.max(3, approachC * 1.8);
  const sizeFactorVs10F = Math.pow(10 / approachF, 0.92);

  // Rough NC equivalence at observer distance
  const estNc = Math.round(Math.max(15, splAtObserverDba - 8));
  const recommendedNcBand =
    estNc <= 30 ? 'NC 20–30 (Executive / Quiet)'
      : estNc <= 40 ? 'NC 30–40 (Office / Library)'
        : estNc <= 50 ? 'NC 40–50 (Drafting / Retail)'
          : estNc <= 60 ? 'NC 50–60 (Clerical / Shop)'
            : 'NC > 60 (Industrial / Mech. Room)';

  // Cooling Tower Thermal Design Manual (5th Ed., Ch. 1–22) live metrics
  const specificVolumeInM3Kg = (0.28705 * (params.tDryBulb + 273.15)) / Math.max(10, pAtmKpa - (humidityRatioIn * pAtmKpa) / (0.621945 + humidityRatioIn));
  // Ch. 2 Ex. 2-3: Iterate exit air saturation temperature matching hOutletAir
  let tExLo = tWetBulbActual;
  let tExHi = Math.max(tWetBulbActual + 2, params.tHot + 8);
  for (let iter = 0; iter < 22; iter++) {
    const mid = 0.5 * (tExLo + tExHi);
    if (saturatedEnthalpyKjKg(mid, pAtmKpa) < hOutletAir) tExLo = mid;
    else tExHi = mid;
  }
  const exitAirTempActualC = 0.5 * (tExLo + tExHi);
  const pwsExAct = saturationVaporPressureKpa(exitAirTempActualC);
  const wOutAct = Math.max(humidityRatioIn, humidityRatio(Math.min(pwsExAct, pAtmKpa * 0.92), pAtmKpa));
  const evapAirSidePct = ((wOutAct - humidityRatioIn) / Math.max(0.1, lgRatio)) * 100;
  const latentHeatRemovalPct = Math.min(
    99,
    Math.max(40, (((wOutAct - humidityRatioIn) * 2418) / Math.max(1, hOutletAir - hInletAir)) * 100),
  );
  const pressureRatio = totalStaticPressurePa / Math.max(0.5, qDynLouver);
  const exitVelVs10MphRatio = stackExitVelocityMs / 4.47; // 10 mph = 4.47 m/s
  const fanCoveragePct = (fanArea / Math.max(1, cellArea)) * 100;
  const bhpPerBlade = (shaftPowerKw / 0.7457) / Math.max(1, params.fanBlades);
  const airSealDiskMinM = params.fanDiameter * 0.2;
  const airSealDiskMaxM = params.fanDiameter * 0.25;
  const hubRadius = (airSealDiskMinM + airSealDiskMaxM) / 4;
  const netFanAreaM2 = Math.max(1, fanArea - Math.PI * hubRadius * hubRadius);
  const estFanWeightN = bladeMassKg * params.fanBlades * 1.45 * 9.81;
  const fanAxialThrustKn = (fanTotalPressurePa * netFanAreaM2 + estFanWeightN) / 1000;
  const stackHeightM = Math.max(0.95, params.fanDiameter * 0.72);
  const venturiHeightM = Math.max(0.35, stackHeightM - 0.15 * params.fanDiameter - 0.25);
  const mrlStackEffPct = Math.min(82, Math.max(55, (0.8 - 0.2 * (venturiHeightM / Math.max(0.8, params.fanDiameter))) * 100));
  const hudsonStackEffPct = 70.0;
  const stackHeightRatio = stackHeightM / Math.max(0.8, params.fanDiameter);

  return {
    atmPressureKpa: pAtmKpa,
    airDensity,
    waterDensity,
    tWetBulbActual,
    relHumidityPct,
    hInletAir,
    hOutletAir,
    hSatIn,
    hSatOut,
    humidityRatioIn,
    humidityRatioOut,

    massWaterKgS,
    massAirKgS,
    lgRatio,
    tColdPredicted,
    rangeC,
    approachC,
    heatDutyKw,
    heatDutyRt,
    thermalEfficiencyPct,
    kaVLRequired,
    kaVLAvailable,
    capabilityPct,
    merkelSteps: designMerkel.steps,

    evaporationM3h,
    driftM3h,
    blowdownM3h,
    makeupM3h,
    evapPct,

    airflowM3s,
    airflowCfm,
    fanRpm,
    tipSpeedMs,
    louverVelocityMs,
    fillFaceVelocityMs,
    stackExitVelocityMs,
    reynoldsFill,
    velocityRegainPa,
    totalStaticPressurePa,
    dynamicPressurePa,
    fanTotalPressurePa,
    fanEfficiencyPct,
    motorEfficiencyPct,
    shaftPowerKw,
    motorPowerKw,
    annualEnergyKwh,
    annualEnergyCostUsd,
    annualCo2Tons,
    plumeRiseM,
    pressureDrops,
    bpfHz,

    dryMassTon,
    operatingWaterMassTon,
    totalOperatingMassTon,
    windPressurePa,
    windForceKn,
    overturningMomentKnm,
    seismicBaseShearKn,
    basinHydrostaticKpa,
    columnAxialKn,
    columnBucklingCriticalKn,
    bladeCentrifugalForceKn,
    bladeRootStressMpa,
    bladeTipDeflectionMm,
    casingMaxStressMpa,
    basinWallStressMpa,
    maxVonMisesMpa,
    minFos,
    feaChecks,

    soundPowerFanDba,
    soundPowerWaterDba,
    soundPowerMechDba,
    totalSoundPowerDba,
    splAtObserverDba,
    splAt1mDba,
    splAt15mDba,
    splAt50mDba,
    noiseStatus,
    octaveBands,
    waterQuality: {
      caPpm,
      sulfatePpm,
      alkPpm,
      silicaPpm,
      tdsPpm,
      effectivePh,
      pHs,
      lsi,
      lsiStatus,
      rsi,
      rsiStatus,
      concentrationRatioCr,
      cocActual,
      evaporationGpm,
      blowdownGpm,
      makeupGpm,
      waterSavedVs2CycM3h,
      waterSavedVs2CycPct,
      moDailyLbs,
      moMahlPct,
      blowdownTempC,
      blowdownTempF,
      complianceChecks,
      overallCompliant,
      hasSurcharge,
    },
    fundamentals: {
      velocityRatioVjVa,
      recirculationRectPct,
      recirculationRoundPct,
      allowableVibDoubleAmpMils,
      peakVibVelocityRefMmS,
      towerPumpHeadM,
      pumpPowerKw,
      evapRuleM3h,
      driftRuleM3h,
      sizeFactorVs10F,
      recommendedNcBand,
    },
    thermalDesign: {
      specificVolumeInM3Kg,
      exitAirTempActualC,
      evapAirSidePct,
      latentHeatRemovalPct,
      pressureRatio,
      exitVelVs10MphRatio,
      fanCoveragePct,
      bhpPerBlade,
      fanAxialThrustKn,
      mrlStackEffPct,
      hudsonStackEffPct,
      stackHeightRatio,
      airSealDiskMinM,
      airSealDiskMaxM,
    },
  };
}

/** Generate curve points for Merkel h_s(T) vs h_a(T) enthalpy diagram */
export function buildCoolingCurveData(params: SimParams, res: SimResults) {
  const points = [];
  const tStart = res.tColdPredicted;
  const tEnd = params.tHot;
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const frac = i / n;
    const tW = tStart + frac * (tEnd - tStart);
    const hSat = saturatedEnthalpyKjKg(tW, res.atmPressureKpa);
    const hAir = res.hInletAir + res.lgRatio * CP_WATER * (tW - tStart);
    points.push({
      temp: Number(tW.toFixed(1)),
      hSat: Number(hSat.toFixed(1)),
      hAir: Number(hAir.toFixed(1)),
      driving: Number((hSat - hAir).toFixed(1)),
    });
  }
  return points;
}

/** Generate CTI Demand vs Characteristic Curve (KaV/L vs L/G) */
export function buildCharacteristicCurveData(params: SimParams, res: SimResults) {
  const fillChar = getFillCharacteristics(params.fillType, params.fillHeight);
  const points = [];
  for (let i = 0; i <= 14; i++) {
    const lg = 0.5 + i * 0.16;
    const avail = fillChar.c * Math.pow(lg, -fillChar.n);
    const req = computeMerkelKaVL(
      Math.max(res.tWetBulbActual + 0.8, params.tColdTarget),
      params.tHot,
      res.hInletAir,
      lg,
      res.atmPressureKpa,
    ).kaVL;
    points.push({
      lg: Number(lg.toFixed(2)),
      available: Number(Math.min(6, avail).toFixed(2)),
      demand: Number(Math.min(6, req).toFixed(2)),
    });
  }
  return points;
}

/** Generate Fan P-Q curve vs System Resistance parabola */
export function buildFanSystemCurveData(params: SimParams, res: SimResults) {
  const qOp = Math.max(20, res.airflowM3s);
  const pOp = Math.max(30, res.totalStaticPressurePa);
  const kSys = pOp / (qOp * qOp);
  const pShutoff = pOp * 1.48;
  const qFree = qOp * 1.42;
  const points = [];
  for (let i = 0; i <= 14; i++) {
    const q = (qFree * i) / 14;
    const fanP = Math.max(0, pShutoff * (1 - 0.32 * Math.pow(q / qFree, 1.35) - 0.68 * Math.pow(q / qFree, 2.4)));
    const sysP = kSys * q * q;
    points.push({
      q: Number(q.toFixed(1)),
      fanStatic: Number(fanP.toFixed(1)),
      systemRes: Number(sysP.toFixed(1)),
    });
  }
  return points;
}

/** Generate VFD Affinity Curve (Power & Duty vs VFD %) */
export function buildVfdCurveData(params: SimParams) {
  const points = [];
  for (let vfd = 30; vfd <= 110; vfd += 10) {
    const r = runSimulation({ ...params, vfdPercent: vfd });
    points.push({
      vfd,
      powerKw: Number(r.motorPowerKw.toFixed(1)),
      dutyMw: Number((r.heatDutyKw / 1000).toFixed(2)),
      approach: Number(r.approachC.toFixed(1)),
      spl: Number(r.splAtObserverDba.toFixed(1)),
    });
  }
  return points;
}

/** Generate Water Balance vs Cycles of Concentration */
export function buildWaterCocCurveData(params: SimParams) {
  const points = [];
  for (let coc = 2; coc <= 8; coc += 0.5) {
    const r = runSimulation({ ...params, cyclesOfConc: coc });
    points.push({
      coc: Number(coc.toFixed(1)),
      evaporation: Number(r.evaporationM3h.toFixed(2)),
      blowdown: Number(r.blowdownM3h.toFixed(2)),
      makeup: Number(r.makeupM3h.toFixed(2)),
    });
  }
  return points;
}

/** Generate Wet-Bulb sweep (Approach & T_cold vs T_wb) */
export function buildWetBulbCurveData(params: SimParams) {
  const points = [];
  for (let twb = 18; twb <= 32; twb += 2) {
    const r = runSimulation({
      ...params,
      tWetBulb: twb,
      tDryBulb: Math.max(params.tDryBulb, twb + 3),
    });
    points.push({
      twb,
      tCold: Number(r.tColdPredicted.toFixed(1)),
      approach: Number(r.approachC.toFixed(1)),
      dutyMw: Number((r.heatDutyKw / 1000).toFixed(2)),
    });
  }
  return points;
}

/** Generate Noise attenuation curve vs distance (m) */
export function buildNoiseDistanceData(params: SimParams, res: SimResults) {
  const distances = [1, 2, 5, 10, 15, 25, 40, 60, 80, 100, 150, 200];
  return distances.map((d) => {
    const spl = Math.max(25, res.totalSoundPowerDba - (20 * Math.log10(d) + 8.0) - d * 0.012);
    return {
      distance: d,
      spl: Number(spl.toFixed(1)),
      indLimit: 70,
      resLimit: 55,
      isCurrent: Math.abs(d - params.observerDistM) <= 2,
    };
  });
}

/** Generate JEA BMP Table 4 style Makeup/Blowdown/Evap vs Cycles curve (2 to 8 cycles) */
export function buildJeaMakeupCyclesCurve(params: SimParams, res: SimResults) {
  const M3H_TO_GPM = 4.40287;
  const rows = [];
  for (let coc = 2; coc <= 8; coc += 0.5) {
    const blowM3h = Math.max(0.05, res.evaporationM3h / (coc - 1) - res.driftM3h);
    const makeM3h = res.evaporationM3h + res.driftM3h + blowM3h;
    const tds = params.makeupTdsPpm * coc;
    const ca = params.makeupCaPpm * coc;
    const alk = params.makeupAlkPpm * coc;
    const natPh = Math.min(9.4, params.makeupPh + 1.66 * Math.log10(coc));
    const effPh = params.useAcidControl ? params.targetPhAcid : natPh;
    const pHs =
      9.3 +
      (Math.log10(Math.max(10, tds)) - 1) / 10 +
      (-13.12 * Math.log10(res.tColdPredicted + 273.15) + 34.55) -
      (Math.log10(Math.max(1, ca)) - 0.4 + Math.log10(Math.max(1, alk)));
    rows.push({
      coc: Number(coc.toFixed(1)),
      evapM3h: Number(res.evaporationM3h.toFixed(2)),
      blowM3h: Number(blowM3h.toFixed(2)),
      makeupM3h: Number(makeM3h.toFixed(2)),
      makeupGpm: Number((makeM3h * M3H_TO_GPM).toFixed(1)),
      blowGpm: Number((blowM3h * M3H_TO_GPM).toFixed(1)),
      lsi: Number((effPh - pHs).toFixed(2)),
      cr: Number((blowM3h / Math.max(0.05, makeM3h)).toFixed(3)),
    });
  }
  return rows;
}

/** Eq. 17 — Hot-Water Bypass Flow Control (Cooling Tower Fundamentals, p. 77) */
export function evalBypassMixingFlow(
  processFlow: number,
  hotTemp: number,
  allowableInletTemp: number,
  coldTemp: number,
): { bypassFlow: number; totalTowerFlow: number; needed: boolean } {
  if (hotTemp <= allowableInletTemp || allowableInletTemp <= coldTemp) {
    return { bypassFlow: 0, totalTowerFlow: processFlow, needed: false };
  }
  const bypassFlow = (processFlow * (hotTemp - coldTemp)) / (allowableInletTemp - coldTemp) - processFlow;
  return { bypassFlow: Math.max(0, bypassFlow), totalTowerFlow: processFlow + Math.max(0, bypassFlow), needed: true };
}

/** Eq. 20 — Basin Electric Immersion Freeze Protection Heater (Cooling Tower Fundamentals, p. 89) */
export function evalFreezeHeaterKw(heatLossBtuHr: number): number {
  return Math.max(0, heatLossBtuHr / 3412);
}

/** Eqs. 23–25 — Thermal Performance Test Capability Calculator (CTI ATC-105 / ASME PTC-23) */
export function evalThermalCapabilityTest(input: {
  designFlow: number;
  designFanPower: number;
  designRatingFactor: number;
  testFlow: number;
  testFanPower: number;
  testRatingFactor: number;
}): {
  adjustedTestFlow: number;
  cuRequired: number;
  cuAvailable: number;
  capabilityPct: number;
  passes: boolean;
} {
  const powerRatio = input.designFanPower / Math.max(0.1, input.testFanPower);
  const adjustedTestFlow = input.testFlow * Math.pow(powerRatio, 1 / 3);
  const cuRequired = input.designFlow * input.designRatingFactor;
  const cuAvailable = adjustedTestFlow * input.testRatingFactor;
  const capabilityPct = (cuAvailable / Math.max(0.01, cuRequired)) * 100;
  return {
    adjustedTestFlow,
    cuRequired,
    cuAvailable,
    capabilityPct,
    passes: capabilityPct >= 100,
  };
}

/** Ch. 5 (pp. 28–31) — Wall & Column Bypass Water Effect on Range and KaV/L Demand */
export function evalWallBypassEffect(
  params: SimParams,
  res: SimResults,
  bypassPct: number,
): {
  actualRangeC: number;
  towerColdTempC: number;
  lgEffective: number;
  ntuBase: number;
  ntuWithBypass: number;
  ntuPenaltyPct: number;
} {
  const bpFrac = Math.min(0.25, Math.max(0, bypassPct / 100));
  const designRange = Math.max(0.5, res.rangeC);
  const actualRangeC = designRange / Math.max(0.5, 1 - bpFrac);
  const towerColdTempC = params.tHot - actualRangeC;
  const lgEffective = res.lgRatio * (1 - bpFrac);
  const ntuBase = computeMerkelKaVL(res.tColdPredicted, params.tHot, res.hInletAir, res.lgRatio, res.atmPressureKpa).kaVL;
  const ntuWithBypass = computeMerkelKaVL(
    Math.max(res.tWetBulbActual + 0.5, towerColdTempC),
    params.tHot,
    res.hInletAir,
    Math.max(0.15, lgEffective),
    res.atmPressureKpa,
  ).kaVL;
  const ntuPenaltyPct = ((ntuWithBypass - ntuBase) / Math.max(0.05, ntuBase)) * 100;
  return { actualRangeC, towerColdTempC, lgEffective, ntuBase, ntuWithBypass, ntuPenaltyPct };
}

/** Ch. 14 (p. 71) — Characteristic Curve Slope m from Two Test Points */
export function evalCharSlopeTwoPoints(lg1: number, ntu1: number, lg2: number, ntu2: number): number {
  const denom = Math.log10(Math.max(0.001, lg2 / Math.max(0.001, lg1)));
  if (Math.abs(denom) < 1e-6) return 0;
  return Math.log10(Math.max(0.001, ntu1 / Math.max(0.001, ntu2))) / denom;
}

export type OffDesignMethod = 'constBhp' | 'constPitch' | 'constGas';

/** Ch. 16–17 (pp. 75–89) — Off-Design Tower Performance Curves (T_cold vs T_wb at 90%/100%/110% Flow) */
export function buildOffDesignPerformanceCurves(
  params: SimParams,
  res: SimResults,
  method: OffDesignMethod,
) {
  const fillChar = getFillCharacteristics(params.fillType, params.fillHeight);
  const pAtm = res.atmPressureKpa;
  const tWbDesign = res.tWetBulbActual;
  const rangeDsn = Math.max(1, res.rangeC);
  const tExDsn = res.thermalDesign.exitAirTempActualC;
  const wExDsn = humidityRatio(Math.min(saturationVaporPressureKpa(tExDsn), pAtm * 0.9), pAtm);
  const rhoExDsn = airDensityKgM3(tExDsn, pAtm, wExDsn);
  const svExDsn = 1 / Math.max(0.4, rhoExDsn);

  const wbs: number[] = [];
  for (let d = -8; d <= 4; d += 2) {
    wbs.push(Number(Math.max(12, Math.min(34, tWbDesign + d)).toFixed(1)));
  }

  return wbs.map((twb) => {
    const tDbOff = Math.max(twb + 2, twb + (params.tDryBulb - tWbDesign));
    const { h: hInOff } = moistAirEnthalpyFromWb(tDbOff, twb, pAtm);

    const solveForFlowRatio = (flowRatio: number) => {
      // Iterative exit-air density adjustment (simplified Ch. 16 eqs. 16-6 / 16-14 / 16-22)
      let lgOff = res.lgRatio * flowRatio;
      let tCold = twb + res.approachC;
      for (let k = 0; k < 4; k++) {
        const hOutEst = hInOff + lgOff * CP_WATER * rangeDsn;
        let lo = twb;
        let hi = twb + rangeDsn + 20;
        for (let i = 0; i < 16; i++) {
          const mid = 0.5 * (lo + hi);
          if (saturatedEnthalpyKjKg(mid, pAtm) < hOutEst) lo = mid;
          else hi = mid;
        }
        const tExOff = 0.5 * (lo + hi);
        const wExOff = humidityRatio(Math.min(saturationVaporPressureKpa(tExOff), pAtm * 0.9), pAtm);
        const rhoExOff = airDensityKgM3(tExOff, pAtm, wExOff);
        const svExOff = 1 / Math.max(0.4, rhoExOff);

        if (method === 'constBhp') {
          lgOff = res.lgRatio * flowRatio * Math.pow(rhoExOff / rhoExDsn, 1 / 3) * (svExOff / svExDsn);
        } else if (method === 'constPitch') {
          lgOff = res.lgRatio * flowRatio * (svExOff / svExDsn);
        } else {
          lgOff = res.lgRatio * flowRatio;
        }
        const kaVL = fillChar.c * Math.pow(Math.max(0.25, lgOff), -fillChar.n);
        tCold = solvePredictedTCold(twb + rangeDsn + 18, twb, hInOff, lgOff, kaVL, pAtm);
        // Solve properly for fixed range = rangeDsn by finding CWT satisfying Merkel(CWT, CWT+rangeDsn) = kaVL
        let cLo = twb + 0.5;
        let cHi = twb + 28;
        for (let it = 0; it < 20; it++) {
          const mid = 0.5 * (cLo + cHi);
          const req = computeMerkelKaVL(mid, mid + rangeDsn, hInOff, lgOff, pAtm).kaVL;
          if (req > kaVL) cLo = mid;
          else cHi = mid;
        }
        tCold = 0.5 * (cLo + cHi);
      }
      return Number(tCold.toFixed(2));
    };

    return {
      twb,
      flow90: solveForFlowRatio(0.9),
      flow100: solveForFlowRatio(1.0),
      flow110: solveForFlowRatio(1.1),
      designMarker: Math.abs(twb - tWbDesign) < 0.2 ? Number((res.tColdPredicted).toFixed(2)) : undefined,
    };
  });
}

/** Ch. 19 (pp. 92–93) — Field Pumping Head Test Correction */
export function evalFieldPumpHeadTest(input: {
  staticLiftFt: number;
  gaugeHeightFt: number;
  gaugePsig: number;
  pipeIdIn: number;
  eqLengthFt: number;
  frictionPer100Ft: number;
  testGpm: number;
  designGpm: number;
}): {
  frictionLossFt: number;
  velocityFtS: number;
  velocityHeadFt: number;
  staticPressAtInletFt: number;
  testPumpHeadFt: number;
  correctedDesignHeadFt: number;
} {
  const frictionLossFt = (input.frictionPer100Ft / 100) * input.eqLengthFt;
  const staticPressAtInletFt = input.gaugePsig * 2.309 - (input.staticLiftFt - input.gaugeHeightFt) - frictionLossFt;
  const pipeAreaFt2 = (Math.PI / 4) * Math.pow(Math.max(1, input.pipeIdIn) / 12, 2);
  const velocityFtS = (input.testGpm * 0.13368 / 60) / pipeAreaFt2;
  const velocityHeadFt = (velocityFtS * velocityFtS) / (2 * 32.174);
  const testPumpHeadFt = staticPressAtInletFt + velocityHeadFt + input.staticLiftFt;
  const flowRatio = input.designGpm / Math.max(1, input.testGpm);
  const correctedTotalHead = (testPumpHeadFt - input.staticLiftFt) * flowRatio * flowRatio;
  const correctedDesignHeadFt = correctedTotalHead + input.staticLiftFt;
  return {
    frictionLossFt,
    velocityFtS,
    velocityHeadFt,
    staticPressAtInletFt,
    testPumpHeadFt,
    correctedDesignHeadFt,
  };
}

/** Ch. 20 (p. 95) — Motor Feeder Line kW & Voltage Loss */
export function evalLineVoltageLoss(input: {
  cableLengthFt: number;
  rDcPer1000Ft: number;
  acFactor: number;
  currentAmps: number;
  voltageV: number;
  powerFactor: number;
  motorEffPct: number;
}): {
  acResistanceOhm: number;
  kwLineLoss: number;
  measuredKwMcc: number;
  netMotorKwInput: number;
  motorShaftBhp: number;
} {
  const acResistanceOhm = input.rDcPer1000Ft * (input.cableLengthFt / 1000) * input.acFactor;
  const kwLineLoss = (3 * input.currentAmps * input.currentAmps * acResistanceOhm) / 1000;
  const measuredKwMcc = (Math.sqrt(3) * input.currentAmps * input.voltageV * input.powerFactor) / 1000;
  const netMotorKwInput = Math.max(0, measuredKwMcc - kwLineLoss);
  const motorShaftBhp = (netMotorKwInput * (input.motorEffPct / 100)) / 0.7457;
  return { acResistanceOhm, kwLineLoss, measuredKwMcc, netMotorKwInput, motorShaftBhp };
}

/** Ch. 21 (pp. 97–102) — Tower Capability by CTI-KaV/L Characteristic Curve Intersection */
export function evalCtiKavlCapability(input: {
  designFlowGpm: number;
  designHotF: number;
  designColdF: number;
  designWbF: number;
  designLg: number;
  designFanHp: number;
  slopeM: number; // positive magnitude e.g. 0.60 or 0.80
  testFlowGpm: number;
  testHotF: number;
  testColdF: number;
  testWbF: number;
  testFanHp: number;
}): {
  lgTest: number;
  ntuDesign: number;
  ntuTest: number;
  cTest: number;
  lgIntersection: number;
  capabilityPct: number;
  passes: boolean;
} {
  const toC = (f: number) => ((f - 32) * 5) / 9;
  const pAtm = 101.325;
  const m = Math.max(0.2, Math.abs(input.slopeM));
  const hInDsn = saturatedEnthalpyKjKg(toC(input.designWbF), pAtm);
  const hInTest = saturatedEnthalpyKjKg(toC(input.testWbF), pAtm);
  const lgTest = input.designLg * (input.testFlowGpm / Math.max(1, input.designFlowGpm)) * Math.pow(input.designFanHp / Math.max(0.5, input.testFanHp), 1 / 3);
  const ntuDesign = computeMerkelKaVL(toC(input.designColdF), toC(input.designHotF), hInDsn, input.designLg, pAtm).kaVL;
  const ntuTest = computeMerkelKaVL(toC(input.testColdF), toC(input.testHotF), hInTest, lgTest, pAtm).kaVL;
  const cTest = ntuTest * Math.pow(Math.max(0.1, lgTest), m);

  // Solve L/G intersection where cTest * (L/G)^(-m) === designDemand(L/G)
  let lo = 0.25;
  let hi = 4.0;
  for (let i = 0; i < 28; i++) {
    const mid = 0.5 * (lo + hi);
    const charVal = cTest * Math.pow(mid, -m);
    const demVal = computeMerkelKaVL(toC(input.designColdF), toC(input.designHotF), hInDsn, mid, pAtm).kaVL;
    if (charVal > demVal) lo = mid;
    else hi = mid;
  }
  const lgIntersection = 0.5 * (lo + hi);
  const capabilityPct = (lgIntersection / Math.max(0.05, input.designLg)) * 100;
  return {
    lgTest,
    ntuDesign,
    ntuTest,
    cTest,
    lgIntersection,
    capabilityPct,
    passes: capabilityPct >= 100,
  };
}

