import type { SimParams, SimResults } from '../types/engineering';

export type BpmnDiagramId = 'install' | 'om';

export type BpmnNodeType =
  | 'start'
  | 'end'
  | 'intermediate'
  | 'task'
  | 'userTask'
  | 'manualTask'
  | 'serviceTask'
  | 'subProcess'
  | 'xor'
  | 'and'
  | 'dataObject';

export type BpmnPort = 'left' | 'right' | 'top' | 'bottom';

export interface BpmnLane {
  id: string;
  labelId: string;
  labelEn: string;
  roleId: string;
  roleEn: string;
  accent: string;      // crisp stroke / header stripe accent
  bgTint: string;      // very subtle lane background tint
  height: number;
}

export interface BpmnNode {
  id: string;
  code: string;
  laneId: string;
  type: BpmnNodeType;
  col: number;         // horizontal grid column index (0-based)
  yOffset?: number;    // optional vertical offset inside lane (px)
  labelId: string;
  labelEn: string;
  subLabelId?: string;
  subLabelEn?: string;
  labelPos?: 'above' | 'below'; // for events & gateways
  durationId: string;
  durationEn: string;
  descId: string;
  descEn: string;
  checklistId: string[];
  checklistEn: string[];
  standard: string;
  deliverableId: string;
  deliverableEn: string;
  safetyId?: string;
  safetyEn?: string;
  liveSpecFn?: (r: SimResults, p: SimParams) => string;
}

export interface BpmnEdge {
  id: string;
  from: string;
  to: string;
  fromPort: BpmnPort;
  toPort: BpmnPort;
  kind?: 'sequence' | 'association' | 'rework';
  labelId?: string;
  labelEn?: string;
  /** Optional intermediate waypoints (computed relative to absolute diagram coords or via col/lane hints) */
  route?: 'straight' | 'ortho-hv' | 'ortho-vh' | 'loop-top' | 'loop-bottom' | 'drop-bus' | 'step-x';
  labelAt?: 'start' | 'mid' | 'end';
  midXOffset?: number;
  midYOffset?: number;
}

export interface BpmnDiagramDef {
  id: BpmnDiagramId;
  poolTitleId: string;
  poolTitleEn: string;
  titleId: string;
  titleEn: string;
  subtitleId: string;
  subtitleEn: string;
  standardRef: string;
  numCols: number;
  colPitch: number;
  lanes: BpmnLane[];
  nodes: BpmnNode[];
  edges: BpmnEdge[];
  happyPathOrder: string[];
}

/* -------------------------------------------------------------------------- */
/* 1. INSTALLATION & COMMISSIONING — 6-LANE BPMN 2.0 DIAGRAM                  */
/* -------------------------------------------------------------------------- */

const INSTALL_LANES: BpmnLane[] = [
  {
    id: 'owner',
    labelId: 'Owner & PM',
    labelEn: 'Owner & PM',
    roleId: 'Pemilik / Manajer Proyek',
    roleEn: 'Project Owner / Manager',
    accent: '#0f172a',
    bgTint: '#f8fafc',
    height: 184,
  },
  {
    id: 'civil',
    labelId: 'Sipil & Pondasi',
    labelEn: 'Civil & Foundation',
    roleId: 'Tim Konstruksi Sipil',
    roleEn: 'Civil Works Team',
    accent: '#b45309',
    bgTint: '#fffbeb',
    height: 138,
  },
  {
    id: 'mech',
    labelId: 'Mekanikal & Rigging',
    labelEn: 'Mechanical & Rigging',
    roleId: 'Erection, Fill & Fan Drive',
    roleEn: 'Erection, Fill & Fan Drive',
    accent: '#0369a1',
    bgTint: '#f0f9ff',
    height: 148,
  },
  {
    id: 'pipe_elec',
    labelId: 'Piping & Elektrikal',
    labelEn: 'Piping & Electrical',
    roleId: 'Pipa, Pompa, VFD & Sensor',
    roleEn: 'Piping, Pump, VFD & Sensors',
    accent: '#4338ca',
    bgTint: '#eef2ff',
    height: 142,
  },
  {
    id: 'chem',
    labelId: 'Water Treatment',
    labelEn: 'Water Treatment',
    roleId: 'Flushing, Kimia & LSI',
    roleEn: 'Flushing, Chemicals & LSI',
    accent: '#0f766e',
    bgTint: '#f0fdfa',
    height: 138,
  },
  {
    id: 'qa',
    labelId: 'QA/QC & CTI Test',
    labelEn: 'QA/QC & CTI Test',
    roleId: 'Inspeksi, Uji Performa & BAST',
    roleEn: 'Inspection, CTI Test & Handover',
    accent: '#be123c',
    bgTint: '#fff1f2',
    height: 152,
  },
];

const INSTALL_NODES: BpmnNode[] = [
  // Row 0: Owner & PM
  {
    id: 'i-start',
    code: 'EV-01',
    laneId: 'owner',
    type: 'start',
    col: 0,
    labelId: 'Mulai Proyek',
    labelEn: 'Project Start',
    labelPos: 'below',
    durationId: 'Hari 0',
    durationEn: 'Day 0',
    descId: 'PO/kontrak instalasi cooling tower diterima dan tim proyek resmi dibentuk.',
    descEn: 'Purchase order / installation contract executed and project team mobilized.',
    checklistId: ['PO / SPK ditandatangani', 'Daftar kontak PIC site lengkap'],
    checklistEn: ['Signed PO / Work Order', 'Site PIC contact matrix ready'],
    standard: 'ISO 9001 · PMBOK',
    deliverableId: 'Kickoff Charter',
    deliverableEn: 'Kickoff Charter',
  },
  {
    id: 'i-design',
    code: 'OP-01',
    laneId: 'owner',
    type: 'userTask',
    col: 1,
    labelId: 'Kickoff & Review',
    labelEn: 'Kickoff & Review',
    subLabelId: 'Sheet 00–26 / GA',
    subLabelEn: 'Sheets 00–26 / GA',
    durationId: '1–2 hari',
    durationEn: '1–2 days',
    descId: 'Penyelarasan gambar General Arrangement (Sheet 00), detail komponen (Sheet 01–26), berat operasi, dan ruang bebas aliran udara.',
    descEn: 'Align General Arrangement (Sheet 00), part sheets (01–26), operating weights, and airflow clearance requirements.',
    checklistId: [
      'Verifikasi ukuran sel & jarak clearance louvers',
      'Konfirmasi orientasi nozzle hot/cold water & drain',
      'Validasi beban pondasi kering vs operasi',
    ],
    checklistEn: [
      'Verify cell footprint & louver air clearances',
      'Confirm hot/cold water & drain nozzle orientation',
      'Validate dry vs operating foundation loads',
    ],
    standard: 'CTI STD-201 · ASHRAE HVAC',
    deliverableId: 'Approved GA Drawing (Sheet 00)',
    deliverableEn: 'Approved GA Drawing (Sheet 00)',
    liveSpecFn: (r, p) =>
      `${p.seriesModelId ?? 'XF-250'} (${p.seriesCells ?? 1} sel) · ${p.towerWidth.toFixed(1)}×${p.towerHeight.toFixed(1)} m · ${r.totalOperatingMassTon.toFixed(1)} t op`,
  },
  {
    id: 'i-gw-design',
    code: 'GW-01',
    laneId: 'owner',
    type: 'xor',
    col: 2,
    labelId: 'Desain OK?',
    labelEn: 'Approved?',
    labelPos: 'above',
    durationId: 'Gate',
    durationEn: 'Gate',
    descId: 'Persetujuan akhir gambar kerja (IFC), perhitungan pondasi, dan izin kerja K3 (PTW) sebelum mobilisasi.',
    descEn: 'Final approval for Issued-For-Construction (IFC) drawings, foundation calcs, and HSE Permits To Work (PTW).',
    checklistId: ['Stempel IFC ditandatangani Owner', 'PTW & JSA/HIRADC aktif'],
    checklistEn: ['IFC stamp signed by Owner', 'Active PTW & JSA/HIRADC'],
    standard: 'ISO 45001 · OHSAS',
    deliverableId: 'IFC Package & PTW',
    deliverableEn: 'IFC Package & PTW',
  },
  {
    id: 'i-split',
    code: 'GW-02',
    laneId: 'owner',
    type: 'and',
    col: 3,
    labelId: 'Paralel',
    labelEn: 'Split',
    labelPos: 'above',
    durationId: 'Sync',
    durationEn: 'Sync',
    descId: 'Parallel Gateway (AND): pekerjaan sipil pondasi dan persiapan pengiriman/inspeksi material mekanikal dapat dijalankan secara paralel.',
    descEn: 'Parallel Gateway (AND): civil foundation works and mechanical material staging/inspection execute concurrently.',
    checklistId: ['Koordinasi jadwal crane & cor beton', 'Area laydown material siap'],
    checklistEn: ['Coordinate crane & concrete pour schedule', 'Material laydown area ready'],
    standard: 'BPMN 2.0 · AND Split',
    deliverableId: 'Integrated Work Schedule',
    deliverableEn: 'Integrated Work Schedule',
  },
  {
    id: 'i-doc-ga',
    code: 'DO-01',
    laneId: 'owner',
    type: 'dataObject',
    col: 1,
    yOffset: 62,
    labelId: 'Sheet 00–26',
    labelEn: 'Sheets 00–26',
    durationId: 'Dokumen',
    durationEn: 'Document',
    descId: 'Paket gambar teknik lengkap (GA Sheet 00 + detail Sheet 01–26) & laporan kalkulasi 9 tab CoolWorks Series XF.',
    descEn: 'Complete engineering drawing package (GA Sheet 00 + part sheets 01–26) & 9-tab CoolWorks Series XF report.',
    checklistId: ['File PDF 27 lembar tersimpan', 'Revisi terbaru IFC'],
    checklistEn: ['27-sheet PDF book archived', 'Latest IFC revision'],
    standard: 'ISO 128 · ASME Y14.5',
    deliverableId: 'PDF 27-Sheet Book',
    deliverableEn: 'PDF 27-Sheet Book',
  },
  {
    id: 'i-bast',
    code: 'OP-02',
    laneId: 'owner',
    type: 'userTask',
    col: 9,
    labelId: 'Serah Terima',
    labelEn: 'Handover',
    subLabelId: 'BAST & Pelatihan',
    subLabelEn: 'FAC & Training',
    durationId: '1 hari',
    durationEn: '1 day',
    descId: 'Pelatihan operator lapangan (SOP start/stop, VFD, dosing kimia, lockout blowdown), penyerahan manual O&M, dan penandatanganan BAST.',
    descEn: 'Operator training (start/stop SOP, VFD, chemical dosing, blowdown lockout), O&M manual transfer, and Final Acceptance Certificate.',
    checklistId: [
      'Manual O&M & As-Built Drawing diserahkan',
      'Operator lulus briefing K3 & pengoperasian',
      'BAST & kartu garansi ditandatangani',
    ],
    checklistEn: [
      'O&M manual & As-Built drawings handed over',
      'Operators completed HSE & operations briefing',
      'Final Acceptance Certificate & warranty signed',
    ],
    standard: 'ISO 9001 · Contract Spec',
    deliverableId: 'Signed BAST & As-Built Pack',
    deliverableEn: 'Signed BAST & As-Built Pack',
  },
  {
    id: 'i-end',
    code: 'EV-02',
    laneId: 'owner',
    type: 'end',
    col: 10,
    labelId: 'Selesai',
    labelEn: 'Complete',
    labelPos: 'below',
    durationId: 'Go-Live',
    durationEn: 'Go-Live',
    descId: 'Sistem Cooling Tower resmi beroperasi penuh (commercial operation) dan masuk ke siklus Operasi & Pemeliharaan (O&M).',
    descEn: 'Cooling Tower system enters commercial operation and transitions to routine O&M lifecycle.',
    checklistId: ['Logsheet harian aktif', 'Jadwal PM bulan 1 ditetapkan'],
    checklistEn: ['Daily logsheet active', 'Month-1 PM schedule set'],
    standard: 'ASHRAE Guideline 1.1',
    deliverableId: 'Operational Tower',
    deliverableEn: 'Operational Tower',
  },

  // Row 1: Civil & Foundation
  {
    id: 'i-survey',
    code: 'CV-01',
    laneId: 'civil',
    type: 'manualTask',
    col: 3,
    labelId: 'Survey & Marking',
    labelEn: 'Survey & Layout',
    subLabelId: 'Clearance & Elevasi',
    subLabelEn: 'Clearance & Grade',
    durationId: '1–2 hari',
    durationEn: '1–2 days',
    descId: 'Pengukuran elevasi lahan, grid garis as pondasi, jalur drainase blowdown, dan pencegahan resirkulasi udara buang.',
    descEn: 'Survey site elevation, foundation gridlines, blowdown drain routing, and exhaust recirculation clearance.',
    checklistId: [
      'Toleransi garis as ±3 mm & elevasi ±2 mm',
      'Jarak bebas intake louver ≥ 1× tinggi louver',
      'Uji daya dukung tanah (CBR / sondir)',
    ],
    checklistEn: [
      'Gridline tolerance ±3 mm & grade ±2 mm',
      'Louver intake clearance ≥ 1× louver height',
      'Soil bearing verification complete',
    ],
    standard: 'SNI 2847 · ACI 318',
    deliverableId: 'Survey Setting-Out Report',
    deliverableEn: 'Survey Setting-Out Report',
    liveSpecFn: (r) =>
      `Beban op: ${r.totalOperatingMassTon.toFixed(1)} t · Tekanan basin: ${r.basinHydrostaticKpa.toFixed(1)} kPa`,
  },
  {
    id: 'i-foundation',
    code: 'CV-02',
    laneId: 'civil',
    type: 'subProcess',
    col: 4,
    labelId: 'Pondasi Beton',
    labelEn: 'Concrete Basin',
    subLabelId: 'Anchor Bolt & Curing',
    subLabelEn: 'Anchor Bolts & Cure',
    durationId: '7–14 hari',
    durationEn: '7–14 days',
    descId: 'Pembesian, pemasangan anchor bolt stainless sesuai template GA, pengecoran beton K-300/fc\'25 MPa, curing, dan waterproofing jika basin beton.',
    descEn: 'Rebar placement, SS anchor bolt template installation, concrete pour (fc\'25 MPa), curing, and basin waterproofing.',
    checklistId: [
      'Mutu beton & uji slump sesuai desain struktural',
      'Posisi anchor bolt & proyeksi ulir terverifikasi',
      'Curing beton ≥ 7 hari & uji kuat tekan 28 hari',
      'Kemiringan lantai drainase 1–2% ke sump pit',
    ],
    checklistEn: [
      'Concrete grade & slump test verified',
      'Anchor bolt spacing & thread projection checked',
      'Curing ≥ 7 days & compressive cylinder test',
      'Basin floor slope 1–2% toward drain sump',
    ],
    standard: 'ACI 318 · IBC Seismic',
    deliverableId: 'Pour Log & Anchor Cert',
    deliverableEn: 'Pour Log & Anchor Cert',
    safetyId: 'Gunakan APD cor beton & rambu galian terbuka.',
    safetyEn: 'Use concrete PPE and barricade open excavations.',
    liveSpecFn: (r) =>
      `Base shear: ${r.seismicBaseShearKn.toFixed(1)} kN · Angin: ${r.windForceKn.toFixed(1)} kN`,
  },
  {
    id: 'i-leveling',
    code: 'CV-03',
    laneId: 'civil',
    type: 'manualTask',
    col: 5,
    labelId: 'Leveling & Grouting',
    labelEn: 'Level & Grout',
    subLabelId: 'Shim & Non-Shrink',
    subLabelEn: 'Shims & Non-Shrink',
    durationId: '1–2 hari',
    durationEn: '1–2 days',
    descId: 'Perataan permukaan tumpuan baja/FRP dengan waterpass laser (±2 mm/10 m) serta pengisian non-shrink grout pada baseplate kolom.',
    descEn: 'Laser-level bearing piers (±2 mm/10 m) and apply non-shrink grout beneath column baseplates.',
    checklistId: [
      'Kerataan seluruh pier ±2 mm',
      'Non-shrink grout bebas rongga udara',
      'Seluruh saluran drainase & pit bersih',
    ],
    checklistEn: [
      'All piers flat within ±2 mm',
      'Void-free non-shrink grout pour',
      'Drainage pits cleared of debris',
    ],
    standard: 'ASTM C1107 · AISC',
    deliverableId: 'Levelness Inspection Sheet',
    deliverableEn: 'Levelness Inspection Sheet',
  },

  // Row 2: Mechanical & Rigging
  {
    id: 'i-receiving',
    code: 'ME-01',
    laneId: 'mech',
    type: 'manualTask',
    col: 3,
    labelId: 'Unloading & Cek',
    labelEn: 'Unloading & Check',
    subLabelId: 'Packing List & Visual',
    subLabelEn: 'Packing List & Visual',
    durationId: '1 hari',
    durationEn: '1 day',
    descId: 'Penerimaan pengiriman unit/CKD, pencocokan packing list terhadap BOM, dan inspeksi visual bebas retak FRP atau penyok casing.',
    descEn: 'Receive unit/CKD crates, reconcile packing list vs BOM, and inspect FRP casing, fan blades, and fill packs for transit damage.',
    checklistId: [
      'Qty komponen cocok dengan BOM Sheet 00',
      'Tidak ada retak/delaminasi panel FRP',
      'Bilah kipas disimpan rata & terlindung UV',
    ],
    checklistEn: [
      'Part counts match Sheet 00 BOM',
      'No cracks or delamination on FRP panels',
      'Fan blades stored flat & UV-protected',
    ],
    standard: 'CTI STD-201 · Packing Spec',
    deliverableId: 'MRR (Material Receiving Report)',
    deliverableEn: 'MRR (Material Receiving Report)',
    liveSpecFn: (r) => `Massa kering total: ${r.dryMassTon.toFixed(1)} ton`,
  },
  {
    id: 'i-erect',
    code: 'ME-02',
    laneId: 'mech',
    type: 'subProcess',
    col: 4,
    labelId: 'Erection Struktur',
    labelEn: 'Frame & Basin',
    subLabelId: 'Kolom, Basin & Casing',
    subLabelEn: 'Columns, Basin, Casing',
    durationId: '3–5 hari',
    durationEn: '3–5 days',
    descId: 'Pemasangan cold water basin, rangka kolom & bracing galvanis/FRP/SS, penyegelan sambungan (butyl/sealant), serta dinding casing.',
    descEn: 'Assemble cold water basin, galvanized/FRP/SS structural frame & bracing, butyl/silicone seam sealing, and casing panels.',
    checklistId: [
      'Torsi baut rangka sesuai tabel spesifikasi',
      'Sealant basin & sambungan panel rapat 100%',
      'Uji tegak lurus kolom (plumbness ≤ H/1000)',
    ],
    checklistEn: [
      'Frame bolt torque per specification table',
      'Basin & panel seam sealant continuous 100%',
      'Column plumbness ≤ H/1000 verified',
    ],
    standard: 'ASTM A123 · AISC · CTI',
    deliverableId: 'Mechanical Erection Log',
    deliverableEn: 'Mechanical Erection Log',
    safetyId: 'Wajib sertifikasi rigger/crane, tali pengaman & body harness di atas 1,8 m.',
    safetyEn: 'Certified rigger/crane, taglines & full body harness above 1.8 m.',
  },
  {
    id: 'i-fill',
    code: 'ME-03',
    laneId: 'mech',
    type: 'manualTask',
    col: 5,
    labelId: 'Fill, Drift & Nozzle',
    labelEn: 'Fill, Drift & Dist.',
    subLabelId: 'Louver & Hot Basin',
    subLabelEn: 'Louvers & Hot Basin',
    durationId: '2–4 hari',
    durationEn: '2–4 days',
    descId: 'Pemasangan media fill PVC/PP (crossflow pack), drift eliminator, louver intake, hot water distribution basin, dan nozzle/orifice.',
    descEn: 'Install PVC/PP crossflow fill packs, drift eliminators, air inlet louvers, hot water distribution basin, and spray/gravity nozzles.',
    checklistId: [
      'Orientasi flute fill & eliminator sesuai gambar arah aliran',
      'Tidak ada celah bypass udara di tepi fill',
      'Seluruh nozzle/orifice distribusi terpasang rata',
    ],
    checklistEn: [
      'Fill & eliminator flute orientation matches airflow',
      'Zero air bypass gaps along fill perimeter',
      'All gravity/spray nozzles installed level',
    ],
    standard: 'CTI STD-136 · ASTM E84',
    deliverableId: 'Fill & Distribution Checksheet',
    deliverableEn: 'Fill & Distribution Checksheet',
    liveSpecFn: (r, p) =>
      `Fill ${p.fillHeight.toFixed(1)} m (${p.fillType}) · L/G ${r.lgRatio.toFixed(2)}`,
  },
  {
    id: 'i-fan',
    code: 'ME-04',
    laneId: 'mech',
    type: 'manualTask',
    col: 6,
    labelId: 'Fan & Alignment',
    labelEn: 'Fan & Alignment',
    subLabelId: 'Pitch, Tip Clearance',
    subLabelEn: 'Pitch & Tip Clearance',
    durationId: '2–3 hari',
    durationEn: '2–3 days',
    descId: 'Pemasangan fan stack, gearbox, motor, drive shaft karbon/SS, laser shaft alignment, serta penyetelan sudut pitch bilah & tip clearance.',
    descEn: 'Mount fan stack, gearbox, motor, drive shaft, perform laser alignment, and set blade pitch angles and radial tip clearance.',
    checklistId: [
      'Tip clearance seragam (±0,5% D_fan, min 6–12 mm)',
      'Sudut pitch tiap bilah identik (±0,2°)',
      'Laser alignment shaft ≤ 0,05 mm & oli gearbox terisi',
    ],
    checklistEn: [
      'Uniform tip clearance (±0.5% D_fan, min 6–12 mm)',
      'All blade pitch angles matched (±0.2°)',
      'Laser shaft alignment ≤ 0.05 mm & gearbox oil filled',
    ],
    standard: 'ISO 1940 G6.3 · AGMA 6013',
    deliverableId: 'Alignment & Pitch Record',
    deliverableEn: 'Alignment & Pitch Record',
    safetyId: 'LOTO motor fan saat penyetelan pitch & putar manual.',
    safetyEn: 'Apply motor LOTO during blade pitch checks and hand rotation.',
    liveSpecFn: (r, p) =>
      `Fan Ø${p.fanDiameter.toFixed(1)} m · ${p.fanBlades} bilah @ ${p.bladePitchDeg}° · ${r.tipSpeedMs.toFixed(1)} m/s`,
  },

  // Row 3: Piping & Electrical
  {
    id: 'i-piping',
    code: 'PE-01',
    laneId: 'pipe_elec',
    type: 'manualTask',
    col: 5,
    labelId: 'Piping & Valve',
    labelEn: 'Piping & Valves',
    subLabelId: 'Riser, Header & Bypass',
    subLabelEn: 'Riser, Header & Bypass',
    durationId: '3–5 hari',
    durationEn: '3–5 days',
    descId: 'Penyambungan pipa supply air panas, return air dingin, pompa sirkulasi, bypass valve, strainer, dan isolasi flange tanpa membebani nozzle tower.',
    descEn: 'Connect hot water supply, cold return, circulation pumps, bypass valves, strainers, and pipe supports with zero nozzle stress.',
    checklistId: [
      'Pipe support independen (nozzle bebas gaya lentur)',
      'Balancing valve & bypass line mudah diakses',
      'Check valve & strainer arah panah benar',
    ],
    checklistEn: [
      'Independent pipe supports (zero nozzle load)',
      'Balancing & bypass valves accessible',
      'Check valves & strainers oriented properly',
    ],
    standard: 'ASME B31.3 / B31.9',
    deliverableId: 'Piping Isometric & Bolt Log',
    deliverableEn: 'Piping Isometric & Bolt Log',
    liveSpecFn: (r, p) =>
      `Aliran: ${p.waterFlowM3h.toFixed(0)} m³/h · Pompa est.: ${r.fundamentals.pumpPowerKw.toFixed(1)} kW`,
  },
  {
    id: 'i-makeup',
    code: 'PE-02',
    laneId: 'pipe_elec',
    type: 'manualTask',
    col: 6,
    labelId: 'Makeup & Drain',
    labelEn: 'Makeup & Drain',
    subLabelId: 'Float Valve & Blowdown',
    subLabelEn: 'Float Valve & Blowdown',
    durationId: '1–2 hari',
    durationEn: '1–2 days',
    descId: 'Instalasi pipa air makeup, mechanical/electronic float valve, flow meter makeup/blowdown, overflow, serta jalur buang ke IPAL.',
    descEn: 'Install makeup water line, float/level control valve, makeup & blowdown flow meters, overflow, and drain to sewer/WWTP.',
    checklistId: [
      'Flow meter makeup & blowdown terpasang & terbaca',
      'Katup blowdown motorized (bisa di-lockout saat slug)',
      'Ketinggian air operasi basin sesuai desain',
    ],
    checklistEn: [
      'Makeup & blowdown meters installed & readable',
      'Motorized blowdown valve (lockout-capable for slug)',
      'Basin operating water level verified',
    ],
    standard: 'JEA BMP · EPA WaterSense',
    deliverableId: 'Water Meter & Valve Tag List',
    deliverableEn: 'Water Meter & Valve Tag List',
    liveSpecFn: (r, p) =>
      `Makeup ${r.makeupM3h.toFixed(2)} m³/h · Blowdown ${r.blowdownM3h.toFixed(2)} m³/h (CoC ${p.cyclesOfConc.toFixed(1)}×)`,
  },
  {
    id: 'i-elec',
    code: 'PE-03',
    laneId: 'pipe_elec',
    type: 'serviceTask',
    col: 7,
    labelId: 'Panel VFD & Sensor',
    labelEn: 'VFD Panel & I/O',
    subLabelId: 'Wiring, RTD & Vibrasi',
    subLabelEn: 'Wiring, RTD & Vibration',
    durationId: '2–3 hari',
    durationEn: '2–3 days',
    descId: 'Penarikan kabel daya motor fan/pompa, panel MCC/VFD, grounding, sensor RTD suhu air masuk/keluar, level switch, dan vibration cutout switch.',
    descEn: 'Route power cabling to fan/pump motors, MCC/VFD panel, earthing, inlet/outlet RTD sensors, level switch, and vibration cutout switch.',
    checklistId: [
      'Uji Megger insulasi kabel & motor lulus',
      'Vibration switch interlock trip ke panel VFD aktif',
      'Arah putaran fan terverifikasi (udara ditarik ke atas)',
      'Grounding & penangkal petir terukur < 5 Ω',
    ],
    checklistEn: [
      'Megger insulation resistance passed',
      'Vibration switch trip interlock active in VFD',
      'Fan rotation direction verified (updraft exhaust)',
      'Earthing resistance < 5 Ω measured',
    ],
    standard: 'IEC 60364 · PUIL · NEMA',
    deliverableId: 'Megger & Loop Test Sheet',
    deliverableEn: 'Megger & Loop Test Sheet',
    safetyId: 'Energi listrik wajib LOTO saat terminasi & uji fase.',
    safetyEn: 'Electrical LOTO mandatory during termination and phase checks.',
    liveSpecFn: (r, p) =>
      `Motor ${r.motorPowerKw.toFixed(1)} kW · VFD ${p.vfdPercent}% · BPF ${r.bpfHz.toFixed(1)} Hz`,
  },

  // Row 4: Water Treatment
  {
    id: 'i-flush',
    code: 'WT-01',
    laneId: 'chem',
    type: 'manualTask',
    col: 6,
    labelId: 'Flushing & Passiv.',
    labelEn: 'Flush & Passivate',
    subLabelId: 'Pembersihan Awal',
    subLabelEn: 'Pre-Commission Clean',
    durationId: '1–2 hari',
    durationEn: '1–2 days',
    descId: 'Sirkulasi pembilasan basin & pipa dari serpihan konstruksi/oli/debu FRP, pembersihan strainer, lalu passivation lapisan protektif logam.',
    descEn: 'Flush basin and piping of construction debris/oil/FRP dust, clean strainers, then run initial metal passivation.',
    checklistId: [
      'Strainer pompa bersih dari serpihan sealant/baut',
      'Air bilasan awal dibuang & diganti air bersih',
      'Dosis passivation awal tercatat',
    ],
    checklistEn: [
      'Pump strainers clear of sealant/debris',
      'Initial flush water drained & refilled',
      'Initial passivation dose logged',
    ],
    standard: 'AWT Guidelines · CTI WMS-112',
    deliverableId: 'Flushing & Passivation Log',
    deliverableEn: 'Flushing & Passivation Log',
  },
  {
    id: 'i-dosing',
    code: 'WT-02',
    laneId: 'chem',
    type: 'serviceTask',
    col: 7,
    labelId: 'Setup Dosing Kimia',
    labelEn: 'Chemical Dosing',
    subLabelId: 'Anti-Scale & Biosida',
    subLabelEn: 'Scale & Biocide Setup',
    durationId: '1 hari',
    durationEn: '1 day',
    descId: 'Kalibrasi pompa dosing anti-scale/korosi, biosida oksidasi/non-oksidasi, serta setting controller conductivity/blowdown otomatis.',
    descEn: 'Calibrate anti-scale/corrosion and oxidizing/non-oxidizing biocide dosing pumps, plus automatic conductivity blowdown controller.',
    checklistId: [
      'Tidak menggunakan Molybdate pada saluran terlarang',
      'Setpoint CoC & conductivity controller terkalibrasi',
      'Timer lockout blowdown saat injeksi slug aktif',
      'MSDS & secondary containment drum tersedia',
    ],
    checklistEn: [
      'Prohibited Molybdate excluded from sewer discharge',
      'CoC & conductivity controller calibrated',
      'Blowdown lockout timer configured for slug dosing',
      'SDS sheets & spill containment trays placed',
    ],
    standard: 'ASHRAE 188 · JEA BMP',
    deliverableId: 'Water Program & SDS Binder',
    deliverableEn: 'Water Program & SDS Binder',
    safetyId: 'Wajib kacamata kimia, sarung tangan nitril & eyewash station.',
    safetyEn: 'Chemical goggles, nitrile gloves & eyewash station required.',
    liveSpecFn: (r) =>
      `LSI ${r.waterQuality.lsi.toFixed(2)} (${r.waterQuality.lsiStatus}) · pH ${r.waterQuality.effectivePh.toFixed(2)}`,
  },

  // Row 5: QA/QC, Commissioning & CTI
  {
    id: 'i-join',
    code: 'GW-03',
    laneId: 'qa',
    type: 'and',
    col: 6,
    labelId: 'Gabung',
    labelEn: 'Join',
    labelPos: 'below',
    durationId: 'Sync',
    durationEn: 'Sync',
    descId: 'Parallel Join (AND): menunggu seluruh pekerjaan sipil, mekanikal, pipa, dan elektrikal siap sebelum uji kebocoran & dry run.',
    descEn: 'Parallel Join (AND): synchronizes civil, mechanical, piping, and electrical readiness prior to hydrotest & dry run.',
    checklistId: ['Punch list A (critical) = 0', 'Semua dokumen QA/QC lengkap'],
    checklistEn: ['Zero Category-A punch items', 'All QA/QC checksheets signed'],
    standard: 'BPMN 2.0 · AND Join',
    deliverableId: 'Mechanical Completion Cert',
    deliverableEn: 'Mechanical Completion Cert',
  },
  {
    id: 'i-hydro',
    code: 'QA-01',
    laneId: 'qa',
    type: 'task',
    col: 7,
    labelId: 'Hydrotest & Dry Run',
    labelEn: 'Hydrotest & Run',
    subLabelId: 'Bocor, Arus & Vibrasi',
    subLabelEn: 'Leaks, Amps & Vib.',
    durationId: '1–2 hari',
    durationEn: '1–2 days',
    descId: 'Pengisian penuh basin (uji kebocoran 24 jam), uji tekanan pipa, lalu start-up fan bertahap (VFD 25%→50%→100%) sambil mengukur arus & vibrasi.',
    descEn: 'Full basin water hold test (24 h), piping pressure test, and stepped fan startup (25%→50%→100% VFD) checking amps & vibration.',
    checklistId: [
      'Zero kebocoran basin & flange selama 24 jam',
      'Arus motor ≤ FLA nameplate & seimbang antar fasa',
      'Vibrasi fan/gearbox di bawah batas izin CTI',
    ],
    checklistEn: [
      'Zero basin & flange leaks over 24 h hold',
      'Motor amps ≤ nameplate FLA & phase balanced',
      'Fan/gearbox vibration below CTI allowable limit',
    ],
    standard: 'CTI STD-201 · ISO 10816',
    deliverableId: 'Hydrotest & Vibration Report',
    deliverableEn: 'Hydrotest & Vibration Report',
    liveSpecFn: (r) =>
      `Batas vibrasi: ≤ ${r.fundamentals.allowableVibDoubleAmpMils.toFixed(1)} mils · SPL 1 m: ${r.splAt1mDba.toFixed(1)} dBA`,
  },
  {
    id: 'i-gw-qc',
    code: 'GW-04',
    laneId: 'qa',
    type: 'xor',
    col: 8,
    labelId: 'Lulus Uji?',
    labelEn: 'Test Pass?',
    labelPos: 'below',
    durationId: 'Gate',
    durationEn: 'Gate',
    descId: 'Evaluasi hasil uji mekanikal, kebocoran, vibrasi, serta uji performa termal CTI ATC-105 (Range, Approach, Wet Bulb & Airflow).',
    descEn: 'Evaluate mechanical, leak, vibration, and CTI ATC-105 thermal performance test results (Range, Approach, Wet Bulb & Airflow).',
    checklistId: [
      'Capability termal ≥ 100% (atau toleransi kontrak)',
      'Tidak ada suara abnormal / kebocoran drift berlebih',
      'Kualitas air awal lulus batas LSI & lingkungan',
    ],
    checklistEn: [
      'Thermal capability ≥ 100% (or contract tolerance)',
      'No abnormal noise or excess drift carryover',
      'Startup water quality passes LSI & discharge limits',
    ],
    standard: 'CTI ATC-105 · ASME PTC 23',
    deliverableId: 'CTI Performance Decision',
    deliverableEn: 'CTI Performance Decision',
    liveSpecFn: (r) =>
      `Capability ${r.capabilityPct.toFixed(1)}% · Approach ${r.approachC.toFixed(1)}°C · Range ${r.rangeC.toFixed(1)}°C`,
  },
  {
    id: 'i-cti',
    code: 'QA-02',
    laneId: 'qa',
    type: 'task',
    col: 9,
    labelId: 'Uji Termal CTI',
    labelEn: 'CTI Thermal Test',
    subLabelId: 'ATC-105 & Akustik',
    subLabelEn: 'ATC-105 & Acoustics',
    durationId: '1 hari',
    durationEn: '1 day',
    descId: 'Pengambilan data steady-state beban panas penuh, koreksi kurva karakteristik, verifikasi bising dBA, dan pengesahan laporan commissioning.',
    descEn: 'Steady-state full heat-load test, characteristic curve verification, acoustic dBA check, and commissioning sign-off.',
    checklistId: [
      'Minimal 1 jam kondisi tunak (steady-state)',
      'Kalibrasi thermometer WB, hot/cold RTD & flowmeter',
      'Pengukuran bising sesuai jarak pengamat',
    ],
    checklistEn: [
      'Minimum 1 hour steady-state logging',
      'Calibrated WB, hot/cold RTD & flowmeter',
      'Acoustic dBA verified at observer distance',
    ],
    standard: 'CTI ATC-105 · CTI ATC-128',
    deliverableId: 'Commissioning & CTI Report',
    deliverableEn: 'Commissioning & CTI Report',
    liveSpecFn: (r, p) =>
      `Q ${(r.heatDutyKw / 1000).toFixed(2)} MW · SPL @ ${p.observerDistM} m: ${r.splAtObserverDba.toFixed(1)} dBA`,
  },
  {
    id: 'i-doc-cti',
    code: 'DO-02',
    laneId: 'qa',
    type: 'dataObject',
    col: 10,
    labelId: 'Laporan CTI & ITP',
    labelEn: 'CTI & ITP Report',
    durationId: 'Dokumen',
    durationEn: 'Document',
    descId: 'Arsip final ITP, sertifikat material, hasil uji hidro/vibrasi, laporan termal CTI ATC-105, serta logsheet kualitas air awal.',
    descEn: 'Final archive of ITP, material certificates, hydro/vibration records, CTI ATC-105 thermal test report, and startup water log.',
    checklistId: ['Arsip PDF & Excel tersimpan', 'Tanda tangan saksi QA/Owner'],
    checklistEn: ['PDF & Excel archive complete', 'QA/Owner witness signatures'],
    standard: 'CTI ATC-105 · ISO 9001',
    deliverableId: 'Signed Commissioning Dossier',
    deliverableEn: 'Signed Commissioning Dossier',
  },
];

const INSTALL_EDGES: BpmnEdge[] = [
  // Owner startup
  { id: 'ie1', from: 'i-start', to: 'i-design', fromPort: 'right', toPort: 'left', route: 'straight' },
  { id: 'ie2', from: 'i-design', to: 'i-gw-design', fromPort: 'right', toPort: 'left', route: 'straight' },
  { id: 'ie-doc1', from: 'i-doc-ga', to: 'i-design', fromPort: 'top', toPort: 'bottom', kind: 'association', route: 'straight' },
  // Design rework loop
  {
    id: 'ie-rework-design',
    from: 'i-gw-design',
    to: 'i-design',
    fromPort: 'top',
    toPort: 'top',
    kind: 'rework',
    labelId: 'Revisi',
    labelEn: 'Revise',
    route: 'loop-top',
  },
  // Approved -> parallel split
  {
    id: 'ie3',
    from: 'i-gw-design',
    to: 'i-split',
    fromPort: 'right',
    toPort: 'left',
    labelId: 'Ya',
    labelEn: 'Yes',
    route: 'straight',
  },
  // Split -> Civil & Mechanical
  { id: 'ie4', from: 'i-split', to: 'i-survey', fromPort: 'bottom', toPort: 'top', route: 'straight' },
  { id: 'ie5', from: 'i-split', to: 'i-receiving', fromPort: 'left', toPort: 'left', route: 'step-x', midXOffset: -86 },

  // Civil chain
  { id: 'ie6', from: 'i-survey', to: 'i-foundation', fromPort: 'right', toPort: 'left', route: 'straight' },
  { id: 'ie7', from: 'i-foundation', to: 'i-leveling', fromPort: 'right', toPort: 'left', route: 'straight' },
  { id: 'ie8', from: 'i-leveling', to: 'i-erect', fromPort: 'bottom', toPort: 'top', route: 'ortho-vh' },

  // Mechanical chain
  { id: 'ie9', from: 'i-receiving', to: 'i-erect', fromPort: 'right', toPort: 'left', route: 'straight' },
  { id: 'ie10', from: 'i-erect', to: 'i-fill', fromPort: 'right', toPort: 'left', route: 'straight' },
  { id: 'ie11', from: 'i-fill', to: 'i-fan', fromPort: 'right', toPort: 'left', route: 'straight' },

  // Branch into Piping & Electrical
  { id: 'ie12', from: 'i-erect', to: 'i-piping', fromPort: 'bottom', toPort: 'left', route: 'ortho-vh' },
  { id: 'ie13', from: 'i-piping', to: 'i-makeup', fromPort: 'right', toPort: 'left', route: 'straight' },
  { id: 'ie14', from: 'i-makeup', to: 'i-elec', fromPort: 'right', toPort: 'left', route: 'straight' },

  // Chemical setup branch
  { id: 'ie15', from: 'i-makeup', to: 'i-flush', fromPort: 'bottom', toPort: 'top', route: 'straight' },
  { id: 'ie16', from: 'i-flush', to: 'i-dosing', fromPort: 'right', toPort: 'left', route: 'straight' },

  // Join readiness before Hydrotest
  { id: 'ie17', from: 'i-fan', to: 'i-join', fromPort: 'right', toPort: 'top', route: 'step-x', midXOffset: 16 },
  { id: 'ie18', from: 'i-dosing', to: 'i-join', fromPort: 'bottom', toPort: 'top', route: 'drop-bus' },
  { id: 'ie19', from: 'i-elec', to: 'i-hydro', fromPort: 'right', toPort: 'top', route: 'step-x', midXOffset: 16 },
  { id: 'ie20', from: 'i-join', to: 'i-hydro', fromPort: 'right', toPort: 'left', route: 'straight' },

  // QA decision
  { id: 'ie21', from: 'i-hydro', to: 'i-gw-qc', fromPort: 'right', toPort: 'left', route: 'straight' },
  {
    id: 'ie-rework-qc',
    from: 'i-gw-qc',
    to: 'i-fan',
    fromPort: 'top',
    toPort: 'right',
    kind: 'rework',
    labelId: 'Tidak / Rework',
    labelEn: 'Fail / Rework',
    route: 'loop-top',
  },
  {
    id: 'ie22',
    from: 'i-gw-qc',
    to: 'i-cti',
    fromPort: 'right',
    toPort: 'left',
    labelId: 'Ya',
    labelEn: 'Yes',
    route: 'straight',
  },
  { id: 'ie-doc2', from: 'i-cti', to: 'i-doc-cti', fromPort: 'right', toPort: 'left', kind: 'association', route: 'straight' },

  // Handover & End
  { id: 'ie23', from: 'i-cti', to: 'i-bast', fromPort: 'top', toPort: 'bottom', route: 'straight' },
  { id: 'ie24', from: 'i-bast', to: 'i-end', fromPort: 'right', toPort: 'left', route: 'straight' },
];

/* -------------------------------------------------------------------------- */
/* 2. OPERATION & MAINTENANCE (O&M) — 4-LANE BPMN 2.0 DIAGRAM                 */
/* -------------------------------------------------------------------------- */

const OM_LANES: BpmnLane[] = [
  {
    id: 'operator',
    labelId: 'Operator Plant',
    labelEn: 'Plant Operator',
    roleId: 'Monitoring Harian & VFD',
    roleEn: 'Daily Monitoring & VFD',
    accent: '#0369a1',
    bgTint: '#f0f9ff',
    height: 146,
  },
  {
    id: 'water_team',
    labelId: 'Water Treatment',
    labelEn: 'Water Treatment',
    roleId: 'Uji Lab, LSI & Dosing',
    roleEn: 'Lab Test, LSI & Dosing',
    accent: '#0f766e',
    bgTint: '#f0fdfa',
    height: 146,
  },
  {
    id: 'maint',
    labelId: 'Maintenance',
    labelEn: 'Maintenance',
    roleId: 'Mekanikal, Gearbox & Fill',
    roleEn: 'Mechanical, Gear & Fill',
    accent: '#b45309',
    bgTint: '#fffbeb',
    height: 146,
  },
  {
    id: 'supv',
    labelId: 'Supervisor & HSE',
    labelEn: 'Supervisor & HSE',
    roleId: 'Audit Kepatuhan & Shutdown',
    roleEn: 'Compliance & Turnaround',
    accent: '#be123c',
    bgTint: '#fff1f2',
    height: 146,
  },
];

const OM_NODES: BpmnNode[] = [
  {
    id: 'o-start',
    code: 'OM-00',
    laneId: 'operator',
    type: 'start',
    col: 0,
    labelId: 'Mulai Shift',
    labelEn: 'Shift Start',
    labelPos: 'below',
    durationId: 'Per Shift',
    durationEn: 'Per Shift',
    descId: 'Siklus pemeriksaan harian operasi Cooling Tower Series XF selama beban produksi berjalan.',
    descEn: 'Daily shift inspection cycle during active Cooling Tower Series XF operation.',
    checklistId: ['Baca logsheet shift sebelumnya', 'Cek status alarm panel VFD'],
    checklistEn: ['Review prior shift logsheet', 'Check VFD alarm panel'],
    standard: 'ASHRAE Guideline 12',
    deliverableId: 'Daily Logsheet',
    deliverableEn: 'Daily Logsheet',
  },
  {
    id: 'o-log',
    code: 'OM-01',
    laneId: 'operator',
    type: 'userTask',
    col: 1,
    labelId: 'Cek T_hot, T_cold',
    labelEn: 'Log Temps & VFD',
    subLabelId: 'Level Basin & Arus',
    subLabelEn: 'Basin Level & Amps',
    durationId: '30 mnt',
    durationEn: '30 min',
    descId: 'Pencatatan suhu air panas/dingin, bola basah (WB), arus motor fan, frekuensi VFD, serta ketinggian air cold water basin.',
    descEn: 'Record hot/cold water temps, wet bulb, fan motor amps, VFD speed, and cold water basin level.',
    checklistId: [
      'Approach & Range dibandingkan kurva desain',
      'Float valve makeup bekerja mulus (tanpa overflow)',
      'Suara gearbox & belt/shaft normal',
    ],
    checklistEn: [
      'Compare Approach & Range to design curve',
      'Makeup float valve steady (no overflow)',
      'Gearbox & shaft acoustics normal',
    ],
    standard: 'CTI STD-201',
    deliverableId: 'Hourly Telemetry Log',
    deliverableEn: 'Hourly Telemetry Log',
    liveSpecFn: (r, p) =>
      `Hot ${p.tHot.toFixed(1)}°C → Cold ${r.tColdPredicted.toFixed(1)}°C (VFD ${p.vfdPercent}%)`,
  },
  {
    id: 'o-gw-temp',
    code: 'OM-G1',
    laneId: 'operator',
    type: 'xor',
    col: 2,
    labelId: 'Approach OK?',
    labelEn: 'Approach OK?',
    labelPos: 'above',
    durationId: 'Gate',
    durationEn: 'Gate',
    descId: 'Evaluasi apakah performa pendinginan berada dalam rentang desain atau mengalami degradasi (fouling/airflow rendah).',
    descEn: 'Verify cooling approach meets target or indicates fouling, low airflow, or elevated wet bulb.',
    checklistId: ['Selisih approach ≤ +1,5°C dari desain'],
    checklistEn: ['Approach deviation ≤ +1.5°C vs design'],
    standard: 'CTI ATC-105',
    deliverableId: 'Thermal Status Flag',
    deliverableEn: 'Thermal Status Flag',
  },
  {
    id: 'o-vfd',
    code: 'OM-02',
    laneId: 'operator',
    type: 'serviceTask',
    col: 3,
    labelId: 'Optimasi VFD Fan',
    labelEn: 'Tune Fan VFD',
    subLabelId: 'Hemat Daya & dBA',
    subLabelEn: 'Power & dBA Trim',
    durationId: 'Otomatis',
    durationEn: 'Auto',
    descId: 'Penyesuaian putaran kipas mengikuti beban panas & suhu wet bulb untuk menjaga T_cold stabil sekaligus menghemat listrik.',
    descEn: 'Modulate fan speed with heat load and ambient wet bulb to hold T_cold while minimizing fan kW and noise.',
    checklistId: [
      'Hindari frekuensi resonansi struktural',
      'Jaga kecepatan minimum ≥ 25% untuk pelumasan',
    ],
    checklistEn: [
      'Avoid structural resonance bands',
      'Keep minimum speed ≥ 25% for lubrication',
    ],
    standard: 'Affinity Law · ISO 1940',
    deliverableId: 'VFD Setpoint Record',
    deliverableEn: 'VFD Setpoint Record',
    liveSpecFn: (r) =>
      `Daya ${r.motorPowerKw.toFixed(1)} kW · SPL ${r.splAtObserverDba.toFixed(1)} dBA`,
  },

  // Row 1: Water Treatment
  {
    id: 'o-lab',
    code: 'WT-01',
    laneId: 'water_team',
    type: 'manualTask',
    col: 2,
    labelId: 'Uji Kualitas Air',
    labelEn: 'Water Lab Test',
    subLabelId: 'pH, TDS, Ca & LSI',
    subLabelEn: 'pH, TDS, Ca & LSI',
    durationId: 'Harian/Mingguan',
    durationEn: 'Daily/Weekly',
    descId: 'Pengambilan sampel air sirkulasi & makeup untuk analisis pH, konduktivitas, TDS, Ca hardness, alkalinitas, silika, serta hitung LSI/CoC.',
    descEn: 'Sample circulating and makeup water for pH, conductivity, TDS, Ca hardness, alkalinity, silica, and LSI/CoC calculation.',
    checklistId: [
      'Cek residu klorin/bromin atau ATP/dipslide',
      'Hitung CoC aktual (TDS_circ / TDS_makeup)',
      'Pastikan pH & LSI tidak memicu kerak/korosi',
    ],
    checklistEn: [
      'Check free oxidant residual or ATP/dipslide',
      'Calculate actual CoC (TDS_circ / TDS_makeup)',
      'Confirm pH & LSI within safe control window',
    ],
    standard: 'JEA BMP · CTI WMS-112',
    deliverableId: 'Water Chemistry Report',
    deliverableEn: 'Water Chemistry Report',
    liveSpecFn: (r) =>
      `LSI ${r.waterQuality.lsi.toFixed(2)} · TDS ${Math.round(r.waterQuality.tdsPpm)} ppm · CoC ${r.waterQuality.cocActual.toFixed(1)}×`,
  },
  {
    id: 'o-gw-chem',
    code: 'WT-G1',
    laneId: 'water_team',
    type: 'xor',
    col: 3,
    labelId: 'LSI & Bio OK?',
    labelEn: 'LSI & Bio OK?',
    labelPos: 'below',
    durationId: 'Gate',
    durationEn: 'Gate',
    descId: 'Pemeriksaan apakah parameter air aman atau perlu injeksi slug biosida / penyesuaian blowdown.',
    descEn: 'Check whether water chemistry stays within target or requires biocide slug / blowdown correction.',
    checklistId: ['LSI −0,5 s.d. +1,0 (dengan inhibitor)', 'Dipslide < 10⁴ CFU/mL'],
    checklistEn: ['LSI −0.5 to +1.0 (inhibited)', 'Dipslide < 10⁴ CFU/mL'],
    standard: 'ASHRAE 188 · Legionella',
    deliverableId: 'Dosing Decision',
    deliverableEn: 'Dosing Decision',
  },
  {
    id: 'o-slug',
    code: 'WT-02',
    laneId: 'water_team',
    type: 'serviceTask',
    col: 4,
    labelId: 'Slug & Lockout',
    labelEn: 'Slug & Lockout',
    subLabelId: 'Biosida & Anti-Scale',
    subLabelEn: 'Biocide & Scale Trim',
    durationId: '2–8 jam',
    durationEn: '2–8 hrs',
    descId: 'Pemberian dosis kejut (slug) biosida non-oksidasi sesuai jadwal mingguan sambil mengunci katup blowdown sementara (lockout).',
    descEn: 'Apply scheduled non-oxidizing biocide slug dose with temporary blowdown valve lockout for contact time.',
    checklistId: [
      'Blowdown lockout aktif sesuai Half-Time Index',
      'Catat volume injeksi & stok drum kimia',
      'Cek strainer setelah biofilm terlepas',
    ],
    checklistEn: [
      'Blowdown lockout active per Half-Time Index',
      'Log injected volume & chemical inventory',
      'Inspect strainers after biofilm sloughing',
    ],
    standard: 'ASHRAE 188 · AWT',
    deliverableId: 'Biocide Dosing Log',
    deliverableEn: 'Biocide Dosing Log',
    safetyId: 'Jangan campur biosida berbeda langsung; cek batas klorin sebelum buang.',
    safetyEn: 'Never mix biocides directly; verify residual limit before blowdown.',
  },

  // Row 2: Maintenance
  {
    id: 'o-pm',
    code: 'PM-01',
    laneId: 'maint',
    type: 'manualTask',
    col: 4,
    labelId: 'PM Mekanikal',
    labelEn: 'Mechanical PM',
    subLabelId: 'Strainer, Oli & Vibrasi',
    subLabelEn: 'Strainer, Oil & Vib.',
    durationId: 'Bulanan',
    durationEn: 'Monthly',
    descId: 'Pembersihan strainer/nozzle, cek level & kondisi oli gearbox, pemeriksaan ketegangan belt/coupling, dan pembacaan vibrasi bearing.',
    descEn: 'Clean strainers/nozzles, inspect gearbox oil level/condition, check belt/coupling wear, and trend bearing vibration.',
    checklistId: [
      'Nozzle distribusi bebas sumbatan kerak/biofilm',
      'Tidak ada kebocoran seal gearbox / retak bilah',
      'Ganti oli gearbox per 2.500–4.000 jam kerja',
    ],
    checklistEn: [
      'Distribution nozzles free of scale/biofilm',
      'Zero gearbox seal leaks / blade cracks',
      'Gearbox oil change every 2,500–4,000 hrs',
    ],
    standard: 'CTI STD-201 · ISO 10816',
    deliverableId: 'PM Checklist Record',
    deliverableEn: 'PM Checklist Record',
    safetyId: 'LOTO motor fan & pompa sebelum masuk area plenum.',
    safetyEn: 'LOTO fan & pump motors prior to entering plenum.',
  },
  {
    id: 'o-clean',
    code: 'PM-02',
    laneId: 'maint',
    type: 'subProcess',
    col: 5,
    labelId: 'Descaling & Clean',
    labelEn: 'Fill & Basin Clean',
    subLabelId: 'Pembersihan Tahunan',
    subLabelEn: 'Annual Turnaround',
    durationId: '2–3 hari',
    durationEn: '2–3 days',
    descId: 'Shutdown terencana untuk pembersihan fill pack, pencucian basin lumpur/alga, perbaikan FRP/sealant, dan disinfeksi Legionella.',
    descEn: 'Planned turnaround to wash fill packs, desludge basin, repair FRP/sealants, and complete Legionella disinfection.',
    checklistId: [
      'Cuci fill dengan tekanan rendah (cegah rusak PVC)',
      'Inspeksi struktur bracing, baut & drift eliminator',
      'Disinfeksi akhir sebelum restart produksi',
    ],
    checklistEn: [
      'Low-pressure wash fill (prevent PVC damage)',
      'Inspect structural bracing, bolts & eliminators',
      'Final disinfection prior to restart',
    ],
    standard: 'ASHRAE 188 · OSHA',
    deliverableId: 'Turnaround Inspection Report',
    deliverableEn: 'Turnaround Inspection Report',
  },

  // Row 3: Supervisor & HSE
  {
    id: 'o-audit',
    code: 'HS-01',
    laneId: 'supv',
    type: 'userTask',
    col: 5,
    labelId: 'Audit K3 & BMP',
    labelEn: 'HSE & BMP Audit',
    subLabelId: 'Kepatuhan Limbah',
    subLabelEn: 'Discharge Compliance',
    durationId: 'Bulanan',
    durationEn: 'Monthly',
    descId: 'Tinjauan laporan kepatuhan baku mutu air blowdown (pH, TDS, COD, logam berat, suhu), audit energi kWh/RT, dan persetujuan rencana shutdown.',
    descEn: 'Review blowdown compliance (pH, TDS, COD, metals, temp), energy kWh/RT KPIs, and authorize planned turnaround.',
    checklistId: [
      'Suhu blowdown & pH sesuai izin lingkungan',
      'Nol pemakaian inhibitor terlarang (Molybdate)',
      'Arsip tren konsumsi air makeup & penghematan CoC',
    ],
    checklistEn: [
      'Blowdown temp & pH meet discharge permit',
      'Zero prohibited inhibitors (Molybdate)',
      'Archive makeup trend & CoC water savings',
    ],
    standard: 'JEA BMP · ISO 14001',
    deliverableId: 'Monthly Compliance Sign-Off',
    deliverableEn: 'Monthly Compliance Sign-Off',
    liveSpecFn: (r) =>
      `Hemat air vs CoC 2×: ${r.waterQuality.waterSavedVs2CycM3h.toFixed(2)} m³/h · ${r.waterQuality.overallCompliant ? 'PASS' : 'REVIEW'}`,
  },
  {
    id: 'o-end',
    code: 'OM-99',
    laneId: 'supv',
    type: 'end',
    col: 6,
    labelId: 'Siklus Ulang',
    labelEn: 'Cycle Closed',
    labelPos: 'below',
    durationId: 'Berkelanjutan',
    durationEn: 'Continuous',
    descId: 'Seluruh catatan operasi, kualitas air, dan pemeliharaan diarsipkan; sistem kembali ke siklus pemantauan shift berikutnya.',
    descEn: 'All operational, water chemistry, and maintenance logs archived; process loops into next shift cycle.',
    checklistId: ['Arsip digital bulanan tersimpan'],
    checklistEn: ['Monthly digital archive stored'],
    standard: 'ISO 9001 · ISO 55001',
    deliverableId: 'Archived O&M Ledger',
    deliverableEn: 'Archived O&M Ledger',
  },
];

const OM_EDGES: BpmnEdge[] = [
  { id: 'oe1', from: 'o-start', to: 'o-log', fromPort: 'right', toPort: 'left', route: 'straight' },
  { id: 'oe2', from: 'o-log', to: 'o-gw-temp', fromPort: 'right', toPort: 'left', route: 'straight' },
  { id: 'oe3', from: 'o-gw-temp', to: 'o-vfd', fromPort: 'right', toPort: 'left', labelId: 'Ya', labelEn: 'Yes', route: 'straight' },
  { id: 'oe4', from: 'o-gw-temp', to: 'o-lab', fromPort: 'bottom', toPort: 'top', labelId: 'Cek Fouling', labelEn: 'Check Fouling', route: 'straight' },
  { id: 'oe5', from: 'o-lab', to: 'o-gw-chem', fromPort: 'right', toPort: 'left', route: 'straight' },
  { id: 'oe6', from: 'o-gw-chem', to: 'o-slug', fromPort: 'right', toPort: 'left', labelId: 'Perlu Dosing', labelEn: 'Dose Req.', route: 'straight' },
  { id: 'oe7', from: 'o-vfd', to: 'o-pm', fromPort: 'right', toPort: 'top', route: 'ortho-hv' },
  { id: 'oe8', from: 'o-slug', to: 'o-pm', fromPort: 'bottom', toPort: 'top', route: 'straight' },
  { id: 'oe9', from: 'o-pm', to: 'o-clean', fromPort: 'right', toPort: 'left', route: 'straight' },
  { id: 'oe10', from: 'o-clean', to: 'o-audit', fromPort: 'bottom', toPort: 'top', route: 'straight' },
  { id: 'oe11', from: 'o-audit', to: 'o-end', fromPort: 'right', toPort: 'left', route: 'straight' },
  { id: 'oe-loop', from: 'o-gw-chem', to: 'o-audit', fromPort: 'bottom', toPort: 'left', kind: 'rework', labelId: 'Alert BMP', labelEn: 'BMP Alert', route: 'ortho-vh' },
];

export const BPMN_DIAGRAMS: Record<BpmnDiagramId, BpmnDiagramDef> = {
  install: {
    id: 'install',
    poolTitleId: 'POOL · INSTALASI & COMMISSIONING COOLING TOWER SERIES XF',
    poolTitleEn: 'POOL · COOLING TOWER SERIES XF INSTALLATION & COMMISSIONING',
    titleId: 'Alur Kerja Instalasi Cooling Tower (BPMN 2.0 Swimlane)',
    titleEn: 'Cooling Tower Installation Workflow (BPMN 2.0 Swimlane)',
    subtitleId:
      'Standar OMG BPMN 2.0 — memetakan tanggung jawab 6 lintas disiplin dari kickoff, pondasi sipil, erection mekanikal, piping/VFD, water treatment, hingga uji termal CTI ATC-105 & BAST.',
    subtitleEn:
      'OMG BPMN 2.0 standard — mapping 6 cross-functional swimlanes from kickoff, civil foundation, mechanical erection, piping/VFD, water treatment, to CTI ATC-105 thermal testing & handover.',
    standardRef: 'OMG BPMN 2.0.2 · CTI STD-201 · CTI ATC-105 · ASHRAE 188',
    numCols: 11,
    colPitch: 176,
    lanes: INSTALL_LANES,
    nodes: INSTALL_NODES,
    edges: INSTALL_EDGES,
    happyPathOrder: [
      'i-start',
      'i-design',
      'i-gw-design',
      'i-split',
      'i-survey',
      'i-foundation',
      'i-leveling',
      'i-receiving',
      'i-erect',
      'i-fill',
      'i-fan',
      'i-piping',
      'i-makeup',
      'i-elec',
      'i-flush',
      'i-dosing',
      'i-join',
      'i-hydro',
      'i-gw-qc',
      'i-cti',
      'i-bast',
      'i-end',
    ],
  },
  om: {
    id: 'om',
    poolTitleId: 'POOL · OPERASI & PEMELIHARAAN (O&M) COOLING TOWER SERIES XF',
    poolTitleEn: 'POOL · COOLING TOWER SERIES XF OPERATION & MAINTENANCE (O&M)',
    titleId: 'Alur Kerja Operasi & Perawatan Rutin (BPMN 2.0 Swimlane)',
    titleEn: 'Routine Operation & Maintenance Workflow (BPMN 2.0 Swimlane)',
    subtitleId:
      'Standar OMG BPMN 2.0 — mengintegrasikan logsheet harian, optimasi VFD, uji kualitas air/LSI, injeksi slug biosida & lockout blowdown, PM mekanikal, hingga audit kepatuhan lingkungan.',
    subtitleEn:
      'OMG BPMN 2.0 standard — integrating daily logs, VFD tuning, water/LSI testing, biocide slug & blowdown lockout, mechanical PM, and environmental compliance audits.',
    standardRef: 'OMG BPMN 2.0.2 · ASHRAE 188 · JEA BMP · ISO 10816',
    numCols: 7,
    colPitch: 186,
    lanes: OM_LANES,
    nodes: OM_NODES,
    edges: OM_EDGES,
    happyPathOrder: [
      'o-start',
      'o-log',
      'o-gw-temp',
      'o-vfd',
      'o-lab',
      'o-gw-chem',
      'o-slug',
      'o-pm',
      'o-clean',
      'o-audit',
      'o-end',
    ],
  },
};
