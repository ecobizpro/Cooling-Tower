import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Calculator,
  CheckCircle2,
  Circle,
  Download,
  Droplets,
  Flame,
  FlaskConical,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Volume2,
  Waves,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import type { Lang, SimParams, SimResults, TabId } from '../types/engineering';

interface AnalysisManualSectionProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
  activeRevCode: string;
  onJumpTab?: (tab: TabId) => void;
}

const ANALYSIS_CHECK_KEY = 'cw_analysis_manual_checks_v1';

function loadChecks(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ANALYSIS_CHECK_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

interface MetricCell {
  label: string;
  value: string;
  status?: 'pass' | 'warn' | 'fail';
}

interface ReadGuideRow {
  item: string;
  meaningId: string;
  meaningEn: string;
  target: string;
}

interface AnalysisGuide {
  id: string;
  num: string;
  icon: LucideIcon;
  titleId: string;
  titleEn: string;
  standard: string;
  targetTab: TabId;
  targetLabelId: string;
  targetLabelEn: string;
  formula: string;
  summaryId: string;
  summaryEn: string;
  stepsId: string[];
  stepsEn: string[];
  readTable: ReadGuideRow[];
  fixId: string;
  fixEn: string;
  liveMetrics: MetricCell[];
}

export function AnalysisManualSection({
  lang,
  params,
  results,
  activeRevCode,
  onJumpTab,
}: AnalysisManualSectionProps) {
  const isId = lang === 'id';
  const [checks, setChecks] = useState<Record<string, boolean>>(() => loadChecks());

  useEffect(() => {
    try {
      window.localStorage.setItem(ANALYSIS_CHECK_KEY, JSON.stringify(checks));
    } catch {
      // Ignore storage errors
    }
  }, [checks]);

  const guides: AnalysisGuide[] = useMemo(
    () => [
      {
        id: 'an-thermo',
        num: '01',
        icon: Flame,
        titleId: 'Analisis Termodinamika (Merkel & Psikrometrik)',
        titleEn: 'Thermodynamic Analysis (Merkel & Psychrometrics)',
        standard: 'CTI ATC-105 · Merkel (1925)',
        targetTab: 'thermo',
        targetLabelId: 'Buka Termo',
        targetLabelEn: 'Open Thermo',
        formula: 'KaV/L = ∫ dT_w / (h_s − h_a)   |   L/G = m_air / m_udara   |   Capability = (KaV/L)_ada / (KaV/L)_butuh',
        summaryId:
          'Digunakan untuk memastikan menara mampu mendinginkan debit air panas ke suhu target pada kondisi udara bola basah (T_wb) rencana.',
        summaryEn:
          'Verifies whether the tower cools the design hot-water flow down to target cold temperature at the design wet-bulb (T_wb).',
        stepsId: [
          'Pastikan data dasar benar: debit air (m³/h), T_hot, T_cold target, T_wb, T_db, dan elevasi lokasi.',
          'Buka tab Analisis → Termo lalu lihat grafik garis air jenuh (h_s) dan garis operasi udara (h_a). Jarak vertikal keduanya (h_s − h_a) adalah gaya dorong (driving force) pendinginan.',
          'Bandingkan nilai KaV/L tersedia terhadap KaV/L dibutuhkan, lalu pastikan Capability ≥ 100% dan prediksi T_cold ≤ target.',
          'Periksa neraca air (evaporasi, drift, blowdown, makeup) dan pastikan rasio L/G berada pada kisaran efisien.',
        ],
        stepsEn: [
          'Confirm inputs: water flow (m³/h), T_hot, target T_cold, T_wb, T_db, and site elevation.',
          'Open Analysis → Thermo and inspect the saturation curve (h_s) vs air operating line (h_a). The vertical gap (h_s − h_a) is the cooling driving force.',
          'Compare available KaV/L against required KaV/L and ensure Capability ≥ 100% with predicted T_cold ≤ target.',
          'Review water balance (evaporation, drift, blowdown, makeup) and confirm L/G sits in an efficient band.',
        ],
        readTable: [
          {
            item: 'Driving Force (h_s − h_a)',
            meaningId: 'Makin lebar celah di grafik Merkel, makin mudah panas berpindah dari air ke udara.',
            meaningEn: 'Wider vertical gap means easier heat & mass transfer from water to air.',
            target: '> 0 (stabil di seluruh step)',
          },
          {
            item: 'Rasio L/G',
            meaningId: 'Perbandingan massa air terhadap massa udara. Terlalu tinggi = udara kurang (air keluar panas); terlalu rendah = boros listrik fan.',
            meaningEn: 'Water-to-air mass ratio. Too high = starved airflow; too low = wasted fan power.',
            target: '0,8 – 2,0 kg/kg',
          },
          {
            item: 'Capability %',
            meaningId: 'Persentase kecukupan kapasitas perpindahan panas media fill terhadap beban.',
            meaningEn: 'Percent adequacy of fill transfer units vs thermal duty requirement.',
            target: '≥ 100% (PASS)',
          },
          {
            item: 'Approach (T_cold − T_wb)',
            meaningId: 'Seberapa dekat suhu air dingin dengan batas termodinamika udara luar (T_wb).',
            meaningEn: 'Closeness of cold water to ambient wet-bulb theoretical limit.',
            target: 'Tipikal 3 – 6 °C',
          },
        ],
        fixId: 'Jika Capability < 100% atau T_cold terlalu tinggi: naikkan efisiensi media fill (high_eff), tambah tinggi fill, naikkan sudut pitch bilah, atau naikkan VFD fan.',
        fixEn: 'If Capability < 100% or T_cold runs warm: upgrade fill media (high_eff), add fill height, increase blade pitch, or raise VFD speed.',
        liveMetrics: [
          { label: 'Range / Approach', value: `${results.rangeC.toFixed(1)} / ${results.approachC.toFixed(1)} °C` },
          { label: 'L/G Ratio', value: results.lgRatio.toFixed(2), status: results.lgRatio >= 0.6 && results.lgRatio <= 2.3 ? 'pass' : 'warn' },
          { label: 'KaV/L (Ada/Butuh)', value: `${results.kaVLAvailable.toFixed(2)} / ${results.kaVLRequired.toFixed(2)}` },
          {
            label: 'Capability',
            value: `${results.capabilityPct.toFixed(1)}%`,
            status: results.capabilityPct >= 100 ? 'pass' : results.capabilityPct >= 94 ? 'warn' : 'fail',
          },
          { label: 'Efisiensi Termal', value: `${results.thermalEfficiencyPct.toFixed(1)}%` },
        ],
      },
      {
        id: 'an-cfd',
        num: '02',
        icon: Wind,
        titleId: 'Analisis CFD & Aerodinamika Fan',
        titleEn: 'CFD & Fan Aerodynamics Analysis',
        standard: 'Thermal Design Ch. 7 & 10',
        targetTab: 'cfd',
        targetLabelId: 'Buka CFD',
        targetLabelEn: 'Open CFD',
        formula: 'ΔP_total = ΔP_louver + ΔP_fill + ΔP_spray + ΔP_drift + ΔP_plenum − Regain_stack   |   V_tip = π·D·RPM / 60',
        summaryId:
          'Menganalisis distribusi aliran udara, besarnya kehilangan tekanan statis (pressure drop), efisiensi pemulihan tekanan fan stack, serta kecepatan ujung bilah.',
        summaryEn:
          'Evaluates airflow uniformity, component static pressure drops, stack velocity regain, and fan tip speed limits.',
        stepsId: [
          'Buka tab Analisis → CFD, periksa diagram batang komponen Pressure Drop untuk melihat hambatan terbesar (biasanya media fill basah).',
          'Amati kecepatan muka louver (V_louver), kecepatan muka fill (V_fill), dan kecepatan keluar stack (V_exit).',
          'Beralih ke tab CAD 3D lalu aktifkan kontur CFD Velocity + Streamlines untuk memeriksa aliran masuk yang merata di kedua sisi louver dan bebas pusaran mati.',
          'Pastikan nilai Static Regain positif dan kecepatan ujung bilah (tip speed) aman di bawah 61 m/s.',
        ],
        stepsEn: [
          'Open Analysis → CFD and inspect the Pressure Drop breakdown chart to locate the highest drag component (typically wet fill).',
          'Check louver face velocity (V_louver), fill face velocity (V_fill), and stack exit velocity (V_exit).',
          'Switch to 3D CAD with CFD Velocity contour + Streamlines to inspect balanced intake across both louver faces.',
          'Verify positive stack static regain and confirm fan tip speed stays safely below 61 m/s.',
        ],
        readTable: [
          {
            item: 'ΔP Statis Total',
            meaningId: 'Total hambatan udara yang harus dilawan kipas. Makin besar ΔP, makin tinggi daya listrik motor.',
            meaningEn: 'Total static resistance the fan must overcome; higher ΔP raises motor kW.',
            target: 'Rendah–sedang (seimbang dg fill)',
          },
          {
            item: 'Kecepatan Muka Fill (V_fill)',
            meaningId: 'Terlalu cepat memicu percikan air terbawa (drift/carry-over); terlalu lambat membuat kontak kurang efektif.',
            meaningEn: 'Too fast causes water carry-over; too slow reduces convective efficiency.',
            target: '1,5 – 3,5 m/s',
          },
          {
            item: 'Fan Stack H/D & Regain',
            meaningId: 'Rasio tinggi stack terhadap diameter fan dan pemulihan tekanan dinamis menjadi statis.',
            meaningEn: 'Stack height-to-diameter ratio and dynamic-to-static pressure recovery.',
            target: 'H/D 0,50 – 1,25',
          },
          {
            item: 'Tip Speed & Plume Rise',
            meaningId: 'Kecepatan ujung bilah menentukan bising/erosi; plume rise menunjukkan tinggi buangan uap lembap.',
            meaningEn: 'Blade tip speed drives noise & erosion; plume rise reflects exhaust lift.',
            target: 'Tip Speed ≤ 61 m/s',
          },
        ],
        fixId: 'Jika ΔP terlalu tinggi atau V_fill terlalu kencang: buka sudut louver (ke arah 30°–35°), pastikan fill bersih dari kerak, atau turunkan kecepatan VFD jika kapasitas termal masih berlebih.',
        fixEn: 'If ΔP or V_fill is excessive: open louvers toward 30°–35°, keep fill free of fouling, or trim VFD if thermal margin allows.',
        liveMetrics: [
          { label: 'Airflow', value: `${results.airflowM3s.toFixed(1)} m³/s` },
          { label: 'ΔP Statis', value: `${results.totalStaticPressurePa.toFixed(0)} Pa` },
          { label: 'V_fill', value: `${results.fillFaceVelocityMs.toFixed(2)} m/s`, status: results.fillFaceVelocityMs <= 3.8 ? 'pass' : 'warn' },
          { label: 'H/D Stack', value: results.thermalDesign.stackHeightRatio.toFixed(2), status: results.thermalDesign.stackHeightRatio >= 0.5 && results.thermalDesign.stackHeightRatio <= 1.25 ? 'pass' : 'warn' },
          { label: 'Tip Speed', value: `${results.tipSpeedMs.toFixed(1)} m/s`, status: results.tipSpeedMs <= 61 ? 'pass' : 'warn' },
        ],
      },
      {
        id: 'an-fea',
        num: '03',
        icon: ShieldCheck,
        titleId: 'Analisis FEA Struktur (Angin, Gempa & FRP)',
        titleEn: 'Structural FEA Analysis (Wind, Seismic & FRP)',
        standard: 'ASCE 7-22 · SNI 1727 · CTI STD-137',
        targetTab: 'fea',
        targetLabelId: 'Buka FEA',
        targetLabelEn: 'Open FEA',
        formula: 'Utilisasi = σ_VonMises / σ_izin × 100%   |   FoS = σ_izin / σ_VonMises ≥ Target',
        summaryId:
          'Memverifikasi kekuatan mekanik seluruh elemen struktur (kolom, panel casing FRP, dinding basin, dan bilah fan) terhadap beban operasi penuh, angin puncak, dan gempa.',
        summaryEn:
          'Checks structural safety of columns, FRP casing panels, basin walls, and fan blades under operating water weight, peak wind, and seismic loads.',
        stepsId: [
          'Masukkan kondisi terburuk lokasi pada panel parameter: kecepatan angin puncak (m/s), koefisien gempa (Ss), dan target FoS (umumnya 2,0×).',
          'Buka tab Analisis → FEA lalu tinjau setiap baris tabel pemeriksaan komponen — pastikan seluruhnya berstatus PASS.',
          'Identifikasi komponen dengan utilitas tertinggi atau FoS paling kecil (titik kritis pertama yang akan gagal bila beban naik).',
          'Beralih ke CAD 3D dengan kontur FEA Stress untuk memvisualisasikan area konsentrasi tegangan (warna kuning/merah).',
        ],
        stepsEn: [
          'Set worst-case site loads: peak wind speed (m/s), seismic coefficient (Ss), and target FoS (typically 2.0×).',
          'Open Analysis → FEA and check every component verification row — confirm all show PASS.',
          'Spot the component with highest utilization or lowest FoS (governing failure mode).',
          'Toggle FEA Stress contour in 3D CAD to inspect peak stress concentration zones (yellow/red).',
        ],
        readTable: [
          {
            item: 'Von Mises Stress (σ)',
            meaningId: 'Tegangan ekuivalen gabungan tarik, tekan, lentur, dan geser pada material.',
            meaningEn: 'Equivalent combined stress from tension, compression, bending, and shear.',
            target: 'σ < σ_izin material',
          },
          {
            item: 'Faktor Keamanan (FoS)',
            meaningId: 'Margin kekuatan antara batas izin material dan tegangan aktual. FoS 2,0× berarti mampu menahan 2 kali beban kerja.',
            meaningEn: 'Strength margin ratio; FoS 2.0× means 2× allowable headroom.',
            target: '≥ 2,0× (target proyek)',
          },
          {
            item: 'Tekuk Kolom Euler',
            meaningId: 'Bandingkan gaya aksial kolom terhadap beban kritis tekuk (P_cr) untuk memastikan rangka tidak melengkung.',
            meaningEn: 'Checks column axial load against Euler buckling critical load.',
            target: 'P_aktual ≪ P_cr',
          },
          {
            item: 'Lendutan Ujung Bilah',
            meaningId: 'Jika terlalu lentur saat beban puncak, bilah berisiko menyentuh dinding fan shroud.',
            meaningEn: 'Excess tip deflection risks contacting the fan shroud under peak load.',
            target: 'Aman di bawah clearance',
          },
        ],
        fixId: 'Jika FoS < target atau status WARN/FAIL: tebalkan panel FRP casing (≥ 8–12 mm), tambahkan X-bracing diagonal, tingkatkan spesifikasi profil kolom H.D.G.S., dan cek ulang beban pondasi.',
        fixEn: 'If FoS < target or WARN/FAIL: increase FRP casing thickness (≥ 8–12 mm), add X-bracing, upsize H.D.G.S. column sections, and verify foundation anchors.',
        liveMetrics: [
          { label: 'Angin / Gempa', value: `${params.windSpeedMs} m/s · ${params.seismicZone} g` },
          { label: 'Casing FRP', value: `${params.casingThicknessMm} mm`, status: params.casingThicknessMm >= 8 ? 'pass' : 'warn' },
          { label: 'Max Von Mises', value: `${results.maxVonMisesMpa.toFixed(1)} MPa` },
          { label: 'Min FoS', value: `${results.minFos.toFixed(2)}×`, status: results.minFos >= params.safetyFactorTarget ? 'pass' : 'fail' },
          { label: 'Momen Guling', value: `${results.overturningMomentKnm.toFixed(0)} kN·m` },
        ],
      },
      {
        id: 'an-noise',
        num: '04',
        icon: Volume2,
        titleId: 'Analisis Kebisingan (Akustik dBA)',
        titleEn: 'Acoustic Noise Analysis (dBA)',
        standard: 'ISO 9613-2 · KepmenLH 48/1996',
        targetTab: 'noise',
        targetLabelId: 'Buka Bising',
        targetLabelEn: 'Open Noise',
        formula: 'SPL(r) = L_w − 20·log₁₀(r) − 11 + DI − A_barrier   |   BPF = (N_bilah × RPM) / 60',
        summaryId:
          'Memetakan sumber kebisingan utama (kipas, percikan air, dan mekanis) pada spektrum oktaf serta memprediksi level bising (dBA) di titik pengamat sekitar.',
        summaryEn:
          'Breaks down fan, water-splash, and mechanical sound sources across octave bands and predicts dBA at surrounding receiver distances.',
        stepsId: [
          'Tentukan jarak pengamat kritis (batas pagar, gedung kantor, atau pemukiman terdekat) pada slider jarak.',
          'Buka tab Analisis → Bising dan lihat grafik spektrum pita oktaf (63 Hz – 8 kHz): frekuensi rendah (< 250 Hz) didominasi kipas/BPF, sedangkan frekuensi tinggi (> 1 kHz) didominasi percikan air.',
          'Cek kurva peluruhan terhadap jarak: di ruang terbuka, setiap jarak digandakan (2×) kebisingan turun sekitar −6 dB.',
          'Gunakan peta kontur Acoustic di CAD 3D dan diagram polar untuk mengarahkan sisi louver yang lebih senyap menjauh dari area sensitif.',
        ],
        stepsEn: [
          'Set receiver distance to the nearest critical point (property line, office, or residential facade).',
          'Open Analysis → Noise and read the 63 Hz–8 kHz octave spectrum: low bands (< 250 Hz) come from fan/BPF; high bands (> 1 kHz) come from water splash.',
          'Check distance attenuation: doubling distance in free field drops SPL by ~6 dB.',
          'Review the 3D Acoustic contour and polar pattern to orient quieter walls toward sensitive zones.',
        ],
        readTable: [
          {
            item: 'L_w vs SPL (dBA)',
            meaningId: 'L_w adalah kekuatan suara murni dari sumber (tetap), sedangkan SPL (Lp) adalah suara yang terdengar pada jarak r.',
            meaningEn: 'L_w is intrinsic source sound power; SPL (Lp) is heard level at distance r.',
            target: 'Sesuai baku mutu lokasi',
          },
          {
            item: 'Frekuensi Rendah (63–250 Hz)',
            meaningId: 'Nada dengung kipas yang sulit diredam dinding tipis dan paling mudah menembus kaca gedung.',
            meaningEn: 'Low-frequency fan hum that transmits easily through facades.',
            target: 'Turunkan RPM / tip speed',
          },
          {
            item: 'BPF (Blade Pass Frequency)',
            meaningId: 'Frekuensi impuls saat setiap bilah melewati tiang/beam plenum. Jika tinggi, terasa seperti bunyi "duk-duk".',
            meaningEn: 'Blade-pass tonal peak; excessive BPF causes noticeable pulsing.',
            target: 'Jauhkan bilah dari obstruksi',
          },
          {
            item: 'Atenuasi Barrier (dB)',
            meaningId: 'Reduksi tambahan dari dinding penghalang akustik atau acoustic louver di sisi intake.',
            meaningEn: 'Extra dB drop from acoustic barrier walls or intake louvers.',
            target: 'Tipikal 3 – 12 dB',
          },
        ],
        fixId: 'Jika SPL melewati ambang batas: turunkan VFD (paling efektif — tiap penurunan 10% RPM menekan bising fan ±2–3 dBA), kurangi pitch bilah, tambah jumlah bilah low-noise, atau tambahkan barrier akustik.',
        fixEn: 'If SPL exceeds limits: trim VFD speed first (~2–3 dBA drop per 10% RPM), reduce pitch, add low-noise blades, or fit acoustic louvers/barriers.',
        liveMetrics: [
          { label: 'L_w Total', value: `${results.totalSoundPowerDba.toFixed(1)} dBA` },
          { label: `SPL @ ${params.observerDistM}m`, value: `${results.splAtObserverDba.toFixed(1)} dBA`, status: results.noiseStatus === 'compliant' ? 'pass' : results.noiseStatus === 'caution' ? 'warn' : 'fail' },
          { label: 'SPL @ 1m / 50m', value: `${results.splAt1mDba.toFixed(1)} / ${results.splAt50mDba.toFixed(1)}` },
          { label: 'BPF Fan', value: `${results.bpfHz.toFixed(1)} Hz` },
          { label: 'Barrier', value: `${params.barrierAttenDb} dB` },
        ],
      },
      {
        id: 'an-curves',
        num: '05',
        icon: BarChart3,
        titleId: 'Cara Membaca Kurva Performa',
        titleEn: 'How to Read Performance Curves',
        standard: 'CTI ATC-105 · VFD Affinity Laws',
        targetTab: 'curves',
        targetLabelId: 'Buka Kurva',
        targetLabelEn: 'Open Curves',
        formula: 'Q_udara ∝ RPM¹   |   ΔP ∝ RPM²   |   Daya (kW) ∝ RPM³',
        summaryId:
          'Kurva Performa membantu memprediksi bagaimana menara bereaksi ketika cuaca berubah, debit air naik/turun, atau kecepatan kipas VFD diatur — sehingga Anda menemukan titik operasi paling hemat.',
        summaryEn:
          'Performance Curves predict tower behavior as ambient wet-bulb, flow rate, or VFD speed shifts — helping you locate the lowest-energy operating sweet spot.',
        stepsId: [
          'Kurva Termal (T_cold vs T_wb): tarik garis vertikal dari T_wb lokasi Anda ke kurva, lalu tarik horizontal ke sumbu Y untuk membaca suhu air dingin keluaran aktual.',
          'Kurva Hukum Afinitas VFD: bandingkan 3 kurva sekaligus — saat VFD turun ke 80%, debit udara hanya turun 20% (linier), tekanan turun 36% (kuadrat), tetapi daya listrik turun hampir 49% (pangkat tiga)!',
          'Kurva Sensitivitas Parameter: identifikasi garis paling curam — parameter itulah yang memberi dampak terbesar terhadap Capability dan T_cold saat diubah.',
          'Tentukan titik operasi terbaik (sweet spot): pilih % VFD terendah yang masih menjaga prediksi T_cold ≤ target desain dan SPL sesuai batas.',
        ],
        stepsEn: [
          'Thermal Curve (T_cold vs T_wb): trace upward from site T_wb to the curve, then left to read expected cold-water outlet temperature.',
          'VFD Affinity Curves: read all 3 curves together — at 80% VFD, airflow drops 20% (linear), static pressure drops 36% (squared), while fan power drops ~49% (cubed)!',
          'Sensitivity Curves: locate the steepest slope — that parameter has the strongest leverage on Capability and T_cold.',
          'Find the operating sweet spot: choose the lowest VFD % that still holds predicted T_cold ≤ target and SPL within limits.',
        ],
        readTable: [
          {
            item: 'Kurva T_cold vs T_wb',
            meaningId: 'Menunjukkan ketahanan performa saat musim panas/kelembapan tinggi (worst-case wet-bulb).',
            meaningEn: 'Shows cooling margin across hot/humid wet-bulb swings.',
            target: 'Tetap di bawah batas kondensor',
          },
          {
            item: 'Kurva VFD (Pangkat 3)',
            meaningId: 'Penurunan kecil pada RPM menghasilkan penghematan biaya listrik tahunan yang sangat besar.',
            meaningEn: 'Modest RPM trims deliver massive annual electricity savings.',
            target: 'Ideal 65% – 95% saat parsial',
          },
          {
            item: 'Kemiringan (Slope)',
            meaningId: 'Garis curam = sensitif (sedikit perubahan berdampak besar); garis landai = stabil/tidak banyak berubah.',
            meaningEn: 'Steep slope = high sensitivity; flat slope = stable response.',
            target: 'Fokus tuning di garis tercuram',
          },
          {
            item: 'Titik Perpotongan Desain',
            meaningId: 'Pertemuan antara kurva kapasitas menara dan garis target beban sistem.',
            meaningEn: 'Intersection between tower capability curve and required duty line.',
            target: 'Ada margin positif ≥ 5%',
          },
        ],
        fixId: 'Jika titik operasi pada beban normal sudah berada jauh di bawah batas T_cold target, aktifkan VFD setback (atau jalankan Recursive Problem Solver) agar kipas melambat dan biaya listrik tahunan turun drastis.',
        fixEn: 'When normal-load operation sits well below target T_cold, enable VFD setback (or run Recursive Problem Solver) to cut annual electricity cost.',
        liveMetrics: [
          { label: 'VFD Saat Ini', value: `${params.vfdPercent}%` },
          { label: 'Daya Motor', value: `${results.motorPowerKw.toFixed(1)} kW` },
          { label: 'Energi / Tahun', value: `${(results.annualEnergyKwh / 1000).toFixed(1)} MWh` },
          { label: 'Biaya Listrik/Thn', value: `$${Math.round(results.annualEnergyCostUsd).toLocaleString()}` },
          { label: 'CO₂ / Tahun', value: `${results.annualCo2Tons.toFixed(1)} t` },
        ],
      },
      {
        id: 'an-water-lsi',
        num: '06',
        icon: Droplets,
        titleId: 'Kualitas Air & Analisis Indeks LSI / RSI',
        titleEn: 'Water Quality & LSI / RSI Index Analysis',
        standard: 'JEA BMP · 40 CFR 403 · Langelier / Ryznar',
        targetTab: 'water',
        targetLabelId: 'Buka Air & BMP',
        targetLabelEn: 'Open Water',
        formula: 'LSI = pH_aktual − pH_s   |   RSI = 2·pH_s − pH_aktual',
        summaryId:
          'Memandu simulasi mendalam kualitas air makeup & sirkulasi untuk mendeteksi kecenderungan kerak (scaling), korosi, silika berlebih, serta kepatuhan efluen limbah.',
        summaryEn:
          'Guides deep water-chemistry simulation to assess scaling, corrosion, silica limits, and effluent compliance.',
        stepsId: [
          'Buka tab Air & Rumus → Air & BMP, lalu masukkan data hasil uji lab air makeup: Kalsium (Ca), Alkalinitas (M-Alk), TDS, pH, Sulfat, dan Silika (SiO₂).',
          'Periksa nilai LSI dan RSI setelah dikalikan Cycles of Concentration (CoC). Gunakan grafik batang LSI vs CoC untuk melihat pada siklus berapa kerak mulai muncul.',
          'Verifikasi tabel kepatuhan efluen (JEA BMP): pastikan inhibitor bebas molibdat (Mo), suhu blowdown, logam berat (Cu/Pb), TSS, COD, dan minyak/lemak berstatus PASS.',
          'Jika LSI > +1,2 (cenderung berkerak), aktifkan kontrol pH asam (H₂SO₄) atau turunkan CoC, lalu pantau ulang nilai LSI & pH efektif.',
        ],
        stepsEn: [
          'Open Water & Math → Water & BMP and enter lab makeup values: Calcium (Ca), M-Alkalinity, TDS, pH, Sulfate, and Silica (SiO₂).',
          'Review LSI and RSI after concentration by CoC. Use the LSI vs CoC bar chart to find when scaling onset begins.',
          'Check the effluent compliance table (JEA BMP): verify molybdate-free chemistry, blowdown temperature, Cu/Pb, TSS, COD, and SGT-HEM are PASS.',
          'If LSI > +1.2 (scaling risk), enable acid pH control or lower CoC, then re-check effective pH and LSI.',
        ],
        readTable: [
          {
            item: 'LSI < −0,5',
            meaningId: 'Air bersifat korosif (agresif melarutkan logam pipa, heat exchanger, dan baut).',
            meaningEn: 'Corrosive water tending to dissolve metallic piping and coils.',
            target: 'Hindari (naikkan pH / inhibitor)',
          },
          {
            item: 'LSI −0,5 s/d +1,2',
            meaningId: 'Zona seimbang/aman dengan proteksi lapisan tipis atau bantuan anti-scale ringan.',
            meaningEn: 'Balanced/controlled band with mild protective inhibitor support.',
            target: 'Target operasi (PASS)',
          },
          {
            item: 'LSI > +1,2 / +1,8',
            meaningId: 'Potensi kerak CaCO₃ tinggi (severe scale) yang menyumbat fill dan menurunkan perpindahan panas.',
            meaningEn: 'High CaCO₃ scaling risk fouling fill packs and condenser tubes.',
            target: 'Turunkan CoC / kontrol pH asam',
          },
          {
            item: 'RSI (Ryznar)',
            meaningId: '< 6,0 cenderung kerak · 6,0–7,0 seimbang · > 7,0 cenderung korosif.',
            meaningEn: '< 6.0 scaling · 6.0–7.0 balanced · > 7.0 corrosive.',
            target: 'Ideal 6,0 – 7,0',
          },
          {
            item: 'Silika (SiO₂)',
            meaningId: 'Kerak silika sangat keras dan sulit dibersihkan secara kimia bila menumpuk di air sirkulasi.',
            meaningEn: 'Silica scale is glass-hard and very difficult to remove chemically.',
            target: '≤ 150 ppm di basin',
          },
        ],
        fixId: 'Jika LSI tetap tinggi walau kontrol pH aktif: batasi CoC (mis. dari 6× ke 4×), gunakan dispersan anti-scale dosis presisi, atau pertimbangkan softener/RO untuk air makeup keras.',
        fixEn: 'If LSI remains high with acid control on: cap CoC (e.g., 6× → 4×), apply controlled scale dispersant, or add makeup softening/RO.',
        liveMetrics: [
          {
            label: 'LSI Aktual',
            value: `${results.waterQuality.lsi >= 0 ? '+' : ''}${results.waterQuality.lsi.toFixed(2)}`,
            status: results.waterQuality.lsi >= -0.5 && results.waterQuality.lsi <= 1.2 ? 'pass' : results.waterQuality.lsi > 1.8 ? 'fail' : 'warn',
          },
          { label: 'RSI Aktual', value: results.waterQuality.rsi.toFixed(2) },
          { label: 'pH Efektif', value: results.waterQuality.effectivePh.toFixed(2) },
          { label: 'Silika Sirkulasi', value: `${results.waterQuality.silicaPpm.toFixed(0)} ppm`, status: results.waterQuality.silicaPpm <= 150 ? 'pass' : 'warn' },
          {
            label: 'Status BMP',
            value: results.waterQuality.overallCompliant ? 'PASS' : 'CEK',
            status: results.waterQuality.overallCompliant ? 'pass' : 'fail',
          },
        ],
      },
      {
        id: 'an-coc-balance',
        num: '07',
        icon: Waves,
        titleId: 'Simulasi CoC & Membaca Neraca Air (Water Balance)',
        titleEn: 'CoC Simulation & Reading the Water Balance',
        standard: 'JEA BMP (p. 9) · CTI Water Balance',
        targetTab: 'water',
        targetLabelId: 'Cek Grafik CoC',
        targetLabelEn: 'Check CoC',
        formula: 'CoC = M / B = TDS_basin / TDS_makeup   |   B = E / (CoC − 1)   |   M = E + B + D',
        summaryId:
          'Menjelaskan cara mensimulasikan Cycles of Concentration (CoC) dan membaca keseimbangan Evaporasi (E), Blowdown (B), Drift (D), serta Makeup (M) agar hemat air namun tetap bebas kerak.',
        summaryEn:
          'Explains how to simulate Cycles of Concentration (CoC) and read Evaporation (E), Blowdown (B), Drift (D), and Makeup (M) to conserve water safely.',
        stepsId: [
          'Pahami arti CoC: jika CoC = 4,0×, mineral di air basin terkonsentrasi 4 kali lebih pekat daripada air makeup karena hanya air murni yang menguap.',
          'Buka grafik Makeup & Blowdown vs CoC pada tab Air & BMP. Amati penurunan tajam kebutuhan makeup saat CoC naik dari 2× ke 4×–5×.',
          'Perhatikan titik jenuh (diminishing returns): menaikkan CoC dari 5× ke 8× hanya menghemat sedikit air tambahan tetapi melipatgandakan risiko kerak, korosi, dan silika.',
          'Cocokkan rasio konsentrasi aktual (CR = B/M) di lapangan menggunakan pembacaan konduktivitas air makeup vs air basin secara berkala.',
        ],
        stepsEn: [
          'Understand CoC: at CoC = 4.0×, dissolved solids in the basin are 4× more concentrated than makeup because only pure water evaporates.',
          'Read the Makeup & Blowdown vs CoC chart under Water & BMP: notice the steep water savings moving from 2× to 4×–5×.',
          'Spot diminishing returns: pushing CoC from 5× to 8× saves very little extra water while sharply increasing scaling, corrosion, and silica risk.',
          'Verify actual concentration ratio (CR = B/M) on site by comparing makeup vs basin conductivity.',
        ],
        readTable: [
          {
            item: 'Evaporasi (E)',
            meaningId: 'Air murni yang menguap untuk membuang panas (sekitar 0,8% per 5,5°C / 10°F Range). Tidak berubah oleh CoC.',
            meaningEn: 'Pure water vaporized to reject heat (~0.8% per 10°F Range); independent of CoC.',
            target: 'Tetap per beban panas Q',
          },
          {
            item: 'Blowdown (B)',
            meaningId: 'Air pekat yang dibuang agar mineral tidak melampaui batas. Makin tinggi CoC, makin kecil B.',
            meaningEn: 'Concentrated bleed water discharged to control TDS; shrinks as CoC rises.',
            target: 'Turun tajam pada CoC 3–5×',
          },
          {
            item: 'Drift (D)',
            meaningId: 'Tetesan air halus yang terbawa aliran udara keluar stack. Dijaga sangat kecil oleh drift eliminator.',
            meaningEn: 'Entrained water droplets exiting the stack, controlled by drift eliminators.',
            target: '≤ 0,001% – 0,005% debit',
          },
          {
            item: 'Makeup (M)',
            meaningId: 'Total air segar pengganti (E + B + D) yang harus disediakan pompa/sumber air bersih.',
            meaningEn: 'Total fresh supply water needed (E + B + D).',
            target: 'Minimalisasi aman di CoC 4–5×',
          },
        ],
        fixId: 'Jika tagihan air dan limbah terlalu tinggi: naikkan CoC dari 2–3× ke 4–5× sambil memantau LSI & silika. Bila terjadi kebocoran tersembunyi, CoC aktual di lapangan akan turun di bawah target walau valve blowdown tertutup.',
        fixEn: 'To lower water/sewer cost, raise CoC from 2–3× to 4–5× while monitoring LSI and silica. Unexplained drops in actual CoC often indicate hidden basin leaks.',
        liveMetrics: [
          { label: 'CoC / CR (B/M)', value: `${results.waterQuality.cocActual.toFixed(1)}× / ${results.waterQuality.concentrationRatioCr.toFixed(2)}` },
          { label: 'Evaporasi (E)', value: `${results.evaporationM3h.toFixed(2)} m³/h` },
          { label: 'Blowdown (B)', value: `${results.blowdownM3h.toFixed(2)} m³/h` },
          { label: 'Makeup (M)', value: `${results.makeupM3h.toFixed(2)} m³/h` },
          { label: 'Hemat vs 2× CoC', value: `${results.waterQuality.waterSavedVs2CycPct.toFixed(1)}%` },
        ],
      },
      {
        id: 'an-biocide-antiscale',
        num: '08',
        icon: FlaskConical,
        titleId: 'Program Anti-Biofilm (Biosida & Slug) & Anti-Scale',
        titleEn: 'Anti-Biofilm (Biocide / Slug) & Anti-Scale Program',
        standard: 'ASHRAE 188 · CTI WTB-148 · JEA BMP',
        targetTab: 'water',
        targetLabelId: 'Atur Program Kimia',
        targetLabelEn: 'Set Chemistry',
        formula: 'Frekuensi Slug / Minggu = Jumlah dosis kejut (shock dose) biosida dalam 7 hari',
        summaryId:
          'Menjelaskan cara memilih, membaca, dan mengendalikan dosis anti-biofilm (biosida oksidator vs non-oksidator), frekuensi slug mingguan, penguncian blowdown, serta pencegahan overdosis anti-scale dan biosida.',
        summaryEn:
          'Covers selecting and tuning oxidizing vs non-oxidizing biocides, weekly slug frequency, blowdown lockout, and avoiding anti-scale or biocide overdosing.',
        stepsId: [
          'Pilih program biosida pada tab Air & BMP (Klorin, Bromin, Isothiazolin, Ozon, atau Quat) sesuai distrik regulasi limbah dan risiko biofilm.',
          'Gunakan dosis kontinyu rendah untuk oksidator (klorin/bromin), dan dosis kejut (slug) berkala (umumnya 1–2×/minggu) untuk non-oksidator agar bakteri tidak kebal.',
          'WAJIB aktifkan blowdown lockout (tutup valve blowdown otomatis sementara) selama masa kontak slug biosida (biasanya 2–4 jam) agar bahan kimia tidak terbuang sia-sia ke saluran limbah.',
          'Pantau sisa klorin/biosida, ATP/dipslide biofilm, dan laju dosis anti-scale secara rutin (jangan hanya mengandalkan timer tanpa verifikasi konduktivitas).',
        ],
        stepsEn: [
          'Select the biocide program in Water & BMP (Chlorine, Bromine, Isothiazolin, Ozone, or Quat) matching discharge regulations and biofouling risk.',
          'Maintain low continuous residuals for oxidizers (chlorine/bromine), and periodic slug doses (typically 1–2×/week) for non-oxidizers to prevent resistance.',
          'ALWAYS lock out automatic blowdown during non-oxidizing slug contact time (typically 2–4 hours) to preserve efficacy and avoid discharge violations.',
          'Verify residual biocide, dipslide/ATP biofilm counts, and anti-scale feed rates — never run blind timers without conductivity feedback.',
        ],
        readTable: [
          {
            item: 'Frekuensi Slug / Minggu',
            meaningId: 'Berapa kali dosis kejut (konsentrasi tinggi dalam waktu singkat) diinjeksikan per minggu untuk menembus lapisan lendir/biofilm dan mengendalikan Legionella.',
            meaningEn: 'Number of short high-concentration shock doses per week to penetrate biofilm and control Legionella.',
            target: 'Tipikal 1 – 2× / minggu',
          },
          {
            item: 'Dampak Overdosis Biosida',
            meaningId: 'Memicu korosi logam (tembaga/baja), merusak material FRP/karet seal, menimbulkan bau/busa tajam, dan gagal uji toksisitas air limbah.',
            meaningEn: 'Causes metal corrosion, seal/FRP degradation, harsh odor/foaming, and effluent toxicity failure.',
            target: 'Jaga di rentang residu izin',
          },
          {
            item: 'Dampak Overdosis Anti-Scale',
            meaningId: 'Memicu endapan baru (mis. fosfat/kalsium fosfat), busa berlebih, biaya kimia bengkak, dan melanggar batas fosfat/COD limbah.',
            meaningEn: 'Triggers secondary precipitates (e.g., calcium phosphate), foaming, high chemical cost, and COD/P discharge excess.',
            target: 'Umpan proporsional makeup',
          },
          {
            item: 'Penanganan Overdosis',
            meaningId: 'Hentikan pompa dosing segera → lakukan blowdown & pengenceran terkontrol → uji ulang pH/residu/fosfat → netralisasi (mis. bisulfit utk klorin berlebih) sebelum dibuang.',
            meaningEn: 'Stop dosing pump → controlled bleed & dilution → re-test pH/residual/phosphate → dechlorinate/neutralize before sewer discharge.',
            target: 'Uji & catat log insiden',
          },
        ],
        fixId: 'Jika biofilm atau lumut tetap tumbuh walau slug rutin: berselang-seling dua jenis biosida non-oksidator (rotasi), tambahkan biodispersan, bersihkan lumpur di basin (dead zone), dan kurangi paparan sinar matahari langsung pada area basah.',
        fixEn: 'If biofilm persists despite regular slugs: alternate two non-oxidizing biocides, add a biodispersant, flush stagnant basin sludge, and shade sunlit wetted surfaces.',
        liveMetrics: [
          { label: 'Program Biosida', value: params.biocideProgram.toUpperCase() },
          {
            label: 'Inhibitor Molybdate',
            value: params.useMolybdate ? 'AKTIF (LARANGAN)' : 'OFF (Aman)',
            status: params.useMolybdate ? 'fail' : 'pass',
          },
          {
            label: 'Kontrol pH Asam',
            value: params.useAcidControl ? `ON (${params.targetPhAcid})` : 'OFF',
            status: params.useAcidControl ? 'pass' : 'warn',
          },
          { label: 'Distrik JEA', value: `Distrik ${params.jeaDistrict}` },
          { label: 'CoC Operasi', value: `${params.cyclesOfConc.toFixed(1)}×` },
        ],
      },
      {
        id: 'an-params',
        num: '09',
        icon: SlidersHorizontal,
        titleId: 'Cara Membaca Parameter Simulasi & Dampak Silangnya',
        titleEn: 'Reading Simulation Parameters & Cross-Physics Effects',
        standard: 'CoolWorks Live Coupled Solver · SI / MMGS',
        targetTab: 'cad',
        targetLabelId: 'Buka Inspector CAD',
        targetLabelEn: 'Open CAD Inspector',
        formula: '1 Perubahan Input → Hitung Ulang Termo + CFD + FEA + Akustik + Air secara Real-Time',
        summaryId:
          'Memandu cara membaca 5 kelompok parameter di panel kanan CAD 3D (Geometri, Termo, FEA, CFD, Akustik), preset skenario uji, serta bilah status ringkasan di bawah layar.',
        summaryEn:
          'Explains the 5 right-inspector parameter groups (Geometry, Thermo, FEA, CFD, Acoustic), operating scenario presets, and the bottom status bar.',
        stepsId: [
          'Buka Desain → CAD 3D lalu buka panel Parameter (kanan pada desktop, tombol Parameter pada mobile).',
          'Pilih skenario cepat untuk simulasi ekstrem: Standard (normal), Peak (beban puncak), Summer (T_wb tinggi), Eco (hemat listrik), atau Fan Trip (kipas mati/draft alami).',
          'Pahami arah hubungan fisika setiap slider sebelum mengubahnya — ubah SATU parameter utama pada satu waktu agar dampak perubahannya mudah dibaca.',
          'Pantau bilah status di bagian bawah desktop untuk membaca ringkasan cepat: Q (MW), R (Range), A (Approach), L/G, η (efisiensi), daya (kW), dan bising (dBA).',
        ],
        stepsEn: [
          'Open Design → 3D CAD and expand the Parameters inspector (right sidebar on desktop, Parameters drawer on mobile).',
          'Use scenario presets for quick stress tests: Standard, Peak, Summer (high T_wb), Eco (energy saving), or Fan Trip (natural draft).',
          'Change ONE major slider at a time so cross-physics cause and effect stay clear.',
          'Read the bottom status bar for instant live telemetry: Q (MW), R (Range), A (Approach), L/G, η (efficiency), kW, and dBA.',
        ],
        readTable: [
          {
            item: 'Geometri (W, H, Fill, Fan)',
            meaningId: 'Menentukan ukuran fisik 3D, cakupan fan (A_fan/A_cell), luas penampang udara, dan massa kering/operasi.',
            meaningEn: 'Sets physical 3D size, fan coverage ratio, air face area, and dry/operating mass.',
            target: 'Selaras dg Katalog XF',
          },
          {
            item: 'Termo (Flow, T_hot, T_wb, CoC)',
            meaningId: 'Mengatur beban panas Q, kebutuhan KaV/L, laju penguapan (E), blowdown (B), makeup (M), dan risiko kerak (LSI).',
            meaningEn: 'Drives heat duty Q, KaV/L demand, evaporation, blowdown, makeup, and LSI.',
            target: 'Sesuai kondisi lokasi',
          },
          {
            item: 'CFD & Fan (VFD %, Pitch, Louver)',
            meaningId: 'Menaikkan VFD/pitch → Airflow & Capability naik, tetapi ΔP (∝ RPM²), Daya kW (∝ RPM³), dan dBA ikut naik.',
            meaningEn: 'Higher VFD/pitch boosts airflow & capability, while raising ΔP (RPM²), kW (RPM³), and dBA.',
            target: 'VFD ideal 65% – 95%',
          },
          {
            item: 'FEA & Akustik (Angin, Ss, Jarak)',
            meaningId: 'Mengatur beban ekstrem angin/gempa, ketebalan FRP (mm), jarak pengamat bising (m), dan peredam barrier (dB).',
            meaningEn: 'Controls wind/seismic loads, FRP wall thickness, receiver distance, and acoustic barrier attenuation.',
            target: 'FoS ≥ 2,0× · SPL patuh',
          },
        ],
        fixId: 'Jika terlalu banyak slider berubah dan hasil membingungkan, gunakan tombol Reset REV A di Katalog atau Gambar 2D untuk kembali ke kondisi baseline yang sudah optimal.',
        fixEn: 'If multiple edits muddy comparisons, use Reset REV A in the Catalog or 2D Drawing sheet to return to the verified optimal baseline.',
        liveMetrics: [
          { label: 'Beban Q', value: `${(results.heatDutyKw / 1000).toFixed(2)} MW` },
          { label: 'Range / App.', value: `${results.rangeC.toFixed(1)} / ${results.approachC.toFixed(1)} °C` },
          { label: 'VFD / Pitch', value: `${params.vfdPercent}% / ${params.bladePitchDeg.toFixed(1)}°` },
          { label: 'Tebal FRP / FoS', value: `${params.casingThicknessMm} mm / ${results.minFos.toFixed(1)}×`, status: results.minFos >= params.safetyFactorTarget ? 'pass' : 'fail' },
          { label: 'Daya / SPL', value: `${results.motorPowerKw.toFixed(1)} kW / ${results.splAtObserverDba.toFixed(1)} dBA` },
        ],
      },
      {
        id: 'an-formulas-calc',
        num: '10',
        icon: Calculator,
        titleId: 'Cara Membaca Rumus Persamaan & Menggunakan Kalkulator',
        titleEn: 'Reading Equations & Using the Integrated Calculator',
        standard: 'KaTeX LaTeX/MathML · Kalkulator Dua Arah',
        targetTab: 'formulas',
        targetLabelId: 'Buka Rumus & Kalk',
        targetLabelEn: 'Open Formulas',
        formula: 'Q_kW = (L_m3h / 3600) × ρ × 4,184 × R   |   P_vfd = P_ref × (VFD_baru / VFD_lama)³',
        summaryId:
          'Memandu cara membaca notasi persamaan LaTeX beserta simbol/satuannya, cara menghitung manual dengan contoh angka unit aktif, dan cara memakai Kalkulator dua arah (Manual ↔ Simulasi 3D).',
        summaryEn:
          'Explains how to read KaTeX engineering equations, symbols, and units, walk through a live calculation example, and use the bidirectional Manual ↔ 3D calculator.',
        stepsId: [
          'Buka Air & Rumus → Rumus & Kalk. Gunakan filter kategori (Semua, Termo, CFD, FEA, Noise, Air) untuk menemukan persamaan yang dibutuhkan.',
          'Baca setiap kartu rumus dari atas ke bawah: (1) Judul & standar rujukan, (2) Bentuk persamaan matematis, (3) Daftar arti simbol beserta satuan SI (°C, m³/h, kW, Pa, MPa, dBA), dan (4) Nilai hasil hitung langsung dari model aktif.',
          'Untuk uji hitung cepat di Kalkulator: klik tombol "Sync dari Simulasi" terlebih dahulu agar seluruh kolom input sama dengan model saat ini.',
          'Ubah angka input (Debit, T_hot, T_cold, T_wb, T_db, CoC, VFD %, Jarak) dan amati hasil hitung seketika tanpa langsung mengubah model 3D.',
          'Jika angka sudah sesuai, klik "Terapkan ke Simulasi" — perubahan otomatis diterapkan ke CAD 3D, Katalog XF, Gambar 2D, dan tercatat sebagai revisi baru (REV B, REV C…).',
        ],
        stepsEn: [
          'Open Water & Math → Formulas and filter by discipline (All, Thermo, CFD, FEA, Noise, Water).',
          'Read each equation card top-to-bottom: (1) Title & reference code, (2) LaTeX formula, (3) Symbol definitions with SI units (°C, m³/h, kW, Pa, MPa, dBA), and (4) Live value computed from the active tower.',
          'For rapid sizing in the Calculator, click "Sync from Sim" first to pull current model values.',
          'Adjust inputs (Flow, T_hot, T_cold, T_wb, T_db, CoC, VFD %, Distance) to test what-if numbers safely before touching the 3D model.',
          'When satisfied, click "Apply to Sim" — values push to 3D CAD, Catalog, 2D Drawings, and log a new revision (REV B, REV C…).',
        ],
        readTable: [
          {
            item: `Contoh 1: Beban Panas Q`,
            meaningId: `(${params.waterFlowM3h.toFixed(0)} / 3600) × ${results.waterDensity.toFixed(1)} × 4,184 × ${results.rangeC.toFixed(2)} = ${results.heatDutyKw.toFixed(0)} kW`,
            meaningEn: `(${params.waterFlowM3h.toFixed(0)} / 3600) × ${results.waterDensity.toFixed(1)} × 4.184 × ${results.rangeC.toFixed(2)} = ${results.heatDutyKw.toFixed(0)} kW`,
            target: `${(results.heatDutyKw / 1000).toFixed(2)} MW / ${results.heatDutyRt.toFixed(0)} RT`,
          },
          {
            item: 'Contoh 2: Blowdown (B)',
            meaningId: `B ≈ E / (CoC − 1) = ${results.evaporationM3h.toFixed(2)} / (${params.cyclesOfConc.toFixed(1)} − 1) ≈ ${(results.evaporationM3h / Math.max(0.5, params.cyclesOfConc - 1)).toFixed(2)} m³/h (dikurangi drift)`,
            meaningEn: `B ≈ E / (CoC − 1) = ${results.evaporationM3h.toFixed(2)} / (${params.cyclesOfConc.toFixed(1)} − 1) ≈ ${(results.evaporationM3h / Math.max(0.5, params.cyclesOfConc - 1)).toFixed(2)} m³/h (minus drift)`,
            target: `Aktual ${results.blowdownM3h.toFixed(2)} m³/h`,
          },
          {
            item: 'Contoh 3: Hukum Pangkat 3 VFD',
            meaningId: `Bila VFD diturunkan ke 80% dari 100%: daya menjadi (0,8)³ = 0,512 (turun ±48,8%)`,
            meaningEn: `Trimming VFD from 100% to 80%: power drops to (0.8)³ = 0.512 (−48.8%)`,
            target: `Kini ${params.vfdPercent}% → ${results.motorPowerKw.toFixed(1)} kW`,
          },
          {
            item: 'Notasi Umum (Σ, ∫, Δ, ∝)',
            meaningId: 'Σ = jumlah total · ∫ = integral (luas kurva) · Δ = selisih (masuk − keluar) · ∝ = berbanding lurus / pangkat.',
            meaningEn: 'Σ = sum · ∫ = integral (area under curve) · Δ = difference · ∝ = proportional to.',
            target: 'Gunakan satuan SI konsisten',
          },
        ],
        fixId: 'Selalu cek satuan sebelum menghitung manual (m³/h dibagi 3600 agar menjadi m³/s, suhu °C untuk ΔT, dan pastikan T_db ≥ T_wb + 1°C). Jika tombol Apply ditekan, riwayat revisi otomatis mencatat perubahannya.',
        fixEn: 'Always check units before hand calculations (divide m³/h by 3600 to get m³/s, keep T_db ≥ T_wb + 1°C). Applying from the calculator automatically logs a design revision.',
        liveMetrics: [
          { label: 'L (m³/h → kg/s)', value: `${params.waterFlowM3h} → ${results.massWaterKgS.toFixed(1)}` },
          { label: 'Q Aktual', value: `${(results.heatDutyKw / 1000).toFixed(2)} MW` },
          { label: 'KaV/L Ada', value: results.kaVLAvailable.toFixed(2) },
          { label: 'Makeup (M)', value: `${results.makeupM3h.toFixed(2)} m³/h` },
          { label: 'SPL @ Jarak', value: `${results.splAtObserverDba.toFixed(1)} dBA` },
        ],
      },
    ],
    [params, results],
  );

  const completed = guides.filter((g) => checks[g.id]).length;
  const pct = Math.round((completed / guides.length) * 100);

  const toggle = (id: string) => {
    setChecks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleExportCsv = () => {
    const esc = (s: string) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const rows = [
      [esc('NO'), esc('ANALYSIS'), esc('STANDARD'), esc('FORMULA'), esc('DONE'), esc('LIVE_METRICS')].join(','),
      ...guides.map((g) =>
        [
          esc(g.num),
          esc(isId ? g.titleId : g.titleEn),
          esc(g.standard),
          esc(g.formula),
          esc(checks[g.id] ? 'YES' : 'NO'),
          esc(g.liveMetrics.map((m) => `${m.label}: ${m.value}`).join(' | ')),
        ].join(','),
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CoolWorks_Analysis_Manual_${params.seriesModelId ?? 'XF'}_${activeRevCode.replace(/\s+/g, '')}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-3">
      {/* Quick Jump Bar + Progress */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          {guides.map((g) => {
            const done = Boolean(checks[g.id]);
            return (
              <a
                key={g.id}
                href={`#${g.id}`}
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-semibold transition-colors ${
                  done
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-400 hover:bg-sky-50'
                }`}
              >
                <span className="font-mono">{g.num}</span>
                <span className="hidden sm:inline">{g.targetLabelEn.replace('Open ', '')}</span>
              </a>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-700">
            <Activity className="h-3.5 w-3.5 text-sky-700" />
            {completed}/{guides.length} ({pct}%)
          </span>
          {completed > 0 && (
            <button
              type="button"
              onClick={() => setChecks({})}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-3 w-3" />
            CSV
          </button>
        </div>
      </div>

      {/* 5 Analysis Guide Cards */}
      {guides.map((g) => {
        const Icon = g.icon;
        const done = Boolean(checks[g.id]);
        return (
          <section
            id={g.id}
            key={g.id}
            className={`scroll-mt-4 rounded-xl border bg-white p-4 sm:p-5 ${
              done ? 'border-emerald-200/90' : 'border-slate-200'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <button
                  type="button"
                  onClick={() => toggle(g.id)}
                  className="no-print mt-0.5 shrink-0 text-slate-400 hover:text-emerald-600"
                  aria-label={done ? 'Uncheck analysis guide' : 'Mark analysis guide done'}
                >
                  {done ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <Circle className="h-5 w-5" />
                  )}
                </button>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Icon className="h-3.5 w-3.5 text-sky-700" />
                    <span className="font-mono text-[11px] font-bold text-sky-700">
                      {isId ? `ANALISIS ${g.num}` : `ANALYSIS ${g.num}`}
                    </span>
                    <span className="font-mono text-[10.5px] text-slate-500">{g.standard}</span>
                  </div>
                  <h2 className="mt-0.5 text-sm font-bold text-slate-900 sm:text-base">
                    {isId ? g.titleId : g.titleEn}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {isId ? g.summaryId : g.summaryEn}
                  </p>
                </div>
              </div>

              {onJumpTab && (
                <button
                  type="button"
                  onClick={() => onJumpTab(g.targetTab)}
                  className="no-print inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 hover:border-sky-300 hover:bg-sky-50"
                >
                  {isId ? g.targetLabelId : g.targetLabelEn}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Key Formula */}
            <div className="mt-3 overflow-x-auto rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-[11px] text-slate-800">
              {g.formula}
            </div>

            {/* Live Values Strip */}
            <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
              {g.liveMetrics.map((m) => (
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

            {/* How to run analysis */}
            <div className="mt-3">
              <div className="text-[11px] font-bold tracking-wide text-slate-900 uppercase">
                {isId ? 'Cara Melakukan Analisis' : 'How to Perform the Analysis'}
              </div>
              <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-slate-700">
                {(isId ? g.stepsId : g.stepsEn).map((st) => (
                  <li key={st}>{st}</li>
                ))}
              </ol>
            </div>

            {/* How to read results & curves table */}
            <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[520px] border-collapse text-left text-[11.5px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-1.5 font-semibold">{isId ? 'Parameter / Kurva' : 'Parameter / Curve'}</th>
                    <th className="px-3 py-1.5 font-semibold">{isId ? 'Cara Membaca & Artinya' : 'Interpretation'}</th>
                    <th className="px-3 py-1.5 font-semibold">{isId ? 'Acuan / Target' : 'Target'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {g.readTable.map((row) => (
                    <tr key={row.item}>
                      <td className="px-3 py-1.5 font-semibold text-slate-900 whitespace-nowrap">{row.item}</td>
                      <td className="px-3 py-1.5">{isId ? row.meaningId : row.meaningEn}</td>
                      <td className="px-3 py-1.5 font-mono text-[10.5px] font-semibold text-sky-800 whitespace-nowrap">
                        {row.target}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Troubleshooting / corrective action */}
            <div className="mt-3 rounded-md border border-sky-200/80 bg-sky-50/60 px-3 py-2 text-[11.5px] text-sky-950">
              <strong>{isId ? 'Jika Hasil Tidak Memenuhi:' : 'Corrective Action:'}</strong>{' '}
              {isId ? g.fixId : g.fixEn}
            </div>
          </section>
        );
      })}
    </div>
  );
}
