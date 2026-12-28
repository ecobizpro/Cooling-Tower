import type { jsPDF } from 'jspdf';

const _embeddedWm =
  typeof window !== 'undefined'
    ? (window as unknown as { __MST_WATERMARK_DATA_URL__?: string }).__MST_WATERMARK_DATA_URL__
    : undefined;

export const MST_WATERMARK_SRC =
  _embeddedWm && _embeddedWm.startsWith('data:image/')
    ? _embeddedWm
    : `${import.meta.env.BASE_URL}assets/aistudio/Logo_MST_pastinempel_a9ae50c6.webp`;
export const MST_WATERMARK_TEXT = 'MST Pasti Nempel · www.mediasarangtawon.com';

interface WatermarkAsset {
  img: HTMLImageElement;
  pngDataUrl: string;
  pngBytes: Uint8Array;
  width: number;
  height: number;
  aspect: number;
}

let cachedAsset: WatermarkAsset | null = null;
let loadPromise: Promise<WatermarkAsset | null> | null = null;

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const idx = dataUrl.indexOf(',');
  const b64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Preload & convert the WebP logo into a transparent PNG data URL + raw bytes for universal PDF/Office compatibility */
export function ensureWatermarkAsset(): Promise<WatermarkAsset | null> {
  if (cachedAsset) return Promise.resolve(cachedAsset);
  if (loadPromise) return loadPromise;
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  loadPromise = new Promise<WatermarkAsset | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = Math.max(1, img.naturalWidth || 400);
        const h = Math.max(1, img.naturalHeight || 200);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const pngDataUrl = canvas.toDataURL('image/png');
        const pngBytes = dataUrlToBytes(pngDataUrl);
        cachedAsset = {
          img,
          pngDataUrl,
          pngBytes,
          width: w,
          height: h,
          aspect: w / h,
        };
        resolve(cachedAsset);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = MST_WATERMARK_SRC;
  });
  return loadPromise;
}

export function preloadWatermark() {
  void ensureWatermarkAsset();
}

export function getCachedWatermarkAsset(): WatermarkAsset | null {
  return cachedAsset;
}

/** Stamp subtle diagonal center watermark + crisp bottom-right MST badge onto any 2D canvas */
export function stampWatermarkOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  asset: WatermarkAsset | null = cachedAsset,
) {
  if (w < 40 || h < 40) return;

  // 1. Faint center diagonal watermark
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate((-18 * Math.PI) / 180);
  if (asset) {
    const wmW = Math.min(w * 0.48, 420);
    const wmH = wmW / asset.aspect;
    ctx.globalAlpha = 0.14;
    ctx.drawImage(asset.img, -wmW / 2, -wmH / 2, wmW, wmH);
  } else {
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#dc2626';
    ctx.font = `bold ${Math.max(14, Math.round(w * 0.045))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MST Pasti Nempel', 0, -10);
    ctx.font = `600 ${Math.max(10, Math.round(w * 0.022))}px sans-serif`;
    ctx.fillText('www.mediasarangtawon.com', 0, 18);
  }
  ctx.restore();

  // 2. Transparent bottom-right MST logo stamp (no white backing box)
  const pad = Math.max(8, Math.round(Math.min(w, h) * 0.022));
  const badgeW = Math.min(Math.max(96, Math.round(w * 0.19)), 200);
  const badgeH = asset ? Math.round(badgeW / asset.aspect) : Math.round(badgeW * 0.46);
  const bx = w - badgeW - pad;
  const by = h - badgeH - pad;

  ctx.save();
  if (asset) {
    ctx.globalAlpha = 0.62;
    ctx.drawImage(asset.img, bx, by, badgeW, badgeH);
  } else {
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = '#dc2626';
    ctx.font = `bold ${Math.max(10, Math.round(badgeW * 0.12))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MST Pasti Nempel', bx + badgeW / 2, by + badgeH / 2);
  }
  ctx.restore();
}

/** Capture a WebGL/2D canvas into a PNG data URL with MST watermark baked directly in (sync) */
export function captureCanvasWithWatermarkSync(sourceCanvas: HTMLCanvasElement): string {
  try {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    if (!w || !h) return '';
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (!ctx) return sourceCanvas.toDataURL('image/png');
    ctx.drawImage(sourceCanvas, 0, 0, w, h);
    stampWatermarkOnCanvas(ctx, w, h, cachedAsset);
    return out.toDataURL('image/png');
  } catch {
    try {
      return sourceCanvas.toDataURL('image/png');
    } catch {
      return '';
    }
  }
}

/** Async version ensuring watermark PNG is loaded before compositing onto any data URL */
export async function applyWatermarkToDataUrl(dataUrl: string): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return '';
  const asset = await ensureWatermarkAsset();
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const out = document.createElement('canvas');
        out.width = img.naturalWidth || 800;
        out.height = img.naturalHeight || 500;
        const ctx = out.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0);
        stampWatermarkOnCanvas(ctx, out.width, out.height, asset);
        resolve(out.toDataURL('image/png'));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/** Stamp subtle center diagonal MST watermark + bottom-right badge + URL footer onto the current jsPDF page */
export function stampWatermarkOnPdf(
  doc: jsPDF,
  opts?: { asset?: WatermarkAsset | null; isA3Sheet?: boolean },
) {
  const asset = opts?.asset ?? cachedAsset;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const isA3 = opts?.isA3Sheet ?? pageW > 350;

  // 1. Subtle center watermark
  if (asset?.pngDataUrl) {
    try {
      const wmW = isA3 ? 130 : 96;
      const wmH = wmW / asset.aspect;
      const hasGState = typeof (doc as unknown as { GState?: new (o: { opacity: number }) => unknown }).GState === 'function';
      if (hasGState) {
        const GStateCtor = (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState;
        doc.saveGraphicsState();
        doc.setGState(new GStateCtor({ opacity: 0.11 }));
        doc.addImage(asset.pngDataUrl, 'PNG', (pageW - wmW) / 2, (pageH - wmH) / 2, wmW, wmH, 'mst_wm_center', 'FAST', 18);
        doc.restoreGraphicsState();
      }
    } catch {
      // Fallback text watermark if GState unavailable
    }
  } else {
    try {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isA3 ? 40 : 28);
      doc.setTextColor(220, 226, 234);
      doc.text('MST PASTI NEMPEL', pageW / 2, pageH / 2, { align: 'center', angle: 20 });
    } catch {
      // Ignore
    }
  }

  // 2. Crisp bottom-right (A4) or upper-right notes-bar (A3) logo stamp + attribution line
  const margin = isA3 ? 12 : 10;
  const badgeW = isA3 ? 30 : 32;
  const badgeH = asset ? badgeW / asset.aspect : isA3 ? 14 : 15;
  const bx = isA3 ? pageW - 22 - badgeW : pageW - margin - badgeW;
  const by = isA3 ? 127.5 : pageH - margin - badgeH - 2;

  if (asset?.pngDataUrl) {
    try {
      const hasGState = typeof (doc as unknown as { GState?: new (o: { opacity: number }) => unknown }).GState === 'function';
      if (hasGState) {
        const GStateCtor = (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState;
        doc.saveGraphicsState();
        doc.setGState(new GStateCtor({ opacity: 0.62 }));
        doc.addImage(asset.pngDataUrl, 'PNG', bx, by, badgeW, badgeH, 'mst_wm_badge', 'FAST');
        doc.restoreGraphicsState();
      } else {
        doc.addImage(asset.pngDataUrl, 'PNG', bx, by, badgeW, badgeH, 'mst_wm_badge', 'FAST');
      }
    } catch {
      // Ignore
    }
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(isA3 ? 6.8 : 6.4);
  doc.setTextColor(100, 116, 139);
  doc.text(MST_WATERMARK_TEXT, isA3 ? pageW - 14 : margin, isA3 ? pageH - 11 : pageH - 5.5, {
    align: isA3 ? 'right' : 'left',
  });
}

/** Convert any PNG data URL into Uint8Array bytes */
export function dataUrlToPngBytes(dataUrl: string): Uint8Array | null {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
  try {
    return dataUrlToBytes(dataUrl);
  } catch {
    return null;
  }
}
