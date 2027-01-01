import { jsPDF } from 'jspdf';
import { TOWER_PARTS } from '../data/parts';
import { getPartDrawingSpec } from '../data/partDrawingSpecs';
import { renderPartSnapshotOffscreen } from '../components/Part3DPreview';
import type { Lang, PartDef, SimParams, SimResults } from '../types/engineering';
import { ensureWatermarkAsset, stampWatermarkOnPdf } from './watermark';

/** Draw ISO 5457 A3 Landscape double border + alphanumeric zone grid (1–8, A–F) */
function drawIsoA3Frame(doc: jsPDF) {
  const W = 420;
  const H = 297;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.7);
  doc.rect(6, 6, W - 12, H - 12);
  doc.setLineWidth(0.3);
  doc.rect(10, 10, W - 20, H - 20);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  for (let i = 0; i < 8; i++) {
    const x = 35 + i * 50;
    doc.text(String(i + 1), x, 8.8, { align: 'center' });
    doc.text(String(i + 1), x, H - 7, { align: 'center' });
  }
  ['A', 'B', 'C', 'D', 'E', 'F'].forEach((ch, i) => {
    const y = 34 + i * 46;
    doc.text(ch, 8, y, { align: 'center' });
    doc.text(ch, W - 8, y, { align: 'center' });
  });
}

/** Draw ISO A3 Landscape SHEET 00 — General Arrangement & Technical Datasheet (CW-{model}-GA-001) */
function drawGaSheet00OnPdf(
  doc: jsPDF,
  lang: Lang,
  params: SimParams,
  results: SimResults,
  revOptions?: { revCode?: string; revStamp?: string },
) {
  const isId = lang === 'id';
  const revCode = revOptions?.revCode ?? 'REV A';
  const revStamp = revOptions?.revStamp ?? 'REV A · 3D SYNCED';
  const modelId = params.seriesModelId ?? 'XF-250';
  const cells = Math.max(1, Math.min(5, params.seriesCells ?? 1));
  const widthMm = Math.round(params.towerWidth * 1000);
  const lengthMm = Math.round(params.towerWidth * cells * 1000);
  const casingHeightMm = Math.round(params.towerHeight * 1000);
  const totalHeightMm = Math.round((params.towerHeight + Math.max(0.95, params.fanDiameter * 0.72)) * 1000);
  const stackDiaMm = Math.round(params.fanDiameter * 1000);
  const fillMm = Math.round(params.fillHeight * 1000);
  const fillFrac = Math.max(0.45, Math.min(0.9, (params.fillHeight / 1.8) * 0.72));
  const fillBoxH = Math.round(36 * fillFrac);

  drawIsoA3Frame(doc);

  // Header strip
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `GENERAL ARRANGEMENT & DATASHEET · ${modelId} (${cells} ${cells > 1 ? 'CELLS' : 'CELL'} CROSSFLOW COOLING TOWER)`,
    16,
    17,
  );
  doc.setFont('courier', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text('UNITS: mm · FASTENERS: SS316 · ISO 2768-mK', 262, 17, { align: 'right' });
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(16, 19.5, 262, 19.5);

  // View boxes (left area)
  doc.rect(16, 22, 118, 116); // Front Elevation (+X)
  doc.rect(138, 22, 124, 116); // Section A-A
  doc.rect(16, 142, 118, 92); // Top Plan View

  // --- VIEW 1: FRONT ELEVATION (+X) ---
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.45);
  // Datum line
  doc.line(24, 115, 126, 115);
  doc.setFont('courier', 'normal');
  doc.setFontSize(5.4);
  doc.setTextColor(51, 65, 85);
  doc.text('EL. ±0.000', 25, 113.5);
  // Centerline
  doc.setDrawColor(3, 105, 161);
  doc.setLineWidth(0.25);
  doc.setLineDashPattern([4, 1.5, 1, 1.5], 0);
  doc.line(75, 29, 75, 118);
  doc.setLineDashPattern([], 0);
  // Steel legs + girder
  doc.setDrawColor(15, 23, 42);
  doc.setFillColor(203, 213, 225);
  doc.rect(42, 95, 3.2, 20, 'FD');
  doc.rect(105, 95, 3.2, 20, 'FD');
  doc.rect(40, 93, 70, 3, 'FD');
  // Trapezoidal FRP Basin
  doc.setFillColor(244, 242, 236);
  doc.setLineWidth(0.5);
  doc.lines(
    [
      [68, 0],
      [-6, 21],
      [-56, 0],
      [-6, -21],
    ],
    41,
    93,
    [1, 1],
    'FD',
    true,
  );
  // Casing box + horizontal corrugations
  doc.setFillColor(248, 250, 252);
  doc.rect(41, 52, 68, 41, 'FD');
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.2);
  for (let cy = 57; cy < 91; cy += 4.5) doc.line(42, cy, 108, cy);
  // Louvers (±Z)
  doc.setDrawColor(15, 23, 42);
  doc.setFillColor(226, 232, 240);
  doc.rect(37, 92 - fillBoxH, 4, fillBoxH, 'FD');
  doc.rect(109, 92 - fillBoxH, 4, fillBoxH, 'FD');
  // Access door
  doc.setFillColor(255, 255, 255);
  doc.rect(66, 63, 18, 24, 'FD');
  doc.rect(67.5, 64.5, 15, 21, 'D');
  // Fan deck + stack
  doc.setFillColor(226, 232, 240);
  doc.rect(39, 49, 72, 3.5, 'FD');
  doc.setFillColor(241, 245, 249);
  const sHalf = Math.max(9, Math.min(18, (params.fanDiameter / 2.0) * 14));
  doc.lines(
    [
      [sHalf * 1.9, 0],
      [sHalf * 0.2, 13],
      [-sHalf * 2.3, 0],
      [sHalf * 0.2, -13],
    ],
    75 - sHalf * 0.95,
    36,
    [1, 1],
    'FD',
    true,
  );
  // Motor + drive guard peeking above stack
  doc.setFillColor(15, 118, 110);
  doc.rect(79, 32, 9, 4, 'FD');
  // Dimensions Front
  doc.setFont('courier', 'bold');
  doc.setFontSize(6.2);
  doc.setTextColor(15, 23, 42);
  doc.setLineWidth(0.25);
  doc.line(41, 121, 109, 121);
  doc.text(`W = ${widthMm} mm`, 75, 125, { align: 'center' });
  doc.line(62, 31, 88, 31);
  doc.text(`Ø${stackDiaMm} mm`, 75, 29, { align: 'center' });
  doc.line(30, 36, 30, 115);
  doc.text(`H_tot=${totalHeightMm}`, 27, 76, { angle: 90, align: 'center' });
  doc.line(35, 52, 35, 93);
  doc.text(`H2=${casingHeightMm}`, 33.5, 72, { angle: 90, align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.text('FRONT ELEVATION (+X) · SCALE 1:75', 75, 133.5, { align: 'center' });

  // --- VIEW 2: SECTION A-A ---
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.45);
  doc.line(146, 115, 254, 115);
  doc.setDrawColor(3, 105, 161);
  doc.setLineWidth(0.25);
  doc.setLineDashPattern([4, 1.5, 1, 1.5], 0);
  doc.line(200, 29, 200, 118);
  doc.setLineDashPattern([], 0);
  // Outer portal frame columns
  doc.setDrawColor(15, 23, 42);
  doc.setFillColor(203, 213, 225);
  doc.rect(164, 52, 3.2, 63, 'FD');
  doc.rect(232.8, 52, 3.2, 63, 'FD');
  doc.rect(182, 52, 2.2, 41, 'FD');
  doc.rect(215.8, 52, 2.2, 41, 'FD');
  doc.rect(182, 91, 36, 2.2, 'FD');
  // Cold water pool inside basin
  doc.setFillColor(244, 242, 236);
  doc.rect(164, 93, 72, 22, 'D');
  doc.setFillColor(186, 230, 253);
  doc.setDrawColor(2, 132, 199);
  doc.rect(167, 102, 66, 11, 'FD');
  doc.setFont('courier', 'bold');
  doc.setFontSize(5.8);
  doc.setTextColor(12, 74, 110);
  doc.text(`WL · T_out = ${results.tColdPredicted.toFixed(1)} °C`, 200, 109, { align: 'center' });
  // Fill banks + drift eliminators
  doc.setDrawColor(3, 105, 161);
  doc.setFillColor(224, 242, 254);
  doc.rect(167.2, 91 - fillBoxH, 12.5, fillBoxH, 'FD');
  doc.rect(220.3, 91 - fillBoxH, 12.5, fillBoxH, 'FD');
  doc.setFillColor(15, 118, 110);
  doc.setDrawColor(15, 23, 42);
  doc.rect(179.7, 91 - fillBoxH, 2.3, fillBoxH, 'FD');
  doc.rect(218, 91 - fillBoxH, 2.3, fillBoxH, 'FD');
  // Top hot water basins
  doc.setFillColor(241, 239, 233);
  doc.rect(164, 48, 20, 4.5, 'FD');
  doc.rect(216, 48, 20, 4.5, 'FD');
  // Fan stack + blades + gearbox + motor
  doc.setDrawColor(15, 23, 42);
  doc.lines([[sHalf * 0.2, -13]], 200 - sHalf * 1.15, 49, [1, 1], 'D', false);
  doc.lines([[-sHalf * 0.2, -13]], 200 + sHalf * 1.15, 49, [1, 1], 'D', false);
  doc.setFillColor(3, 105, 161);
  doc.rect(200 - sHalf * 0.9, 41, sHalf * 1.8, 2, 'FD');
  doc.setFillColor(51, 65, 85);
  doc.rect(197, 32, 6, 4, 'FD');
  doc.line(203, 34, 211, 34);
  doc.setFillColor(13, 110, 102);
  doc.rect(211, 32, 8, 4, 'FD');
  // Crossflow air arrows (blue dashed)
  doc.setDrawColor(2, 132, 199);
  doc.setLineDashPattern([2.5, 1.5], 0);
  doc.line(149, 76, 193, 76);
  doc.line(193, 76, 193, 30);
  doc.line(251, 76, 207, 76);
  doc.line(207, 76, 207, 30);
  doc.setLineDashPattern([], 0);
  doc.setFont('courier', 'bold');
  doc.setFontSize(5.8);
  doc.setTextColor(15, 23, 42);
  doc.text(`FILL=${fillMm}mm`, 243, 74, { angle: 90, align: 'center' });
  doc.text(`LV ${params.louverAngleDeg}°`, 156, 70, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.text('SECTION A-A (CROSSFLOW INTERNAL) · SCALE 1:75', 200, 133.5, { align: 'center' });

  // --- VIEW 3: TOP PLAN VIEW (MULTI-CELL 1..5) ---
  const planX = 28;
  const planY = 152;
  const planW = 94;
  const planH = 56;
  const cellW = planW / cells;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.rect(planX, planY, planW, planH, 'FD');
  doc.setFillColor(241, 239, 233);
  doc.rect(planX + 1.5, planY + 1.5, planW - 3, 10, 'FD');
  doc.rect(planX + 1.5, planY + planH - 11.5, planW - 3, 10, 'FD');
  const rBlade = Math.min(cellW * 0.34, 12);
  for (let c = 0; c < cells; c++) {
    const cx = planX + cellW * (c + 0.5);
    const cy = planY + planH / 2;
    if (c > 0) {
      doc.setLineDashPattern([2, 1.5], 0);
      doc.line(planX + cellW * c, planY, planX + cellW * c, planY + planH);
      doc.setLineDashPattern([], 0);
    }
    doc.setFillColor(226, 232, 240);
    doc.circle(cx, cy, rBlade + 2.2, 'FD');
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(3, 105, 161);
    doc.circle(cx, cy, rBlade + 0.4, 'FD');
    for (let bi = 0; bi < params.fanBlades; bi++) {
      const ang = (bi / params.fanBlades) * Math.PI * 2;
      doc.setDrawColor(3, 105, 161);
      doc.setLineWidth(1.2);
      doc.line(
        cx + Math.cos(ang) * 2.2,
        cy + Math.sin(ang) * 2.2,
        cx + Math.cos(ang) * (rBlade - 0.8),
        cy + Math.sin(ang) * (rBlade - 0.8),
      );
    }
    doc.setLineWidth(0.35);
    doc.setFillColor(51, 65, 85);
    doc.setDrawColor(15, 23, 42);
    doc.circle(cx, cy, 2, 'FD');
    doc.setFillColor(13, 110, 102);
    doc.rect(cx - 3.2, cy + rBlade + 1.8, 6.4, 3.2, 'FD');
    doc.setFont('courier', 'normal');
    doc.setFontSize(4.6);
    doc.text(`C${c + 1}`, cx, planY + 6.5, { align: 'center' });
  }
  // Cut line A-A
  doc.setDrawColor(3, 105, 161);
  doc.setLineDashPattern([4, 1.5, 1, 1.5], 0);
  doc.line(planX + planW / 2, planY - 5, planX + planW / 2, planY + planH + 5);
  doc.setLineDashPattern([], 0);
  doc.setFont('courier', 'bold');
  doc.setFontSize(6);
  doc.setTextColor(15, 23, 42);
  doc.text(`L = ${lengthMm} mm`, planX + planW / 2, planY + planH + 8, { align: 'center' });
  doc.text(`W=${widthMm}`, planX - 3.5, planY + planH / 2, { angle: 90, align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.text(`TOP PLAN (${params.fanBlades} BLADES · Ø${stackDiaMm}) · 1:100`, 75, 229, { align: 'center' });

  // --- RIGHT PANEL: DESIGN & OPERATING SCHEDULE DATASHEET ---
  const sx = 266;
  const sw = 138;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.45);
  doc.rect(sx, 22, sw, 82);
  doc.setFillColor(15, 23, 42);
  doc.rect(sx, 22, sw, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.9);
  doc.setTextColor(255, 255, 255);
  doc.text('DESIGN & OPERATING SCHEDULE (DATASHEET)', sx + 3, 27);

  const schedRows: [string, string][] = [
    ['Model / Cell Count', `${modelId} (${cells} ${cells > 1 ? 'Cells' : 'Cell'})`],
    ['Overall L × W × H', `${lengthMm} × ${widthMm} × ${totalHeightMm} mm`],
    ['Fill Height / Media', `${fillMm} mm · ${params.fillType}`],
    ['Axial Fan Ø / Blades', `Ø${stackDiaMm} mm · ${params.fanBlades}B @ ${params.bladePitchDeg.toFixed(1)}°`],
    ['Inlet Louver Angle', `${params.louverAngleDeg}° (Both ±Z Faces)`],
    ['FRP Casing Thickness', `${params.casingThicknessMm} mm (Corrugated KD)`],
    ['Water Flow Rate', `${params.waterFlowM3h} m³/h`],
    ['T_hot → T_cold (T_wb)', `${params.tHot.toFixed(1)} → ${results.tColdPredicted.toFixed(1)} °C (${params.tWetBulb.toFixed(1)}°C)`],
    ['Thermal Duty (Q)', `${(results.heatDutyKw / 1000).toFixed(2)} MW / ${results.heatDutyRt.toFixed(0)} RT`],
    ['Fan RPM / Power / ΔP', `${results.fanRpm.toFixed(0)} RPM · ${results.motorPowerKw.toFixed(1)} kW · ${results.totalStaticPressurePa.toFixed(0)} Pa`],
    ['FEA SF_min / SPL', `${results.minFos.toFixed(2)}× · ${results.splAtObserverDba.toFixed(1)} dBA @${params.observerDistM}m`],
  ];
  schedRows.forEach(([k, v], i) => {
    const ry = 35 + i * 6.2;
    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(sx + 0.5, ry - 4.2, sw - 1, 6.2, 'F');
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(51, 65, 85);
    doc.text(k, sx + 2.5, ry);
    doc.setFont('courier', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(v, sx + sw - 2.5, ry, { align: 'right' });
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.15);
    doc.line(sx + 2, ry + 1.8, sx + sw - 2, ry + 1.8);
  });

  // --- GENERAL ENGINEERING NOTES ---
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.4);
  doc.rect(sx, 108, sw, 30);
  doc.setFillColor(226, 232, 240);
  doc.rect(sx, 108, sw, 6, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(15, 23, 42);
  doc.text('GENERAL ENGINEERING NOTES', sx + 2.5, 112.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.7);
  doc.setTextColor(51, 65, 85);
  const gNotes = [
    '1. DIMENSIONS IN mm UNLESS NOTED. TOLERANCE: ISO 2768-mK.',
    '2. KNOCKDOWN SYSTEM: JOINTS BOLTED W/ SS316 + EPDM GROMMETS.',
    '3. OPEN-TOP INVERTED TRAPEZOID FRP BASIN W/ WRAPPED NOZZLES.',
    '4. X-BRACING ON INNER FILLER FACE; FLOOR TIE-BEAM IN PLENUM.',
    '5. ACCESS LADDER TIED AT 2 CHASSIS BEAMS ONLY (NO MID-WALL).',
  ];
  gNotes.forEach((ln, i) => doc.text(ln, sx + 2.5, 118.2 + i * 4.2));

  // --- BILL OF MATERIALS (MAIN 12 COMPONENTS) ---
  const bx = 138;
  const by = 142;
  const bw = 266;
  const topBom = TOWER_PARTS.slice(0, 12);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.4);
  doc.rect(bx, by, bw, 92);
  doc.setFillColor(15, 23, 42);
  doc.rect(bx, by, bw, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.3);
  doc.setTextColor(255, 255, 255);
  doc.text('NO', bx + 3, by + 4.8);
  doc.text('CODE', bx + 13, by + 4.8);
  doc.text(isId ? 'KOMPONEN UTAMA (LIHAT SHEET 01–26)' : 'COMPONENT DESCRIPTION (SEE SHEETS 01–26)', bx + 42, by + 4.8);
  doc.text('MATERIAL SPEC', bx + 158, by + 4.8);
  doc.text('QTY', bx + 232, by + 4.8);
  doc.text('MASS', bx + 247, by + 4.8);

  topBom.forEach((p, idx) => {
    const ry = by + 7 + idx * 7.08;
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(bx + 0.3, ry, bw - 0.6, 7.08, 'F');
    }
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.15);
    doc.line(bx, ry + 7.08, bx + bw, ry + 7.08);
    doc.setFont('courier', 'bold');
    doc.setFontSize(5.9);
    doc.setTextColor(3, 105, 161);
    doc.text(String(idx + 1).padStart(2, '0'), bx + 3, ry + 4.6);
    doc.text(p.code, bx + 13, ry + 4.6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text((isId ? p.nameId : p.nameEn).slice(0, 48), bx + 42, ry + 4.6);
    doc.setTextColor(71, 85, 105);
    doc.text(p.material.slice(0, 32), bx + 158, ry + 4.6);
    doc.setFont('courier', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(String(p.qty), bx + 233, ry + 4.6);
    doc.text(`${p.massKg}kg`, bx + 247, ry + 4.6);
  });

  // --- ISO 7200 TITLE BLOCK (3RD ANGLE PROJECTION) ---
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.55);
  doc.rect(16, 238, 388, 44);
  doc.line(156, 238, 156, 282);
  doc.line(268, 238, 268, 282);
  doc.line(338, 238, 338, 282);
  doc.line(156, 260, 404, 260);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(`CoolWorks ${modelId}`, 22, 249);
  doc.setFontSize(7.6);
  doc.setTextColor(3, 105, 161);
  doc.text('GENERAL ASSEMBLY DATASHEET (SHEET 00)', 22, 258);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  doc.text('Crossflow Knockdown FRP Cooling Tower · Full Assembly & Specs', 22, 268);
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.2);
  doc.text(`${revStamp} · OP MASS ${results.totalOperatingMassTon.toFixed(1)} t`, 22, 276);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.setTextColor(100, 116, 139);
  doc.text('DRAWING NO.', 161, 244);
  doc.text('STANDARD / TOLERANCE', 161, 266);
  doc.text('3RD ANGLE / SCALE', 273, 244);
  doc.text('OP. MASS / DRY MASS', 273, 266);
  doc.text('SHEET / SIZE', 343, 244);
  doc.text('REV / STATUS', 343, 266);

  doc.setFont('courier', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(15, 23, 42);
  doc.text(`CW-${modelId}-GA-001`, 161, 254);
  doc.setFontSize(8.2);
  doc.text('ISO 128 · ASME Y14.5', 161, 276);
  doc.text('1:75 / 1:100 · mm', 273, 254);
  doc.text(`${results.totalOperatingMassTon.toFixed(1)} / ${results.dryMassTon.toFixed(1)} t`, 273, 276);
  doc.setFontSize(10);
  doc.text('00 / 26 · A3', 343, 254);
  doc.setTextColor(3, 105, 161);
  doc.text(`${revCode} · GA`, 343, 276);
}

/** Draw a single ISO A3 Landscape Mechanical CAD sheet straight onto a jsPDF page */
function drawPartSheetOnPdf(
  doc: jsPDF,
  lang: Lang,
  part: PartDef,
  snapshotUrl: string,
) {
  const isId = lang === 'id';
  const spec = getPartDrawingSpec(part.id);
  drawIsoA3Frame(doc);

  // View boxes
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.rect(18, 16, 128, 104); // Front
  doc.rect(152, 16, 114, 104); // Section A-A
  doc.rect(272, 16, 130, 104); // Iso 3D
  doc.rect(18, 126, 128, 104); // Top Plan
  doc.rect(152, 126, 250, 104); // Tech notes & GD&T

  // Front View schematic box
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(15, 23, 42);
  doc.text(`FRONT VIEW (${spec.scale})`, 82, 116, { align: 'center' });
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.rect(42, 42, 80, 44);
  doc.setDrawColor(220, 38, 38);
  doc.setLineDashPattern([3, 1.5], 0);
  doc.line(82, 26, 82, 98);
  doc.setLineDashPattern([], 0);
  doc.setFontSize(7.2);
  doc.setTextColor(220, 38, 38);
  doc.text('A-A', 85, 30);
  doc.setTextColor(15, 23, 42);
  doc.setFont('courier', 'bold');
  doc.text(`${spec.lengthMm} mm`, 82, 100, { align: 'center' });
  doc.text(`${spec.heightMm} mm`, 32, 64, { angle: 90, align: 'center' });

  // Section A-A schematic
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.text(`SECTION A-A (t = ${spec.wallThickMm} mm)`, 209, 116, { align: 'center' });
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(15, 23, 42);
  doc.rect(182, 40, 54, 48, 'FD');
  doc.setFillColor(255, 255, 255);
  doc.rect(192, 50, 34, 28, 'FD');
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.2);
  doc.text(spec.outerDiaMm ? `OD Ø${spec.outerDiaMm}` : `W ${spec.widthMm} mm`, 209, 100, { align: 'center' });

  // Top Right: Embedded 3D Isometric Picture!
  doc.setFillColor(15, 23, 42);
  doc.rect(272, 16, 130, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`ISOMETRIC 3D VIEW · ${part.code} (NTS)`, 276, 22);
  if (snapshotUrl && snapshotUrl.startsWith('data:image/')) {
    try {
      doc.addImage(snapshotUrl, 'PNG', 274, 27, 126, 91, undefined, 'FAST');
    } catch {
      // skip if image decode fails
    }
  }

  // Top Plan View
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(15, 23, 42);
  doc.text('TOP PLAN VIEW', 82, 226, { align: 'center' });
  doc.setDrawColor(15, 23, 42);
  if (spec.outerDiaMm) {
    doc.circle(82, 174, 30);
    doc.circle(82, 174, 18);
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.2);
    doc.text(`Ø${spec.outerDiaMm} mm`, 82, 214, { align: 'center' });
  } else {
    doc.rect(42, 148, 80, 50);
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.2);
    doc.text(`${spec.lengthMm} × ${spec.widthMm} mm`, 82, 212, { align: 'center' });
  }

  // Technical Notes & GD&T Panel
  doc.setFillColor(30, 41, 59);
  doc.rect(152, 126, 250, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text(isId ? 'SPESIFIKASI TEKNIS, GD&T & CATATAN FABRIKASI' : 'TECHNICAL SPECS, GD&T & FABRICATION NOTES', 157, 132);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  const notes = isId ? spec.notesId : spec.notesEn;
  notes.forEach((n, idx) => {
    doc.text(`${idx + 1}. ${n}`, 158, 146 + idx * 7.5);
  });

  if (spec.boltInfo) {
    doc.setFillColor(248, 250, 252);
    doc.rect(158, 178, 142, 9, 'FD');
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.2);
    doc.text(`INTERFACE: ${spec.boltInfo}`, 161, 184);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(3, 105, 161);
  doc.text('GD&T / FINISH:', 312, 146);
  doc.setFont('courier', 'normal');
  doc.setTextColor(15, 23, 42);
  spec.gdt.forEach((g, idx) => {
    doc.text(`${g.symbol.toUpperCase()}  ${g.tol} mm ${g.datum ? `[${g.datum}]` : ''}`, 312, 155 + idx * 7);
  });
  doc.text(`ROUGHNESS: ${spec.surfaceRa}`, 312, 178);
  doc.text(`TOL: ${spec.toleranceClass}`, 312, 186);

  // Material Strip
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(158, 196, 238, 26, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text(`Material: ${part.material}`, 162, 205);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.text(isId ? part.specId : part.specEn, 162, 213);
  doc.setFont('courier', 'bold');
  doc.text(`Mass: ${part.massKg.toLocaleString()} kg  |  Qty: ${part.qty}  |  Std: ${part.standard}`, 162, 219);

  // ISO 7200 Title Block
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.55);
  doc.rect(18, 238, 384, 44);
  doc.line(156, 238, 156, 282);
  doc.line(268, 238, 268, 282);
  doc.line(338, 238, 338, 282);
  doc.line(156, 260, 402, 260);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('CoolWorks Series XF', 24, 249);
  doc.setFontSize(7.5);
  doc.setTextColor(3, 105, 161);
  doc.text('MECHANICAL CAD DETAIL SHEET', 92, 249);
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.text(isId ? part.nameId : part.nameEn, 24, 264);
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.6);
  doc.text(`CODE: ${part.code} · ASSY: XF_Crossflow`, 24, 274);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(100, 116, 139);
  doc.text('DRAWING NO', 161, 244);
  doc.text('STANDARD', 161, 266);
  doc.text('SCALE / UNIT', 273, 244);
  doc.text('PROJECTION', 273, 266);
  doc.text('SHEET / SIZE', 343, 244);
  doc.text('REV / STATUS', 343, 266);

  doc.setFont('courier', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(spec.drawingNo, 161, 254);
  doc.setFontSize(8.2);
  doc.text(`${part.standard} · ISO 128`, 161, 276);
  doc.text(`${spec.scale} · mm`, 273, 254);
  doc.text('3RD ANGLE', 273, 276);
  doc.setFontSize(10);
  doc.text(`${String(spec.sheetNo).padStart(2, '0')} / 26 · A3`, 343, 254);
  doc.setTextColor(3, 105, 161);
  doc.text(`REV ${spec.rev} · MFG`, 343, 276);
}

/** Export Sheet 00 (General Arrangement & Datasheet) as a single A3 landscape PDF */
export async function exportGaSheet00Pdf(
  lang: Lang,
  params: SimParams,
  results: SimResults,
  revOptions?: { revCode?: string; revStamp?: string },
) {
  const asset = await ensureWatermarkAsset();
  const modelId = params.seriesModelId ?? 'XF-250';
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });
  drawGaSheet00OnPdf(doc, lang, params, results, revOptions);
  stampWatermarkOnPdf(doc, { asset, isA3Sheet: true });
  doc.save(`CW-${modelId}-GA-001_Datasheet_Sheet00.pdf`);
}

/** Export a single part's A3 landscape mechanical CAD sheet PDF */
export async function exportSinglePartSheetPdf(lang: Lang, part: PartDef, snapshotUrl: string) {
  const asset = await ensureWatermarkAsset();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });
  const spec = getPartDrawingSpec(part.id);
  const img = snapshotUrl || renderPartSnapshotOffscreen(part.id, 600, 420);
  drawPartSheetOnPdf(doc, lang, part, img);
  stampWatermarkOnPdf(doc, { asset, isA3Sheet: true });
  doc.save(`${spec.drawingNo}_${part.code}.pdf`);
}

/** Export SHEET 00 (GA Datasheet) + ALL 26 part CAD sheets (27 sheets total) in a single A3 PDF book */
export async function exportAllPartSheetsPdfBook(
  lang: Lang,
  params: SimParams,
  results: SimResults,
  onProgress?: (current: number, total: number) => void,
  revOptions?: { revCode?: string; revStamp?: string },
) {
  const asset = await ensureWatermarkAsset();
  const modelId = params.seriesModelId ?? 'XF-250';
  const total = TOWER_PARTS.length + 1;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });

  // Page 1: Sheet 00 General Arrangement & Datasheet
  drawGaSheet00OnPdf(doc, lang, params, results, revOptions);
  stampWatermarkOnPdf(doc, { asset, isA3Sheet: true });
  onProgress?.(1, total);

  // Pages 2..27: Individual Part CAD Detail Sheets 01..26
  TOWER_PARTS.forEach((part, idx) => {
    doc.addPage('a3', 'landscape');
    const img = renderPartSnapshotOffscreen(part.id, 520, 360);
    drawPartSheetOnPdf(doc, lang, part, img);
    stampWatermarkOnPdf(doc, { asset, isA3Sheet: true });
    onProgress?.(idx + 2, total);
  });

  doc.save(`CoolWorks_${modelId}_All_27_Sheets_GA_Parts_A3.pdf`);
}
