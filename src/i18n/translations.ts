import type { Lang, TabId, ScenarioId, ContourMode, DisplayMode, CutawayMode, CameraPreset, InspectorTab } from '../types/engineering';

export interface Dict {
  appName: string;
  tabs: Record<TabId, string>;
  runSolve: string;
  solving: string;
  solvedToast: string;
  scenarioLabel: string;
  scenarios: Record<ScenarioId, string>;
  displayMode: Record<DisplayMode, string>;
  cutawayLabel: string;
  cutaways: Record<CutawayMode, string>;
  sectionView: string;
  explode: string;
  contours: Record<ContourMode, string>;
  streamlines: string;
  mesh: string;
  vectors: string;
  pauseFan: string;
  resumeFan: string;
  snapshot: string;
  pdfReport: string;
  exportHtml: string;
  cameras: Record<CameraPreset, string>;
  inspectorTabs: Record<InspectorTab, string>;
  searchPlaceholder: string;
  componentsBtn: string;
  parametersBtn: string;
  assemblyTitle: string;
  subAssemblies: string;
  liveMetricsTitle: string;
  legendTitles: Record<ContourMode, string>;
  resetView: string;
  showAll: string;
  isolateTip: string;
}

export const I18N: Record<Lang, Dict> = {
  id: {
    appName: 'CoolWorks Series XF',
    tabs: {
      cad: 'Perakitan CAD',
      catalog: 'Katalog Seri XF',
      drawing: 'Gambar 2D (Sheet)',
      thermo: 'Termodinamika',
      fea: 'Analisis FEA',
      cfd: 'Analisis CFD',
      noise: 'Kebisingan',
      curves: 'Kurva Performa',
      formulas: 'Rumus & Kalkulator',
      water: 'Kualitas Air & BMP',
      fundamentals: 'Fundamental',
      manual: 'Manual',
      glossary: 'Glosarium',
      workflow: 'Workflow BPMN',
      auditor: 'Recursive Auditor',
      problem: 'Recursive Problem',
      solver: 'Recursive Solver',
      rps: 'Recursive Problem Solver',
    },
    runSolve: 'Jalankan Simulasi',
    solving: 'Menghitung...',
    solvedToast: 'Simulasi termodinamika, FEA, CFD & akustik diperbarui',
    scenarioLabel: 'Skenario',
    scenarios: {
      standard: 'Standar',
      peak: 'Beban Puncak',
      summer: 'Musim Panas',
      eco: 'Eco / VFD',
      fanTrip: 'Trip Fan',
    },
    displayMode: {
      shadedEdges: 'Shaded With Edges',
      shaded: 'Shaded',
      wireframe: 'Wireframe',
      translucent: 'Translucent',
    },
    cutawayLabel: 'Potongan',
    cutaways: {
      closed: 'Closed',
      half: 'Half 180°',
      quarter: 'Quarter 90°',
    },
    sectionView: 'Section View',
    explode: 'Explode',
    contours: {
      cad: 'Contour: CAD Metallic',
      cfd: 'Contour: CFD Velocity',
      thermal: 'Contour: Thermal (°C)',
      fea: 'Contour: FEA Stress (MPa)',
      acoustic: 'Contour: Acoustic (dBA)',
    },
    streamlines: 'Streamlines',
    mesh: 'Mesh',
    vectors: 'Vektor Aliran',
    pauseFan: 'Jeda Fan',
    resumeFan: 'Putar Fan',
    snapshot: 'Snapshot',
    pdfReport: 'Laporan PDF',
    exportHtml: 'Export HTML',
    cameras: {
      iso: 'Isometrik',
      front: 'Depan',
      rear: 'Belakang',
      side: 'Samping',
      top: 'Atas',
      bottom: 'Bawah',
      fan: 'Fokus Fan & Fill',
    },
    inspectorTabs: {
      geom: 'Geometri',
      thermo: 'Termo',
      fea: 'FEA',
      cfd: 'CFD',
      noise: 'Bising',
    },
    searchPlaceholder: 'Cari komponen atau material...',
    componentsBtn: 'Komponen',
    parametersBtn: 'Parameter',
    assemblyTitle: 'XF_Crossflow Assembly',
    subAssemblies: 'komponen',
    liveMetricsTitle: 'Vektor & Metrik Utama',
    legendTitles: {
      cad: 'Tinggi Elevasi [m]',
      cfd: 'Kecepatan Aliran [m/s]',
      thermal: 'Suhu Air & Udara [°C]',
      fea: 'Tegangan Von Mises [MPa]',
      acoustic: 'Tingkat Bising SPL [dBA]',
    },
    resetView: 'Reset',
    showAll: 'Tampilkan Semua',
    isolateTip: 'Klik komponen di model 3D atau pohon desain untuk inspeksi',
  },
  en: {
    appName: 'CoolWorks Series XF',
    tabs: {
      cad: 'CAD Assembly',
      catalog: 'Series XF Catalog',
      drawing: '2D Drawing (Sheet)',
      thermo: 'Thermodynamics',
      fea: 'FEA Analysis',
      cfd: 'CFD Analysis',
      noise: 'Noise Analysis',
      curves: 'Performance Curves',
      formulas: 'Formulas & Calc',
      water: 'Water & BMP',
      fundamentals: 'Fundamentals',
      manual: 'Manual',
      glossary: 'Glossary',
      workflow: 'BPMN Workflow',
      auditor: 'Recursive Auditor',
      problem: 'Recursive Problem',
      solver: 'Recursive Solver',
      rps: 'Recursive Problem Solver',
    },
    runSolve: 'Run Simulation',
    solving: 'Solving...',
    solvedToast: 'Thermo, FEA, CFD & acoustic solver converged',
    scenarioLabel: 'Scenario',
    scenarios: {
      standard: 'Standard',
      peak: 'Peak Load',
      summer: 'Hot Summer',
      eco: 'Eco / VFD',
      fanTrip: 'Fan Trip',
    },
    displayMode: {
      shadedEdges: 'Shaded With Edges',
      shaded: 'Shaded',
      wireframe: 'Wireframe',
      translucent: 'Translucent',
    },
    cutawayLabel: 'Cutaway',
    cutaways: {
      closed: 'Closed',
      half: 'Half 180°',
      quarter: 'Quarter 90°',
    },
    sectionView: 'Section View',
    explode: 'Explode',
    contours: {
      cad: 'Contour: CAD Metallic',
      cfd: 'Contour: CFD Velocity',
      thermal: 'Contour: Thermal (°C)',
      fea: 'Contour: FEA Stress (MPa)',
      acoustic: 'Contour: Acoustic (dBA)',
    },
    streamlines: 'Streamlines',
    mesh: 'Mesh',
    vectors: 'Flow Vectors',
    pauseFan: 'Pause Fan',
    resumeFan: 'Spin Fan',
    snapshot: 'Snapshot',
    pdfReport: 'PDF Report',
    exportHtml: 'Export HTML',
    cameras: {
      iso: 'Isometric',
      front: 'Front',
      rear: 'Rear',
      side: 'Side',
      top: 'Top',
      bottom: 'Bottom',
      fan: 'Fan & Fill Focus',
    },
    inspectorTabs: {
      geom: 'Geometry',
      thermo: 'Thermo',
      fea: 'FEA',
      cfd: 'CFD',
      noise: 'Noise',
    },
    searchPlaceholder: 'Search part or material...',
    componentsBtn: 'Parts',
    parametersBtn: 'Parameters',
    assemblyTitle: 'XF_Crossflow Assembly',
    subAssemblies: 'parts',
    liveMetricsTitle: 'Live Vectors & KPIs',
    legendTitles: {
      cad: 'Elevation Height [m]',
      cfd: 'Air Velocity [m/s]',
      thermal: 'Water / Air Temp [°C]',
      fea: 'Von Mises Stress [MPa]',
      acoustic: 'Sound Level SPL [dBA]',
    },
    resetView: 'Reset',
    showAll: 'Show All',
    isolateTip: 'Click any 3D part or tree item to inspect specification',
  },
};
