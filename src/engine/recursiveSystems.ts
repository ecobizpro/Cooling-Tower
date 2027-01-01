import { BPMN_DIAGRAMS } from '../data/bpmnWorkflowData';
import { runSimulation } from './physics';
import type { FillType, SimParams, SimResults, TabId } from '../types/engineering';

export type AuditStatus = 'pass' | 'warn' | 'fail';

export type LifecycleStageId =
  | 'design'
  | 'analysis'
  | 'water'
  | 'assembly'
  | 'commissioning'
  | 'documentation';

export interface AuditNode {
  id: string;
  code: string;
  depth: number;
  stage: LifecycleStageId;
  titleId: string;
  titleEn: string;
  status: AuditStatus;
  score: number; // 0..100 rolled up recursively
  weight: number;
  measured?: string;
  criterion?: string;
  standard?: string;
  noteId?: string;
  noteEn?: string;
  targetTab?: TabId;
  problemId?: string;
  children?: AuditNode[];
}

export interface AuditSummary {
  root: AuditNode;
  totalLeaves: number;
  passCount: number;
  warnCount: number;
  failCount: number;
  overallScore: number;
  overallStatus: AuditStatus;
  stages: AuditNode[];
}

export interface ProblemNode {
  id: string;
  code: string;
  depth: number;
  stage: LifecycleStageId;
  severity: 'critical' | 'warning' | 'ok';
  isActive: boolean;
  titleId: string;
  titleEn: string;
  symptomId: string;
  symptomEn: string;
  measured?: string;
  limit?: string;
  impactId?: string;
  impactEn?: string;
  actionId?: string;
  actionEn?: string;
  standard?: string;
  targetTab?: TabId;
  solverLever?: string;
  children?: ProblemNode[];
}

export interface ProblemSummary {
  root: ProblemNode;
  totalNodes: number;
  activeCritical: number;
  activeWarning: number;
  healthyLeaves: number;
}

export interface SolverOptions {
  targetCapabilityPct: number;
  minFos: number;
  maxSplDba: number;
  maxTipSpeedMs: number;
  maxDepth: number;
  allowHighEffFill: boolean;
  allowAcidControl: boolean;
  allowBarrierAtten: boolean;
  autoDisableMolybdate: boolean;
  trimExcessVfd: boolean;
}

export const DEFAULT_SOLVER_OPTIONS: SolverOptions = {
  targetCapabilityPct: 100,
  minFos: 2.0,
  maxSplDba: 68,
  maxTipSpeedMs: 61,
  maxDepth: 14,
  allowHighEffFill: true,
  allowAcidControl: true,
  allowBarrierAtten: true,
  autoDisableMolybdate: true,
  trimExcessVfd: true,
};

export interface SolverStepRecord {
  iteration: number;
  depth: number;
  ruleCode: string;
  stage: LifecycleStageId;
  paramKey: keyof SimParams | 'none';
  paramLabel: string;
  beforeVal: string;
  afterVal: string;
  reasonId: string;
  reasonEn: string;
  auditScore: number;
  failCount: number;
  warnCount: number;
  capabilityPct: number;
  minFos: number;
  splDba: number;
  lsi: number;
  motorPowerKw: number;
  tipSpeedMs: number;
}

export interface SolverDiffItem {
  key: keyof SimParams;
  labelId: string;
  labelEn: string;
  before: string;
  after: string;
  deltaText: string;
}

export interface SolverResult {
  status: 'converged' | 'improved' | 'already_optimal' | 'max_depth';
  iterations: number;
  initialParams: SimParams;
  finalParams: SimParams;
  patch: Partial<SimParams>;
  diffs: SolverDiffItem[];
  initialResults: SimResults;
  finalResults: SimResults;
  initialAudit: AuditSummary;
  finalAudit: AuditSummary;
  trace: SolverStepRecord[];
  manualActions: {
    code: string;
    stage: LifecycleStageId;
    titleId: string;
    titleEn: string;
    detailId: string;
    detailEn: string;
    targetTab: TabId;
  }[];
}

export const STAGE_LABELS: Record<LifecycleStageId, { id: string; en: string }> = {
  design: { id: 'Proses Desain', en: 'Design Process' },
  analysis: { id: 'Analisis Multi-Fisika', en: 'Multi-Physics Analysis' },
  water: { id: 'Kualitas Air & Kimia', en: 'Water & Chemistry' },
  assembly: { id: 'Perakitan & Konstruksi', en: 'Assembly & Civil' },
  commissioning: { id: 'Commissioning & Uji', en: 'Commissioning & Test' },
  documentation: { id: 'Dokumentasi Akhir', en: 'Final Documentation' },
};

/* -------------------------------------------------------------------------- */
/* Helpers: read persisted BPMN checklist progress (safe in SSR / file://)    */
/* -------------------------------------------------------------------------- */

export function readBpmnCheckMap(diagramId: 'install' | 'om'): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`cw_bpmn_checks_${diagramId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function laneChecklistStats(
  diagramId: 'install' | 'om',
  laneIds: string[],
  checkMap: Record<string, boolean>,
): { done: number; total: number; pct: number } {
  const diag = BPMN_DIAGRAMS[diagramId];
  let done = 0;
  let total = 0;
  for (const n of diag.nodes) {
    if (!laneIds.includes(n.laneId)) continue;
    n.checklistId.forEach((_, idx) => {
      total++;
      if (checkMap[`${n.id}::${idx}`]) done++;
    });
  }
  return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 100 };
}

function nodeChecklistStats(
  diagramId: 'install' | 'om',
  nodeIds: string[],
  checkMap: Record<string, boolean>,
): { done: number; total: number; pct: number } {
  const diag = BPMN_DIAGRAMS[diagramId];
  let done = 0;
  let total = 0;
  for (const n of diag.nodes) {
    if (!nodeIds.includes(n.id)) continue;
    n.checklistId.forEach((_, idx) => {
      total++;
      if (checkMap[`${n.id}::${idx}`]) done++;
    });
  }
  return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 100 };
}

function scoreFromStatus(st: AuditStatus): number {
  if (st === 'pass') return 100;
  if (st === 'warn') return 65;
  return 20;
}

/** Recursively roll up child statuses, weighted scores, and leaf counts */
function rollupNode(node: AuditNode): AuditNode {
  if (!node.children || node.children.length === 0) {
    return { ...node, score: node.score ?? scoreFromStatus(node.status) };
  }
  const rolledChildren = node.children.map(rollupNode);
  let weightSum = 0;
  let scoreSum = 0;
  let hasFail = false;
  let hasWarn = false;

  for (const ch of rolledChildren) {
    const w = ch.weight || 1;
    weightSum += w;
    scoreSum += ch.score * w;
    if (ch.status === 'fail') hasFail = true;
    else if (ch.status === 'warn') hasWarn = true;
  }

  const avgScore = weightSum > 0 ? Math.round(scoreSum / weightSum) : 100;
  const status: AuditStatus = hasFail ? 'fail' : hasWarn ? 'warn' : 'pass';
  return {
    ...node,
    children: rolledChildren,
    score: avgScore,
    status,
  };
}

function countLeaves(node: AuditNode): { total: number; pass: number; warn: number; fail: number } {
  if (!node.children || node.children.length === 0) {
    return {
      total: 1,
      pass: node.status === 'pass' ? 1 : 0,
      warn: node.status === 'warn' ? 1 : 0,
      fail: node.status === 'fail' ? 1 : 0,
    };
  }
  return node.children.reduce(
    (acc, ch) => {
      const c = countLeaves(ch);
      return {
        total: acc.total + c.total,
        pass: acc.pass + c.pass,
        warn: acc.warn + c.warn,
        fail: acc.fail + c.fail,
      };
    },
    { total: 0, pass: 0, warn: 0, fail: 0 },
  );
}

/* -------------------------------------------------------------------------- */
/* 1. RECURSIVE AUDITOR SYSTEM (4-LEVEL DEPTH, 6 LIFECYCLE STAGES)            */
/* -------------------------------------------------------------------------- */

export function runRecursiveAudit(
  params: SimParams,
  results: SimResults,
  installChecks?: Record<string, boolean>,
): AuditSummary {
  const checks = installChecks ?? readBpmnCheckMap('install');
  const omChecks = readBpmnCheckMap('om');

  const leaf = (
    id: string,
    code: string,
    stage: LifecycleStageId,
    titleId: string,
    titleEn: string,
    status: AuditStatus,
    measured: string,
    criterion: string,
    standard: string,
    noteId: string,
    noteEn: string,
    targetTab: TabId,
    problemId?: string,
    weight = 1,
  ): AuditNode => ({
    id,
    code,
    depth: 3,
    stage,
    titleId,
    titleEn,
    status,
    score: scoreFromStatus(status),
    weight,
    measured,
    criterion,
    standard,
    noteId,
    noteEn,
    targetTab,
    problemId,
  });

  // Live metrics for audit gates
  const fanCov = results.thermalDesign.fanCoveragePct;
  const stackRatio = results.thermalDesign.stackHeightRatio;
  const pressRatio = results.thermalDesign.pressureRatio;
  const cap = results.capabilityPct;
  const lg = results.lgRatio;
  const tip = results.tipSpeedMs;
  const vFill = results.fillFaceVelocityMs;
  const recirc = results.fundamentals.recirculationRectPct;
  const minFos = results.minFos;
  const targetFos = params.safetyFactorTarget;
  const spl = results.splAtObserverDba;
  const lsi = results.waterQuality.lsi;
  const silica = results.waterQuality.silicaPpm;
  const moActive = params.useMolybdate;
  const waterOk = results.waterQuality.overallCompliant;

  const ownerDoc = nodeChecklistStats('install', ['i-design', 'i-gw-design', 'i-doc-ga'], checks);
  const civilStats = laneChecklistStats('install', ['civil'], checks);
  const mechStats = laneChecklistStats('install', ['mech'], checks);
  const peStats = laneChecklistStats('install', ['pipe_elec'], checks);
  const chemStats = laneChecklistStats('install', ['chem'], checks);
  const commStats = nodeChecklistStats('install', ['i-join', 'i-hydro', 'i-gw-qc', 'i-cti'], checks);
  const docStats = nodeChecklistStats('install', ['i-bast', 'i-doc-cti', 'i-end'], checks);
  const omStats = laneChecklistStats('om', ['operator', 'water_team', 'maint', 'supv'], omChecks);

  const checklistStatus = (pct: number): AuditStatus =>
    pct >= 90 ? 'pass' : pct >= 35 ? 'warn' : 'fail';

  // Build 6 Lifecycle Stages (Level 1 -> Level 2 Sub-Systems -> Level 3 Leaf Checks)
  const designStage: AuditNode = {
    id: 'aud-design',
    code: 'D-00',
    depth: 1,
    stage: 'design',
    titleId: '01. Proses Desain & Geometri',
    titleEn: '01. Design Process & Geometry',
    status: 'pass',
    score: 100,
    weight: 1.4,
    targetTab: 'catalog',
    children: [
      {
        id: 'aud-des-geom',
        code: 'D-10',
        depth: 2,
        stage: 'design',
        titleId: 'Proporsi Sel, Fan & Stack',
        titleEn: 'Cell, Fan & Stack Proportions',
        status: 'pass',
        score: 100,
        weight: 1,
        children: [
          leaf(
            'aud-d1',
            'D-11',
            'design',
            'Rasio Area Fan terhadap Sel',
            'Fan-to-Cell Area Coverage',
            fanCov >= 26 ? 'pass' : fanCov >= 18 ? 'warn' : 'fail',
            `${fanCov.toFixed(1)}%`,
            '≥ 26% (ideal ≥ 30%)',
            'CTI / Thermal Design Ch. 9–10',
            'Cakupan fan terlalu kecil menaikkan pressure drop & konsumsi daya.',
            'Undersized fan coverage increases static loss and motor kW.',
            'cad',
            'prob-fan-cov',
          ),
          leaf(
            'aud-d2',
            'D-12',
            'design',
            'Rasio Tinggi Fan Stack (H/D)',
            'Fan Stack Height Ratio (H/D)',
            stackRatio >= 0.5 && stackRatio <= 1.25 ? 'pass' : 'warn',
            `${stackRatio.toFixed(2)}`,
            '0.50 – 1.25',
            'Thermal Design Ch. 7',
            'Stack terlalu pendek memicu resirkulasi udara lembap & rugi velocity regain.',
            'Short fan stack increases humid exhaust recirculation.',
            'drawing',
            'prob-recirc',
          ),
          leaf(
            'aud-d3',
            'D-13',
            'design',
            'Tebal Dinding FRP Casing',
            'FRP Casing Wall Thickness',
            params.casingThicknessMm >= 8 ? 'pass' : params.casingThicknessMm >= 6 ? 'warn' : 'fail',
            `${params.casingThicknessMm} mm`,
            '≥ 8 mm (rekomendasi industri)',
            'CTI STD-131 · ASTM D4097',
            'Panel FRP tipis berisiko mengalami defleksi tinggi pada beban angin puncak.',
            'Thin FRP panels risk high deflection under peak wind loads.',
            'fea',
            'prob-casing',
          ),
        ],
      },
      {
        id: 'aud-des-ifc',
        code: 'D-20',
        depth: 2,
        stage: 'design',
        titleId: 'Kesiapan Desain & Gambar Kerja',
        titleEn: 'Design Review & IFC Readiness',
        status: 'pass',
        score: 100,
        weight: 0.9,
        children: [
          leaf(
            'aud-d4',
            'D-21',
            'design',
            'Persetujuan GA Sheet 00 & IFC',
            'GA Sheet 00 & IFC Approval',
            checklistStatus(ownerDoc.pct),
            `${ownerDoc.done}/${ownerDoc.total} (${ownerDoc.pct}%)`,
            '100% terverifikasi',
            'ISO 9001 · BPMN GW-01',
            'Lengkapi verifikasi Kickoff, IFC & PTW pada tab Workflow BPMN.',
            'Complete Kickoff, IFC & PTW items in the BPMN Workflow tab.',
            'workflow',
            'prob-doc-ifc',
          ),
          leaf(
            'aud-d5',
            'D-22',
            'design',
            'Kelengkapan Paket 27 Lembar 2D',
            '27-Sheet 2D Drawing Coverage',
            'pass',
            'Sheet 00 + 01–26 (27 lembar)',
            'Lengkap GA + Detail Parts',
            'ISO 128 · ASME Y14.5',
            'Seluruh sheet gambar 2D siap dicetak ke PDF Book 27 lembar.',
            'All 27 engineering sheets ready for PDF Book export.',
            'drawing',
          ),
        ],
      },
    ],
  };

  const analysisStage: AuditNode = {
    id: 'aud-analysis',
    code: 'A-00',
    depth: 1,
    stage: 'analysis',
    titleId: '02. Analisis Multi-Fisika',
    titleEn: '02. Multi-Physics Analysis',
    status: 'pass',
    score: 100,
    weight: 2.2,
    targetTab: 'thermo',
    children: [
      {
        id: 'aud-an-thermo',
        code: 'A-10',
        depth: 2,
        stage: 'analysis',
        titleId: 'Termodinamika & Merkel',
        titleEn: 'Thermodynamics & Merkel',
        status: 'pass',
        score: 100,
        weight: 1.4,
        children: [
          leaf(
            'aud-a1',
            'A-11',
            'analysis',
            'Kapasitas Termal (Capability %)',
            'Thermal Capability (%)',
            cap >= 100 ? 'pass' : cap >= 94 ? 'warn' : 'fail',
            `${cap.toFixed(1)}%`,
            '≥ 100.0%',
            'CTI ATC-105',
            cap < 100
              ? `Defisit ${(100 - cap).toFixed(1)}% — perbesar airflow, pitch, VFD, atau tinggi fill.`
              : 'Kapasitas pendinginan memenuhi/melebihi target desain.',
            cap < 100
              ? `Shortfall of ${(100 - cap).toFixed(1)}% — increase airflow, pitch, VFD, or fill height.`
              : 'Cooling capacity meets or exceeds design target.',
            'thermo',
            'prob-thermal-cap',
            1.6,
          ),
          leaf(
            'aud-a2',
            'A-12',
            'analysis',
            'Rasio Air / Udara (L/G)',
            'Liquid-to-Gas Ratio (L/G)',
            lg >= 0.6 && lg <= 2.2 ? 'pass' : 'warn',
            `${lg.toFixed(2)}`,
            '0.60 – 2.20 kg/kg',
            'CTI STD-201 · Merkel',
            'L/G di luar jendela optimal menurunkan efisiensi perpindahan kalor.',
            'Out-of-range L/G degrades heat & mass transfer efficiency.',
            'thermo',
            'prob-thermal-cap',
          ),
          leaf(
            'aud-a3',
            'A-13',
            'analysis',
            'Margin Approach terhadap Wet Bulb',
            'Approach Margin vs Wet Bulb',
            results.approachC >= 2.2 ? 'pass' : 'warn',
            `${results.approachC.toFixed(1)} °C`,
            '≥ 2.2 °C (praktis crossflow)',
            'Hensley Fundamentals',
            'Approach terlalu ketat membuat ukuran menara melonjak eksponensial.',
            'Very tight approach exponentially increases required tower size.',
            'curves',
            'prob-thermal-cap',
          ),
        ],
      },
      {
        id: 'aud-an-cfd',
        code: 'A-20',
        depth: 2,
        stage: 'analysis',
        titleId: 'CFD, Aerodinamika & Fan',
        titleEn: 'CFD, Aerodynamics & Fan',
        status: 'pass',
        score: 100,
        weight: 1.2,
        children: [
          leaf(
            'aud-a4',
            'A-21',
            'analysis',
            'Kecepatan Ujung Bilah (Tip Speed)',
            'Fan Blade Tip Speed',
            tip <= 61 ? 'pass' : tip <= 68 ? 'warn' : 'fail',
            `${tip.toFixed(1)} m/s`,
            '≤ 61.0 m/s',
            'CTI · Acoustical Limit',
            'Tip speed berlebih memicu bising aerodinamis tajam & erosi tepi bilah.',
            'Excess tip speed drives steep blade noise and leading-edge erosion.',
            'cfd',
            'prob-tip-speed',
          ),
          leaf(
            'aud-a5',
            'A-22',
            'analysis',
            'Kecepatan Udara Muka Fill',
            'Fill Face Air Velocity',
            vFill >= 1.2 && vFill <= 3.6 ? 'pass' : 'warn',
            `${vFill.toFixed(2)} m/s`,
            '1.20 – 3.60 m/s',
            'Thermal Design Ch. 10',
            'Kecepatan muka fill tinggi berpotensi membawa carryover/drift berlebih.',
            'Excess fill velocity increases drift carryover and static loss.',
            'cfd',
            'prob-pressure-drop',
          ),
          leaf(
            'aud-a6',
            'A-23',
            'analysis',
            'Rasio Tekanan Statis / Dinamis',
            'Static-to-Dynamic Pressure Ratio',
            pressRatio >= 4.0 ? 'pass' : 'warn',
            `${pressRatio.toFixed(2)}`,
            '≥ 4.0 (target ≥ 5.0)',
            'Thermal Design Ch. 10',
            'Menjamin distribusi udara merata melintasi seluruh permukaan fill.',
            'Ensures uniform airflow distribution across crossflow fill.',
            'cfd',
            'prob-pressure-drop',
          ),
          leaf(
            'aud-a7',
            'A-24',
            'analysis',
            'Estimasi Resirkulasi Udara Buang',
            'Estimated Exhaust Recirculation',
            recirc <= 8 ? 'pass' : recirc <= 14 ? 'warn' : 'fail',
            `${recirc.toFixed(1)}%`,
            '≤ 8.0%',
            'Hensley Fig. 35',
            'Resirkulasi tinggi menaikkan wet bulb efektif udara masuk.',
            'High recirculation raises effective entering wet-bulb temperature.',
            'fundamentals',
            'prob-recirc',
          ),
        ],
      },
      {
        id: 'aud-an-fea',
        code: 'A-30',
        depth: 2,
        stage: 'analysis',
        titleId: 'FEA Struktural & Beban Ekstrem',
        titleEn: 'Structural FEA & Extreme Loads',
        status: 'pass',
        score: 100,
        weight: 1.4,
        children: [
          leaf(
            'aud-a8',
            'A-31',
            'analysis',
            'Faktor Keamanan Minimum (FoS)',
            'Minimum Safety Factor (FoS)',
            minFos >= targetFos ? 'pass' : minFos >= targetFos * 0.85 ? 'warn' : 'fail',
            `${minFos.toFixed(2)}×`,
            `≥ ${targetFos.toFixed(2)}×`,
            'AISC · ASCE 7 Seismic/Wind',
            'Perkuat tebal FRP casing atau kurangi tegangan akar bilah fan.',
            'Increase FRP casing thickness or reduce blade root loading.',
            'fea',
            'prob-fea-fos',
            1.5,
          ),
          leaf(
            'aud-a9',
            'A-32',
            'analysis',
            'Defleksi Ujung Bilah Fan',
            'Fan Blade Tip Deflection',
            results.bladeTipDeflectionMm <= 45 ? 'pass' : results.bladeTipDeflectionMm <= 65 ? 'warn' : 'fail',
            `${results.bladeTipDeflectionMm.toFixed(1)} mm`,
            '≤ 45.0 mm',
            'CTI · Fan Stack Clearance',
            'Defleksi besar berisiko mengenai shroud/fan stack saat beban puncak.',
            'Large deflection risks blade-to-shroud rub under peak load.',
            'fea',
            'prob-fea-fos',
          ),
          leaf(
            'aud-a10',
            'A-33',
            'analysis',
            'Cek Utilisasi Komponen FEA',
            'FEA Component Utilization Checks',
            results.feaChecks.every((c) => c.status === 'pass')
              ? 'pass'
              : results.feaChecks.some((c) => c.status === 'fail')
                ? 'fail'
                : 'warn',
            `${results.feaChecks.filter((c) => c.status === 'pass').length}/${results.feaChecks.length} OK`,
            'Semua komponen PASS',
            'ASCE 7 · ACI 318',
            'Lihat rincian tegangan tiap komponen pada tab Analisis FEA.',
            'Inspect per-component stress ratios in the FEA Analysis tab.',
            'fea',
            'prob-casing',
          ),
        ],
      },
      {
        id: 'aud-an-noise',
        code: 'A-40',
        depth: 2,
        stage: 'analysis',
        titleId: 'Akustik & Lingkungan',
        titleEn: 'Acoustics & Community Noise',
        status: 'pass',
        score: 100,
        weight: 1.0,
        children: [
          leaf(
            'aud-a11',
            'A-41',
            'analysis',
            `SPL @ Pengamat (${params.observerDistM} m)`,
            `SPL @ Observer (${params.observerDistM} m)`,
            results.noiseStatus === 'compliant' ? 'pass' : results.noiseStatus === 'caution' ? 'warn' : 'fail',
            `${spl.toFixed(1)} dBA`,
            '≤ 68.0 dBA (standar industri)',
            'CTI ATC-128 · ISO 3744',
            'Pertimbangkan VFD malam, peredam louver, atau fan blade pitch lebih rendah.',
            'Consider nighttime VFD trim, acoustic louver barrier, or lower pitch.',
            'noise',
            'prob-noise',
          ),
        ],
      },
    ],
  };

  const waterStage: AuditNode = {
    id: 'aud-water',
    code: 'W-00',
    depth: 1,
    stage: 'water',
    titleId: '03. Kualitas Air, Kimia & BMP',
    titleEn: '03. Water Quality, Chemistry & BMP',
    status: 'pass',
    score: 100,
    weight: 1.5,
    targetTab: 'water',
    children: [
      {
        id: 'aud-w-chem',
        code: 'W-10',
        depth: 2,
        stage: 'water',
        titleId: 'Keseimbangan LSI, Silika & CoC',
        titleEn: 'LSI Balance, Silica & CoC',
        status: 'pass',
        score: 100,
        weight: 1,
        children: [
          leaf(
            'aud-w1',
            'W-11',
            'water',
            'Langelier Saturation Index (LSI)',
            'Langelier Saturation Index (LSI)',
            lsi >= -0.5 && lsi <= 1.2 ? 'pass' : lsi >= -1.0 && lsi <= 2.0 ? 'warn' : 'fail',
            `${lsi.toFixed(2)} (${results.waterQuality.lsiStatus})`,
            '−0.50 s.d. +1.20 (inhibited)',
            'AWT · CTI WMS-112',
            lsi > 1.2
              ? 'Potensi kerak CaCO₃ tinggi — aktifkan kontrol asam pH atau turunkan CoC.'
              : lsi < -0.5
                ? 'Air cenderung korosif — naikkan pH target atau kurangi acid feed.'
                : 'Keseimbangan air berada pada rentang aman.',
            lsi > 1.2
              ? 'High CaCO₃ scaling risk — enable acid pH feed or lower CoC.'
              : lsi < -0.5
                ? 'Corrosive tendency — raise target pH or trim acid feed.'
                : 'Water scaling/corrosion index is balanced.',
            'water',
            'prob-lsi',
            1.4,
          ),
          leaf(
            'aud-w2',
            'W-12',
            'water',
            'Kadar Silika Sirkulasi (SiO₂)',
            'Circulating Silica (SiO₂)',
            silica <= 150 ? 'pass' : silica <= 180 ? 'warn' : 'fail',
            `${Math.round(silica)} ppm`,
            '≤ 150 ppm',
            'JEA BMP · AWT',
            'Silika tinggi membentuk kerak amorf sangat keras — turunkan CoC.',
            'Elevated silica causes tenacious amorphous scale — reduce CoC.',
            'water',
            'prob-silica',
          ),
          leaf(
            'aud-w3',
            'W-13',
            'water',
            'Larangan Inhibitor Molybdate',
            'Prohibited Molybdate Inhibitor Check',
            moActive ? 'fail' : 'pass',
            moActive ? 'AKTIF (DILARANG)' : 'Bebas Molybdate',
            'Nol Molybdate di sewer',
            'JEA BMP MAHL (12.3 lb/day)',
            'Segera nonaktifkan Molybdate dan beralih ke program inhibitor ramah lingkungan.',
            'Disable Molybdate immediately and switch to compliant inhibitor.',
            'water',
            'prob-molybdate',
            1.6,
          ),
          leaf(
            'aud-w4',
            'W-14',
            'water',
            'Kepatuhan Baku Mutu Blowdown',
            'Blowdown Discharge Compliance',
            waterOk ? 'pass' : 'fail',
            `${results.waterQuality.complianceChecks.filter((c) => c.status === 'pass').length}/${results.waterQuality.complianceChecks.length} PASS`,
            'Semua parameter lulus',
            'JEA BMP · EPA',
            'Periksa parameter logam berat, COD, TSS, minyak, dan suhu buangan.',
            'Check metals, COD, TSS, oil & grease, and discharge temperature.',
            'water',
            'prob-discharge',
          ),
        ],
      },
    ],
  };

  const assemblyStage: AuditNode = {
    id: 'aud-asm',
    code: 'M-00',
    depth: 1,
    stage: 'assembly',
    titleId: '04. Perakitan, Sipil & MEP',
    titleEn: '04. Assembly, Civil & MEP',
    status: 'pass',
    score: 100,
    weight: 1.1,
    targetTab: 'workflow',
    children: [
      {
        id: 'aud-m-group',
        code: 'M-10',
        depth: 2,
        stage: 'assembly',
        titleId: 'Progress Checklist Lapangan (BPMN)',
        titleEn: 'Field Checklist Progress (BPMN)',
        status: 'pass',
        score: 100,
        weight: 1,
        children: [
          leaf(
            'aud-m1',
            'M-11',
            'assembly',
            'Sipil, Pondasi & Grouting',
            'Civil, Foundation & Grouting',
            checklistStatus(civilStats.pct),
            `${civilStats.done}/${civilStats.total} (${civilStats.pct}%)`,
            '100% verifikasi site',
            'SNI 2847 · ACI 318',
            'Tandai item checklist pada swimlane Sipil di tab Workflow BPMN.',
            'Check off Civil swimlane items inside Workflow BPMN tab.',
            'workflow',
            'prob-asm-civil',
          ),
          leaf(
            'aud-m2',
            'M-12',
            'assembly',
            'Erection, Fill & Alignment Fan',
            'Erection, Fill & Fan Alignment',
            checklistStatus(mechStats.pct),
            `${mechStats.done}/${mechStats.total} (${mechStats.pct}%)`,
            '100% verifikasi site',
            'ISO 1940 G6.3 · CTI',
            'Verifikasi torsi baut, pitch bilah ±0,2° & laser alignment ≤0,05 mm.',
            'Verify bolt torque, blade pitch ±0.2° & laser alignment ≤0.05 mm.',
            'workflow',
            'prob-asm-mech',
          ),
          leaf(
            'aud-m3',
            'M-13',
            'assembly',
            'Piping, Makeup, VFD & Sensor',
            'Piping, Makeup, VFD & Sensors',
            checklistStatus(peStats.pct),
            `${peStats.done}/${peStats.total} (${peStats.pct}%)`,
            '100% verifikasi site',
            'ASME B31.3 · IEC 60364',
            'Pastikan nozzle bebas gaya pipa, grounding <5 Ω & interlock vibrasi aktif.',
            'Ensure zero nozzle load, earthing <5 Ω & vibration interlock live.',
            'workflow',
            'prob-asm-mep',
          ),
          leaf(
            'aud-m4',
            'M-14',
            'assembly',
            'Flushing, Passivation & Dosing',
            'Flushing, Passivation & Dosing',
            checklistStatus(chemStats.pct),
            `${chemStats.done}/${chemStats.total} (${chemStats.pct}%)`,
            '100% verifikasi site',
            'ASHRAE 188 · AWT',
            'Lakukan flushing awal, passivation & setup lockout blowdown.',
            'Run initial flush, passivation & configure blowdown lockout.',
            'workflow',
            'prob-lsi',
          ),
        ],
      },
    ],
  };

  const commStage: AuditNode = {
    id: 'aud-comm',
    code: 'C-00',
    depth: 1,
    stage: 'commissioning',
    titleId: '05. Commissioning & Uji Performa',
    titleEn: '05. Commissioning & Performance Test',
    status: 'pass',
    score: 100,
    weight: 1.0,
    targetTab: 'workflow',
    children: [
      {
        id: 'aud-c-group',
        code: 'C-10',
        depth: 2,
        stage: 'commissioning',
        titleId: 'Verifikasi Uji & Kesiapan Operasi',
        titleEn: 'Test Verification & O&M Readiness',
        status: 'pass',
        score: 100,
        weight: 1,
        children: [
          leaf(
            'aud-c1',
            'C-11',
            'commissioning',
            'Hydrotest, Dry Run & CTI ATC-105',
            'Hydrotest, Dry Run & CTI ATC-105',
            checklistStatus(commStats.pct),
            `${commStats.done}/${commStats.total} (${commStats.pct}%)`,
            '100% tanda tangan QA',
            'CTI ATC-105 · ISO 10816',
            'Selesaikan checklist swimlane QA/QC & uji termal steady-state.',
            'Complete QA/QC swimlane checklist & steady-state thermal test.',
            'workflow',
            'prob-comm',
          ),
          leaf(
            'aud-c2',
            'C-12',
            'commissioning',
            'Batas Vibrasi Fan Referensi',
            'Allowable Fan Vibration Envelope',
            results.fundamentals.allowableVibDoubleAmpMils > 0 ? 'pass' : 'warn',
            `≤ ${results.fundamentals.allowableVibDoubleAmpMils.toFixed(1)} mils`,
            `Eq. 19 @ ${results.fanRpm.toFixed(0)} RPM`,
            'Hensley Eq. 18–19',
            'Pastikan vibration cutout switch disetel sesuai batas ini.',
            'Ensure vibration cutout switch matches calculated threshold.',
            'fundamentals',
          ),
          leaf(
            'aud-c3',
            'C-13',
            'commissioning',
            'Kesiapan Rutinitas O&M Shift',
            'Routine O&M Checklist Readiness',
            omStats.pct >= 60 ? 'pass' : 'warn',
            `${omStats.done}/${omStats.total} (${omStats.pct}%)`,
            'Logsheet & jadwal PM aktif',
            'ASHRAE 188 · ISO 55001',
            'Tinjau alur O&M 4-lane pada tab Workflow BPMN untuk operator.',
            'Review 4-lane O&M workflow inside BPMN tab with operators.',
            'workflow',
          ),
        ],
      },
    ],
  };

  const docStage: AuditNode = {
    id: 'aud-doc',
    code: 'F-00',
    depth: 1,
    stage: 'documentation',
    titleId: '06. Dokumentasi Akhir & Serah Terima',
    titleEn: '06. Final Documentation & Handover',
    status: 'pass',
    score: 100,
    weight: 0.9,
    targetTab: 'drawing',
    children: [
      {
        id: 'aud-f-group',
        code: 'F-10',
        depth: 2,
        stage: 'documentation',
        titleId: 'Paket Dokumen & BAST',
        titleEn: 'Dossier Package & FAC Handover',
        status: 'pass',
        score: 100,
        weight: 1,
        children: [
          leaf(
            'aud-f1',
            'F-11',
            'documentation',
            'Dossier Laporan 9-Tab & Watermark',
            '9-Tab Export Dossier & Watermark',
            'pass',
            'PDF · Office/ODF · HTML Offline',
            'Siap ekspor dari menu Ekspor',
            'ISO 9001 Document Control',
            'Seluruh laporan dilengkapi watermark transparan MST Pasti Nempel.',
            'All exports include transparent MST Pasti Nempel watermark.',
            'manual',
          ),
          leaf(
            'aud-f2',
            'F-12',
            'documentation',
            'Checklist BAST, Pelatihan & Arsip CTI',
            'Handover, Training & CTI Archive',
            checklistStatus(docStats.pct),
            `${docStats.done}/${docStats.total} (${docStats.pct}%)`,
            '100% ditandatangani Owner',
            'Contract Spec · ISO 9001',
            'Selesaikan serah terima As-Built, manual O&M & tanda tangan BAST.',
            'Complete As-Built pack, O&M manual & signed FAC handover.',
            'workflow',
            'prob-doc-handover',
          ),
        ],
      },
    ],
  };

  const root = rollupNode({
    id: 'aud-root',
    code: 'SYS-00',
    depth: 0,
    stage: 'design',
    titleId: `Audit Rekursif Menyeluruh — ${params.seriesModelId ?? 'XF-250'}`,
    titleEn: `Comprehensive Recursive Audit — ${params.seriesModelId ?? 'XF-250'}`,
    status: 'pass',
    score: 100,
    weight: 1,
    children: [designStage, analysisStage, waterStage, assemblyStage, commStage, docStage],
  });

  const counts = countLeaves(root);
  return {
    root,
    totalLeaves: counts.total,
    passCount: counts.pass,
    warnCount: counts.warn,
    failCount: counts.fail,
    overallScore: root.score,
    overallStatus: root.status,
    stages: root.children ?? [],
  };
}

/* -------------------------------------------------------------------------- */
/* 2. RECURSIVE PROBLEM / FAULT-TREE SYSTEM                                   */
/* -------------------------------------------------------------------------- */

function rollupProblem(node: ProblemNode): ProblemNode {
  if (!node.children || node.children.length === 0) {
    return node;
  }
  const children = node.children.map(rollupProblem);
  const anyActive = children.some((c) => c.isActive);
  const hasCritical = children.some((c) => c.isActive && c.severity === 'critical');
  const hasWarn = children.some((c) => c.isActive && c.severity === 'warning');
  return {
    ...node,
    children,
    isActive: anyActive || node.isActive,
    severity: hasCritical ? 'critical' : hasWarn ? 'warning' : 'ok',
  };
}

function countProblemNodes(node: ProblemNode): {
  total: number;
  critical: number;
  warning: number;
  healthy: number;
} {
  if (!node.children || node.children.length === 0) {
    return {
      total: 1,
      critical: node.isActive && node.severity === 'critical' ? 1 : 0,
      warning: node.isActive && node.severity === 'warning' ? 1 : 0,
      healthy: !node.isActive ? 1 : 0,
    };
  }
  return node.children.reduce(
    (acc, ch) => {
      const c = countProblemNodes(ch);
      return {
        total: acc.total + c.total,
        critical: acc.critical + c.critical,
        warning: acc.warning + c.warning,
        healthy: acc.healthy + c.healthy,
      };
    },
    { total: 1, critical: 0, warning: 0, healthy: 0 },
  );
}

export function buildRecursiveProblemTree(
  params: SimParams,
  results: SimResults,
  audit: AuditSummary,
): ProblemSummary {
  const leafById: Record<string, AuditNode> = {};
  const walk = (n: AuditNode) => {
    if (!n.children || n.children.length === 0) leafById[n.id] = n;
    else n.children.forEach(walk);
  };
  walk(audit.root);

  const sevOf = (auditId: string): { isActive: boolean; severity: 'critical' | 'warning' | 'ok' } => {
    const a = leafById[auditId];
    if (!a || a.status === 'pass') return { isActive: false, severity: 'ok' };
    return { isActive: true, severity: a.status === 'fail' ? 'critical' : 'warning' };
  };

  const root = rollupProblem({
    id: 'prob-root',
    code: 'PT-00',
    depth: 0,
    stage: 'design',
    severity: 'ok',
    isActive: false,
    titleId: `Pohon Masalah Rekursif — ${params.seriesModelId ?? 'XF-250'}`,
    titleEn: `Recursive Fault Tree — ${params.seriesModelId ?? 'XF-250'}`,
    symptomId: 'Dekomposisi akar masalah lintas desain, multi-fisika, kualitas air, perakitan & dokumentasi.',
    symptomEn: 'Top-down root-cause decomposition across design, physics, water quality, assembly & docs.',
    children: [
      {
        id: 'prob-cat-thermal',
        code: 'PT-10',
        depth: 1,
        stage: 'analysis',
        severity: 'ok',
        isActive: false,
        titleId: 'Defisit Performa Termal & Aliran Udara',
        titleEn: 'Thermal Capacity & Airflow Deficit',
        symptomId: 'Air dingin keluar lebih panas dari target desain atau resirkulasi plume tinggi.',
        symptomEn: 'Cold water outlet exceeds target temperature or plume recirculates.',
        targetTab: 'thermo',
        children: [
          {
            id: 'prob-thermal-cap',
            code: 'PT-11',
            depth: 2,
            stage: 'analysis',
            ...sevOf('aud-a1'),
            titleId: 'KaV/L Tersedia < Kebutuhan Merkel',
            titleEn: 'Available KaV/L Below Merkel Demand',
            symptomId: 'Kapasitas termal turun di bawah 100% beban desain.',
            symptomEn: 'Thermal capability drops below 100% design heat duty.',
            measured: `${results.capabilityPct.toFixed(1)}% (${results.kaVLAvailable.toFixed(2)} vs ${results.kaVLRequired.toFixed(2)})`,
            limit: '≥ 100.0%',
            impactId: 'Suhu kondensor/chiller naik, konsumsi daya kompresor meningkat tajam.',
            impactEn: 'Condenser/chiller approach degrades and compressor power spikes.',
            actionId: 'Naikkan tinggi fill, ganti ke fill high-efficiency, naikkan pitch/VFD, atau tambah sel.',
            actionEn: 'Increase fill height, upgrade to high-eff fill, raise pitch/VFD, or add cells.',
            standard: 'CTI ATC-105',
            targetTab: 'thermo',
            solverLever: 'fillHeight / fillType / bladePitchDeg / vfdPercent',
            children: [
              {
                id: 'prob-fan-cov',
                code: 'PT-11.1',
                depth: 3,
                stage: 'design',
                ...sevOf('aud-d1'),
                titleId: 'Cakupan Fan Kurang Optimal',
                titleEn: 'Undersized Fan Coverage Ratio',
                symptomId: 'Luas sapuan kipas terlalu kecil dibanding luas sel menara.',
                symptomEn: 'Fan swept area too small relative to cell footprint.',
                measured: `${results.thermalDesign.fanCoveragePct.toFixed(1)}%`,
                limit: '≥ 26.0%',
                actionId: 'Perbesar diameter kipas sesuai rekomendasi katalog Seri XF.',
                actionEn: 'Increase fan diameter per Series XF catalog guidance.',
                targetTab: 'cad',
                solverLever: 'fanDiameter',
              },
              {
                id: 'prob-recirc',
                code: 'PT-11.2',
                depth: 3,
                stage: 'analysis',
                ...sevOf('aud-a7'),
                titleId: 'Resirkulasi Udara Lembap Tinggi',
                titleEn: 'High Humid Exhaust Recirculation',
                symptomId: 'Udara buang tersedot kembali ke louver intake sehingga T_wb efektif naik.',
                symptomEn: 'Exhaust plume bends into intake louvers raising entering wet bulb.',
                measured: `${results.fundamentals.recirculationRectPct.toFixed(1)}%`,
                limit: '≤ 8.0%',
                actionId: 'Tingkatkan clearance louver, orientasi terhadap angin dominan, atau tinggi stack.',
                actionEn: 'Increase louver clearance, orient against prevailing wind, or extend fan stack.',
                targetTab: 'fundamentals',
              },
            ],
          },
          {
            id: 'prob-pressure-drop',
            code: 'PT-12',
            depth: 2,
            stage: 'analysis',
            ...sevOf('aud-a5'),
            titleId: 'Pressure Drop & Kecepatan Muka Fill',
            titleEn: 'Static Pressure Drop & Fill Face Velocity',
            symptomId: 'Aliran udara melintasi fill berpotensi memicu drift carryover & beban fan tinggi.',
            symptomEn: 'High fill velocity drives drift carryover and elevated static pressure loss.',
            measured: `${results.fillFaceVelocityMs.toFixed(2)} m/s · ΔP ${results.totalStaticPressurePa.toFixed(0)} Pa`,
            limit: '1.20–3.60 m/s',
            actionId: 'Optimalkan sudut louver (35°–45°) & jaga rasio static/dynamic ≥ 4.',
            actionEn: 'Optimize louver angle (35°–45°) and hold static/dynamic ratio ≥ 4.',
            targetTab: 'cfd',
            solverLever: 'louverAngleDeg / vfdPercent',
          },
        ],
      },
      {
        id: 'prob-cat-mech',
        code: 'PT-20',
        depth: 1,
        stage: 'analysis',
        severity: 'ok',
        isActive: false,
        titleId: 'Integritas Struktur FEA & Akustik',
        titleEn: 'FEA Structural Integrity & Acoustics',
        symptomId: 'Potensi kelebihan tegangan mekanikal, defleksi bilah, atau bising melampaui batas.',
        symptomEn: 'Risk of overstress, blade deflection, or community noise exceedance.',
        targetTab: 'fea',
        children: [
          {
            id: 'prob-fea-fos',
            code: 'PT-21',
            depth: 2,
            stage: 'analysis',
            ...sevOf('aud-a8'),
            titleId: 'Faktor Keamanan Struktur (FoS) Rendah',
            titleEn: 'Low Structural Safety Factor (FoS)',
            symptomId: 'Tegangan Von Mises mendekati/melewati batas izin beban angin & gempa.',
            symptomEn: 'Von Mises stress approaches allowable limit under wind/seismic load.',
            measured: `${results.minFos.toFixed(2)}× (${results.maxVonMisesMpa.toFixed(1)} MPa)`,
            limit: `≥ ${params.safetyFactorTarget.toFixed(2)}×`,
            impactId: 'Risiko retak delaminasi FRP, buckling kolom, atau patah akar bilah kipas.',
            impactEn: 'Risk of FRP delamination, column buckling, or fan blade root fatigue.',
            actionId: 'Tebalkan casing FRP, kurangi kecepatan putar fan puncak, atau perkuat bracing.',
            actionEn: 'Increase FRP casing thickness, trim peak RPM, or reinforce bracing.',
            targetTab: 'fea',
            solverLever: 'casingThicknessMm / vfdPercent',
            children: [
              {
                id: 'prob-casing',
                code: 'PT-21.1',
                depth: 3,
                stage: 'design',
                ...sevOf('aud-d3'),
                titleId: 'Ketebalan Dinding FRP Casing Tipis',
                titleEn: 'Insufficient FRP Casing Thickness',
                symptomId: 'Panel samping berdefleksi tinggi pada hembusan angin desain.',
                symptomEn: 'Casing wall experiences high bending stress under design wind.',
                measured: `${params.casingThicknessMm} mm`,
                limit: '≥ 8 mm',
                actionId: 'Tingkatkan ketebalan FRP menjadi 8–14 mm sesuai beban angin.',
                actionEn: 'Upgrade FRP panel thickness to 8–14 mm for wind rating.',
                targetTab: 'fea',
                solverLever: 'casingThicknessMm',
              },
            ],
          },
          {
            id: 'prob-noise',
            code: 'PT-22',
            depth: 2,
            stage: 'analysis',
            ...sevOf('aud-a11'),
            titleId: 'Tingkat Bising SPL Melebihi Ambang',
            titleEn: 'Observer SPL Exceeds Noise Limit',
            symptomId: 'Suara kipas, jatuhan air, dan gearbox melampaui baku mutu akustik.',
            symptomEn: 'Combined fan, waterfall, and gear noise exceeds acoustic target.',
            measured: `${results.splAtObserverDba.toFixed(1)} dBA @ ${params.observerDistM} m`,
            limit: '≤ 68.0 dBA',
            actionId: 'Turunkan tip speed lewat VFD/pitch atau pasang louver peredam akustik.',
            actionEn: 'Lower tip speed via VFD/pitch or install acoustic louver barrier.',
            targetTab: 'noise',
            solverLever: 'barrierAttenDb / vfdPercent',
            children: [
              {
                id: 'prob-tip-speed',
                code: 'PT-22.1',
                depth: 3,
                stage: 'analysis',
                ...sevOf('aud-a4'),
                titleId: 'Tip Speed Bilah Fan Berlebih',
                titleEn: 'Excessive Fan Blade Tip Speed',
                symptomId: 'Bising aerodinamis meningkat sebanding pangkat 5 kecepatan ujung bilah.',
                symptomEn: 'Aerodynamic noise scales steeply (~5th power) with tip speed.',
                measured: `${results.tipSpeedMs.toFixed(1)} m/s`,
                limit: '≤ 61.0 m/s',
                actionId: 'Kurangi VFD % atau gunakan kipas berdiameter/pitch lebih sesuai.',
                actionEn: 'Trim VFD % or rebalance blade diameter and pitch angle.',
                targetTab: 'cfd',
                solverLever: 'vfdPercent',
              },
            ],
          },
        ],
      },
      {
        id: 'prob-cat-water',
        code: 'PT-30',
        depth: 1,
        stage: 'water',
        severity: 'ok',
        isActive: false,
        titleId: 'Risiko Kerak, Korosi, Biofilm & Limbah',
        titleEn: 'Scaling, Corrosion, Biofilm & Discharge Risks',
        symptomId: 'Kualitas air sirkulasi berpotensi merusak fill/pipa atau melanggar baku mutu.',
        symptomEn: 'Water chemistry risks fill scaling, corrosion, or permit exceedance.',
        targetTab: 'water',
        children: [
          {
            id: 'prob-lsi',
            code: 'PT-31',
            depth: 2,
            stage: 'water',
            ...sevOf('aud-w1'),
            titleId: 'Indeks LSI di Luar Jendela Aman',
            titleEn: 'LSI Outside Balanced Control Window',
            symptomId: 'Kecenderungan kerak CaCO₃ atau korosi logam di heat exchanger.',
            symptomEn: 'Active CaCO₃ scaling or metallic corrosion tendency.',
            measured: `LSI ${results.waterQuality.lsi.toFixed(2)} (pH ${results.waterQuality.effectivePh.toFixed(2)})`,
            limit: '−0.50 s.d. +1.20',
            actionId: 'Aktifkan kontrol asam pH (sulfuric acid feed) atau sesuaikan CoC.',
            actionEn: 'Enable acid pH feed control or adjust Cycles of Concentration.',
            targetTab: 'water',
            solverLever: 'useAcidControl / cyclesOfConc',
          },
          {
            id: 'prob-silica',
            code: 'PT-32',
            depth: 2,
            stage: 'water',
            ...sevOf('aud-w2'),
            titleId: 'Silika Sirkulasi Terlalu Pekat',
            titleEn: 'Excessive Circulating Silica (SiO₂)',
            symptomId: 'Potensi kerak silika amorf yang sulit dibersihkan secara kimia.',
            symptomEn: 'Risk of hard amorphous silica scale on fill and HX tubes.',
            measured: `${Math.round(results.waterQuality.silicaPpm)} ppm`,
            limit: '≤ 150 ppm',
            actionId: 'Turunkan setpoint CoC untuk meningkatkan blowdown terkendali.',
            actionEn: 'Lower CoC setpoint to increase controlled blowdown rate.',
            targetTab: 'water',
            solverLever: 'cyclesOfConc',
          },
          {
            id: 'prob-molybdate',
            code: 'PT-33',
            depth: 2,
            stage: 'water',
            ...sevOf('aud-w3'),
            titleId: 'Pelanggaran Inhibitor Molybdate',
            titleEn: 'Prohibited Molybdate Inhibitor Active',
            symptomId: 'Penggunaan Molybdate dilarang pada saluran buangan sewer / BMP.',
            symptomEn: 'Molybdate corrosion inhibitor prohibited for sewer discharge.',
            measured: params.useMolybdate ? `${results.waterQuality.moDailyLbs.toFixed(2)} lb/day` : '0.00 lb/day',
            limit: '0 (PROHIBITED)',
            impactId: 'Risiko sanksi lingkungan, surcharge IPAL, & pencabutan izin buang.',
            impactEn: 'Regulatory noncompliance, surcharges, and discharge permit risk.',
            actionId: 'Nonaktifkan Molybdate & beralih ke program fosfonat/polimer.',
            actionEn: 'Disable Molybdate and switch to compliant polymer/phosphonate.',
            targetTab: 'water',
            solverLever: 'useMolybdate',
          },
          {
            id: 'prob-discharge',
            code: 'PT-34',
            depth: 2,
            stage: 'water',
            ...sevOf('aud-w4'),
            titleId: 'Parameter Baku Mutu Blowdown Gagal',
            titleEn: 'Blowdown Discharge Limit Breach',
            symptomId: 'Salah satu parameter (Cu/Pb/COD/TSS/Oil/Temp) melampaui batas distrik.',
            symptomEn: 'One or more blowdown effluent parameters breach district limits.',
            measured: `${results.waterQuality.complianceChecks.filter((c) => c.status === 'fail').length} FAIL`,
            limit: '0 FAIL',
            actionId: 'Periksa pre-treatment, oil skimmer, & filtrasi sidestream sebelum buang.',
            actionEn: 'Add sidestream filtration, oil skimming, or equalize prior to blowdown.',
            targetTab: 'water',
          },
        ],
      },
      {
        id: 'prob-cat-exec',
        code: 'PT-40',
        depth: 1,
        stage: 'assembly',
        severity: 'ok',
        isActive: false,
        titleId: 'Gap Perakitan, Commissioning & Dokumentasi',
        titleEn: 'Assembly, Commissioning & Documentation Gaps',
        symptomId: 'Tahapan eksekusi lapangan atau arsip BAST belum lengkap 100%.',
        symptomEn: 'Pending field execution steps or final handover documentation.',
        targetTab: 'workflow',
        children: [
          {
            id: 'prob-doc-ifc',
            code: 'PT-41',
            depth: 2,
            stage: 'design',
            ...sevOf('aud-d4'),
            titleId: 'Approval GA/IFC & PTW Tertunda',
            titleEn: 'Pending GA/IFC Approval & PTW',
            symptomId: 'Verifikasi desain awal & izin kerja K3 belum ditandai selesai.',
            symptomEn: 'Initial design review and HSE permit checklists incomplete.',
            targetTab: 'workflow',
          },
          {
            id: 'prob-asm-civil',
            code: 'PT-42',
            depth: 2,
            stage: 'assembly',
            ...sevOf('aud-m1'),
            titleId: 'Checklist Pondasi Sipil Belum Lengkap',
            titleEn: 'Civil Foundation Checklist Incomplete',
            symptomId: 'Elevasi, curing beton, atau non-shrink grouting belum terverifikasi.',
            symptomEn: 'Foundation grade, curing, or non-shrink grout verification pending.',
            targetTab: 'workflow',
          },
          {
            id: 'prob-asm-mech',
            code: 'PT-43',
            depth: 2,
            stage: 'assembly',
            ...sevOf('aud-m2'),
            titleId: 'Checklist Erection & Alignment Belum Lengkap',
            titleEn: 'Erection & Alignment Checklist Incomplete',
            symptomId: 'Torsi baut, pitch bilah, atau laser alignment belum ditandatangani.',
            symptomEn: 'Bolt torque, blade pitch, or laser shaft alignment unsigned.',
            targetTab: 'workflow',
          },
          {
            id: 'prob-asm-mep',
            code: 'PT-44',
            depth: 2,
            stage: 'assembly',
            ...sevOf('aud-m3'),
            titleId: 'Checklist Piping, VFD & Sensor Belum Lengkap',
            titleEn: 'Piping, VFD & Sensor Checklist Incomplete',
            symptomId: 'Uji Megger, grounding, atau interlock vibration switch belum selesai.',
            symptomEn: 'Megger test, earthing, or vibration interlock verification pending.',
            targetTab: 'workflow',
          },
          {
            id: 'prob-comm',
            code: 'PT-45',
            depth: 2,
            stage: 'commissioning',
            ...sevOf('aud-c1'),
            titleId: 'Hydrotest & Uji CTI ATC-105 Belum Lengkap',
            titleEn: 'Hydrotest & CTI ATC-105 Pending',
            symptomId: 'Uji bocor basin 24 jam atau pencatatan steady-state belum tuntas.',
            symptomEn: '24 h basin leak test or steady-state thermal run pending.',
            targetTab: 'workflow',
          },
          {
            id: 'prob-doc-handover',
            code: 'PT-46',
            depth: 2,
            stage: 'documentation',
            ...sevOf('aud-f2'),
            titleId: 'Serah Terima BAST & As-Built Belum Lengkap',
            titleEn: 'BAST Handover & As-Built Pending',
            symptomId: 'Pelatihan operator dan penandatanganan BAST belum diselesaikan.',
            symptomEn: 'Operator training and signed Final Acceptance pending.',
            targetTab: 'workflow',
          },
        ],
      },
    ],
  });

  const stats = countProblemNodes(root);
  return {
    root,
    totalNodes: stats.total,
    activeCritical: stats.critical,
    activeWarning: stats.warning,
    healthyLeaves: stats.healthy,
  };
}

/* -------------------------------------------------------------------------- */
/* 3. RECURSIVE CLOSED-LOOP SOLVER SYSTEM                                     */
/* -------------------------------------------------------------------------- */

const FILL_ORDER: FillType[] = ['splash_grid', 'film_pvc', 'high_eff'];

const PARAM_LABELS: Partial<Record<keyof SimParams, { id: string; en: string }>> = {
  useMolybdate: { id: 'Inhibitor Molybdate', en: 'Molybdate Inhibitor' },
  casingThicknessMm: { id: 'Tebal FRP Casing', en: 'FRP Casing Thickness' },
  fillType: { id: 'Tipe Media Fill', en: 'Fill Media Type' },
  fillHeight: { id: 'Tinggi Media Fill', en: 'Fill Height' },
  bladePitchDeg: { id: 'Sudut Pitch Bilah', en: 'Blade Pitch Angle' },
  vfdPercent: { id: 'Kecepatan VFD Fan', en: 'Fan VFD Speed' },
  fanDiameter: { id: 'Diameter Fan', en: 'Fan Diameter' },
  louverAngleDeg: { id: 'Sudut Louver', en: 'Louver Angle' },
  barrierAttenDb: { id: 'Peredam Akustik / Barrier', en: 'Acoustic Barrier Attenuation' },
  cyclesOfConc: { id: 'Cycles of Concentration (CoC)', en: 'Cycles of Concentration (CoC)' },
  useAcidControl: { id: 'Kontrol Asam pH', en: 'Acid pH Control' },
  targetPhAcid: { id: 'Target pH Asam', en: 'Target Controlled pH' },
};

export function runRecursiveSolver(
  initialParams: SimParams,
  options: SolverOptions = DEFAULT_SOLVER_OPTIONS,
): SolverResult {
  const initialResults = runSimulation(initialParams);
  const initialAudit = runRecursiveAudit(initialParams, initialResults);
  const trace: SolverStepRecord[] = [];

  const pushTrace = (
    iteration: number,
    depth: number,
    ruleCode: string,
    stage: LifecycleStageId,
    paramKey: keyof SimParams | 'none',
    beforeVal: string,
    afterVal: string,
    reasonId: string,
    reasonEn: string,
    res: SimResults,
    aud: AuditSummary,
  ) => {
    const lbl = paramKey === 'none' ? 'Baseline' : PARAM_LABELS[paramKey]?.id ?? String(paramKey);
    trace.push({
      iteration,
      depth,
      ruleCode,
      stage,
      paramKey,
      paramLabel: lbl,
      beforeVal,
      afterVal,
      reasonId,
      reasonEn,
      auditScore: aud.overallScore,
      failCount: aud.failCount,
      warnCount: aud.warnCount,
      capabilityPct: res.capabilityPct,
      minFos: res.minFos,
      splDba: res.splAtObserverDba,
      lsi: res.waterQuality.lsi,
      motorPowerKw: res.motorPowerKw,
      tipSpeedMs: res.tipSpeedMs,
    });
  };

  pushTrace(
    0,
    0,
    'INIT',
    'design',
    'none',
    '-',
    '-',
    'Evaluasi awal parameter desain & hasil simulasi multi-fisika saat ini.',
    'Baseline evaluation of current design parameters and multi-physics state.',
    initialResults,
    initialAudit,
  );

  // Genuine recursive solver step function
  const solveRecursive = (
    curr: SimParams,
    depth: number,
  ): { params: SimParams; stopReason: 'converged' | 'max_depth' | 'local_optimum' } => {
    const res = runSimulation(curr);
    const aud = runRecursiveAudit(curr, res);

    // Check numeric engineering constraints (assembly/docs require human sign-off)
    const molyViol = options.autoDisableMolybdate && curr.useMolybdate;
    const tipViol = res.tipSpeedMs > options.maxTipSpeedMs;
    const fosViol = res.minFos < options.minFos;
    const capViol = res.capabilityPct < options.targetCapabilityPct;
    const splViol = res.splAtObserverDba > options.maxSplDba;
    const silicaViol = res.waterQuality.silicaPpm > 150;
    const lsiHighViol = res.waterQuality.lsi > 1.2;
    const lsiLowViol = res.waterQuality.lsi < -0.5;
    const excessVfd =
      options.trimExcessVfd &&
      res.capabilityPct > options.targetCapabilityPct + 8 &&
      curr.vfdPercent > 65 &&
      !capViol;

    if (
      !molyViol &&
      !tipViol &&
      !fosViol &&
      !capViol &&
      !splViol &&
      !silicaViol &&
      !lsiHighViol &&
      !lsiLowViol &&
      !excessVfd
    ) {
      return { params: curr, stopReason: 'converged' };
    }

    if (depth >= options.maxDepth) {
      return { params: curr, stopReason: 'max_depth' };
    }

    let next: SimParams | null = null;
    let ruleCode = '';
    let stage: LifecycleStageId = 'analysis';
    let key: keyof SimParams = 'vfdPercent';
    let beforeVal = '';
    let afterVal = '';
    let reasonId = '';
    let reasonEn = '';

    // Priority 1: Prohibited chemical compliance
    if (molyViol) {
      beforeVal = 'ON';
      afterVal = 'OFF';
      next = { ...curr, useMolybdate: false };
      ruleCode = 'SLV-W01';
      stage = 'water';
      key = 'useMolybdate';
      reasonId = 'Menonaktifkan Molybdate yang dilarang pada regulasi pembuangan JEA BMP.';
      reasonEn = 'Disabled prohibited Molybdate inhibitor to comply with JEA BMP discharge limits.';
    }
    // Priority 2: Mechanical tip speed safety
    else if (tipViol && curr.vfdPercent > 50) {
      const nv = Math.max(50, +(curr.vfdPercent - 8).toFixed(1));
      beforeVal = `${curr.vfdPercent}%`;
      afterVal = `${nv}%`;
      next = { ...curr, vfdPercent: nv };
      ruleCode = 'SLV-C01';
      stage = 'analysis';
      key = 'vfdPercent';
      reasonId = `Tip speed ${res.tipSpeedMs.toFixed(1)} m/s > ${options.maxTipSpeedMs} m/s; menurunkan VFD agar aman.`;
      reasonEn = `Tip speed ${res.tipSpeedMs.toFixed(1)} m/s exceeds ${options.maxTipSpeedMs} m/s; trimming VFD speed.`;
    }
    // Priority 3: Structural FEA FoS
    else if (fosViol && curr.casingThicknessMm < 16) {
      const nt = Math.min(16, curr.casingThicknessMm + 2);
      beforeVal = `${curr.casingThicknessMm} mm`;
      afterVal = `${nt} mm`;
      next = { ...curr, casingThicknessMm: nt };
      ruleCode = 'SLV-F01';
      stage = 'analysis';
      key = 'casingThicknessMm';
      reasonId = `FoS minimum ${res.minFos.toFixed(2)}× < ${options.minFos.toFixed(2)}×; menebalkan panel FRP casing.`;
      reasonEn = `Min FoS ${res.minFos.toFixed(2)}× below ${options.minFos.toFixed(2)}×; increasing FRP casing thickness.`;
    }
    // Priority 4: Water silica & scaling
    else if (silicaViol && curr.cyclesOfConc > 2.5) {
      const nc = Math.max(2.5, +(curr.cyclesOfConc - 0.5).toFixed(1));
      beforeVal = `${curr.cyclesOfConc.toFixed(1)}×`;
      afterVal = `${nc.toFixed(1)}×`;
      next = { ...curr, cyclesOfConc: nc };
      ruleCode = 'SLV-W02';
      stage = 'water';
      key = 'cyclesOfConc';
      reasonId = `Silika sirkulasi ${Math.round(res.waterQuality.silicaPpm)} ppm > 150 ppm; menurunkan CoC.`;
      reasonEn = `Circulating silica ${Math.round(res.waterQuality.silicaPpm)} ppm > 150 ppm; reducing CoC.`;
    } else if (lsiHighViol) {
      if (options.allowAcidControl && !curr.useAcidControl) {
        beforeVal = 'OFF';
        afterVal = 'ON (pH 7.4)';
        next = { ...curr, useAcidControl: true, targetPhAcid: 7.4 };
        ruleCode = 'SLV-W03';
        stage = 'water';
        key = 'useAcidControl';
        reasonId = `LSI ${res.waterQuality.lsi.toFixed(2)} > 1.20 (potensi kerak); mengaktifkan kontrol pH asam.`;
        reasonEn = `LSI ${res.waterQuality.lsi.toFixed(2)} > 1.20 (scaling risk); enabling acid pH control.`;
      } else if (curr.useAcidControl && curr.targetPhAcid > 6.8) {
        const np = Math.max(6.8, +(curr.targetPhAcid - 0.2).toFixed(1));
        beforeVal = `pH ${curr.targetPhAcid.toFixed(1)}`;
        afterVal = `pH ${np.toFixed(1)}`;
        next = { ...curr, targetPhAcid: np };
        ruleCode = 'SLV-W04';
        stage = 'water';
        key = 'targetPhAcid';
        reasonId = `Menurunkan target pH terkontrol agar LSI turun ke zona seimbang.`;
        reasonEn = `Lowering controlled target pH to bring LSI into balanced range.`;
      } else if (curr.cyclesOfConc > 2.5) {
        const nc = Math.max(2.5, +(curr.cyclesOfConc - 0.5).toFixed(1));
        beforeVal = `${curr.cyclesOfConc.toFixed(1)}×`;
        afterVal = `${nc.toFixed(1)}×`;
        next = { ...curr, cyclesOfConc: nc };
        ruleCode = 'SLV-W05';
        stage = 'water';
        key = 'cyclesOfConc';
        reasonId = `Menurunkan CoC untuk mengendalikan potensi kerak CaCO₃.`;
        reasonEn = `Lowering CoC to reduce CaCO₃ scaling potential.`;
      }
    } else if (lsiLowViol && curr.useAcidControl && curr.targetPhAcid < 8.0) {
      const np = Math.min(8.0, +(curr.targetPhAcid + 0.2).toFixed(1));
      beforeVal = `pH ${curr.targetPhAcid.toFixed(1)}`;
      afterVal = `pH ${np.toFixed(1)}`;
      next = { ...curr, targetPhAcid: np };
      ruleCode = 'SLV-W06';
      stage = 'water';
      key = 'targetPhAcid';
      reasonId = `LSI ${res.waterQuality.lsi.toFixed(2)} < −0.50 (korosif); menaikkan pH target.`;
      reasonEn = `LSI ${res.waterQuality.lsi.toFixed(2)} < −0.50 (corrosive); raising controlled target pH.`;
    }
    // Priority 5: Thermal capability deficit
    else if (capViol) {
      const fillIdx = FILL_ORDER.indexOf(curr.fillType);
      if (options.allowHighEffFill && fillIdx >= 0 && fillIdx < FILL_ORDER.length - 1) {
        const nf = FILL_ORDER[fillIdx + 1];
        beforeVal = curr.fillType;
        afterVal = nf;
        next = { ...curr, fillType: nf };
        ruleCode = 'SLV-T01';
        stage = 'analysis';
        key = 'fillType';
        reasonId = `Capability ${res.capabilityPct.toFixed(1)}% < ${options.targetCapabilityPct}%; meningkatkan efisiensi media fill.`;
        reasonEn = `Capability ${res.capabilityPct.toFixed(1)}% < ${options.targetCapabilityPct}%; upgrading fill media.`;
      } else if (curr.fillHeight < 2.8) {
        const nh = Math.min(2.8, +(curr.fillHeight + 0.3).toFixed(2));
        beforeVal = `${curr.fillHeight.toFixed(2)} m`;
        afterVal = `${nh.toFixed(2)} m`;
        next = { ...curr, fillHeight: nh };
        ruleCode = 'SLV-T02';
        stage = 'design';
        key = 'fillHeight';
        reasonId = `Menambah tinggi media fill untuk menaikkan nilai KaV/L tersedia.`;
        reasonEn = `Increasing fill height to raise available KaV/L.`;
      } else if (curr.bladePitchDeg < 20) {
        const np = Math.min(20, +(curr.bladePitchDeg + 1.5).toFixed(1));
        beforeVal = `${curr.bladePitchDeg.toFixed(1)}°`;
        afterVal = `${np.toFixed(1)}°`;
        next = { ...curr, bladePitchDeg: np };
        ruleCode = 'SLV-T03';
        stage = 'analysis';
        key = 'bladePitchDeg';
        reasonId = `Menambah sudut pitch bilah fan guna menaikkan airflow tanpa menaikkan RPM.`;
        reasonEn = `Increasing blade pitch angle to raise airflow at constant RPM.`;
      } else if (curr.vfdPercent < 105 && res.tipSpeedMs < options.maxTipSpeedMs - 2) {
        const nv = Math.min(105, +(curr.vfdPercent + 5).toFixed(1));
        beforeVal = `${curr.vfdPercent}%`;
        afterVal = `${nv}%`;
        next = { ...curr, vfdPercent: nv };
        ruleCode = 'SLV-T04';
        stage = 'analysis';
        key = 'vfdPercent';
        reasonId = `Menaikkan kecepatan VFD fan untuk menutup defisit kapasitas termal.`;
        reasonEn = `Boosting VFD fan speed to close thermal capability shortfall.`;
      } else if (curr.louverAngleDeg > 30) {
        const nl = Math.max(30, curr.louverAngleDeg - 5);
        beforeVal = `${curr.louverAngleDeg}°`;
        afterVal = `${nl}°`;
        next = { ...curr, louverAngleDeg: nl };
        ruleCode = 'SLV-T05';
        stage = 'analysis';
        key = 'louverAngleDeg';
        reasonId = `Membuka sudut louver intake guna menekan rugi tekanan statis.`;
        reasonEn = `Opening louver angle to lower static inlet pressure loss.`;
      }
    }
    // Priority 6: Acoustic SPL exceedance
    else if (splViol) {
      if (options.allowBarrierAtten && curr.barrierAttenDb < 14) {
        const nb = Math.min(14, curr.barrierAttenDb + 3);
        beforeVal = `${curr.barrierAttenDb} dB`;
        afterVal = `${nb} dB`;
        next = { ...curr, barrierAttenDb: nb };
        ruleCode = 'SLV-N01';
        stage = 'analysis';
        key = 'barrierAttenDb';
        reasonId = `SPL ${res.splAtObserverDba.toFixed(1)} dBA > ${options.maxSplDba} dBA; menambah peredam akustik/louver.`;
        reasonEn = `SPL ${res.splAtObserverDba.toFixed(1)} dBA > ${options.maxSplDba} dBA; adding acoustic louver attenuation.`;
      } else if (curr.vfdPercent > 65 && res.capabilityPct > options.targetCapabilityPct + 4) {
        const nv = Math.max(65, +(curr.vfdPercent - 5).toFixed(1));
        beforeVal = `${curr.vfdPercent}%`;
        afterVal = `${nv}%`;
        next = { ...curr, vfdPercent: nv };
        ruleCode = 'SLV-N02';
        stage = 'analysis';
        key = 'vfdPercent';
        reasonId = `Menurunkan VFD fan karena margin termal masih longgar untuk menekan bising.`;
        reasonEn = `Trimming VFD speed within thermal margin to cut fan noise.`;
      }
    }
    // Priority 7: Energy optimization via VFD trim when surplus capability exists
    else if (excessVfd) {
      const nv = Math.max(60, +(curr.vfdPercent - 5).toFixed(1));
      const candidate = { ...curr, vfdPercent: nv };
      const candRes = runSimulation(candidate);
      if (candRes.capabilityPct >= options.targetCapabilityPct) {
        beforeVal = `${curr.vfdPercent}%`;
        afterVal = `${nv}%`;
        next = candidate;
        ruleCode = 'SLV-E01';
        stage = 'analysis';
        key = 'vfdPercent';
        reasonId = `Surplus kapasitas termal (+${(res.capabilityPct - options.targetCapabilityPct).toFixed(1)}%); memangkas VFD untuk hemat daya fan.`;
        reasonEn = `Thermal margin available (+${(res.capabilityPct - options.targetCapabilityPct).toFixed(1)}%); trimming VFD to cut fan kW.`;
      }
    }

    if (!next) {
      return { params: curr, stopReason: 'local_optimum' };
    }

    const nextRes = runSimulation(next);
    const nextAud = runRecursiveAudit(next, nextRes);
    pushTrace(
      depth + 1,
      depth + 1,
      ruleCode,
      stage,
      key,
      beforeVal,
      afterVal,
      reasonId,
      reasonEn,
      nextRes,
      nextAud,
    );

    return solveRecursive(next, depth + 1);
  };

  const outcome = solveRecursive(initialParams, 0);
  const finalParams = outcome.params;
  const finalResults = runSimulation(finalParams);
  const finalAudit = runRecursiveAudit(finalParams, finalResults);

  // Compute exact patch & human-readable diffs
  const patch: Partial<SimParams> = {};
  const diffs: SolverDiffItem[] = [];
  const checkKeys: (keyof SimParams)[] = [
    'useMolybdate',
    'casingThicknessMm',
    'fillType',
    'fillHeight',
    'fanDiameter',
    'bladePitchDeg',
    'vfdPercent',
    'louverAngleDeg',
    'barrierAttenDb',
    'cyclesOfConc',
    'useAcidControl',
    'targetPhAcid',
  ];

  for (const k of checkKeys) {
    if (initialParams[k] !== finalParams[k]) {
      (patch as Record<string, unknown>)[k] = finalParams[k];
      const lbl = PARAM_LABELS[k] ?? { id: String(k), en: String(k) };
      const b = initialParams[k];
      const a = finalParams[k];
      let deltaText = '→';
      if (typeof b === 'number' && typeof a === 'number') {
        const d = a - b;
        deltaText = `${d > 0 ? '+' : ''}${Number.isInteger(d) ? d : d.toFixed(2)}`;
      }
      diffs.push({
        key: k,
        labelId: lbl.id,
        labelEn: lbl.en,
        before: typeof b === 'boolean' ? (b ? 'ON' : 'OFF') : String(b),
        after: typeof a === 'boolean' ? (a ? 'ON' : 'OFF') : String(a),
        deltaText,
      });
    }
  }

  // Non-numeric field / documentation items still pending in BPMN checklists
  const manualActions: SolverResult['manualActions'] = [];
  for (const st of finalAudit.stages) {
    const collect = (node: AuditNode) => {
      if (!node.children || node.children.length === 0) {
        if (
          node.status !== 'pass' &&
          (node.stage === 'assembly' ||
            node.stage === 'commissioning' ||
            node.stage === 'documentation' ||
            node.id === 'aud-d4')
        ) {
          manualActions.push({
            code: node.code,
            stage: node.stage,
            titleId: node.titleId,
            titleEn: node.titleEn,
            detailId: node.noteId ?? 'Selesaikan checklist lapangan pada tab Workflow BPMN.',
            detailEn: node.noteEn ?? 'Complete field checklist items inside Workflow BPMN tab.',
            targetTab: node.targetTab ?? 'workflow',
          });
        }
      } else {
        node.children.forEach(collect);
      }
    };
    collect(st);
  }

  let status: SolverResult['status'] = 'converged';
  if (diffs.length === 0 && outcome.stopReason === 'converged') {
    status = 'already_optimal';
  } else if (outcome.stopReason === 'converged') {
    status = 'converged';
  } else if (outcome.stopReason === 'max_depth') {
    status = 'max_depth';
  } else {
    status = 'improved';
  }

  return {
    status,
    iterations: trace.length - 1,
    initialParams,
    finalParams,
    patch,
    diffs,
    initialResults,
    finalResults,
    initialAudit,
    finalAudit,
    trace,
    manualActions,
  };
}
