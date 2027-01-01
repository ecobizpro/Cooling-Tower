export type Lang = 'id' | 'en';

export type TabId =
  | 'cad'
  | 'catalog'
  | 'drawing'
  | 'thermo'
  | 'fea'
  | 'cfd'
  | 'noise'
  | 'curves'
  | 'formulas'
  | 'water'
  | 'fundamentals'
  | 'manual'
  | 'glossary'
  | 'workflow'
  | 'auditor'
  | 'problem'
  | 'solver'
  | 'rps';

export type ContourMode = 'cad' | 'cfd' | 'thermal' | 'fea' | 'acoustic';
export type DisplayMode = 'shadedEdges' | 'shaded' | 'wireframe' | 'translucent';
export type CutawayMode = 'closed' | 'half' | 'quarter';
export type CameraPreset = 'iso' | 'front' | 'rear' | 'side' | 'top' | 'bottom' | 'fan';
export type InspectorTab = 'geom' | 'thermo' | 'fea' | 'cfd' | 'noise';
export type ScenarioId = 'standard' | 'peak' | 'summer' | 'eco' | 'fanTrip';
export type FillType = 'film_pvc' | 'splash_grid' | 'high_eff';

export interface SimParams {
  // Crossflow Series XF Catalog Model selection (drives 3D CAD cell count & specs)
  seriesModelId?: string;
  seriesCells?: number;

  // Geometry
  towerWidth: number;       // m (square cell width, 6 - 14 m)
  towerHeight: number;      // m (casing height excluding fan stack, 5 - 10 m)
  fillHeight: number;       // m (fill media height, 1.2 - 3.0 m)
  fanDiameter: number;      // m (axial fan diameter, 3.6 - 8.5 m)
  fanBlades: number;        // 4, 6, 8
  bladePitchDeg: number;    // degrees (8 - 22)
  fillType: FillType;

  // Thermodynamics & Process
  waterFlowM3h: number;     // m^3/h
  tHot: number;             // deg C (hot water inlet)
  tColdTarget: number;      // deg C (design cold water outlet)
  tDryBulb: number;         // deg C (ambient dry bulb)
  tWetBulb: number;         // deg C (ambient wet bulb)
  cyclesOfConc: number;     // CoC (2 - 8)
  elevationM: number;       // m above sea level (0 - 2000)

  // CFD & Fan Drive
  vfdPercent: number;       // % (0 - 110)
  fanRatedRpm: number;      // RPM at 100%
  louverAngleDeg: number;   // deg (25 - 65)
  windSpeedMs: number;      // m/s (0 - 45) for FEA wind load & plume

  // FEA Structural
  seismicZone: number;      // Ss coeff (0.1 - 1.2 g)
  safetyFactorTarget: number; // e.g., 2.0
  casingThicknessMm: number;  // FRP mm (6 - 16)

  // Acoustic
  observerDistM: number;    // m (1 - 200)
  barrierAttenDb: number;   // dB optional acoustic louver / barrier (0 - 15)

  // Economics
  electricityRateUsd: number; // $/kWh
  operatingHoursYr: number;   // h/yr

  // Water Chemistry & JEA BMP Compliance
  jeaDistrict: 'I' | 'II' | 'III' | 'IV' | 'V';
  makeupCaPpm: number;        // Calcium hardness as CaCO3 (ppm)
  makeupSulfatePpm: number;   // Sulfate (ppm)
  makeupAlkPpm: number;       // M Alkalinity as CaCO3 (ppm)
  makeupSilicaPpm: number;    // Silica SiO2 (ppm)
  makeupTdsPpm: number;       // TDS (ppm)
  makeupPh: number;           // Makeup pH (SU)
  useMolybdate: boolean;      // Molybdate corrosion inhibitor (PROHIBITED in JEA sewer)
  useAcidControl: boolean;    // Sulfuric acid pH depression to control LSI
  targetPhAcid: number;       // Target controlled pH when acid feed active
  biocideProgram: 'chlorine' | 'bromine' | 'isothiazolin' | 'ozone' | 'quat';
  copperPpm: number;          // Blowdown copper (mg/L)
  leadPpm: number;            // Blowdown lead (mg/L)
  codPpm: number;             // Blowdown COD (mg/L)
  tssPpm: number;             // Blowdown TSS (mg/L)
  oilSgtHemPpm: number;       // SGT-HEM oil & grease (mg/L)
}

export interface MerkelStep {
  i: number;
  tWater: number;
  hSat: number;
  hAir: number;
  drivingForce: number;
  invDeltaH: number;
}

export interface OctaveBandPoint {
  freq: number;
  label: string;
  aWeight: number;
  fanLw: number;
  waterLw: number;
  mechLw: number;
  totalLw: number;
  totalLwA: number;
  splAtDist: number;
  splAtDistA: number;
}

export interface PressureDropItem {
  id: string;
  nameId: string;
  nameEn: string;
  dpPa: number;
  pct: number;
  color: string;
}

export interface FeaCheckItem {
  id: string;
  componentId: string;
  componentEn: string;
  stressMpa: number;
  allowableMpa: number;
  utilization: number;
  fos: number;
  status: 'pass' | 'warn' | 'fail';
}

export interface SimResults {
  // Psychrometrics
  atmPressureKpa: number;
  airDensity: number;
  waterDensity: number;
  tWetBulbActual: number;
  relHumidityPct: number;
  hInletAir: number;       // kJ/kg dry air
  hOutletAir: number;      // kJ/kg dry air
  hSatIn: number;          // at tCold
  hSatOut: number;         // at tHot
  humidityRatioIn: number; // kg/kg
  humidityRatioOut: number;// kg/kg

  // Thermodynamics & Merkel
  massWaterKgS: number;
  massAirKgS: number;
  lgRatio: number;
  tColdPredicted: number;
  rangeC: number;
  approachC: number;
  heatDutyKw: number;
  heatDutyRt: number;
  thermalEfficiencyPct: number;
  kaVLRequired: number;
  kaVLAvailable: number;
  capabilityPct: number;
  merkelSteps: MerkelStep[];

  // Water Balance (m^3/h)
  evaporationM3h: number;
  driftM3h: number;
  blowdownM3h: number;
  makeupM3h: number;
  evapPct: number;

  // CFD & Fan Aerodynamics
  airflowM3s: number;
  airflowCfm: number;
  fanRpm: number;
  tipSpeedMs: number;
  louverVelocityMs: number;
  fillFaceVelocityMs: number;
  stackExitVelocityMs: number;
  reynoldsFill: number;
  velocityRegainPa: number;
  totalStaticPressurePa: number;
  dynamicPressurePa: number;
  fanTotalPressurePa: number;
  fanEfficiencyPct: number;
  motorEfficiencyPct: number;
  shaftPowerKw: number;
  motorPowerKw: number;
  annualEnergyKwh: number;
  annualEnergyCostUsd: number;
  annualCo2Tons: number;
  plumeRiseM: number;
  pressureDrops: PressureDropItem[];
  bpfHz: number;

  // FEA Structural
  dryMassTon: number;
  operatingWaterMassTon: number;
  totalOperatingMassTon: number;
  windPressurePa: number;
  windForceKn: number;
  overturningMomentKnm: number;
  seismicBaseShearKn: number;
  basinHydrostaticKpa: number;
  columnAxialKn: number;
  columnBucklingCriticalKn: number;
  bladeCentrifugalForceKn: number;
  bladeRootStressMpa: number;
  bladeTipDeflectionMm: number;
  casingMaxStressMpa: number;
  basinWallStressMpa: number;
  maxVonMisesMpa: number;
  minFos: number;
  feaChecks: FeaCheckItem[];

  // Acoustics
  soundPowerFanDba: number;
  soundPowerWaterDba: number;
  soundPowerMechDba: number;
  totalSoundPowerDba: number;
  splAtObserverDba: number;
  splAt1mDba: number;
  splAt15mDba: number;
  splAt50mDba: number;
  noiseStatus: 'compliant' | 'caution' | 'exceed';
  octaveBands: OctaveBandPoint[];

  // Water Chemistry, LSI & JEA BMP Compliance
  waterQuality: {
    caPpm: number;
    sulfatePpm: number;
    alkPpm: number;
    silicaPpm: number;
    tdsPpm: number;
    effectivePh: number;
    pHs: number;
    lsi: number;
    lsiStatus: 'corrosive' | 'balanced' | 'mild_scale' | 'severe_scale';
    rsi: number;
    rsiStatus: 'scaling' | 'balanced' | 'corrosive';
    concentrationRatioCr: number; // B / M (per JEA BMP p.9)
    cocActual: number;            // M / B
    evaporationGpm: number;
    blowdownGpm: number;
    makeupGpm: number;
    waterSavedVs2CycM3h: number;
    waterSavedVs2CycPct: number;
    moDailyLbs: number;           // Molybdenum discharge mass (lbs/day) if active
    moMahlPct: number;            // % of 12.3 lbs/day JEA MAHL
    blowdownTempC: number;
    blowdownTempF: number;
    complianceChecks: {
      id: string;
      paramId: string;
      paramEn: string;
      valueLabel: string;
      limitLabel: string;
      status: 'pass' | 'warn' | 'fail';
    }[];
    overallCompliant: boolean;
    hasSurcharge: boolean;
  };

  // Cooling Tower Fundamentals (Hensley, 2nd Ed., 2009)
  fundamentals: {
    velocityRatioVjVa: number;       // V_j / V_a
    recirculationRectPct: number;    // Fig. 35 rectilinear est. (%)
    recirculationRoundPct: number;   // Fig. 35 round tower est. (%)
    allowableVibDoubleAmpMils: number; // Eq. 19: (0.150 / f) * 1000 mils
    peakVibVelocityRefMmS: number;   // Eq. 18 reference (pi * f * A_d)
    towerPumpHeadM: number;          // H_t static lift + nozzle + riser friction (m)
    pumpPowerKw: number;             // Eq. 15-16 tower-attributable pump power (kW)
    evapRuleM3h: number;             // Eq. 3: gpm * R_F * 0.0008 -> m³/h
    driftRuleM3h: number;            // Eq. 4: historical 0.02% rule -> m³/h
    sizeFactorVs10F: number;         // Fig. 27 relative tower size factor vs 10°F approach
    recommendedNcBand: string;       // Nearest indoor NC context from SPL @ observer
  };

  // Cooling Tower Thermal Design Manual (5th Ed., Ch. 1–22)
  thermalDesign: {
    specificVolumeInM3Kg: number;    // Ch. 1 moist air specific volume (m³/kg dry air)
    exitAirTempActualC: number;      // Ch. 2 Ex. 2-3 iterated saturated exit air temp (°C)
    evapAirSidePct: number;          // Ch. 12 Ex. 12-1 (w2 - w1) / (L/G) * 100 (%)
    latentHeatRemovalPct: number;    // Ch. 12 Ex. 12-2 [(w2 - w1)*h_fg]/(h2 - h1)*100 (%)
    pressureRatio: number;           // Ch. 10 static dP / inlet dynamic pressure (target >= 5)
    exitVelVs10MphRatio: number;     // Ch. 10 V_exit / 4.47 m/s (target >= 1.4)
    fanCoveragePct: number;          // Ch. 9–10 A_fan / A_cell * 100 (target >= 30%)
    bhpPerBlade: number;             // Ch. 9 Hudson blade loading check
    fanAxialThrustKn: number;        // Ch. 9 Ex. 9-1 axial thrust on gearbox bearing (kN)
    mrlStackEffPct: number;          // Ch. 7 Ex. 7-2 [0.80 - 0.20*(Hv/D)] * 100%
    hudsonStackEffPct: number;       // Ch. 7 Ex. 7-2 constant 70%
    stackHeightRatio: number;        // Ch. 7 H_stack / D_fan (target 0.6–1.0)
    airSealDiskMinM: number;         // Ch. 9 20% of fan diameter
    airSealDiskMaxM: number;         // Ch. 9 25% of fan diameter
  };
}

export type PartCategoryId =
  | 'basin'
  | 'structure'
  | 'fill_drift'
  | 'distribution'
  | 'fan_drive'
  | 'safety_inst';

export interface PartDef {
  id: string;
  code: string;
  category: PartCategoryId;
  nameId: string;
  nameEn: string;
  material: string;
  massKg: number;
  qty: number;
  specId: string;
  specEn: string;
  standard: string;
  color: string;
  explodeVec: [number, number, number];
}

export interface PartCategoryDef {
  id: PartCategoryId;
  titleId: string;
  titleEn: string;
}

export interface FormulaEntry {
  id: string;
  category: 'thermo' | 'cfd' | 'fea' | 'noise' | 'water';
  titleId: string;
  titleEn: string;
  latex: string;
  descId: string;
  descEn: string;
  symbols: { sym: string; meaningId: string; meaningEn: string; unit: string }[];
  reference: string;
  liveValueFn?: (r: SimResults, p: SimParams) => string;
}

export interface DesignRevisionChange {
  key: keyof SimParams;
  labelId: string;
  labelEn: string;
  before: string;
  after: string;
}

export interface DesignRevisionEntry {
  id: string;
  revCode: string;
  timestamp: string;
  modelId: string;
  source: 'solver' | 'calculator' | 'manual';
  summaryId: string;
  summaryEn: string;
  changes: DesignRevisionChange[];
}

