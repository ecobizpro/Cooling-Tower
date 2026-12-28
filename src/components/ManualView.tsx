import type { Lang } from '../types/engineering';

interface ManualViewProps {
  lang: Lang;
}

export function ManualView({ lang }: ManualViewProps) {
  const isId = lang === 'id';

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            {isId
              ? 'Panduan Pengguna WebApp & Manual Teknik Cooling Tower Series XF'
              : 'WebApp User Guide & Series XF Cooling Tower Engineering Manual'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {isId
              ? 'Dokumentasi lengkap navigasi CAD 3D, metodologi komputasi termodinamika, FEA, CFD, akustik, ekspor laporan PDF, penggunaan offline HTML mandiri, serta checklist operasi & pemeliharaan industri.'
              : 'Complete guide to 3D CAD controls, thermodynamic/FEA/CFD/acoustic computation methodology, PDF dossier export, standalone offline HTML usage, and industrial O&M checklist.'}
          </p>
          <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-medium text-slate-700">
            {isId
              ? 'Rentang Katalog Aktif Series XF: XF-100 hingga XF-1500 (1–5 sel) · Debit 78–1.170 m³/h (1.300–19.500 LPM) · Lebar 3,5–4,2 m · Tinggi total 3,70–4,26 m · Diameter fan 1,3–2,0 m · Motor 2–10 HP/sel · Unit default: XF-250.'
              : 'Active Series XF Catalog Range: XF-100 to XF-1500 (1–5 cells) · Flow 78–1,170 m³/h (1,300–19,500 LPM) · Width 3.5–4.2 m · Total height 3.70–4.26 m · Fan Ø 1.3–2.0 m · Motor 2–10 HP/cell · Default unit: XF-250.'}
          </div>
        </div>

        {/* 1. Quick Start & 3D Controls */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="text-base font-bold text-slate-900">
            {isId ? '1. Kontrol CAD 3D' : '1. 3D CAD Controls'}
          </h3>
          <div className="grid grid-cols-1 gap-3 text-xs text-slate-700 sm:grid-cols-2">
            <div className="rounded-md bg-slate-50 p-3 space-y-1">
              <div className="font-semibold text-slate-900">{isId ? 'Navigasi Viewport' : 'Viewport Navigation'}</div>
              <p>{isId ? 'Drag kiri: putar orbit 360° · Scroll / Pinch: zoom · Drag kanan / 2 jari: geser (pan).' : 'Left drag: 360° orbit · Scroll / Pinch: zoom · Right drag / 2 fingers: pan.'}</p>
              <p>{isId ? 'Gunakan tombol Isometrik, Depan, Samping, Atas, atau Fokus Fan untuk transisi kamera halus.' : 'Use Isometric, Front, Side, Top, or Fan Focus presets for smooth camera transitions.'}</p>
            </div>
            <div className="rounded-md bg-slate-50 p-3 space-y-1">
              <div className="font-semibold text-slate-900">{isId ? 'Inspeksi Komponen & Potongan' : 'Part Inspection & Sectioning'}</div>
              <p>{isId ? 'Klik komponen di model 3D atau pohon desain kiri untuk menyorot & membaca spesifikasi material.' : 'Click any part in the 3D view or left assembly tree to highlight and inspect specs.'}</p>
              <p>{isId ? 'Gunakan Explode (0–100%), Cutaway (Half/Quarter), atau Section View untuk membuka struktur dalam menara.' : 'Use Explode (0–100%), Cutaway (Half/Quarter), or Section View to inspect internal assemblies.'}</p>
            </div>
            <div className="rounded-md bg-slate-50 p-3 space-y-1">
              <div className="font-semibold text-slate-900">{isId ? 'Mode Kontur & Tema Viewport' : 'Contour & Viewport Theme'}</div>
              <p>{isId ? 'Pilih CAD Metallic, CFD Velocity, Thermal (°C), FEA Stress (MPa), atau Acoustic (dBA) untuk memetakan simulasi aktif, serta tombol Mode Gelap / Mode Terang (tersimpan otomatis) agar efek uap & air lebih kontras.' : 'Switch between CAD Metallic, CFD Velocity, Thermal (°C), FEA Stress (MPa), or Acoustic (dBA) contours, and toggle Dark Mode / Light Mode (auto-saved) for clear steam & droplet contrast.'}</p>
            </div>
            <div className="rounded-md bg-slate-50 p-3 space-y-1">
              <div className="font-semibold text-slate-900">{isId ? 'Mode Perangkat Mobile' : 'Mobile Touch Mode'}</div>
              <p>{isId ? 'Pada layar kecil, panel Komponen & Parameter tersedia sebagai drawer geser agar viewport 3D tetap lega.' : 'On mobile screens, the Parts tree and Parameters inspector open as slide-over drawers to keep the 3D viewport unobstructed.'}</p>
            </div>
          </div>
        </section>

        {/* 2. Integrated Multiphysics Methodology */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="text-base font-bold text-slate-900">
            {isId ? '2. Metodologi Simulasi Terintegrasi' : '2. Integrated Simulation Methodology'}
          </h3>
          <ul className="space-y-2 text-xs text-slate-700 list-disc pl-5">
            <li>
              <strong>{isId ? 'Termodinamika (Merkel / CTI ATC-105):' : 'Thermodynamics (Merkel / CTI ATC-105):'}</strong>{' '}
              {isId
                ? 'Menyelesaikan persamaan integral KaV/L dengan kuadratur Chebyshev 4-titik menggunakan sifat psikrometrik Buck/Tetens dan menghitung prediksi suhu air dingin secara biseksi.'
                : 'Solves the KaV/L integral via 4-point Chebyshev quadrature using Buck/Tetens psychrometrics and bisection for outlet cold-water prediction.'}
            </li>
            <li>
              <strong>{isId ? 'Analisis Elemen Hingga (FEA Struktural):' : 'Finite Element Analysis (Structural FEA):'}</strong>{' '}
              {isId
                ? 'Memeriksa beban angin lateral (ASCE 7-22 / SNI 1727), geser dasar gempa, tekanan hidrostatis dinding basin FRP (CTI STD-137), tekuk Euler kolom, serta tegangan sentrifugal & lendutan ujung bilah fan.'
                : 'Evaluates ASCE 7-22 wind load, seismic base shear, FRP basin wall hydrostatics (CTI STD-137), Euler column buckling, and fan blade root stress/deflection.'}
            </li>
            <li>
              <strong>{isId ? 'CFD & Aerodinamika Fan:' : 'CFD & Fan Aerodynamics:'}</strong>{' '}
              {isId
                ? 'Menghitung kehilangan tekanan statis komponen (louver, fill basah, zona semprot, eliminator, plenum), static regain stack hiperbolik, hukum afinitas daya VFD, dan estimasi plume rise Briggs.'
                : 'Computes louver, wet fill, spray, drift eliminator, and plenum pressure drops, hyperbolic stack static regain, VFD affinity laws, and Briggs buoyant plume rise.'}
            </li>
            <li>
              <strong>{isId ? 'Analisis Kebisingan Akustik:' : 'Acoustic Noise Analysis:'}</strong>{' '}
              {isId
                ? 'Menggabungkan daya bunyi kipas, percikan air, dan mekanis pada pita oktaf 63 Hz–8 kHz dengan pembobotan-A (dBA), frekuensi lewat bilah (BPF), serta peluruhan jarak ISO 9613-2.'
                : 'Combines fan, water splash, and mechanical sources across 63 Hz–8 kHz octave bands with A-weighting (dBA), BPF tone, and ISO 9613-2 distance decay.'}
            </li>
          </ul>
        </section>

        {/* 3. PDF Report & Offline Standalone HTML */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-2.5">
          <h3 className="text-base font-bold text-slate-900">
            {isId ? '3. Laporan PDF & Penggunaan Offline (Standalone HTML)' : '3. PDF Report & Offline Standalone HTML'}
          </h3>
          <p className="text-xs text-slate-700 leading-relaxed">
            {isId
              ? 'Klik tombol Laporan PDF di toolbar CAD untuk mengunduh berkas dossier teknik lengkap (berisi tangkapan layar 3D langsung, tabel termodinamika, FEA, CFD, kebisingan, grafik vektor, serta daftar pustaka). Klik Export HTML untuk mengunduh satu berkas HTML mandiri yang dapat dibuka langsung secara offline di laptop maupun ponsel tanpa koneksi internet — lengkap dengan kalkulator interaktif, grafik SVG, dan switch ID/EN.'
              : 'Click PDF Report on the CAD toolbar to generate a complete engineering dossier (live 3D snapshot, Thermo/FEA/CFD/Acoustic tables, vector charts, and references). Click Export HTML to save a single self-contained HTML file that runs completely offline on desktop or mobile — complete with live interactive solver sliders, charts, and ID/EN toggle.'}
          </p>
        </section>

        {/* 4. Industrial Maintenance & Troubleshooting Checklist */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="text-base font-bold text-slate-900">
            {isId ? '4. Checklist Operasi & Pemeliharaan Cooling Tower' : '4. Industrial Cooling Tower O&M Checklist'}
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
                  <td className="py-2">{isId ? 'Cek level oli sintetis, baut pitch bilah, RMS < 4.5 mm/s.' : 'Check synthetic oil, blade pitch torque, RMS < 4.5 mm/s.'}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-medium">{isId ? 'Media Fill & Nozzle Semprot' : 'Fill Pack & Spray Nozzles'}</td>
                  <td className="py-2 pr-3">{isId ? 'Triwulanan' : 'Quarterly'}</td>
                  <td className="py-2">{isId ? 'Bersihkan kerak kapur & lumpur, pastikan pola semprot merata.' : 'Inspect scaling/fouling and unclog whirl-jet orifices.'}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-medium">{isId ? 'Struktur FRP & Basin' : 'FRP Frame & Basin'}</td>
                  <td className="py-2 pr-3">{isId ? 'Tahunan' : 'Annually'}</td>
                  <td className="py-2">{isId ? 'Inspeksi kekencangan baut SS316, retak gelcoat, & sealant basin.' : 'Torque SS316 fasteners, check UV gelcoat & basin epoxy.'}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-medium">{isId ? 'Kepatuhan Efluen (JEA BMP)' : 'Effluent Compliance (JEA BMP)'}</td>
                  <td className="py-2 pr-3">{isId ? 'Harian / Bulanan' : 'Daily / Monthly'}</td>
                  <td className="py-2">{isId ? 'Bebas molibdat (Mo), kunci blowdown saat dosis slug biosida, uji komposit 24 jam/grab sesuai Rule 62-160 FAC.' : 'Mo-free chemicals, lock out auto blowdown during biocide slugs, 24-hr composite/grab sampling per Rule 62-160 FAC.'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* References */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-2 text-xs text-slate-600">
          <h3 className="text-sm font-bold text-slate-900">
            {isId ? '5. Daftar Pustaka & Standar Rujukan' : '5. Literature & Engineering Standards'}
          </h3>
          <p>1. Merkel, F. (1925). <em>Verdunstungskühlung</em>. VDI Forschungsarbeiten Nr. 275.</p>
          <p>2. ASHRAE Handbook — <em>HVAC Systems and Equipment</em> (2020), Chapter 40: Cooling Towers.</p>
          <p>3. Cooling Technology Institute (CTI): <em>ATC-105, ATC-128, STD-131, STD-136, STD-137, STD-140</em>.</p>
          <p>4. ASCE/SEI 7-22 &amp; SNI 1727:2020 — <em>Minimum Design Loads and Associated Criteria</em>.</p>
          <p>5. ISO 9613-2 / ISO 3744 &amp; KepmenLH No. 48/1996 — <em>Environmental Acoustics &amp; Noise Limits</em>.</p>
          <p>6. Briggs, G. A. (1969). <em>Plume Rise</em>. U.S. Atomic Energy Commission TID-25075.</p>
          <p>7. JEA (August 2005). <em>Best Management Practice and Guidance Manual for Cooling Towers</em> (40 CFR 403, 40 CFR 503.13 Table 1, Jacksonville Ord. Ch. 754, Rule 62-160/64E-1 FAC).</p>
          <p>8. Hensley, J. C. (Ed., 2009). <em>Cooling Tower Fundamentals</em>, 2nd Edition. SPX Cooling Technologies / Marley (Eqs. 1–25, Tables 1–9).</p>
          <p>9. Daeil Aqua Co., Ltd. (2000–2003). <em>Cooling Tower Thermal Design Manual</em>, 5th Edition (Chapters 1–22).</p>
        </section>
      </div>
    </div>
  );
}
