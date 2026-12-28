import * as THREE from 'three';
import type { ContourMode, CutawayMode, DisplayMode, SimParams, SimResults } from '../types/engineering';
import { TOWER_PARTS } from '../data/parts';
import { getSeriesModelById } from '../data/towerSeriesData';

export interface TowerSceneController {
  root: THREE.Group;
  fanRotor: THREE.Group;
  plumePoints: THREE.Points;
  dropletPoints: THREE.Points;
  streamlineGroup: THREE.Group;
  vectorGroup: THREE.Group;
  acousticGroup: THREE.Group;
  meshOverlayGroup: THREE.Group;
  partGroups: Map<string, THREE.Group>;
  edgeLines: THREE.LineSegments[];
  clipPlane: THREE.Plane;
  bounds: { sizeX: number; sizeY: number; sizeZ: number; cells: number; modelId: string };
  applyAppearance: (opts: {
    displayMode: DisplayMode;
    contourMode: ContourMode;
    cutawayMode: CutawayMode;
    sectionView: boolean;
    hiddenParts: Set<string>;
    selectedPart: string | null;
    showStreamlines: boolean;
    showMesh: boolean;
    showVectors: boolean;
    params: SimParams;
    results: SimResults;
    darkMode?: boolean;
  }) => void;
  updateExplode: (explodeFactor: number) => void;
  updateAnimation: (dt: number, paused: boolean, results: SimResults, params: SimParams, contourMode: ContourMode) => void;
  dispose: () => void;
}

/** Procedural off-white HORIZONTALLY corrugated FRP panel texture */
function createHorizontalCorrugatedFrp(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f1efe9';
  ctx.fillRect(0, 0, 512, 512);
  // 14 crisp horizontal trapezoidal corrugation ribs
  const ribs = 14;
  for (let y = 0; y < 512; y++) {
    const phase = ((y / 512) * ribs) % 1;
    let delta = 0;
    if (phase < 0.14) delta = -14;
    else if (phase < 0.24) delta = THREE.MathUtils.lerp(-14, 10, (phase - 0.14) / 0.1);
    else if (phase < 0.56) delta = 10;
    else if (phase < 0.66) delta = THREE.MathUtils.lerp(10, -14, (phase - 0.56) / 0.1);
    else delta = -14;
    const r = Math.round(237 + delta);
    const g = Math.round(235 + delta);
    const b = Math.round(229 + delta);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, y, 512, 1);
  }
  // Faint vertical fasteners / seam lines
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.16)';
  ctx.lineWidth = 2;
  for (let x = 256; x < 512; x += 256) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(71, 85, 105, 0.35)';
  for (let y = 18; y < 512; y += 64) {
    ctx.beginPath();
    ctx.arc(10, y, 2, 0, Math.PI * 2);
    ctx.arc(502, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d')!;
  for (let y = 0; y < 256; y++) {
    const phase = ((y / 256) * ribs) % 1;
    let v = 128;
    if (phase < 0.14) v = 60;
    else if (phase < 0.24) v = Math.round(THREE.MathUtils.lerp(60, 215, (phase - 0.14) / 0.1));
    else if (phase < 0.56) v = 215;
    else if (phase < 0.66) v = Math.round(THREE.MathUtils.lerp(215, 60, (phase - 0.56) / 0.1));
    else v = 60;
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(0, y, 256, 1);
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  return { map, bump };
}

/** Procedural rigid PVC crossflow honeycomb/chevron fill texture (neutral grey-beige like p. 1 & p. 3) */
function createPvcCrossflowFillTexture(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c5a52';
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal micro-fluted chevron pattern characteristic of vacuum-formed PVC fill
  const step = 12;
  for (let y = -step; y < 256 + step; y += step) {
    for (let x = -step; x < 256 + step; x += step) {
      ctx.fillStyle = '#9c988c';
      ctx.beginPath();
      ctx.moveTo(x, y + step * 0.5);
      ctx.lineTo(x + step * 0.5, y);
      ctx.lineTo(x + step, y + step * 0.5);
      ctx.lineTo(x + step * 0.5, y + step * 0.72);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#3f3d37';
      ctx.beginPath();
      ctx.moveTo(x + 2, y + step * 0.55);
      ctx.lineTo(x + step * 0.5, y + step * 0.25);
      ctx.lineTo(x + step - 2, y + step * 0.55);
      ctx.lineTo(x + step * 0.5, y + step * 0.92);
      ctx.closePath();
      ctx.fill();
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.5, 2.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const bc = document.createElement('canvas');
  bc.width = 128;
  bc.height = 128;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#606060';
  bctx.fillRect(0, 0, 128, 128);
  bctx.strokeStyle = '#e5e5e5';
  bctx.lineWidth = 2;
  for (let i = -128; i < 256; i += 8) {
    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i + 128, 128);
    bctx.moveTo(i + 128, 0);
    bctx.lineTo(i, 128);
    bctx.stroke();
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3.5, 2.5);
  return { map, bump };
}

/** Procedural hot-water basin floor texture with dark metering orifice holes (matches p. 3 photo #2) */
function createOrificeBasinTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ecebe6';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#1e293b';
  for (let r = 0; r < 6; r++) {
    for (let col = 0; col < 5; col++) {
      const cx = 28 + col * 48 + (r % 2) * 14;
      const cy = 22 + r * 40;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/** Soft radial sprite texture for plume / droplets */
function createSoftSprite(innerColor: string, outerColor: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.45, outerColor);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Build wide-span streamlined axial airfoil blade geometry */
function createAirfoilBladeGeometry(length: number, rootChord: number, tipChord: number): THREE.BufferGeometry {
  const stations = 12;
  const profilePts = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= stations; i++) {
    const t = i / stations;
    const x = 0.22 + t * length;
    const chord = rootChord + (tipChord - rootChord) * t + Math.sin(t * Math.PI) * rootChord * 0.24;
    const twist = THREE.MathUtils.degToRad(24 * (1 - t * 0.65));
    const thick = (0.14 - 0.08 * t) * chord;

    for (let j = 0; j < profilePts; j++) {
      const ang = (j / profilePts) * Math.PI * 2;
      const cz = Math.cos(ang) * chord * 0.5;
      const cy = Math.sin(ang) * thick * (Math.cos(ang) > 0 ? 0.65 : 0.45);
      const y = cy * Math.cos(twist) - cz * Math.sin(twist);
      const z = cy * Math.sin(twist) + cz * Math.cos(twist);
      positions.push(x, y, z);
      uvs.push(t, j / profilePts);
    }
  }

  for (let i = 0; i < stations; i++) {
    for (let j = 0; j < profilePts; j++) {
      const nextJ = (j + 1) % profilePts;
      const a = i * profilePts + j;
      const b = (i + 1) * profilePts + j;
      const c = (i + 1) * profilePts + nextJ;
      const d = i * profilePts + nextJ;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const tipCenterIdx = positions.length / 3;
  positions.push(0.22 + length, 0, 0);
  uvs.push(1, 0.5);
  const tipStart = stations * profilePts;
  for (let j = 0; j < profilePts; j++) {
    const nextJ = (j + 1) % profilePts;
    indices.push(tipStart + j, tipCenterIdx, tipStart + nextJ);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Inverted trapezoidal FRP hopper geometry with smooth rounded corners and C1 top/bottom fillets */
function createFilletedTrapezoidBasinGeometry(
  topX: number,
  topZ: number,
  botX: number,
  botZ: number,
  height: number,
): THREE.BufferGeometry {
  const tx = topX / 2;
  const tz = topZ / 2;
  const bx = botX / 2;
  const bz = botZ / 2;
  const hy = height / 2;

  // Fillet dimensions (clamped safely to half-dimensions)
  const rEdgeBot = Math.min(height * 0.26, bx * 0.35, bz * 0.35);
  const rShoulderTop = Math.min(height * 0.22, Math.max(0.08, tx - bx) * 0.65, Math.max(0.08, tz - bz) * 0.65);
  const slopeEndY = hy - rShoulderTop;
  const slopeStartY = -hy + rEdgeBot * 0.72;
  const cornerRBot = Math.min(0.42, bx * 0.38, bz * 0.38);
  const cornerRTop = Math.min(0.36, tx * 0.22, tz * 0.22);

  // Build smooth vertical loft stations: [y, hx, hz, cornerR]
  interface RingSpec {
    y: number;
    hx: number;
    hz: number;
    r: number;
  }
  const rings: RingSpec[] = [];

  const cubic = (p0: number, p1: number, p2: number, p3: number, t: number) => {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  };

  // Slope interpolation helper between (bx, bz) at -hy and (tx, tz) at +hy
  const slopeAtY = (y: number) => {
    const t = THREE.MathUtils.clamp((y + hy) / height, 0, 1);
    return {
      hx: THREE.MathUtils.lerp(bx, tx, t),
      hz: THREE.MathUtils.lerp(bz, tz, t),
      r: THREE.MathUtils.lerp(cornerRBot, cornerRTop, t),
    };
  };

  // 1. Bottom C1 fillet: horizontal flat base -> sloped wall
  const botFlatX = bx - rEdgeBot;
  const botFlatZ = bz - rEdgeBot;
  const botSlope = slopeAtY(slopeStartY);
  const botSegs = 8;
  for (let i = 0; i <= botSegs; i++) {
    const t = i / botSegs;
    rings.push({
      y: cubic(-hy, -hy, THREE.MathUtils.lerp(-hy, slopeStartY, 0.45), slopeStartY, t),
      hx: cubic(botFlatX, THREE.MathUtils.lerp(botFlatX, bx, 0.58), THREE.MathUtils.lerp(bx, botSlope.hx, 0.42), botSlope.hx, t),
      hz: cubic(botFlatZ, THREE.MathUtils.lerp(botFlatZ, bz, 0.58), THREE.MathUtils.lerp(bz, botSlope.hz, 0.42), botSlope.hz, t),
      r: THREE.MathUtils.lerp(cornerRBot * 0.9, botSlope.r, t),
    });
  }

  // 2. Smooth mid sloped wall stations
  const midSegs = 4;
  for (let i = 1; i < midSegs; i++) {
    const y = THREE.MathUtils.lerp(slopeStartY, slopeEndY, i / midSegs);
    const s = slopeAtY(y);
    rings.push({ y, hx: s.hx, hz: s.hz, r: s.r });
  }

  // 3. Top C1 shoulder fillet: sloped wall -> vertical lip meeting tower box flush
  const topSlope = slopeAtY(slopeEndY);
  const topSegs = 8;
  for (let i = 0; i <= topSegs; i++) {
    const t = i / topSegs;
    rings.push({
      y: cubic(slopeEndY, THREE.MathUtils.lerp(slopeEndY, hy, 0.55), THREE.MathUtils.lerp(slopeEndY, hy, 0.65), hy, t),
      hx: cubic(topSlope.hx, THREE.MathUtils.lerp(topSlope.hx, tx, 0.55), tx, tx, t),
      hz: cubic(topSlope.hz, THREE.MathUtils.lerp(topSlope.hz, tz, 0.55), tz, tz, t),
      r: THREE.MathUtils.lerp(topSlope.r, cornerRTop, t),
    });
  }

  // Sample each ring as a smooth rounded rectangle
  const segPerCorner = 10;
  const ringVertsCount = segPerCorner * 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ri = 0; ri < rings.length; ri++) {
    const { y, hx, hz, r } = rings[ri];
    const cr = Math.min(r, hx * 0.92, hz * 0.92);
    const ix = Math.max(0.01, hx - cr);
    const iz = Math.max(0.01, hz - cr);
    const v = (y + hy) / height;

    // 4 quadrants proceeding (+X -> +Z -> -X -> -Z) so outward normal is T_y × T_θ
    const corners: [number, number, number][] = [
      [ix, iz, 0],
      [-ix, iz, Math.PI * 0.5],
      [-ix, -iz, Math.PI],
      [ix, -iz, Math.PI * 1.5],
    ];
    let ptIdx = 0;
    for (const [cx, cz, startAng] of corners) {
      for (let s = 0; s < segPerCorner; s++) {
        const a = startAng + (s / (segPerCorner - 1)) * (Math.PI * 0.5);
        positions.push(cx + Math.cos(a) * cr, y, cz + Math.sin(a) * cr);
        uvs.push(ptIdx / ringVertsCount, v);
        ptIdx++;
      }
    }
  }

  // Connect adjacent rings smoothly (indexed vertices -> silky Gouraud/Phong normals)
  for (let ri = 0; ri < rings.length - 1; ri++) {
    const rowA = ri * ringVertsCount;
    const rowB = (ri + 1) * ringVertsCount;
    for (let j = 0; j < ringVertsCount; j++) {
      const nextJ = (j + 1) % ringVertsCount;
      const a = rowA + j;
      const b = rowB + j;
      const c = rowB + nextJ;
      const d = rowA + nextJ;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Flat bottom cap (separate vertices so normals stay crisp & pin-free)
  const botCenterIdx = positions.length / 3;
  positions.push(0, -hy, 0);
  uvs.push(0.5, 0.5);
  const botRingStart = positions.length / 3;
  for (let j = 0; j < ringVertsCount; j++) {
    positions.push(positions[j * 3], positions[j * 3 + 1], positions[j * 3 + 2]);
    uvs.push(0.5, 0.5);
  }
  for (let j = 0; j < ringVertsCount; j++) {
    const nextJ = (j + 1) % ringVertsCount;
    indices.push(botCenterIdx, botRingStart + j, botRingStart + nextJ);
  }

  // Inner cavity rings (double-walled hollow FRP basin so cooling box floor opens straight inside!)
  const wallT = Math.min(0.11, bx * 0.14, bz * 0.14);
  const innerStartOffset = positions.length / 3;
  for (let ri = 0; ri < rings.length; ri++) {
    const src = rings[ri];
    const iy = ri === 0 ? -hy + wallT : THREE.MathUtils.lerp(-hy + wallT, hy, (src.y + hy) / height);
    const ihx = Math.max(0.12, src.hx - wallT);
    const ihz = Math.max(0.12, src.hz - wallT);
    const cr = Math.min(Math.max(0.06, src.r - wallT * 0.55), ihx * 0.92, ihz * 0.92);
    const ix = Math.max(0.01, ihx - cr);
    const iz = Math.max(0.01, ihz - cr);
    const v = (iy + hy) / height;

    const corners: [number, number, number][] = [
      [ix, iz, 0],
      [-ix, iz, Math.PI * 0.5],
      [-ix, -iz, Math.PI],
      [ix, -iz, Math.PI * 1.5],
    ];
    let ptIdx = 0;
    for (const [cx, cz, startAng] of corners) {
      for (let s = 0; s < segPerCorner; s++) {
        const a = startAng + (s / (segPerCorner - 1)) * (Math.PI * 0.5);
        positions.push(cx + Math.cos(a) * cr, iy, cz + Math.sin(a) * cr);
        uvs.push(ptIdx / ringVertsCount, v);
        ptIdx++;
      }
    }
  }
  // Connect inner cavity walls (reversed winding -> inward normals visible from inside tower!)
  for (let ri = 0; ri < rings.length - 1; ri++) {
    const rowA = innerStartOffset + ri * ringVertsCount;
    const rowB = innerStartOffset + (ri + 1) * ringVertsCount;
    for (let j = 0; j < ringVertsCount; j++) {
      const nextJ = (j + 1) % ringVertsCount;
      const a = rowA + j;
      const b = rowB + j;
      const c = rowB + nextJ;
      const d = rowA + nextJ;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  // Flat inner basin floor (+Y normal inside cavity)
  const inFloorCenter = positions.length / 3;
  positions.push(0, -hy + wallT, 0);
  uvs.push(0.5, 0.5);
  const inFloorRing = positions.length / 3;
  for (let j = 0; j < ringVertsCount; j++) {
    const src = (innerStartOffset + j) * 3;
    positions.push(positions[src], positions[src + 1], positions[src + 2]);
    uvs.push(0.5, 0.5);
  }
  for (let j = 0; j < ringVertsCount; j++) {
    const nextJ = (j + 1) % ringVertsCount;
    indices.push(inFloorCenter, inFloorRing + nextJ, inFloorRing + j);
  }

  // Open-top annular rim lip connecting outer mouth directly to inner mouth (NO solid top lid!)
  const outerTopOff = (rings.length - 1) * ringVertsCount;
  const innerTopOff = innerStartOffset + (rings.length - 1) * ringVertsCount;
  const rimOuterStart = positions.length / 3;
  for (let j = 0; j < ringVertsCount; j++) {
    const src = (outerTopOff + j) * 3;
    positions.push(positions[src], positions[src + 1], positions[src + 2]);
    uvs.push(j / ringVertsCount, 1);
  }
  const rimInnerStart = positions.length / 3;
  for (let j = 0; j < ringVertsCount; j++) {
    const src = (innerTopOff + j) * 3;
    positions.push(positions[src], positions[src + 1], positions[src + 2]);
    uvs.push(j / ringVertsCount, 0);
  }
  for (let j = 0; j < ringVertsCount; j++) {
    const nextJ = (j + 1) % ringVertsCount;
    const o0 = rimOuterStart + j;
    const o1 = rimOuterStart + nextJ;
    const i0 = rimInnerStart + j;
    const i1 = rimInnerStart + nextJ;
    indices.push(o0, i0, o1);
    indices.push(o1, i0, i1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Open rectangular perimeter frame collar (cooling box floor opens straight down into basin) */
function createHollowRectFrameGeo(
  outerW: number,
  outerD: number,
  innerW: number,
  innerD: number,
  height: number,
  innerR = 0.24,
): THREE.BufferGeometry {
  const hw = outerW / 2;
  const hd = outerD / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.lineTo(-hw, hd);
  shape.closePath();

  const ihw = innerW / 2;
  const ihd = innerD / 2;
  const r = Math.min(innerR, ihw * 0.3, ihd * 0.3);
  const hole = new THREE.Path();
  hole.moveTo(-ihw + r, -ihd);
  hole.lineTo(ihw - r, -ihd);
  hole.absarc(ihw - r, -ihd + r, r, -Math.PI / 2, 0, false);
  hole.lineTo(ihw, ihd - r);
  hole.absarc(ihw - r, ihd - r, r, 0, Math.PI / 2, false);
  hole.lineTo(-ihw + r, ihd);
  hole.absarc(-ihw + r, ihd - r, r, Math.PI / 2, Math.PI, false);
  hole.lineTo(-ihw, -ihd + r);
  hole.absarc(-ihw + r, -ihd + r, r, Math.PI, Math.PI * 1.5, false);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 10,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

/** Rounded rectangle beveled flange pad matching the smooth FRP hopper base */
function createRoundedFlangeGeometry(width: number, depth: number, height: number, radius: number): THREE.BufferGeometry {
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(radius, hw * 0.45, hd * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.absarc(hw - r, -hd + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(hw, hd - r);
  shape.absarc(hw - r, hd - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-hw + r, hd);
  shape.absarc(-hw + r, hd - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-hw, -hd + r);
  shape.absarc(-hw + r, -hd + r, r, Math.PI, Math.PI * 1.5, false);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, height - 0.02),
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.01,
    curveSegments: 12,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

export function buildCoolingTowerScene(
  renderer: THREE.WebGLRenderer,
  initialParams: SimParams,
): TowerSceneController {
  const seriesModel = getSeriesModelById(initialParams.seriesModelId);
  const cells = seriesModel.cells;

  // Relative parametric scale ratios (1.0 at active catalog model base dims so proportions stay exact)
  const baseW = seriesModel.widthMm / 1000;
  const baseH = seriesModel.totalHMm / 1000;
  const baseFillH = (seriesModel.h2Mm - 1050) / 1000;
  const baseFanD = seriesModel.fanDiameterMm / 1000;
  const scaleW = THREE.MathUtils.clamp((initialParams.towerWidth || baseW) / baseW, 0.62, 1.8);
  const scaleH = THREE.MathUtils.clamp((initialParams.towerHeight || baseH) / baseH, 0.66, 1.6);
  const scaleFill = THREE.MathUtils.clamp((initialParams.fillHeight || baseFillH) / baseFillH, 0.64, 1.68);
  const scaleFan = THREE.MathUtils.clamp((initialParams.fanDiameter || baseFanD) / baseFanD, 0.58, 1.6);
  const casingWallT = 0.09 + (THREE.MathUtils.clamp(initialParams.casingThicknessMm || 8, 6, 16) - 6) * 0.011;
  const casingOuterOff = 0.05 + casingWallT / 2;

  // World scale: ~1.6x real meters so a single-cell XF-250 reads with crisp CAD engineering presence
  const SCALE = 1.62;
  const cellLen = Math.max(3.1, Math.min(5.6, (seriesModel.lengthMm / 1000 / cells) * SCALE * (0.65 + 0.35 * scaleW)));
  const totalLenX = cellLen * cells;
  const halfLenX = totalLenX / 2;

  // Crossflow air enters along ±Z through BOTH exposed PVC fill faces across depth W
  const baseDepthZ = Math.max(5.6, Math.min(6.9, (seriesModel.widthMm / 1000) * SCALE));
  const depthZ = THREE.MathUtils.clamp(baseDepthZ * scaleW, 4.4, 9.8);
  const halfZ = depthZ / 2;

  // Open H.D.G.S. leg support elevation (Page 1 signature silhouette; no concrete basin)
  const basePlateH = 0.05;
  const legH = 1.56;
  const basinBottomY = basePlateH + legH; // molded FRP cold water basin sits atop open steel leg frame
  const basinH = 0.38;
  const casingBottomY = basinBottomY + basinH;
  const baseCasingH = (seriesModel.h2Mm / 1000) * SCALE - 0.35; // ~4.2–5.0 units
  const casingH = THREE.MathUtils.clamp(baseCasingH * scaleH, 2.9, 7.6);
  const deckY = casingBottomY + casingH;
  const stackH = Math.max(1.32, Math.min(1.68, (seriesModel.h1Mm / 1000) * SCALE * 0.98 * (0.85 + 0.15 * scaleH)));

  // Crossflow fill geometry parameters (on ±Z sides) — clamped inside box casing
  const fillThick = 1.18;
  const fillH = THREE.MathUtils.clamp((casingH - 0.48) * scaleFill, Math.min(1.15, casingH - 0.42), casingH - 0.38);
  const fillBottomY = casingBottomY + 0.08;
  const fillCenterY = fillBottomY + fillH / 2;
  const fillCenterZ = halfZ - fillThick / 2 - 0.04;

  // Axial fan radius driven by catalog + fanDiameter slider, clamped safely inside punched center deck
  const centerDeckClearZ = Math.max(1.4, depthZ - fillThick * 2 - 0.52);
  const maxSafeFanR = Math.max(0.7, Math.min(centerDeckClearZ / 2 - 0.14, cellLen / 2 - 0.44));
  const baseFanR = Math.max(1.02, Math.min(1.56, (seriesModel.fanDiameterMm / 2000) * SCALE * 0.95));
  const fanR = THREE.MathUtils.clamp(baseFanR * scaleFan, 0.62, maxSafeFanR);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const root = new THREE.Group();
  root.name = `CoolWorks_${seriesModel.id}`;

  const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.1);
  const edgeLines: THREE.LineSegments[] = [];
  const partGroups = new Map<string, THREE.Group>();
  const partMeshes = new Map<string, THREE.Mesh[]>();
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTex: THREE.Texture[] = [];
  const fanRotors: THREE.Group[] = [];
  const bladeRotors: THREE.Group[] = [];
  const louverBlades: { mesh: THREE.Mesh; sideZ: 1 | -1 }[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // Procedural textures
  const corrTex = createHorizontalCorrugatedFrp(maxAniso);
  corrTex.map.repeat.set(Math.max(1, cells * 0.85), 1);
  corrTex.bump.repeat.set(Math.max(1, cells * 0.85), 1);
  const fillTex = createPvcCrossflowFillTexture(maxAniso);
  const orificeTex = createOrificeBasinTexture(maxAniso);
  const plumeSprite = createSoftSprite('rgba(240,249,255,0.85)', 'rgba(186,230,253,0.28)');
  const dropSprite = createSoftSprite('rgba(125,211,252,0.95)', 'rgba(56,189,248,0.42)');
  disposableTex.push(corrTex.map, corrTex.bump, fillTex.map, fillTex.bump, orificeTex, plumeSprite, dropSprite);

  const registerPart = (id: string): THREE.Group => {
    const g = new THREE.Group();
    g.name = id;
    g.userData.partId = id;
    partGroups.set(id, g);
    partMeshes.set(id, []);
    root.add(g);
    return g;
  };

  const addCadMesh = (
    partId: string,
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
    opts?: { pos?: [number, number, number]; rot?: [number, number, number]; cast?: boolean; edgeThresh?: number },
  ) => {
    trackGeo(geo);
    trackMat(mat);
    const mesh = new THREE.Mesh(geo, mat);
    if (opts?.pos) mesh.position.set(...opts.pos);
    if (opts?.rot) mesh.rotation.set(...opts.rot);
    mesh.castShadow = opts?.cast ?? true;
    mesh.receiveShadow = true;
    mesh.userData.partId = partId;
    mesh.userData.origColor = mat.color.getHex();
    mesh.userData.origOpacity = mat.opacity;
    mesh.userData.origTransparent = mat.transparent;
    mesh.layers.enable(1);

    const edges = new THREE.EdgesGeometry(geo, opts?.edgeThresh ?? 28);
    trackGeo(edges);
    const lineMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0x475569,
        transparent: true,
        opacity: 0.28,
      }),
    );
    const line = new THREE.LineSegments(edges, lineMat);
    mesh.add(line);
    edgeLines.push(line);

    parent.add(mesh);
    partMeshes.get(partId)?.push(mesh);
    return mesh;
  };

  /** Create a watertight hollow pipe / flange ring / tapered hub with real wall thickness */
  const createHollowRingGeo = (
    outerBotR: number,
    outerTopR: number,
    innerR: number,
    height: number,
    radialSegs = 28,
  ): THREE.BufferGeometry => {
    const hy = height / 2;
    const safeInner = Math.max(0.004, Math.min(innerR, Math.min(outerBotR, outerTopR) - 0.003));
    const pts = [
      new THREE.Vector2(safeInner, -hy),
      new THREE.Vector2(outerBotR, -hy),
      new THREE.Vector2(outerTopR, hy),
      new THREE.Vector2(safeInner, hy),
      new THREE.Vector2(safeInner, -hy),
    ];
    const geo = new THREE.LatheGeometry(pts, radialSegs);
    geo.computeVertexNormals();
    return geo;
  };

  /** Add a realistic hollow thick-walled pipe with a slightly darker interior metallic bore liner */
  const addHollowPipe = (
    partId: string,
    parent: THREE.Object3D,
    opts: {
      outerR: number;
      innerR?: number;
      length: number;
      pos: [number, number, number];
      rot?: [number, number, number];
      mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
      segs?: number;
      cast?: boolean;
      edgeThresh?: number;
    },
  ) => {
    const segs = opts.segs ?? 24;
    const innerR = opts.innerR ?? opts.outerR * 0.78;
    const mesh = addCadMesh(
      partId,
      parent,
      createHollowRingGeo(opts.outerR, opts.outerR, innerR, opts.length, segs),
      opts.mat,
      { pos: opts.pos, rot: opts.rot, cast: opts.cast ?? true, edgeThresh: opts.edgeThresh ?? 40 },
    );
    // Matte-dark inner bore liner so looking down the hollow pipe reads with real industrial depth
    const linerGeo = trackGeo(new THREE.CylinderGeometry(innerR - 0.001, innerR - 0.001, opts.length - 0.004, segs, 1, true));
    const linerMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.78,
        metalness: 0.45,
        side: THREE.BackSide,
      }),
    );
    const liner = new THREE.Mesh(linerGeo, linerMat);
    liner.userData.partId = partId;
    liner.layers.enable(1);
    mesh.add(liner);
    return mesh;
  };

  /** Build a detailed, truly hollow ASME B16.5 Raised-Face (RF) weld-neck pipe flange assembly */
  const addDetailedFlange = (
    partId: string,
    parent: THREE.Object3D,
    opts: {
      pos: [number, number, number];
      axis: 'x' | 'y' | 'z';
      dir?: 1 | -1; // direction the raised face points
      pipeR: number;
      innerR?: number;
      flangeR?: number;
      thick?: number;
      boltCount?: number;
      mated?: boolean;
      openBore?: boolean;
      blind?: boolean;
      cast?: boolean;
    },
  ) => {
    const dir = opts.dir ?? 1;
    const pipeR = opts.pipeR;
    const innerR = opts.innerR ?? pipeR * 0.78;
    const flangeR = opts.flangeR ?? pipeR * 1.78;
    const thick = opts.thick ?? Math.max(0.036, pipeR * 0.36);
    const neckH = Math.max(0.045, thick * 1.25);
    const rfR = pipeR + (flangeR - pipeR) * 0.44;
    const rfH = thick * 0.18;
    const gasketH = thick * 0.16;
    const boltCircleR = (rfR + flangeR) * 0.52;
    const boltCount = opts.boltCount ?? (pipeR >= 0.11 ? 12 : pipeR >= 0.08 ? 8 : 4);
    const boltR = Math.max(0.009, (flangeR - rfR) * 0.17);
    const mated = opts.mated ?? false;
    const cast = opts.cast ?? true;

    const grp = new THREE.Group();
    grp.position.set(...opts.pos);
    // Align local +Y along requested axis & dir
    if (opts.axis === 'x') grp.rotation.z = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    else if (opts.axis === 'z') grp.rotation.x = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    else if (dir < 0) grp.rotation.x = Math.PI;
    parent.add(grp);

    const flangeMat = () =>
      new THREE.MeshStandardMaterial({ color: 0xdbe2e8, roughness: 0.24, metalness: 0.88 });
    const rfMat = () =>
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.18, metalness: 0.92 });
    const hubMat = () =>
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.34, metalness: 0.72 });
    const gasketMat = () =>
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.08 });

    // Hollow flange disc + chamfer rim + hollow weld-neck tapered hub + hollow Raised Face ring
    const addHalfFlange = (ySign: 1 | -1, yOffset: number) => {
      // Hollow Flange Disc (real center hole matching innerR)
      addCadMesh(partId, grp, createHollowRingGeo(flangeR, flangeR, innerR, thick, 28), flangeMat(), {
        pos: [0, yOffset + (ySign > 0 ? -thick / 2 : thick / 2), 0],
        cast,
        edgeThresh: 40,
      });
      // Outer chamfer lip band for machined contrast
      addCadMesh(partId, grp, new THREE.TorusGeometry(flangeR - boltR * 0.18, Math.max(0.004, thick * 0.09), 6, 28), rfMat(), {
        pos: [0, yOffset + (ySign > 0 ? -thick * 0.08 : thick * 0.08), 0],
        rot: [Math.PI / 2, 0, 0],
        cast: false,
        edgeThresh: 80,
      });
      // Hollow Weld-neck tapered hub behind flange
      addCadMesh(
        partId,
        grp,
        createHollowRingGeo(
          ySign > 0 ? pipeR * 1.0 : pipeR * 1.24,
          ySign > 0 ? pipeR * 1.24 : pipeR * 1.0,
          innerR,
          neckH,
          24,
        ),
        hubMat(),
        {
          pos: [0, yOffset + (ySign > 0 ? -thick - neckH / 2 : thick + neckH / 2), 0],
          cast: false,
          edgeThresh: 45,
        },
      );
      // Hollow Raised Face (RF) sealing ring
      addCadMesh(partId, grp, createHollowRingGeo(rfR, rfR, innerR, rfH, 28), rfMat(), {
        pos: [0, yOffset + (ySign > 0 ? rfH / 2 : -rfH / 2), 0],
        cast: false,
        edgeThresh: 50,
      });
    };

    addHalfFlange(1, 0);

    // Hollow dark EPDM / spiral-wound gasket ring on sealing face (open center bore!)
    addCadMesh(partId, grp, createHollowRingGeo(rfR * 0.96, rfR * 0.96, innerR + 0.002, gasketH, 28), gasketMat(), {
      pos: [0, rfH + gasketH / 2, 0],
      cast: false,
      edgeThresh: 60,
    });

    if (mated) {
      addHalfFlange(-1, rfH * 2 + gasketH);
    } else if (opts.blind) {
      // Solid bolted blind flange plate sealing off the hollow pipe end
      addCadMesh(partId, grp, new THREE.CylinderGeometry(flangeR, flangeR, thick * 0.72, 28), flangeMat(), {
        pos: [0, rfH + gasketH + thick * 0.36, 0],
        cast: false,
        edgeThresh: 35,
      });
    } else if (opts.openBore !== false) {
      // Machined concentric RF serration rings around the real open bore (no fake solid plug!)
      [0.32, 0.65].forEach((frac) => {
        const serR = innerR + (rfR * 0.94 - innerR) * frac;
        addCadMesh(
          partId,
          grp,
          new THREE.TorusGeometry(serR, Math.max(0.0025, (rfR - innerR) * 0.035), 6, 28),
          rfMat(),
          {
            pos: [0, rfH + 0.001, 0],
            rot: [Math.PI / 2, 0, 0],
            cast: false,
            edgeThresh: 85,
          },
        );
      });
      // Thin dark metallic bore sleeve inside flange throat for crisp inner shadow transition
      const throatGeo = trackGeo(new THREE.CylinderGeometry(innerR - 0.001, innerR - 0.001, thick + rfH + gasketH, 24, 1, true));
      const throatMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.35, side: THREE.BackSide }),
      );
      const throat = new THREE.Mesh(throatGeo, throatMat);
      throat.position.y = (rfH + gasketH - thick) / 2;
      throat.userData.partId = partId;
      grp.add(throat);
    }

    // Instanced Hex Bolts, Nuts & Flat Washers around bolt circle
    const spanTop = mated ? rfH * 2 + gasketH + thick : opts.blind ? rfH + gasketH + thick * 0.72 : rfH * 0.35;
    const spanBot = -thick;
    const studLen = spanTop - spanBot + boltR * 4.4;
    const studMidY = (spanTop + spanBot) / 2;

    const studGeo = trackGeo(new THREE.CylinderGeometry(boltR * 0.58, boltR * 0.58, studLen, 8));
    const hexGeo = trackGeo(new THREE.CylinderGeometry(boltR * 1.18, boltR * 1.18, boltR * 1.45, 6));
    const washerGeo = trackGeo(new THREE.CylinderGeometry(boltR * 1.55, boltR * 1.55, boltR * 0.32, 10));
    const boltMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.2 }));
    const nutMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.26 }));

    const studs = new THREE.InstancedMesh(studGeo, boltMat, boltCount);
    const heads = new THREE.InstancedMesh(hexGeo, boltMat, boltCount);
    const nuts = new THREE.InstancedMesh(hexGeo, nutMat, boltCount);
    const washersTop = new THREE.InstancedMesh(washerGeo, nutMat, boltCount);
    const washersBot = new THREE.InstancedMesh(washerGeo, nutMat, boltCount);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < boltCount; i++) {
      const a = (i / boltCount) * Math.PI * 2;
      const bx = Math.cos(a) * boltCircleR;
      const bz = Math.sin(a) * boltCircleR;

      dummy.position.set(bx, studMidY, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      studs.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx, spanTop + boltR * 0.85, bz);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx, spanBot - boltR * 0.85, bz);
      dummy.rotation.set(0, a + 0.3, 0);
      dummy.updateMatrix();
      nuts.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx, spanTop + boltR * 0.16, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      washersTop.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx, spanBot - boltR * 0.16, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      washersBot.setMatrixAt(i, dummy.matrix);
    }

    for (const inst of [studs, heads, nuts, washersTop, washersBot]) {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.userData.partId = partId;
      inst.layers.enable(1);
      grp.add(inst);
    }
  };

  // Standard industrial crossflow Series XF material palette
  const hdgsMat = () =>
    new THREE.MeshStandardMaterial({
      color: 0xb7c0c8,
      roughness: 0.42,
      metalness: 0.78,
    });
  const hdgsDarkMat = () =>
    new THREE.MeshStandardMaterial({
      color: 0x7c8791,
      roughness: 0.44,
      metalness: 0.8,
    });
  const frpCreamMat = () =>
    new THREE.MeshPhysicalMaterial({
      color: 0xf4f2ec,
      map: corrTex.map,
      bumpMap: corrTex.bump,
      bumpScale: 0.045,
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.28,
      clearcoatRoughness: 0.38,
      side: THREE.DoubleSide,
    });
  const frpSmoothWhiteMat = () =>
    new THREE.MeshPhysicalMaterial({
      color: 0xf5f5f2,
      roughness: 0.34,
      metalness: 0.05,
      clearcoat: 0.4,
      clearcoatRoughness: 0.3,
      side: THREE.DoubleSide,
    });
  const frpTrimMat = () =>
    new THREE.MeshStandardMaterial({
      color: 0xe6e4dc,
      roughness: 0.42,
      metalness: 0.06,
    });
  const frpWrapMat = () =>
    new THREE.MeshPhysicalMaterial({
      color: 0xeeece2,
      roughness: 0.46,
      metalness: 0.03,
      clearcoat: 0.34,
      clearcoatRoughness: 0.4,
    });
  const frpLayupBandMat = () =>
    new THREE.MeshStandardMaterial({
      color: 0xe0ddd0,
      roughness: 0.56,
      metalness: 0.04,
    });
  const pipeGreyMat = () =>
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.42,
      metalness: 0.45,
    });
  const valveOrangeMat = () =>
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.38,
      metalness: 0.38,
    });
  const motorMat = () =>
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.38,
      metalness: 0.62,
    });
  const ssMat = () =>
    new THREE.MeshStandardMaterial({
      color: 0xdbe2e8,
      roughness: 0.22,
      metalness: 0.9,
    });

  // ------------------------------------------------------------------
  // 1. OPEN H.D.G.S. STEEL FRAME, FRP COLD WATER BASIN & FRP SUMP
  // ------------------------------------------------------------------
  const gBasin = registerPart('basin_slab');
  const gCols = registerPart('frp_columns');
  const gSuction = registerPart('suction_box');
  const gMakeup = registerPart('makeup_drain');

  // Perimeter open steel legs along front/back (±Z) flanking the trapezoidal FRP basin cleanly
  const legZPositions = [-halfZ + 0.14, halfZ - 0.14];
  for (let c = 0; c <= cells; c++) {
    const lx = -halfLenX + c * cellLen + (c === 0 ? 0.14 : c === cells ? -0.14 : 0);
    for (const lz of legZPositions) {
      // H.D.G.S. anchor baseplate seated directly on floor
      addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.38, basePlateH, 0.38), hdgsDarkMat(), {
        pos: [lx, basePlateH / 2, lz],
      });
      addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.14, legH, 0.14), hdgsMat(), {
        pos: [lx, basePlateH + legH / 2, lz],
      });
    }
    // Perimeter crossbeam tie along Z at top of legs (under cooling tower box)
    addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.15, 0.2, depthZ - 0.06), hdgsMat(), {
      pos: [lx, basinBottomY - 0.1, 0],
    });
  }

  // Longitudinal H.D.G.S. perimeter girders along X
  legZPositions.forEach((lz) => {
    addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(totalLenX + 0.04, 0.22, 0.16), hdgsMat(), {
      pos: [0, basinBottomY - 0.11, lz],
    });
  });

  // Full-height open-top inverted trapezoidal FRP Cold Water Basin(s) directly under cooling box (NO solid floor slab!)
  const hopperH = legH;
  const hopperCenterY = basePlateH + hopperH / 2;
  const pipeY = basePlateH + hopperH * 0.28;
  const waterFrac = 0.62;
  const waterLevelY = basePlateH + hopperH * waterFrac;

  for (let c = 0; c < cells; c++) {
    const cx = -halfLenX + cellLen * (c + 0.5);
    const topX = cellLen - 0.26;
    const topZ = depthZ - 0.26;
    const botX = Math.max(1.5, cellLen * 0.56);
    const botZ = Math.max(2.0, depthZ * 0.44);

    // Per-cell hollow FRP basin perimeter collar & stiffening rim — center floor is WIDE OPEN straight into basin!
    addCadMesh(
      'basin_slab',
      gBasin,
      createHollowRectFrameGeo(cellLen + 0.08, depthZ + 0.12, topX - 0.18, topZ - 0.18, basinH, 0.28),
      frpSmoothWhiteMat(),
      { pos: [cx, basinBottomY + basinH / 2, 0], edgeThresh: 42 },
    );
    addCadMesh(
      'basin_slab',
      gBasin,
      createHollowRectFrameGeo(cellLen + 0.2, depthZ + 0.24, topX - 0.18, topZ - 0.18, 0.08, 0.28),
      frpTrimMat(),
      { pos: [cx, basinBottomY + basinH - 0.04, 0], cast: false, edgeThresh: 42 },
    );

    // Smoothly filleted hollow open-top inverted trapezoidal molded FRP hopper basin (height == legH!)
    addCadMesh(
      'basin_slab',
      gBasin,
      createFilletedTrapezoidBasinGeometry(topX, topZ, botX, botZ, hopperH),
      frpSmoothWhiteMat(),
      { pos: [cx, hopperCenterY, 0], edgeThresh: 42 },
    );
    // Smooth rounded molded bottom flange pad / fiberglass base seam rim
    addCadMesh(
      'basin_slab',
      gBasin,
      createRoundedFlangeGeometry(botX + 0.04, botZ + 0.04, 0.06, 0.36),
      frpTrimMat(),
      { pos: [cx, basePlateH + 0.03, 0], cast: false, edgeThresh: 42 },
    );
    // Cooled water pool resting INSIDE the open hollow trapezoidal FRP basin!
    const poolW = THREE.MathUtils.lerp(botX, topX, waterFrac) - 0.32;
    const poolD = THREE.MathUtils.lerp(botZ, topZ, waterFrac) - 0.32;
    addCadMesh(
      'basin_slab',
      gBasin,
      createRoundedFlangeGeometry(poolW, poolD, 0.04, 0.28),
      new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        roughness: 0.1,
        metalness: 0.06,
        transparent: true,
        opacity: 0.68,
        clearcoat: 0.85,
      }),
      { pos: [cx, waterLevelY, 0], cast: false, edgeThresh: 65 },
    );

    // Cold water outlet header (C) — integrated into FRP basin & wrapped with fiberglass overlay!
    const outZ = -(botZ / 2 + (topZ - botZ) * 0.28 * 0.5);
    const outX = cx + 0.18;
    // Inner hollow steel/FRP liner pipe emerging from inside the basin through to outer flange
    addHollowPipe('suction_box', gSuction, {
      outerR: 0.14,
      innerR: 0.11,
      length: 1.12,
      pos: [outX, pipeY, outZ - 0.36],
      rot: [Math.PI / 2, 0, 0],
      mat: pipeGreyMat(),
      segs: 28,
    });
    // Molded fiberglass (FRP) wrap jacket encapsulating the header barrel up to behind the RF flange
    addCadMesh(
      'suction_box',
      gSuction,
      createHollowRingGeo(0.182, 0.182, 0.138, 0.92, 28),
      frpWrapMat(),
      { pos: [outX, pipeY, outZ - 0.32], rot: [Math.PI / 2, 0, 0], edgeThresh: 42 },
    );
    // Flared hand-laid fiberglass layup gusset saddle merging header seamlessly into sloped FRP basin wall
    addCadMesh(
      'basin_slab',
      gBasin,
      createHollowRingGeo(0.36, 0.19, 0.138, 0.38, 28),
      frpWrapMat(),
      { pos: [outX, pipeY, outZ - 0.01], rot: [-Math.PI / 2, 0, 0], edgeThresh: 45 },
    );
    // Two raised fiberglass roving reinforcing wrap bands along the encapsulated header
    [-0.3, -0.58].forEach((dz) => {
      addCadMesh('suction_box', gSuction, new THREE.TorusGeometry(0.184, 0.016, 8, 28), frpLayupBandMat(), {
        pos: [outX, pipeY, outZ + dz],
        cast: false,
        edgeThresh: 80,
      });
    });
    // Outer ANSI B16.5 RF weld-neck outlet flange (C) — exposed bolted face with real open bore!
    addDetailedFlange('suction_box', gSuction, {
      pos: [outX, pipeY, outZ - 0.92],
      axis: 'z',
      dir: -1,
      pipeR: 0.14,
      innerR: 0.11,
      flangeR: 0.255,
      thick: 0.052,
      boltCount: 12,
      openBore: true,
    });

    // Drain (D) & Overflow (O) on opposite sloped wall — FRP-wrapped nozzles integrated into basin
    const frontZ = botZ / 2 + (topZ - botZ) * 0.28 * 0.5;
    addHollowPipe('suction_box', gSuction, {
      outerR: 0.065,
      innerR: 0.048,
      length: 0.84,
      pos: [cx - 0.48, pipeY, frontZ + 0.28],
      rot: [Math.PI / 2, 0, 0],
      mat: hdgsDarkMat(),
      segs: 20,
    });
    addCadMesh(
      'suction_box',
      gSuction,
      createHollowRingGeo(0.092, 0.092, 0.063, 0.68, 22),
      frpWrapMat(),
      { pos: [cx - 0.48, pipeY, frontZ + 0.26], rot: [Math.PI / 2, 0, 0], edgeThresh: 45 },
    );
    addCadMesh(
      'basin_slab',
      gBasin,
      createHollowRingGeo(0.19, 0.096, 0.063, 0.26, 22),
      frpWrapMat(),
      { pos: [cx - 0.48, pipeY, frontZ + 0.02], rot: [Math.PI / 2, 0, 0], edgeThresh: 45 },
    );
    addDetailedFlange('suction_box', gSuction, {
      pos: [cx - 0.48, pipeY, frontZ + 0.7],
      axis: 'z',
      dir: 1,
      pipeR: 0.065,
      innerR: 0.048,
      flangeR: 0.132,
      thick: 0.032,
      boltCount: 4,
      openBore: true,
      cast: false,
    });

    // Auto Make-up (A) & Quick Make-up (M) — FRP saddle collar integrated into sloped basin wall
    const makeupZ = (botZ + topZ) / 4;
    const makeupY = basePlateH + hopperH * 0.55;
    addHollowPipe('makeup_drain', gMakeup, {
      outerR: 0.048,
      innerR: 0.036,
      length: 0.75,
      pos: [cx + 0.5, makeupY, makeupZ + 0.4],
      rot: [Math.PI / 2, 0, 0],
      mat: valveOrangeMat(),
      segs: 20,
    });
    addCadMesh(
      'basin_slab',
      gBasin,
      createHollowRingGeo(0.145, 0.072, 0.047, 0.28, 20),
      frpWrapMat(),
      { pos: [cx + 0.5, makeupY, makeupZ + 0.14], rot: [Math.PI / 2, 0, 0], edgeThresh: 45 },
    );
    addDetailedFlange('makeup_drain', gMakeup, {
      pos: [cx + 0.5, makeupY, makeupZ + 0.3],
      axis: 'z',
      dir: 1,
      pipeR: 0.048,
      flangeR: 0.102,
      thick: 0.026,
      boltCount: 4,
      openBore: false,
      cast: false,
    });
    addCadMesh('makeup_drain', gMakeup, new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25 }), {
      pos: [cx + 0.5, makeupY, makeupZ + 0.78],
    });
  }

  // ------------------------------------------------------------------
  // 2. CORRUGATED FRP END CASING WALLS (±X) & ACCESS DOOR
  // ------------------------------------------------------------------
  const gFront = registerPart('casing_front'); // +X wall (with access door)
  const gBack = registerPart('casing_back');   // -X wall
  const gLeft = registerPart('casing_left');   // -Z upper air-inlet header shroud & corner trims
  const gRight = registerPart('casing_right'); // +Z upper air-inlet header shroud & corner trims

  // Front (+X) horizontally corrugated FRP casing (thickness synced to casingThicknessMm!)
  addCadMesh('casing_front', gFront, new THREE.BoxGeometry(casingWallT, casingH, depthZ + 0.08), frpCreamMat(), {
    pos: [halfLenX + 0.05, casingBottomY + casingH / 2, 0],
  });
  // Corner vertical angle trims on +X
  [-halfZ, halfZ].forEach((cz) => {
    addCadMesh('casing_front', gFront, new THREE.BoxGeometry(0.22, casingH + 0.14, 0.22), frpTrimMat(), {
      pos: [halfLenX + 0.08, casingBottomY + casingH / 2, cz],
    });
  });
  // Molded FRP Access Door on +X wall (matches Page 1 exactly!)
  const doorW = 1.18;
  const doorH = Math.min(2.65, casingH * 0.62);
  const doorY = casingBottomY + doorH / 2 + 0.62;
  const doorZ = 0.28;
  const doorShift = casingOuterOff - 0.12;
  // Recessed outer frame
  addCadMesh('casing_front', gFront, new THREE.BoxGeometry(0.19, doorH + 0.22, doorW + 0.22), frpTrimMat(), {
    pos: [halfLenX + 0.11 + doorShift, doorY, doorZ],
  });
  // Door leaf
  addCadMesh('casing_front', gFront, new THREE.BoxGeometry(0.22, doorH, doorW), frpSmoothWhiteMat(), {
    pos: [halfLenX + 0.14 + doorShift, doorY, doorZ],
  });
  // Two stainless butt hinges (left edge) + latch handle (right edge)
  [-doorH * 0.28, doorH * 0.28].forEach((hy) => {
    addCadMesh('casing_front', gFront, new THREE.BoxGeometry(0.08, 0.22, 0.08), ssMat(), {
      pos: [halfLenX + 0.24 + doorShift, doorY + hy, doorZ - doorW / 2 + 0.02],
      cast: false,
    });
  });
  addCadMesh('casing_front', gFront, new THREE.BoxGeometry(0.1, 0.18, 0.06), hdgsDarkMat(), {
    pos: [halfLenX + 0.26 + doorShift, doorY, doorZ + doorW / 2 - 0.12],
    cast: false,
  });

  // Back (-X) horizontally corrugated FRP casing
  addCadMesh('casing_back', gBack, new THREE.BoxGeometry(casingWallT, casingH, depthZ + 0.08), frpCreamMat(), {
    pos: [-halfLenX - 0.05, casingBottomY + casingH / 2, 0],
  });
  [-halfZ, halfZ].forEach((cz) => {
    addCadMesh('casing_back', gBack, new THREE.BoxGeometry(0.22, casingH + 0.14, 0.22), frpTrimMat(), {
      pos: [-halfLenX - 0.08, casingBottomY + casingH / 2, cz],
    });
  });

  // Top curved air-inlet header shrouds along ±Z (matches smooth white lip over PVC fill on Page 1!)
  const shroudH = 0.56;
  addCadMesh('casing_left', gLeft, new THREE.BoxGeometry(totalLenX + 0.16, shroudH, 0.26), frpSmoothWhiteMat(), {
    pos: [0, deckY - shroudH / 2 + 0.08, -halfZ - 0.02],
  });
  addCadMesh('casing_right', gRight, new THREE.BoxGeometry(totalLenX + 0.16, shroudH, 0.26), frpSmoothWhiteMat(), {
    pos: [0, deckY - shroudH / 2 + 0.08, halfZ + 0.02],
  });
  // Optional inter-cell vertical mullions along ±Z
  for (let c = 1; c < cells; c++) {
    const mx = -halfLenX + c * cellLen;
    addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.18, casingH, 0.24), hdgsMat(), {
      pos: [mx, casingBottomY + casingH / 2, -halfZ],
    });
    addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.18, casingH, 0.24), hdgsMat(), {
      pos: [mx, casingBottomY + casingH / 2, halfZ],
    });
  }

  // ------------------------------------------------------------------
  // 3. EXPOSED CROSSFLOW PVC FILL (±Z), X-BRACING & DRIFT ELIMINATORS
  // ------------------------------------------------------------------
  const gFillLow = registerPart('fill_lower');
  const gFillUp = registerPart('fill_upper');
  const gFillSup = registerPart('fill_support');
  const gDrift = registerPart('drift_eliminator');
  const gLouvers = registerPart('louvers');
  const gBrace = registerPart('x_bracing');

  const halfFillH = fillH / 2 - 0.02;
  const pvcFillMat = () =>
    new THREE.MeshStandardMaterial({
      color: 0xbcb8aa,
      map: fillTex.map,
      bumpMap: fillTex.bump,
      bumpScale: 0.055,
      roughness: 0.72,
      metalness: 0.05,
    });

  for (let c = 0; c < cells; c++) {
    const cx = -halfLenX + cellLen * (c + 0.5);
    const fw = cellLen - 0.22;

    // Both air-inlet faces: -Z (left) and +Z (right)
    [-1, 1].forEach((sideZ) => {
      const fz = sideZ * fillCenterZ;
      const louverCenterZ = sideZ * (halfZ + 0.03);
      const louverDepth = 0.2;
      const innerBraceZ = sideZ * (halfZ - fillThick - 0.26);

      // Lower & upper crossflow rigid PVC fill blocks
      addCadMesh('fill_lower', gFillLow, new THREE.BoxGeometry(fw, halfFillH, fillThick), pvcFillMat(), {
        pos: [cx, fillBottomY + halfFillH / 2, fz],
        cast: true,
        edgeThresh: 45,
      });
      addCadMesh('fill_upper', gFillUp, new THREE.BoxGeometry(fw, halfFillH, fillThick), pvcFillMat(), {
        pos: [cx, fillBottomY + halfFillH * 1.5 + 0.04, fz],
        cast: true,
        edgeThresh: 45,
      });

      // Integral drift eliminator baffle right behind each fill bank inside plenum (< 0.005%)
      addCadMesh(
        'drift_eliminator',
        gDrift,
        new THREE.BoxGeometry(fw - 0.06, fillH - 0.04, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.65, metalness: 0.08 }),
        { pos: [cx, fillCenterY, sideZ * (halfZ - fillThick - 0.12)], cast: false },
      );

      // Full Crossflow Air-Inlet Louvers mounted on BOTH left (-Z) & right (+Z) outer faces
      const louverBladeMat = () =>
        new THREE.MeshStandardMaterial({
          color: 0x526478,
          roughness: 0.48,
          metalness: 0.16,
        });

      // Vertical C-channel side frames + top/bottom header & sill channels
      [-fw / 2 - 0.04, fw / 2 + 0.04].forEach((ox) => {
        addCadMesh('louvers', gLouvers, new THREE.BoxGeometry(0.09, fillH + 0.08, louverDepth), hdgsMat(), {
          pos: [cx + ox, fillCenterY, louverCenterZ],
          cast: false,
        });
      });
      [fillBottomY - 0.03, fillBottomY + fillH + 0.01].forEach((hy) => {
        addCadMesh('louvers', gLouvers, new THREE.BoxGeometry(fw + 0.16, 0.075, louverDepth), hdgsMat(), {
          pos: [cx, hy, louverCenterZ],
          cast: false,
        });
      });
      // Center vertical stiffener post for wide cells
      if (fw > 2.0) {
        addCadMesh('louvers', gLouvers, new THREE.BoxGeometry(0.055, fillH, louverDepth - 0.02), hdgsDarkMat(), {
          pos: [cx, fillCenterY, louverCenterZ],
          cast: false,
        });
      }
      // Stacked downward-outward angled chevron louver blades (angle synced live to params.louverAngleDeg!)
      const louverYMin = fillBottomY + 0.11;
      const louverYMax = fillBottomY + fillH - 0.11;
      const louverCount = Math.max(6, Math.round((louverYMax - louverYMin) / 0.24) + 1);
      const bladeTilt = sideZ * THREE.MathUtils.degToRad(initialParams.louverAngleDeg || 45);
      for (let i = 0; i < louverCount; i++) {
        const ly = louverCount > 1 ? louverYMin + ((louverYMax - louverYMin) * i) / (louverCount - 1) : fillCenterY;
        const lvMesh = addCadMesh('louvers', gLouvers, new THREE.BoxGeometry(fw - 0.02, 0.026, 0.21), louverBladeMat(), {
          pos: [cx, ly, louverCenterZ],
          rot: [bladeTilt, 0, 0],
          cast: true,
          edgeThresh: 35,
        });
        louverBlades.push({ mesh: lvMesh, sideZ: sideZ as 1 | -1 });
      }

      // Fill support bottom channel beam
      addCadMesh('fill_support', gFillSup, new THREE.BoxGeometry(fw + 0.06, 0.1, fillThick + 0.08), hdgsDarkMat(), {
        pos: [cx, fillBottomY - 0.04, fz],
        cast: false,
      });

      // Diagonal galvanized/SS316 X-BRACING tie rods mounted on the INNER SIDE of each filler bank (inside plenum!)
      const brW = fw - 0.16;
      const brH = fillH - 0.2;
      const diagLen = Math.hypot(brW, brH);
      const diagAng = Math.atan2(brW, brH);
      [-1, 1].forEach((sign) => {
        addCadMesh(
          'x_bracing',
          gBrace,
          new THREE.CylinderGeometry(0.024, 0.024, diagLen, 10),
          ssMat(),
          {
            pos: [cx, fillCenterY, innerBraceZ],
            rot: [0, 0, sign * diagAng],
            cast: false,
            edgeThresh: 60,
          },
        );
      });
      // Center turnbuckle clamp disk on inner X-brace crossing
      addCadMesh('x_bracing', gBrace, new THREE.CylinderGeometry(0.068, 0.068, 0.055, 12), hdgsDarkMat(), {
        pos: [cx, fillCenterY, innerBraceZ],
        rot: [Math.PI / 2, 0, 0],
        cast: false,
      });
      // 4 bolted corner gusset plates anchoring inner X-bracing to inner filler frame
      [-brW / 2, brW / 2].forEach((gx) => {
        [-brH / 2, brH / 2].forEach((gy) => {
          addCadMesh('x_bracing', gBrace, new THREE.BoxGeometry(0.18, 0.18, 0.028), hdgsDarkMat(), {
            pos: [cx + gx, fillCenterY + gy, innerBraceZ],
            cast: false,
          });
        });
      });
    });
  }

  // Internal H.D.G.S. Steel Reinforcement Beams — FLOOR LEVEL ONLY (between left -Z & right +Z fill frames, NO wall bracing)
  const innerZ = halfZ - fillThick - 0.22;
  const plenumSpanZ = Math.max(0.8, innerZ * 2);
  const floorBeamY = casingBottomY + 0.14;

  // Flat longitudinal steel tie-rails strictly at floor level along both inner fill-support edges (±innerZ)
  [-innerZ, innerZ].forEach((lz) => {
    addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(totalLenX - 0.28, 0.12, 0.11), hdgsMat(), {
      pos: [0, floorBeamY, lz],
      cast: false,
    });
  });

  // Transverse floor-level steel cross-beams at every frame line (c = 0..cells)
  for (let c = 0; c <= cells; c++) {
    const fx = -halfLenX + c * cellLen + (c === 0 ? 0.18 : c === cells ? -0.18 : 0);
    addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.12, 0.13, plenumSpanZ + 0.16), hdgsMat(), {
      pos: [fx, floorBeamY, 0],
      cast: false,
    });
    // Flat horizontal bolted corner gusset plates at left/right floor beam joints
    [-innerZ + 0.12, innerZ - 0.12].forEach((gz) => {
      addCadMesh('x_bracing', gBrace, new THREE.BoxGeometry(0.28, 0.03, 0.24), hdgsDarkMat(), {
        pos: [fx, floorBeamY + 0.07, gz],
        cast: false,
      });
    });
  }

  // Mid-cell floor-level steel cross-tie beams spanning left-to-right filler frames
  for (let c = 0; c < cells; c++) {
    const cx = -halfLenX + cellLen * (c + 0.5);
    addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.1, 0.11, plenumSpanZ + 0.06), hdgsMat(), {
      pos: [cx, floorBeamY, 0],
      cast: false,
    });
  }

  // ------------------------------------------------------------------
  // 3B. MAIN STRUCTURAL H.D.G.S. STEEL BOX PORTAL FRAME (gCols)
  //     Full rigid knockdown skeleton carrying fan deck, louvers, fill,
  //     hot water basins, and casing panels while keeping the central
  //     plenum corridor clear & the bottom basin opening wide open.
  // ------------------------------------------------------------------
  const topBeamY = deckY - 0.1;
  const colOuterZ = halfZ - 0.14;
  const fillBayMidZ = (colOuterZ + innerZ) * 0.5;
  const fillBaySpanZ = Math.max(0.2, colOuterZ - innerZ);

  // Longitudinal upper eave beams (±colOuterZ) & inner deck-edge stringers (±innerZ)
  [-colOuterZ, colOuterZ].forEach((lz) => {
    // Upper outer eave beam supporting header shrouds & hot water basin edge
    addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(totalLenX - 0.06, 0.16, 0.14), hdgsMat(), {
      pos: [0, topBeamY, lz],
      cast: false,
    });
    // Lower perimeter box sill beam seated atop basin collar & lower steel legs
    addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(totalLenX - 0.06, 0.14, 0.14), hdgsMat(), {
      pos: [0, casingBottomY + 0.08, lz],
      cast: false,
    });
  });
  [-innerZ, innerZ].forEach((lz) => {
    // Upper inner deck-edge stringer carrying punched fan deck, stack & drive assembly
    addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(totalLenX - 0.24, 0.16, 0.14), hdgsMat(), {
      pos: [0, topBeamY, lz],
      cast: false,
    });
  });

  // Per-frame-line vertical portal columns (outer + inner filler edges), rafters, gussets & end knee-braces
  for (let c = 0; c <= cells; c++) {
    const fx = -halfLenX + c * cellLen + (c === 0 ? 0.18 : c === cells ? -0.18 : 0);
    const isEnd = c === 0 || c === cells;

    // Full-width top transverse portal rafter tying left/right columns under fan deck
    addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.15, 0.17, depthZ - 0.2), hdgsMat(), {
      pos: [fx, topBeamY, 0],
      cast: false,
    });
    // Lower outer fill-bay sill ties connecting outer columns to inner floor rail corners
    [-1, 1].forEach((signZ) => {
      addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.14, 0.14, fillBaySpanZ + 0.12), hdgsMat(), {
        pos: [fx, casingBottomY + 0.08, signZ * fillBayMidZ],
        cast: false,
      });

      // Outer corner/bay main vertical H.D.G.S. box column (casingBottomY -> deckY)
      addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.16, casingH, 0.16), hdgsMat(), {
        pos: [fx, casingBottomY + casingH / 2, signZ * colOuterZ],
        cast: false,
      });
      // Outer column top & bottom bolted flange collar plates
      [casingBottomY + 0.03, deckY - 0.03].forEach((py) => {
        addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.25, 0.035, 0.25), hdgsDarkMat(), {
          pos: [fx, py, signZ * colOuterZ],
          cast: false,
        });
      });

      // Inner filler-edge vertical main steel column (connects floor rail directly to top deck stringer)
      addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.13, casingH, 0.13), hdgsMat(), {
        pos: [fx, casingBottomY + casingH / 2, signZ * innerZ],
        cast: false,
      });
      // Inner column top & bottom bolted cap/base flange plates + vertical splice gussets
      [casingBottomY + 0.03, deckY - 0.03].forEach((py) => {
        addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.22, 0.03, 0.22), hdgsDarkMat(), {
          pos: [fx, py, signZ * innerZ],
          cast: false,
        });
      });
      addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.24, 0.24, 0.03), hdgsDarkMat(), {
        pos: [fx, topBeamY - 0.08, signZ * (innerZ - 0.075)],
        cast: false,
      });
      addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.24, 0.22, 0.03), hdgsDarkMat(), {
        pos: [fx, floorBeamY + 0.08, signZ * (innerZ - 0.075)],
        cast: false,
      });

      // Outer column top & bottom steel corner gusset plates along end frames (±X)
      if (isEnd) {
        const signX = c === 0 ? -1 : 1;
        addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.03, 0.28, 0.28), hdgsDarkMat(), {
          pos: [fx + signX * 0.09, topBeamY - 0.1, signZ * (colOuterZ - 0.06)],
          cast: false,
        });
        addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.03, 0.26, 0.28), hdgsDarkMat(), {
          pos: [fx + signX * 0.09, casingBottomY + 0.16, signZ * (colOuterZ - 0.06)],
          cast: false,
        });
        // Rigid 45° corner knee-brace haunch inside end-wall portal (top corners only, clear plenum!)
        const kbLen = 0.68;
        addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.085, kbLen, 0.085), hdgsDarkMat(), {
          pos: [fx, topBeamY - 0.28, signZ * (colOuterZ - 0.28)],
          rot: [-signZ * (Math.PI / 4), 0, 0],
          cast: false,
        });
      }
    });
  }

  // Mid-cell upper transverse rafter stubs supporting twin gravity hot water basins (stops at ±innerZ)
  for (let c = 0; c < cells; c++) {
    const cx = -halfLenX + cellLen * (c + 0.5);
    [-1, 1].forEach((signZ) => {
      addCadMesh('frp_columns', gCols, new THREE.BoxGeometry(0.11, 0.13, fillBaySpanZ + 0.08), hdgsMat(), {
        pos: [cx, topBeamY, signZ * fillBayMidZ],
        cast: false,
      });
    });
  }

  // ------------------------------------------------------------------
  // 4. TOP FAN DECK, TWIN GRAVITY HOT WATER BASINS & DISTRIBUTION BOXES
  // ------------------------------------------------------------------
  const gDeck = registerPart('fan_deck');
  const gHeader = registerPart('header_manifold');
  const gNozzles = registerPart('spray_nozzles');
  const gRiser = registerPart('riser_pipe');

  // Center fan deck walkway running along X across all cells — with TRUE HOLLOW CIRCULAR FAN OPENINGS punched straight through into the plenum!
  const centerDeckW = depthZ - fillThick * 2 - 0.16;
  const fanHoleR = Math.max(0.6, Math.min(fanR + 0.22, centerDeckW / 2 - 0.12, cellLen / 2 - 0.12));
  const deckShape = new THREE.Shape();
  const dhx = totalLenX / 2 + 0.08;
  const dhz = centerDeckW / 2;
  deckShape.moveTo(-dhx, -dhz);
  deckShape.lineTo(dhx, -dhz);
  deckShape.lineTo(dhx, dhz);
  deckShape.lineTo(-dhx, dhz);
  deckShape.closePath();

  for (let c = 0; c < cells; c++) {
    const cx = -halfLenX + cellLen * (c + 0.5);
    const hole = new THREE.Path();
    hole.absarc(cx, 0, fanHoleR, 0, Math.PI * 2, true);
    deckShape.holes.push(hole);
  }

  const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
    depth: 0.22,
    bevelEnabled: false,
    curveSegments: 36,
  });
  deckGeo.rotateX(-Math.PI / 2);
  deckGeo.computeVertexNormals();
  addCadMesh('fan_deck', gDeck, deckGeo, frpTrimMat(), {
    pos: [0, deckY, 0],
    edgeThresh: 40,
  });

  // Molded hollow FRP collar curb ring & dark inner liner around each cut fan opening + plenum support crossbeams
  for (let c = 0; c < cells; c++) {
    const cx = -halfLenX + cellLen * (c + 0.5);
    addCadMesh('fan_deck', gDeck, createHollowRingGeo(fanHoleR + 0.11, fanHoleR + 0.11, fanHoleR, 0.28, 36), frpSmoothWhiteMat(), {
      pos: [cx, deckY + 0.14, 0],
      cast: false,
      edgeThresh: 45,
    });
    // Slim H.D.G.S. structural spider beams spanning beneath fan hub inside open plenum (visible from above!)
    [0, Math.PI / 2].forEach((rotY) => {
      addCadMesh('fan_deck', gDeck, new THREE.BoxGeometry(fanHoleR * 1.98, 0.08, 0.09), hdgsDarkMat(), {
        pos: [cx, deckY + 0.02, 0],
        rot: [0, rotY, 0],
        cast: false,
      });
    });
  }

  // Twin open gravity hot water basins on ±Z (above fill banks) with metering orifice floors!
  for (let c = 0; c < cells; c++) {
    const cx = -halfLenX + cellLen * (c + 0.5);
    [-1, 1].forEach((sideZ) => {
      const bz = sideZ * fillCenterZ;
      const basinFloorMat = new THREE.MeshStandardMaterial({
        color: 0xefeee9,
        map: orificeTex,
        roughness: 0.5,
        metalness: 0.04,
      });
      addCadMesh('fan_deck', gDeck, new THREE.BoxGeometry(cellLen - 0.14, 0.18, fillThick + 0.12), basinFloorMat, {
        pos: [cx, deckY + 0.08, bz],
      });
      // Perimeter lip walls of open hot water basin
      addCadMesh('fan_deck', gDeck, new THREE.BoxGeometry(cellLen - 0.08, 0.28, 0.09), frpSmoothWhiteMat(), {
        pos: [cx, deckY + 0.24, bz + sideZ * (fillThick / 2 + 0.05)],
      });
      // Raised white FRP Distribution Box atop each hot water basin (Page 2 & 3!)
      addCadMesh('header_manifold', gHeader, new THREE.BoxGeometry(0.92, 0.44, 0.68), frpSmoothWhiteMat(), {
        pos: [cx, deckY + 0.34, bz],
      });
      // Header distribution side hollow manifold stub — seamlessly integrated & fiberglass-wrapped onto FRP distribution box!
      const hdrOutZ = bz + sideZ * 0.34;
      addHollowPipe('header_manifold', gHeader, {
        outerR: 0.088,
        innerR: 0.068,
        length: 0.32,
        pos: [cx - 0.24, deckY + 0.36, hdrOutZ + sideZ * 0.12],
        rot: [Math.PI / 2, 0, 0],
        mat: pipeGreyMat(),
        segs: 24,
        cast: false,
      });
      // Fiberglass (FRP) wrap jacket encapsulating header barrel up to behind blind flange
      addCadMesh(
        'header_manifold',
        gHeader,
        createHollowRingGeo(0.118, 0.118, 0.086, 0.23, 24),
        frpWrapMat(),
        { pos: [cx - 0.24, deckY + 0.36, hdrOutZ + sideZ * 0.095], rot: [Math.PI / 2, 0, 0], cast: false, edgeThresh: 45 },
      );
      // Flared fiberglass layup saddle collar fusing header directly into FRP box / hot water basin
      addCadMesh(
        'header_manifold',
        gHeader,
        createHollowRingGeo(0.2, 0.122, 0.086, 0.13, 24),
        frpWrapMat(),
        { pos: [cx - 0.24, deckY + 0.36, hdrOutZ + sideZ * 0.03], rot: [sideZ > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0], cast: false, edgeThresh: 45 },
      );
      addCadMesh('header_manifold', gHeader, new THREE.TorusGeometry(0.12, 0.011, 8, 24), frpLayupBandMat(), {
        pos: [cx - 0.24, deckY + 0.36, hdrOutZ + sideZ * 0.17],
        cast: false,
        edgeThresh: 80,
      });
      addDetailedFlange('header_manifold', gHeader, {
        pos: [cx - 0.24, deckY + 0.36, hdrOutZ + sideZ * 0.28],
        axis: 'z',
        dir: sideZ > 0 ? 1 : -1,
        pipeR: 0.088,
        innerR: 0.068,
        flangeR: 0.172,
        thick: 0.036,
        boltCount: 8,
        blind: true,
        cast: false,
      });
      // Inlet hollow riser pipe I feeding distribution box with fiberglass overlay neck collar, mated RF coupling & open top RF flange
      const riserZ = bz + sideZ * 0.14;
      addHollowPipe('riser_pipe', gRiser, {
        outerR: 0.095,
        innerR: 0.074,
        length: 0.58,
        pos: [cx + 0.08, deckY + 0.85, riserZ],
        mat: pipeGreyMat(),
        segs: 28,
      });
      // Molded fiberglass layup boss collar integrating riser base seamlessly into FRP box deck
      addCadMesh(
        'header_manifold',
        gHeader,
        createHollowRingGeo(0.24, 0.14, 0.074, 0.12, 28),
        frpWrapMat(),
        { pos: [cx + 0.08, deckY + 0.56, riserZ], cast: false, edgeThresh: 45 },
      );
      // Mated bolted RF flange joint sealing riser pipe to distribution box FRP boss
      addDetailedFlange('riser_pipe', gRiser, {
        pos: [cx + 0.08, deckY + 0.62, riserZ],
        axis: 'y',
        dir: 1,
        pipeR: 0.095,
        innerR: 0.074,
        flangeR: 0.185,
        thick: 0.038,
        boltCount: 8,
        mated: true,
        cast: false,
      });
      // Top inlet ANSI B16.5 RF weld-neck flange (I) — real open bore looking down inside riser!
      addDetailedFlange('riser_pipe', gRiser, {
        pos: [cx + 0.08, deckY + 1.14, riserZ],
        axis: 'y',
        dir: 1,
        pipeR: 0.095,
        innerR: 0.074,
        flangeR: 0.19,
        thick: 0.042,
        boltCount: 8,
        openBore: true,
      });
      // Subtle translucent metering water sheet
      addCadMesh(
        'spray_nozzles',
        gNozzles,
        new THREE.BoxGeometry(cellLen - 0.26, 0.03, fillThick - 0.08),
        new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.32, roughness: 0.1 }),
        { pos: [cx, deckY + 0.19, bz], cast: false, edgeThresh: 60 },
      );
    });
  }

  // ------------------------------------------------------------------
  // 5. PER-CELL LOW-PROFILE WHITE FRP VENTURI FAN STACK, GUARD, MOTOR & V-BELT
  // ------------------------------------------------------------------
  const gStack = registerPart('fan_stack');
  const gStackFront = new THREE.Group(); // +X front 180° half (hidden in half/quarter cutaway)
  const gStackBack = new THREE.Group();  // -X back 180° half (always visible)
  const gStackCutCaps = new THREE.Group(); // Solid section cap faces at x = cx (visible only in half/quarter cutaway)
  gStackCutCaps.visible = false;
  gStack.add(gStackFront, gStackBack, gStackCutCaps);

  const gHub = registerPart('fan_hub');
  const gBlades = registerPart('fan_blades');
  const gGearbox = registerPart('gearbox');
  const gShaft = registerPart('drive_shaft');
  const gMotor = registerPart('electric_motor');
  const gSafety = registerPart('handrails_ladder');
  const gInst = registerPart('instrumentation');

  const stackPts = [
    new THREE.Vector2(fanR + 0.34, 0.0),
    new THREE.Vector2(fanR + 0.12, 0.24),
    new THREE.Vector2(fanR + 0.04, 0.56),
    new THREE.Vector2(fanR + 0.1, 0.96),
    new THREE.Vector2(fanR + 0.24, stackH - 0.12),
    new THREE.Vector2(fanR + 0.32, stackH),
    new THREE.Vector2(fanR + 0.22, stackH),
    new THREE.Vector2(fanR + 0.14, stackH - 0.12),
    new THREE.Vector2(fanR + 0.0, 0.96),
    new THREE.Vector2(fanR - 0.04, 0.56),
    new THREE.Vector2(fanR + 0.04, 0.24),
    new THREE.Vector2(fanR + 0.24, 0.0),
  ];
  // Three.js LatheGeometry: x = r*sin(phi), z = r*cos(phi) -> [0, PI] = +X front half, [PI, 2PI] = -X back half
  const stackGeoFront = trackGeo(new THREE.LatheGeometry(stackPts, 24, 0, Math.PI));
  const stackGeoBack = trackGeo(new THREE.LatheGeometry(stackPts, 24, Math.PI, Math.PI));

  // Solid cross-section cap shape matching stackPts profile at cut plane x = cx
  const cutCapShape = new THREE.Shape();
  cutCapShape.moveTo(stackPts[0].x, stackPts[0].y);
  for (let i = 1; i < stackPts.length; i++) cutCapShape.lineTo(stackPts[i].x, stackPts[i].y);
  cutCapShape.closePath();
  const cutCapGeoPosZ = trackGeo(new THREE.ShapeGeometry(cutCapShape));
  cutCapGeoPosZ.rotateY(-Math.PI / 2); // +X local -> +Z world, face normal toward +X
  const cutCapGeoNegZ = trackGeo(new THREE.ShapeGeometry(cutCapShape));
  cutCapGeoNegZ.rotateY(Math.PI / 2); // +X local -> -Z world, face normal toward +X
  // Ensure +Z cap faces outward (+X) and -Z cap faces outward (+X)
  const cutCapMat = () =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd97706, // engineering cutaway section highlight (amber FRP cut face)
        roughness: 0.72,
        metalness: 0.06,
        side: THREE.DoubleSide,
      }),
    );

  // Split half-torus helper for top outer flange lip & wire guard rings
  const makeHalfTorus = (radius: number, tube: number, segs: number, front: boolean) => {
    const g = trackGeo(new THREE.TorusGeometry(radius, tube, 8, segs, Math.PI));
    g.rotateX(Math.PI / 2);
    g.rotateY(front ? Math.PI / 2 : -Math.PI / 2);
    return g;
  };

  const numBlades = Math.max(4, Math.min(8, Math.round(initialParams.fanBlades || 6)));
  const bladeLen = fanR - 0.28;
  const rootChord = numBlades <= 4 ? 0.34 : numBlades <= 6 ? 0.28 : 0.23;
  const tipChord = numBlades <= 4 ? 0.19 : numBlades <= 6 ? 0.16 : 0.13;
  const bladeGeo = trackGeo(createAirfoilBladeGeometry(bladeLen, rootChord, tipChord));

  for (let c = 0; c < cells; c++) {
    const cx = -halfLenX + cellLen * (c + 0.5);

    // White FRP Venturi Fan Stack (split into +X front & -X back 180° shells)
    addCadMesh('fan_stack', gStackFront, stackGeoFront.clone(), frpSmoothWhiteMat(), {
      pos: [cx, deckY + 0.2, 0],
      edgeThresh: 40,
    });
    addCadMesh('fan_stack', gStackBack, stackGeoBack.clone(), frpSmoothWhiteMat(), {
      pos: [cx, deckY + 0.2, 0],
      edgeThresh: 40,
    });

    // Solid cut-section caps on ±Z cut planes (visible only in half/quarter cutaway)
    addCadMesh('fan_stack', gStackCutCaps, cutCapGeoPosZ.clone(), cutCapMat(), {
      pos: [cx, deckY + 0.2, 0],
      cast: false,
      edgeThresh: 35,
    });
    addCadMesh('fan_stack', gStackCutCaps, cutCapGeoNegZ.clone(), cutCapMat(), {
      pos: [cx, deckY + 0.2, 0],
      cast: false,
      edgeThresh: 35,
    });

    // Vertical exterior stiffening ribs around fan stack (assigned to front/back half)
    const ribCount = 12;
    for (let r = 0; r < ribCount; r++) {
      const a = (r / ribCount) * Math.PI * 2;
      const isFront = Math.cos(a) > 0.01;
      addCadMesh('fan_stack', isFront ? gStackFront : gStackBack, new THREE.BoxGeometry(0.055, stackH - 0.14, 0.14), frpTrimMat(), {
        pos: [
          cx + Math.cos(a) * (fanR + 0.16),
          deckY + 0.2 + stackH * 0.48,
          Math.sin(a) * (fanR + 0.16),
        ],
        rot: [0, -a + Math.PI / 2, 0],
        cast: false,
      });
    }
    // Top outer flange ring lip (front & back 180° arcs)
    addCadMesh('fan_stack', gStackFront, makeHalfTorus(fanR + 0.27, 0.042, 24, true), frpTrimMat(), {
      pos: [cx, deckY + 0.2 + stackH - 0.02, 0],
      cast: false,
      edgeThresh: 60,
    });
    addCadMesh('fan_stack', gStackBack, makeHalfTorus(fanR + 0.27, 0.042, 24, false), frpTrimMat(), {
      pos: [cx, deckY + 0.2 + stackH - 0.02, 0],
      cast: false,
      edgeThresh: 60,
    });
    // H.D.G.S. Wire Fan Guard ring dome across stack mouth (split front/back)
    [0.35, 0.65, 0.92].forEach((frac) => {
      addCadMesh('fan_stack', gStackFront, makeHalfTorus(fanR * frac, 0.016, 20, true), hdgsMat(), {
        pos: [cx, deckY + 0.2 + stackH + 0.06, 0],
        cast: false,
        edgeThresh: 80,
      });
      addCadMesh('fan_stack', gStackBack, makeHalfTorus(fanR * frac, 0.016, 20, false), hdgsMat(), {
        pos: [cx, deckY + 0.2 + stackH + 0.06, 0],
        cast: false,
        edgeThresh: 80,
      });
    });
    // Radial wire guard support spokes (half-length rays so front +X spokes hide cleanly in cutaway)
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      const isFrontSpoke = Math.cos(a) > 0.01;
      const rMid = fanR * 0.505;
      addCadMesh('fan_stack', isFrontSpoke ? gStackFront : gStackBack, new THREE.BoxGeometry(fanR * 1.01, 0.018, 0.018), hdgsMat(), {
        pos: [cx + Math.cos(a) * rMid, deckY + 0.2 + stackH + 0.06, Math.sin(a) * rMid],
        rot: [0, -a, 0],
        cast: false,
      });
    }

    // Fan Hub + Gearbox Output Shaft Coupling + Air Guiding Seal Disk beneath hub (Page 3 #2)
    const hubY = deckY + 0.2 + stackH * 0.44;
    const drvY = deckY + 0.2 + stackH;
    const shaftSpan = drvY + 0.08 - hubY;

    const hubGroup = new THREE.Group();
    hubGroup.position.set(cx, hubY, 0);
    gHub.add(hubGroup);
    fanRotors.push(hubGroup);

    const hubCyl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 0.24, 24)), trackMat(hdgsDarkMat()));
    hubCyl.castShadow = true;
    hubCyl.userData.partId = 'fan_hub';
    hubCyl.userData.origColor = 0x7c8791;
    hubCyl.layers.enable(1);
    hubGroup.add(hubCyl);
    partMeshes.get('fan_hub')?.push(hubCyl);

    // Taper-lock conical bushing & top axial retaining cap on hub
    const taperBushing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.19, 0.16, 20)), trackMat(motorMat()));
    taperBushing.position.y = 0.16;
    taperBushing.userData.partId = 'fan_hub';
    taperBushing.userData.origColor = 0x334155;
    taperBushing.layers.enable(1);
    hubGroup.add(taperBushing);
    partMeshes.get('fan_hub')?.push(taperBushing);

    // Vertical machined alloy-steel shaft connecting hub continuously straight up into gearbox output!
    const vertShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.068, shaftSpan, 20)), trackMat(ssMat()));
    vertShaft.position.y = shaftSpan * 0.5;
    vertShaft.castShadow = true;
    vertShaft.userData.partId = 'fan_hub';
    vertShaft.userData.origColor = 0xdbe2e8;
    vertShaft.layers.enable(1);
    hubGroup.add(vertShaft);
    partMeshes.get('fan_hub')?.push(vertShaft);

    // Keyed steel flange collar midway near gearbox seal
    const upperCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 18)), trackMat(hdgsDarkMat()));
    upperCollar.position.y = shaftSpan - 0.14;
    upperCollar.userData.partId = 'fan_hub';
    upperCollar.userData.origColor = 0x7c8791;
    upperCollar.layers.enable(1);
    hubGroup.add(upperCollar);
    partMeshes.get('fan_hub')?.push(upperCollar);

    // Wide seal disk under hub
    const sealDisk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(fanR * 0.32, fanR * 0.32, 0.05, 24)), trackMat(frpSmoothWhiteMat()));
    sealDisk.position.y = -0.14;
    sealDisk.userData.partId = 'fan_hub';
    sealDisk.userData.origColor = 0xf5f5f2;
    sealDisk.layers.enable(1);
    hubGroup.add(sealDisk);
    partMeshes.get('fan_hub')?.push(sealDisk);

    // Wide-span Adjustable Axial Fan Blades (Aluminium Alloy / FRP) + Clamp Saddles & Pitch Collars
    const bGroup = new THREE.Group();
    bGroup.position.set(cx, hubY, 0);
    gBlades.add(bGroup);
    bladeRotors.push(bGroup);
    for (let b = 0; b < numBlades; b++) {
      const ang = (b / numBlades) * Math.PI * 2;
      const bMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.72 }));
      const blade = new THREE.Mesh(bladeGeo, bMat);
      blade.rotation.order = 'YXZ';
      blade.rotation.y = ang;
      blade.castShadow = true;
      blade.userData.partId = 'fan_blades';
      blade.userData.origColor = 0xcbd5e1;
      blade.layers.enable(1);
      bGroup.add(blade);
      partMeshes.get('fan_blades')?.push(blade);

      // U-bolt blade clamping saddle & amber pitch-angle collar seated on hub perimeter
      const saddle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.16, 14)), trackMat(hdgsDarkMat()));
      saddle.position.set(Math.cos(ang) * 0.31, 0, -Math.sin(ang) * 0.31);
      saddle.rotation.set(0, ang, Math.PI / 2);
      saddle.userData.partId = 'fan_hub';
      saddle.userData.origColor = 0x7c8791;
      saddle.layers.enable(1);
      hubGroup.add(saddle);
      partMeshes.get('fan_hub')?.push(saddle);

      const pitchRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.098, 0.098, 0.036, 14)), trackMat(valveOrangeMat()));
      pitchRing.position.set(Math.cos(ang) * 0.4, 0, -Math.sin(ang) * 0.4);
      pitchRing.rotation.set(0, ang, Math.PI / 2);
      pitchRing.userData.partId = 'fan_hub';
      pitchRing.userData.origColor = 0xd97706;
      pitchRing.layers.enable(1);
      hubGroup.add(pitchRing);
      partMeshes.get('fan_hub')?.push(pitchRing);
    }

    // Detailed Right-Angle Reducer & Outside-Air-Stream White FRP Shroud (Page 1 & 3 photo #3)
    const mtrZ = fanR * 0.96;
    const shLen = mtrZ - 0.28;

    // 1. Center cast-iron gearbox pedestal + lower oil-seal collar gripping the vertical fan shaft!
    addCadMesh('gearbox', gGearbox, new THREE.CylinderGeometry(0.28, 0.34, 0.18, 24), motorMat(), {
      pos: [cx, drvY + 0.12, 0],
      edgeThresh: 42,
    });
    addCadMesh('gearbox', gGearbox, new THREE.CylinderGeometry(0.14, 0.18, 0.08, 20), hdgsDarkMat(), {
      pos: [cx, drvY + 0.01, 0],
      edgeThresh: 42,
    });
    // Rounded stadium-shaped white FRP V-belt / reducer cover housing
    const shroudShape = new THREE.Shape();
    const shR = 0.34;
    shroudShape.absarc(0, 0, shR, Math.PI, Math.PI * 2, false);
    shroudShape.lineTo(shR, shLen);
    shroudShape.absarc(0, shLen, shR * 0.78, 0, Math.PI, false);
    shroudShape.lineTo(-shR, 0);
    const shroudGeo = new THREE.ExtrudeGeometry(shroudShape, {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      bevelSegments: 2,
      curveSegments: 18,
    });
    shroudGeo.rotateX(Math.PI / 2);
    shroudGeo.translate(0, 0.21, 0);
    shroudGeo.computeVertexNormals();
    addCadMesh('gearbox', gGearbox, shroudGeo, frpSmoothWhiteMat(), {
      pos: [cx, drvY + 0.19, 0],
      edgeThresh: 40,
    });
    // Molded stiffening center rib + top bolted inspection dome + breather cap on reducer shroud
    addCadMesh('gearbox', gGearbox, new THREE.BoxGeometry(0.08, 0.045, shLen * 0.92), frpTrimMat(), {
      pos: [cx, drvY + 0.445, shLen * 0.48],
      cast: false,
    });
    addCadMesh('gearbox', gGearbox, new THREE.CylinderGeometry(0.22, 0.28, 0.1, 24), frpTrimMat(), {
      pos: [cx, drvY + 0.46, 0],
      edgeThresh: 45,
    });
    addCadMesh('gearbox', gGearbox, new THREE.CylinderGeometry(0.035, 0.035, 0.09, 12), valveOrangeMat(), {
      pos: [cx - 0.14, drvY + 0.48, 0.06],
      cast: false,
      edgeThresh: 45,
    });
    // Side cast-iron split flange lip & bolted bearing collar peeking beneath shroud
    addCadMesh('gearbox', gGearbox, new THREE.CylinderGeometry(0.18, 0.18, 0.12, 20), hdgsDarkMat(), {
      pos: [cx, drvY + 0.15, shLen],
      edgeThresh: 42,
    });

    // 2. Drive shaft & twin SS316 disc-pack coupling flanges connecting center hub to motor skid
    addCadMesh('drive_shaft', gShaft, new THREE.CylinderGeometry(0.048, 0.048, mtrZ - 0.12, 16), ssMat(), {
      pos: [cx, drvY + 0.15, (mtrZ - 0.12) * 0.5],
      rot: [Math.PI / 2, 0, 0],
      edgeThresh: 48,
    });
    [0.24, Math.max(0.45, shLen - 0.12)].forEach((cz) => {
      addCadMesh('drive_shaft', gShaft, new THREE.CylinderGeometry(0.11, 0.11, 0.045, 18), hdgsDarkMat(), {
        pos: [cx, drvY + 0.15, cz],
        rot: [Math.PI / 2, 0, 0],
        edgeThresh: 45,
      });
    });

    // 3. Detailed Finned TEFC Electric Motor mounted on cantilevered HDGS skid outside exhaust stream
    const mtrY = drvY + 0.34;
    const mtrLen = 0.68;
    const mtrR = 0.23;
    const mtrBodyMat = () =>
      new THREE.MeshStandardMaterial({
        color: 0x0d6e66,
        roughness: 0.34,
        metalness: 0.54,
      });
    const mtrDarkMat = () =>
      new THREE.MeshStandardMaterial({
        color: 0x0b4f4a,
        roughness: 0.38,
        metalness: 0.58,
      });
    const brassMat = () =>
      new THREE.MeshStandardMaterial({
        color: 0xca9a32,
        roughness: 0.25,
        metalness: 0.88,
      });

    // HDGS cantilevered steel mounting skid
    addCadMesh('electric_motor', gMotor, new THREE.BoxGeometry(mtrLen + 0.22, 0.055, 0.52), hdgsDarkMat(), {
      pos: [cx, drvY + 0.08, mtrZ],
    });
    // Main stator barrel + DE/NDE end-bells
    addCadMesh('electric_motor', gMotor, new THREE.CylinderGeometry(mtrR, mtrR, mtrLen * 0.72, 24), mtrBodyMat(), {
      pos: [cx, mtrY, mtrZ],
      rot: [0, 0, Math.PI / 2],
      edgeThresh: 44,
    });
    // Longitudinal radial cooling fins around motor barrel
    for (let f = 0; f < 14; f++) {
      const a = (f / 14) * Math.PI * 2;
      if (Math.cos(a) > 0.85) continue; // clear top terminal box
      addCadMesh('electric_motor', gMotor, new THREE.BoxGeometry(mtrLen * 0.64, 0.036, 0.016), mtrDarkMat(), {
        pos: [cx, mtrY + Math.cos(a) * (mtrR + 0.012), mtrZ + Math.sin(a) * (mtrR + 0.012)],
        rot: [a, 0, 0],
        cast: false,
      });
    }
    // DE end-bell (+X) & machined shaft collar
    addCadMesh('electric_motor', gMotor, new THREE.CylinderGeometry(mtrR * 0.82, mtrR * 1.02, 0.1, 22), mtrDarkMat(), {
      pos: [cx + mtrLen * 0.39, mtrY, mtrZ],
      rot: [0, 0, -Math.PI / 2],
      edgeThresh: 42,
    });
    addCadMesh('electric_motor', gMotor, new THREE.CylinderGeometry(0.048, 0.048, 0.22, 16), ssMat(), {
      pos: [cx + mtrLen * 0.52, mtrY, mtrZ],
      rot: [0, 0, Math.PI / 2],
      edgeThresh: 48,
    });
    // NDE rounded fan cowl (-X) + rear intake guard rim
    addCadMesh('electric_motor', gMotor, new THREE.CylinderGeometry(mtrR * 0.96, mtrR * 1.02, 0.16, 22), mtrDarkMat(), {
      pos: [cx - mtrLen * 0.42, mtrY, mtrZ],
      rot: [0, 0, Math.PI / 2],
      edgeThresh: 42,
    });
    addCadMesh('electric_motor', gMotor, new THREE.CylinderGeometry(mtrR * 0.72, mtrR * 0.72, 0.02, 18), hdgsDarkMat(), {
      pos: [cx - mtrLen * 0.505, mtrY, mtrZ],
      rot: [0, 0, Math.PI / 2],
      cast: false,
      edgeThresh: 48,
    });
    // Top terminal junction box + dual brass M40 cable glands + lifting eyebolt
    addCadMesh('electric_motor', gMotor, new THREE.BoxGeometry(0.22, 0.15, 0.2), mtrDarkMat(), {
      pos: [cx + 0.06, mtrY + mtrR + 0.065, mtrZ],
    });
    [-0.045, 0.045].forEach((gx) => {
      addCadMesh('electric_motor', gMotor, new THREE.CylinderGeometry(0.02, 0.02, 0.055, 6), brassMat(), {
        pos: [cx + 0.06 + gx, mtrY + mtrR + 0.06, mtrZ + 0.125],
        rot: [Math.PI / 2, 0, 0],
        cast: false,
        edgeThresh: 45,
      });
    });
    addCadMesh('electric_motor', gMotor, new THREE.TorusGeometry(0.048, 0.013, 8, 16), ssMat(), {
      pos: [cx - 0.14, mtrY + mtrR + 0.055, mtrZ],
      rot: [0, Math.PI / 2, 0],
      cast: false,
      edgeThresh: 50,
    });
  }

  // ------------------------------------------------------------------
  // 5B. KNOCKDOWN (KD) BOLTED FASTENING SYSTEM — ALL MAJOR JOINT SEAMS
  //     Realistic 4-layer InstancedMesh detail: dark recessed drilled hole /
  //     EPDM grommet + oversized SS316 flat washer + chamfered hex bolt head
  //     + rear stud/nut tip, attached inside each owning partGroup so Exploded
  //     View keeps every bolt locked to its own panel/flange.
  // ------------------------------------------------------------------
  interface KdBoltSpec {
    pos: [number, number, number];
    normal: [number, number, number];
    scale?: number;
    throughNut?: boolean;
  }

  // Reusable geometries & materials (tracked for clean disposal)
  const kdHoleGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.008, 16));
  const kdGrommetGeo = trackGeo(createHollowRingGeo(0.044, 0.044, 0.024, 0.007, 16));
  const kdWasherGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.009, 16));
  const kdHexGeo = trackGeo(new THREE.CylinderGeometry(0.019, 0.021, 0.02, 6));
  const kdTipGeo = trackGeo(new THREE.CylinderGeometry(0.0115, 0.0115, 0.012, 10));

  const kdHoleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x070b14, roughness: 0.94, metalness: 0.08 }),
  );
  const kdGrommetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.14 }),
  );
  const kdWasherMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.88 }),
  );
  const kdBoltMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.94 }),
  );
  const kdTipMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.34, metalness: 0.86 }),
  );

  const _kdUp = new THREE.Vector3(0, 1, 0);
  const _kdN = new THREE.Vector3();
  const _kdP = new THREE.Vector3();
  const _kdQ = new THREE.Quaternion();
  const _kdS = new THREE.Vector3();
  const _kdM = new THREE.Matrix4();

  const addKdBolts = (partId: string, group: THREE.Group, items: KdBoltSpec[]) => {
    if (!items.length) return;
    const count = items.length;
    const mkInst = (geo: THREE.BufferGeometry, mat: THREE.Material, origColor: number) => {
      const inst = new THREE.InstancedMesh(geo, mat, count);
      inst.castShadow = false;
      inst.receiveShadow = true;
      inst.userData.partId = partId;
      inst.userData.origColor = origColor;
      inst.layers.enable(1);
      group.add(inst);
      partMeshes.get(partId)?.push(inst);
      return inst;
    };

    const mHole = mkInst(kdHoleGeo, kdHoleMat, 0x070b14);
    const mGrom = mkInst(kdGrommetGeo, kdGrommetMat, 0x1e293b);
    const mWash = mkInst(kdWasherGeo, kdWasherMat, 0xcbd5e1);
    const mHex = mkInst(kdHexGeo, kdBoltMat, 0xe2e8f0);
    const mTip = mkInst(kdTipGeo, kdTipMat, 0x64748b);

    for (let i = 0; i < count; i++) {
      const it = items[i];
      const sc = it.scale ?? 1.0;
      _kdN.set(it.normal[0], it.normal[1], it.normal[2]).normalize();
      _kdQ.setFromUnitVectors(_kdUp, _kdN);
      _kdS.set(sc, sc, sc);

      // 1. Dark recessed drilled hole bed (sits slightly proud to avoid z-fighting)
      _kdP.set(it.pos[0], it.pos[1], it.pos[2]).addScaledVector(_kdN, 0.002 * sc);
      _kdM.compose(_kdP, _kdQ, _kdS);
      mHole.setMatrixAt(i, _kdM);

      // 2. EPDM sealing grommet ring surrounding hole
      _kdP.set(it.pos[0], it.pos[1], it.pos[2]).addScaledVector(_kdN, 0.004 * sc);
      _kdM.compose(_kdP, _kdQ, _kdS);
      mGrom.setMatrixAt(i, _kdM);

      // 3. Oversized SS316 flat washer
      _kdP.set(it.pos[0], it.pos[1], it.pos[2]).addScaledVector(_kdN, 0.009 * sc);
      _kdM.compose(_kdP, _kdQ, _kdS);
      mWash.setMatrixAt(i, _kdM);

      // 4. 6-sided chamfered SS316 hex bolt head
      _kdP.set(it.pos[0], it.pos[1], it.pos[2]).addScaledVector(_kdN, 0.021 * sc);
      _kdM.compose(_kdP, _kdQ, _kdS);
      mHex.setMatrixAt(i, _kdM);

      // 5. Exposed threaded stud tip / lock crown
      _kdP.set(it.pos[0], it.pos[1], it.pos[2]).addScaledVector(_kdN, (it.throughNut ? 0.032 : 0.028) * sc);
      _kdM.compose(_kdP, _kdQ, _kdS);
      mTip.setMatrixAt(i, _kdM);
    }

    [mHole, mGrom, mWash, mHex, mTip].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
    });
  };

  // Helper: evenly distribute bolts along a straight segment
  const sampleLine = (a: number, b: number, maxStep: number): number[] => {
    const span = Math.abs(b - a);
    if (span < 0.05) return [(a + b) * 0.5];
    const n = Math.max(2, Math.round(span / maxStep));
    const arr: number[] = [];
    for (let i = 0; i <= n; i++) arr.push(a + ((b - a) * i) / n);
    return arr;
  };

  // 1) Steel Support Legs Baseplates, Leg-to-Girder Splice Gussets & Inter-Cell Mullions (gCols)
  const colBolts: KdBoltSpec[] = [];
  for (let c = 0; c <= cells; c++) {
    const lx = -halfLenX + c * cellLen + (c === 0 ? 0.14 : c === cells ? -0.14 : 0);
    for (const lz of legZPositions) {
      const signZ = lz >= 0 ? 1 : -1;
      // 4× M20 anchor bolts per steel baseplate
      [-0.13, 0.13].forEach((ox) => {
        [-0.13, 0.13].forEach((oz) => {
          colBolts.push({ pos: [lx + ox, basePlateH, lz + oz], normal: [0, 1, 0], scale: 1.15, throughNut: true });
        });
      });
      // Leg-to-girder top corner 4-bolt splice gusset (facing outward ±Z)
      [-0.045, 0.045].forEach((ox) => {
        [-0.055, 0.055].forEach((oy) => {
          colBolts.push({
            pos: [lx + ox, basinBottomY - 0.11 + oy, lz + signZ * 0.08],
            normal: [0, 0, signZ],
            scale: 0.78,
          });
        });
      });
      // Also side splice bolts facing ±X on end columns
      if (c === 0 || c === cells) {
        const signX = c === 0 ? -1 : 1;
        [-0.045, 0.045].forEach((oz) => {
          [-0.055, 0.055].forEach((oy) => {
            colBolts.push({
              pos: [lx + signX * 0.072, basinBottomY - 0.11 + oy, lz + oz],
              normal: [signX, 0, 0],
              scale: 0.72,
            });
          });
        });
      }
    }
    // Inter-cell vertical H.D.G.S. mullion flange bolts (facing ±Z)
    if (c > 0 && c < cells) {
      const mx = -halfLenX + c * cellLen;
      sampleLine(casingBottomY + 0.28, deckY - 0.56, 0.44).forEach((by) => {
        [-1, 1].forEach((signZ) => {
          [-0.048, 0.048].forEach((ox) => {
            colBolts.push({
              pos: [mx + ox, by, signZ * (halfZ + 0.12)],
              normal: [0, 0, signZ],
              scale: 0.76,
            });
          });
        });
      });
    }

    // Main box portal frame splice gusset bolts (inner filler-edge columns & end-wall outer haunches)
    const fx = -halfLenX + c * cellLen + (c === 0 ? 0.18 : c === cells ? -0.18 : 0);
    const isEnd = c === 0 || c === cells;
    [-1, 1].forEach((signZ) => {
      // Inner column top & bottom vertical splice gusset 4-bolt patterns (facing inward into plenum)
      const gusFaceZ = signZ * (innerZ - 0.09);
      [topBeamY - 0.08, floorBeamY + 0.08].forEach((gy) => {
        [-0.072, 0.072].forEach((ox) => {
          [-0.068, 0.068].forEach((oy) => {
            colBolts.push({
              pos: [fx + ox, gy + oy, gusFaceZ],
              normal: [0, 0, -signZ],
              scale: 0.72,
              throughNut: true,
            });
          });
        });
      });
      // Outer end-wall column top & bottom corner gusset plates (4-bolt patterns facing ±X)
      if (isEnd) {
        const signX = c === 0 ? -1 : 1;
        const gFaceX = fx + signX * 0.105;
        [topBeamY - 0.1, casingBottomY + 0.16].forEach((gy) => {
          [-0.08, 0.08].forEach((oz) => {
            [-0.072, 0.072].forEach((oy) => {
              colBolts.push({
                pos: [gFaceX, gy + oy, signZ * (colOuterZ - 0.06) + oz],
                normal: [signX, 0, 0],
                scale: 0.72,
              });
            });
          });
        });
      }
    });
  }
  addKdBolts('frp_columns', gCols, colBolts);

  // 2) Floor-Level Internal Steel Cross-Beam Gusset Plates + Inner X-Bracing Bolts & Louver Frame Bolts
  const braceBolts: KdBoltSpec[] = [];
  for (let c = 0; c <= cells; c++) {
    const fx = -halfLenX + c * cellLen + (c === 0 ? 0.18 : c === cells ? -0.18 : 0);
    [-innerZ + 0.12, innerZ - 0.12].forEach((gz) => {
      [-0.088, 0.088].forEach((ox) => {
        [-0.072, 0.072].forEach((oz) => {
          braceBolts.push({
            pos: [fx + ox, floorBeamY + 0.085, gz + oz],
            normal: [0, 1, 0],
            scale: 0.85,
            throughNut: true,
          });
        });
      });
    });
  }
  const louverBolts: KdBoltSpec[] = [];
  for (let c = 0; c < cells; c++) {
    const cx = -halfLenX + cellLen * (c + 0.5);
    const fw = cellLen - 0.22;
    const brW = fw - 0.16;
    const brH = fillH - 0.2;
    [-1, 1].forEach((sideZ) => {
      const innerBraceZ = sideZ * (halfZ - fillThick - 0.26);
      const braceFaceZ = innerBraceZ - sideZ * 0.015;
      // Inner X-bracing center turnbuckle bolt & 4 corner gusset plate bolts (facing inward into plenum)
      braceBolts.push({ pos: [cx, fillCenterY, innerBraceZ - sideZ * 0.028], normal: [0, 0, -sideZ], scale: 0.85 });
      [-brW / 2, brW / 2].forEach((gx) => {
        [-brH / 2, brH / 2].forEach((gy) => {
          braceBolts.push({ pos: [cx + gx, fillCenterY + gy, braceFaceZ], normal: [0, 0, -sideZ], scale: 0.72, throughNut: true });
        });
      });

      // Outer louver side C-channel & header/sill frame KD bolts (facing outward ±Z)
      const louverFaceZ = sideZ * (halfZ + 0.13);
      sampleLine(fillBottomY + 0.14, fillBottomY + fillH - 0.14, 0.44).forEach((by) => {
        [-fw / 2 - 0.04, fw / 2 + 0.04].forEach((ox) => {
          louverBolts.push({ pos: [cx + ox, by, louverFaceZ], normal: [0, 0, sideZ], scale: 0.68 });
        });
        if (fw > 2.0) {
          louverBolts.push({ pos: [cx, by, louverFaceZ - sideZ * 0.01], normal: [0, 0, sideZ], scale: 0.58 });
        }
      });
      sampleLine(cx - fw / 2 + 0.24, cx + fw / 2 - 0.24, 0.48).forEach((bx) => {
        louverBolts.push({ pos: [bx, fillBottomY - 0.03, louverFaceZ], normal: [0, 0, sideZ], scale: 0.62 });
        louverBolts.push({ pos: [bx, fillBottomY + fillH + 0.01, louverFaceZ], normal: [0, 0, sideZ], scale: 0.62 });
      });
    });
  }
  addKdBolts('x_bracing', gBrace, braceBolts);
  addKdBolts('louvers', gLouvers, louverBolts);

  // 3) Cold Water Basin Perimeter Top Stiffening Rim & Multi-Cell Splice Seam Flanges (gBasin)
  const basinBolts: KdBoltSpec[] = [];
  const basinRimY = basinBottomY + basinH - 0.04;
  for (let c = 0; c < cells; c++) {
    const cx = -halfLenX + cellLen * (c + 0.5);
    const xStart = cx - cellLen / 2 + 0.16;
    const xEnd = cx + cellLen / 2 - 0.16;
    // Along outer ±Z rim faces
    sampleLine(xStart, xEnd, 0.42).forEach((bx) => {
      [-1, 1].forEach((signZ) => {
        basinBolts.push({ pos: [bx, basinRimY, signZ * (depthZ / 2 + 0.12)], normal: [0, 0, signZ], scale: 0.78 });
      });
    });
    // End ±X rim faces (outermost cells)
    if (c === 0 || c === cells - 1) {
      const signX = c === 0 ? -1 : 1;
      const ex = cx + signX * (cellLen / 2 + 0.1);
      sampleLine(-depthZ / 2 + 0.18, depthZ / 2 - 0.18, 0.42).forEach((bz) => {
        basinBolts.push({ pos: [ex, basinRimY, bz], normal: [signX, 0, 0], scale: 0.78 });
      });
    }
    // Molded vertical knockdown splice flange joining multi-cell basins
    if (c > 0) {
      const seamX = -halfLenX + c * cellLen;
      [-1, 1].forEach((signZ) => {
        addCadMesh('basin_slab', gBasin, new THREE.BoxGeometry(0.14, basinH + 0.02, 0.09), frpTrimMat(), {
          pos: [seamX, basinBottomY + basinH / 2, signZ * (depthZ / 2 + 0.11)],
          cast: false,
        });
        sampleLine(basinBottomY + 0.1, basinBottomY + basinH - 0.08, 0.22).forEach((by) => {
          [-0.04, 0.04].forEach((ox) => {
            basinBolts.push({
              pos: [seamX + ox, by, signZ * (depthZ / 2 + 0.155)],
              normal: [0, 0, signZ],
              scale: 0.74,
              throughNut: true,
            });
          });
        });
      });
    }
  }
  addKdBolts('basin_slab', gBasin, basinBolts);

  // 4) Corrugated FRP End Casing Walls (±X): Corner Angles, Horizontal Panel Seams, Deck/Basin Edges & Access Door
  const buildEndWallBolts = (signX: 1 | -1, wallGroup: THREE.Group, partId: string, hasDoor: boolean) => {
    const bolts: KdBoltSpec[] = [];
    const wallFaceX = signX * (halfLenX + casingOuterOff);
    const cornerFaceX = signX * (halfLenX + 0.19);
    const cornerYMin = casingBottomY + 0.18;
    const cornerYMax = casingBottomY + casingH - 0.14;

    // Horizontal mid-height modular FRP panel knockdown seam strip + double bolt row
    const midSeamY = casingBottomY + casingH * 0.5;
    addCadMesh(partId, wallGroup, new THREE.BoxGeometry(0.055, 0.095, depthZ + 0.04), frpTrimMat(), {
      pos: [wallFaceX + signX * 0.02, midSeamY, 0],
      cast: false,
    });

    // Vertical bolt rows down both corner angle trims (facing ±X and ±Z)
    [-halfZ, halfZ].forEach((cz) => {
      const signZ = cz >= 0 ? 1 : -1;
      sampleLine(cornerYMin, cornerYMax, 0.42).forEach((by) => {
        // Outward ±X corner flange face
        bolts.push({ pos: [cornerFaceX, by, cz + signZ * 0.035], normal: [signX, 0, 0], scale: 0.78 });
        // Side ±Z corner flange face
        bolts.push({ pos: [signX * (halfLenX + 0.08), by, cz + signZ * 0.11], normal: [0, 0, signZ], scale: 0.78 });
      });
    });

    // Top (deck) & Bottom (basin collar) horizontal edge bolt rows + mid-height seam row
    sampleLine(-halfZ + 0.34, halfZ - 0.34, 0.44).forEach((bz) => {
      // Bottom seam bolts
      bolts.push({ pos: [wallFaceX, casingBottomY + 0.16, bz], normal: [signX, 0, 0], scale: 0.78 });
      // Top seam bolts
      bolts.push({ pos: [wallFaceX, casingBottomY + casingH - 0.16, bz], normal: [signX, 0, 0], scale: 0.78 });
      // Mid-panel horizontal knockdown seam (skip access door footprint on front wall)
      const hitsDoor = hasDoor && bz > doorZ - doorW / 2 - 0.14 && bz < doorZ + doorW / 2 + 0.14;
      if (!hitsDoor) {
        bolts.push({ pos: [wallFaceX + signX * 0.048, midSeamY, bz], normal: [signX, 0, 0], scale: 0.72 });
      }
    });

    // Access door perimeter frame knockdown bolts & stainless butt hinge rivets
    if (hasDoor) {
      const dfx = halfLenX + 0.205 + doorShift;
      const dLeft = doorZ - doorW / 2 - 0.065;
      const dRight = doorZ + doorW / 2 + 0.065;
      const dBot = doorY - doorH / 2 - 0.065;
      const dTop = doorY + doorH / 2 + 0.065;
      sampleLine(dLeft, dRight, 0.32).forEach((bz) => {
        bolts.push({ pos: [dfx, dTop, bz], normal: [1, 0, 0], scale: 0.62 });
        bolts.push({ pos: [dfx, dBot, bz], normal: [1, 0, 0], scale: 0.62 });
      });
      sampleLine(dBot + 0.22, dTop - 0.22, 0.34).forEach((by) => {
        bolts.push({ pos: [dfx, by, dLeft], normal: [1, 0, 0], scale: 0.62 });
        bolts.push({ pos: [dfx, by, dRight], normal: [1, 0, 0], scale: 0.62 });
      });
      // Hinge bracket bolts
      [-doorH * 0.28, doorH * 0.28].forEach((hy) => {
        [-0.065, 0.065].forEach((oy) => {
          bolts.push({
            pos: [halfLenX + 0.28 + doorShift, doorY + hy + oy, doorZ - doorW / 2 + 0.02],
            normal: [1, 0, 0],
            scale: 0.48,
          });
        });
      });
    }

    addKdBolts(partId, wallGroup, bolts);
  };
  buildEndWallBolts(1, gFront, 'casing_front', true);
  buildEndWallBolts(-1, gBack, 'casing_back', false);

  // 5) Upper Air-Inlet Header Shrouds (±Z) Double-Row Knockdown Bolts (gLeft, gRight)
  [
    { partId: 'casing_left', group: gLeft, signZ: -1 as const },
    { partId: 'casing_right', group: gRight, signZ: 1 as const },
  ].forEach(({ partId, group, signZ }) => {
    const sBolts: KdBoltSpec[] = [];
    const faceZ = signZ * (halfZ + 0.15);
    const yTop = deckY - 0.04;
    const yBot = deckY - shroudH + 0.18;
    sampleLine(-halfLenX + 0.24, halfLenX - 0.24, 0.46).forEach((bx) => {
      sBolts.push({ pos: [bx, yTop, faceZ], normal: [0, 0, signZ], scale: 0.78 });
      sBolts.push({ pos: [bx, yBot, faceZ], normal: [0, 0, signZ], scale: 0.74 });
    });
    addKdBolts(partId, group, sBolts);
  });

  // 6) Fan Deck Perimeter Walkway & Open Hot Water Basin Outer Lip Bolts (gDeck)
  const deckBolts: KdBoltSpec[] = [];
  for (let c = 0; c < cells; c++) {
    const cx = -halfLenX + cellLen * (c + 0.5);
    [-1, 1].forEach((sideZ) => {
      const bz = sideZ * fillCenterZ;
      const lipFaceZ = bz + sideZ * (fillThick / 2 + 0.095);
      sampleLine(cx - cellLen / 2 + 0.22, cx + cellLen / 2 - 0.22, 0.46).forEach((bx) => {
        deckBolts.push({ pos: [bx, deckY + 0.26, lipFaceZ], normal: [0, 0, sideZ], scale: 0.7 });
      });
    });
  }
  addKdBolts('fan_deck', gDeck, deckBolts);

  // 7) Segmented Knockdown FRP Fan Stack — Split Base Anchor Ring + 4 Vertical Quadrant Flanges
  const stackBoltsFront: KdBoltSpec[] = [];
  const stackBoltsBack: KdBoltSpec[] = [];
  const stackFlangeOuterR = fanR + 0.48;
  const stackFlangeInnerR = fanR + 0.25;
  const stackFlangeBoltR = fanR + 0.4;
  const stackFlangeY = deckY + 0.22;
  const stackBaseRingProfile = [
    new THREE.Vector2(stackFlangeInnerR, -0.0225),
    new THREE.Vector2(stackFlangeOuterR, -0.0225),
    new THREE.Vector2(stackFlangeOuterR, 0.0225),
    new THREE.Vector2(stackFlangeInnerR, 0.0225),
    new THREE.Vector2(stackFlangeInnerR, -0.0225),
  ];
  const baseRingGeoFront = trackGeo(new THREE.LatheGeometry(stackBaseRingProfile, 24, 0, Math.PI));
  const baseRingGeoBack = trackGeo(new THREE.LatheGeometry(stackBaseRingProfile, 24, Math.PI, Math.PI));

  for (let c = 0; c < cells; c++) {
    const cx = -halfLenX + cellLen * (c + 0.5);

    // Molded horizontal base mounting flange ring split along x = cx
    addCadMesh('fan_stack', gStackFront, baseRingGeoFront.clone(), frpTrimMat(), {
      pos: [cx, stackFlangeY, 0],
      cast: false,
      edgeThresh: 45,
    });
    addCadMesh('fan_stack', gStackBack, baseRingGeoBack.clone(), frpTrimMat(), {
      pos: [cx, stackFlangeY, 0],
      cast: false,
      edgeThresh: 45,
    });

    // 20× M12 deck anchor bolts circling the fan stack base flange (split front/back)
    const baseBoltCount = 20;
    for (let i = 0; i < baseBoltCount; i++) {
      const a = (i / baseBoltCount) * Math.PI * 2;
      const targetBolts = Math.cos(a) > 0.01 ? stackBoltsFront : stackBoltsBack;
      targetBolts.push({
        pos: [cx + Math.cos(a) * stackFlangeBoltR, stackFlangeY + 0.022, Math.sin(a) * stackFlangeBoltR],
        normal: [0, 1, 0],
        scale: 0.78,
        throughNut: true,
      });
    }

    // 4 vertical knockdown segment seam flanges at 45°, 135°, 225°, 315° (clears drive shaft at +Z!)
    const segProfile = [
      { r: fanR + 0.22, y: 0.14 },
      { r: fanR + 0.1, y: 0.36 },
      { r: fanR + 0.06, y: 0.56 },
      { r: fanR + 0.08, y: 0.76 },
      { r: fanR + 0.12, y: 0.96 },
      { r: fanR + 0.22, y: Math.max(1.06, stackH - 0.18) },
    ];
    [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].forEach((ang) => {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const isFrontFlange = ca > 0.01;
      const targetGroup = isFrontFlange ? gStackFront : gStackBack;
      const targetBolts = isFrontFlange ? stackBoltsFront : stackBoltsBack;
      // Tangential normal pointing perpendicular to vertical seam rib
      const tx = -sa;
      const tz = ca;

      segProfile.forEach((pt, idx) => {
        const ribR = pt.r + 0.03;
        const py = deckY + 0.2 + pt.y;
        // Raised molded FRP flange tab along seam edge
        if (idx < segProfile.length - 1) {
          const next = segProfile[idx + 1];
          const dy = next.y - pt.y;
          const dr = next.r - pt.r;
          const segL = Math.hypot(dy, dr) + 0.03;
          const midR = (pt.r + next.r) * 0.5 + 0.035;
          const midY = deckY + 0.2 + (pt.y + next.y) * 0.5;
          const tilt = Math.atan2(dr, dy);
          addCadMesh('fan_stack', targetGroup, new THREE.BoxGeometry(0.11, segL, 0.065), frpTrimMat(), {
            pos: [cx + ca * midR, midY, sa * midR],
            rot: [0, -ang, -tilt],
            cast: false,
          });
        }
        // Through-bolts on BOTH sides of the flange seam
        targetBolts.push({
          pos: [cx + ca * (ribR + 0.025) + tx * 0.034, py, sa * (ribR + 0.025) + tz * 0.034],
          normal: [tx, 0, tz],
          scale: 0.62,
        });
        targetBolts.push({
          pos: [cx + ca * (ribR + 0.025) - tx * 0.034, py, sa * (ribR + 0.025) - tz * 0.034],
          normal: [-tx, 0, -tz],
          scale: 0.62,
          throughNut: true,
        });
      });
    });
  }
  addKdBolts('fan_stack', gStackFront, stackBoltsFront);
  addKdBolts('fan_stack', gStackBack, stackBoltsBack);

  // 8) Gearbox Inspection Dome Radial Bolts & Motor Skid Hold-Down Bolts (gGearbox, gMotor)
  const drvBolts: KdBoltSpec[] = [];
  const motorBolts: KdBoltSpec[] = [];
  for (let c = 0; c < cells; c++) {
    const cx = -halfLenX + cellLen * (c + 0.5);
    const drvY = deckY + 0.2 + stackH;
    const mtrZ = fanR * 0.96;
    const mtrLen = 0.68;

    // 8 radial bolts on gearbox top inspection cover rim
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      drvBolts.push({
        pos: [cx + Math.cos(a) * 0.185, drvY + 0.51, Math.sin(a) * 0.185],
        normal: [0, 1, 0],
        scale: 0.56,
      });
    }
    // 4× M16 hold-down bolts on cantilevered HDGS motor skid corners
    [-mtrLen * 0.5 - 0.04, mtrLen * 0.5 + 0.04].forEach((ox) => {
      [-0.19, 0.19].forEach((oz) => {
        motorBolts.push({
          pos: [cx + ox, drvY + 0.108, mtrZ + oz],
          normal: [0, 1, 0],
          scale: 0.72,
          throughNut: true,
        });
      });
    });
  }
  addKdBolts('gearbox', gGearbox, drvBolts);
  addKdBolts('electric_motor', gMotor, motorBolts);

  // H.D.G.S. Side Access Ladder climbing to top fan deck — fully bracketed & bolted to CT frame!
  const ladX = halfLenX + 0.34;
  const ladZ = -halfZ * 0.56;
  const ladRailOffset = 0.24;
  const ladH = deckY + 0.92;
  const wallFaceX = halfLenX + casingOuterOff;
  const safetyBolts: KdBoltSpec[] = [];

  // Floor-anchored steel baseplates + vertical stringer rails (±ladRailOffset)
  [-ladRailOffset, ladRailOffset].forEach((oz) => {
    const rz = ladZ + oz;
    const signZ = oz >= 0 ? 1 : -1;

    // Anchor baseplate seated flush on floor (y = 0..0.04)
    addCadMesh('handrails_ladder', gSafety, new THREE.BoxGeometry(0.16, 0.04, 0.14), hdgsDarkMat(), {
      pos: [ladX, 0.02, rz],
      cast: false,
    });
    // 2× M12 floor anchor bolts per baseplate
    [-0.045, 0.045].forEach((ox) => {
      safetyBolts.push({ pos: [ladX + ox, 0.04, rz], normal: [0, 1, 0], scale: 0.72, throughNut: true });
    });

    // Continuous vertical H.D.G.S. flat-bar stringer rail
    addCadMesh('handrails_ladder', gSafety, new THREE.BoxGeometry(0.052, ladH - 0.04, 0.036), hdgsMat(), {
      pos: [ladX, 0.04 + (ladH - 0.04) / 2, rz],
      cast: false,
    });

    // Top step-through gooseneck return handrail curving inward to fan deck anchor plate
    const gnCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ladX, ladH - 0.02, rz),
      new THREE.Vector3(ladX - 0.08, ladH + 0.18, rz),
      new THREE.Vector3(halfLenX - 0.02, ladH + 0.16, rz),
      new THREE.Vector3(halfLenX - 0.18, ladH - 0.12, rz),
      new THREE.Vector3(halfLenX - 0.18, deckY + 0.18, rz),
    ]);
    addCadMesh('handrails_ladder', gSafety, new THREE.TubeGeometry(gnCurve, 18, 0.02, 8, false), hdgsMat(), {
      cast: false,
      edgeThresh: 65,
    });
    // Deck return anchor footplate + 2× bolts
    addCadMesh('handrails_ladder', gSafety, new THREE.BoxGeometry(0.12, 0.03, 0.12), hdgsDarkMat(), {
      pos: [halfLenX - 0.18, deckY + 0.165, rz],
      cast: false,
    });
    [-0.032, 0.032].forEach((ox) => {
      safetyBolts.push({ pos: [halfLenX - 0.18 + ox, deckY + 0.18, rz], normal: [0, 1, 0], scale: 0.56 });
    });

    // 2-level bolted stand-off tie brackets ONLY at continuous full-width CT steel chassis beams
    const bracketSpecs = [
      { y: basinBottomY - 0.1, mountX: halfLenX - 0.065 },  // Lower exposed H.D.G.S. chassis girder cross-beam
      { y: deckY - 0.1, mountX: wallFaceX },                // Upper H.D.G.S. chassis portal rafter (behind top eave)
    ];
    bracketSpecs.forEach(({ y: by, mountX }) => {
      const spanX = ladX - mountX;
      // Mounting flange plate seated flush against CT chassis beam / eave frame face
      addCadMesh('handrails_ladder', gSafety, new THREE.BoxGeometry(0.028, 0.16, 0.12), hdgsDarkMat(), {
        pos: [mountX + 0.014, by, rz],
        cast: false,
      });
      // Horizontal stand-off steel arm tying chassis flange straight to ladder rail
      addCadMesh('handrails_ladder', gSafety, new THREE.BoxGeometry(spanX - 0.01, 0.068, 0.032), hdgsMat(), {
        pos: [mountX + 0.02 + (spanX - 0.01) / 2, by, rz],
        cast: false,
      });
      // Angled under-strut gusset beneath arm for heavy-duty rigidity
      addCadMesh('handrails_ladder', gSafety, new THREE.BoxGeometry(spanX * 0.85, 0.028, 0.026), hdgsDarkMat(), {
        pos: [mountX + spanX * 0.44, by - 0.048, rz],
        rot: [0, 0, 0.34],
        cast: false,
      });
      // Side clamp ear plate bolting arm tightly to the vertical stringer rail
      addCadMesh('handrails_ladder', gSafety, new THREE.BoxGeometry(0.088, 0.13, 0.024), hdgsDarkMat(), {
        pos: [ladX - 0.01, by, rz + signZ * 0.026],
        cast: false,
      });

      // 2× M12 frame anchor bolts on each chassis mounting flange plate (top & bottom, facing +X)
      [-0.052, 0.052].forEach((oy) => {
        safetyBolts.push({
          pos: [mountX + 0.028, by + oy, rz],
          normal: [1, 0, 0],
          scale: 0.68,
        });
      });
      // 2× M10 clamp bolts fastening the ladder stringer rail to the stand-off bracket (facing ±Z)
      [-0.038, 0.038].forEach((oy) => {
        safetyBolts.push({
          pos: [ladX - 0.01, by + oy, rz + signZ * 0.038],
          normal: [0, 0, signZ],
          scale: 0.6,
          throughNut: true,
        });
      });
    });
  });

  // Anti-slip round steel rungs up to deck edge (top open for safe step-through)
  for (let ry = 0.36; ry <= deckY + 0.14; ry += 0.3) {
    addCadMesh('handrails_ladder', gSafety, new THREE.CylinderGeometry(0.017, 0.017, ladRailOffset * 2, 10), hdgsDarkMat(), {
      pos: [ladX, ry, ladZ],
      rot: [Math.PI / 2, 0, 0],
      cast: false,
      edgeThresh: 60,
    });
  }

  // Top deck grab-rail bar on -Z perimeter edge with bolted stanchion posts
  const railZ = -halfZ - 0.04;
  addCadMesh('handrails_ladder', gSafety, new THREE.BoxGeometry(totalLenX, 0.04, 0.04), hdgsMat(), {
    pos: [0, deckY + 0.55, railZ],
    cast: false,
  });
  sampleLine(-halfLenX + 0.2, halfLenX - 0.2, 1.35).forEach((px) => {
    addCadMesh('handrails_ladder', gSafety, new THREE.BoxGeometry(0.038, 0.55, 0.038), hdgsMat(), {
      pos: [px, deckY + 0.275, railZ],
      cast: false,
    });
    addCadMesh('handrails_ladder', gSafety, new THREE.BoxGeometry(0.11, 0.025, 0.11), hdgsDarkMat(), {
      pos: [px, deckY + 0.012, railZ],
      cast: false,
    });
    safetyBolts.push({ pos: [px - 0.03, deckY + 0.025, railZ], normal: [0, 1, 0], scale: 0.5 });
    safetyBolts.push({ pos: [px + 0.03, deckY + 0.025, railZ], normal: [0, 1, 0], scale: 0.5 });
  });

  addKdBolts('handrails_ladder', gSafety, safetyBolts);

  // Sensor junction box on front-left leg post
  addCadMesh('instrumentation', gInst, new THREE.BoxGeometry(0.22, 0.42, 0.32), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38, metalness: 0.3 }), {
    pos: [halfLenX + 0.14, basinBottomY + 0.72, -halfZ + 0.65],
  });

  // ------------------------------------------------------------------
  // 6. CROSSFLOW ACTIVE STREAMLINES (Enter ±Z Fill → Curve Up → Exit Stacks)
  // ------------------------------------------------------------------
  const streamlineGroup = new THREE.Group();
  const vectorGroup = new THREE.Group();
  const acousticGroup = new THREE.Group();
  const meshOverlayGroup = new THREE.Group();

  interface ActiveStreamline {
    curve: THREE.CatmullRomCurve3;
    phaseOffset: number;
    tracers: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; slot: number }[];
  }
  const activeStreamlines: ActiveStreamline[] = [];

  const streamlineShaderMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uPhase: { value: 0 },
        uActive: { value: 1 },
        uMode: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uPhase;
        uniform float uActive;
        uniform float uMode;
        varying vec2 vUv;

        vec3 velRamp(float t) {
          vec3 c0 = vec3(0.01, 0.52, 0.78);
          vec3 c1 = vec3(0.02, 0.71, 0.83);
          vec3 c2 = vec3(0.06, 0.73, 0.51);
          vec3 c3 = vec3(0.96, 0.62, 0.04);
          vec3 c4 = vec3(0.94, 0.27, 0.27);
          if (t < 0.25) return mix(c0, c1, t / 0.25);
          if (t < 0.52) return mix(c1, c2, (t - 0.25) / 0.27);
          if (t < 0.78) return mix(c2, c3, (t - 0.52) / 0.26);
          return mix(c3, c4, (t - 0.78) / 0.22);
        }

        vec3 thermalRamp(float t) {
          vec3 c0 = vec3(0.22, 0.74, 0.97);
          vec3 c1 = vec3(0.98, 0.75, 0.14);
          vec3 c2 = vec3(0.92, 0.35, 0.05);
          vec3 c3 = vec3(0.86, 0.15, 0.15);
          if (t < 0.35) return mix(c0, c1, t / 0.35);
          if (t < 0.72) return mix(c1, c2, (t - 0.35) / 0.37);
          return mix(c2, c3, (t - 0.72) / 0.28);
        }

        void main() {
          float t = vUv.x;
          vec3 baseCol = uMode > 1.5
            ? mix(vec3(0.06, 0.65, 0.91), vec3(0.39, 0.40, 0.95), t)
            : (uMode > 0.5 ? thermalRamp(t) : velRamp(t));
          float f = fract(t * 3.0 - uPhase * 3.0);
          float pulse = smoothstep(0.22, 0.95, f) * (1.0 - smoothstep(0.95, 0.995, f));
          float headGlow = smoothstep(0.76, 0.95, f) * (1.0 - smoothstep(0.95, 0.995, f));
          float endFade = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.90, 1.0, t));
          vec3 col = mix(baseCol, vec3(1.0), headGlow * 0.42);
          float alpha = (0.18 + pulse * 0.72 * uActive) * endFade;
          if (uMode > 1.5) alpha *= 0.65;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );

  const sharedTracerGeo = trackGeo(new THREE.ConeGeometry(0.082, 0.24, 8));
  const lanesPerSide = cells <= 2 ? 3 : 2;
  for (let c = 0; c < cells; c++) {
    const cx = -halfLenX + cellLen * (c + 0.5);
    [-1, 1].forEach((sideZ) => {
      for (let l = 0; l < lanesPerSide; l++) {
        const yFrac = (l + 0.6) / (lanesPerSide + 0.2);
        const entryY = fillBottomY + fillH * yFrac;
        const xOff = (l - (lanesPerSide - 1) / 2) * (cellLen * 0.24);
        const pts = [
          new THREE.Vector3(cx + xOff, entryY, sideZ * (halfZ + 2.35)),
          new THREE.Vector3(cx + xOff, entryY, sideZ * (halfZ + 0.25)),
          new THREE.Vector3(cx + xOff * 0.5, entryY + 0.25, sideZ * (halfZ - fillThick - 0.5)),
          new THREE.Vector3(cx + xOff * 0.25, deckY - 0.15, sideZ * (fanR * 0.46)),
          new THREE.Vector3(cx - xOff * 0.18, deckY + stackH + 0.5, sideZ * (fanR * 0.32)),
          new THREE.Vector3(cx + 0.45, deckY + stackH + 3.1, sideZ * (fanR * 0.55)),
        ];
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 38, 0.036, 6, false));
        streamlineGroup.add(new THREE.Mesh(tubeGeo, streamlineShaderMat));

        const tracers: ActiveStreamline['tracers'] = [];
        for (let slot = 0; slot < 3; slot++) {
          const mat = trackMat(new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.92 }));
          const mesh = new THREE.Mesh(sharedTracerGeo, mat);
          streamlineGroup.add(mesh);
          tracers.push({ mesh, mat, slot });
        }
        activeStreamlines.push({ curve, phaseOffset: (c * 0.17 + l * 0.11) % 1, tracers });
      }
    });

    // Crossflow vector arrows on ±Z inlet faces + exhaust plume vector
    [-1, 1].forEach((sideZ) => {
      vectorGroup.add(
        new THREE.ArrowHelper(
          new THREE.Vector3(0, 0, -sideZ),
          new THREE.Vector3(cx, fillCenterY, sideZ * (halfZ + 1.85)),
          1.2,
          0x0284c7,
          0.3,
          0.18,
        ),
      );
    });
    vectorGroup.add(
      new THREE.ArrowHelper(
        new THREE.Vector3(0.06, 1, 0).normalize(),
        new THREE.Vector3(cx, deckY + stackH + 0.25, 0),
        1.85,
        0xdc2626,
        0.36,
        0.22,
      ),
    );
  }
  root.add(streamlineGroup);
  root.add(vectorGroup);

  // Acoustic pulse rings centered over tower
  for (let i = 1; i <= 4; i++) {
    const ringGeo = trackGeo(new THREE.TorusGeometry(Math.max(fanR, totalLenX * 0.22) + i * 1.45, 0.04, 8, 64));
    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: i <= 2 ? 0xef4444 : i === 3 ? 0xf59e0b : 0x22c55e,
        transparent: true,
        opacity: 0.45,
      }),
    );
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = deckY + stackH * 0.85;
    acousticGroup.add(ring);
  }
  acousticGroup.visible = false;
  root.add(acousticGroup);

  // Wireframe mesh cage overlay
  const meshBox = trackGeo(new THREE.BoxGeometry(totalLenX + 0.3, casingH + basinH + stackH, depthZ + 0.3, Math.max(4, cells * 3), 6, 5));
  const meshWire = new THREE.LineSegments(
    trackGeo(new THREE.WireframeGeometry(meshBox)),
    trackMat(new THREE.LineBasicMaterial({ color: 0x0369a1, transparent: true, opacity: 0.2 })),
  );
  meshWire.position.y = basinBottomY + (casingH + basinH + stackH) / 2;
  meshOverlayGroup.add(meshWire);
  meshOverlayGroup.visible = false;
  root.add(meshOverlayGroup);

  // ------------------------------------------------------------------
  // 7. MULTI-CELL PLUME & CROSSFLOW FALLING WATER DROPLETS
  // ------------------------------------------------------------------
  const plumePerCell = Math.max(55, Math.floor(165 / Math.max(1, cells * 0.7)));
  const plumeCount = plumePerCell * cells;
  const plumePos = new Float32Array(plumeCount * 3);
  const plumeAge = new Float32Array(plumeCount);
  const plumeCell = new Uint8Array(plumeCount);
  for (let i = 0; i < plumeCount; i++) {
    plumeAge[i] = Math.random();
    const ci = i % cells;
    plumeCell[i] = ci;
    const cx = -halfLenX + cellLen * (ci + 0.5);
    plumePos[i * 3] = cx;
    plumePos[i * 3 + 1] = deckY + stackH + plumeAge[i] * 4.4;
    plumePos[i * 3 + 2] = 0;
  }
  const plumeGeo = trackGeo(new THREE.BufferGeometry());
  plumeGeo.setAttribute('position', new THREE.BufferAttribute(plumePos, 3));
  const plumeMat = trackMat(
    new THREE.PointsMaterial({
      size: 1.55,
      map: plumeSprite,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      color: 0xe0f2fe,
    }),
  );
  const plumePoints = new THREE.Points(plumeGeo, plumeMat);
  root.add(plumePoints);

  const dropCount = 120 * Math.min(cells, 3);
  const dropPos = new Float32Array(dropCount * 3);
  for (let i = 0; i < dropCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    dropPos[i * 3] = (Math.random() - 0.5) * (totalLenX - 0.8);
    dropPos[i * 3 + 1] = waterLevelY + Math.random() * (deckY - waterLevelY);
    dropPos[i * 3 + 2] = side * (halfZ - 0.25 - Math.random() * (fillThick - 0.12));
  }
  const dropGeo = trackGeo(new THREE.BufferGeometry());
  dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
  const dropMat = trackMat(
    new THREE.PointsMaterial({
      size: 0.28,
      map: dropSprite,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  const dropletPoints = new THREE.Points(dropGeo, dropMat);
  root.add(dropletPoints);

  // Dark studio floor ground plane & crisp CAD grid
  const groundMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111a2e, roughness: 0.92, metalness: 0.08 }));
  const groundSize = Math.max(56, totalLenX * 4);
  const groundPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(groundSize, groundSize)), groundMat);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = -0.02;
  groundPlane.receiveShadow = true;
  root.add(groundPlane);

  const gridSize = Math.max(32, Math.ceil(totalLenX + 18));
  const grid = new THREE.GridHelper(gridSize, Math.min(48, gridSize), 0x334155, 0x1e293b);
  grid.position.y = -0.01;
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.65;
  root.add(grid);

  const gridLight = new THREE.GridHelper(gridSize, Math.min(48, gridSize), 0x94a3b8, 0xcbd5e1);
  gridLight.position.y = -0.01;
  (gridLight.material as THREE.Material).transparent = true;
  (gridLight.material as THREE.Material).opacity = 0.42;
  gridLight.visible = false;
  root.add(gridLight);

  const currentExplodeTarget = { val: 0 };
  const currentExplode = { val: 0 };
  let acousticTime = 0;
  let streamlinePhase = 0;
  const _slPos = new THREE.Vector3();
  const _slTan = new THREE.Vector3();
  const _slUp = new THREE.Vector3(0, 1, 0);
  const _slColor = new THREE.Color();

  const applyAppearance: TowerSceneController['applyAppearance'] = ({
    displayMode,
    contourMode,
    cutawayMode,
    sectionView,
    hiddenParts,
    selectedPart,
    showStreamlines,
    showMesh,
    showVectors,
    params,
    darkMode = true,
  }) => {
    bladeRotors.forEach((br) => {
      br.children.forEach((child) => {
        child.rotation.x = THREE.MathUtils.degToRad((params.bladePitchDeg - 14.5) * 1.1);
      });
    });

    // Live inlet louver angle sync (25°–65°) at 60 FPS without rebuilding geometry
    const lvRad = THREE.MathUtils.degToRad(params.louverAngleDeg || 45);
    louverBlades.forEach(({ mesh, sideZ }) => {
      mesh.rotation.x = sideZ * lvRad;
    });

    edgeLines.forEach((l) => {
      l.visible = displayMode === 'shadedEdges';
    });

    partGroups.forEach((grp, id) => {
      let visible = !hiddenParts.has(id);
      if (cutawayMode === 'quarter' && (id === 'casing_front' || id === 'casing_right')) visible = false;
      else if (cutawayMode === 'half' && id === 'casing_front') visible = false;
      grp.visible = visible;
    });
    // Open front +X 180° half of fan shroud (venturi stack, guard, ribs, flanges & bolts) in half/quarter cutaway
    const isStackCut = cutawayMode === 'half' || cutawayMode === 'quarter';
    gStackFront.visible = !isStackCut;
    gStackCutCaps.visible = isStackCut;

    const fillBaseColor =
      params.fillType === 'high_eff' ? 0x5b7c99 : params.fillType === 'splash_grid' ? 0xb87333 : 0xbcb8aa;
    const fillBaseRough = params.fillType === 'high_eff' ? 0.62 : params.fillType === 'splash_grid' ? 0.8 : 0.72;

    partMeshes.forEach((meshes, partId) => {
      const isSelected = selectedPart === partId;
      meshes.forEach((m) => {
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.wireframe = displayMode === 'wireframe';
        mat.clippingPlanes = sectionView ? [clipPlane] : [];
        mat.needsUpdate = true;

        const origHex = m.userData.origColor as number;
        if (mat.color) {
          if (partId === 'fill_lower' || partId === 'fill_upper') {
            mat.color.setHex(fillBaseColor);
            mat.roughness = fillBaseRough;
          } else {
            mat.color.setHex(origHex);
          }
        }
        if (mat.emissive) {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }

        const baseOpacity = m.userData.origOpacity ?? 1;
        if (displayMode === 'translucent') {
          if (partId.startsWith('casing_') || partId === 'fan_stack') {
            mat.transparent = true;
            mat.opacity = 0.25;
            mat.depthWrite = false;
          } else {
            mat.transparent = m.userData.origTransparent;
            mat.opacity = baseOpacity;
            mat.depthWrite = true;
          }
        } else {
          mat.transparent = m.userData.origTransparent;
          mat.opacity = baseOpacity;
          mat.depthWrite = true;
        }

        if (contourMode === 'thermal') {
          if (partId === 'riser_pipe' || partId === 'header_manifold' || partId === 'spray_nozzles') mat.color?.setHex(0xef4444);
          else if (partId === 'fill_upper') mat.color?.setHex(0xf97316);
          else if (partId === 'fill_lower') mat.color?.setHex(0xfbbf24);
          else if (partId === 'basin_slab' || partId === 'suction_box') mat.color?.setHex(0x0284c7);
          else if (partId === 'drift_eliminator') mat.color?.setHex(0xf59e0b);
          else if (partId.startsWith('casing_') || partId === 'fan_stack') {
            mat.transparent = true;
            mat.opacity = 0.28;
            mat.depthWrite = false;
          }
        } else if (contourMode === 'cfd') {
          if (partId === 'fan_blades' || partId === 'fan_hub') mat.color?.setHex(0xef4444);
          else if (partId === 'fan_stack') {
            mat.color?.setHex(0xf97316);
            mat.transparent = true;
            mat.opacity = 0.36;
          } else if (partId === 'fill_upper' || partId === 'fill_lower') mat.color?.setHex(0x10b981);
          else if (partId === 'louvers') mat.color?.setHex(0x0284c7);
          else if (partId.startsWith('casing_')) {
            mat.transparent = true;
            mat.opacity = 0.24;
            mat.depthWrite = false;
          }
        } else if (contourMode === 'fea') {
          if (partId === 'fan_blades') mat.color?.setHex(0xef4444);
          else if (partId === 'frp_columns' || partId === 'x_bracing') mat.color?.setHex(0xf97316);
          else if (partId === 'fan_deck' || partId === 'electric_motor') mat.color?.setHex(0xeab308);
          else if (partId.startsWith('casing_')) {
            mat.color?.setHex(0x3b82f6);
            mat.transparent = true;
            mat.opacity = 0.5;
          } else if (partId === 'basin_slab') mat.color?.setHex(0x0ea5e9);
        } else if (contourMode === 'acoustic') {
          if (partId === 'fan_blades' || partId === 'fan_stack') mat.color?.setHex(0xef4444);
          else if (partId === 'gearbox' || partId === 'electric_motor') mat.color?.setHex(0xf97316);
          else if (partId === 'louvers' || partId === 'basin_slab') mat.color?.setHex(0xf59e0b);
        }

        if (isSelected && mat.emissive) {
          mat.emissive.setHex(0xd97706);
          mat.emissiveIntensity = 0.42;
        }
      });
    });

    streamlineGroup.visible = showStreamlines;
    vectorGroup.visible = showVectors;
    meshOverlayGroup.visible = showMesh;
    acousticGroup.visible = contourMode === 'acoustic';
    grid.visible = darkMode;
    gridLight.visible = !darkMode;
    groundMat.color.setHex(darkMode ? 0x111a2e : 0xdce4ee);
    groundMat.roughness = darkMode ? 0.92 : 0.96;
    groundMat.metalness = darkMode ? 0.08 : 0.0;
    plumeMat.color.setHex(contourMode === 'thermal' ? 0xf97316 : darkMode ? 0xe0f2fe : 0xffffff);
    plumeMat.opacity = contourMode === 'thermal' ? (darkMode ? 0.64 : 0.58) : darkMode ? 0.48 : 0.36;
    plumeMat.size = darkMode ? 1.55 : 1.25;
    dropMat.color.setHex(darkMode ? 0x38bdf8 : 0x0ea5e9);
    dropMat.opacity = darkMode ? 0.85 : 0.65;
    dropMat.size = darkMode ? 0.28 : 0.22;
  };

  const updateExplode = (explodeFactor: number) => {
    currentExplodeTarget.val = THREE.MathUtils.clamp(explodeFactor, 0, 1);
  };

  const updateAnimation = (
    dt: number,
    paused: boolean,
    results: SimResults,
    params: SimParams,
    contourMode: ContourMode,
  ) => {
    const clampedDt = Math.min(dt, 0.05);
    currentExplode.val = THREE.MathUtils.damp(currentExplode.val, currentExplodeTarget.val, 6.5, clampedDt);
    TOWER_PARTS.forEach((p) => {
      const grp = partGroups.get(p.id);
      if (!grp) return;
      const ex = currentExplode.val;
      grp.position.set(p.explodeVec[0] * ex * 0.72, p.explodeVec[1] * ex * 0.72, p.explodeVec[2] * ex * 0.72);
    });

    const radPerSec = (results.fanRpm * Math.PI * 2) / 60;
    const visualSpin = Math.min(radPerSec * 0.25, 4.5);
    if (!paused && visualSpin > 0.01) {
      for (let i = 0; i < fanRotors.length; i++) {
        fanRotors[i].rotation.y -= visualSpin * clampedDt;
        bladeRotors[i].rotation.y = fanRotors[i].rotation.y;
      }
    }

    // Animate plume rising from EVERY cell stack
    const speedMult = paused ? 0.14 : Math.max(0.25, results.stackExitVelocityMs / 8.5);
    const windDrift = params.windSpeedMs * 0.038;
    const pAttr = plumePoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < plumeCount; i++) {
      plumeAge[i] += clampedDt * 0.36 * speedMult;
      if (plumeAge[i] > 1) plumeAge[i] -= 1;
      const age = plumeAge[i];
      const cx = -halfLenX + cellLen * (plumeCell[i] + 0.5);
      const baseAngle = i * 2.39996;
      const spread = fanR * (0.62 + age * 1.05);
      const y = deckY + 0.2 + stackH + age * 4.4;
      const x = cx + Math.cos(baseAngle + age * 2.0) * spread * 0.6 + age * age * windDrift * 2.6;
      const z = Math.sin(baseAngle + age * 2.0) * spread * 0.6;
      pAttr.setXYZ(i, x, y, z);
    }
    pAttr.needsUpdate = true;

    // Animate falling droplets inside both ±Z crossflow fill banks
    const dropSpeed = paused ? 0.0 : 2.4 * Math.max(0.2, params.waterFlowM3h / 800);
    if (dropSpeed > 0.01) {
      const dAttr = dropletPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dropCount; i++) {
        let dy = dAttr.getY(i) - dropSpeed * clampedDt;
        if (dy < waterLevelY) dy = deckY - 0.15;
        dAttr.setY(i, dy);
      }
      dAttr.needsUpdate = true;
    }

    if (contourMode === 'acoustic') {
      acousticTime += clampedDt;
      acousticGroup.children.forEach((child, idx) => {
        const phase = (acousticTime * 0.55 + idx * 0.25) % 1;
        const sc = 0.65 + phase * 1.4;
        child.scale.set(sc, sc, 1);
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - phase) * 0.62;
      });
    }

    if (streamlineGroup.visible) {
      const flowActive = params.vfdPercent > 1 && results.stackExitVelocityMs > 0.2;
      const flowSpeed = !paused && flowActive ? THREE.MathUtils.clamp(results.stackExitVelocityMs / 10.5, 0.18, 1.85) : 0;
      streamlinePhase = (streamlinePhase + clampedDt * 0.26 * flowSpeed) % 1;
      streamlineShaderMat.uniforms.uPhase.value = streamlinePhase;
      streamlineShaderMat.uniforms.uActive.value = flowActive ? 1.0 : 0.25;
      streamlineShaderMat.uniforms.uMode.value =
        contourMode === 'thermal' ? 1.0 : contourMode === 'fea' || contourMode === 'acoustic' ? 2.0 : 0.0;

      const isTherm = contourMode === 'thermal';
      const isMuted = contourMode === 'fea' || contourMode === 'acoustic';
      for (let i = 0; i < activeStreamlines.length; i++) {
        const sl = activeStreamlines[i];
        for (let j = 0; j < sl.tracers.length; j++) {
          const tr = sl.tracers[j];
          const u = (streamlinePhase + tr.slot / 3 + sl.phaseOffset) % 1;
          sl.curve.getPointAt(u, _slPos);
          sl.curve.getTangentAt(u, _slTan).normalize();
          tr.mesh.position.copy(_slPos);
          tr.mesh.quaternion.setFromUnitVectors(_slUp, _slTan);
          const fadeIn = Math.min(1, u / 0.08);
          const fadeOut = Math.min(1, (1 - u) / 0.1);
          const edgeScale = Math.max(0.01, Math.min(fadeIn, fadeOut));
          tr.mesh.scale.setScalar(edgeScale * (flowActive ? 1 : 0.72));
          if (isMuted) {
            _slColor.setHSL(0.57 + u * 0.1, 0.75, 0.56);
            tr.mat.opacity = 0.65 * edgeScale;
          } else if (isTherm) {
            _slColor.setHSL(THREE.MathUtils.lerp(0.56, 0.02, u), 0.92, 0.5);
            tr.mat.opacity = 0.94 * edgeScale;
          } else {
            _slColor.setHSL(THREE.MathUtils.lerp(0.56, 0.01, u), 0.9, 0.48);
            tr.mat.opacity = 0.92 * edgeScale;
          }
          tr.mat.color.copy(_slColor);
        }
      }
    }
  };

  const dispose = () => {
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
    disposableTex.forEach((t) => t.dispose());
  };

  return {
    root,
    fanRotor: fanRotors[0],
    plumePoints,
    dropletPoints,
    streamlineGroup,
    vectorGroup,
    acousticGroup,
    meshOverlayGroup,
    partGroups,
    edgeLines,
    clipPlane,
    bounds: {
      sizeX: totalLenX,
      sizeY: deckY + 0.2 + stackH,
      sizeZ: depthZ,
      cells,
      modelId: seriesModel.id,
    },
    applyAppearance,
    updateExplode,
    updateAnimation,
    dispose,
  };
}
