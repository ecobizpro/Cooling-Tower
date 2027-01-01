import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Compass,
  Download,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { AnalysisManualSection } from './AnalysisManualSection';
import { DEFAULT_PARAMS, runSimulation } from '../engine/physics';
import { runRecursiveAudit } from '../engine/recursiveSystems';
import type {
  DesignRevisionEntry,
  Lang,
  SimParams,
  SimResults,
  TabId,
} from '../types/engineering';
import { MST_WATERMARK_TEXT } from '../utils/watermark';

interface ManualViewProps {
  lang: Lang;
  params?: SimParams;
  results?: SimResults;
  revisionLog?: DesignRevisionEntry[];
  onJumpTab?: (tab: TabId) => void;
}

type ManualSubTab = 'design' | 'analysis' | 'webapp';

const DESIGN_CHECK_KEY = 'cw_design_manual_checks_v1';

function loadChecks(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DESIGN_CHECK_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

interface DesignStep {
  id: string;
  num: string;
  titleId: string;
  titleEn: string;
  standard: string;
  formula: string;
  targetTab: TabId;
  targetLabelId: string;
  targetLabelEn: string;
  goalId: string;
  goalEn: string;
  actionsId: string[];
  actionsEn: string[];
  liveMetrics: { label: string; value: string; status?: 'pass' | 'warn' | 'fail' }[];
  tipId: string;
  tipEn: string;
}

export function ManualView({
  lang,
  params = DEFAULT_PARAMS,
  results: propsResults,
  revisionLog = [],
  onJumpTab,
}: ManualViewProps) {
  const isId = lang === 'id';
  const [subTab, setSubTab] = useState<ManualSubTab>('design');
  const [checks, setChecks] = useState<Record<string, boolean>>(() => loadChecks());

  useEffect(() => {
    try {
      window.localStorage.setItem(DESIGN_CHECK_KEY, JSON.stringify(checks));
    } catch {
      // Ignore storage restrictions
    }
  }, [checks]);

  const results = useMemo(
    () => propsResults ?? runSimulation(params),
    [propsResults, params],
  );
  const audit = useMemo(
    () => runRecursiveAudit(params, results),
    [params, results],
  );
  const activeRevCode =
    revisionLog.length > 0 ? revisionLog[revisionLog.length - 1].revCode : 'REV A';

  const steps: DesignStep[] = useMemo(
    () => [
      {
        id: 'step-01',
        num: '01',
        titleId: 'Tentukan Data Input Termal & Kondisi Lingkungan',
        titleEn: 'Define Thermal Duty & Ambient Conditions',
        standard: 'CTI ATC-105 · ASHRAE Ch. 40',
        formula: 'R = T_hot − T_cold   |   A = T_cold − T_wb   |   Q = m · c_p · R',
        targetTab: 'thermo',
        targetLabelId: 'Buka Termo',
        targetLabelEn: 'Open Thermo',
        goalId: 'Kunci seluruh parameter beban panas proses dan suhu udara luar rencana sebelum memilih ukuran unit.',
        goalEn: 'Lock process heat-rejection demand and design ambient wet-bulb before sizing hardware.',
        actionsId: [
          'Kumpulkan debit air sirkulasi (L dalam m³/h atau LPM), suhu air panas masuk (T_hot), dan target air dingin keluar (T_cold).',
          'Tetapkan suhu bola basah rencana (T_wb) pada persentil musim terpanas lokal (biasanya 2,5%–1%) dan elevasi lokasi.',
          'Hitung Range (R), Approach (A — jangan terlalu dekat < 2,8°C tanpa alasan ekonomi kuat), serta beban panas Q (kW / RT).',
        ],
        actionsEn: [
          'Gather circulating water flow (m³/h or LPM), hot inlet temperature (T_hot), and required cold water outlet (T_cold).',
          'Set design ambient wet-bulb (T_wb) from local peak design percentiles (typically 1%–2.5%) plus site elevation.',
          'Calculate Range (R), Approach (A — avoid overly tight < 2.8°C unless justified), and heat duty Q (kW / RT).',
        ],
        liveMetrics: [
          { label: 'Debit Air', value: `${params.waterFlowM3h.toFixed(0)} m³/h` },
          { label: 'T_hot → T_cold', value: `${params.tHot.toFixed(1)} → ${results.tColdPredicted.toFixed(1)} °C` },
          { label: 'T_wb / Elevasi', value: `${params.tWetBulb.toFixed(1)} °C / ${params.elevationM} m` },
          { label: 'Range / Approach', value: `${results.rangeC.toFixed(1)} / ${results.approachC.toFixed(1)} °C` },
          { label: 'Beban Q', value: `${(results.heatDutyKw / 1000).toFixed(2)} MW (${results.heatDutyRt.toFixed(0)} RT)` },
        ],
        tipId: 'Semakin kecil Approach (T_cold − T_wb), ukuran menara bertambah eksponensial — periksa kembali apakah chiller/kondensor benar-benar butuh suhu serendah itu.',
        tipEn: 'Smaller Approach increases tower size exponentially — verify whether the chiller or process actually needs the tighter temperature.',
      },
      {
        id: 'step-02',
        num: '02',
        titleId: 'Pilih Konfigurasi, Model & Jumlah Sel',
        titleEn: 'Select Tower Configuration, Model & Cell Count',
        standard: 'Series XF · Thermal Design Ch. 9–10',
        formula: 'A_fan / A_cell ≥ 26% (ideal ≥ 30%)   |   L_total = N_sel × W_sel',
        targetTab: 'catalog',
        targetLabelId: 'Buka Katalog XF',
        targetLabelEn: 'Open XF Catalog',
        goalId: 'Tentukan model crossflow Series XF (1–5 sel) sesuai kapasitas RT, luas lahan, dan fleksibilitas turndown.',
        goalEn: 'Choose a 1–5 cell Series XF crossflow unit matching RT duty, footprint, and operational redundancy.',
        actionsId: [
          'Bandingkan debit nominal dan koreksi kondisi termal pada Tabel Seleksi Katalog XF.',
          'Gunakan konfigurasi multi-sel (2–5 sel) jika butuh keandalan tinggi (N+1), beban parsial efisien, atau pembersihan bergilir tanpa shutdown.',
          'Pastikan rasio cakupan fan terhadap luas sel (A_fan / A_cell) minimal 26% agar rugi tekanan plenum rendah.',
        ],
        actionsEn: [
          'Match nominal flow and corrected thermal capacity using the XF Catalog Selection Table.',
          'Prefer multi-cell layouts (2–5 cells) when N+1 redundancy, part-load turndown, or online basin cleaning is needed.',
          'Verify fan-to-cell area coverage (A_fan / A_cell) is at least 26% to keep plenum static losses low.',
        ],
        liveMetrics: [
          { label: 'Model / Sel', value: `${params.seriesModelId ?? 'XF-250'} (${params.seriesCells ?? 1} sel)` },
          { label: 'Dimensi W×H', value: `${params.towerWidth.toFixed(2)} × ${params.towerHeight.toFixed(2)} m` },
          {
            label: 'Fan Coverage',
            value: `${results.thermalDesign.fanCoveragePct.toFixed(1)}%`,
            status: results.thermalDesign.fanCoveragePct >= 26 ? 'pass' : 'warn',
          },
        ],
        tipId: 'Tipe crossflow unggul untuk perawatan mudah karena nozzle gravitasi dan media fill dapat diakses dari luar selama operasi beban ringan.',
        tipEn: 'Crossflow towers simplify maintenance because gravity nozzles and fill faces remain inspectable during low-load operation.',
      },
      {
        id: 'step-03',
        num: '03',
        titleId: 'Perhitungan Merkel (KaV/L), Rasio L/G & Media Fill',
        titleEn: 'Merkel Sizing (KaV/L), L/G Ratio & Fill Selection',
        standard: 'CTI ATC-105 · Merkel (1925)',
        formula: 'KaV/L = ∫ dT_w / (h_s − h_a)   |   Capability = (KaV/L)_tersedia / (KaV/L)_butuh × 100%',
        targetTab: 'thermo',
        targetLabelId: 'Cek Kurva Merkel',
        targetLabelEn: 'Check Merkel',
        goalId: 'Pastikan kapasitas perpindahan panas media fill melampaui kebutuhan desain (Capability ≥ 100%).',
        goalEn: 'Ensure selected fill media delivers at least 100% of required KaV/L transfer units.',
        actionsId: [
          'Evaluasi rasio air-terhadap-udara (L/G) — rentang sehat umumnya 0,8 hingga 2,0 kg/kg.',
          'Pilih media fill sesuai kualitas air: high-eff film untuk efisiensi ruang maksimal (air bersih), film PVC standar, atau splash grid untuk air keruh/rawan kerak.',
          'Jika Capability < 100%, tingkatkan efisiensi fill, tambah tinggi fill (+0,2–0,3 m), atau tambah aliran udara (pitch/VFD).',
        ],
        actionsEn: [
          'Check liquid-to-gas ratio (L/G) — typical healthy industrial range is 0.8 to 2.0 kg/kg.',
          'Match fill to water quality: high-eff film for clean water/compact size, standard PVC film, or splash grid for fouling-prone water.',
          'If Capability < 100%, upgrade fill efficiency, add fill height (+0.2–0.3 m), or raise airflow (pitch/VFD).',
        ],
        liveMetrics: [
          { label: 'L/G Ratio', value: results.lgRatio.toFixed(2), status: results.lgRatio >= 0.6 && results.lgRatio <= 2.3 ? 'pass' : 'warn' },
          { label: 'Fill / Tinggi', value: `${params.fillType} · ${params.fillHeight.toFixed(2)} m` },
          { label: 'KaV/L (Ada / Butuh)', value: `${results.kaVLAvailable.toFixed(2)} / ${results.kaVLRequired.toFixed(2)}` },
          {
            label: 'Capability',
            value: `${results.capabilityPct.toFixed(1)}%`,
            status: results.capabilityPct >= 100 ? 'pass' : results.capabilityPct >= 94 ? 'warn' : 'fail',
          },
        ],
        tipId: 'Hindari memilih fill high-eff jika TDS/TSS tinggi tanpa filtrasi side-stream karena celah sempitnya lebih mudah tersumbat kerak dan biofilm.',
        tipEn: 'Avoid high-efficiency film fill on high-TSS/scaling water without side-stream filtration since narrow flutes foul faster.',
      },
      {
        id: 'step-04',
        num: '04',
        titleId: 'Aerodinamika CFD, Louver, Fan & Fan Stack',
        titleEn: 'CFD Aerodynamics, Louvers, Fan & Fan Stack',
        standard: 'Thermal Design Ch. 7 & 10',
        formula: 'H/D = H_stack / D_fan (0,50 – 1,25)   |   V_tip = π · D · RPM / 60 < 61 m/s',
        targetTab: 'cfd',
        targetLabelId: 'Buka CFD',
        targetLabelEn: 'Open CFD',
        goalId: 'Minimalkan kehilangan tekanan statis, cegah resirkulasi uap, dan jaga kecepatan ujung bilah aman.',
        goalEn: 'Minimize static pressure drop, prevent humid plume recirculation, and keep tip speed safe.',
        actionsId: [
          'Atur sudut louver intake pada 30°–45° untuk menahan percikan keluar sekaligus meminimalkan ΔP udara masuk.',
          'Verifikasi kecepatan muka fill (±1,5–3,5 m/s) agar tidak terjadi water carry-over ke plenum.',
          'Pastikan rasio tinggi fan stack H/D berada pada 0,50–1,25 untuk static regain optimal tanpa beban angin berlebih.',
          'Jaga kecepatan ujung bilah (tip speed) ≤ 61 m/s guna mencegah erosi bilah dan lonjakan bising aerodinamis.',
        ],
        actionsEn: [
          'Set inlet louvers to 30°–45° to contain splash-out while keeping inlet pressure loss low.',
          'Verify fill face velocity (~1.5–3.5 m/s) to avoid water carry-over into the plenum.',
          'Keep fan stack ratio H/D between 0.50 and 1.25 for strong static regain without excess wind area.',
          'Limit blade tip speed to ≤ 61 m/s to prevent leading-edge erosion and aerodynamic noise spikes.',
        ],
        liveMetrics: [
          { label: 'ΔP Statis', value: `${results.totalStaticPressurePa.toFixed(0)} Pa` },
          { label: 'Louver / V_fill', value: `${params.louverAngleDeg}° / ${results.fillFaceVelocityMs.toFixed(2)} m/s` },
          {
            label: 'Fan Stack H/D',
            value: results.thermalDesign.stackHeightRatio.toFixed(2),
            status: results.thermalDesign.stackHeightRatio >= 0.5 && results.thermalDesign.stackHeightRatio <= 1.25 ? 'pass' : 'warn',
          },
          {
            label: 'Tip Speed',
            value: `${results.tipSpeedMs.toFixed(1)} m/s`,
            status: results.tipSpeedMs <= 61 ? 'pass' : 'warn',
          },
        ],
        tipId: 'Menggunakan profile diffuser/velocity recovery (sudut 6°–7°) pada fan stack dapat menghemat daya fan 5–10% pada debit udara yang sama.',
        tipEn: 'A flared velocity-recovery diffuser (6°–7° half-angle) cuts fan shaft power by ~5–10% for the same airflow.',
      },
      {
        id: 'step-05',
        num: '05',
        titleId: 'Desain Mekanikal: Fan, Hub, Shaft & Motor VFD',
        titleEn: 'Mechanical Drive Sizing: Fan, Hub & VFD Motor',
        standard: 'CTI STD-131 · Thermal Design Ch. 9',
        formula: 'P₂ / P₁ = (RPM₂ / RPM₁)³   (Hukum Afinitas VFD)',
        targetTab: 'cad',
        targetLabelId: 'Lihat CAD 3D',
        targetLabelEn: 'View 3D CAD',
        goalId: 'Tentukan jumlah bilah, sudut pitch, kapasitas motor, dan kendali VFD agar hemat energi.',
        goalEn: 'Select blade count, pitch angle, motor power, and VFD turndown for reliable low-kW operation.',
        actionsId: [
          'Tetapkan sudut pitch bilah (tipikal 10°–18°, batas ≤ 20°) seimbang dengan daya motor dan batas bising.',
          'Gunakan air-seal disk pada hub berdiameter 20%–25% dari diameter fan untuk mencegah aliran balik di tengah.',
          'Sediakan margin daya motor ≥ 10–15% di atas kebutuhan poros (shaft kW) dan operasikan VFD di 65%–95% untuk efisiensi energi terbaik.',
          'Periksa clearance ujung bilah terhadap shroud (0,5%–1,0% D) serta gaya dorong aksial (axial thrust) pada bearing gearbox.',
        ],
        actionsEn: [
          'Set blade pitch (typically 10°–18°, max ≤ 20°) balanced against motor rating and noise.',
          'Include a hub air-seal disk sized to 20%–25% of fan diameter to prevent center recirculation.',
          'Size motor with ≥ 10–15% margin above shaft kW and run VFD around 65%–95% for optimal energy efficiency.',
          'Check tip clearance to shroud (0.5%–1.0% D) and axial thrust load on the gearbox bearing.',
        ],
        liveMetrics: [
          { label: 'Fan / Bilah / Pitch', value: `Ø${params.fanDiameter.toFixed(2)} m · ${params.fanBlades} bilah @ ${params.bladePitchDeg.toFixed(1)}°` },
          { label: 'VFD / RPM', value: `${params.vfdPercent}% · ${results.fanRpm.toFixed(0)} RPM` },
          { label: 'Daya Motor', value: `${results.motorPowerKw.toFixed(1)} kW` },
          { label: 'Axial Thrust', value: `${results.thermalDesign.fanAxialThrustKn.toFixed(2)} kN` },
        ],
        tipId: 'Menurunkan VFD dari 100% ke 90% saja dapat memangkas konsumsi daya listrik kipas hingga ±27% (hukum pangkat tiga).',
        tipEn: 'Trimming VFD speed from 100% to 90% cuts fan power consumption by roughly 27% (cubic affinity law).',
      },
      {
        id: 'step-06',
        num: '06',
        titleId: 'Verifikasi Struktur FEA: Angin, Gempa & FRP Basin',
        titleEn: 'Structural FEA: Wind, Seismic & FRP Basin',
        standard: 'ASCE 7-22 · SNI 1727 · CTI STD-137',
        formula: 'FoS = σ_izin / σ_VonMises ≥ 2,0×   |   P_hidro = ρ · g · h_air',
        targetTab: 'fea',
        targetLabelId: 'Buka FEA',
        targetLabelEn: 'Open FEA',
        goalId: 'Pastikan casing, rangka, kolom, basin, dan bilah fan aman terhadap beban operasi, angin puncak, dan gempa.',
        goalEn: 'Verify casing, frame, columns, basin, and blades pass wind, seismic, and hydrostatic safety limits.',
        actionsId: [
          'Masukkan kecepatan angin puncak lokasi (ASCE 7-22 / SNI 1727) dan percepatan gempa (Ss).',
          'Pilih ketebalan panel FRP casing ≥ 8 mm untuk mencegah defleksi berlebihan dan getaran panel.',
          'Pastikan seluruh item pengecekan FEA memiliki Faktor Keamanan (FoS) minimum ≥ target (≥ 2,0×).',
          'Periksa berat operasi total (termasuk air di basin) untuk perhitungan tulangan pondasi beton & baut angkur SS316.',
        ],
        actionsEn: [
          'Input local peak wind speed (ASCE 7-22 / SNI 1727) and seismic factor (Ss).',
          'Use FRP casing wall thickness ≥ 8 mm to limit wind deflection and panel drumming.',
          'Confirm every FEA check meets minimum Safety Factor FoS ≥ target (≥ 2.0×).',
          'Extract total operating weight (including basin water) for concrete foundation & SS316 anchor design.',
        ],
        liveMetrics: [
          { label: 'Angin / Seismik', value: `${params.windSpeedMs} m/s · ${params.seismicZone} g` },
          {
            label: 'Tebal Casing FRP',
            value: `${params.casingThicknessMm} mm`,
            status: params.casingThicknessMm >= 8 ? 'pass' : 'warn',
          },
          {
            label: 'Min FEA FoS',
            value: `${results.minFos.toFixed(2)}×`,
            status: results.minFos >= params.safetyFactorTarget ? 'pass' : 'fail',
          },
          { label: 'Berat Operasi', value: `${results.totalOperatingMassTon.toFixed(1)} t` },
        ],
        tipId: 'Jangan lupa menambahkan beban hidup perawatan (tangga, walkway, hoist gearbox) pada gambar struktur final.',
        tipEn: 'Include maintenance live loads (ladder, walkway, gearbox hoist) in final structural drawings.',
      },
      {
        id: 'step-07',
        num: '07',
        titleId: 'Evaluasi Akustik & Mitigasi Kebisingan',
        titleEn: 'Acoustic Assessment & Noise Mitigation',
        standard: 'ISO 9613-2 · KepmenLH 48/1996',
        formula: 'SPL(r) = L_w − 20·log₁₀(r) − 11 + DI − A_barrier',
        targetTab: 'noise',
        targetLabelId: 'Buka Bising',
        targetLabelEn: 'Open Noise',
        goalId: 'Pastikan tingkat tekanan suara (dBA) di batas properti atau gedung sekitar mematuhi baku mutu lingkungan.',
        goalEn: 'Ensure A-weighted sound pressure level (dBA) meets property-line and indoor NC limits.',
        actionsId: [
          'Tentukan jarak pengamat kritis (pagar pabrik, rumah sakit, perkantoran, atau apartemen terdekat).',
          'Periksa kontribusi dominan pita oktaf (63 Hz–8 kHz) dan frekuensi lewat bilah (BPF = bilah × RPM / 60).',
          'Jika SPL melebihi batas (mis. > 65–68 dBA): turunkan VFD, pakai bilah low-noise/lebih banyak bilah, atau pasang barrier/acoustic louver.',
        ],
        actionsEn: [
          'Measure distance to critical receivers (property line, office, hospital, or residential facade).',
          'Inspect dominant octave bands (63 Hz–8 kHz) and blade pass frequency (BPF = blades × RPM / 60).',
          'If SPL exceeds limits (e.g., > 65–68 dBA): trim VFD, switch to low-noise blades, or add acoustic louvers/barriers.',
        ],
        liveMetrics: [
          { label: 'Jarak Pengamat', value: `${params.observerDistM} m` },
          {
            label: 'SPL @ Pengamat',
            value: `${results.splAtObserverDba.toFixed(1)} dBA`,
            status: results.noiseStatus === 'compliant' ? 'pass' : results.noiseStatus === 'caution' ? 'warn' : 'fail',
          },
          { label: 'Frekuensi BPF', value: `${results.bpfHz.toFixed(1)} Hz` },
          { label: 'Atenuasi Barrier', value: `${params.barrierAttenDb} dB` },
        ],
        tipId: 'Dinding akustik harus berjarak cukup jauh dari intake agar tidak memicu resirkulasi udara lembap dan menurunkan efisiensi termal.',
        tipEn: 'Place acoustic barrier walls far enough from air intakes so they do not choke airflow or trigger plume recirculation.',
      },
      {
        id: 'step-08',
        num: '08',
        titleId: 'Neraca Air, Kimia Air & Kepatuhan Efluen (BMP)',
        titleEn: 'Water Balance, Chemistry & Effluent Compliance',
        standard: 'JEA BMP · 40 CFR 403 · LSI/RSI',
        formula: 'M = E + B + D   |   B = E / (CoC − 1)   |   LSI = pH − pH_s',
        targetTab: 'water',
        targetLabelId: 'Buka Air & BMP',
        targetLabelEn: 'Open Water',
        goalId: 'Hitung kebutuhan makeup/blowdown, cegah kerak dan korosi, serta pastikan blowdown aman bagi lingkungan.',
        goalEn: 'Size makeup/blowdown, prevent scaling & corrosion, and ensure environmentally compliant discharge.',
        actionsId: [
          'Hitung penguapan (E), drift (D), blowdown (B), dan kebutuhan air makeup (M) sesuai target CoC (ideal 4–5× untuk hemat air).',
          'Jaga LSI dalam rentang aman (−0,5 hingga +1,2). Bila air keras memicu kerak (LSI > 1,2), aktifkan kontrol pH asam atau inhibitor anti-scale.',
          'Pastikan program kimia bebas molibdat (Mo), jadwalkan dosis biosida/slug mingguan dengan penguncian blowdown otomatis sementara.',
        ],
        actionsEn: [
          'Compute evaporation (E), drift (D), blowdown (B), and makeup (M) for target CoC (typically 4–5× to conserve water).',
          'Keep LSI within −0.5 to +1.2. Enable acid pH control or scale inhibitor when hard water drives scaling.',
          'Use molybdate-free corrosion inhibitors and lock out auto blowdown during weekly biocide slug dosing.',
        ],
        liveMetrics: [
          { label: 'Evap / Makeup', value: `${results.evaporationM3h.toFixed(2)} / ${results.makeupM3h.toFixed(2)} m³/h` },
          { label: 'CoC Aktual', value: `${results.waterQuality.cocActual.toFixed(1)}×` },
          {
            label: 'Indeks LSI',
            value: results.waterQuality.lsi.toFixed(2),
            status: results.waterQuality.lsi >= -0.5 && results.waterQuality.lsi <= 1.2 ? 'pass' : results.waterQuality.lsi > 1.8 ? 'fail' : 'warn',
          },
          {
            label: 'Kepatuhan BMP',
            value: results.waterQuality.overallCompliant ? 'PASS' : 'CEK',
            status: results.waterQuality.overallCompliant ? 'pass' : 'fail',
          },
        ],
        tipId: 'Overdosis anti-scale dan biosida sama-sama merugikan: picu busa, korosi tembaga/baja, hingga pelanggaran baku mutu air limbah — selalu ukur konduktivitas dan sisa biosida.',
        tipEn: 'Overdosing anti-scale or biocide causes foaming, corrosion, and effluent violations — always verify conductivity and residual biocide.',
      },
      {
        id: 'step-09',
        num: '09',
        titleId: 'Tata Letak, Pondasi, Perakitan & Commissioning',
        titleEn: 'Layout, Foundation, Assembly & Commissioning',
        standard: 'OMG BPMN 2.0 · CTI ATC-105',
        formula: 'Jarak bebas intake L > nilai minimum katalog   |   RMS getaran < 4,5 mm/s',
        targetTab: 'workflow',
        targetLabelId: 'Buka BPMN 2.0',
        targetLabelEn: 'Open BPMN',
        goalId: 'Susun urutan eksekusi lapangan dari sipil hingga serah terima agar aman, presisi, dan sesuai SOP.',
        goalEn: 'Sequence field execution from civil works to handover safely and accurately per SOP.',
        actionsId: [
          'Verifikasi jarak bebas di depan kedua sisi louver agar angin buang tidak tersedot kembali (anti-resirkulasi).',
          'Rakit rangka knockdown H.D.G.S. dan panel FRP dengan baut SS316 + ring EPDM, lalu lakukan uji hidrostatik basin.',
          'Jalankan commissioning elektrikal, arah putar fan, keseimbangan pitch bilah, uji getaran (RMS < 4,5 mm/s), dan uji performa termal CTI.',
        ],
        actionsEn: [
          'Verify intake clearance on both louver faces so exhaust air does not recirculate.',
          'Assemble knockdown H.D.G.S. frame & FRP panels using SS316 fasteners + EPDM grommets, then hydrotest the basin.',
          'Complete electrical commissioning, fan rotation & blade pitch check, vibration test (< 4.5 mm/s RMS), and CTI thermal test.',
        ],
        liveMetrics: [
          { label: 'Head Pompa Menara', value: `${results.fundamentals.towerPumpHeadM.toFixed(1)} m` },
          { label: 'Resirkulasi Est.', value: `${results.fundamentals.recirculationRectPct.toFixed(1)}%` },
          { label: 'Toleransi Getaran', value: `< 4.5 mm/s` },
        ],
        tipId: 'Centang setiap tahap inspeksi pada diagram BPMN 2.0 — progresnya langsung terhubung ke skor kesiapan proyek di Recursive Auditor.',
        tipEn: 'Check off inspection tasks directly in the BPMN 2.0 diagrams — progress automatically feeds into the Recursive Auditor readiness score.',
      },
      {
        id: 'step-10',
        num: '10',
        titleId: 'Audit Rekursif, Optimasi & Terbitkan Gambar Kerja',
        titleEn: 'Recursive Audit, Optimize & Release Drawings',
        standard: 'ISO 128 · ISO 7200 · ASME Y14.5',
        formula: 'REV A (Baseline) → REV B / C (Optimasi Terverifikasi)',
        targetTab: 'rps',
        targetLabelId: 'Buka Prob. Solver',
        targetLabelEn: 'Open Prob. Solver',
        goalId: 'Tutup seluruh temuan kritis lintas disiplin lalu bekukan dokumen gambar kerja & dossier PDF final.',
        goalEn: 'Close all cross-discipline issues and freeze final fabrication drawings and PDF dossiers.',
        actionsId: [
          'Jalankan Recursive Problem Solver untuk memastikan seluruh cek desain, termal, CFD, FEA, bising, dan air berstatus PASS.',
          'Klik Terapkan Solusi agar perubahan tersimpan otomatis, tercatat sebagai revisi (REV B, C…), dan tersinkron ke Katalog & CAD 3D.',
          'Ekspor Sheet 00 General Assembly + 26 lembar detail komponen (Buku PDF A3), laporan PDF lengkap, atau file HTML offline mandiri.',
        ],
        actionsEn: [
          'Run Recursive Problem Solver to verify design, thermo, CFD, FEA, noise, and water checks are PASS.',
          'Click Apply Solution to auto-save changes, stamp a revision code (REV B, C…), and sync Catalog & 3D CAD.',
          'Export Sheet 00 GA + 26 component detail sheets (A3 PDF book), full PDF dossier, or standalone offline HTML.',
        ],
        liveMetrics: [
          {
            label: 'Skor Audit Total',
            value: `${audit.overallScore}%`,
            status: audit.overallScore >= 85 ? 'pass' : 'warn',
          },
          { label: 'Revisi Aktif', value: activeRevCode },
          { label: 'Output Gambar', value: 'Sheet 00–26 (ISO A3)' },
        ],
        tipId: 'Simpan satu salinan Offline HTML bersama paket serah terima proyek agar tim operasi dapat memeriksa spesifikasi tanpa perlu koneksi internet.',
        tipEn: 'Bundle a standalone Offline HTML export inside the project handover dossier so plant operators can inspect specs offline.',
      },
    ],
    [params, results, audit.overallScore, activeRevCode],
  );

  const completedCount = steps.filter((s) => checks[s.id]).length;
  const progressPct = Math.round((completedCount / steps.length) * 100);

  const toggleStep = (id: string) => {
    setChecks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleExportCsv = () => {
    const esc = (s: string) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const rows = [
      [esc('STEP'), esc('TITLE'), esc('STANDARD'), esc('FORMULA'), esc('DONE'), esc('LIVE_VALUES')].join(','),
      ...steps.map((s) =>
        [
          esc(s.num),
          esc(isId ? s.titleId : s.titleEn),
          esc(s.standard),
          esc(s.formula),
          esc(checks[s.id] ? 'YES' : 'NO'),
          esc(s.liveMetrics.map((m) => `${m.label}: ${m.value}`).join(' | ')),
        ].join(','),
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CoolWorks_Design_Manual_${params.seriesModelId ?? 'XF'}_${activeRevCode.replace(/\s+/g, '')}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-3 sm:p-6">
      <div className="mx-auto max-w-5xl space-y-4">
        {/* Header Card */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Compass className="h-5 w-5 shrink-0 text-sky-700" />
                <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  {isId
                    ? 'Sistem Manual Desain Cooling Tower'
                    : 'Cooling Tower Design System Manual'}
                </h1>
                <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                  {params.seriesModelId ?? 'XF-250'} · {activeRevCode}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {isId
                  ? 'Panduan sistematis 10 langkah cara merancang cooling tower dari awal hingga gambar kerja final — terhubung langsung dengan angka simulasi aktif Anda.'
                  : 'Systematic 10-step engineering guide to designing a cooling tower from thermal duty through fabrication drawings — live-synced with your active model.'}
              </p>
            </div>
            <div className="no-print flex shrink-0 flex-wrap items-center gap-1.5">
              {subTab === 'design' && (
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" />
                {isId ? 'Cetak' : 'Print'}
              </button>
            </div>
          </div>

          {/* Sub-Tab Switcher */}
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/80 px-4 py-2">
            <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
              <button
                type="button"
                onClick={() => setSubTab('design')}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  subTab === 'design'
                    ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                    : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                }`}
              >
                <Compass className="h-3.5 w-3.5 text-sky-700" />
                {isId ? 'Manual Desain (10 Langkah)' : 'Design Manual (10 Steps)'}
              </button>
              <button
                type="button"
                onClick={() => setSubTab('analysis')}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  subTab === 'analysis'
                    ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                    : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                }`}
              >
                <Activity className="h-3.5 w-3.5 text-sky-700" />
                {isId ? 'Manual Analisis (10 Modul)' : 'Analysis Manual (10 Modules)'}
              </button>
              <button
                type="button"
                onClick={() => setSubTab('webapp')}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  subTab === 'webapp'
                    ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                    : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 text-sky-700" />
                {isId ? 'Panduan WebApp' : 'WebApp Guide'}
              </button>
            </div>

            {subTab === 'design' && (
              <div className="flex items-center gap-2 text-[11px]">
                <span className="font-mono font-semibold text-slate-700">
                  {completedCount}/{steps.length} ({progressPct}%)
                </span>
                {completedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setChecks({})}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800"
                    title={isId ? 'Reset checklist' : 'Reset checklist'}
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>
            )}
          </div>

          {subTab === 'design' && (
            <div className="h-1 w-full bg-slate-100">
              <div
                className="h-full bg-sky-700 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}
        </div>

        {/* SUB-TAB 1: 10-STEP COOLING TOWER DESIGN MANUAL */}
        {subTab === 'design' && (
          <div className="space-y-3">
            {/* Quick Workflow Overview Strip */}
            <div className="no-print flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px]">
              {steps.map((s) => {
                const done = Boolean(checks[s.id]);
                return (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className={`rounded border px-2 py-0.5 font-mono font-semibold transition-colors ${
                      done
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-400 hover:bg-sky-50'
                    }`}
                  >
                    {s.num}
                  </a>
                );
              })}
              <span className="ml-auto text-slate-500">
                {isId
                  ? 'Klik angka untuk lompat cepat · centang tiap langkah yang selesai'
                  : 'Click a number to jump · check off completed steps'}
              </span>
            </div>

            {steps.map((step) => {
              const done = Boolean(checks[step.id]);
              return (
                <section
                  id={step.id}
                  key={step.id}
                  className={`scroll-mt-4 rounded-xl border bg-white p-4 transition-colors sm:p-5 ${
                    done ? 'border-emerald-200/90' : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => toggleStep(step.id)}
                        className="no-print mt-0.5 shrink-0 text-slate-400 hover:text-emerald-600"
                        aria-label={done ? 'Uncheck step' : 'Mark step done'}
                      >
                        {done ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-sky-700">
                            {isId ? `LANGKAH ${step.num}` : `STEP ${step.num}`}
                          </span>
                          <span className="font-mono text-[10.5px] text-slate-500">
                            {step.standard}
                          </span>
                        </div>
                        <h2 className="mt-0.5 text-sm font-bold text-slate-900 sm:text-base">
                          {isId ? step.titleId : step.titleEn}
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {isId ? step.goalId : step.goalEn}
                        </p>
                      </div>
                    </div>

                    {onJumpTab && (
                      <button
                        type="button"
                        onClick={() => onJumpTab(step.targetTab)}
                        className="no-print inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 hover:border-sky-300 hover:bg-sky-50"
                      >
                        {isId ? step.targetLabelId : step.targetLabelEn}
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Formula strip */}
                  <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-[11px] text-slate-800 overflow-x-auto">
                    {step.formula}
                  </div>

                  {/* Live model metrics strip */}
                  <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
                    {step.liveMetrics.map((m) => (
                      <div
                        key={m.label}
                        className={`rounded-md border px-2.5 py-1.5 ${
                          m.status === 'pass'
                            ? 'border-emerald-200 bg-emerald-50/40'
                            : m.status === 'fail'
                              ? 'border-rose-200 bg-rose-50/40'
                              : m.status === 'warn'
                                ? 'border-amber-200 bg-amber-50/40'
                                : 'border-slate-100 bg-slate-50/60'
                        }`}
                      >
                        <div className="text-[10px] font-medium text-slate-500">{m.label}</div>
                        <div
                          className={`mt-0.5 font-mono text-[11px] font-bold tabular-nums ${
                            m.status === 'pass'
                              ? 'text-emerald-800'
                              : m.status === 'fail'
                                ? 'text-rose-800'
                                : m.status === 'warn'
                                  ? 'text-amber-900'
                                  : 'text-slate-900'
                          }`}
                        >
                          {m.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Action list */}
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-xs leading-relaxed text-slate-700">
                    {(isId ? step.actionsId : step.actionsEn).map((act) => (
                      <li key={act}>{act}</li>
                    ))}
                  </ul>

                  {/* Practical engineering tip */}
                  <div className="mt-3 rounded-md border border-sky-200/80 bg-sky-50/60 px-3 py-2 text-[11.5px] text-sky-950">
                    <strong>{isId ? 'Catatan Praktis:' : 'Engineering Tip:'}</strong>{' '}
                    {isId ? step.tipId : step.tipEn}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {/* SUB-TAB 2: 5-MODULE ANALYSIS MANUAL */}
        {subTab === 'analysis' && (
          <AnalysisManualSection
            lang={lang}
            params={params}
            results={results}
            activeRevCode={activeRevCode}
            onJumpTab={onJumpTab}
          />
        )}

        {/* SUB-TAB 3: WEBAPP USER GUIDE */}
        {subTab === 'webapp' && (
          <div className="space-y-4">
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-900">
                {isId ? '1. Struktur Navigasi 2-Tingkat & Akses Cepat' : '1. 2-Tier Navigation & Quick Access'}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[500px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5 pr-3 font-semibold">{isId ? 'Grup Utama' : 'Primary Group'}</th>
                      <th className="py-1.5 font-semibold">{isId ? 'Sub-Tab & Modul' : 'Sub-Tabs & Modules'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    <tr>
                      <td className="py-1.5 pr-3 font-semibold text-slate-900">{isId ? 'Desain' : 'Design'}</td>
                      <td className="py-1.5">{isId ? 'CAD 3D · Katalog XF · Gambar 2D (Sheet 00–26)' : '3D CAD · XF Catalog · 2D Drawing (Sheets 00–26)'}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3 font-semibold text-slate-900">{isId ? 'Analisis' : 'Analysis'}</td>
                      <td className="py-1.5">{isId ? 'Termo · CFD · FEA · Bising · Kurva Performa' : 'Thermo · CFD · FEA · Noise · Performance Curves'}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3 font-semibold text-slate-900">{isId ? 'Air & Rumus' : 'Water & Math'}</td>
                      <td className="py-1.5">{isId ? 'Air & BMP · Rumus & Kalkulator LaTeX' : 'Water & BMP · LaTeX Formulas & Calculators'}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3 font-semibold text-slate-900">Workflow</td>
                      <td className="py-1.5">{isId ? 'BPMN 2.0 · Prob. Solver (Terpadu) · Auditor · Problem · Solver' : 'BPMN 2.0 · Prob. Solver (Unified) · Auditor · Problem · Solver'}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3 font-semibold text-slate-900">{isId ? 'Referensi' : 'Reference'}</td>
                      <td className="py-1.5">{isId ? 'Fundamental · Glosarium A–Z · Manual (Desain & WebApp)' : 'Fundamentals · A–Z Glossary · Manual (Design & WebApp)'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-600">
                {isId
                  ? 'Tekan Ctrl+K / ⌘+K untuk pencarian cepat antar modul, ganti bahasa ID/EN, dan akses tombol Ekspor dari setiap tab.'
                  : 'Press Ctrl+K / ⌘+K for quick module jump, ID/EN language switch, and Export access from any tab.'}
              </p>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-2.5 text-xs text-slate-700">
              <h3 className="text-base font-bold text-slate-900">
                {isId ? '2. Kontrol Revisi Otomatis, Ekspor & Penyimpanan' : '2. Auto Revision Control, Exports & Storage'}
              </h3>
              <p>
                {isId
                  ? 'Setiap penerapan solusi dari Recursive Problem Solver atau Kalkulator Rumus otomatis tersimpan di browser dan dicatat sebagai revisi berurutan (REV B, REV C, …) yang langsung tersinkron ke Katalog XF, CAD 3D, Sheet 00 Gambar 2D, dan PDF. Gunakan tombol Reset REV A untuk kembali ke baseline pabrikan.'
                  : 'Every patch from Recursive Problem Solver or Formula Calculator auto-saves locally, logs sequential revisions (REV B, REV C, …), and syncs XF Catalog, 3D CAD, 2D Sheet 00, and PDFs. Use Reset REV A to restore the factory baseline.'}
              </p>
              <p>
                {isId
                  ? 'Menu Ekspor mendukung Laporan PDF, Buku Gambar 2D A3 (27 lembar), Snapshot PNG 3D, Offline Standalone HTML mandiri, Word/Excel/PowerPoint (.docx/.xlsx/.pptx), OpenData (.odt/.ods/.odp), dan CSV — seluruhnya dengan watermark transparan MST Pasti Nempel.'
                  : 'The Export menu outputs PDF dossiers, 27-sheet A3 drawing books, 3D PNG snapshots, standalone Offline HTML, Word/Excel/PowerPoint, OpenData (ODF), and CSV — all watermarked with MST Pasti Nempel.'}
              </p>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-900">
                {isId ? '3. Checklist Operasi & Pemeliharaan Cooling Tower' : '3. Industrial Cooling Tower O&M Checklist'}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">{isId ? 'Komponen / Parameter' : 'System / Check'}</th>
                      <th className="py-2 pr-3 font-medium">{isId ? 'Interval' : 'Frequency'}</th>
                      <th className="py-2 font-medium">{isId ? 'Tindakan / Kriteria' : 'Action / Target Limit'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    <tr>
                      <td className="py-2 pr-3 font-medium">{isId ? 'Kualitas Air & Legionella' : 'Water Chemistry & Biofilm'}</td>
                      <td className="py-2 pr-3">{isId ? 'Harian / Mingguan' : 'Daily / Weekly'}</td>
                      <td className="py-2">{isId ? 'Jaga pH 7.2–8.2, CoC 4–5×, klorin bebas / biosida rutin.' : 'Maintain pH 7.2–8.2, CoC 4–5×, biocide dosing.'}</td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-3 font-medium">{isId ? 'Getaran Fan & Gearbox' : 'Fan & Gearbox Vibration'}</td>
                      <td className="py-2 pr-3">{isId ? 'Bulanan' : 'Monthly'}</td>
                      <td className="py-2">{isId ? 'Cek oli sintetis, torsi baut pitch bilah, RMS < 4.5 mm/s.' : 'Check synthetic oil, blade pitch torque, RMS < 4.5 mm/s.'}</td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-3 font-medium">{isId ? 'Media Fill & Nozzle Semprot' : 'Fill Pack & Spray Nozzles'}</td>
                      <td className="py-2 pr-3">{isId ? 'Triwulanan' : 'Quarterly'}</td>
                      <td className="py-2">{isId ? 'Bersihkan kerak kapur & lumpur, pastikan pola semprot merata.' : 'Inspect scaling/fouling and unclog whirl-jet orifices.'}</td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-3 font-medium">{isId ? 'Struktur FRP & Basin' : 'FRP Frame & Basin'}</td>
                      <td className="py-2 pr-3">{isId ? 'Tahunan' : 'Annually'}</td>
                      <td className="py-2">{isId ? 'Inspeksi kekencangan baut SS316, retak gelcoat & sealant basin.' : 'Torque SS316 fasteners, check UV gelcoat & basin epoxy.'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* References */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-1.5 text-xs text-slate-600">
          <h3 className="text-sm font-bold text-slate-900">
            {isId ? 'Daftar Pustaka & Standar Rujukan' : 'Literature & Engineering Standards'}
          </h3>
          <p>1. Merkel, F. (1925). <em>Verdunstungskühlung</em>. VDI Forschungsarbeiten Nr. 275.</p>
          <p>2. ASHRAE Handbook — <em>HVAC Systems and Equipment</em> (2020), Chapter 40: Cooling Towers.</p>
          <p>3. Cooling Technology Institute (CTI): <em>ATC-105, ATC-128, STD-131, STD-136, STD-137, STD-140</em>.</p>
          <p>4. ASCE/SEI 7-22 &amp; SNI 1727:2020 — <em>Minimum Design Loads and Associated Criteria</em>.</p>
          <p>5. ISO 9613-2 / ISO 3744 &amp; KepmenLH No. 48/1996 — <em>Environmental Acoustics &amp; Noise Limits</em>.</p>
          <p>6. ISO 128 / ISO 7200 / ASME Y14.5 &amp; OMG BPMN 2.0 — <em>Technical Drawings &amp; Business Process Notation</em>.</p>
          <p>7. JEA (August 2005). <em>Best Management Practice and Guidance Manual for Cooling Towers</em>.</p>
          <p>8. Hensley, J. C. (Ed., 2009). <em>Cooling Tower Fundamentals</em>, 2nd Edition. SPX Cooling Technologies / Marley.</p>
          <p>9. Daeil Aqua Co., Ltd. (2000–2003). <em>Cooling Tower Thermal Design Manual</em>, 5th Edition (Chapters 1–22).</p>
        </section>

        <div className="text-right font-mono text-[10px] text-slate-400">
          {MST_WATERMARK_TEXT} · {isId ? 'Sistem Manual Desain Cooling Tower' : 'Cooling Tower Design System Manual'} · {activeRevCode}
        </div>
      </div>
    </div>
  );
}
