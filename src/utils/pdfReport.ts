import { jsPDF } from 'jspdf';
import type { Lang, SimParams, SimResults } from '../types/engineering';
import { buildFullReportData } from './fullReportData';
import {
  applyWatermarkToDataUrl,
  ensureWatermarkAsset,
  stampWatermarkOnPdf,
} from './watermark';

const PAGE_W = 210;
const PAGE_H = 297;
const M = 12;
const CW = PAGE_W - M * 2;
const BOTTOM_LIMIT = 276;

function safeStr(s: string | number | undefined | null): string {
  return String(s ?? '')
    .replace(/₂/g, '2')
    .replace(/₃/g, '3')
    .replace(/₄/g, '4')
    .replace(/₅/g, '5')
    .replace(/₀/g, '0')
    .replace(/₁/g, '1')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/⁺/g, '+')
    .replace(/⁻/g, '-')
    .replace(/×/g, 'x')
    .replace(/·/g, '|')
    .replace(/—|–/g, '-')
    .replace(/→/g, '->')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≈/g, '~')
    .replace(/Δ/g, 'd')
    .replace(/σ/g, 'sigma')
    .replace(/η/g, 'eta')
    .replace(/ρ/g, 'rho')
    .replace(/ω/g, 'w')
    .replace(/δ/g, 'delta')
    .replace(/α/g, 'alpha')
    .replace(/π/g, 'pi')
    .replace(/∫/g, 'Int')
    .replace(/Σ/g, 'Sum')
    .replace(/√/g, 'sqrt')
    .replace(/Ø|ø/g, 'D')
    .replace(/μ/g, 'u')
    .replace(/½/g, '1/2')
    .replace(/¼/g, '1/4')
    .replace(/ṁ/g, 'm_dot');
}

export async function generatePdfReport(
  lang: Lang,
  params: SimParams,
  results: SimResults,
  snapshotDataUrl: string,
) {
  const isId = lang === 'id';
  const asset = await ensureWatermarkAsset();
  const wmSnapshotUrl =
    snapshotDataUrl && snapshotDataUrl.startsWith('data:image/')
      ? await applyWatermarkToDataUrl(snapshotDataUrl)
      : '';
  const data = buildFullReportData(lang, params, results);
  const active = data.activeModel;
  const wq = results.waterQuality;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = M;

  const ensureSpace = (needed: number) => {
    if (y + needed > BOTTOM_LIMIT) {
      doc.addPage();
      y = 14;
    }
  };

  const newTabPage = (tabNum: number, title: string, subtitle?: string) => {
    doc.addPage();
    y = 12;
    doc.setFillColor(15, 23, 42);
    doc.roundedRect(M, y, CW, subtitle ? 16 : 11, 1.5, 1.5, 'F');
    doc.setFillColor(245, 158, 11);
    doc.rect(M, y, 2.5, subtitle ? 16 : 11, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text(safeStr(`TAB ${tabNum}  |  ${title}`), M + 5.5, y + 6.8);
    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(203, 213, 225);
      doc.text(safeStr(subtitle), M + 5.5, y + 12.2);
    }
    y += (subtitle ? 16 : 11) + 4;
  };

  const subHeading = (title: string) => {
    ensureSpace(10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(3, 105, 161);
    doc.text(safeStr(title), M, y + 3);
    doc.setDrawColor(186, 230, 253);
    doc.setLineWidth(0.35);
    doc.line(M, y + 4.4, M + CW, y + 4.4);
    y += 7;
  };

  const drawKpis = (items: [string, string, string?][]) => {
    const h = 15.5;
    ensureSpace(h + 3);
    const colW = CW / items.length;
    items.forEach(([label, val, sub], i) => {
      const x = M + i * colW;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.25);
      doc.roundedRect(x + 0.6, y, colW - 1.2, h, 1.2, 1.2, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(100, 116, 139);
      doc.text(safeStr(label), x + 2.4, y + 4.3);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(15, 23, 42);
      doc.text(safeStr(val), x + 2.4, y + 9.8);
      if (sub) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.7);
        doc.setTextColor(71, 85, 105);
        doc.text(safeStr(sub).slice(0, 24), x + 2.4, y + 13.6);
      }
    });
    y += h + 3.5;
  };

  const drawTable = (
    headers: string[],
    rows: { cells: string[]; highlight?: boolean; danger?: boolean }[],
    colWidths: number[],
    fontSize = 6.3,
    rowH = 4.9,
  ) => {
    const drawHeader = () => {
      doc.setFillColor(30, 41, 59);
      doc.rect(M, y, CW, rowH + 0.8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(fontSize);
      doc.setTextColor(255, 255, 255);
      let cx = M;
      headers.forEach((hd, idx) => {
        doc.text(safeStr(hd), cx + 1.2, y + rowH - 1);
        cx += colWidths[idx];
      });
      y += rowH + 0.8;
    };

    ensureSpace(rowH * 2.5);
    drawHeader();

    rows.forEach((r, rIdx) => {
      if (y + rowH > BOTTOM_LIMIT) {
        doc.addPage();
        y = 14;
        drawHeader();
      }
      if (r.highlight) {
        doc.setFillColor(254, 243, 199); // warm amber highlight for selected unit
        doc.rect(M, y, CW, rowH, 'F');
        doc.setDrawColor(217, 119, 6);
        doc.setLineWidth(0.35);
        doc.rect(M, y, CW, rowH, 'S');
      } else if (r.danger) {
        doc.setFillColor(254, 226, 226);
        doc.rect(M, y, CW, rowH, 'F');
      } else if (rIdx % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(M, y, CW, rowH, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.15);
      doc.line(M, y + rowH, M + CW, y + rowH);

      doc.setFont('helvetica', r.highlight || r.danger ? 'bold' : 'normal');
      doc.setFontSize(fontSize);
      doc.setTextColor(r.danger ? 153 : r.highlight ? 146 : 30, r.danger ? 27 : r.highlight ? 64 : 41, r.danger ? 27 : r.highlight ? 14 : 59);
      let cx = M;
      r.cells.forEach((cell, idx) => {
        const maxChars = Math.max(5, Math.floor(colWidths[idx] / (fontSize * 0.21)));
        const txt = safeStr(cell);
        doc.text(txt.length > maxChars ? txt.slice(0, maxChars - 1) + '.' : txt, cx + 1.2, y + rowH - 1.3);
        cx += colWidths[idx];
      });
      y += rowH;
    });
    y += 3;
  };

  const drawKeyValGrid = (pairs: [string, string][], cols = 2) => {
    const colW = CW / cols;
    const rowH = 5.0;
    for (let i = 0; i < pairs.length; i += cols) {
      ensureSpace(rowH + 1);
      for (let c = 0; c < cols; c++) {
        const p = pairs[i + c];
        if (!p) continue;
        const x = M + c * colW;
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.18);
        doc.rect(x + 0.4, y, colW - 0.8, rowH, 'FD');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.4);
        doc.setTextColor(71, 85, 105);
        doc.text(safeStr(p[0]), x + 2, y + 3.4);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text(safeStr(p[1]), x + colW - 2, y + 3.4, { align: 'right' });
      }
      y += rowH;
    }
    y += 3;
  };

  const drawLineChartBox = (
    x: number,
    yTop: number,
    w: number,
    h: number,
    title: string,
    xLabels: string[],
    series: { name: string; values: number[]; color: [number, number, number] }[],
    refLine?: { val: number; color: [number, number, number]; label: string },
  ) => {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, yTop, w, h, 1.2, 1.2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(15, 23, 42);
    doc.text(safeStr(title), x + 2.5, yTop + 4.5);

    const padL = 10;
    const padR = 4;
    const padT = 8;
    const padB = 9;
    const px = x + padL;
    const py = yTop + padT;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const allVals = series.flatMap((s) => s.values);
    if (refLine) allVals.push(refLine.val);
    const minV = Math.min(...allVals, 0);
    const maxV = Math.max(...allVals, minV + 1);
    const span = maxV - minV || 1;

    // Grid lines
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.15);
    for (let g = 0; g <= 4; g++) {
      const gy = py + (ph * g) / 4;
      doc.line(px, gy, px + pw, gy);
      const gv = maxV - (span * g) / 4;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.4);
      doc.setTextColor(100, 116, 139);
      doc.text(gv.toFixed(gv >= 100 ? 0 : 1), px - 1, gy + 1.2, { align: 'right' });
    }

    if (refLine) {
      const ry = py + ph - ((refLine.val - minV) / span) * ph;
      doc.setDrawColor(...refLine.color);
      doc.setLineDashPattern([2, 1.2], 0);
      doc.line(px, ry, px + pw, ry);
      doc.setLineDashPattern([], 0);
      doc.setFontSize(5.2);
      doc.setTextColor(...refLine.color);
      doc.text(safeStr(refLine.label), px + pw - 1, ry - 1, { align: 'right' });
    }

    series.forEach((s) => {
      doc.setDrawColor(...s.color);
      doc.setLineWidth(0.55);
      const n = Math.max(1, s.values.length - 1);
      for (let i = 0; i < n; i++) {
        const x1 = px + (i / n) * pw;
        const y1 = py + ph - ((s.values[i] - minV) / span) * ph;
        const x2 = px + ((i + 1) / n) * pw;
        const y2 = py + ph - ((s.values[i + 1] - minV) / span) * ph;
        doc.line(x1, y1, x2, y2);
      }
    });

    // X ticks
    const step = Math.max(1, Math.ceil(xLabels.length / 6));
    doc.setFontSize(5.2);
    doc.setTextColor(71, 85, 105);
    xLabels.forEach((lbl, i) => {
      if (i % step === 0 || i === xLabels.length - 1) {
        const tx = px + (i / Math.max(1, xLabels.length - 1)) * pw;
        doc.text(safeStr(lbl), tx, py + ph + 3.2, { align: 'center' });
      }
    });

    // Legend
    let lx = px;
    series.forEach((s) => {
      doc.setFillColor(...s.color);
      doc.rect(lx, yTop + h - 3.6, 2.8, 1.4, 'F');
      doc.setFontSize(5.3);
      doc.setTextColor(51, 65, 85);
      doc.text(safeStr(s.name), lx + 3.5, yTop + h - 2.3);
      lx += Math.max(16, s.name.length * 1.4 + 6);
    });
  };

  const drawBarChartBox = (
    x: number,
    yTop: number,
    w: number,
    h: number,
    title: string,
    labels: string[],
    series: { name: string; values: number[]; color: [number, number, number] }[],
    refLine?: { val: number; color: [number, number, number]; label: string },
  ) => {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, yTop, w, h, 1.2, 1.2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(15, 23, 42);
    doc.text(safeStr(title), x + 2.5, yTop + 4.5);

    const padL = 9;
    const padR = 3;
    const padT = 8;
    const padB = 9;
    const px = x + padL;
    const py = yTop + padT;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const allVals = series.flatMap((s) => s.values);
    if (refLine) allVals.push(refLine.val);
    const maxV = Math.max(...allVals, 1);
    const minV = Math.min(...allVals, 0);
    const span = maxV - minV || 1;
    const zeroY = py + ph - ((0 - minV) / span) * ph;

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    doc.line(px, zeroY, px + pw, zeroY);

    if (refLine) {
      const ry = py + ph - ((refLine.val - minV) / span) * ph;
      doc.setDrawColor(...refLine.color);
      doc.setLineDashPattern([2, 1.2], 0);
      doc.line(px, ry, px + pw, ry);
      doc.setLineDashPattern([], 0);
      doc.setFontSize(5.1);
      doc.setTextColor(...refLine.color);
      doc.text(safeStr(refLine.label), px + pw - 1, ry - 0.8, { align: 'right' });
    }

    const groupW = pw / Math.max(1, labels.length);
    const bw = Math.max(1.2, (groupW - 2.2) / series.length);
    labels.forEach((lbl, idx) => {
      series.forEach((s, si) => {
        const val = s.values[idx] ?? 0;
        const vy = py + ph - ((val - minV) / span) * ph;
        const bx = px + idx * groupW + 1.1 + si * bw;
        doc.setFillColor(...s.color);
        doc.rect(bx, Math.min(vy, zeroY), bw - 0.3, Math.max(0.5, Math.abs(zeroY - vy)), 'F');
      });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.0);
      doc.setTextColor(71, 85, 105);
      doc.text(safeStr(lbl).slice(0, 8), px + idx * groupW + groupW / 2, py + ph + 3.2, { align: 'center' });
    });

    let lx = px;
    series.forEach((s) => {
      doc.setFillColor(...s.color);
      doc.rect(lx, yTop + h - 3.6, 2.5, 1.4, 'F');
      doc.setFontSize(5.2);
      doc.setTextColor(51, 65, 85);
      doc.text(safeStr(s.name), lx + 3.2, yTop + h - 2.3);
      lx += Math.max(16, s.name.length * 1.35 + 6);
    });
  };

  // =========================================================================
  // COVER PAGE — EXECUTIVE OVERVIEW + 3D SNAPSHOT + TABLE OF CONTENTS
  // =========================================================================
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, PAGE_W, 34, 'F');
  doc.setFillColor(245, 158, 11);
  doc.rect(0, 34, PAGE_W, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(`CoolWorks Series XF (${active.id})`, M, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    safeStr(
      isId
        ? 'Laporan Lengkap 9 Tab: Katalog, Gambar 2D (01-26), Termo, FEA, CFD, Noise, Kurva, Rumus & Kualitas Air'
        : 'Complete 9-Tab Engineering Dossier: Catalog, 2D Drawings, Thermo, FEA, CFD, Noise, Curves, Formulas & Water',
    ),
    M,
    22,
  );
  doc.setFontSize(8);
  doc.text(`${new Date().toISOString().slice(0, 10)}  |  ${active.cells} Cell Crossflow`, PAGE_W - M, 15, { align: 'right' });
  doc.text('MST Pasti Nempel · www.mediasarangtawon.com', M, 29);

  y = 42;
  drawKpis([
    ['Heat Duty (Q)', `${(results.heatDutyKw / 1000).toFixed(2)} MW`, `${results.heatDutyRt.toFixed(0)} RT`],
    ['T_hot -> T_cold', `${params.tHot.toFixed(1)} -> ${results.tColdPredicted.toFixed(1)} C`, `App ${results.approachC.toFixed(1)} C`],
    ['Airflow / dP', `${results.airflowM3s.toFixed(0)} m3/s`, `${results.totalStaticPressurePa.toFixed(0)} Pa`],
    ['FEA SF_min', `${results.minFos.toFixed(2)}x`, `Max ${results.maxVonMisesMpa.toFixed(1)} MPa`],
    [`SPL @ ${params.observerDistM}m`, `${results.splAtObserverDba.toFixed(1)} dBA`, results.noiseStatus.toUpperCase()],
    ['LSI / CoC', `${wq.lsi >= 0 ? '+' : ''}${wq.lsi.toFixed(2)}`, `CoC ${params.cyclesOfConc.toFixed(1)}x`],
  ]);

  if (wmSnapshotUrl) {
    subHeading(isId ? 'Tangkapan Model 3D CAD (Isometrik)' : '3D CAD Assembly Snapshot (Isometric)');
    try {
      doc.addImage(wmSnapshotUrl, 'PNG', M, y, CW, 96, undefined, 'FAST');
      doc.setDrawColor(203, 213, 225);
      doc.rect(M, y, CW, 96);
      y += 102;
    } catch {
      y += 4;
    }
  }

  subHeading(isId ? 'Daftar Isi Laporan (9 Tab)' : 'Report Table of Contents (9 Tabs)');
  const toc = [
    ['Tab 1', isId ? 'Katalog Series XF, Pondasi & Area Instalasi, Makeup Water & 9 Kartu Unggulan' : 'Series XF Catalog, Foundation Diagram, Makeup Water & 9 Features'],
    ['Tab 2', isId ? 'Gambar Teknik 2D Lengkap (Sheet 01 - Sheet 26)' : 'Complete 2D Mechanical CAD Drawing Index (Sheets 01-26)'],
    ['Tab 3', isId ? 'Analisis Termodinamika, Kurva Merkel, Integrasi, Psikrometrik & Bypass' : 'Thermodynamics, Merkel Curve, Integration, Psychrometrics & Bypass'],
    ['Tab 4', isId ? 'Analisis FEA Struktural, Peta Kontur Tegangan, Bar Chart & Matriks FEA' : 'Structural FEA, Stress Contour Map, Bar Chart & Matrix'],
    ['Tab 5', isId ? 'Analisis CFD, Distribusi Streamline, Kurva Fan P-Q, Rugi Tekanan & Verifikasi' : 'CFD Streamlines, Fan Curve, Pressure Drops & Aerodynamic Verification'],
    ['Tab 6', isId ? 'Analisis Kebisingan, Spektrum Oktaf, Directivitas Polar & Peluruhan Jarak' : 'Noise Spectrum, Polar Directivity & Distance Decay Curve'],
    ['Tab 7', isId ? 'Kurva Performa, Karakteristik, Afinitas VFD, Optimasi CoC & Sensitivitas' : 'Performance, Characteristic, VFD Affinity, CoC & Wet-Bulb Curves'],
    ['Tab 8', isId ? 'Rumus & Kalkulator Lengkap dengan Formulasi Persamaan' : 'Complete Engineering Formulas & Equations'],
    ['Tab 9', isId ? 'Kualitas Air, LSI/RSI, Tabel 3/4, Kalkulator Anti-Biofilm/Anti-Scale, Kimia & Jadwal Uji' : 'Water Quality, LSI, Anti-Biofilm/Anti-Scale, Chemicals & Schedule'],
  ];
  drawTable(
    [isId ? 'Bagian' : 'Section', isId ? 'Ringkasan Isi' : 'Contents'],
    toc.map(([s, d]) => ({ cells: [s, d], highlight: false })),
    [22, CW - 22],
    7.2,
    6.2,
  );

  // =========================================================================
  // TAB 1 — KATALOG SERIES XF, PONDASI, MAKEUP WATER & 9 KARTU UNGGULAN
  // =========================================================================
  newTabPage(
    1,
    isId ? 'Katalog Series XF, Pondasi & 9 Fitur Unggulan' : 'Series XF Catalog, Foundation & 9 Key Features',
    isId ? `Unit terpilih ditandai warna & huruf tebal: ${active.id} (${active.cells} sel, ${active.nominalFlowLpm} L/min)` : `Selected unit highlighted in bold: ${active.id} (${active.cells} cell, ${active.nominalFlowLpm} L/min)`,
  );

  drawTable(
    ['Model', 'Cells', 'L/min', 'RT', 'W×L×H (mm)', 'Fan D', 'HP', 'Dry/Op kg', 'Inlet / Outlet', 'A/B/C/D (mm)', 'E', 'L (m)'],
    data.catalogRows.map((m) => ({
      cells: [
        m.isSelected ? `* ${m.id}` : m.id,
        String(m.cells),
        String(m.nominalFlowLpm),
        String(m.nominalTons),
        `${m.widthMm}x${m.lengthMm}x${m.totalHMm}`,
        `${m.fanDiameterMm}`,
        String(m.motorHp),
        `${m.dryWeightKg}/${m.opWeightKg}`,
        `${m.connInlet} / ${m.connOutlet}`,
        `${m.foundation.aMm}/${m.foundation.bMm}/${m.foundation.cMm}/${m.foundation.dMm}`,
        `${m.foundation.anchorQtyE}`,
        `>${m.minClearanceM.toFixed(1)}`,
      ],
      highlight: m.isSelected,
    })),
    [16, 8, 12, 8, 25, 11, 7, 17, 25, 36, 9, 12],
    5.6,
    4.6,
  );

  // Vector Foundation & Installation Clearance Diagram + Notes
  subHeading(isId ? `Gambar Pondasi, Area Instalasi & Notasi (${active.id})` : `Foundation Layout, Clearance & Notations (${active.id})`);
  ensureSpace(58);
  const fBoxY = y;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(M, fBoxY, 102, 52, 1.5, 1.5, 'FD');
  // Outer clearance perimeter (L)
  doc.setDrawColor(14, 165, 233);
  doc.setLineDashPattern([2, 1.4], 0);
  doc.rect(M + 10, fBoxY + 8, 82, 36);
  doc.setLineDashPattern([], 0);
  // Tower footprint (B x D)
  doc.setFillColor(224, 242, 254);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.rect(M + 24, fBoxY + 15, 54, 22, 'FD');
  // Anchor bolt corners (E)
  doc.setFillColor(220, 38, 38);
  [[26, 17], [76, 17], [26, 35], [76, 35], [51, 17], [51, 35]].forEach(([dx, dy]) => {
    doc.circle(M + dx, fBoxY + dy, 1.1, 'F');
  });
  // Fan circle inside
  doc.setDrawColor(3, 105, 161);
  doc.setLineWidth(0.35);
  doc.circle(M + 51, fBoxY + 26, 7.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`B = ${active.foundation.bMm} mm`, M + 51, fBoxY + 13.5, { align: 'center' });
  doc.text(`D = ${active.foundation.dMm} mm`, M + 18, fBoxY + 26, { angle: 90, align: 'center' });
  doc.text(`A = ${active.foundation.aMm} mm`, M + 51, fBoxY + 40.5, { align: 'center' });
  doc.text(`C = ${active.foundation.cMm} mm`, M + 83, fBoxY + 26, { angle: 90, align: 'center' });
  doc.setTextColor(3, 105, 161);
  doc.text(`L > ${active.minClearanceM.toFixed(1)} m (clearance)`, M + 51, fBoxY + 6, { align: 'center' });
  doc.setTextColor(185, 28, 28);
  doc.text(`E = ${active.foundation.anchorQtyE}x W5/8" Anchor Bolts`, M + 51, fBoxY + 49, { align: 'center' });

  // Right side: Placement rules + Makeup calculator
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(M + 105, fBoxY, CW - 105, 52, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(15, 23, 42);
  doc.text(isId ? 'Aturan Penempatan & Notasi Koneksi:' : 'Placement Rules & Piping Notations:', M + 107.5, fBoxY + 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.setTextColor(51, 65, 85);
  data.placementRules.slice(0, 5).forEach((r, idx) => {
    const line = safeStr(`${idx + 1}. ${isId ? r.id : r.en}`);
    doc.text(line.slice(0, 62), M + 107.5, fBoxY + 10 + idx * 4.4);
  });
  doc.setDrawColor(226, 232, 240);
  doc.line(M + 107, fBoxY + 32, M + CW - 2, fBoxY + 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.3);
  doc.setTextColor(3, 105, 161);
  doc.text(isId ? 'Kalkulator Makeup Water (Katalog):' : 'Catalog Makeup Water Calculator:', M + 107.5, fBoxY + 36.5);
  doc.setFont('courier', 'normal');
  doc.setFontSize(5.9);
  doc.setTextColor(15, 23, 42);
  doc.text(`E = ${data.catalogMakeup.evapLpm.toFixed(1)} L/min (${data.catalogMakeup.evapPct.toFixed(2)}%)`, M + 107.5, fBoxY + 41.2);
  doc.text(`C (drift 0.2%) = ${data.catalogMakeup.carryOverLpm.toFixed(1)} | D (bleed 0.3%) = ${data.catalogMakeup.blowdownLpm.toFixed(1)}`, M + 107.5, fBoxY + 45.2);
  doc.text(`TOTAL MAKEUP M = ${data.catalogMakeup.makeupLpm.toFixed(1)} L/min (${data.catalogMakeup.makeupM3h.toFixed(2)} m3/h)`, M + 107.5, fBoxY + 49.4);
  y += 56;

  // 9 Feature Cards (3x3 grid)
  subHeading(isId ? '9 Kartu Unggulan Konstruksi Series XF' : '9 Key Construction Features — Series XF');
  ensureSpace(64);
  const fColW = CW / 3;
  const fCardH = 20;
  data.features9.forEach((f, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const fx = M + col * fColW + 0.6;
    const fy = y + row * (fCardH + 1.5);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(fx, fy, fColW - 1.2, fCardH, 1.2, 1.2, 'FD');
    doc.setFillColor(15, 23, 42);
    doc.circle(fx + 4.2, fy + 4.5, 2.3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(255, 255, 255);
    doc.text(String(f.num), fx + 4.2, fy + 5.6, { align: 'center' });
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(6.3);
    doc.text(safeStr(isId ? f.titleId : f.titleEn).slice(0, 30), fx + 7.8, fy + 5.4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.3);
    doc.setTextColor(71, 85, 105);
    const wrapped = doc.splitTextToSize(safeStr(isId ? f.descId : f.descEn), fColW - 5);
    doc.text(wrapped.slice(0, 3), fx + 2.4, fy + 9.6);
    doc.setFont('courier', 'bold');
    doc.setFontSize(4.9);
    doc.setTextColor(3, 105, 161);
    doc.text(safeStr(f.material).slice(0, 36), fx + 2.4, fy + fCardH - 2.0);
  });
  y += 3 * (fCardH + 1.5) + 2;

  // =========================================================================
  // TAB 2 — GAMBAR 2D LENGKAP (SHEET 01 - SHEET 26)
  // =========================================================================
  newTabPage(
    2,
    isId ? 'Gambar Teknik 2D Lengkap (Sheet 01 - Sheet 26)' : 'Complete 2D CAD Drawing Index (Sheets 01 - 26)',
    isId ? 'Ringkasan 26 lembar detail mekanikal ISO A3 (untuk gambar penuh A3 gunakan ekspor Buku PDF 26 Lembar di tab Gambar 2D)' : 'ISO A3 mechanical CAD sheet schedule (export full vector A3 book from 2D Drawings tab)',
  );
  drawTable(
    ['Sh', 'Drawing No', 'Code', isId ? 'Nama Komponen' : 'Component', 'Material', 'L×W×H mm', 'Scale', 'Qty', 'kg', 'GD&T / Std'],
    data.drawingSheets.map((s) => ({
      cells: [s.sheetNo, s.drawingNo, s.code, s.name, s.material, s.dimsMm, s.scale, String(s.qty), String(s.massKg), `${s.gdtSummary} | ${s.standard}`],
    })),
    [7, 25, 15, 34, 28, 19, 10, 8, 9, 31],
    5.4,
    5.8,
  );

  // =========================================================================
  // TAB 3 — ANALISIS TERMODINAMIKA
  // =========================================================================
  newTabPage(
    3,
    isId ? 'Analisis Termodinamika (Merkel / CTI ATC-105)' : 'Thermodynamic Analysis (Merkel / CTI ATC-105)',
    isId ? 'Kartu ringkasan, slider aktif, kurva Merkel, bar chart energi/air, tabel integrasi, psikrometrik & bypass' : 'Summary KPIs, active sliders, Merkel curve, bar chart, integration table, psychrometrics & bypass',
  );
  drawKpis([
    ['Heat Duty Q', `${(results.heatDutyKw / 1000).toFixed(2)} MW`, `${results.heatDutyRt.toFixed(0)} RT`],
    ['Range / Approach', `${results.rangeC.toFixed(2)} / ${results.approachC.toFixed(2)} C`, `T_c ${results.tColdPredicted.toFixed(2)} C`],
    ['L/G Ratio', results.lgRatio.toFixed(2), `eta ${results.thermalEfficiencyPct.toFixed(1)}%`],
    ['KaV/L Avail / Req', `${results.kaVLAvailable.toFixed(2)} / ${results.kaVLRequired.toFixed(2)}`, `Cap ${results.capabilityPct.toFixed(0)}%`],
    ['Makeup (M)', `${results.makeupM3h.toFixed(2)} m3/h`, `E ${results.evaporationM3h.toFixed(2)}`],
  ]);
  drawKeyValGrid([
    ['Water Flow (Slider)', `${params.waterFlowM3h} m3/h`],
    ['T_hot / T_cold Target', `${params.tHot.toFixed(1)} C / ${params.tColdTarget.toFixed(1)} C`],
    ['T_db / T_wb / Elev', `${params.tDryBulb.toFixed(1)} / ${params.tWetBulb.toFixed(1)} C / ${params.elevationM} m`],
    ['Fill Type / Height', `${params.fillType} / ${params.fillHeight.toFixed(2)} m`],
  ]);
  ensureSpace(58);
  drawLineChartBox(
    M, y, 108, 52,
    'Merkel Enthalpy Curve: h_s(T) vs h_a(T) [kJ/kg]',
    data.merkelCurve.map((p) => `${p.temp}C`),
    [
      { name: 'h_s(T) Saturated', values: data.merkelCurve.map((p) => p.hSat), color: [220, 38, 38] },
      { name: 'h_a(T) Air Op.', values: data.merkelCurve.map((p) => p.hAir), color: [2, 132, 199] },
    ],
  );
  drawBarChartBox(
    M + 111, y, CW - 111, 52,
    'Water Balance Breakdown (m3/h)',
    ['Evap (E)', 'Blow (B)', 'Drift (D)', 'Makeup (M)'],
    [{ name: 'm3/h', values: [results.evaporationM3h, results.blowdownM3h, results.driftM3h, results.makeupM3h], color: [3, 105, 161] }],
  );
  y += 56;
  subHeading(isId ? 'Tabel Integrasi Numerik Merkel (h_s vs h_a)' : 'Merkel Numerical Integration Table');
  drawTable(
    ['T_w (C)', 'h_s(T) kJ/kg', 'h_a(T) kJ/kg', 'dH = h_s - h_a', '1 / dH'],
    data.integrationRows.map((r) => ({
      cells: [r.temp.toFixed(1), r.hSat.toFixed(1), r.hAir.toFixed(1), r.dh.toFixed(1), r.invDh.toFixed(4)],
    })),
    [34, 38, 38, 40, CW - 150],
    6.2,
    4.6,
  );
  subHeading(isId ? 'Psikrometrik & Analisis Bypass' : 'Psychrometrics & Bypass Analysis');
  drawKeyValGrid([
    ['P_atm / RH', `${results.atmPressureKpa.toFixed(2)} kPa / ${results.relHumidityPct.toFixed(1)}%`],
    ['Air Density rho_a', `${results.airDensity.toFixed(3)} kg/m3`],
    ['h_in -> h_out Air', `${results.hInletAir.toFixed(1)} -> ${results.hOutletAir.toFixed(1)} kJ/kg`],
    ['Latent Heat Removal', `${results.thermalDesign.latentHeatRemovalPct.toFixed(1)}%`],
    ['Exit Air Sat. Temp', `${results.thermalDesign.exitAirTempActualC.toFixed(2)} C`],
    ['Bypass Flow (Eq. 17)', `${data.bypass.bypassFlow.toFixed(1)} m3/h (${data.bypass.needed ? 'ACTIVE' : 'OFF'})`],
  ]);

  // =========================================================================
  // TAB 4 — ANALISIS FEA STRUKTURAL
  // =========================================================================
  newTabPage(
    4,
    isId ? 'Analisis FEA Struktural & Bilah Fan' : 'Structural & Blade FEA Analysis',
    isId ? 'Kartu ringkasan, slider struktural, peta kontur tegangan, bar chart & tabel matriks FEA' : 'Summary KPIs, sliders, stress contour map, bar chart & FEA matrix',
  );
  drawKpis([
    ['SF Minimum', `${results.minFos.toFixed(2)}x`, results.minFos >= 2 ? 'PASS' : 'REVIEW'],
    ['Max Von Mises', `${results.maxVonMisesMpa.toFixed(1)} MPa`, 'Peak zone'],
    ['Wind Load q_z / F', `${results.windPressurePa.toFixed(0)} Pa`, `${results.windForceKn.toFixed(1)} kN`],
    ['Seismic Base Shear', `${results.seismicBaseShearKn.toFixed(1)} kN`, `Ss=${params.seismicZone.toFixed(2)}g`],
    ['Blade Deflection', `${results.bladeTipDeflectionMm.toFixed(1)} mm`, `Fc=${results.bladeCentrifugalForceKn.toFixed(1)} kN`],
  ]);
  drawKeyValGrid([
    ['Wind Speed (Slider)', `${params.windSpeedMs} m/s`],
    ['Seismic Zone Ss', `${params.seismicZone.toFixed(2)} g`],
    ['Casing / Basin Stress', `${params.casingThicknessMm.toFixed(1)} mm / ${results.basinWallStressMpa.toFixed(1)} MPa`],
    ['Dry / Water / Total Mass', `${results.dryMassTon.toFixed(1)} / ${results.operatingWaterMassTon.toFixed(1)} / ${results.totalOperatingMassTon.toFixed(1)} t`],
    ['Column Axial / Euler P_cr', `${results.columnAxialKn.toFixed(1)} / ${results.columnBucklingCriticalKn.toFixed(0)} kN`],
    ['Overturning Moment', `${results.overturningMomentKnm.toFixed(0)} kN.m`],
  ]);
  subHeading(isId ? 'Peta Kontur Utilisasi Tegangan (Von Mises % Allowable)' : 'Stress Contour Utilization Map (% Allowable)');
  ensureSpace(22);
  const zW = CW / Math.max(1, data.feaZones.length);
  data.feaZones.forEach((z, idx) => {
    const zx = M + idx * zW + 0.4;
    const u = z.utilPct;
    const rgb: [number, number, number] =
      u >= 85 ? [220, 38, 38] : u >= 65 ? [245, 158, 11] : u >= 40 ? [14, 165, 233] : [16, 185, 129];
    doc.setFillColor(...rgb);
    doc.roundedRect(zx, y, zW - 0.8, 14, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(255, 255, 255);
    doc.text(`${u.toFixed(0)}%`, zx + (zW - 0.8) / 2, y + 6.5, { align: 'center' });
    doc.setFontSize(4.8);
    doc.text(safeStr(z.zone).slice(0, 14), zx + (zW - 0.8) / 2, y + 11.2, { align: 'center' });
  });
  y += 18;
  ensureSpace(56);
  drawBarChartBox(
    M, y, CW, 48,
    'Component Stress Utilization (%) vs 100% Allowable Limit',
    data.feaZones.map((z) => z.zone.slice(0, 12)),
    [{ name: 'Utilization %', values: data.feaZones.map((z) => z.utilPct), color: [15, 23, 42] }],
    { val: 100, color: [220, 38, 38], label: '100% Allow' },
  );
  y += 52;
  subHeading(isId ? 'Tabel Matriks Verifikasi FEA' : 'FEA Verification Matrix Table');
  drawTable(
    [isId ? 'Komponen' : 'Component', 'Sigma (MPa)', 'Allow (MPa)', 'Util (%)', 'SF', 'Status'],
    data.feaZones.map((z) => ({
      cells: [z.zone, z.stressMpa.toFixed(1), z.allowableMpa.toFixed(0), `${z.utilPct.toFixed(1)}%`, `${z.fos.toFixed(2)}x`, z.status],
      danger: z.status !== 'PASS',
    })),
    [76, 22, 22, 20, 20, CW - 160],
    6.4,
    5.4,
  );

  // =========================================================================
  // TAB 5 — ANALISIS CFD AERODINAMIKA
  // =========================================================================
  newTabPage(
    5,
    isId ? 'Analisis CFD Aerodinamika & Sistem Fan' : 'CFD Aerodynamics & Fan Drive Analysis',
    isId ? 'Kartu ringkasan, slider, profil streamline, kurva fan P-Q, rugi tekanan & verifikasi aerodinamika' : 'Summary KPIs, sliders, streamline profile, fan curve, pressure drops & verification',
  );
  drawKpis([
    ['Airflow Q', `${results.airflowM3s.toFixed(0)} m3/s`, `${(results.airflowCfm / 1000).toFixed(0)}k CFM`],
    ['Total Static dP', `${results.totalStaticPressurePa.toFixed(1)} Pa`, `Regain +${results.velocityRegainPa.toFixed(1)}`],
    ['Motor Power', `${results.motorPowerKw.toFixed(1)} kW`, `${results.fanRpm.toFixed(0)} RPM`],
    ['Tip Speed', `${results.tipSpeedMs.toFixed(1)} m/s`, `Exit ${results.stackExitVelocityMs.toFixed(1)} m/s`],
    ['Annual Energy', `${(results.annualEnergyKwh / 1000).toFixed(1)} MWh`, `$${results.annualEnergyCostUsd.toFixed(0)}/yr`],
  ]);
  drawKeyValGrid([
    ['Fan Diameter / Blades', `${params.fanDiameter.toFixed(2)} m / ${params.fanBlades} blades`],
    ['Blade Pitch / VFD', `${params.bladePitchDeg.toFixed(1)} deg / ${params.vfdPercent}%`],
    ['Fill Face Velocity', `${results.fillFaceVelocityMs.toFixed(2)} m/s`],
    ['Briggs Plume Rise (50m)', `${results.plumeRiseM.toFixed(1)} m`],
  ]);
  ensureSpace(56);
  drawLineChartBox(
    M, y, 92, 50,
    'Fan P-Q vs System Resistance Curve (Pa)',
    data.fanSystemCurve.map((p) => `${p.q.toFixed(0)}`),
    [
      { name: 'Fan Static', values: data.fanSystemCurve.map((p) => p.fanStatic), color: [3, 105, 161] },
      { name: 'System Res.', values: data.fanSystemCurve.map((p) => p.systemRes), color: [220, 38, 38] },
    ],
  );
  drawBarChartBox(
    M + 95, y, CW - 95, 50,
    'Pressure Drop Breakdown by Zone (Pa)',
    results.pressureDrops.map((d) => (isId ? d.nameId : d.nameEn).slice(0, 10)),
    [{ name: 'dP (Pa)', values: results.pressureDrops.map((d) => d.dpPa), color: [15, 118, 110] }],
  );
  y += 54;
  subHeading(isId ? 'Distribusi Kecepatan Streamline & Verifikasi Aerodinamika' : 'Streamline Velocity Profile & Aerodynamic Verification');
  drawTable(
    [isId ? 'Zona Aliran' : 'Flow Zone', isId ? 'Kecepatan (m/s)' : 'Velocity (m/s)', 'dP (Pa)'],
    data.streamlineProfile.map((s) => ({ cells: [s.zone, s.velMs.toFixed(2), s.dpPa.toFixed(1)] })),
    [90, 48, CW - 138],
    6.4,
    5.2,
  );
  drawKeyValGrid([
    ['Velocity Ratio (Vj/Va)', `${results.fundamentals.velocityRatioVjVa.toFixed(2)}`],
    ['Recirculation (Rect/Round)', `${results.fundamentals.recirculationRectPct.toFixed(1)}% / ${results.fundamentals.recirculationRoundPct.toFixed(1)}%`],
    ['Pressure Ratio (min 5.0)', `${results.thermalDesign.pressureRatio.toFixed(2)}`],
    ['Fan Coverage (min 30%)', `${results.thermalDesign.fanCoveragePct.toFixed(1)}%`],
    ['Fan Axial Thrust', `${results.thermalDesign.fanAxialThrustKn.toFixed(2)} kN`],
    ['MRL Stack Efficiency', `${results.thermalDesign.mrlStackEffPct.toFixed(1)}% (vs Hudson 70%)`],
  ]);

  // =========================================================================
  // TAB 6 — ANALISIS KEBISINGAN AKUSTIK
  // =========================================================================
  newTabPage(
    6,
    isId ? 'Analisis Kebisingan Akustik (CTI ATC-128 & ISO 9613-2)' : 'Acoustic Noise Analysis (CTI ATC-128 & ISO 9613-2)',
    isId ? 'Kartu ringkasan, slider, spektrum pita oktaf, directivitas polar & peluruhan jarak' : 'Summary KPIs, sliders, octave spectrum, polar directivity & distance decay',
  );
  drawKpis([
    ['Total LwA', `${results.totalSoundPowerDba.toFixed(1)} dBA`, 'Sound power'],
    [`SPL @ ${params.observerDistM}m`, `${results.splAtObserverDba.toFixed(1)} dBA`, results.noiseStatus.toUpperCase()],
    ['SPL @ 15m / 50m', `${results.splAt15mDba.toFixed(1)} / ${results.splAt50mDba.toFixed(1)}`, 'dBA'],
    ['Fan / Water / Mech', `${results.soundPowerFanDba.toFixed(0)}/${results.soundPowerWaterDba.toFixed(0)}/${results.soundPowerMechDba.toFixed(0)}`, 'dBA'],
    ['BPF', `${results.bpfHz.toFixed(1)} Hz`, `${params.fanBlades} blades`],
  ]);
  ensureSpace(64);
  drawBarChartBox(
    M, y, 108, 56,
    `Octave-Band Spectrum @ ${params.observerDistM}m (dBA)`,
    results.octaveBands.map((b) => b.label),
    [{ name: 'dBA', values: results.octaveBands.map((b) => b.splAtDistA), color: [15, 23, 42] }],
  );
  // Vector Polar Directivity Diagram
  const pxC = M + 148;
  const pyC = y + 29;
  const pR = 20;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(M + 111, y, CW - 111, 56, 1.2, 1.2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.0);
  doc.setTextColor(15, 23, 42);
  doc.text('Polar Directivity (dBA)', pxC, y + 4.5, { align: 'center' });
  doc.setDrawColor(226, 232, 240);
  [0.5, 0.75, 1.0].forEach((f) => doc.circle(pxC, pyC, pR * f));
  const maxSplP = Math.max(...data.polarDirectivity.map((p) => p.splDba), 40);
  doc.setDrawColor(220, 38, 38);
  doc.setLineWidth(0.5);
  data.polarDirectivity.forEach((p, idx) => {
    const next = data.polarDirectivity[(idx + 1) % data.polarDirectivity.length];
    const r1 = (p.splDba / maxSplP) * pR;
    const r2 = (next.splDba / maxSplP) * pR;
    const a1 = (p.angleDeg * Math.PI) / 180;
    const a2 = (next.angleDeg * Math.PI) / 180;
    doc.line(pxC + r1 * Math.cos(a1), pyC - r1 * Math.sin(a1), pxC + r2 * Math.cos(a2), pyC - r2 * Math.sin(a2));
    if (idx % 3 === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5);
      doc.setTextColor(71, 85, 105);
      doc.text(`${p.angleDeg}° (${p.splDba})`, pxC + (pR + 4.5) * Math.cos(a1), pyC - (pR + 4.5) * Math.sin(a1) + 1.2, { align: 'center' });
    }
  });
  y += 60;
  ensureSpace(54);
  drawLineChartBox(
    M, y, CW, 48,
    'SPL Distance Decay Curve (1m - 200m, dBA) vs Regulatory Limits',
    data.noiseDistance.map((p) => `${p.distance}m`),
    [{ name: 'SPL (dBA)', values: data.noiseDistance.map((p) => p.spl), color: [79, 70, 229] }],
    { val: 70, color: [220, 38, 38], label: 'Industrial 70 dBA' },
  );
  y += 52;
  drawTable(
    ['Angle', 'SPL (dBA)', 'Distance', 'SPL (dBA)', 'Limit 70 dBA'],
    data.noiseDistance.slice(0, 12).map((d, i) => ({
      cells: [
        `${data.polarDirectivity[i]?.angleDeg ?? 0} deg`,
        `${data.polarDirectivity[i]?.splDba.toFixed(1) ?? '-'}`,
        `${d.distance} m`,
        `${d.spl.toFixed(1)}`,
        d.spl <= 70 ? 'PASS' : 'EXCEED',
      ],
    })),
    [32, 34, 34, 36, CW - 136],
    6.1,
    4.6,
  );

  // =========================================================================
  // TAB 7 — KURVA PERFORMA
  // =========================================================================
  newTabPage(
    7,
    isId ? 'Kurva Performa, Afinitas VFD, Optimasi CoC & Sensitivitas' : 'Performance, VFD Affinity, CoC Optimization & Sensitivity Curves',
  );
  ensureSpace(112);
  drawLineChartBox(
    M, y, 91, 50,
    'Characteristic Curve: KaV/L vs L/G',
    data.characteristicCurve.map((p) => p.lg.toFixed(2)),
    [
      { name: 'Available', values: data.characteristicCurve.map((p) => p.available), color: [15, 118, 110] },
      { name: 'Demand', values: data.characteristicCurve.map((p) => p.demand), color: [220, 38, 38] },
    ],
  );
  drawLineChartBox(
    M + 95, y, CW - 95, 50,
    'VFD Affinity Curve: Power (kW) & Duty (MW)',
    data.vfdCurve.map((p) => `${p.vfd}%`),
    [
      { name: 'Power kW', values: data.vfdCurve.map((p) => p.powerKw), color: [245, 158, 11] },
      { name: 'Duty MW*10', values: data.vfdCurve.map((p) => p.dutyMw * 10), color: [2, 132, 199] },
    ],
  );
  y += 54;
  drawLineChartBox(
    M, y, 91, 50,
    'Makeup Water Optimization vs CoC (m3/h)',
    data.cocCurve.map((p) => `${p.coc}x`),
    [
      { name: 'Makeup', values: data.cocCurve.map((p) => p.makeup), color: [15, 23, 42] },
      { name: 'Blowdown', values: data.cocCurve.map((p) => p.blowdown), color: [245, 158, 11] },
    ],
  );
  drawLineChartBox(
    M + 95, y, CW - 95, 50,
    'Wet-Bulb Sensitivity: T_cold & Approach (C)',
    data.wetBulbCurve.map((p) => `${p.twb}C`),
    [
      { name: 'T_cold C', values: data.wetBulbCurve.map((p) => p.tCold), color: [220, 38, 38] },
      { name: 'Approach C', values: data.wetBulbCurve.map((p) => p.approach), color: [3, 105, 161] },
    ],
  );
  y += 54;
  subHeading(isId ? 'Ringkasan Titik Kurva Afinitas VFD' : 'VFD Affinity Data Points');
  drawTable(
    ['VFD %', 'Power (kW)', 'Heat Duty (MW)', 'Approach (C)', 'SPL (dBA)'],
    data.vfdCurve.map((p) => ({
      cells: [`${p.vfd}%`, p.powerKw.toFixed(1), p.dutyMw.toFixed(2), p.approach.toFixed(1), p.spl.toFixed(1)],
      highlight: Math.abs(p.vfd - params.vfdPercent) <= 5,
    })),
    [32, 38, 40, 38, CW - 148],
    6.3,
    4.9,
  );

  // =========================================================================
  // TAB 8 — RUMUS & KALKULATOR
  // =========================================================================
  newTabPage(
    8,
    isId ? 'Rumus & Kalkulator Teknik Lengkap' : 'Complete Engineering Formulas & Equations',
    isId ? 'Persamaan inti termodinamika, CFD, FEA, akustik & kimia air beserta nilai hitung langsung' : 'Governing thermodynamic, CFD, FEA, acoustic & water equations with live values',
  );
  data.formulas.forEach((f) => {
    ensureSpace(22);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(M, y, CW, 19.5, 1.2, 1.2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(15, 23, 42);
    doc.text(safeStr(`[${f.category}] ${f.title}`), M + 2.5, y + 4.3);
    doc.setFont('courier', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(3, 105, 161);
    doc.text(safeStr(f.plainEq).slice(0, 105), M + 2.5, y + 9.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(71, 85, 105);
    doc.text(safeStr(`Live: ${f.liveValue}`), M + CW - 2.5, y + 4.3, { align: 'right' });
    doc.text(safeStr(f.desc).slice(0, 130), M + 2.5, y + 13.5);
    doc.setTextColor(100, 116, 139);
    doc.text(safeStr(`Ref: ${f.reference}`).slice(0, 130), M + 2.5, y + 17.5);
    y += 21.5;
  });

  // =========================================================================
  // TAB 9 — KUALITAS AIR, LSI, ANTI-BIOFILM/ANTI-SCALE, KIMIA & JADWAL UJI
  // =========================================================================
  newTabPage(
    9,
    isId ? 'Kualitas Air, LSI/RSI, Anti-Biofilm/Anti-Scale & BMP' : 'Water Quality, LSI/RSI, Anti-Biofilm/Anti-Scale & BMP',
    isId ? 'Parameter kimia, kurva makeup, profil LSI, Tabel 3/4, kalkulator biosida/kerak, kimia & jadwal uji' : 'Chemistry sliders, makeup curve, LSI profile, Tables 3/4, biocide/scale calc, chemicals & schedule',
  );
  drawKpis([
    ['LSI / RSI', `${wq.lsi >= 0 ? '+' : ''}${wq.lsi.toFixed(2)} / ${wq.rsi.toFixed(2)}`, wq.lsiStatus.toUpperCase()],
    ['pH / pHs', `${wq.effectivePh.toFixed(2)} / ${wq.pHs.toFixed(2)}`, params.useAcidControl ? 'Acid ON' : 'Natural'],
    ['TDS / Ca / Alk', `${wq.tdsPpm.toFixed(0)}`, `Ca ${wq.caPpm.toFixed(0)} | Alk ${wq.alkPpm.toFixed(0)}`],
    ['CR / CoC', wq.concentrationRatioCr.toFixed(3), `CoC ${params.cyclesOfConc.toFixed(1)}x`],
    ['Makeup / Blow', `${wq.makeupGpm.toFixed(0)} / ${wq.blowdownGpm.toFixed(1)}`, `US GPM (Saved ${wq.waterSavedVs2CycPct.toFixed(0)}%)`],
  ]);
  ensureSpace(54);
  drawLineChartBox(
    M, y, 91, 48,
    'Makeup & Blowdown Requirement vs CoC (GPM)',
    data.jeaCurve.map((p) => `${p.coc}x`),
    [
      { name: 'Makeup GPM', values: data.jeaCurve.map((p) => p.makeupGpm), color: [15, 23, 42] },
      { name: 'Blow GPM', values: data.jeaCurve.map((p) => p.blowGpm), color: [245, 158, 11] },
    ],
  );
  drawBarChartBox(
    M + 95, y, CW - 95, 48,
    'LSI Profile vs Cycles of Concentration',
    data.jeaCurve.map((p) => `${p.coc}`),
    [{ name: 'LSI', values: data.jeaCurve.map((p) => p.lsi), color: [2, 132, 199] }],
    { val: 2.0, color: [220, 38, 38], label: 'Severe >2.0' },
  );
  y += 52;
  subHeading(isId ? 'Tabel 3: Estimasi Kualitas Air vs Live Simulation' : 'Table 3: Water Quality Estimate vs Live Simulation');
  drawTable(
    ['Parameter', ...data.jeaTable3.columns, `Live (${params.cyclesOfConc.toFixed(1)}x)`],
    [
      { cells: ['Calcium (ppm)', ...data.jeaTable3.rows[0].vals.map(String), wq.caPpm.toFixed(0)] },
      { cells: ['Sulfate (ppm)', ...data.jeaTable3.rows[1].vals.map(String), wq.sulfatePpm.toFixed(0)] },
      { cells: ['M Alk (ppm)', ...data.jeaTable3.rows[2].vals.map(String), wq.alkPpm.toFixed(0)] },
      { cells: ['Silica (ppm)', ...data.jeaTable3.rows[3].vals.map(String), wq.silicaPpm.toFixed(0)] },
      { cells: ['TDS (ppm)', ...data.jeaTable3.rows[4].vals.map(String), wq.tdsPpm.toFixed(0)] },
      { cells: ['pH (SU)', ...data.jeaTable3.rows[5].vals.map(String), wq.effectivePh.toFixed(2)] },
      { cells: ['LSI', ...data.jeaTable3.rows[6].vals.map(String), wq.lsi.toFixed(2)], highlight: true },
    ],
    [38, 24, 24, 24, 24, CW - 134],
    6.1,
    4.6,
  );
  subHeading(isId ? 'Tabel 4: Referensi Makeup (1000 gpm, dT=10F)' : 'Table 4: Makeup Reference (1000 gpm, dT=10F)');
  drawTable(
    ['Cycles', 'Blowdown (GPM)', 'Makeup (GPM)', 'Evaporation (GPM)'],
    data.jeaTable4.map((b) => ({ cells: [`${b.cycles} cyc`, b.blowdownGpm.toFixed(1), b.makeupGpm.toFixed(1), b.evapGpm.toFixed(1)] })),
    [38, 48, 48, CW - 134],
    6.1,
    4.5,
  );

  // Anti-Biofilm & Anti-Scale Calculator Section
  subHeading(isId ? 'Kalkulator Anti-Biofilm & Anti-Scale (Tersinkronisasi)' : 'Anti-Biofilm & Anti-Scale Calculator (Live Synced)');
  const bs = data.bioScale;
  drawKeyValGrid([
    ['System Volume V_sys', `${bs.volumeM3.toFixed(1)} m3`],
    ['Holding Time Index T1/2', `${bs.htiHours.toFixed(1)} jam`],
    ['Biofilm Risk / Avg Temp', `${bs.bioRiskScore}/100 @ ${bs.tAvgC.toFixed(1)} C`],
    ['Biocide Default', `${bs.biocideName}`],
    ['Biocide Slug (kg / L)', `${bs.bioSlugKg.toFixed(2)} kg / ${bs.bioSlugL.toFixed(2)} L`],
    ['Dispersant Pairing', `${bs.dispersantKg.toFixed(2)} kg / ${bs.dispersantL.toFixed(2)} L`],
    ['Biocide Monthly / Cost', `${bs.bioMonthlyKg.toFixed(1)} kg | Rp ${Math.round(bs.bioMonthlyCostIdr).toLocaleString('id-ID')}`],
    ['Antiscalant (Mo-Free)', `${bs.scaleAgentName}`],
    ['Feed Pump / Startup', `${bs.scaleFeedLPerHr.toFixed(3)} L/h | ${bs.scaleStartupKg.toFixed(2)} kg`],
    ['Max Safe CoC / PO4', `${bs.maxSafeCoc.toFixed(1)}x | ${bs.equivPo4Ppm.toFixed(1)} mg/L (${bs.po4Compliant ? 'OK' : 'HIGH'})`],
    ['Antiscalant Monthly', `${bs.scaleMonthlyKg.toFixed(1)} kg | Rp ${Math.round(bs.scaleMonthlyCostIdr).toLocaleString('id-ID')}`],
    ['H2SO4 98% (pH 7.6)', `${bs.acidLPerHr.toFixed(3)} L/h | ${bs.acidMonthlyKg.toFixed(1)} kg/bln`],
  ]);
  ensureSpace(50);
  drawBarChartBox(
    M, y, CW, 44,
    'Scaling Stress vs CoC (%) — Calcium, Silica & Gypsum (PBTC Limit = 100%)',
    bs.riskCurve.map((r) => r.coc),
    [
      { name: 'CaCO3 %', values: bs.riskCurve.map((r) => r.caPct), color: [2, 132, 199] },
      { name: 'SiO2 %', values: bs.riskCurve.map((r) => r.silPct), color: [245, 158, 11] },
      { name: 'Ca*SO4 %', values: bs.riskCurve.map((r) => r.gypPct), color: [15, 118, 110] },
    ],
    { val: 100, color: [220, 38, 38], label: '100% Limit' },
  );
  y += 48;

  // Table 1 Conditioning Chemicals
  subHeading(isId ? 'Tabel 1: Bahan Kimia Kondisioning Air' : 'Table 1: Conditioning Chemicals');
  drawTable(
    [isId ? 'Bahan Kimia' : 'Chemical', isId ? 'Fungsi' : 'Use', isId ? 'Aplikasi' : 'App', 'Max Conc', 'Status'],
    data.chemicals.map((c) => ({
      cells: [
        isId ? c.nameId : c.nameEn,
        isId ? c.useId : c.useEn,
        isId ? c.applicationId : c.applicationEn,
        c.maxConc,
        c.status.toUpperCase(),
      ],
      danger: c.status === 'prohibited',
    })),
    [66, 40, 26, 30, CW - 162],
    5.8,
    5.2,
  );

  // Table 2 Monitoring Schedule
  subHeading(isId ? 'Tabel 2: Jadwal Pemantauan Minimum' : 'Table 2: Minimum Monitoring Schedule');
  drawTable(
    [isId ? 'Frekuensi' : 'Frequency', isId ? 'Daftar Pemeriksaan' : 'Required Checks'],
    data.monitoring.map((m) => ({
      cells: [
        isId ? m.freqId : m.freqEn,
        (isId ? m.tasksId : m.tasksEn).join(' | '),
      ],
    })),
    [34, CW - 34],
    5.9,
    7.2,
  );

  // Stamp transparent MST Pasti Nempel watermark & page numbers on EVERY page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    stampWatermarkOnPdf(doc, { asset, isA3Sheet: false });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(100, 116, 139);
    doc.text(`${p} / ${totalPages}`, PAGE_W / 2, PAGE_H - 5.5, { align: 'center' });
  }

  doc.save(`CoolWorks_${active.id}_Full_9Tab_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
}
