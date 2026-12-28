import type { SimParams } from '../types/engineering';

export interface SeriesFoundationDims {
  aMm: number;
  bMm: number;
  cMm: number;
  dMm: number;
  anchorQtyE: number; // W5/8" expansion bolts, 300mm embed, 40mm projection
}

export interface SeriesModelSpec {
  id: string;           // e.g. 'XF-250'
  code: number;         // e.g. 250
  nominalTons: number;  // nominalFlowLpm / 13 (37->32C / 27C WB)
  nominalFlowLpm: number;
  widthMm: number;      // W (across air-inlet to air-inlet crossflow axis)
  lengthMm: number;     // L (along longitudinal cell array)
  h1Mm: number;         // Fan stack height above deck
  h2Mm: number;         // Basin + casing height
  totalHMm: number;     // H = h1 + h2
  fanDiameterMm: number;
  motorHp: number;      // HP per unit
  cells: number;        // Number of fan units / cells (1 - 5)
  dryWeightKg: number;
  opWeightKg: number;
  towerHeadM: number;
  connInlet: string;    // I
  connOutlet: string;   // C
  connDrain: string;    // D
  connOverflow: string; // O
  connAutoFill: string; // A
  connQuickFill: string;// M
  foundation: SeriesFoundationDims;
  minClearanceM: number;// L obstacle clearance
}

export interface SeriesClearanceBand {
  label: string;
  minModel: number;
  maxModel: number;
  clearanceM: number;
  ruleText: string;
}

export interface SeriesFeatureItem {
  num: number;
  titleId: string;
  titleEn: string;
  descId: string;
  descEn: string;
  material: string;
}

export interface SeriesSelectionCondition {
  id: string;
  wbC: number;
  rangeC: number;
  tHotC: number;
  tColdC: number;
  /** Exact catalog multiplier vs nominalFlowLpm (37->32 / WB 27°C = 1.000) */
  ratio: number;
}

export interface SeriesGpmCondition {
  id: string;
  label: string;
  wbF: number;
  /** Exact catalog multiplier vs nominalFlowLpm to yield US GPM */
  gpmPerNominalLpm: number;
}

export const SERIES_MODELS: SeriesModelSpec[] = [
  {
    id: 'XF-100', code: 100, nominalTons: 100, nominalFlowLpm: 1300,
    widthMm: 3500, lengthMm: 1695, h1Mm: 820, h2Mm: 2875, totalHMm: 3695,
    fanDiameterMm: 1300, motorHp: 2, cells: 1, dryWeightKg: 910, opWeightKg: 1690, towerHeadM: 3.7,
    connInlet: '3B(80A)×2', connOutlet: '5B(125A)×1', connDrain: '2B(50A)×1', connOverflow: '2B(50A)×1', connAutoFill: '1B(25A)×1', connQuickFill: '1B(25A)×1',
    foundation: { aMm: 850, bMm: 3700, cMm: 1625, dMm: 1925, anchorQtyE: 8 },
    minClearanceM: 2.0,
  },
  {
    id: 'XF-125', code: 125, nominalTons: 125, nominalFlowLpm: 1625,
    widthMm: 3500, lengthMm: 1805, h1Mm: 830, h2Mm: 2875, totalHMm: 3705,
    fanDiameterMm: 1300, motorHp: 5, cells: 1, dryWeightKg: 960, opWeightKg: 1790, towerHeadM: 3.7,
    connInlet: '4B(100A)×2', connOutlet: '5B(125A)×1', connDrain: '2B(50A)×1', connOverflow: '2B(50A)×1', connAutoFill: '1B(25A)×1', connQuickFill: '1B(25A)×1',
    foundation: { aMm: 850, bMm: 3700, cMm: 1735, dMm: 2035, anchorQtyE: 8 },
    minClearanceM: 2.0,
  },
  {
    id: 'XF-150', code: 150, nominalTons: 150, nominalFlowLpm: 1950,
    widthMm: 3700, lengthMm: 2010, h1Mm: 860, h2Mm: 2875, totalHMm: 3735,
    fanDiameterMm: 1500, motorHp: 5, cells: 1, dryWeightKg: 1090, opWeightKg: 2040, towerHeadM: 3.8,
    connInlet: '4B(100A)×2', connOutlet: '6B(150A)×1', connDrain: '2B(50A)×1', connOverflow: '2B(50A)×1', connAutoFill: '1B(25A)×1', connQuickFill: '1B(25A)×1',
    foundation: { aMm: 1050, bMm: 3900, cMm: 1940, dMm: 2240, anchorQtyE: 8 },
    minClearanceM: 2.5,
  },
  {
    id: 'XF-175', code: 175, nominalTons: 175, nominalFlowLpm: 2275,
    widthMm: 3900, lengthMm: 2010, h1Mm: 860, h2Mm: 2875, totalHMm: 3735,
    fanDiameterMm: 1700, motorHp: 7.5, cells: 1, dryWeightKg: 1190, opWeightKg: 2190, towerHeadM: 3.8,
    connInlet: '5B(125A)×2', connOutlet: '6B(150A)×1', connDrain: '2B(50A)×1', connOverflow: '2B(50A)×1', connAutoFill: '1B(25A)×1', connQuickFill: '1B(25A)×1',
    foundation: { aMm: 1250, bMm: 4100, cMm: 1940, dMm: 2240, anchorQtyE: 8 },
    minClearanceM: 2.5,
  },
  {
    id: 'XF-200', code: 200, nominalTons: 200, nominalFlowLpm: 2600,
    widthMm: 4000, lengthMm: 2010, h1Mm: 880, h2Mm: 2875, totalHMm: 3755,
    fanDiameterMm: 1800, motorHp: 7.5, cells: 1, dryWeightKg: 1200, opWeightKg: 2220, towerHeadM: 3.8,
    connInlet: '5B(125A)×2', connOutlet: '6B(150A)×1', connDrain: '2B(50A)×1', connOverflow: '2B(50A)×1', connAutoFill: '1¼B(32A)×1', connQuickFill: '1¼B(32A)×1',
    foundation: { aMm: 1350, bMm: 4200, cMm: 1940, dMm: 2240, anchorQtyE: 8 },
    minClearanceM: 2.5,
  },
  {
    id: 'XF-225', code: 225, nominalTons: 225, nominalFlowLpm: 2925,
    widthMm: 4200, lengthMm: 2395, h1Mm: 880, h2Mm: 2875, totalHMm: 3755,
    fanDiameterMm: 2000, motorHp: 7.5, cells: 1, dryWeightKg: 1350, opWeightKg: 2600, towerHeadM: 3.8,
    connInlet: '5B(125A)×2', connOutlet: '8B(200A)×1', connDrain: '2B(50A)×1', connOverflow: '2B(50A)×1', connAutoFill: '1¼B(32A)×1', connQuickFill: '1¼B(32A)×1',
    foundation: { aMm: 1550, bMm: 4400, cMm: 2325, dMm: 2625, anchorQtyE: 8 },
    minClearanceM: 3.0,
  },
  {
    id: 'XF-250', code: 250, nominalTons: 250, nominalFlowLpm: 3250,
    widthMm: 4200, lengthMm: 2595, h1Mm: 880, h2Mm: 2875, totalHMm: 3755,
    fanDiameterMm: 2000, motorHp: 10, cells: 1, dryWeightKg: 1450, opWeightKg: 2790, towerHeadM: 3.8,
    connInlet: '5B(125A)×2', connOutlet: '8B(200A)×1', connDrain: '2B(50A)×1', connOverflow: '2B(50A)×1', connAutoFill: '1¼B(32A)×1', connQuickFill: '1¼B(32A)×1',
    foundation: { aMm: 1550, bMm: 4400, cMm: 2525, dMm: 2825, anchorQtyE: 8 },
    minClearanceM: 3.0,
  },
  {
    id: 'XF-300', code: 300, nominalTons: 300, nominalFlowLpm: 3900,
    widthMm: 4200, lengthMm: 2595, h1Mm: 880, h2Mm: 3375, totalHMm: 4255,
    fanDiameterMm: 2000, motorHp: 10, cells: 1, dryWeightKg: 1600, opWeightKg: 2940, towerHeadM: 3.8,
    connInlet: '5B(125A)×2', connOutlet: '8B(200A)×1', connDrain: '2B(50A)×1', connOverflow: '2B(50A)×1', connAutoFill: '1¼B(32A)×1', connQuickFill: '1¼B(32A)×1',
    foundation: { aMm: 1550, bMm: 4400, cMm: 2525, dMm: 2825, anchorQtyE: 8 },
    minClearanceM: 3.0,
  },
  {
    id: 'XF-350', code: 350, nominalTons: 350, nominalFlowLpm: 4550,
    widthMm: 3900, lengthMm: 4020, h1Mm: 860, h2Mm: 2875, totalHMm: 3735,
    fanDiameterMm: 1700, motorHp: 7.5, cells: 2, dryWeightKg: 2380, opWeightKg: 4380, towerHeadM: 3.8,
    connInlet: '5B(125A)×4', connOutlet: '6B(150A)×2', connDrain: '2B(50A)×2', connOverflow: '2B(50A)×2', connAutoFill: '1B(25A)×2', connQuickFill: '1B(25A)×2',
    foundation: { aMm: 1940, bMm: 4255, cMm: 1250, dMm: 4100, anchorQtyE: 16 },
    minClearanceM: 3.0,
  },
  {
    id: 'XF-400', code: 400, nominalTons: 400, nominalFlowLpm: 5200,
    widthMm: 4000, lengthMm: 4020, h1Mm: 880, h2Mm: 2875, totalHMm: 3755,
    fanDiameterMm: 1800, motorHp: 7.5, cells: 2, dryWeightKg: 2400, opWeightKg: 4440, towerHeadM: 3.8,
    connInlet: '5B(125A)×4', connOutlet: '6B(150A)×2', connDrain: '2B(50A)×2', connOverflow: '2B(50A)×2', connAutoFill: '1¼B(32A)×2', connQuickFill: '1¼B(32A)×2',
    foundation: { aMm: 1940, bMm: 4255, cMm: 1350, dMm: 4200, anchorQtyE: 16 },
    minClearanceM: 3.5,
  },
  {
    id: 'XF-450', code: 450, nominalTons: 450, nominalFlowLpm: 5850,
    widthMm: 4200, lengthMm: 4790, h1Mm: 880, h2Mm: 2875, totalHMm: 3755,
    fanDiameterMm: 2000, motorHp: 7.5, cells: 2, dryWeightKg: 2700, opWeightKg: 5200, towerHeadM: 3.8,
    connInlet: '5B(125A)×4', connOutlet: '8B(200A)×2', connDrain: '2B(50A)×2', connOverflow: '2B(50A)×2', connAutoFill: '1¼B(32A)×2', connQuickFill: '1¼B(32A)×2',
    foundation: { aMm: 2325, bMm: 5025, cMm: 1550, dMm: 4400, anchorQtyE: 16 },
    minClearanceM: 3.5,
  },
  {
    id: 'XF-500', code: 500, nominalTons: 500, nominalFlowLpm: 6500,
    widthMm: 4200, lengthMm: 5190, h1Mm: 880, h2Mm: 2875, totalHMm: 3755,
    fanDiameterMm: 2000, motorHp: 10, cells: 2, dryWeightKg: 2900, opWeightKg: 5580, towerHeadM: 3.8,
    connInlet: '5B(125A)×4', connOutlet: '8B(200A)×2', connDrain: '2B(50A)×2', connOverflow: '2B(50A)×2', connAutoFill: '1¼B(32A)×2', connQuickFill: '1¼B(32A)×2',
    foundation: { aMm: 2525, bMm: 5425, cMm: 1550, dMm: 4400, anchorQtyE: 16 },
    minClearanceM: 3.5,
  },
  {
    id: 'XF-600', code: 600, nominalTons: 600, nominalFlowLpm: 7800,
    widthMm: 4200, lengthMm: 5190, h1Mm: 880, h2Mm: 3375, totalHMm: 4255,
    fanDiameterMm: 2000, motorHp: 10, cells: 2, dryWeightKg: 3200, opWeightKg: 5880, towerHeadM: 3.8,
    connInlet: '5B(125A)×4', connOutlet: '8B(200A)×2', connDrain: '2B(50A)×2', connOverflow: '2B(50A)×2', connAutoFill: '1¼B(32A)×2', connQuickFill: '1¼B(32A)×2',
    foundation: { aMm: 2525, bMm: 5425, cMm: 1550, dMm: 4400, anchorQtyE: 16 },
    minClearanceM: 3.5,
  },
  {
    id: 'XF-700', code: 700, nominalTons: 700, nominalFlowLpm: 9100,
    widthMm: 4200, lengthMm: 7195, h1Mm: 880, h2Mm: 2875, totalHMm: 3755,
    fanDiameterMm: 2000, motorHp: 7.5, cells: 3, dryWeightKg: 4050, opWeightKg: 7800, towerHeadM: 3.8,
    connInlet: '5B(125A)×6', connOutlet: '8B(200A)×3', connDrain: '2B(50A)×3', connOverflow: '2B(50A)×3', connAutoFill: '1¼B(32A)×3', connQuickFill: '1¼B(32A)×3',
    foundation: { aMm: 2325, bMm: 7425, cMm: 1550, dMm: 4400, anchorQtyE: 24 },
    minClearanceM: 4.0,
  },
  {
    id: 'XF-800', code: 800, nominalTons: 800, nominalFlowLpm: 10400,
    widthMm: 4000, lengthMm: 8050, h1Mm: 880, h2Mm: 2875, totalHMm: 3755,
    fanDiameterMm: 1800, motorHp: 7.5, cells: 4, dryWeightKg: 4800, opWeightKg: 8880, towerHeadM: 3.8,
    connInlet: '5B(125A)×8', connOutlet: '6B(150A)×4', connDrain: '2B(50A)×4', connOverflow: '2B(50A)×4', connAutoFill: '1¼B(32A)×4', connQuickFill: '1¼B(32A)×4',
    foundation: { aMm: 1940, bMm: 8285, cMm: 1350, dMm: 4200, anchorQtyE: 32 },
    minClearanceM: 4.0,
  },
  {
    id: 'XF-900', code: 900, nominalTons: 900, nominalFlowLpm: 11700,
    widthMm: 4200, lengthMm: 7795, h1Mm: 880, h2Mm: 3375, totalHMm: 4255,
    fanDiameterMm: 2000, motorHp: 10, cells: 3, dryWeightKg: 4800, opWeightKg: 8820, towerHeadM: 3.8,
    connInlet: '5B(125A)×6', connOutlet: '8B(200A)×3', connDrain: '2B(50A)×3', connOverflow: '2B(50A)×3', connAutoFill: '1¼B(32A)×3', connQuickFill: '1¼B(32A)×3',
    foundation: { aMm: 2525, bMm: 8025, cMm: 1550, dMm: 4400, anchorQtyE: 24 },
    minClearanceM: 5.0,
  },
  {
    id: 'XF-1000', code: 1000, nominalTons: 1000, nominalFlowLpm: 13000,
    widthMm: 4200, lengthMm: 10395, h1Mm: 880, h2Mm: 2875, totalHMm: 3755,
    fanDiameterMm: 2000, motorHp: 10, cells: 4, dryWeightKg: 5800, opWeightKg: 11160, towerHeadM: 3.8,
    connInlet: '5B(125A)×8', connOutlet: '8B(200A)×4', connDrain: '2B(50A)×4', connOverflow: '2B(50A)×4', connAutoFill: '1¼B(32A)×4', connQuickFill: '1¼B(32A)×4',
    foundation: { aMm: 2525, bMm: 10625, cMm: 1550, dMm: 4400, anchorQtyE: 32 },
    minClearanceM: 5.0,
  },
  {
    id: 'XF-1125', code: 1125, nominalTons: 1125, nominalFlowLpm: 14625,
    widthMm: 4200, lengthMm: 11990, h1Mm: 880, h2Mm: 2875, totalHMm: 3755,
    fanDiameterMm: 2000, motorHp: 7.5, cells: 5, dryWeightKg: 6750, opWeightKg: 13000, towerHeadM: 3.8,
    connInlet: '5B(125A)×10', connOutlet: '8B(200A)×5', connDrain: '2B(50A)×5', connOverflow: '2B(50A)×5', connAutoFill: '1¼B(32A)×5', connQuickFill: '1¼B(32A)×5',
    foundation: { aMm: 2325, bMm: 12225, cMm: 1550, dMm: 4400, anchorQtyE: 40 },
    minClearanceM: 5.0,
  },
  {
    id: 'XF-1200', code: 1200, nominalTons: 1200, nominalFlowLpm: 15600,
    widthMm: 4200, lengthMm: 10395, h1Mm: 880, h2Mm: 3375, totalHMm: 4255,
    fanDiameterMm: 2000, motorHp: 10, cells: 4, dryWeightKg: 6400, opWeightKg: 11760, towerHeadM: 3.8,
    connInlet: '5B(125A)×8', connOutlet: '8B(200A)×4', connDrain: '2B(50A)×4', connOverflow: '2B(50A)×4', connAutoFill: '1¼B(32A)×4', connQuickFill: '1¼B(32A)×4',
    foundation: { aMm: 2525, bMm: 10625, cMm: 1550, dMm: 4400, anchorQtyE: 32 },
    minClearanceM: 5.0,
  },
  {
    id: 'XF-1250', code: 1250, nominalTons: 1250, nominalFlowLpm: 16250,
    widthMm: 4200, lengthMm: 12995, h1Mm: 880, h2Mm: 2875, totalHMm: 3755,
    fanDiameterMm: 2000, motorHp: 10, cells: 5, dryWeightKg: 7250, opWeightKg: 13950, towerHeadM: 3.8,
    connInlet: '5B(125A)×10', connOutlet: '8B(200A)×5', connDrain: '2B(50A)×5', connOverflow: '2B(50A)×5', connAutoFill: '1¼B(32A)×5', connQuickFill: '1¼B(32A)×5',
    foundation: { aMm: 2525, bMm: 13225, cMm: 1550, dMm: 4400, anchorQtyE: 40 },
    minClearanceM: 5.0,
  },
  {
    id: 'XF-1500', code: 1500, nominalTons: 1500, nominalFlowLpm: 19500,
    widthMm: 4200, lengthMm: 12995, h1Mm: 880, h2Mm: 3375, totalHMm: 4255,
    fanDiameterMm: 2000, motorHp: 10, cells: 5, dryWeightKg: 8000, opWeightKg: 14700, towerHeadM: 3.8,
    connInlet: '5B(125A)×10', connOutlet: '8B(200A)×5', connDrain: '2B(50A)×5', connOverflow: '2B(50A)×5', connAutoFill: '1¼B(32A)×5', connQuickFill: '1¼B(32A)×5',
    foundation: { aMm: 2525, bMm: 13225, cMm: 1550, dMm: 4400, anchorQtyE: 40 },
    minClearanceM: 5.0,
  },
];

export const SERIES_CLEARANCE_BANDS: SeriesClearanceBand[] = [
  { label: 'XF 100 – 125', minModel: 100, maxModel: 125, clearanceM: 2.0, ruleText: '> 2.0 m' },
  { label: 'XF 150 – 200', minModel: 150, maxModel: 200, clearanceM: 2.5, ruleText: '> 2.5 m' },
  { label: 'XF 225 – 350', minModel: 225, maxModel: 350, clearanceM: 3.0, ruleText: '> 3.0 m' },
  { label: 'XF 400 – 600', minModel: 400, maxModel: 600, clearanceM: 3.5, ruleText: '> 3.5 m' },
  { label: 'XF 700 – 800', minModel: 700, maxModel: 800, clearanceM: 4.0, ruleText: '> 4.0 m' },
  { label: 'XF 900 – 1500', minModel: 900, maxModel: 1500, clearanceM: 5.0, ruleText: '> 5.0 m' },
];

export const SERIES_PLACEMENT_RULES = [
  {
    id: 'Lokasi berangin (drafty site) diperlukan agar udara masuk dan keluar tidak terhambat.',
    en: 'A drafty site is needed for installation so intake and exhaust airflow stay unobstructed.',
  },
  {
    id: 'Jauhkan lokasi pemasangan dari debu berlebih, asap, atau udara korosif/asam.',
    en: 'Install away from areas with heavy dust, airborne particulates, or acidic air.',
  },
  {
    id: 'Jaga jarak aman dari cerobong asap (chimney) maupun sumber panas lainnya.',
    en: 'Keep the tower aloof from chimneys or other external heat sources.',
  },
  {
    id: 'Sediakan ruang kerja yang cukup untuk koneksi perpipaan menuju mesin utama.',
    en: 'Allow sufficient clearance for piping connections to the main chiller/process machine.',
  },
  {
    id: 'Pastikan tower terpasang tegak lurus vertikal dengan baut angkur & rangka basin terkunci rapat.',
    en: 'Install vertically level; anchor bolts and galvanized basin support frame must be tightened firmly.',
  },
  {
    id: 'Pertahankan jarak bebas minimum (L) antara louver inlet dan dinding/penghalang guna mencegah kekurangan udara.',
    en: 'Maintain minimum obstacle clearance (L) from inlet louvers to prevent air deficiency from excessive resistance.',
  },
];

export const SERIES_FEATURES_9: SeriesFeatureItem[] = [
  {
    num: 1,
    titleId: 'Mechanical Driving Equipment',
    titleEn: 'Mechanical Driving Equipment',
    descId: 'Motor berada di luar aliran udara lembap menggunakan speed reducer V-belt dengan mekanisme pengencang adjustable serta penutup FRP pelindung.',
    descEn: 'Motor sits outside the moist air stream with a single-speed V-belt reducer, adjustable tension mechanism, and protective FRP cover.',
    material: 'TEFC Motor + V-Belt + FRP Cover',
  },
  {
    num: 2,
    titleId: 'Wide-Span Axial Fan & Seal Disk',
    titleEn: 'Wide-Span Axial Fan & Seal Disk',
    descId: 'Bilah aksial streamline lebar dan adjustable menghasilkan debit udara besar pada RPM rendah, dilengkapi air guiding seal disk di bawah hub (opsi AA aerofoil mengurangi motor 10 HP → 7.5 HP).',
    descEn: 'Wide-span streamlined adjustable axial blades deliver high airflow at low RPM with an air guiding seal disk beneath the hub (optional AA aerofoil reduces 10 HP → 7.5 HP).',
    material: 'Aluminium Alloy (A.A.) / FRP',
  },
  {
    num: 3,
    titleId: 'Rigid FRP Venturi Fan Stack',
    titleEn: 'Rigid FRP Venturi Fan Stack',
    descId: 'Cerobong fan venturi FRP kaku dengan rusuk penguat vertikal dan kubah pengaman kawat H.D.G.S. menghasilkan sirkulasi udara halus dan hemat daya.',
    descEn: 'Rigid hydrodynamic venturi FRP fan stack with stiffening ribs and H.D.G.S. wire fan guard ensures smooth air recovery and lower motor power.',
    material: 'F.R.P. + H.D.G.S. Guard',
  },
  {
    num: 4,
    titleId: 'Gravity Hot Water Basin',
    titleEn: 'Gravity Hot Water Basin',
    descId: 'Sistem distribusi air gravitasi terbuka dengan lubang orifice terukur meratakan air panas ke atas fill dengan head pompa lebih rendah dibanding sprinkler nozzle.',
    descEn: 'Open gravity-type FRP hot water basin with metering orifices spreads hot water evenly across the fill while requiring less pump head than sprinkler heads.',
    material: 'F.R.P. + Metering Orifices',
  },
  {
    num: 5,
    titleId: 'PVC Filling & Integral Drift Eliminator',
    titleEn: 'PVC Filling & Integral Drift Eliminator',
    descId: 'Media fill PVC kaku vacuum-formed berdesain eliminator drift terintegrasi memperluas area perpindahan panas dan membatasi drift loss < 0.005%.',
    descEn: 'Vacuum-formed rigid PVC honeycomb filling with embedded drift eliminator expands heat transfer surface and holds drift loss below 0.005%.',
    material: 'Vacuum-Formed Rigid P.V.C.',
  },
  {
    num: 6,
    titleId: 'FRP Casing & Optional Cell Partition',
    titleEn: 'FRP Casing & Optional Cell Partition',
    descId: 'Panel casing FRP bergelombang horizontal anti-korosi, tahan cuaca, dan opsional sekat sel (cell partition) agar tiap sel dapat beroperasi independen.',
    descEn: 'Anti-corrosive horizontally corrugated FRP casing resists weather and deformation; optional FRP cell partition enables independent cell operation.',
    material: 'Corrugated Anti-Corrosive F.R.P.',
  },
  {
    num: 7,
    titleId: 'FRP Access Door',
    titleEn: 'FRP Access Door',
    descId: 'Pintu akses inspeksi berbahan FRP tahan karat pada dinding casing depan untuk kemudahan pemeliharaan dan perbaikan ruang plenum.',
    descEn: 'Anti-corrosive FRP inspection access door integrated into the front casing for convenient plenum maintenance and repairs.',
    material: 'Molded F.R.P. + SS Hinges',
  },
  {
    num: 8,
    titleId: 'FRP Cold Water Basin & Sump',
    titleEn: 'FRP Cold Water Basin & Sump',
    descId: 'Basin air dingin FRP dengan jumlah sambungan panel minimal (lapisan fiberglass overlay) mencegah kebocoran serta mengumpulkan seluruh koneksi pipa di sisi basin.',
    descEn: 'Anti-corrosive FRP cold water basin uses fewer panels with fiberglass overlay joints for leak-free operation and centralized piping connections.',
    material: 'F.R.P. + Sump Box',
  },
  {
    num: 9,
    titleId: 'Simplified H.D.G.S. Structural Frame',
    titleEn: 'Simplified H.D.G.S. Structural Frame',
    descId: 'Rangka baja terbuka Hot-Dip Galvanized Steel (H.D.G.S.) disederhanakan tanpa mengurangi kekuatan sehingga anti-karat, ringan, dan cepat dipasang.',
    descEn: 'Simplified open hot-dip galvanized steel frame maintains full structural rigidity with rust resistance, light weight, and rapid assembly.',
    material: 'Hot-Dip Galvanized Steel',
  },
];

/**
 * Thermal Selection Table conditions (W.B 27–31°C, Range 5°C & 6°C).
 * Ratios calibrated across generic crossflow models XF-100..XF-1500.
 */
export const SERIES_SELECTION_CONDITIONS: SeriesSelectionCondition[] = [
  // WB 27°C, Range 5°C
  { id: '27_38-33', wbC: 27, rangeC: 5, tHotC: 38, tColdC: 33, ratio: 1.2009 },
  { id: '27_37-32', wbC: 27, rangeC: 5, tHotC: 37, tColdC: 32, ratio: 1.0000 },
  { id: '27_36-31', wbC: 27, rangeC: 5, tHotC: 36, tColdC: 31, ratio: 0.8062 },
  { id: '27_35-30', wbC: 27, rangeC: 5, tHotC: 35, tColdC: 30, ratio: 0.6256 },
  // WB 28°C, Range 5°C
  { id: '28_38-33', wbC: 28, rangeC: 5, tHotC: 38, tColdC: 33, ratio: 1.0595 },
  { id: '28_37-32', wbC: 28, rangeC: 5, tHotC: 37, tColdC: 32, ratio: 0.8573 },
  { id: '28_36-31', wbC: 28, rangeC: 5, tHotC: 36, tColdC: 31, ratio: 0.6641 },
  { id: '28_39-34', wbC: 28, rangeC: 5, tHotC: 39, tColdC: 34, ratio: 1.2720 },
  // WB 29°C, Range 5°C
  { id: '29_38-33', wbC: 29, rangeC: 5, tHotC: 38, tColdC: 33, ratio: 0.9097 },
  { id: '29_37-32', wbC: 29, rangeC: 5, tHotC: 37, tColdC: 32, ratio: 0.7046 },
  { id: '29_40-35', wbC: 29, rangeC: 5, tHotC: 40, tColdC: 35, ratio: 1.3468 },
  { id: '29_39-34', wbC: 29, rangeC: 5, tHotC: 39, tColdC: 34, ratio: 1.1231 },
  // WB 30°C, Range 5°C
  { id: '30_38-33', wbC: 30, rangeC: 5, tHotC: 38, tColdC: 33, ratio: 0.7493 },
  { id: '30_41-36', wbC: 30, rangeC: 5, tHotC: 41, tColdC: 36, ratio: 1.4253 },
  { id: '30_40-35', wbC: 30, rangeC: 5, tHotC: 40, tColdC: 35, ratio: 1.1902 },
  { id: '30_39-34', wbC: 30, rangeC: 5, tHotC: 39, tColdC: 34, ratio: 0.9648 },
  // WB 31°C, Range 5°C
  { id: '31_38-33', wbC: 31, rangeC: 5, tHotC: 38, tColdC: 33, ratio: 0.5766 },
  { id: '31_39-34', wbC: 31, rangeC: 5, tHotC: 39, tColdC: 34, ratio: 0.7931 },
  { id: '31_40-35', wbC: 31, rangeC: 5, tHotC: 40, tColdC: 35, ratio: 1.0238 },
  { id: '31_41-36', wbC: 31, rangeC: 5, tHotC: 41, tColdC: 36, ratio: 1.2630 },
  // WB 28°C, Range 6°C
  { id: '28_39-33', wbC: 28, rangeC: 6, tHotC: 39, tColdC: 33, ratio: 0.9311 },
  { id: '28_38-32', wbC: 28, rangeC: 6, tHotC: 38, tColdC: 32, ratio: 0.7541 },
  { id: '28_37-31', wbC: 28, rangeC: 6, tHotC: 37, tColdC: 31, ratio: 0.5877 },
  { id: '28_36-30', wbC: 28, rangeC: 6, tHotC: 36, tColdC: 30, ratio: 0.4244 },
  // WB 29°C, Range 6°C
  { id: '29_39-33', wbC: 29, rangeC: 6, tHotC: 39, tColdC: 33, ratio: 0.8034 },
  { id: '29_38-32', wbC: 29, rangeC: 6, tHotC: 38, tColdC: 32, ratio: 0.6238 },
  { id: '29_37-31', wbC: 29, rangeC: 6, tHotC: 37, tColdC: 31, ratio: 0.4534 },
  { id: '29_40-34', wbC: 29, rangeC: 6, tHotC: 40, tColdC: 34, ratio: 0.9877 },
];

export const SERIES_GPM_CONDITIONS: SeriesGpmCondition[] = [
  { id: 'gpm_83', label: '100 - 90 - 83° F', wbF: 83, gpmPerNominalLpm: 0.2094 },
  { id: 'gpm_84', label: '100 - 90 - 84° F', wbF: 84, gpmPerNominalLpm: 0.1889 },
  { id: 'gpm_85', label: '100 - 90 - 85° F', wbF: 85, gpmPerNominalLpm: 0.1677 },
];

export function getSeriesModelById(id?: string | null): SeriesModelSpec {
  if (!id) return SERIES_MODELS.find((m) => m.id === 'XF-250')!;
  return SERIES_MODELS.find((m) => m.id === id) ?? SERIES_MODELS.find((m) => m.id === 'XF-250')!;
}

export function getSeriesCapacityLpm(model: SeriesModelSpec, cond: SeriesSelectionCondition): number {
  return Math.round(model.nominalFlowLpm * cond.ratio);
}

export function getSeriesCapacityGpm(model: SeriesModelSpec, cond: SeriesGpmCondition): number {
  return Math.round(model.nominalFlowLpm * cond.gpmPerNominalLpm);
}

/** Make-Up Water Calculation: E = ((T1 - T2)/600) * L, C = 0.1–0.3%, D ≈ 0.3%, M = E + C + D */
export function evalSeriesMakeupWater(
  flowLpm: number,
  tHotC: number,
  tColdC: number,
  carryOverPct = 0.2,
  blowdownPct = 0.3,
) {
  const L_kgH = flowLpm * 60; // 1 L water ≈ 1 kg
  const deltaT = Math.max(0, tHotC - tColdC);
  const heatLoadKcalH = deltaT * L_kgH;
  const evapKgH = heatLoadKcalH / 600;
  const carryOverKgH = (carryOverPct / 100) * L_kgH;
  const blowdownKgH = (blowdownPct / 100) * L_kgH;
  const makeupKgH = evapKgH + carryOverKgH + blowdownKgH;
  const makeupPct = L_kgH > 0 ? (makeupKgH / L_kgH) * 100 : 0;
  return {
    flowLpm,
    flowM3h: L_kgH / 1000,
    circulatingKgH: L_kgH,
    deltaT,
    heatLoadKcalH,
    evapKgH,
    evapLpm: evapKgH / 60,
    evapPct: L_kgH > 0 ? (evapKgH / L_kgH) * 100 : 0,
    carryOverKgH,
    carryOverLpm: carryOverKgH / 60,
    blowdownKgH,
    blowdownLpm: blowdownKgH / 60,
    makeupKgH,
    makeupLpm: makeupKgH / 60,
    makeupM3h: makeupKgH / 1000,
    makeupPct,
  };
}

/** Convert a Series XF catalog model into compatible SimParams patch for live 3D CAD + physics solver */
export function applySeriesModelPreset(modelId: string): Partial<SimParams> {
  const m = getSeriesModelById(modelId);
  return {
    seriesModelId: m.id,
    seriesCells: m.cells,
    towerWidth: Number((m.widthMm / 1000).toFixed(2)),
    towerHeight: Number((m.totalHMm / 1000).toFixed(2)),
    fanDiameter: Number((m.fanDiameterMm / 1000).toFixed(2)),
    fanRatedRpm: Math.round(Math.min(520, Math.max(150, (39.8 * 60) / (Math.PI * (m.fanDiameterMm / 1000))))),
    fillHeight: Number(((m.h2Mm - 1050) / 1000).toFixed(2)),
    waterFlowM3h: Math.round(m.nominalFlowLpm * 0.06),
    tHot: 37.0,
    tColdTarget: 32.0,
    tWetBulb: 27.0,
    tDryBulb: 32.0,
  };
}
