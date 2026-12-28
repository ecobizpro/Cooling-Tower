import type { Lang, SimParams, SimResults, TabId } from '../types/engineering';
import { buildFullReportData } from './fullReportData';
import {
  MST_WATERMARK_TEXT,
  applyWatermarkToDataUrl,
  ensureWatermarkAsset,
} from './watermark';

export interface StandaloneExportOptions {
  viewportDark?: boolean;
  activeTab?: TabId;
}

function triggerHtmlDownload(html: string, filename: string) {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function esc(s: string | number | undefined | null): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---------------------------------------------------------------------------
// Static Crisp Vector SVG Chart Helpers (zero runtime dependencies)
// ---------------------------------------------------------------------------
function svgLineChart(
  title: string,
  xLabels: string[],
  series: { label: string; color: string; values: number[] }[],
  unit = '',
): string {
  const W = 440;
  const H = 210;
  const padL = 46;
  const padR = 14;
  const padT = 34;
  const padB = 34;
  const cw = W - padL - padR;
  const ch = H - padT - padB;
  const allVals = series.flatMap((s) => s.values);
  const minV = Math.min(0, ...allVals);
  const maxV = Math.max(minV + 1, ...allVals) * 1.1;
  const n = Math.max(2, xLabels.length);
  const px = (i: number) => padL + (i / (n - 1)) * cw;
  const py = (v: number) => padT + ch - ((v - minV) / (maxV - minV)) * ch;

  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = padT + ch * (1 - f);
      const val = minV + (maxV - minV) * f;
      return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>
              <text x="${padL - 5}" y="${(y + 3).toFixed(1)}" font-size="8.5" fill="#64748b" text-anchor="end">${val.toFixed(val >= 100 ? 0 : 1)}</text>`;
    })
    .join('');

  const xStep = Math.max(1, Math.floor(xLabels.length / 6));
  const xTicks = xLabels
    .map((lbl, i) =>
      i % xStep === 0 || i === xLabels.length - 1
        ? `<text x="${px(i).toFixed(1)}" y="${H - 12}" font-size="8.5" fill="#64748b" text-anchor="middle">${esc(lbl)}</text>`
        : '',
    )
    .join('');

  const lines = series
    .map((s) => {
      const pts = s.values.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(' ');
      return `<polyline fill="none" stroke="${s.color}" stroke-width="2.2" points="${pts}"/>` +
        s.values
          .map((v, i) => `<circle cx="${px(i).toFixed(1)}" cy="${py(v).toFixed(1)}" r="2.2" fill="${s.color}"/>`)
          .join('');
    })
    .join('');

  const legend = series
    .map((s, i) => {
      const lx = padL + i * 120;
      return `<rect x="${lx}" y="15" width="9" height="4" fill="${s.color}" rx="1"/>
              <text x="${lx + 12}" y="20" font-size="8.5" fill="#334155">${esc(s.label)}${unit ? ` (${unit})` : ''}</text>`;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg">
    <text x="${padL}" y="10" font-size="10" font-weight="700" fill="#0f172a">${esc(title)}</text>
    ${legend}${grid}${xTicks}${lines}
  </svg>`;
}

function svgBarChart(
  title: string,
  items: { label: string; value: number; color: string; sub?: string }[],
  unit = '',
): string {
  const W = 440;
  const H = 205;
  const padL = 36;
  const padR = 14;
  const padT = 28;
  const padB = 42;
  const cw = W - padL - padR;
  const ch = H - padT - padB;
  const maxV = Math.max(1, ...items.map((x) => Math.abs(x.value))) * 1.15;
  const slot = cw / Math.max(1, items.length);
  const bw = Math.min(44, slot * 0.65);

  const bars = items
    .map((it, i) => {
      const h = Math.max(3, (Math.abs(it.value) / maxV) * ch);
      const bx = padL + i * slot + (slot - bw) / 2;
      const by = padT + ch - h;
      const shortLbl = it.label.length > 10 ? it.label.slice(0, 9) + '…' : it.label;
      return `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" fill="${it.color}" rx="3"/>
              <text x="${(bx + bw / 2).toFixed(1)}" y="${(by - 4).toFixed(1)}" font-size="8.5" font-weight="700" text-anchor="middle" fill="#0f172a">${it.value.toFixed(it.value >= 100 ? 0 : 1)}${esc(unit)}</text>
              <text x="${(bx + bw / 2).toFixed(1)}" y="${H - 22}" font-size="8" text-anchor="middle" fill="#475569">${esc(shortLbl)}</text>
              ${it.sub ? `<text x="${(bx + bw / 2).toFixed(1)}" y="${H - 11}" font-size="7.5" text-anchor="middle" fill="#64748b">${esc(it.sub)}</text>` : ''}`;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg">
    <text x="${padL}" y="14" font-size="10" font-weight="700" fill="#0f172a">${esc(title)}</text>
    <line x1="${padL}" y1="${padT + ch}" x2="${W - padR}" y2="${padT + ch}" stroke="#94a3b8" stroke-width="1"/>
    ${bars}
  </svg>`;
}

function svgGroupedBarChart(
  title: string,
  xLabels: string[],
  groups: { label: string; color: string; values: number[] }[],
  unit = '',
): string {
  const W = 440;
  const H = 205;
  const padL = 36;
  const padR = 14;
  const padT = 34;
  const padB = 34;
  const cw = W - padL - padR;
  const ch = H - padT - padB;
  const maxV = Math.max(100, ...groups.flatMap((g) => g.values)) * 1.1;
  const slot = cw / Math.max(1, xLabels.length);
  const bw = Math.max(4, (slot * 0.72) / Math.max(1, groups.length));

  const legend = groups
    .map((g, gi) => `<rect x="${padL + gi * 95}" y="16" width="9" height="6" fill="${g.color}" rx="1"/><text x="${padL + gi * 95 + 12}" y="22" font-size="8.5" fill="#334155">${esc(g.label)}</text>`)
    .join('');
  const threshY = padT + ch - (100 / maxV) * ch;
  const threshLine = `<line x1="${padL}" y1="${threshY.toFixed(1)}" x2="${W - padR}" y2="${threshY.toFixed(1)}" stroke="#dc2626" stroke-width="1" stroke-dasharray="4,3"/>
    <text x="${W - padR - 2}" y="${(threshY - 3).toFixed(1)}" font-size="7.5" fill="#dc2626" text-anchor="end">100${esc(unit)} Limit</text>`;

  const content = xLabels
    .map((lbl, xi) => {
      const gx = padL + xi * slot + slot * 0.14;
      const rects = groups
        .map((g, gi) => {
          const v = g.values[xi] ?? 0;
          const h = Math.max(2, (v / maxV) * ch);
          return `<rect x="${(gx + gi * bw).toFixed(1)}" y="${(padT + ch - h).toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${h.toFixed(1)}" fill="${g.color}" rx="1.5"/>`;
        })
        .join('');
      return `${rects}<text x="${(padL + xi * slot + slot / 2).toFixed(1)}" y="${H - 14}" font-size="8.5" fill="#475569" text-anchor="middle">${esc(lbl)}</text>`;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg">
    <text x="${padL}" y="11" font-size="10" font-weight="700" fill="#0f172a">${esc(title)}</text>
    ${legend}${threshLine}
    <line x1="${padL}" y1="${padT + ch}" x2="${W - padR}" y2="${padT + ch}" stroke="#94a3b8" stroke-width="1"/>
    ${content}
  </svg>`;
}

function svgPolarDirectivity(points: { angleDeg: number; label: string; splDba: number }[]): string {
  const cx = 180;
  const cy = 112;
  const R = 74;
  const minSpl = Math.min(...points.map((p) => p.splDba)) - 4;
  const maxSpl = Math.max(...points.map((p) => p.splDba)) + 2;
  const rng = Math.max(1, maxSpl - minSpl);
  const rings = [0.33, 0.66, 1]
    .map((f) => `<circle cx="${cx}" cy="${cy}" r="${(R * f).toFixed(1)}" fill="none" stroke="#cbd5e1" stroke-width="0.9" stroke-dasharray="3,2"/>`)
    .join('');
  const axes = points
    .map((p) => {
      const rad = ((p.angleDeg - 90) * Math.PI) / 180;
      const x2 = cx + Math.cos(rad) * R;
      const y2 = cy + Math.sin(rad) * R;
      const tx = cx + Math.cos(rad) * (R + 14);
      const ty = cy + Math.sin(rad) * (R + 14) + 3;
      return `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#e2e8f0" stroke-width="0.8"/>
              <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" font-size="8" fill="#475569" text-anchor="middle">${esc(p.label)}</text>`;
    })
    .join('');
  const poly = points
    .map((p) => {
      const rad = ((p.angleDeg - 90) * Math.PI) / 180;
      const rr = ((p.splDba - minSpl) / rng) * R;
      return `${(cx + Math.cos(rad) * rr).toFixed(1)},${(cy + Math.sin(rad) * rr).toFixed(1)}`;
    })
    .join(' ');
  return `<svg viewBox="0 0 360 225" class="chart-svg">
    <text x="14" y="16" font-size="10" font-weight="700" fill="#0f172a">Polar Directivity SPL (dBA)</text>
    ${rings}${axes}
    <polygon points="${poly}" fill="rgba(2,132,199,0.22)" stroke="#0284c7" stroke-width="2"/>
    <text x="180" y="216" font-size="8" fill="#64748b" text-anchor="middle">Range ${minSpl.toFixed(1)}–${maxSpl.toFixed(1)} dBA (0°/180° Louver Side louder)</text>
  </svg>`;
}

function svgFoundationDiagram(
  modelId: string,
  f: { aMm: number; bMm: number; cMm: number; dMm: number; anchorQtyE: number },
  minClearanceM: number,
): string {
  return `<svg viewBox="0 0 440 205" class="chart-svg">
    <text x="14" y="16" font-size="10" font-weight="700" fill="#0f172a">Foundation Plan &amp; Clearance (${esc(modelId)})</text>
    <!-- Clearance box L -->
    <rect x="44" y="34" width="352" height="142" fill="#f0f9ff" stroke="#0284c7" stroke-dasharray="5,3" stroke-width="1.4" rx="4"/>
    <text x="220" y="47" font-size="8.5" font-weight="700" fill="#0369a1" text-anchor="middle">Min Air-Inlet Clearance L ≥ ${minClearanceM.toFixed(1)} m (both louver sides)</text>
    <!-- Concrete pad -->
    <rect x="115" y="64" width="210" height="84" fill="#fef3c7" stroke="#b45309" stroke-width="1.8"/>
    <rect x="129" y="76" width="182" height="60" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/>
    <!-- Anchor bolts -->
    <circle cx="136" cy="83" r="3" fill="#dc2626"/><circle cx="304" cy="83" r="3" fill="#dc2626"/>
    <circle cx="136" cy="129" r="3" fill="#dc2626"/><circle cx="304" cy="129" r="3" fill="#dc2626"/>
    <circle cx="220" cy="83" r="3" fill="#dc2626"/><circle cx="220" cy="129" r="3" fill="#dc2626"/>
    <text x="220" y="109" font-size="9.5" font-weight="700" fill="#0f172a" text-anchor="middle">${esc(modelId)} Basin Footprint</text>
    <text x="220" y="121" font-size="8" fill="#475569" text-anchor="middle">E = ${f.anchorQtyE}× W5/8" Anchor Bolts (300mm embed)</text>
    <!-- Dimension callouts -->
    <text x="220" y="162" font-size="8.5" font-weight="700" fill="#0f172a" text-anchor="middle">B = ${f.bMm} mm  |  D = ${f.dMm} mm</text>
    <text x="108" y="110" font-size="8.5" font-weight="700" fill="#0f172a" text-anchor="end">A=${f.aMm}</text>
    <text x="332" y="110" font-size="8.5" font-weight="700" fill="#0f172a" text-anchor="start">C=${f.cMm}</text>
    <text x="220" y="194" font-size="8" fill="#64748b" text-anchor="middle">Legend: Red dots = Anchor Bolts (E) · Amber = Concrete Foundation Pad · Dashed = Obstacle Clearance (L)</text>
  </svg>`;
}

/**
 * Exports a 100% self-contained single-file offline HTML **full webapp**
 * when served over HTTP(S). Falls back to a complete, print-ready **9-tab
 * engineering HTML dossier** with crisp inline vector SVG charts, foundation
 * diagram, highlighted active unit, 26-sheet index, formulas, Water/LSI,
 * Anti-Biofilm/Anti-Scale calculator, Chemicals, Monitoring Schedule, and
 * transparent MST Pasti Nempel watermark when running from file://.
 */
export async function exportStandaloneHtml(
  lang: Lang,
  params: SimParams,
  results: SimResults,
  snapshotDataUrl: string,
  opts?: StandaloneExportOptions,
): Promise<'full' | 'report'> {
  const modelId = params.seriesModelId ?? 'XF-250';
  const dateStamp = new Date().toISOString().slice(0, 10);

  const isAlreadyFile =
    typeof window !== 'undefined' && window.location.protocol === 'file:';

  if (!isAlreadyFile && typeof fetch === 'function') {
    try {
      const resp = await fetch(`${import.meta.env.BASE_URL}CoolWorks_Series_XF_Standalone.html`, {
        cache: 'no-store',
      });
      if (resp.ok) {
        let fullHtml = await resp.text();
        if (fullHtml.includes('__COOLWORKS_STANDALONE__')) {
          const bootPayload = {
            lang,
            activeTab: opts?.activeTab ?? 'cad',
            viewportDark: opts?.viewportDark ?? true,
            params,
          };
          const safeBoot = JSON.stringify(bootPayload).replace(/</g, '\\u003c');
          const bootTag = `<script>window.__COOLWORKS_BOOT__=${safeBoot};</script>\n`;
          if (fullHtml.includes('</head>')) {
            fullHtml = fullHtml.replace('</head>', () => `${bootTag}</head>`);
          }
          triggerHtmlDownload(fullHtml, `CoolWorks_${modelId}_Standalone_App_${dateStamp}.html`);
          return 'full';
        }
      }
    } catch {
      // Fall through to full 9-tab printable HTML report
    }
  }

  const isId = lang === 'id';
  const asset = await ensureWatermarkAsset();
  const wmPng = asset?.pngDataUrl ?? '';
  const rawImg = snapshotDataUrl && snapshotDataUrl.startsWith('data:image/') ? snapshotDataUrl : '';
  const safeImg = rawImg ? await applyWatermarkToDataUrl(rawImg) : '';
  const data = buildFullReportData(lang, params, results);
  const am = data.activeModel;
  const wq = results.waterQuality;
  const bs = data.bioScale;
  const cm = data.catalogMakeup;

  // Pre-render all crisp vector SVGs
  const svgFoundation = svgFoundationDiagram(am.id, am.foundation, am.minClearanceM);
  const svgMerkel = svgLineChart(
    isId ? 'Kurva Merkel (h_s vs h_a)' : 'Merkel Curve (h_s vs h_a)',
    data.merkelCurve.map((p) => `${p.temp.toFixed(1)}°`),
    [
      { label: 'h_s(T)', color: '#dc2626', values: data.merkelCurve.map((p) => p.hSat) },
      { label: 'h_a(T)', color: '#0284c7', values: data.merkelCurve.map((p) => p.hAir) },
    ],
    'kJ/kg',
  );
  const svgWaterBal = svgBarChart(
    isId ? 'Neraca Air (m³/h)' : 'Water Balance (m³/h)',
    [
      { label: 'Evap (E)', value: results.evaporationM3h, color: '#0284c7' },
      { label: 'Drift (D)', value: results.driftM3h, color: '#0f766e' },
      { label: 'Blowdown (B)', value: results.blowdownM3h, color: '#f59e0b' },
      { label: 'Makeup (M)', value: results.makeupM3h, color: '#0f172a' },
    ],
  );
  const svgFeaBars = svgBarChart(
    isId ? 'Utilisasi Tegangan FEA (% Allowable)' : 'FEA Stress Utilization (% Allowable)',
    data.feaZones.slice(0, 7).map((z) => ({
      label: z.zone,
      value: z.utilPct,
      color: z.utilPct > 85 ? '#dc2626' : z.utilPct > 60 ? '#f59e0b' : '#0f766e',
      sub: `FoS ${z.fos.toFixed(1)}×`,
    })),
    '%',
  );
  const svgStream = svgBarChart(
    isId ? 'Distribusi Kecepatan Streamline (m/s)' : 'Streamline Velocity Profile (m/s)',
    data.streamlineProfile.map((s) => ({
      label: s.zone,
      value: s.velMs,
      color: s.dpPa < 0 ? '#0f766e' : '#0369a1',
      sub: `${s.dpPa > 0 ? '+' : ''}${s.dpPa} Pa`,
    })),
  );
  const svgFanPQ = svgLineChart(
    isId ? 'Kurva Karakteristik Fan P-Q vs Sistem' : 'Fan P-Q vs System Curve',
    data.fanSystemCurve.map((p) => p.q.toFixed(0)),
    [
      { label: 'Fan Static', color: '#0284c7', values: data.fanSystemCurve.map((p) => p.fanStatic) },
      { label: 'System ΔP', color: '#dc2626', values: data.fanSystemCurve.map((p) => p.systemRes) },
    ],
    'Pa',
  );
  const svgDp = svgBarChart(
    isId ? 'Rincian Kehilangan Tekanan (Pa)' : 'Pressure Drop Breakdown (Pa)',
    results.pressureDrops.map((p, i) => ({
      label: isId ? p.nameId : p.nameEn,
      value: p.dpPa,
      color: ['#0369a1', '#0284c7', '#f59e0b', '#0f766e', '#475569'][i % 5],
    })),
  );
  const svgOctave = svgBarChart(
    isId ? 'Spektrum Oktaf (dBA)' : 'Octave-Band Spectrum (dBA)',
    results.octaveBands.map((b) => ({ label: b.label, value: b.splAtDistA, color: '#0f172a' })),
  );
  const svgPolar = svgPolarDirectivity(data.polarDirectivity);
  const svgNoiseDecay = svgLineChart(
    isId ? 'Peluruhan Tingkat Kebisingan (SPL vs Jarak)' : 'Acoustic Decay (SPL vs Distance)',
    data.noiseDistance.map((d) => `${d.distance}m`),
    [{ label: 'SPL', color: '#dc2626', values: data.noiseDistance.map((d) => d.spl) }],
    'dBA',
  );
  const svgChar = svgLineChart(
    isId ? 'Kurva Karakteristik KaV/L vs L/G' : 'Characteristic Curve (KaV/L vs L/G)',
    data.characteristicCurve.map((c) => c.lg.toFixed(2)),
    [
      { label: 'Available', color: '#0284c7', values: data.characteristicCurve.map((c) => c.available) },
      { label: 'Demand', color: '#dc2626', values: data.characteristicCurve.map((c) => c.demand) },
    ],
  );
  const svgVfd = svgLineChart(
    isId ? 'Hukum Afinitas VFD (Daya kW vs %RPM)' : 'VFD Affinity Curve (Power kW vs %RPM)',
    data.vfdCurve.map((v) => `${v.vfd}%`),
    [
      { label: 'Power (kW)', color: '#f59e0b', values: data.vfdCurve.map((v) => v.powerKw) },
      { label: 'SPL (dBA)', color: '#0284c7', values: data.vfdCurve.map((v) => v.spl) },
    ],
  );
  const svgCoc = svgLineChart(
    isId ? 'Optimasi Air Makeup vs CoC' : 'Makeup Optimization vs CoC',
    data.cocCurve.map((c) => `${c.coc.toFixed(0)}×`),
    [
      { label: 'Makeup (m³/h)', color: '#0f766e', values: data.cocCurve.map((c) => c.makeup) },
      { label: 'Blowdown', color: '#f59e0b', values: data.cocCurve.map((c) => c.blowdown) },
    ],
  );
  const svgWb = svgLineChart(
    isId ? 'Sensitivitas Wet-Bulb (T_cold vs T_wb)' : 'Wet-Bulb Sensitivity (T_cold vs T_wb)',
    data.wetBulbCurve.map((w) => `${w.twb.toFixed(0)}°`),
    [
      { label: 'T_cold (°C)', color: '#dc2626', values: data.wetBulbCurve.map((w) => w.tCold) },
      { label: 'Approach', color: '#0284c7', values: data.wetBulbCurve.map((w) => w.approach) },
    ],
  );
  const svgJeaMakeup = svgLineChart(
    isId ? 'Kebutuhan Makeup & Blowdown (gpm vs CoC)' : 'Makeup & Blowdown Demand (gpm vs CoC)',
    data.jeaCurve.map((j) => `${j.coc.toFixed(0)}×`),
    [
      { label: 'Makeup', color: '#0f172a', values: data.jeaCurve.map((j) => j.makeupGpm) },
      { label: 'Blowdown', color: '#f59e0b', values: data.jeaCurve.map((j) => j.blowGpm) },
    ],
    'gpm',
  );
  const svgLsi = svgBarChart(
    isId ? 'Profil Indeks LSI vs Siklus (CoC)' : 'LSI Profile vs Cycles (CoC)',
    data.jeaCurve.map((j) => ({
      label: `${j.coc.toFixed(0)}×`,
      value: j.lsi,
      color: j.lsi > 1.5 ? '#dc2626' : j.lsi > 0.5 ? '#f59e0b' : '#0f766e',
    })),
  );
  const svgBioScale = svgGroupedBarChart(
    isId ? 'Stres Kerak (%) vs CoC' : 'Scaling Stress (%) vs CoC',
    bs.riskCurve.map((r) => r.coc),
    [
      { label: 'CaCO₃', color: '#0284c7', values: bs.riskCurve.map((r) => r.caPct) },
      { label: 'Silica', color: '#f59e0b', values: bs.riskCurve.map((r) => r.silPct) },
      { label: 'Gypsum', color: '#dc2626', values: bs.riskCurve.map((r) => r.gypPct) },
    ],
    '%',
  );

  const feaHeatCells = data.feaZones
    .map((z) => {
      const bg =
        z.utilPct > 85 ? '#fee2e2' : z.utilPct > 65 ? '#fef3c7' : z.utilPct > 40 ? '#e0f2fe' : '#dcfce7';
      const bd =
        z.utilPct > 85 ? '#dc2626' : z.utilPct > 65 ? '#d97706' : z.utilPct > 40 ? '#0284c7' : '#16a34a';
      return `<div class="heat-cell" style="background:${bg};border-color:${bd}">
        <div class="hc-title">${esc(z.zone)}</div>
        <div class="hc-val">${z.stressMpa.toFixed(1)} / ${z.allowableMpa.toFixed(0)} MPa</div>
        <div class="hc-sub">${z.utilPct.toFixed(0)}% · FoS ${z.fos.toFixed(2)}× · ${esc(z.status)}</div>
      </div>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>CoolWorks Series XF (${esc(modelId)}) — Full 9-Tab Report</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f4f7fb;color:#0f172a;line-height:1.45;font-size:12.5px}
  header{background:#0f172a;color:#fff;padding:12px 18px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
  .brand{font-weight:800;font-size:15px}
  .badge{font-size:11px;color:#cbd5e1}
  .btn{background:#fff;color:#0f172a;border:1px solid #cbd5e1;border-radius:6px;padding:6px 12px;font-size:12px;font-weight:600;cursor:pointer}
  .btn-amber{background:#f59e0b;color:#0f172a;border-color:#d97706}
  .tabs{display:flex;gap:5px;overflow-x:auto;background:#fff;border-bottom:1px solid #e2e8f0;padding:8px 18px;position:sticky;top:0;z-index:20}
  .tab{padding:6px 10px;font-size:11.5px;font-weight:600;border-radius:6px;border:1px solid transparent;background:transparent;color:#475569;cursor:pointer;white-space:nowrap}
  .tab.active{background:#0f172a;color:#fff}
  main{max-width:1220px;margin:0 auto;padding:16px}
  .section{margin-bottom:18px}
  .section.hidden{display:none}
  .sec-banner{background:#0f172a;color:#fff;padding:9px 14px;border-radius:7px;font-weight:700;font-size:13.5px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center}
  .sec-banner span{font-size:11px;font-weight:400;color:#cbd5e1}
  .grid{display:grid;gap:12px}
  .g2{grid-template-columns:repeat(auto-fit,minmax(320px,1fr))}
  .g3{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}
  .g4{grid-template-columns:repeat(auto-fit,minmax(160px,1fr))}
  .card{background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:13px}
  .card h3{font-size:13px;margin-bottom:8px;color:#0f172a;border-bottom:1px solid #f1f5f9;padding-bottom:5px}
  .kpi{background:#fff;border:1px solid #e2e8f0;border-left:3.5px solid #0284c7;border-radius:7px;padding:9px 11px}
  .kpi.amber{border-left-color:#f59e0b}
  .kpi.red{border-left-color:#dc2626}
  .kpi.teal{border-left-color:#0f766e}
  .kpi-l{font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.03em}
  .kpi-v{font-family:ui-monospace,Menlo,monospace;font-size:16px;font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums}
  .kpi-s{font-size:10px;color:#64748b;margin-top:1px}
  table{width:100%;border-collapse:collapse;font-size:11px}
  th,td{padding:5.5px 7px;border-bottom:1px solid #e2e8f0;text-align:left;font-variant-numeric:tabular-nums;vertical-align:top}
  th{background:#f1f5f9;color:#0f172a;font-weight:700;font-size:10.5px}
  tr.selected-row td{background:#fef3c7!important;color:#78350f;font-weight:700;border-top:1.5px solid #d97706;border-bottom:1.5px solid #d97706}
  tr.danger-row td{background:#fee2e2!important;color:#991b1b;font-weight:700}
  .mono{font-family:ui-monospace,Menlo,monospace}
  .chart-svg{width:100%;height:auto;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;display:block}
  .snap{width:100%;max-height:360px;object-fit:contain;border-radius:6px;border:1px solid #e2e8f0;background:#eef3f8}
  .feat-card{background:#f8fafc;border:1px solid #e2e8f0;border-radius:7px;padding:9px}
  .feat-num{display:inline-block;background:#0f172a;color:#fff;font-weight:700;font-size:10px;border-radius:4px;padding:1px 6px;margin-right:6px}
  .heat-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:8px}
  .heat-cell{border:1.5px solid #cbd5e1;border-radius:6px;padding:8px}
  .hc-title{font-size:10.5px;font-weight:700;color:#0f172a}
  .hc-val{font-family:ui-monospace,Menlo,monospace;font-size:12px;font-weight:700;margin-top:3px}
  .hc-sub{font-size:9.5px;color:#475569}
  .formula-card{background:#f8fafc;border:1px solid #e2e8f0;border-left:3px solid #0369a1;border-radius:6px;padding:9px 11px;margin-bottom:8px}
  .formula-eq{font-family:Georgia,serif;font-size:13.5px;font-weight:700;color:#0f172a;margin:4px 0}
  .param-row{display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px dashed #e2e8f0;font-size:11.5px}
  .param-row b{font-family:ui-monospace,Menlo,monospace}
  .mst-wm-center{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-18deg);width:min(52vw,420px);opacity:0.07;pointer-events:none;z-index:9998;user-select:none}
  .mst-wm-badge{position:fixed;right:14px;bottom:14px;background:transparent;border:none;padding:0;pointer-events:none;z-index:9999;opacity:0.62}
  .mst-wm-badge img{height:28px;width:auto;display:block}
  .mst-footer{max-width:1220px;margin:10px auto 26px;padding:0 16px;font-size:11px;color:#64748b;text-align:center}
  .table-wrap{overflow-x:auto}
  @media print{
    header,.tabs,.no-print{display:none!important}
    body{background:#fff;font-size:10.5px}
    main{max-width:none;padding:6px}
    .section{display:block!important;page-break-before:always;margin-bottom:12px}
    .section:first-of-type{page-break-before:auto}
    .card,.kpi,.feat-card,.formula-card{break-inside:avoid}
    .mst-wm-center{opacity:0.08!important}
    .mst-wm-badge{opacity:0.62!important}
  }
</style>
</head>
<body>
${wmPng ? `<img class="mst-wm-center" src="${wmPng}" alt="" aria-hidden="true" /><div class="mst-wm-badge"><img src="${wmPng}" alt="MST Pasti Nempel" /></div>` : ''}
<header class="no-print">
  <div style="display:flex;align-items:center;gap:12px">
    ${wmPng ? `<img src="${wmPng}" alt="MST Pasti Nempel" style="height:30px;opacity:0.9" />` : ''}
    <div>
      <div class="brand">CoolWorks Series XF · ${esc(am.id)} — ${isId ? 'Laporan Lengkap 9 Tab' : 'Complete 9-Tab Report'}</div>
      <div class="badge">${esc(dateStamp)} · ${esc(MST_WATERMARK_TEXT)}</div>
    </div>
  </div>
  <div style="display:flex;gap:8px;align-items:center">
    <button class="btn" onclick="showAllTabs()">${isId ? 'Tampilkan Semua Tab' : 'Show All Tabs'}</button>
    <button class="btn btn-amber" onclick="window.print()">${isId ? 'Cetak / Simpan PDF' : 'Print / Save PDF'}</button>
  </div>
</header>
<div class="tabs no-print">
  <button class="tab active" onclick="openTab('t1',this)">1. ${isId ? 'Katalog' : 'Catalog'}</button>
  <button class="tab" onclick="openTab('t2',this)">2. ${isId ? 'Gambar 2D (26)' : '2D Drawings (26)'}</button>
  <button class="tab" onclick="openTab('t3',this)">3. ${isId ? 'Termodinamika' : 'Thermo'}</button>
  <button class="tab" onclick="openTab('t4',this)">4. FEA</button>
  <button class="tab" onclick="openTab('t5',this)">5. CFD</button>
  <button class="tab" onclick="openTab('t6',this)">6. ${isId ? 'Kebisingan' : 'Noise'}</button>
  <button class="tab" onclick="openTab('t7',this)">7. ${isId ? 'Kurva' : 'Curves'}</button>
  <button class="tab" onclick="openTab('t8',this)">8. ${isId ? 'Rumus' : 'Formulas'}</button>
  <button class="tab" onclick="openTab('t9',this)">9. ${isId ? 'Air, LSI & Kalkulator' : 'Water, LSI & Calc'}</button>
</div>

<main>
  <!-- TAB 1: CATALOG -->
  <section id="t1" class="section">
    <div class="sec-banner"><span>${isId ? 'TAB 1' : 'TAB 1'}</span> ${isId ? 'Katalog Series XF, Pondasi, Makeup Water & 9 Kartu Fitur Unggulan' : 'Series XF Catalog, Foundation, Makeup Water & 9 Key Feature Cards'}</div>
    <div class="grid g4" style="margin-bottom:12px">
      <div class="kpi amber"><div class="kpi-l">${isId ? 'Unit Terpilih' : 'Active Unit'}</div><div class="kpi-v">${esc(am.id)}</div><div class="kpi-s">${am.nominalTons} RT · ${am.cells} ${isId ? 'sel' : 'cells'}</div></div>
      <div class="kpi"><div class="kpi-l">Heat Duty (Q)</div><div class="kpi-v">${(results.heatDutyKw / 1000).toFixed(2)} MW</div><div class="kpi-s">${results.heatDutyRt.toFixed(0)} RT</div></div>
      <div class="kpi teal"><div class="kpi-l">T_hot → T_cold</div><div class="kpi-v">${params.tHot.toFixed(1)} → ${results.tColdPredicted.toFixed(1)} °C</div><div class="kpi-s">T_wb ${results.tWetBulbActual.toFixed(1)} °C</div></div>
      <div class="kpi red"><div class="kpi-l">Min FoS / SPL</div><div class="kpi-v">${results.minFos.toFixed(2)}× / ${results.splAtObserverDba.toFixed(1)} dBA</div><div class="kpi-s">LSI ${wq.lsi.toFixed(2)} · CoC ${params.cyclesOfConc.toFixed(1)}×</div></div>
    </div>
    ${safeImg ? `<div class="card" style="margin-bottom:12px"><h3>${isId ? 'Snapshot Simulasi 3D CAD' : '3D CAD Simulation Snapshot'}</h3><img class="snap" src="${safeImg}" alt="3D CAD Snapshot"/></div>` : ''}
    <div class="card" style="margin-bottom:12px">
      <h3>${isId ? 'Tabel Katalog Lengkap (Baris Unit Terpilih Ditandai Warna & Tebal)' : 'Full Catalog Table (Selected Unit Highlighted & Bold)'}</h3>
      <div class="table-wrap"><table>
        <tr><th>Model</th><th>RT</th><th>L/min</th><th>W×L×H (mm)</th><th>Fan / Motor</th><th>Dry / Op Wt</th><th>Conn (I / C)</th><th>Foundation A/B/C/D</th><th>Min L</th></tr>
        ${data.catalogRows
          .map(
            (m) => `<tr class="${m.isSelected ? 'selected-row' : ''}">
          <td>${m.isSelected ? '★ ' : ''}${esc(m.id)}</td>
          <td class="mono">${m.nominalTons}</td>
          <td class="mono">${m.nominalFlowLpm}</td>
          <td class="mono">${m.widthMm}×${m.lengthMm}×${m.totalHMm}</td>
          <td class="mono">Ø${m.fanDiameterMm} / ${m.motorHp}HP×${m.cells}</td>
          <td class="mono">${m.dryWeightKg}/${m.opWeightKg} kg</td>
          <td class="mono">${esc(m.connInlet)} / ${esc(m.connOutlet)}</td>
          <td class="mono">${m.foundation.aMm}/${m.foundation.bMm}/${m.foundation.cMm}/${m.foundation.dMm} (${m.foundation.anchorQtyE}×W5/8")</td>
          <td class="mono">≥${m.minClearanceM.toFixed(1)} m</td>
        </tr>`,
          )
          .join('')}
      </table></div>
    </div>
    <div class="grid g2" style="margin-bottom:12px">
      <div class="card">${svgFoundation}</div>
      <div class="card">
        <h3>${isId ? 'Aturan Instalasi & Kalkulator Makeup Water' : 'Placement Rules & Makeup Water Calculator'}</h3>
        <div class="param-row"><span>Evaporation (E)</span><b>${cm.evapLpm.toFixed(2)} L/min (${cm.evapPct.toFixed(2)}%)</b></div>
        <div class="param-row"><span>Carry-Over (C)</span><b>${cm.carryOverLpm.toFixed(2)} L/min (0.20%)</b></div>
        <div class="param-row"><span>Blowdown (D)</span><b>${cm.blowdownLpm.toFixed(2)} L/min (0.30%)</b></div>
        <div class="param-row"><span>Total Makeup (M = E+C+D)</span><b>${cm.makeupLpm.toFixed(2)} L/min (${cm.makeupM3h.toFixed(2)} m³/h)</b></div>
        <ul style="margin:8px 0 0 16px;font-size:10.5px;color:#334155">
          ${data.placementRules.map((r) => `<li style="margin-bottom:3px">${esc(isId ? r.id : r.en)}</li>`).join('')}
        </ul>
      </div>
    </div>
    <div class="card">
      <h3>${isId ? '9 Kartu Fitur Unggulan Series XF' : '9 Key Series XF Feature Cards'}</h3>
      <div class="grid g3">
        ${data.features9
          .map(
            (f) => `<div class="feat-card">
          <div><span class="feat-num">${f.num}</span><b>${esc(isId ? f.titleId : f.titleEn)}</b></div>
          <div style="font-size:10.5px;color:#475569;margin-top:4px">${esc(isId ? f.descId : f.descEn)}</div>
          <div style="font-size:9.5px;color:#0369a1;font-weight:700;margin-top:4px">${esc(f.material)}</div>
        </div>`,
          )
          .join('')}
      </div>
    </div>
  </section>

  <!-- TAB 2: 26 2D DRAWINGS -->
  <section id="t2" class="section hidden">
    <div class="sec-banner"><span>TAB 2</span> ${isId ? 'Indeks Gambar Teknik 2D Lengkap (Sheet 01–26)' : 'Complete 2D Engineering Drawings Index (Sheets 01–26)'}</div>
    <div class="card">
      <div class="table-wrap"><table>
        <tr><th>Sheet</th><th>Drawing No</th><th>Code</th><th>${isId ? 'Nama Komponen' : 'Component Name'}</th><th>Material</th><th>Dims (mm)</th><th>Mass</th><th>Qty</th><th>Scale</th><th>GD&amp;T</th><th>Standard</th></tr>
        ${data.drawingSheets
          .map(
            (s) => `<tr>
          <td class="mono"><b>${esc(s.sheetNo)}</b></td>
          <td class="mono">${esc(s.drawingNo)}</td>
          <td class="mono">${esc(s.code)}</td>
          <td>${esc(s.name)}</td>
          <td>${esc(s.material)}</td>
          <td class="mono">${esc(s.dimsMm)}</td>
          <td class="mono">${s.massKg} kg</td>
          <td class="mono">${s.qty}</td>
          <td class="mono">${esc(s.scale)}</td>
          <td class="mono">${esc(s.gdtSummary)}</td>
          <td>${esc(s.standard)}</td>
        </tr>`,
          )
          .join('')}
      </table></div>
    </div>
  </section>

  <!-- TAB 3: THERMODYNAMICS -->
  <section id="t3" class="section hidden">
    <div class="sec-banner"><span>TAB 3</span> ${isId ? 'Analisis Termodinamika (Merkel), Psikrometrik & Bypass' : 'Thermodynamic Analysis (Merkel), Psychrometrics & Bypass'}</div>
    <div class="grid g4" style="margin-bottom:12px">
      <div class="kpi"><div class="kpi-l">Heat Duty Q</div><div class="kpi-v">${(results.heatDutyKw / 1000).toFixed(2)} MW</div><div class="kpi-s">${results.heatDutyRt.toFixed(0)} RT</div></div>
      <div class="kpi amber"><div class="kpi-l">Range / Approach</div><div class="kpi-v">${results.rangeC.toFixed(2)} / ${results.approachC.toFixed(2)} °C</div><div class="kpi-s">η = ${results.thermalEfficiencyPct.toFixed(1)}%</div></div>
      <div class="kpi teal"><div class="kpi-l">KaV/L Avail / Req</div><div class="kpi-v">${results.kaVLAvailable.toFixed(2)} / ${results.kaVLRequired.toFixed(2)}</div><div class="kpi-s">Cap ${results.capabilityPct.toFixed(1)}%</div></div>
      <div class="kpi"><div class="kpi-l">L/G Ratio</div><div class="kpi-v">${results.lgRatio.toFixed(3)}</div><div class="kpi-s">RH ${results.relHumidityPct.toFixed(1)}%</div></div>
    </div>
    <div class="grid g2" style="margin-bottom:12px">
      <div class="card">${svgMerkel}</div>
      <div class="card">${svgWaterBal}</div>
    </div>
    <div class="grid g2">
      <div class="card">
        <h3>${isId ? 'Tabel Integrasi Merkel (Chebyshev 4-Titik)' : 'Merkel Integration Table'}</h3>
        <table>
          <tr><th>T (°C)</th><th>h_s (kJ/kg)</th><th>h_a (kJ/kg)</th><th>Δh</th><th>1/Δh</th></tr>
          ${data.integrationRows
            .map((r) => `<tr><td class="mono">${r.temp.toFixed(2)}</td><td class="mono">${r.hSat.toFixed(1)}</td><td class="mono">${r.hAir.toFixed(1)}</td><td class="mono">${r.dh.toFixed(1)}</td><td class="mono">${r.invDh.toFixed(4)}</td></tr>`)
            .join('')}
        </table>
      </div>
      <div class="card">
        <h3>${isId ? 'Psikrometrik & Analisis Bypass Mixing' : 'Psychrometrics & Bypass Mixing Analysis'}</h3>
        <div class="param-row"><span>T_db / T_wb / RH</span><b>${params.tDryBulb.toFixed(1)} / ${results.tWetBulbActual.toFixed(1)} °C / ${results.relHumidityPct.toFixed(1)}%</b></div>
        <div class="param-row"><span>Enthalpy h_in → h_out</span><b>${results.hInletAir.toFixed(1)} → ${results.hOutletAir.toFixed(1)} kJ/kg</b></div>
        <div class="param-row"><span>Tower Flow (Q_tower)</span><b>${data.bypass.totalTowerFlow.toFixed(1)} m³/h</b></div>
        <div class="param-row"><span>Bypass Flow (Q_bypass)</span><b>${data.bypass.bypassFlow.toFixed(1)} m³/h (${((data.bypass.bypassFlow / Math.max(0.1, data.bypass.totalTowerFlow)) * 100).toFixed(1)}%)</b></div>
        <div class="param-row"><span>Bypass Status</span><b>${data.bypass.needed ? (isId ? 'AKTIF' : 'ACTIVE') : (isId ? 'NON-AKTIF' : 'OFF')}</b></div>
        <div class="param-row"><span>Active Water Flow / VFD</span><b>${params.waterFlowM3h} m³/h · ${params.vfdPercent}%</b></div>
      </div>
    </div>
  </section>

  <!-- TAB 4: FEA -->
  <section id="t4" class="section hidden">
    <div class="sec-banner"><span>TAB 4</span> ${isId ? 'Analisis FEA Struktural, Peta Kontur Tegangan & Matrix' : 'Structural FEA, Stress Contour Map & Matrix'}</div>
    <div class="grid g4" style="margin-bottom:12px">
      <div class="kpi teal"><div class="kpi-l">Min Safety Factor</div><div class="kpi-v">${results.minFos.toFixed(2)}×</div><div class="kpi-s">Target ≥ 1.50×</div></div>
      <div class="kpi red"><div class="kpi-l">Max σ_VM</div><div class="kpi-v">${results.maxVonMisesMpa.toFixed(1)} MPa</div><div class="kpi-s">Peak Zone</div></div>
      <div class="kpi amber"><div class="kpi-l">Wind / Seismic</div><div class="kpi-v">${results.windForceKn.toFixed(1)} / ${results.seismicBaseShearKn.toFixed(1)} kN</div><div class="kpi-s">q_z ${results.windPressurePa.toFixed(0)} Pa</div></div>
      <div class="kpi"><div class="kpi-l">Dry / Op Mass</div><div class="kpi-v">${results.dryMassTon.toFixed(2)} / ${results.totalOperatingMassTon.toFixed(2)} t</div><div class="kpi-s">P_cr ${results.columnBucklingCriticalKn.toFixed(0)} kN</div></div>
    </div>
    <div class="card" style="margin-bottom:12px"><h3>${isId ? 'Peta Kontur Tegangan Zona (Heatmap)' : 'Zone Stress Contour Map (Heatmap)'}</h3><div class="heat-grid">${feaHeatCells}</div></div>
    <div class="grid g2">
      <div class="card">${svgFeaBars}</div>
      <div class="card">
        <h3>${isId ? 'Tabel Matrix FEA Struktural' : 'FEA Structural Matrix Table'}</h3>
        <table>
          <tr><th>${isId ? 'Komponen' : 'Component'}</th><th>σ_VM</th><th>Allow</th><th>Util</th><th>FoS</th><th>Status</th></tr>
          ${data.feaZones
            .map(
              (z) => `<tr class="${z.utilPct > 90 ? 'danger-row' : ''}"><td>${esc(z.zone)}</td><td class="mono">${z.stressMpa.toFixed(1)}</td><td class="mono">${z.allowableMpa.toFixed(0)}</td><td class="mono">${z.utilPct.toFixed(1)}%</td><td class="mono">${z.fos.toFixed(2)}×</td><td>${esc(z.status)}</td></tr>`,
            )
            .join('')}
        </table>
      </div>
    </div>
  </section>

  <!-- TAB 5: CFD -->
  <section id="t5" class="section hidden">
    <div class="sec-banner"><span>TAB 5</span> ${isId ? 'Analisis CFD, Distribusi Streamline, Kurva Fan & Aerodinamika' : 'CFD Analysis, Streamlines, Fan Curve & Aerodynamics'}</div>
    <div class="grid g4" style="margin-bottom:12px">
      <div class="kpi"><div class="kpi-l">Airflow Rate</div><div class="kpi-v">${results.airflowM3s.toFixed(1)} m³/s</div><div class="kpi-s">${(results.airflowCfm / 1000).toFixed(1)}k CFM</div></div>
      <div class="kpi amber"><div class="kpi-l">Static ΔP / Regain</div><div class="kpi-v">${results.totalStaticPressurePa.toFixed(1)} Pa</div><div class="kpi-s">Regain +${results.velocityRegainPa.toFixed(1)} Pa</div></div>
      <div class="kpi teal"><div class="kpi-l">Motor Power</div><div class="kpi-v">${results.motorPowerKw.toFixed(2)} kW</div><div class="kpi-s">${results.fanRpm.toFixed(0)} RPM (${params.vfdPercent}%)</div></div>
      <div class="kpi"><div class="kpi-l">Plume Rise (50m)</div><div class="kpi-v">${results.plumeRiseM.toFixed(1)} m</div><div class="kpi-s">Tip ${results.tipSpeedMs.toFixed(1)} m/s</div></div>
    </div>
    <div class="grid g2" style="margin-bottom:12px">
      <div class="card">${svgStream}</div>
      <div class="card">${svgFanPQ}</div>
    </div>
    <div class="grid g2">
      <div class="card">${svgDp}</div>
      <div class="card">
        <h3>${isId ? 'Verifikasi Aerodinamika & Energi Tahunan' : 'Aerodynamic Verification & Annual Energy'}</h3>
        <div class="param-row"><span>Fill Face Velocity</span><b>${results.fillFaceVelocityMs.toFixed(2)} m/s</b></div>
        <div class="param-row"><span>Louver Velocity</span><b>${results.louverVelocityMs.toFixed(2)} m/s</b></div>
        <div class="param-row"><span>Stack Exit Velocity</span><b>${results.stackExitVelocityMs.toFixed(2)} m/s</b></div>
        <div class="param-row"><span>Pressure Ratio (ΔPs/Pv,in)</span><b>${results.thermalDesign.pressureRatio.toFixed(2)}</b></div>
        <div class="param-row"><span>Annual Energy / Cost</span><b>${(results.annualEnergyKwh / 1000).toFixed(1)} MWh ($${results.annualEnergyCostUsd.toFixed(0)}/yr)</b></div>
        <div class="param-row"><span>Annual CO₂ Footprint</span><b>${results.annualCo2Tons.toFixed(1)} t CO₂/yr</b></div>
      </div>
    </div>
  </section>

  <!-- TAB 6: NOISE -->
  <section id="t6" class="section hidden">
    <div class="sec-banner"><span>TAB 6</span> ${isId ? 'Analisis Kebisingan, Spektrum, Directivitas Polar & Peluruhan' : 'Acoustic Noise, Spectrum, Polar Directivity & Decay'}</div>
    <div class="grid g4" style="margin-bottom:12px">
      <div class="kpi"><div class="kpi-l">Total Sound Power</div><div class="kpi-v">${results.totalSoundPowerDba.toFixed(1)} dBA</div><div class="kpi-s">Fan ${results.soundPowerFanDba.toFixed(1)} · H₂O ${results.soundPowerWaterDba.toFixed(1)}</div></div>
      <div class="kpi amber"><div class="kpi-l">SPL @ ${params.observerDistM}m</div><div class="kpi-v">${results.splAtObserverDba.toFixed(1)} dBA</div><div class="kpi-s">${esc(results.noiseStatus.toUpperCase())}</div></div>
      <div class="kpi teal"><div class="kpi-l">BPF / NC Band</div><div class="kpi-v">${results.bpfHz.toFixed(1)} Hz</div><div class="kpi-s">${esc(results.fundamentals.recommendedNcBand)}</div></div>
      <div class="kpi"><div class="kpi-l">SPL @ 1m / 15m / 50m</div><div class="kpi-v">${results.splAt1mDba.toFixed(0)}/${results.splAt15mDba.toFixed(0)}/${results.splAt50mDba.toFixed(0)}</div><div class="kpi-s">dBA</div></div>
    </div>
    <div class="grid g2" style="margin-bottom:12px">
      <div class="card">${svgOctave}</div>
      <div class="card">${svgPolar}</div>
    </div>
    <div class="card">${svgNoiseDecay}</div>
  </section>

  <!-- TAB 7: PERFORMANCE CURVES -->
  <section id="t7" class="section hidden">
    <div class="sec-banner"><span>TAB 7</span> ${isId ? 'Kurva Performa (KaV/L, Afinitas VFD, Optimasi CoC & Wet-Bulb)' : 'Performance Curves (KaV/L, VFD Affinity, CoC & Wet-Bulb)'}</div>
    <div class="grid g2" style="margin-bottom:12px">
      <div class="card">${svgChar}</div>
      <div class="card">${svgVfd}</div>
    </div>
    <div class="grid g2">
      <div class="card">${svgCoc}</div>
      <div class="card">${svgWb}</div>
    </div>
  </section>

  <!-- TAB 8: FORMULAS -->
  <section id="t8" class="section hidden">
    <div class="sec-banner"><span>TAB 8</span> ${isId ? 'Rumus & Kalkulator Formulasi Persamaan Teknik' : 'Engineering Formulas & Equations'}</div>
    <div class="grid g2">
      ${data.formulas
        .map(
          (f) => `<div class="formula-card">
        <div style="display:flex;justify-content:space-between;font-size:10px;color:#0369a1;font-weight:700"><span>${esc(f.category)}</span><span>${esc(f.liveValue)}</span></div>
        <div style="font-weight:700;font-size:12px;margin-top:2px">${esc(f.title)}</div>
        <div class="formula-eq">${esc(f.plainEq)}</div>
        <div style="font-size:10.5px;color:#475569">${esc(f.desc)}</div>
        <div style="font-size:9.5px;color:#64748b;margin-top:4px">${esc(f.symbols.join(' · '))}</div>
        <div style="font-size:9px;color:#94a3b8;font-style:italic;margin-top:3px">Ref: ${esc(f.reference)}</div>
      </div>`,
        )
        .join('')}
    </div>
  </section>

  <!-- TAB 9: WATER QUALITY, LSI, ANTI-BIOFILM / ANTI-SCALE, CHEMICALS & SCHEDULE -->
  <section id="t9" class="section hidden">
    <div class="sec-banner"><span>TAB 9</span> ${isId ? 'Kualitas Air, LSI, Anti-Biofilm/Anti-Scale, Kimia & Jadwal Uji' : 'Water Quality, LSI, Anti-Biofilm/Anti-Scale, Chemicals & Monitoring'}</div>
    <div class="grid g4" style="margin-bottom:12px">
      <div class="kpi ${wq.lsi > 1.5 ? 'red' : wq.lsi > 0.5 ? 'amber' : 'teal'}"><div class="kpi-l">LSI / RSI</div><div class="kpi-v">${wq.lsi >= 0 ? '+' : ''}${wq.lsi.toFixed(2)} / ${wq.rsi.toFixed(2)}</div><div class="kpi-s">${esc(wq.lsiStatus.toUpperCase())}</div></div>
      <div class="kpi"><div class="kpi-l">pH / pHs / CoC</div><div class="kpi-v">${wq.effectivePh.toFixed(2)} / ${wq.pHs.toFixed(2)}</div><div class="kpi-s">CoC ${params.cyclesOfConc.toFixed(1)}× · CR ${wq.concentrationRatioCr.toFixed(3)}</div></div>
      <div class="kpi amber"><div class="kpi-l">Biocide Risk / HTI</div><div class="kpi-v">${bs.bioRiskScore}/100</div><div class="kpi-s">T½ = ${bs.htiHours.toFixed(1)} h · V=${bs.volumeM3.toFixed(1)} m³</div></div>
      <div class="kpi teal"><div class="kpi-l">Max Safe CoC</div><div class="kpi-v">${bs.maxSafeCoc.toFixed(1)}×</div><div class="kpi-s">PO₄ ${bs.equivPo4Ppm.toFixed(1)} ppm (${bs.po4Compliant ? 'OK' : 'HIGH'})</div></div>
    </div>
    <div class="grid g2" style="margin-bottom:12px">
      <div class="card">${svgJeaMakeup}</div>
      <div class="card">${svgLsi}</div>
    </div>
    <div class="grid g2" style="margin-bottom:12px">
      <div class="card">
        <h3>${isId ? 'Tabel Referensi JEA Table 3 (Estimasi Kualitas Air)' : 'JEA Table 3 Benchmark'}</h3>
        <table>
          <tr><th>Parameter</th>${data.jeaTable3.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>
          ${data.jeaTable3.rows.map((r) => `<tr><td>${esc(r.param)} (${esc(r.unit)})</td>${r.vals.map((v) => `<td class="mono">${v}</td>`).join('')}</tr>`).join('')}
        </table>
      </div>
      <div class="card">
        <h3>${isId ? 'Tabel Referensi JEA Table 4 (1000 gpm, ΔT=10°F)' : 'JEA Table 4 Makeup Benchmark'}</h3>
        <table>
          <tr><th>Cycles</th><th>Blowdown (gpm)</th><th>Makeup (gpm)</th><th>Evap (gpm)</th></tr>
          ${data.jeaTable4.map((r) => `<tr><td class="mono">${r.cycles}×</td><td class="mono">${r.blowdownGpm.toFixed(1)}</td><td class="mono">${r.makeupGpm.toFixed(1)}</td><td class="mono">${r.evapGpm.toFixed(1)}</td></tr>`).join('')}
        </table>
      </div>
    </div>
    <div class="grid g2" style="margin-bottom:12px">
      <div class="card">
        <h3>${isId ? 'Kalkulator Dosis Anti-Biofilm & Anti-Scale' : 'Anti-Biofilm & Anti-Scale Dosing Calculator'}</h3>
        <div class="param-row"><span>${esc(bs.biocideName)}</span><b>${bs.bioDosePpm.toFixed(1)} ppm (${bs.bioSlugKg.toFixed(2)} kg / ${bs.bioSlugL.toFixed(2)} L)</b></div>
        <div class="param-row"><span>Biodispersant (15 ppm)</span><b>${bs.dispersantKg.toFixed(2)} kg (${bs.dispersantL.toFixed(2)} L)</b></div>
        <div class="param-row"><span>${esc(bs.scaleAgentName)}</span><b>${bs.recScaleDosePpm} ppm (${bs.scaleFeedLPerHr.toFixed(3)} L/h)</b></div>
        <div class="param-row"><span>Acid pH Control (H₂SO₄ 98%)</span><b>${bs.acidLPerHr.toFixed(3)} L/h (${bs.acidMonthlyKg.toFixed(1)} kg/bln)</b></div>
        <div class="param-row"><span>Est. Monthly Cost (Bio+Scale+Acid)</span><b>IDR ${Math.round(bs.bioMonthlyCostIdr + bs.scaleMonthlyCostIdr + bs.acidMonthlyCostIdr).toLocaleString('id-ID')}</b></div>
        <p style="font-size:10px;color:#b91c1c;margin-top:6px"><b>${isId ? 'Catatan:' : 'Note:'}</b> ${isId ? 'Kunci auto blowdown selama injeksi slug biosida. Molibdat DILARANG di saluran sanitasi (40 CFR 503.13).' : 'Lock out auto blowdown during biocide slug dosing. Molybdates are PROHIBITED in sanitary sewers (40 CFR 503.13).'}</p>
      </div>
      <div class="card">${svgBioScale}</div>
    </div>
    <div class="grid g2">
      <div class="card">
        <h3>${isId ? 'Tabel 1 — Bahan Kimia Kondisioning (JEA BMP)' : 'Table 1 — Conditioning Chemicals (JEA BMP)'}</h3>
        <table>
          <tr><th>${isId ? 'Bahan Kimia' : 'Chemical'}</th><th>${isId ? 'Fungsi' : 'Use'}</th><th>Max / App</th><th>Status</th></tr>
          ${data.chemicals
            .map(
              (c) => `<tr class="${c.status === 'prohibited' ? 'danger-row' : ''}">
            <td>${esc(isId ? c.nameId : c.nameEn)}</td>
            <td>${esc(isId ? c.useId : c.useEn)}</td>
            <td class="mono">${esc(c.maxConc)}</td>
            <td>${c.status === 'prohibited' ? 'PROHIBITED' : c.status === 'permit_note' ? 'PERMIT' : 'OK'}</td>
          </tr>`,
            )
            .join('')}
        </table>
      </div>
      <div class="card">
        <h3>${isId ? 'Tabel 2 — Jadwal Pemantauan & Uji Air Minimum' : 'Table 2 — Minimum Monitoring Schedule'}</h3>
        <table>
          <tr><th>${isId ? 'Frekuensi' : 'Frequency'}</th><th>${isId ? 'Tugas Pengujian & Inspeksi' : 'Recommended Tasks'}</th></tr>
          ${data.monitoring
            .map(
              (m) => `<tr><td><b>${esc(isId ? m.freqId : m.freqEn)}</b></td><td>${esc((isId ? m.tasksId : m.tasksEn).join(' • '))}</td></tr>`,
            )
            .join('')}
        </table>
      </div>
    </div>
  </section>
</main>
<div class="mst-footer">${esc(MST_WATERMARK_TEXT)} · CoolWorks Series XF (${esc(am.id)}) — Complete 9-Tab Engineering Report</div>
<script>
function openTab(id, el){
  document.querySelectorAll('main > section.section').forEach(s => s.classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');
  document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
  if(el) el.classList.add('active');
}
function showAllTabs(){
  document.querySelectorAll('main > section.section').forEach(s => s.classList.remove('hidden'));
  document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
}
</script>
</body>
</html>`;

  triggerHtmlDownload(html, `CoolWorks_${modelId}_Full9Tab_Report_${dateStamp}.html`);
  return 'report';
}
