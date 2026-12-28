export interface ConditioningChemical {
  id: string;
  nameId: string;
  nameEn: string;
  useId: string;
  useEn: string;
  applicationId: string;
  applicationEn: string;
  maxConc: string;
  status: 'allowed' | 'prohibited' | 'permit_note';
  noteId?: string;
  noteEn?: string;
}

export interface MonitoringItem {
  freqId: string;
  freqEn: string;
  tasksId: string[];
  tasksEn: string[];
}

export interface LocalLimitRow {
  pollutant: string;
  unit: string;
  d1: string;
  d2: string;
  d3: string;
  d4: string;
  d5: string;
  noteId?: string;
  noteEn?: string;
}

export interface ProhibitedDischargeItem {
  no: number;
  category: 'safety' | 'chem' | 'temp' | 'solids' | 'special';
  textId: string;
  textEn: string;
  limitTag?: string;
}

export interface BmpCard {
  id: string;
  titleId: string;
  titleEn: string;
  itemsId: string[];
  itemsEn: string[];
}

export const JEA_DISTRICTS: { id: 'I' | 'II' | 'III' | 'IV' | 'V'; label: string; copperLimit: number; leadLimit: number }[] = [
  { id: 'I', label: 'District I (Buckman)', copperLimit: 3.38, leadLimit: 1.40 },
  { id: 'II', label: 'District II', copperLimit: 3.38, leadLimit: 0.70 },
  { id: 'III', label: 'District III (Southwest)', copperLimit: 0.73, leadLimit: 1.90 },
  { id: 'IV', label: 'District IV (Arlington East)', copperLimit: 3.38, leadLimit: 1.17 },
  { id: 'V', label: 'District V (Mandarin)', copperLimit: 3.38, leadLimit: 1.90 },
];

/** Table 1 — Conditioning Chemicals (JEA BMP Manual, p. 4) */
export const CONDITIONING_CHEMICALS: ConditioningChemical[] = [
  {
    id: 'organophosphates',
    nameId: 'Organofosfat (Fosfonat)',
    nameEn: 'Organophosphates (phosphonates)',
    useId: 'Pengendali kerak (scaling)',
    useEn: 'Control scaling',
    applicationId: 'Kontinu',
    applicationEn: 'Continuous',
    maxConc: '20 mg/L as PO₄',
    status: 'allowed',
  },
  {
    id: 'orthophosphates',
    nameId: 'Ortofosfat & Polifosfat',
    nameEn: 'Orthophosphates, polyphosphates',
    useId: 'Inhibisi korosi & kerak',
    useEn: 'Inhibit corrosion & control scaling',
    applicationId: 'Kontinu',
    applicationEn: 'Continuous',
    maxConc: '20 mg/L as PO₄',
    status: 'allowed',
  },
  {
    id: 'silicate',
    nameId: 'Sodium Silikat',
    nameEn: 'Sodium Silicate',
    useId: 'Inhibisi korosi',
    useEn: 'Inhibit corrosion',
    applicationId: 'Kontinu',
    applicationEn: 'Continuous',
    maxConc: '150 mg/L as SiO₂',
    status: 'allowed',
  },
  {
    id: 'azoles',
    nameId: 'Aromatic Azoles',
    nameEn: 'Aromatic azoles',
    useId: 'Inhibisi korosi (tembaga/kuningan)',
    useEn: 'Inhibit corrosion',
    applicationId: 'Kontinu',
    applicationEn: 'Continuous',
    maxConc: '1–4 mg/L',
    status: 'allowed',
  },
  {
    id: 'molybdates',
    nameId: 'Molibdat (Molybdates)¹',
    nameEn: 'Molybdates¹',
    useId: 'Inhibisi korosi / Tracer',
    useEn: 'Inhibit corrosion / Tracer',
    applicationId: 'Kontinu',
    applicationEn: 'Continuous',
    maxConc: '5–10 mg/L as molybdate',
    status: 'prohibited',
    noteId: 'DILARANG dibuang ke saluran sanitasi karena menaikkan Mo lumpur biosolids melewati batas 75 mg/kg (40 CFR 503.13) & MAHL 12.3 lbs/hari.',
    noteEn: 'PROHIBITED if cooling water is discharged to the sanitary sewer (40 CFR 503.13 biosolids ceiling 75 mg/kg; MAHL 12.3 lbs/day).',
  },
  {
    id: 'non_ox_biocides',
    nameId: 'Biosida Non-Oksidator (Isothiazolin², Dinitriopropionamide, Quaternary Amines)',
    nameEn: 'Non-oxidizing biocides (Isothiazolin², Dinitriopropionamide, Quaternary amines)',
    useId: 'Inhibisi pertumbuhan biologis',
    useEn: 'Inhibit biological growth',
    applicationId: 'Slug (berkala)',
    applicationEn: 'Slug',
    maxConc: 'N/A',
    status: 'permit_note',
    noteId: 'Isothiazolin mengandung tembaga (ppm). Di District II memerlukan izin pembuangan industri (JEA IP: 904-665-8300). Kunci blowdown otomatis selama dosis slug!',
    noteEn: 'Isothiazolin contains copper at ppm levels; District II requires an industrial user discharge permit (904-665-8300). Lock out auto blowdown during slug dosing.',
  },
  {
    id: 'chlorine',
    nameId: 'Klorin (Chlorine / NaOCl)',
    nameEn: 'Chlorine',
    useId: 'Inhibisi pertumbuhan biologis',
    useEn: 'Inhibit biological growth',
    applicationId: 'Kontinu atau slug',
    applicationEn: 'Continuous or slug',
    maxConc: '0.5 mg/L',
    status: 'allowed',
  },
  {
    id: 'bromine',
    nameId: 'Bromin (Bromine)',
    nameEn: 'Bromine',
    useId: 'Inhibisi pertumbuhan biologis',
    useEn: 'Inhibit biological growth',
    applicationId: 'Kontinu atau slug',
    applicationEn: 'Continuous or slug',
    maxConc: '0.2 mg/L',
    status: 'allowed',
  },
];

/** Table 2 — Recommended Minimum Monitoring Schedule (JEA BMP Manual, p. 8) */
export const MONITORING_SCHEDULE: MonitoringItem[] = [
  {
    freqId: 'Harian',
    freqEn: 'Daily',
    tasksId: [
      'Inspeksi visual peralatan untuk memastikan beroperasi normal.',
      'Periksa kecukupan persediaan bahan kimia pengolahan air.',
      'Selidiki kondisi tidak biasa yang menandakan perubahan operasi.',
      'Catat volume harian air makeup dan blowdown (indikasi kebocoran/gangguan).',
    ],
    tasksEn: [
      'Visually inspect equipment to verify normal operation.',
      'Check that chemical supply is adequate.',
      'Investigate any unusual conditions indicating changing operation.',
      'Record daily makeup and blowdown water volumes.',
    ],
  },
  {
    freqId: 'Mingguan',
    freqEn: 'Weekly',
    tasksId: [
      'Periksa pH dan konduktivitas air sirkulasi; variasi signifikan memerlukan penyesuaian dosis kimia atau blowdown.',
    ],
    tasksEn: [
      'Check pH and conductivity; significant variation warrants investigation or chemical feed adjustment.',
    ],
  },
  {
    freqId: 'Bulanan',
    freqEn: 'Monthly',
    tasksId: [
      'Inspeksi ahli sistem: cek fungsi peralatan serta bukti fisik korosi atau fouling.',
      'Uji kimia air cooling tower, laporkan hasil dan rekomendasi.',
      'Periksa dosis bahan kimia kondisioning dan sesuaikan laju injeksi.',
    ],
    tasksEn: [
      'System expert inspection: verify equipment function and check for corrosion or fouling.',
      'Perform chemical testing on cooling water and report results/recommendations.',
      'Check conditioning chemical dosages and adjust feed rates.',
    ],
  },
  {
    freqId: 'Semester / Tahunan',
    freqEn: 'Semi-annually / Annually',
    tasksId: [
      'Ukur dan laporkan laju korosi (corrosion rate).',
    ],
    tasksEn: [
      'Check and report corrosion rate.',
    ],
  },
];

/** Table 3 — Hypothetical Cooling Water Quality Estimate (JEA BMP Manual, p. 10) */
export const JEA_TABLE3_BENCHMARK = {
  columns: ['Makeup', '2 Cycles', '3 Cycles', '4 Cycles'],
  rows: [
    { param: 'Calcium', unit: 'ppm', vals: [150, 300, 450, 600] },
    { param: 'Sulfate', unit: 'ppm', vals: [130, 260, 390, 520] },
    { param: 'M Alkalinity', unit: 'ppm', vals: [110, 220, 330, 440] },
    { param: 'Silica', unit: 'ppm', vals: [30, 60, 90, 120] },
    { param: 'TDS', unit: 'ppm', vals: [500, 1000, 1500, 2000] },
    { param: 'pH', unit: 'SU', vals: [7.8, 8.2, 8.6, 8.8] },
    { param: 'LSI', unit: 'idx', vals: [0.40, 1.40, 2.10, 3.10] },
    { param: 'pHs', unit: 'SU', vals: [7.40, 6.85, 6.50, 5.70] },
  ],
};

/** Table 4 — Makeup Requirement Estimate at 1000 gpm, ΔT = 10°F (JEA BMP Manual, p. 10) */
export const JEA_TABLE4_MAKEUP_BENCHMARK = [
  { cycles: 2, blowdownGpm: 10.0, makeupGpm: 20.0, evapGpm: 10.0 },
  { cycles: 3, blowdownGpm: 5.0, makeupGpm: 15.0, evapGpm: 10.0 },
  { cycles: 4, blowdownGpm: 3.4, makeupGpm: 13.4, evapGpm: 10.0 },
  { cycles: 5, blowdownGpm: 2.5, makeupGpm: 12.5, evapGpm: 10.0 },
  { cycles: 6, blowdownGpm: 2.0, makeupGpm: 12.0, evapGpm: 10.0 },
];

/** Appendix — JEA Local Limits Maximum Allowable Discharge Limits (p. 17) */
export const JEA_LOCAL_LIMITS: LocalLimitRow[] = [
  { pollutant: 'Cadmium', unit: 'mg/L', d1: '1.20', d2: '1.20', d3: '1.20', d4: '1.20', d5: '1.20' },
  { pollutant: 'Chromium', unit: 'mg/L', d1: '10.00', d2: '10.00', d3: '10.00', d4: '10.00', d5: '10.00' },
  { pollutant: 'Copper', unit: 'mg/L', d1: '3.38', d2: '3.38', d3: '0.73', d4: '3.38', d5: '3.38', noteId: 'Batas ketat di District III (0.73 mg/L)', noteEn: 'Stricter limit in District III (0.73 mg/L)' },
  { pollutant: 'Cyanide', unit: 'mg/L', d1: '3.38', d2: '3.38', d3: '3.38', d4: '3.38', d5: '3.38' },
  { pollutant: 'Lead', unit: 'mg/L', d1: '1.40', d2: '0.70', d3: '1.90', d4: '1.17', d5: '1.90' },
  { pollutant: 'Mercury', unit: 'mg/L', d1: '0.006¹', d2: '0.006¹', d3: '0.006¹', d4: '0.006¹', d5: '0.006', noteId: '¹ Hanya untuk pengguna aliran kontributif', noteEn: '¹ Contributory flow users only' },
  { pollutant: 'Nickel', unit: 'mg/L', d1: '3.98¹', d2: '3.98', d3: '3.98', d4: '3.98', d5: '3.98' },
  { pollutant: 'Silver', unit: 'mg/L', d1: '0.43', d2: '0.43', d3: '0.43', d4: '0.43', d5: '0.43' },
  { pollutant: 'Zinc', unit: 'mg/L', d1: '2.61', d2: '2.61', d3: '2.61', d4: '2.61', d5: '2.61' },
  { pollutant: 'COD (Chemical Oxygen Demand)', unit: 'mg/L', d1: '≤ 650²', d2: '≤ 650²', d3: '≤ 650²', d4: '≤ 650²', d5: '≤ 650²', noteId: '² Biaya tambahan (surcharge) jika > 650 mg/L', noteEn: '² Sewer surcharge assessed if > 650 mg/L' },
  { pollutant: 'TSS (Total Suspended Solids)', unit: 'mg/L', d1: '≤ 300³', d2: '≤ 300³', d3: '≤ 300³', d4: '≤ 300³', d5: '≤ 300³', noteId: '³ Biaya tambahan (surcharge) jika > 300 mg/L', noteEn: '³ Sewer surcharge assessed if > 300 mg/L' },
  { pollutant: 'pH', unit: 'SU', d1: '5.5–12.0⁴', d2: '5.5–12.0⁴', d3: '5.5–12.0⁴', d4: '5.5–12.0⁴', d5: '5.5–12.0⁴', noteId: '⁴ Dilarang dibuang jika pH < 5.5 atau > 12.0', noteEn: '⁴ Prohibited if pH < 5.5 or > 12.0' },
  { pollutant: 'SGT-HEM (EPA 1664 Rev. A)', unit: 'mg/L', d1: '100', d2: '100', d3: '100', d4: '100', d5: '100', noteId: 'Minyak bumi / cutting oil / mineral oil', noteEn: 'Petroleum oil, non-biodegradable cutting oil, mineral oil' },
];

/** Appendix — 21 Prohibited Discharges §2.1 (JEA BMP Manual, pp. 14–16) */
export const PROHIBITED_DISCHARGES: ProhibitedDischargeItem[] = [
  { no: 1, category: 'safety', limitTag: 'FP < 60°C', textId: 'Polutan mudah terbakar/meledak dengan titik nyala closed-cup < 140°F (60°C) sesuai 40 CFR 261.21.', textEn: 'Fire/explosive hazard pollutants with closed-cup flash point < 140°F (60°C) per 40 CFR 261.21.' },
  { no: 2, category: 'chem', limitTag: 'pH 5.5–12', textId: 'Air limbah dengan pH < 5.5 atau > 12.0 atau yang menyebabkan korosi struktural pada JEAWWF.', textEn: 'Wastewater with pH < 5.5 or > 12.0, or causing corrosive structural damage to JEAWWF.' },
  { no: 3, category: 'solids', textId: 'Padatan atau zat kental yang menyumbat aliran (aspal, pasir, lumpur, kaca, logam, kain, plastik, kayu, kertas utuh).', textEn: 'Solids or viscous substances causing obstruction (asphalt, sand, mud, glass, metal, rags, plastics, wood).' },
  { no: 4, category: 'solids', textId: 'Minyak, lemak, atau gemuk hewani/nabati (teremulsi maupun tidak) yang dapat melapisi/menyumbat saluran.', textEn: 'Animal or vegetable oils, fats, or greases causing coating, clogging, or interference.' },
  { no: 5, category: 'chem', textId: 'Polutan kebutuhan oksigen (BOD, dll.) dalam laju/konsentrasi yang mengganggu proses biologis instalasi.', textEn: 'Oxygen-demanding pollutants (BOD, etc.) released at flow/concentration causing interference.' },
  { no: 6, category: 'temp', limitTag: '≤ 60°C / 40°C', textId: 'Air limbah bersuhu > 140°F (60°C) di saluran atau menyebabkan suhu masuk instalasi > 104°F (40°C).', textEn: 'Wastewater > 140°F (60°C) in sewer or causing POTW influent temperature > 104°F (40°C).' },
  { no: 7, category: 'chem', limitTag: '≤ 100 mg/L', textId: 'Minyak bumi, non-biodegradable cutting oil, atau minyak mineral total > 100 mg/L.', textEn: 'Petroleum oil, non-biodegradable cutting oil, or mineral oil > 100 mg/L.' },
  { no: 8, category: 'chem', textId: 'Polutan toksik yang berinteraksi/membahayakan manusia, hewan, atau merusak uji toksisitas air buangan.', textEn: 'Toxic pollutants causing hazard, toxicity test failure, or categorical limit exceedance.' },
  { no: 9, category: 'special', textId: 'Air hujan, air permukaan, air tanah, kondensat, air deionisasi, atau non-contact cooling water tanpa izin JEA.', textEn: 'Storm water, surface/ground water, condensate, deionized water, or non-contact cooling water unless authorized.' },
  { no: 10, category: 'safety', textId: 'Polutan penghasil gas/uap beracun akut (mengacu TWA-TLV, TWA-STEL, IDLH ACGIH/NIOSH/EPA/OSHA).', textEn: 'Pollutants producing toxic gases/vapors/fumes causing acute worker health/safety problems.' },
  { no: 11, category: 'special', textId: 'Polutan yang diangkut truk/tanker kecuali di titik pembuangan resmi (§6.3).', textEn: 'Trucked or hauled pollutants except at JEA-designated discharge points (§6.3).' },
  { no: 12, category: 'safety', textId: 'Cairan/gas/padatan berbau tajam atau berbahaya (City Odor Ordinance Ch. 376).', textEn: 'Noxious or malodorous liquids, gases, or solids creating public nuisance or inspection hazard.' },
  { no: 13, category: 'chem', textId: 'Pewarna yang tidak dapat disisihkan dan melanggar izin NPDES (mis. limbah tekstil/tannin).', textEn: 'Color that cannot be removed by treatment causing NPDES violation (dyes, vegetable tanning).' },
  { no: 14, category: 'special', textId: 'Limbah atau isotop radioaktif tanpa kepatuhan dan otorisasi Federal/Negara Bagian/JEA.', textEn: 'Radioactive wastes or isotopes except in compliance with Federal/State regulations and JEA approval.' },
  { no: 15, category: 'solids', textId: 'Lumpur (sludge), saringan (screenings), atau residu hasil pra-pengolahan limbah industri.', textEn: 'Sludge, screenings, or other residues from industrial waste pretreatment.' },
  { no: 16, category: 'special', textId: 'Limbah medis atau infeksius kecuali diizinkan khusus oleh JEA.', textEn: 'Medical or infectious wastes unless specifically authorized by a JEA discharge permit.' },
  { no: 17, category: 'chem', textId: 'Deterjen/surfaktan yang menimbulkan busa berlebih dan mengganggu instalasi pengolahan.', textEn: 'Detergents or surface-active agents causing excessive foaming and pass-through/interference.' },
  { no: 18, category: 'chem', textId: 'Air mengandung fenol atau zat penghasil rasa/bau di atas batas aman badan air penerima.', textEn: 'Waters/wastes with phenol or taste/odor-producing substances exceeding JEA limits.' },
  { no: 19, category: 'solids', textId: 'Sampah padat yang tidak dicacah halus sehingga tidak dapat terbawa bebas dalam aliran.', textEn: 'Garbage not properly shredded to be carried freely in suspension under normal sewer flow.' },
  { no: 20, category: 'special', textId: 'Pembuangan air kolam renang tanpa otorisasi resmi JEA.', textEn: 'Swimming pool drainage without specific JEA wastewater discharge authorization.' },
  { no: 21, category: 'special', textId: 'Larutan kaya perak dari proses fotografi tanpa pengelolaan sesuai Silver CMP terbaru.', textEn: 'Silver-rich photographic solutions unless managed under the latest Silver CMP.' },
];

/** Policy, Practices, Alternatives, Conservation & Sampling (pp. 6–12, 17–19) */
export const BMP_GUIDANCE_CARDS: BmpCard[] = [
  {
    id: 'policy',
    titleId: 'Kebijakan Pembuangan Cooling Tower (6 Poin)',
    titleEn: 'Statement of Discharge Policy (6 Points)',
    itemsId: [
      'Seluruh pembuangan wajib mematuhi regulasi.',
      'Bahan kimia pengolahan air yang mengandung molibdat (Mo) DILARANG di saluran sanitasi.',
      'Operasi dan pemeliharaan cooling tower wajib mengikuti prosedur BMP dokumen ini.',
      'Jika memenuhi persyaratan larangan pembuangan, effluent dapat dibuang ke saluran sanitasi.',
      'DILARANG membuang efluen cooling tower ke saluran drainase hujan/storm sewer.',
      'Minimalkan penggunaan air & pertimbangkan daur ulang / guna ulang (mis. irigasi lahan).',
    ],
    itemsEn: [
      'All discharges must comply with applicable regulations.',
      'Water treatment chemicals containing molybdenum are PROHIBITED in the sanitary sewer.',
      'Operate and maintain cooling towers in accordance with the BMPs in this manual.',
      'If discharge prohibition requirements are met, effluent may be discharged to the sanitary sewer.',
      'Cooling tower effluent is PROHIBITED in municipal storm sewers.',
      'Minimize water use; consider recycling and reuse such as blowdown land application for irrigation.',
    ],
  },
  {
    id: 'maintenance',
    titleId: 'Praktik Pemeliharaan Wajib (Required Maintenance)',
    titleEn: 'Required Maintenance Practices',
    itemsId: [
      'Otomatisasi blowdown & perbaiki kebocoran pipa/basin untuk menjaga siklus konsentrasi optimal.',
      'Lakukan analisis komposisi kimia air makeup dan terapkan program treatment spesifik.',
      'Cantumkan opsi substitusi bahan kimia ramah lingkungan di kontrak vendor.',
      'Uji air harian untuk menjaga Cycles of Concentration (CoC).',
      'Pasang flow meter totalizer pada jalur influen (makeup) dan efluen (blowdown).',
      'Bersihkan dek atas menara, rawat kipas, bersihkan probe sensor konduktivitas secara rutin.',
      'Jaga kondisi media fill agar air tidak menetes keluar ke tanah.',
    ],
    itemsEn: [
      'Automate blowdown and repair piping/basin leaks to preserve target cycles of concentration.',
      'Analyze makeup water chemistry and prescribe a site-specific water treatment program.',
      'Include chemical substitution guidelines in all service contractor agreements.',
      'Test cooling tower water daily to control cycles of concentration.',
      'Install influent and effluent totalizing flow meters to track performance.',
      'Keep tower decks clean, maintain fans, and routinely clean/calibrate bleed sensor probes.',
      'Maintain fill media so all water enters the basin rather than dripping outside.',
    ],
  },
  {
    id: 'operation_biocides',
    titleId: 'Operasi Harian & Kontrol Biosida',
    titleEn: 'Operating Practices & Biocide Control',
    itemsId: [
      'Pertahankan CoC setinggi mungkin tanpa memicu kerak/korosi pada heat exchanger.',
      'Atur katup pelampung (float valve) basin untuk menjaga level air dan efisiensi makeup.',
      'WAJIB kunci (lock out) kontroler blowdown otomatis saat injeksi slug biosida berlangsung.',
      'Rotasi jenis biosida non-oksidator secara berkala untuk mencegah resistensi mikroba.',
      'Pertimbangan biosida: (1) Persistensi rendah, (2) Dosis tepat (hindari overdosis), (3) Gunakan alternatif non-kimia.',
    ],
    itemsEn: [
      'Operate at maximum feasible cycles of concentration without scaling or corrosion.',
      'Regularly verify and adjust basin makeup float valve level control.',
      'Lock out automatic blowdown controllers while biocide slug doses are occurring.',
      'Rotate non-oxidizing biocide chemistry when effectiveness drops to prevent resistance.',
      'Biocide factors: (1) Low persistence, (2) Proper dosage, (3) Alternative non-chemical methods.',
    ],
  },
  {
    id: 'alternatives',
    titleId: 'Metode Pengolahan Alternatif & Eliminasi Once-Through',
    titleEn: 'Alternative Treatments & Once-Through Elimination',
    itemsId: [
      'Filtrasi side-stream untuk menekan akumulasi padatan tersuspensi & kekeruhan.',
      'Ozon (O₃) yang dibangkitkan di lokasi sebagai mikro-biosida ramah lingkungan.',
      'Reverse Osmosis (RO) untuk menurunkan mineral, garam, dan padatan air makeup.',
      'Tutup area terbuka cooling tower dari sinar matahari langsung guna menekan pertumbuhan alga.',
      'Eliminasi sistem once-through (kompresor, pompa vakum, kondensor): sambungkan ke loop cooling tower, ganti berpendingin udara, atau pakai ulang airnya sebagai makeup.',
    ],
    itemsEn: [
      'Side-stream filtration to reduce suspended solids buildup in recirculating water.',
      'On-site Ozone generation as an effective, lower-impact microbiocide.',
      'Reverse Osmosis (RO) membrane pretreatment to remove hardness, salts, and solids.',
      'Cover exposed tower areas to block direct sunlight and curb algae growth.',
      'Eliminate once-through cooling: connect to a tower loop, switch to air-cooled equipment, or reuse effluent as makeup/irrigation.',
    ],
  },
  {
    id: 'conservation_contractor',
    titleId: 'Konservasi Air & Panduan Kontraktor Jasa',
    titleEn: 'Water Conservation & Contractor Guidance',
    itemsId: [
      'Optimalkan bleed-off menggunakan batas atas TDS pabrikan dengan durasi blowdown lebih singkat.',
      'Pertimbangkan injeksi asam sulfat terkontrol untuk menurunkan pH & memperbesar siklus.',
      'Gunakan air daur ulang / reclaimed (reject RO, once-through, efluen bersih) sebagai air makeup.',
      'Terapkan kontrak berbasis kinerja (performance-based contract) dengan target efisiensi air minimum.',
      'Minta laporan tertulis pada setiap kunjungan servis beserta penjelasan hasil uji lab.',
    ],
    itemsEn: [
      'Pair upper-range manufacturer TDS setpoints with shorter bleed-off durations.',
      'Consider controlled sulfuric acid feed to lower pH and raise achievable cycles safely.',
      'Reuse RO reject, once-through water, or clean treated wastewater as makeup water.',
      'Use performance-based vendor contracts committing to minimum water efficiency targets.',
      'Require a written service report and test-result explanation for every site visit.',
    ],
  },
  {
    id: 'sampling',
    titleId: 'Persyaratan Sampling & Analisis',
    titleEn: 'Sampling & Analytical Requirements',
    itemsId: [
      'Laboratorium wajib tersertifikasi.',
      'Grab Sample (≤ 15 menit): wajib untuk SGT-HEM (minyak/gemuk), suhu, pH, sianida, fenol, sulfida, & VOC.',
      'Composite 24-Jam Proporsional Aliran: wajib untuk parameter logam & polutan lain.',
      'Syarat teknis komposit: volume tiap alikuot ≥ 100 mL, volume total ≥ 2 L, minimal 4 alikuot, jeda maks 1 jam.',
    ],
    itemsEn: [
      'Analyzing laboratories must be certified.',
      'Grab samples (≤ 15 min): SGT-HEM (oil & grease), temperature, pH, cyanide, phenols, sulfides, VOCs.',
      '24-hour flow-proportional composite samples required for metals and all other pollutants.',
      'Composite specs: ≥ 100 mL per aliquot, ≥ 2 L total volume, ≥ 4 aliquots, ≤ 1 hour interval (time-proportional).',
    ],
  },
];

export const JEA_RESOURCES = [
  { label: 'EPA Waste Reduction Resource Center — Industrial Cooling Systems BAT (Dec 2001)', detail: '40 CFR 403 / 40 CFR 503.13 Table 1 (75 mg/kg Mo)' },
  { label: 'NC Dept. of Environment & Natural Resources — Cooling Tower Water Conservation Fact Sheet', detail: 'BMP Water Balance & CoC Optimization' },
  { label: 'ASHRAE — American Society of Heating, Refrigerating and Air-Conditioning Engineers', detail: 'Cooling Tower Chemistry & Thermal Standards' },
];
