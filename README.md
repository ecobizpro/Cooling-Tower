# CoolWorks Series XF · 3D CAD, Thermo, FEA, CFD & Acoustic Suite

Aplikasi rekayasa cooling tower crossflow interaktif berbasis web (bilingual **Bahasa Indonesia / English**) yang menggabungkan **perakitan 3D CAD real-time**, **27 lembar gambar teknik ISO A3 (2D + 3D)**, serta suite simulasi lengkap **Termodinamika (Merkel), CFD Aerodinamika, FEA Struktural, Kebisingan Akustik, Kualitas Air & LSI/JEA BMP**, lengkap dengan ekspor **PDF, MS Office, OpenDocument, dan Webapp HTML Standalone Offline**.

---

## Fitur Utama

- **Perakitan 3D CAD Interaktif (Three.js)**
  - Penyesuaian geometri otomatis mengikuti katalog **Series XF** (dimensi sel, tinggi fill, diameter & jumlah bilah fan, ketebalan casing FRP).
  - Mode tampilan **Shaded + Edges**, **Shaded**, **Wireframe**, **Translucent**, **Cutaway** (Tertutup / Half / Quarter dengan shroud fan terbuka separuh), **Section View**, dan **Explode**.
  - Efek aliran udara, streamlines CFD, uap/plume, dan tetesan air yang jelas di **Mode Gelap** maupun **Mode Terang** (tersimpan otomatis di browser).
- **Katalog Series XF & Sinkronisasi Penuh**
  - Memuat model langsung ke viewport 3D serta menyinkronkan parameter ke kurva performa, rumus & kalkulator, kualitas air/LSI, serta panduan teknis.
- **Gambar Teknik 2D + 3D (ISO A3 · 27 Sheet)**
  - **Sheet 00 General Arrangement & Datasheet (`CW-{model}-GA-001`)** + 26 lembar detail komponen individual lengkap dengan tampak depan, potongan A-A, denah atas multi-sel, jadwal desain & operasi, BOM 12 komponen utama, blok judul ISO 7200, GD&T, catatan fabrikasi, dan pratinjau 3D interaktif per komponen.
  - Ekspor SVG mandiri (offline), tombol cetak **PDF Sheet 00 / PDF Sheet** tunggal, serta buku lengkap **PDF Semua (27)** (Sheet 00–26) berukuran ISO A3 landscape.
- **Modul Simulasi & Kalkulator**
  - **Termodinamika & Neraca Air (Merkel / CTI ATC-105)**: `T_cold`, Range, Approach, L/G, `KaV/L`, Evaporation, Blowdown, Drift, Makeup.
  - **CFD Aerodinamika & Fan**: Kurva tekanan statis komponen, velocity regain, daya motor/VFD, biaya energi tahunan, CO₂, plume rise (Briggs).
  - **FEA Struktural & Bilah**: Beban angin (ASCE 7-22 / SNI 1727), gempa, tekuk kolom Euler, gaya sentrifugal & defleksi ujung bilah, factor of safety.
  - **Akustik / Noise (CTI ATC-128 & ISO 9613-2)**: Spektrum pita oktaf, BPF, evaluasi kepatuhan KepmenLH.
  - **Kualitas Air, LSI/RSI & JEA BMP**, **Kurva Performa**, **Rumus & Kalkulator** (KaTeX), **Fundamentals**, dan **Panduan CT**.
- **Kalkulator Anti-Biofilm & Anti-Scale (di tab Kualitas Air & BMP)**
  - **Anti-Mikroba & Biofilm**: Dosis slug/kontinu oksidator (Chlorine/NaOCl, Bromine/BCDMH), non-oksidator (Isothiazolinone, Glutaraldehyde, DBNPA, Quat), dan bio-dispersant polimer; lengkap dengan **Holding Time Index (`T½`)**, waktu lockout blowdown, skor risiko Legionella, serta estimasi biaya bulanan.
  - **Anti-Scale Bebas Molibdat**: HEDP, PBTC, terpolimer/akrilat, blend anti-silika, serta estimasi injeksi asam sulfat (`H₂SO₄ 98%`); dilengkapi pompa injeksi kontinu, startup charge, batas **CoC aman** (CaCO₃, SiO₂, Gipsum `Ca×SO₄`), cek kepatuhan `PO₄ ≤ 20 mg/L`, dan grafik beban kerak vs CoC.
- **Watermark MST Pasti Nempel**
  - Tersemat otomatis pada tampilan 3D (tengah halus + **logo transparan** sudut kanan bawah tanpa kotak putih), snapshot PNG, gambar SVG 2D, laporan PDF, buku gambar A3, HTML offline, dan dokumen Office/ODF.
- **Ekspor Laporan Lengkap 9 Tab (Multi-Format)**
  - Seluruh format ekspor laporan mencakup **9 tab penuh**: (1) Katalog Series XF dengan penandaan warna tebal pada unit terpilih, diagram pondasi, kalkulator makeup water & 9 kartu unggulan; (2) indeks 26 gambar teknik 2D; (3) Termodinamika Merkel, grafik, tabel integrasi, psikrometrik & bypass; (4) FEA struktural, peta kontur tegangan & matriks; (5) CFD streamline, kurva fan P-Q, ΔP & verifikasi aerodinamika; (6) Kebisingan, spektrum oktaf, directivitas polar & peluruhan; (7) Kurva performa `KaV/L`, afinitas VFD, optimasi CoC & sensitivitas wet-bulb; (8) Rumus & persamaan teknik; serta (9) Kualitas Air & LSI, tabel referensi, kalkulator anti-biofilm/anti-scale, tabel bahan kimia (peringatan merah molibdat), dan jadwal uji air.
  - **PDF**: Laporan rekayasa lengkap 9 tab A4 + **PDF Sheet 00** tunggal & buku lengkap **PDF Semua (27)** A3 (Sheet 00–26).
  - **MS Office & OpenData/ODF**: `.docx`, `.xlsx` (dengan pewarnaan unit terpilih & molibdat terlarang), `.pptx` (12 slide), `.odt`, `.ods`, `.odp`, dan `.csv`.
  - **HTML Cetak 9 Tab & Webapp Standalone Offline**: Saat dibuka via HTTP mengunduh **seluruh webapp dalam satu file `.html`** (±5,06 MB) yang berjalan penuh via `file://` tanpa internet; mode fallback mencetak laporan HTML 9 tab lengkap dengan grafik SVG.

---

## Menjalankan Secara Lokal

Prasyarat: **Node.js 18+** (atau Bun).

```bash
# 1. Pasang dependensi
npm install

# 2. Jalankan server pengembangan
npm run dev
```

Buka alamat yang ditampilkan oleh Vite (default: `http://localhost:3000`).

---

## Build Produksi & Build Offline Standalone

```bash
# Build standar web app ke folder dist/
npm run build

# Build satu file HTML standalone offline ke public/CoolWorks_Series_XF_Standalone.html
npm run build:offline

# Pemeriksaan TypeScript
npm run lint
```

File `public/CoolWorks_Series_XF_Standalone.html` sudah menyertakan seluruh kode React, Three.js, Recharts, KaTeX (beserta font base64), jsPDF, JSZip, dan logo MST Pasti Nempel (base64). Cukup klik ganda file tersebut untuk menjalankan aplikasi secara offline.

> **Tip:** Saat aplikasi berjalan di browser (HTTP), tombol **Export HTML** otomatis mengunduh webapp standalone offline tersebut dengan kondisi unit, bahasa, mode gelap/terang, dan parameter simulasi yang sedang aktif.

---

## Struktur Modul Utama

- `src/components/SeriesCatalogView.tsx` — Katalog model **Series XF** (penamaan generik).
- `src/data/towerSeriesData.ts` — Spesifikasi dimensi, kapasitas, dan preset geometri **Series XF**.
- `src/components/WaterTreatmentCalc.tsx` — Kalkulator dosis **Anti-Biofilm & Anti-Scale** (terintegrasi di `WaterBmpView.tsx`).
- `src/utils/fullReportData.ts` — Sumber data tunggal terpadu untuk ekspor laporan 9 tab (PDF, Office, ODF, CSV, HTML).
- `src/utils/pdfReport.ts` — Generator laporan rekayasa PDF A4 lengkap 9 tab dengan grafik vektor & watermark.
- `src/utils/partDrawingPdf.ts` — Generator PDF ISO A3 untuk **Sheet 00 (GA & Datasheet)** serta buku **27 sheet (Sheet 00–26)**.
- `src/utils/watermark.ts` — Utilitas watermark **MST Pasti Nempel** (transparan untuk kanvas, PDF, SVG, HTML).
- `src/utils/exportOfficeSuite.ts` — Ekspor Office & OpenDocument 9 tab (`.docx`, `.xlsx`, `.pptx`, `.odt`, `.ods`, `.odp`, `.csv`).
- `src/utils/exportStandaloneHtml.ts` & `scripts/build-offline.mjs` — Builder & pengekspor webapp HTML standalone offline serta laporan HTML cetak 9 tab.

---

## Lisensi, Disclaimer & Atribusi

- **Lisensi Utama:** MIT License — Copyright © 2026 **Eko Sungkowo** ([facebook.com/eko.dzanuri](https://www.facebook.com/eko.dzanuri)). Lihat [`LICENSE`](./LICENSE).
- **Lisensi Pihak Ketiga:** Seluruh pustaka open-source beserta versi dan ringkasan lisensinya tercantum pada [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
- **Disclaimer:** Seluruh kalkulasi teknik dan estimasi dosis kimia (anti-mikroba/biofilm, anti-scale, asam sulfat) ditujukan untuk estimasi awal dan edukasi; verifikasi lapangan dan uji laboratorium tetap diperlukan sebelum penerapan operasional.
- **Aset Watermark:** Logo **MST Pasti Nempel** (`www.mediasarangtawon.com`) tetap menjadi milik pemegang merek masing-masing.
