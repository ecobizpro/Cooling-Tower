/**
 * Curated engineering datasets adapted from:
 * "Cooling Tower Fundamentals", 2nd Edition (John C. Hensley, Ed., 2009).
 * 100% client-side offline bilingual reference data (ID / EN).
 */

export interface TowerTypeEntry {
  id: string;
  category: 'draft' | 'airflow' | 'shape' | 'transfer';
  nameId: string;
  nameEn: string;
  summaryId: string;
  summaryEn: string;
  prosId: string;
  prosEn: string;
  consId: string;
  consEn: string;
  typicalUseId: string;
  typicalUseEn: string;
}

export const TOWER_TYPES: TowerTypeEntry[] = [
  {
    id: 'induced_draft',
    category: 'draft',
    nameId: 'Mechanical Induced Draft (Hisap)',
    nameEn: 'Mechanical Induced Draft',
    summaryId: 'Fan dipasang di puncak stack sehingga menarik udara lembap keluar dengan kecepatan buang tinggi (~20 mph / 9 m/s).',
    summaryEn: 'Fan is located at the top air discharge, pulling humid air out at high exit velocity (~20 mph / 9 m/s).',
    prosId: 'Resirkulasi rendah, distribusi udara seragam di fill, daya fan efisien dengan velocity recovery stack.',
    prosEn: 'Low recirculation, uniform airflow through fill, high efficiency with velocity recovery fan stack.',
    consId: 'Fan & gearbox terpapar uap panas lembap secara langsung.',
    consEn: 'Mechanical equipment operates in a warm, saturated exhaust airstream.',
    typicalUseId: 'Industri, kilang, pembangkit listrik, & HVAC skala besar (tipe Series XF ini).',
    typicalUseEn: 'Power, industrial process, and large commercial HVAC (this Series XF model).',
  },
  {
    id: 'forced_draft',
    category: 'draft',
    nameId: 'Mechanical Forced Draft (Tekan)',
    nameEn: 'Mechanical Forced Draft',
    summaryId: 'Fan sentrifugal atau aksial mendorong udara masuk di bagian dasar menara dengan kecepatan keluar rendah (~5–6 mph).',
    summaryEn: 'Fans push air into the tower base, resulting in low exit velocity (~5–6 mph / 2.5 m/s).',
    prosId: 'Motor & fan bekerja di udara kering lingkungan; mudah diservis di permukaan lantai.',
    prosEn: 'Drive components sit in cooler dry ambient air and are accessible at grade.',
    consId: 'Risiko resirkulasi udara lembap tinggi (rasio Vj/Va rendah); rawan pembekuan di inlet.',
    consEn: 'Higher recirculation risk (low Vj/Va ratio) and inlet louver icing in cold climates.',
    typicalUseId: 'Unit HVAC gedung komersial dalam ruang/atap terbatas atau tekanan statis tinggi.',
    typicalUseEn: 'Indoor/rooftop commercial HVAC installations or high external static ducts.',
  },
  {
    id: 'natural_draft',
    category: 'draft',
    nameId: 'Natural Draft Hiperbolik',
    nameEn: 'Hyperbolic Natural Draft',
    summaryId: 'Mengandalkan efek cerobong (stack effect) perbedaan densitas udara panas lembap di dalam shell beton tinggi.',
    summaryEn: 'Uses buoyancy (stack effect) driven by density difference between warm interior air and ambient.',
    prosId: 'Tanpa daya listrik fan, umur pakai sangat panjang, perawatan mekanis minimal.',
    prosEn: 'Zero fan power cost, very long structural life, minimal rotating equipment.',
    consId: 'Biaya modal awal besar; kurang responsif saat wet-bulb berubah ekstrem.',
    consEn: 'High capital cost; performance drops in very hot/low-humidity peak conditions.',
    typicalUseId: 'Pembangkit listrik tenaga uap / nuklir base-load kapasitas > 300 MW.',
    typicalUseEn: 'Large base-load fossil and nuclear power stations (> 300 MW).',
  },
  {
    id: 'counterflow',
    category: 'airflow',
    nameId: 'Aliran Berlawanan (Counterflow)',
    nameEn: 'Counterflow',
    summaryId: 'Udara bergerak vertikal ke atas berlawanan arah dengan aliran air yang jatuh vertikal ke bawah melalui media fill.',
    summaryEn: 'Air travels vertically upward directly counter to water falling downward through the fill.',
    prosId: 'Efisiensi termal tinggi (driving force maksimal), tapak (footprint) lebih ringkas untuk beban besar.',
    prosEn: 'High thermal effectiveness per footprint; compact for tight approach duties.',
    consId: 'Memerlukan sistem semprot bertekanan (spray nozzle) & pompa head lebih tinggi.',
    consEn: 'Requires pressurized spray header/nozzles and higher static pumping head.',
    typicalUseId: 'Unit industri modular, refinery, & cooling tower Series XF.',
    typicalUseEn: 'Industrial modular towers, refineries, and the Series XF unit.',
  },
  {
    id: 'crossflow',
    category: 'airflow',
    nameId: 'Aliran Silang (Crossflow)',
    nameEn: 'Crossflow (Single / Double)',
    summaryId: 'Udara mengalir horizontal menembus tirai air yang jatuh vertikal dari bak distribusi gravitasi di atas fill.',
    summaryEn: 'Air flows horizontally across vertically falling water fed by gravity hot-water basins.',
    prosId: 'Head pompa rendah (gravitasi), akses mudah ke nozzle distribusi saat operasi, drop tekanan udara rendah.',
    prosEn: 'Low pump head (gravity basins), easy online nozzle cleaning, low air pressure drop.',
    consId: 'Rentan fouling jika bak terbuka terpapar sinar matahari; footprint lebih lebar.',
    consEn: 'Open gravity basins encourage algae growth; wider overall footprint.',
    typicalUseId: 'HVAC komersial besar dan aplikasi utilitas industri bebas sumbatan.',
    typicalUseEn: 'Large commercial HVAC and utility plants needing easy online maintenance.',
  },
  {
    id: 'rect_vs_round',
    category: 'shape',
    nameId: 'Persegi (Rectilinear) vs Bundar (RMD)',
    nameEn: 'Rectilinear vs Round (RMD)',
    summaryId: 'Menara bundar (Round Mechanical Draft) memungkinkan udara masuk 360° tanpa sudut mati.',
    summaryEn: 'Round Mechanical Draft towers accept air from 360° with minimal aerodynamic wake.',
    prosId: 'RMD menurunkan resirkulasi drastis (<1% vs 2–4% pada persegi di rasio Vj/Va ≈ 2).',
    prosEn: 'RMD cuts hot-plume recirculation dramatically (<1% vs 2–4% rectilinear at Vj/Va ≈ 2).',
    consId: 'Menara persegi (rectilinear) lebih mudah dirangkai multi-cell berderet memanjang.',
    consEn: 'Rectilinear towers pack more efficiently in multi-cell in-line plant layouts.',
    typicalUseId: 'RMD untuk beban sangat besar di area terbuka berangin; Rectilinear untuk multi-cell.',
    typicalUseEn: 'RMD for large open-site power units; Rectilinear for modular multi-cell banks.',
  },
  {
    id: 'evap_vs_plume',
    category: 'transfer',
    nameId: 'Evaporatif, Plume Abatement & Dry Cooling',
    nameEn: 'Evaporative, Plume-Abated & Dry',
    summaryId: 'Menara evaporatif basah membuang panas paling efektif (~80% laten). Versi hibrida menambah koil kering di atas fill.',
    summaryEn: 'Wet evaporative towers reject heat primarily via latent evaporation (~80%); hybrid adds dry coils.',
    prosId: 'Evaporatif mencapai suhu air dingin mendekati wet-bulb (approach 3–7°C). Hibrida menekan kabut putih.',
    prosEn: 'Evaporative towers approach wet-bulb (3–7°C). Hybrid towers abate visible winter plumes.',
    consId: 'Dry cooling dibatasi oleh dry-bulb & biaya kapital 3–5× lebih tinggi.',
    consEn: 'Dry cooling is limited by dry-bulb temperature and carries much higher capital cost.',
    typicalUseId: 'Plume abatement di dekat bandara/jalan raya; dry cooling di daerah krisis air.',
    typicalUseEn: 'Plume abatement near highways/airports; dry cooling in arid water-scarce regions.',
  },
];

export interface GlossaryEntry {
  term: string;
  catId: string;
  catEn: string;
  defId: string;
  defEn: string;
}

export const GLOSSARY_TERMS: GlossaryEntry[] = [
  {
    term: 'Approach (A)',
    catId: 'Termodinamika',
    catEn: 'Thermodynamics',
    defId: 'Selisih antara suhu air dingin keluar menara dan suhu bola basah (wet-bulb) udara masuk. Secara komersial umumnya ≥ 5°F (2.8°C).',
    defEn: 'Difference between cold water temperature leaving the tower and entering air wet-bulb temperature. Rarely guaranteed below 5°F (2.8°C).',
  },
  {
    term: 'Range (R)',
    catId: 'Termodinamika',
    catEn: 'Thermodynamics',
    defId: 'Selisih antara suhu air panas masuk dan suhu air dingin keluar menara (ΔT pendinginan). Ditentukan oleh beban kalor & laju aliran air.',
    defEn: 'Difference between hot water temperature entering and cold water temperature leaving the tower (set by heat load and flow rate).',
  },
  {
    term: 'Recirculation',
    catId: 'Aerodinamika',
    catEn: 'Aerodynamics',
    defId: 'Persentase udara buang panas-lembap dari stack yang kembali terhisap ke intake louver menara yang sama, sehingga menaikkan wet-bulb masuk.',
    defEn: 'Portion of warm exhaust air drawn back into the same tower inlet louvers, elevating entering wet-bulb temperature.',
  },
  {
    term: 'Interference',
    catId: 'Aerodinamika',
    catEn: 'Aerodynamics',
    defId: 'Kontaminasi udara masuk suatu menara oleh plume udara buang dari menara lain di dekatnya (terutama saat penataan tidak sejajar angin).',
    defEn: 'Thermal contamination of a tower’s entering air caused by exhaust plumes from adjacent cooling towers.',
  },
  {
    term: 'Velocity Ratio (Vj / Va)',
    catId: 'Aerodinamika',
    catEn: 'Aerodynamics',
    defId: 'Rasio kecepatan buang vertikal plume (Vj) terhadap kecepatan angin lingkungan (Va). Semakin besar Vj/Va, semakin rendah resirkulasi.',
    defEn: 'Ratio of vertical exhaust plume velocity (Vj) to ambient wind velocity (Va). Higher values sharply reduce recirculation.',
  },
  {
    term: 'Drift (D)',
    catId: 'Kualitas Air',
    catEn: 'Water Quality',
    defId: 'Tetesan air cair (mengandung mineral terlarut & bahan kimia) yang terbawa keluar oleh aliran udara. Eliminator modern mencapai ≤ 0.001%–0.0005%.',
    defEn: 'Fine liquid water droplets entrained and carried out in the exhaust air stream. Modern cellular eliminators achieve ≤ 0.001%–0.0005%.',
  },
  {
    term: 'Blowdown / Bleed-off (B)',
    catId: 'Kualitas Air',
    catEn: 'Water Quality',
    defId: 'Air sirkulasi yang sengaja dibuang untuk menjaga padatan terlarut (TDS) tetap pada batas aman Siklus Konsentrasi (CoC).',
    defEn: 'Portion of circulating water intentionally discharged to control dissolved solids accumulation at target Cycles of Concentration.',
  },
  {
    term: 'Cycles of Concentration (C)',
    catId: 'Kualitas Air',
    catEn: 'Water Quality',
    defId: 'Perbandingan konsentrasi mineral terlarut dalam air sirkulasi terhadap air makeup: C ≈ (E + D + B) / (D + B).',
    defEn: 'Ratio of dissolved solids concentration in circulating water to makeup water: C ≈ (E + D + B) / (D + B).',
  },
  {
    term: 'L/G Ratio',
    catId: 'Termodinamika',
    catEn: 'Thermodynamics',
    defId: 'Rasio laju massa air (L) terhadap laju massa udara kering (G) yang melintasi media fill. Menjadi variabel kunci kurva karakteristik KaV/L.',
    defEn: 'Ratio of circulating water mass flow rate (L) to dry air mass flow rate (G) passing through the fill.',
  },
  {
    term: 'Velocity Recovery (VR)',
    catId: 'Aerodinamika',
    catEn: 'Aerodynamics',
    defId: 'Pemulihan tekanan dinamis menjadi tekanan statis melalui diffuser stack fan yang melebar ke atas (tipikal efisiensi pemulihan vr = 0.75).',
    defEn: 'Conversion of velocity pressure into static pressure regain via a flared fan cylinder diffuser (typical vr = 0.75).',
  },
  {
    term: 'Tower Capability (%)',
    catId: 'Uji Performa',
    catEn: 'Thermal Testing',
    defId: 'Perbandingan kapasitas uji aktual (gpm × Rating Factor) terhadap kapasitas desain yang dibutuhkan. ≥100% berarti memenuhi garansi termal.',
    defEn: 'Ratio of measured adjusted tower capacity (gpm × Rating Factor) to required design capacity per CTI ATC-105 / ASME PTC-23.',
  },
  {
    term: 'Pumping Head (Ht)',
    catId: 'Hidrolika',
    catEn: 'Hydraulics',
    defId: 'Total head statis dari elevasi air basin ke centerline header distribusi ditambah tekanan nozzle semprot & rugi gesek riser.',
    defEn: 'Tower-attributable head from cold-water basin level to distribution centerline plus nozzle pressure and riser friction losses.',
  },
  {
    term: 'Stack Effect',
    catId: 'Aerodinamika',
    catEn: 'Aerodynamics',
    defId: 'Aliran udara alami akibat daya apung udara hangat lembap di dalam menara ketika kipas dalam kondisi mati (fan trip).',
    defEn: 'Natural upward draft induced by buoyancy of warm moist air inside the tower when mechanical fans are idle.',
  },
  {
    term: 'Fill Cube / Packing',
    catId: 'Struktur',
    catEn: 'Structure',
    defId: 'Volume media perpindahan panas (film PVC atau splash grid) tempat air diperluas permukaannya untuk kontak langsung dengan udara.',
    defEn: 'Heat-transfer media volume (PVC film or splash bars) that maximizes air-water contact area and residence time.',
  },
  {
    term: 'Windage',
    catId: 'Hidrolika',
    catEn: 'Hydraulics',
    defId: 'Kehilangan percikan air keluar dari sisi louver akibat hembusan angin silang kencang (berbeda dengan drift di mulut fan stack).',
    defEn: 'Water blown out horizontally through the inlet louvers by strong crosswinds (distinct from fan-stack drift).',
  },
  {
    term: 'L10 Bearing Life',
    catId: 'Mekanikal',
    catEn: 'Mechanical',
    defId: 'Umur kelelahan bantalan gearbox dimana 90% populasi bertahan tanpa cacat. Standar AGMA 420 / CTI STD-111: 100,000 jam kontinu.',
    defEn: 'Bearing fatigue life survived by 90% of units. AGMA 420 / CTI STD-111 continuous duty target: 100,000 hours.',
  },
];

export interface HeatLoadEquipmentRow {
  equipId: string;
  equipEn: string;
  heatId: string;
  heatEn: string;
  metricApprox: string;
  factorNote: string;
}

/** Table 1 — Heat Absorbed by Cooling Water (Cooling Tower Fundamentals, p. 107) */
export const EQUIPMENT_HEAT_LOADS: HeatLoadEquipmentRow[] = [
  {
    equipId: 'Chiller Kompresi (HVAC / Refrig.)',
    equipEn: 'Compression Chiller (HVAC / Refrig.)',
    heatId: '15,000 Btu/jam per ton refrigerasi',
    heatEn: '15,000 Btu/hr per ton of refrigeration',
    metricApprox: '4.40 kW / RT (3 gpm/ton @ 10°F R)',
    factorNote: 'Faktor penolakan panas 1.25× (1.0 beban + 0.25 kerja kompresor)',
  },
  {
    equipId: 'Chiller Absorpsi (Uap / Gas)',
    equipEn: 'Absorption Chiller (Steam / Gas)',
    heatId: '30,000 Btu/jam per ton refrigerasi',
    heatEn: '30,000 Btu/hr per ton of refrigeration',
    metricApprox: '8.79 kW / RT (6 gpm/ton @ 10°F R)',
    factorNote: 'Faktor penolakan panas 2.5× dibanding refrigerasi bersih',
  },
  {
    equipId: 'Kondensor Turbin Uap (Power Plant)',
    equipEn: 'Steam Power Condenser',
    heatId: '950 – 1,000 Btu/lb uap terkondensasi',
    heatEn: '950 – 1,000 Btu/lb steam condensed',
    metricApprox: '2,210 – 2,326 kJ/kg uap',
    factorNote: '≈ 1.0–1.4× energi listrik netto (tergantung efisiensi termal siklus)',
  },
  {
    equipId: 'Mesin Diesel (Jacket + Oil Cooler)',
    equipEn: 'Diesel Engine (Jacket + Oil)',
    heatId: '2,500 – 3,000 Btu/bhp·jam',
    heatEn: '2,500 – 3,000 Btu/bhp·hr',
    metricApprox: '0.98 – 1.18 kW_th / kW_mech',
    factorNote: 'Termasuk intercooler turbo jika berpendingin air sirkulasi',
  },
  {
    equipId: 'Mesin Gas Alam (Natural Gas)',
    equipEn: 'Natural Gas Engine',
    heatId: '3,500 – 4,500 Btu/bhp·jam',
    heatEn: '3,500 – 4,500 Btu/bhp·hr',
    metricApprox: '1.38 – 1.77 kW_th / kW_mech',
    factorNote: 'Beban panas jaket lebih tinggi dari mesin diesel',
  },
  {
    equipId: 'Kompresor Udara (1-Stage / 2-Stage)',
    equipEn: 'Air Compressor (1-Stage / 2-Stage)',
    heatId: '380 – 500 Btu/bhp·jam (1-stg) · 850–1,400 (2-stg)',
    heatEn: '380 – 500 Btu/bhp·hr (1-stg) · 850–1,400 (2-stg)',
    metricApprox: '0.15–0.55 kW_th / kW_mech',
    factorNote: 'Dapat naik drastis jika dilengkapi aftercooler terintegrasi',
  },
  {
    equipId: 'Injection Molding & Hidrolik Industri',
    equipEn: 'Injection Molding & Hydraulics',
    heatId: '2,545 Btu/hp·jam (konversi daya penuh)',
    heatEn: '2,545 Btu/hp·hr (full input conversion)',
    metricApprox: '1.0 kW_th / kW listrik input',
    factorNote: 'Tambahkan beban pendinginan barrel/cetakan bila spesifik',
  },
  {
    equipId: 'Tungku Listrik & Mesin Las',
    equipEn: 'Electric Furnace & Welding',
    heatId: '3,412 Btu/kW listrik (≈ 20–40% hilang ke air)',
    heatEn: '3,412 Btu/kW electrical (≈ 20–40% to water)',
    metricApprox: '0.20 – 0.40 kW_th / kW input',
    factorNote: 'Periksa spesifikasi pabrikan untuk aliran puncak & ΔT aman',
  },
];

export interface NcCriteriaRow {
  group: 'office' | 'room';
  spaceId: string;
  spaceEn: string;
  ncRange: string;
  approxDba: string;
}

/** Tables 5 & 6 — Recommended Noise Criteria (NC) Curves (Cooling Tower Fundamentals, p. 110) */
export const NC_CRITERIA_TABLE: NcCriteriaRow[] = [
  { group: 'office', spaceId: 'Ruang Eksekutif / Rapat Direksi', spaceEn: 'Executive Offices', ncRange: 'NC 20–30', approxDba: '28–38 dBA' },
  { group: 'office', spaceId: 'Ruang Konferensi Besar', spaceEn: 'Large Conference Rooms', ncRange: 'NC 25–30', approxDba: '33–38 dBA' },
  { group: 'office', spaceId: 'Kantor Privat / Manajer', spaceEn: 'Private Offices', ncRange: 'NC 30–35', approxDba: '38–43 dBA' },
  { group: 'office', spaceId: 'Kantor Sedang / Terbuka', spaceEn: 'Medium / Open Offices', ncRange: 'NC 35–40', approxDba: '43–48 dBA' },
  { group: 'office', spaceId: 'Ruang Teknik / Drafting Besar', spaceEn: 'Large Engineering / Drafting', ncRange: 'NC 40–50', approxDba: '48–58 dBA' },
  { group: 'office', spaceId: 'Ruang Administrasi / Resepsionis', spaceEn: 'Secretarial / Clerical', ncRange: 'NC 50–55', approxDba: '58–63 dBA' },
  { group: 'room', spaceId: 'Studio Rekaman / Konser', spaceEn: 'Concert Halls / Studios', ncRange: 'NC 15–20', approxDba: '23–28 dBA' },
  { group: 'room', spaceId: 'Kamar Rumah Sakit / Hotel', spaceEn: 'Hospital / Hotel Bedrooms', ncRange: 'NC 25–30', approxDba: '33–38 dBA' },
  { group: 'room', spaceId: 'Perpustakaan / Ruang Kelas', spaceEn: 'Libraries / Classrooms', ncRange: 'NC 30–35', approxDba: '38–43 dBA' },
  { group: 'room', spaceId: 'Restoran / Kafe', spaceEn: 'Restaurants', ncRange: 'NC 40–45', approxDba: '48–53 dBA' },
  { group: 'room', spaceId: 'Area Publik / Lobi / Ritel', spaceEn: 'Public Lobbies / Retail', ncRange: 'NC 35–45', approxDba: '43–53 dBA' },
  { group: 'room', spaceId: 'Bengkel / Ruang Mesin Industri', spaceEn: 'Shops / Mechanical Rooms', ncRange: 'NC 50–65', approxDba: '58–73 dBA' },
];

export interface TestToleranceRow {
  paramId: string;
  paramEn: string;
  ctiLimit: string;
  asmeLimit: string;
}

/** ASME PTC-23 / CTI ATC-105 Thermal Test Code Limits (Cooling Tower Fundamentals, p. 99) */
export const TEST_CODE_TOLERANCES: TestToleranceRow[] = [
  { paramId: 'Laju Aliran Air (Flow Rate)', paramEn: 'Water Flow Rate', ctiLimit: '± 10%', asmeLimit: '± 10%' },
  { paramId: 'Rentang Pendinginan (Range ΔT)', paramEn: 'Cooling Range (ΔT)', ctiLimit: '± 20%', asmeLimit: '± 20%' },
  { paramId: 'Beban Kalor (Heat Load)', paramEn: 'Heat Load', ctiLimit: '± 20%', asmeLimit: '± 20%' },
  { paramId: 'Suhu Wet-Bulb Masuk', paramEn: 'Entering Wet-Bulb Temp', ctiLimit: '± 10 °F (±5.6 °C)', asmeLimit: '+5 / −15 °F (+2.8/−8.3 °C)' },
  { paramId: 'Suhu Dry-Bulb Masuk', paramEn: 'Entering Dry-Bulb Temp', ctiLimit: '± 20 °F (±11.1 °C)', asmeLimit: '± 20 °F (±11.1 °C)' },
  { paramId: 'Kecepatan Angin Rata-rata', paramEn: 'Average Wind Speed', ctiLimit: '≤ 10 mph (4.5 m/s)', asmeLimit: '≤ 10 mph (4.5 m/s)' },
  { paramId: 'Daya Motor Fan', paramEn: 'Fan Driver Power', ctiLimit: '± 10%', asmeLimit: '± 10%' },
  { paramId: 'Durasi Kondisi Stabil Minimum', paramEn: 'Min Steady-State Duration', ctiLimit: '1 jam (60 menit)', asmeLimit: '1 jam (60 menit)' },
];

export interface UnitDef {
  id: string;
  label: string;
  toBase: number; // multiplier to convert value into category base unit
}

export interface UnitCategoryDef {
  id: string;
  nameId: string;
  nameEn: string;
  isTemp?: boolean;
  units: UnitDef[];
}

/** Table 9 — Engineering Unit Conversion Factors (Cooling Tower Fundamentals, pp. 112–113) */
export const UNIT_CONVERSIONS: UnitCategoryDef[] = [
  {
    id: 'flow_vol',
    nameId: 'Debit Volumetrik',
    nameEn: 'Volumetric Flow',
    units: [
      { id: 'm3h', label: 'm³/h', toBase: 1 },
      { id: 'gpm', label: 'US gpm', toBase: 0.2271247 },
      { id: 'ls', label: 'L/s', toBase: 3.6 },
      { id: 'cfm', label: 'cfm (ft³/min)', toBase: 1.69901 },
      { id: 'm3s', label: 'm³/s', toBase: 3600 },
      { id: 'igpm', label: 'UK Imp gpm', toBase: 0.272765 },
    ],
  },
  {
    id: 'heat',
    nameId: 'Laju Panas / Daya',
    nameEn: 'Heat Rate / Power',
    units: [
      { id: 'kw', label: 'kW', toBase: 1 },
      { id: 'mw', label: 'MW', toBase: 1000 },
      { id: 'btuhr', label: 'Btu/hr', toBase: 0.000293071 },
      { id: 'mmbtu', label: 'MMBtu/hr', toBase: 293.071 },
      { id: 'rt', label: 'Ton Refrig. (RT)', toBase: 3.51685 },
      { id: 'hp', label: 'HP (mech)', toBase: 0.7457 },
      { id: 'kcalh', label: 'kcal/h', toBase: 0.001163 },
    ],
  },
  {
    id: 'pressure',
    nameId: 'Tekanan & Head',
    nameEn: 'Pressure & Head',
    units: [
      { id: 'pa', label: 'Pa', toBase: 1 },
      { id: 'kpa', label: 'kPa', toBase: 1000 },
      { id: 'bar', label: 'bar', toBase: 100000 },
      { id: 'psi', label: 'psi (lbf/in²)', toBase: 6894.757 },
      { id: 'inh2o', label: 'in. H₂O (60°F)', toBase: 248.84 },
      { id: 'ft_h2o', label: 'ft H₂O (head)', toBase: 2989.067 },
      { id: 'm_h2o', label: 'm H₂O (head)', toBase: 9806.65 },
    ],
  },
  {
    id: 'length',
    nameId: 'Panjang',
    nameEn: 'Length',
    units: [
      { id: 'm', label: 'm', toBase: 1 },
      { id: 'ft', label: 'ft', toBase: 0.3048 },
      { id: 'in', label: 'in', toBase: 0.0254 },
      { id: 'mm', label: 'mm', toBase: 0.001 },
      { id: 'mil', label: 'mil (0.001 in)', toBase: 0.0000254 },
    ],
  },
  {
    id: 'velocity',
    nameId: 'Kecepatan',
    nameEn: 'Velocity',
    units: [
      { id: 'ms', label: 'm/s', toBase: 1 },
      { id: 'fpm', label: 'ft/min (fpm)', toBase: 0.00508 },
      { id: 'fps', label: 'ft/s (fps)', toBase: 0.3048 },
      { id: 'mph', label: 'mph', toBase: 0.44704 },
      { id: 'kmh', label: 'km/h', toBase: 0.277778 },
    ],
  },
  {
    id: 'mass',
    nameId: 'Massa',
    nameEn: 'Mass',
    units: [
      { id: 'kg', label: 'kg', toBase: 1 },
      { id: 'lb', label: 'lbm (pound)', toBase: 0.453592 },
      { id: 'ton_m', label: 'metric ton (t)', toBase: 1000 },
      { id: 'ton_s', label: 'short ton (US)', toBase: 907.1847 },
    ],
  },
  {
    id: 'temp',
    nameId: 'Suhu',
    nameEn: 'Temperature',
    isTemp: true,
    units: [
      { id: 'c', label: '°C', toBase: 1 },
      { id: 'f', label: '°F', toBase: 1 },
      { id: 'k', label: 'K', toBase: 1 },
    ],
  },
];

export function convertUnitValue(cat: UnitCategoryDef, val: number, fromId: string, toId: string): number {
  if (cat.isTemp) {
    let c = val;
    if (fromId === 'f') c = ((val - 32) * 5) / 9;
    else if (fromId === 'k') c = val - 273.15;
    if (toId === 'f') return (c * 9) / 5 + 32;
    if (toId === 'k') return c + 273.15;
    return c;
  }
  const uFrom = cat.units.find((u) => u.id === fromId) ?? cat.units[0];
  const uTo = cat.units.find((u) => u.id === toId) ?? cat.units[0];
  return (val * uFrom.toBase) / uTo.toBase;
}

/** Generate Approach vs Relative Tower Size sensitivity curve (adapted from Fig. 27, p. 22) */
export function buildApproachSizeCurve() {
  // Normalized to Tower Size Factor = 1.0 at Approach = 10°F (5.6°C)
  const approachesF = [5, 6, 7, 8, 10, 12, 15, 18, 20];
  return approachesF.map((appF) => ({
    appF,
    appC: Number((appF * 5 / 9).toFixed(1)),
    label: `${(appF * 5 / 9).toFixed(1)}°C (${appF}°F)`,
    sizeFactor: Number((Math.pow(10 / appF, 0.92)).toFixed(2)),
  }));
}

/** Generate Recirculation % vs Velocity Ratio Vj/Va (adapted from Fig. 35, p. 27) */
export function buildRecirculationCurve() {
  const ratios = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0];
  return ratios.map((r) => ({
    ratio: r,
    rectilinear: Number(Math.max(0.2, 6.2 * Math.exp(-0.56 * r)).toFixed(2)),
    round: Number(Math.max(0.05, 2.6 * Math.exp(-0.68 * r)).toFixed(2)),
  }));
}

export const MOTOR_AND_OM_RULES = [
  {
    titleId: 'Motor Listrik & Start/Stop (hal. 61–64)',
    titleEn: 'Fan Motors & Cycling Limits (pp. 61–64)',
    itemsId: [
      'Service Factor (SF) 1.15 direkomendasikan — bekerja 15–25°C lebih dingin daripada motor SF 1.0.',
      'Enclosure NEMA 3 / 3R / 4 / 4X; kelas isolasi B (130°C) atau F (155°C) dengan pemanas ruang (space heater) 5–10°C di atas ambien saat idle.',
      'Batas waktu akselerasi total maksimum 30 detik per jam (mis. start 15 dtk → maks 2× full-start/jam) agar kumparan rotor tidak overheat.',
      'Kabel pengumpan motor cooling tower disarankan berukuran ≥ 125% arus beban penuh (FLC).',
    ],
    itemsEn: [
      '1.15 Service Factor recommended — runs 15–25°C cooler than a 1.0 SF motor at rated load.',
      'Use NEMA 3/3R/4/4X enclosures, Class B/F insulation, and idle space heaters 5–10°C above ambient.',
      'Maximum cumulative acceleration time is 30 seconds/hour (e.g., 15 s start → max 2 full starts/hr).',
      'Size motor branch-circuit conductors for at least 125% of nameplate full-load current (FLC).',
    ],
  },
  {
    titleId: 'Desain Basin, Sump & Filtrasi (hal. 37–40, 93)',
    titleEn: 'Cold Water Basin, Sump & Filtration (pp. 37–40, 93)',
    itemsId: [
      'Kecepatan aliran masuk sump pompa maksimum < 3 ft/s (0.91 m/s) untuk mencegah vorteks dan kavitasi.',
      'Pasang saringan ganda vertikal mesh ½" dengan kecepatan bersih (net) ≤ 1 ft/s (0.30 m/s).',
      'Kemiringan lantai basin 1% (1 ft per 100 ft) mengarah ke saluran kuras / cleanout drain.',
      'Filtrasi side-stream efektif disarankan sebesar 5%–10% dari total laju sirkulasi air menara.',
    ],
    itemsEn: [
      'Keep pump sump entrance velocity below 3 ft/s (0.91 m/s) to suppress vortexing and cavitation.',
      'Install double vertical ½" mesh screens sized for ≤ 1 ft/s (0.30 m/s) net velocity.',
      'Slope basin floor 1% (1 ft per 100 ft) toward the cleanout drain for sediment flushing.',
      'Target side-stream filtration flow around 5%–10% of total circulating water rate.',
    ],
  },
  {
    titleId: 'Keamanan Drive Train & Proteksi Getaran (hal. 57–60, 81–82)',
    titleEn: 'Drive Train Safety & Vibration Control (pp. 57–60, 81–82)',
    itemsId: [
      'Silinder fan stack dengan tinggi < 6 ft (1.8 m) wajib dilengkapi pelindung jaring (fan guard).',
      'Poros penggerak (driveshaft) wajib memakai retaining guard; bantalan gearbox AGMA 420 dirancang untuk umur L₁₀ = 100,000 jam kontinu.',
      'Batas amplitudo ganda getaran mengacu pada rumus A_d (in) = 0.150 / f (Hz); contoh 8 bilah @ 120 RPM (16 Hz) → 9 mil.',
      'Isolator pegas (spring isolator) menara atap ditargetkan memiliki efisiensi isolasi ≥ 80% pada frekuensi gangguan terendah.',
    ],
    itemsEn: [
      'Fan cylinders shorter than 6 ft (1.8 m) require protective fan guards over the discharge.',
      'Fit retaining guards on driveshafts; size gear reducers per AGMA 420 / CTI STD-111 for 100,000 hr L₁₀ life.',
      'Allowable vibration double amplitude follows A_d (in) = 0.150 / f (Hz) (e.g., 16 Hz BPF → 9 mils).',
      'Design rooftop spring vibration isolators for ≥ 80% efficiency at the lowest disturbing frequency.',
    ],
  },
  {
    titleId: 'Pembersihan & Disinfeksi Legionella (hal. 106)',
    titleEn: 'Cleaning & Legionella Startup Disinfection (p. 106)',
    itemsId: [
      'Bersihkan basin & fill minimal 2× per tahun (atau setelah downtime panjang) untuk mengangkat endapan dan biofilm.',
      'Klorinasi kejut (shock chlorination) sebelum startup: 4–5 mg/L klorin bebas pada pH 7.0–7.6 selama 6 jam.',
      'Matikan kipas (fans OFF) selama proses disinfeksi untuk mencegah pelepasan aerosol drift ke lingkungan.',
      'Setelah konsentrasi turun ke batas aman, lanjutkan program biosida rutin dan kendalikan drift dengan eliminator utuh.',
    ],
    itemsEn: [
      'Clean basins and fill at least twice per year (and after prolonged shutdown) to remove sludge and biofilm.',
      'Shock-chlorinate before return to service: 4–5 mg/L free chlorine at pH 7.0–7.6 for 6 continuous hours.',
      'Keep fans OFF during shock disinfection to eliminate aerosol drift exposure.',
      'Resume routine biocide dosing afterward and keep drift eliminators intact and properly seated.',
    ],
  },
];

export const WATER_MATERIAL_LIMITS = [
  { param: 'pH Air Sirkulasi', limit: '6.0 – 8.0 SU (ideal 6.8–7.8)', note: 'Batas umum untuk material baja galvanis/beton/kayu' },
  { param: 'Klorida (Cl⁻)', limit: '< 750 ppm (as NaCl)', note: 'Risiko pitting pada SS304 bila melebihi ambang & suhu tinggi' },
  { param: 'Sulfat (SO₄²⁻)', limit: '< 1,200 ppm (CaSO₄ < 1,200 ppm)', note: 'Batas kerak gipsum & serangan sulfat pada beton' },
  { param: 'Natrium Bikarbonat (NaHCO₃)', limit: '< 200 ppm', note: 'Berisiko delignifikasi pada struktur kayu lama' },
  { param: 'Suhu Air Panas Maks.', limit: '≤ 120 °F (48.9 °C)', note: 'Batas PVC film standar (gunakan CPVC/PP di atas suhu ini)' },
  { param: 'Klorin Bebas (Kontinu)', limit: '≤ 1.0 ppm (intermiten ok)', note: 'Hindari paparan berlebih pada material organik & baja' },
];

/** Ch. 6 (p. 39) — Fan Inlet Shape Pressure Drop K-Factors */
export const FAN_INLET_K_FACTORS = [
  { shapeId: 'Elliptical Bell (L/D = 1:1.5)', shapeEn: 'Elliptical Bell (L/D = 1:1.5)', kBase: '0.00', kExtra: '0.10', kTotal: '0.10' },
  { shapeId: 'Rounded (R/D = 0.15) — Ideal', shapeEn: 'Rounded (R/D = 0.15) — Ideal', kBase: '0.00', kExtra: '0.10', kTotal: '0.10' },
  { shapeId: 'Rounded (R/D = 0.10)', shapeEn: 'Rounded (R/D = 0.10)', kBase: '0.04', kExtra: '0.14', kTotal: '0.18' },
  { shapeId: 'Rounded (R/D = 0.05)', shapeEn: 'Rounded (R/D = 0.05)', kBase: '0.13', kExtra: '0.15', kTotal: '0.28' },
  { shapeId: 'Siku Tajam (R = 0)', shapeEn: 'Sharp Edge (R = 0)', kBase: '0.40', kExtra: '0.20', kTotal: '0.60' },
];

/** Ch. 7–8 (pp. 41, 46) — Fan Tip Clearance Limits & Multiplying Factors */
export const TIP_CLEARANCE_TABLE = [
  { diaRange: '≤ 9 ft (≤ 2.7 m)', minIn: '1/4"', maxIn: '1/2"', pctRule: '≤ 0.1% D → 1.000' },
  { diaRange: '10–14 ft (3.0–4.3 m)', minIn: '3/8"', maxIn: '3/4"', pctRule: '≤ 0.2% D → 0.990 · ≤ 0.3% → 0.975' },
  { diaRange: '16–20 ft (4.9–6.1 m)', minIn: '1/2"', maxIn: '1"', pctRule: '≤ 0.4% D → 0.965 · ≤ 0.5% → 0.950' },
  { diaRange: '22–30 ft (6.7–9.1 m)', minIn: '3/4"', maxIn: '1-1/4"', pctRule: '≤ 0.6% → 0.925 · ≤ 0.8% → 0.875' },
];

/** Ch. 9 (pp. 49–50) — Typical BHP/Blade Limits & Min Blade Count (Throat Flutter Control) */
export const BLADE_LOADING_AND_MIN_TABLE = [
  { diaFt: '12–14 ft', maxBhp: '8–10', safeBhp: '4–6', minConc: '4', minFrp: '5' },
  { diaFt: '16–20 ft', maxBhp: '12–16', safeBhp: '8–12', minConc: '5', minFrp: '6' },
  { diaFt: '22–24 ft', maxBhp: '18–20', safeBhp: '14–16', minConc: '6', minFrp: '7' },
  { diaFt: '26–32 ft', maxBhp: '22–28', safeBhp: '18–24', minConc: '7', minFrp: '8' },
];

