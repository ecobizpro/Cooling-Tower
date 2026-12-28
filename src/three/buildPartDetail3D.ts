import * as THREE from 'three';
import { getPartById } from '../data/parts';
import { getPartDrawingSpec } from '../data/partDrawingSpecs';

export interface IsolatedPartScene {
  group: THREE.Group;
  cameraPos: [number, number, number];
  target: [number, number, number];
  dispose: () => void;
}

/**
 * Builds a high-detail, standalone 3D mechanical CAD model for any single part ID
 * complete with CAD-style EdgesGeometry crisp lines.
 */
export function buildIsolatedPart3D(partId: string): IsolatedPartScene {
  const partDef = getPartById(partId);
  const spec = getPartDrawingSpec(partId);
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const trackT = <T extends THREE.Texture>(t: T): T => {
    texs.push(t);
    return t;
  };

  /** Procedural brushed anodized metal nameplate texture */
  const makeNameplateTex = (title: string, lines: string[], bg = '#0f172a', accent = '#f59e0b') => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, 492, 236);
      ctx.fillStyle = accent;
      ctx.fillRect(24, 24, 464, 52);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 28px monospace';
      ctx.fillText(title, 38, 60);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 22px monospace';
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, 38, 118 + idx * 38);
      });
      // Rivet dots in 4 corners
      ctx.fillStyle = '#94a3b8';
      [[26, 26], [486, 26], [26, 230], [486, 230]].forEach(([rx, ry]) => {
        ctx.beginPath();
        ctx.arc(rx, ry, 6, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return trackT(tex);
  };

  const addMesh = (
    geo: THREE.BufferGeometry,
    colorHex: string | number,
    opts?: {
      pos?: [number, number, number];
      rot?: [number, number, number];
      roughness?: number;
      metalness?: number;
      transparent?: boolean;
      opacity?: number;
      edgeThresh?: number;
      edgeColor?: number;
    },
  ) => {
    track(geo);
    const mat = trackM(
      new THREE.MeshPhysicalMaterial({
        color: colorHex,
        roughness: opts?.roughness ?? 0.36,
        metalness: opts?.metalness ?? 0.25,
        clearcoat: 0.25,
        transparent: opts?.transparent ?? false,
        opacity: opts?.opacity ?? 1,
        side: THREE.DoubleSide,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    if (opts?.pos) mesh.position.set(...opts.pos);
    if (opts?.rot) mesh.rotation.set(...opts.rot);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const eg = track(new THREE.EdgesGeometry(geo, opts?.edgeThresh ?? 22));
    const el = new THREE.LineSegments(
      eg,
      trackM(new THREE.LineBasicMaterial({ color: opts?.edgeColor ?? 0x1e293b, transparent: true, opacity: 0.45 })),
    );
    mesh.add(el);
    group.add(mesh);
    return mesh;
  };

  const addBoltRing = (radius: number, count: number, pos: [number, number, number], axis: 'x' | 'y' | 'z', boltR = 0.045) => {
    const bg = track(new THREE.CylinderGeometry(boltR, boltR, boltR * 2.2, 6));
    const bm = trackM(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.22 }));
    const inst = new THREE.InstancedMesh(bg, bm, count);
    const d = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      if (axis === 'y') {
        d.position.set(pos[0] + Math.cos(a) * radius, pos[1], pos[2] + Math.sin(a) * radius);
        d.rotation.set(0, 0, 0);
      } else if (axis === 'x') {
        d.position.set(pos[0], pos[1] + Math.cos(a) * radius, pos[2] + Math.sin(a) * radius);
        d.rotation.set(0, 0, Math.PI / 2);
      } else {
        d.position.set(pos[0] + Math.cos(a) * radius, pos[1] + Math.sin(a) * radius, pos[2]);
        d.rotation.set(Math.PI / 2, 0, 0);
      }
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  };

  /** 4-layer InstancedMesh knockdown bolt detail: recessed hole + EPDM grommet + SS316 flat washer + hex bolt */
  const addKdBoltCluster = (
    items: { pos: [number, number, number]; normal: [number, number, number]; scale?: number }[],
    baseR = 0.068,
  ) => {
    if (!items.length) return;
    const count = items.length;
    const holeGeo = track(new THREE.CylinderGeometry(baseR * 1.48, baseR * 1.48, baseR * 0.2, 16));
    const gromGeo = track(new THREE.TorusGeometry(baseR * 1.32, baseR * 0.24, 8, 16));
    gromGeo.rotateX(Math.PI / 2);
    const washGeo = track(new THREE.CylinderGeometry(baseR * 1.24, baseR * 1.24, baseR * 0.24, 16));
    const headGeo = track(new THREE.CylinderGeometry(baseR * 0.82, baseR * 0.88, baseR * 0.72, 6));
    const tipGeo = track(new THREE.CylinderGeometry(baseR * 0.45, baseR * 0.45, baseR * 0.36, 10));

    const holeMat = trackM(new THREE.MeshStandardMaterial({ color: 0x070b14, roughness: 0.94, metalness: 0.08 }));
    const gromMat = trackM(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.76, metalness: 0.14 }));
    const washMat = trackM(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.9 }));
    const headMat = trackM(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.94 }));
    const tipMat = trackM(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.34, metalness: 0.86 }));

    const mHole = new THREE.InstancedMesh(holeGeo, holeMat, count);
    const mGrom = new THREE.InstancedMesh(gromGeo, gromMat, count);
    const mWash = new THREE.InstancedMesh(washGeo, washMat, count);
    const mHead = new THREE.InstancedMesh(headGeo, headMat, count);
    const mTip = new THREE.InstancedMesh(tipGeo, tipMat, count);

    const up = new THREE.Vector3(0, 1, 0);
    const nVec = new THREE.Vector3();
    const pVec = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const sVec = new THREE.Vector3();
    const mat4 = new THREE.Matrix4();

    items.forEach((it, i) => {
      const sc = it.scale ?? 1.0;
      nVec.set(it.normal[0], it.normal[1], it.normal[2]).normalize();
      q.setFromUnitVectors(up, nVec);
      sVec.set(sc, sc, sc);

      pVec.set(...it.pos).addScaledVector(nVec, baseR * 0.06 * sc);
      mat4.compose(pVec, q, sVec);
      mHole.setMatrixAt(i, mat4);

      pVec.set(...it.pos).addScaledVector(nVec, baseR * 0.14 * sc);
      mat4.compose(pVec, q, sVec);
      mGrom.setMatrixAt(i, mat4);

      pVec.set(...it.pos).addScaledVector(nVec, baseR * 0.26 * sc);
      mat4.compose(pVec, q, sVec);
      mWash.setMatrixAt(i, mat4);

      pVec.set(...it.pos).addScaledVector(nVec, baseR * 0.68 * sc);
      mat4.compose(pVec, q, sVec);
      mHead.setMatrixAt(i, mat4);

      pVec.set(...it.pos).addScaledVector(nVec, baseR * 1.06 * sc);
      mat4.compose(pVec, q, sVec);
      mTip.setMatrixAt(i, mat4);
    });

    [mHole, mGrom, mWash, mHead, mTip].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
      group.add(m);
    });
  };

  /** Watertight hollow pipe / flange ring / tapered hub with real wall thickness */
  const createHollowRingGeo = (outerBotR: number, outerTopR: number, innerR: number, height: number, segs = 36) => {
    const hy = height / 2;
    const safeInner = Math.max(0.01, Math.min(innerR, Math.min(outerBotR, outerTopR) - 0.008));
    const pts = [
      new THREE.Vector2(safeInner, -hy),
      new THREE.Vector2(outerBotR, -hy),
      new THREE.Vector2(outerTopR, hy),
      new THREE.Vector2(safeInner, hy),
      new THREE.Vector2(safeInner, -hy),
    ];
    const geo = new THREE.LatheGeometry(pts, segs);
    geo.computeVertexNormals();
    return geo;
  };

  /** Watertight hollow thick-walled curved pipe swept along a 3D spline */
  const createHollowTubeGeo = (curve: THREE.Curve<THREE.Vector3>, outerR: number, innerR: number, tubSegs = 44, radSegs = 28) => {
    const frames = curve.computeFrenetFrames(tubSegs, false);
    const positions: number[] = [];
    const indices: number[] = [];
    const ringCount = tubSegs + 1;
    const perRing = radSegs;
    const outerStart = 0;
    const innerStart = ringCount * perRing;
    const p = new THREE.Vector3();

    // Outer & inner tube rings
    for (const radius of [outerR, innerR]) {
      for (let i = 0; i <= tubSegs; i++) {
        curve.getPointAt(i / tubSegs, p);
        const N = frames.normals[i];
        const B = frames.binormals[i];
        for (let j = 0; j < perRing; j++) {
          const a = (j / perRing) * Math.PI * 2;
          const ca = Math.cos(a), sa = Math.sin(a);
          positions.push(
            p.x + radius * (ca * N.x + sa * B.x),
            p.y + radius * (ca * N.y + sa * B.y),
            p.z + radius * (ca * N.z + sa * B.z),
          );
        }
      }
    }
    // Outer faces (outward normals)
    for (let i = 0; i < tubSegs; i++) {
      for (let j = 0; j < perRing; j++) {
        const nj = (j + 1) % perRing;
        const a = outerStart + i * perRing + j;
        const b = outerStart + (i + 1) * perRing + j;
        const c = outerStart + (i + 1) * perRing + nj;
        const d = outerStart + i * perRing + nj;
        indices.push(a, d, b, b, d, c);
      }
    }
    // Inner faces (inward normals facing hollow bore!)
    for (let i = 0; i < tubSegs; i++) {
      for (let j = 0; j < perRing; j++) {
        const nj = (j + 1) % perRing;
        const a = innerStart + i * perRing + j;
        const b = innerStart + (i + 1) * perRing + j;
        const c = innerStart + (i + 1) * perRing + nj;
        const d = innerStart + i * perRing + nj;
        indices.push(a, b, d, b, c, d);
      }
    }
    // Annular end caps (start t=0 & end t=1)
    for (let j = 0; j < perRing; j++) {
      const nj = (j + 1) % perRing;
      // Start cap
      indices.push(outerStart + j, innerStart + j, outerStart + nj, innerStart + j, innerStart + nj, outerStart + nj);
      // End cap
      const oe = outerStart + tubSegs * perRing;
      const ie = innerStart + tubSegs * perRing;
      indices.push(oe + j, oe + nj, ie + j, ie + j, oe + nj, ie + nj);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  /** Add a realistic hollow thick-walled straight pipe with matte-dark interior bore liner */
  const addHollowPipe = (opts: {
    outerR: number;
    innerR?: number;
    length: number;
    color: string | number;
    pos: [number, number, number];
    rot?: [number, number, number];
    roughness?: number;
    metalness?: number;
    segs?: number;
  }) => {
    const segs = opts.segs ?? 32;
    const innerR = opts.innerR ?? opts.outerR * 0.78;
    const mesh = addMesh(createHollowRingGeo(opts.outerR, opts.outerR, innerR, opts.length, segs), opts.color, {
      pos: opts.pos,
      rot: opts.rot,
      roughness: opts.roughness ?? 0.34,
      metalness: opts.metalness ?? 0.55,
      edgeThresh: 40,
    });
    const liner = new THREE.Mesh(
      track(new THREE.CylinderGeometry(innerR - 0.004, innerR - 0.004, opts.length - 0.008, segs, 1, true)),
      trackM(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.42, side: THREE.BackSide })),
    );
    mesh.add(liner);
    return mesh;
  };

  /** Detailed, truly hollow ASME B16.5 Raised-Face (RF) weld-neck flange with gasket, bolts, nuts & washers */
  const addDetailedFlange = (opts: {
    pos: [number, number, number];
    axis: 'x' | 'y' | 'z';
    dir?: 1 | -1;
    pipeR: number;
    innerR?: number;
    flangeR?: number;
    thick?: number;
    boltCount?: number;
    mated?: boolean;
    openBore?: boolean;
    blind?: boolean;
  }) => {
    const dir = opts.dir ?? 1;
    const pipeR = opts.pipeR;
    const innerR = opts.innerR ?? pipeR * 0.78;
    const flangeR = opts.flangeR ?? pipeR * 1.62;
    const thick = opts.thick ?? Math.max(0.09, pipeR * 0.28);
    const neckH = thick * 1.35;
    const rfR = pipeR + (flangeR - pipeR) * 0.44;
    const rfH = thick * 0.16;
    const gasketH = thick * 0.15;
    const boltCircleR = (rfR + flangeR) * 0.52;
    const boltCount = opts.boltCount ?? 12;
    const boltR = Math.max(0.025, (flangeR - rfR) * 0.16);
    const mated = opts.mated ?? false;

    const grp = new THREE.Group();
    grp.position.set(...opts.pos);
    if (opts.axis === 'x') grp.rotation.z = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    else if (opts.axis === 'z') grp.rotation.x = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    else if (dir < 0) grp.rotation.x = Math.PI;
    group.add(grp);

    const addPart = (geo: THREE.BufferGeometry, color: number, y: number, r = 0.22, m = 0.9, eth = 38) => {
      track(geo);
      const mesh = new THREE.Mesh(
        geo,
        trackM(new THREE.MeshPhysicalMaterial({ color, roughness: r, metalness: m, clearcoat: 0.2 })),
      );
      mesh.position.y = y;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const el = new THREE.LineSegments(
        track(new THREE.EdgesGeometry(geo, eth)),
        trackM(new THREE.LineBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.34 })),
      );
      mesh.add(el);
      grp.add(mesh);
    };

    const addHalf = (ySign: 1 | -1, yOff: number) => {
      addPart(createHollowRingGeo(flangeR, flangeR, innerR, thick, 36), 0xdbe2e8, yOff + (ySign > 0 ? -thick / 2 : thick / 2), 0.22, 0.9, 38);
      const rim = new THREE.TorusGeometry(flangeR - boltR * 0.16, thick * 0.08, 8, 36);
      rim.rotateX(Math.PI / 2);
      addPart(rim, 0xf1f5f9, yOff + (ySign > 0 ? -thick * 0.08 : thick * 0.08), 0.16, 0.94, 80);
      addPart(
        createHollowRingGeo(
          ySign > 0 ? pipeR : pipeR * 1.24,
          ySign > 0 ? pipeR * 1.24 : pipeR,
          innerR,
          neckH,
          32,
        ),
        0x94a3b8,
        yOff + (ySign > 0 ? -thick - neckH / 2 : thick + neckH / 2),
        0.34,
        0.74,
        45,
      );
      addPart(createHollowRingGeo(rfR, rfR, innerR, rfH, 32), 0xf8fafc, yOff + (ySign > 0 ? rfH / 2 : -rfH / 2), 0.15, 0.94, 48);
    };

    addHalf(1, 0);
    // Hollow dark EPDM gasket ring
    addPart(createHollowRingGeo(rfR * 0.96, rfR * 0.96, innerR + 0.005, gasketH, 32), 0x1e293b, rfH + gasketH / 2, 0.86, 0.08, 60);

    if (mated) {
      addHalf(-1, rfH * 2 + gasketH);
    } else if (opts.blind) {
      addPart(new THREE.CylinderGeometry(flangeR, flangeR, thick * 0.72, 36), 0xcbd5e1, rfH + gasketH + thick * 0.36, 0.24, 0.88, 32);
    } else if (opts.openBore !== false) {
      // Machined concentric RF serration rings around the real open bore!
      [0.32, 0.65].forEach((frac) => {
        const serR = innerR + (rfR * 0.94 - innerR) * frac;
        const ser = new THREE.TorusGeometry(serR, (rfR - innerR) * 0.035, 6, 36);
        ser.rotateX(Math.PI / 2);
        addPart(ser, 0xe2e8f0, rfH + 0.002, 0.2, 0.9, 85);
      });
      // Matte-dark inner throat liner so bore opening looks deep & realistic
      const throat = new THREE.Mesh(
        track(new THREE.CylinderGeometry(innerR - 0.003, innerR - 0.003, thick + rfH + gasketH, 32, 1, true)),
        trackM(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.86, metalness: 0.35, side: THREE.BackSide })),
      );
      throat.position.y = (rfH + gasketH - thick) / 2;
      grp.add(throat);
    }

    const spanTop = mated ? rfH * 2 + gasketH + thick : opts.blind ? rfH + gasketH + thick * 0.72 : rfH * 0.35;
    const spanBot = -thick;
    const studLen = spanTop - spanBot + boltR * 4.4;
    const studMidY = (spanTop + spanBot) / 2;

    const studGeo = track(new THREE.CylinderGeometry(boltR * 0.56, boltR * 0.56, studLen, 8));
    const hexGeo = track(new THREE.CylinderGeometry(boltR * 1.18, boltR * 1.18, boltR * 1.4, 6));
    const washerGeo = track(new THREE.CylinderGeometry(boltR * 1.56, boltR * 1.56, boltR * 0.32, 12));
    const bm = trackM(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18 }));
    const nm = trackM(new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.26 }));

    const studs = new THREE.InstancedMesh(studGeo, bm, boltCount);
    const heads = new THREE.InstancedMesh(hexGeo, bm, boltCount);
    const nuts = new THREE.InstancedMesh(hexGeo, nm, boltCount);
    const wTop = new THREE.InstancedMesh(washerGeo, nm, boltCount);
    const wBot = new THREE.InstancedMesh(washerGeo, nm, boltCount);
    const d = new THREE.Object3D();

    for (let i = 0; i < boltCount; i++) {
      const a = (i / boltCount) * Math.PI * 2;
      const bx = Math.cos(a) * boltCircleR;
      const bz = Math.sin(a) * boltCircleR;
      d.position.set(bx, studMidY, bz); d.rotation.set(0, 0, 0); d.updateMatrix(); studs.setMatrixAt(i, d.matrix);
      d.position.set(bx, spanTop + boltR * 0.82, bz); d.rotation.set(0, a, 0); d.updateMatrix(); heads.setMatrixAt(i, d.matrix);
      d.position.set(bx, spanBot - boltR * 0.82, bz); d.rotation.set(0, a + 0.35, 0); d.updateMatrix(); nuts.setMatrixAt(i, d.matrix);
      d.position.set(bx, spanTop + boltR * 0.16, bz); d.rotation.set(0, 0, 0); d.updateMatrix(); wTop.setMatrixAt(i, d.matrix);
      d.position.set(bx, spanBot - boltR * 0.16, bz); d.rotation.set(0, 0, 0); d.updateMatrix(); wBot.setMatrixAt(i, d.matrix);
    }
    for (const inst of [studs, heads, nuts, wTop, wBot]) {
      inst.instanceMatrix.needsUpdate = true;
      grp.add(inst);
    }
  };

  const primary = partDef?.color ?? '#64748b';

  switch (spec.shapeKind) {
    case 'basin': {
      // Smoothly filleted inverted trapezoidal molded FRP Cold Water Basin (same height as steel legs)
      const tx = 2.6, tz = 2.0, bx = 1.65, bz = 1.05, hy = 0.78;
      const height = hy * 2;
      const rEdgeBot = Math.min(height * 0.26, bx * 0.35, bz * 0.35);
      const rShoulderTop = Math.min(height * 0.22, (tx - bx) * 0.65, (tz - bz) * 0.65);
      const slopeEndY = hy - rShoulderTop;
      const slopeStartY = -hy + rEdgeBot * 0.72;
      const cornerRBot = Math.min(0.4, bx * 0.38, bz * 0.38);
      const cornerRTop = Math.min(0.34, tx * 0.24, tz * 0.24);
      const cubic = (p0: number, p1: number, p2: number, p3: number, t: number) => {
        const u = 1 - t;
        return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
      };
      const slopeAtY = (y: number) => {
        const t = THREE.MathUtils.clamp((y + hy) / height, 0, 1);
        return {
          hx: THREE.MathUtils.lerp(bx, tx, t),
          hz: THREE.MathUtils.lerp(bz, tz, t),
          r: THREE.MathUtils.lerp(cornerRBot, cornerRTop, t),
        };
      };
      const rings: { y: number; hx: number; hz: number; r: number }[] = [];
      const botFlatX = bx - rEdgeBot, botFlatZ = bz - rEdgeBot;
      const botSlope = slopeAtY(slopeStartY);
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        rings.push({
          y: cubic(-hy, -hy, THREE.MathUtils.lerp(-hy, slopeStartY, 0.45), slopeStartY, t),
          hx: cubic(botFlatX, THREE.MathUtils.lerp(botFlatX, bx, 0.58), THREE.MathUtils.lerp(bx, botSlope.hx, 0.42), botSlope.hx, t),
          hz: cubic(botFlatZ, THREE.MathUtils.lerp(botFlatZ, bz, 0.58), THREE.MathUtils.lerp(bz, botSlope.hz, 0.42), botSlope.hz, t),
          r: THREE.MathUtils.lerp(cornerRBot * 0.9, botSlope.r, t),
        });
      }
      for (let i = 1; i < 4; i++) {
        const y = THREE.MathUtils.lerp(slopeStartY, slopeEndY, i / 4);
        rings.push({ y, ...slopeAtY(y) });
      }
      const topSlope = slopeAtY(slopeEndY);
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        rings.push({
          y: cubic(slopeEndY, THREE.MathUtils.lerp(slopeEndY, hy, 0.55), THREE.MathUtils.lerp(slopeEndY, hy, 0.65), hy, t),
          hx: cubic(topSlope.hx, THREE.MathUtils.lerp(topSlope.hx, tx, 0.55), tx, tx, t),
          hz: cubic(topSlope.hz, THREE.MathUtils.lerp(topSlope.hz, tz, 0.55), tz, tz, t),
          r: THREE.MathUtils.lerp(topSlope.r, cornerRTop, t),
        });
      }
      const segPerCorner = 10;
      const ringCount = segPerCorner * 4;
      const positions: number[] = [];
      const indices: number[] = [];
      for (const { y, hx, hz, r } of rings) {
        const cr = Math.min(r, hx * 0.92, hz * 0.92);
        const ix = Math.max(0.01, hx - cr);
        const iz = Math.max(0.01, hz - cr);
        const corners: [number, number, number][] = [
          [ix, iz, 0],
          [-ix, iz, Math.PI * 0.5],
          [-ix, -iz, Math.PI],
          [ix, -iz, Math.PI * 1.5],
        ];
        for (const [cx, cz, startAng] of corners) {
          for (let s = 0; s < segPerCorner; s++) {
            const a = startAng + (s / (segPerCorner - 1)) * (Math.PI * 0.5);
            positions.push(cx + Math.cos(a) * cr, y, cz + Math.sin(a) * cr);
          }
        }
      }
      for (let ri = 0; ri < rings.length - 1; ri++) {
        const rowA = ri * ringCount, rowB = (ri + 1) * ringCount;
        for (let j = 0; j < ringCount; j++) {
          const nj = (j + 1) % ringCount;
          indices.push(rowA + j, rowB + j, rowA + nj, rowB + j, rowB + nj, rowA + nj);
        }
      }
      const botCenterIdx = positions.length / 3;
      positions.push(0, -hy, 0);
      const botStart = positions.length / 3;
      for (let j = 0; j < ringCount; j++) {
        positions.push(positions[j * 3], positions[j * 3 + 1], positions[j * 3 + 2]);
      }
      for (let j = 0; j < ringCount; j++) {
        indices.push(botCenterIdx, botStart + j, botStart + ((j + 1) % ringCount));
      }
      // Double-walled inner cavity so top of basin is OPEN & hollow!
      const wallT = 0.14;
      const inStart = positions.length / 3;
      for (let ri = 0; ri < rings.length; ri++) {
        const src = rings[ri];
        const iy = ri === 0 ? -hy + wallT : THREE.MathUtils.lerp(-hy + wallT, hy, (src.y + hy) / height);
        const ihx = Math.max(0.2, src.hx - wallT);
        const ihz = Math.max(0.2, src.hz - wallT);
        const cr = Math.min(Math.max(0.08, src.r - wallT * 0.55), ihx * 0.92, ihz * 0.92);
        const ix = Math.max(0.01, ihx - cr);
        const iz = Math.max(0.01, ihz - cr);
        const corners: [number, number, number][] = [
          [ix, iz, 0],
          [-ix, iz, Math.PI * 0.5],
          [-ix, -iz, Math.PI],
          [ix, -iz, Math.PI * 1.5],
        ];
        for (const [cx, cz, startAng] of corners) {
          for (let s = 0; s < segPerCorner; s++) {
            const a = startAng + (s / (segPerCorner - 1)) * (Math.PI * 0.5);
            positions.push(cx + Math.cos(a) * cr, iy, cz + Math.sin(a) * cr);
          }
        }
      }
      for (let ri = 0; ri < rings.length - 1; ri++) {
        const rowA = inStart + ri * ringCount, rowB = inStart + (ri + 1) * ringCount;
        for (let j = 0; j < ringCount; j++) {
          const nj = (j + 1) % ringCount;
          indices.push(rowA + j, rowA + nj, rowB + j, rowB + j, rowA + nj, rowB + nj);
        }
      }
      // Inner cavity floor (+Y normal)
      const inFloorC = positions.length / 3;
      positions.push(0, -hy + wallT, 0);
      const inFloorR = positions.length / 3;
      for (let j = 0; j < ringCount; j++) {
        const src = (inStart + j) * 3;
        positions.push(positions[src], positions[src + 1], positions[src + 2]);
      }
      for (let j = 0; j < ringCount; j++) {
        indices.push(inFloorC, inFloorR + ((j + 1) % ringCount), inFloorR + j);
      }
      // Open annular top rim lip bridging outer mouth to inner cavity
      const outTop = (rings.length - 1) * ringCount;
      const inTop = inStart + (rings.length - 1) * ringCount;
      const rimO = positions.length / 3;
      for (let j = 0; j < ringCount; j++) {
        const src = (outTop + j) * 3;
        positions.push(positions[src], positions[src + 1], positions[src + 2]);
      }
      const rimI = positions.length / 3;
      for (let j = 0; j < ringCount; j++) {
        const src = (inTop + j) * 3;
        positions.push(positions[src], positions[src + 1], positions[src + 2]);
      }
      for (let j = 0; j < ringCount; j++) {
        const nj = (j + 1) % ringCount;
        indices.push(rimO + j, rimI + j, rimO + nj, rimO + nj, rimI + j, rimI + nj);
      }
      const trapGeo = new THREE.BufferGeometry();
      trapGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      trapGeo.setIndex(indices);
      trapGeo.computeVertexNormals();
      addMesh(trapGeo, '#f4f2ec', { pos: [0, 0.84, 0], roughness: 0.34, metalness: 0.04, edgeThresh: 42 });

      const makeRoundedPad = (w: number, d: number, h: number, rad: number) => {
        const hw = w / 2, hd = d / 2, rr = Math.min(rad, hw * 0.45, hd * 0.45);
        const s = new THREE.Shape();
        s.moveTo(-hw + rr, -hd);
        s.lineTo(hw - rr, -hd);
        s.absarc(hw - rr, -hd + rr, rr, -Math.PI / 2, 0, false);
        s.lineTo(hw, hd - rr);
        s.absarc(hw - rr, hd - rr, rr, 0, Math.PI / 2, false);
        s.lineTo(-hw + rr, hd);
        s.absarc(-hw + rr, hd - rr, rr, Math.PI / 2, Math.PI, false);
        s.lineTo(-hw, -hd + rr);
        s.absarc(-hw + rr, -hd + rr, rr, Math.PI, Math.PI * 1.5, false);
        const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSegments: 3, bevelSize: 0.03, bevelThickness: 0.02, curveSegments: 12 });
        g.rotateX(-Math.PI / 2);
        g.center();
        return g;
      };
      const makeHollowRoundedCollar = (ow: number, od: number, iw: number, id: number, h: number, rad: number) => {
        const ohw = ow / 2, ohd = od / 2, r = Math.min(rad, ohw * 0.3, ohd * 0.3);
        const s = new THREE.Shape();
        s.moveTo(-ohw + r, -ohd); s.lineTo(ohw - r, -ohd);
        s.absarc(ohw - r, -ohd + r, r, -Math.PI / 2, 0, false);
        s.lineTo(ohw, ohd - r);
        s.absarc(ohw - r, ohd - r, r, 0, Math.PI / 2, false);
        s.lineTo(-ohw + r, ohd);
        s.absarc(-ohw + r, ohd - r, r, Math.PI / 2, Math.PI, false);
        s.lineTo(-ohw, -ohd + r);
        s.absarc(-ohw + r, -ohd + r, r, Math.PI, Math.PI * 1.5, false);
        const ihw = iw / 2, ihd = id / 2, ir = Math.min(rad * 0.78, ihw * 0.3, ihd * 0.3);
        const hole = new THREE.Path();
        hole.moveTo(-ihw + ir, -ihd); hole.lineTo(ihw - ir, -ihd);
        hole.absarc(ihw - ir, -ihd + ir, ir, -Math.PI / 2, 0, false);
        hole.lineTo(ihw, ihd - ir);
        hole.absarc(ihw - ir, ihd - ir, ir, 0, Math.PI / 2, false);
        hole.lineTo(-ihw + ir, ihd);
        hole.absarc(-ihw + ir, ihd - ir, ir, Math.PI / 2, Math.PI, false);
        hole.lineTo(-ihw, -ihd + ir);
        hole.absarc(-ihw + ir, -ihd + ir, ir, Math.PI, Math.PI * 1.5, false);
        s.holes.push(hole);
        const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.02, bevelThickness: 0.015, curveSegments: 12 });
        g.rotateX(-Math.PI / 2);
        g.center();
        return g;
      };
      // Open hollow top molded FRP stiffening flange collar (lets you look straight inside!)
      addMesh(makeHollowRoundedCollar(5.42, 4.22, 4.86, 3.66, 0.14, 0.36), '#e6e4dc', { pos: [0, 1.62, 0], roughness: 0.4, metalness: 0.05, edgeThresh: 42 });
      // Bottom rounded flange seam pad
      addMesh(makeRoundedPad(3.38, 2.18, 0.06, 0.34), '#e6e4dc', { pos: [0, 0.04, 0], roughness: 0.42, metalness: 0.05, edgeThresh: 42 });
      // Translucent cooled water pool resting INSIDE the open hollow cavity
      addMesh(makeRoundedPad(4.15, 2.95, 0.05, 0.3), '#0284c7', { pos: [0, 1.02, 0], transparent: true, opacity: 0.65, roughness: 0.1, edgeThresh: 60 });
      // Knockdown perimeter flange bolt holes, EPDM grommets, washers & SS316 hex bolts around top collar lip
      const basinCollarBolts: { pos: [number, number, number]; normal: [number, number, number]; scale?: number }[] = [];
      for (let i = -3; i <= 3; i++) {
        basinCollarBolts.push({ pos: [i * 0.68, 1.62, 2.13], normal: [0, 0, 1], scale: 0.9 });
        basinCollarBolts.push({ pos: [i * 0.68, 1.62, -2.13], normal: [0, 0, -1], scale: 0.9 });
        basinCollarBolts.push({ pos: [i * 0.68, 1.7, 1.98], normal: [0, 1, 0], scale: 0.8 });
        basinCollarBolts.push({ pos: [i * 0.68, 1.7, -1.98], normal: [0, 1, 0], scale: 0.8 });
      }
      for (let j = -2; j <= 2; j++) {
        basinCollarBolts.push({ pos: [2.73, 1.62, j * 0.72], normal: [1, 0, 0], scale: 0.9 });
        basinCollarBolts.push({ pos: [-2.73, 1.62, j * 0.72], normal: [-1, 0, 0], scale: 0.9 });
        basinCollarBolts.push({ pos: [2.58, 1.7, j * 0.72], normal: [0, 1, 0], scale: 0.8 });
        basinCollarBolts.push({ pos: [-2.58, 1.7, j * 0.72], normal: [0, 1, 0], scale: 0.8 });
      }
      addKdBoltCluster(basinCollarBolts, 0.068);
      break;
    }
    case 'suction': {
      addMesh(new THREE.BoxGeometry(2.1, 1.65, 2.8), '#94a3b8', { pos: [-0.8, 0.82, 0], metalness: 0.82, roughness: 0.26 });
      // Mesh strainer front face bars
      for (let i = -3; i <= 3; i++) {
        addMesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), '#334155', { pos: [-1.9, 0.82, i * 0.35], metalness: 0.85 });
      }
      // Hollow thick-walled outlet pipe DN400
      addHollowPipe({ outerR: 0.56, innerR: 0.44, length: 2.5, color: '#64748b', pos: [1.3, 0.82, 0], rot: [0, 0, Math.PI / 2], metalness: 0.82 });
      // Detailed ANSI B16.5 RF weld-neck outlet flange — real hollow bore!
      addDetailedFlange({ pos: [2.52, 0.82, 0], axis: 'x', dir: 1, pipeR: 0.56, innerR: 0.44, flangeR: 0.88, thick: 0.14, boltCount: 12, openBore: true });
      // Butterfly valve & mated wafer flanges
      addMesh(createHollowRingGeo(0.68, 0.68, 0.44, 0.32, 32), '#0f172a', { pos: [1.2, 0.82, 0], rot: [0, 0, Math.PI / 2], metalness: 0.7, edgeThresh: 35 });
      addDetailedFlange({ pos: [0.98, 0.82, 0], axis: 'x', dir: 1, pipeR: 0.56, innerR: 0.44, flangeR: 0.82, thick: 0.11, boltCount: 8, openBore: false });
      addDetailedFlange({ pos: [1.42, 0.82, 0], axis: 'x', dir: -1, pipeR: 0.56, innerR: 0.44, flangeR: 0.82, thick: 0.11, boltCount: 8, openBore: false });
      addMesh(new THREE.CylinderGeometry(0.09, 0.09, 0.75, 16), '#475569', { pos: [1.2, 1.6, 0], metalness: 0.8 });
      addMesh(new THREE.TorusGeometry(0.45, 0.06, 12, 28), '#d97706', { pos: [1.2, 1.98, 0], rot: [Math.PI / 2, 0, 0], metalness: 0.45 });
      break;
    }
    case 'valve': {
      addHollowPipe({ outerR: 0.24, innerR: 0.18, length: 3.2, color: '#d97706', pos: [0, 0.9, 0], rot: [0, 0, Math.PI / 2], metalness: 0.55 });
      addDetailedFlange({ pos: [-1.58, 0.9, 0], axis: 'x', dir: -1, pipeR: 0.24, innerR: 0.18, flangeR: 0.42, thick: 0.085, boltCount: 8, openBore: true });
      // Brass valve body + lever + float sphere
      addMesh(new THREE.BoxGeometry(0.55, 0.58, 0.52), '#b45309', { pos: [-0.2, 0.9, 0], metalness: 0.65 });
      addMesh(new THREE.CylinderGeometry(0.04, 0.04, 1.85, 12), '#cbd5e1', { pos: [0.85, 0.75, 0], rot: [0, 0, Math.PI / 2 - 0.18], metalness: 0.85 });
      addMesh(new THREE.SphereGeometry(0.46, 24, 18), '#0ea5e9', { pos: [1.75, 0.58, 0], roughness: 0.2, metalness: 0.45 });
      // Hollow overflow stub
      addHollowPipe({ outerR: 0.3, innerR: 0.23, length: 1.4, color: '#475569', pos: [-0.9, 0.3, 0.85], rot: [Math.PI / 2, 0, 0], metalness: 0.65 });
      break;
    }
    case 'column': {
      // Extruded WF I-Beam profile
      const s = new THREE.Shape();
      const fw = 0.62, fh = 0.09, wh = 0.08, d = 0.62;
      s.moveTo(-fw, -d); s.lineTo(fw, -d); s.lineTo(fw, -d + fh); s.lineTo(wh, -d + fh);
      s.lineTo(wh, d - fh); s.lineTo(fw, d - fh); s.lineTo(fw, d); s.lineTo(-fw, d);
      s.lineTo(-fw, d - fh); s.lineTo(-wh, d - fh); s.lineTo(-wh, -d + fh); s.lineTo(-fw, -d + fh);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 4.4, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      addMesh(geo, primary, { pos: [0, 0.12, 0], roughness: 0.48, metalness: 0.18 });
      // Base plate + 4 anchor bolt holes, washers & hex bolts + column flange splice bolts
      addMesh(new THREE.BoxGeometry(1.75, 0.12, 1.75), '#475569', { pos: [0, 0.06, 0], metalness: 0.85, roughness: 0.28 });
      const colBolts: { pos: [number, number, number]; normal: [number, number, number]; scale?: number }[] = [];
      [[-0.68, -0.68], [0.68, -0.68], [-0.68, 0.68], [0.68, 0.68]].forEach(([bx, bz]) => {
        colBolts.push({ pos: [bx, 0.12, bz], normal: [0, 1, 0], scale: 1.5 });
      });
      // Top & bottom WF flange splice bolt patterns (front & back ±Z flanges)
      [0.72, 1.08, 3.82, 4.18].forEach((by) => {
        [-0.36, 0.36].forEach((bx) => {
          colBolts.push({ pos: [bx, by, 0.62], normal: [0, 0, 1], scale: 0.95 });
          colBolts.push({ pos: [bx, by, -0.62], normal: [0, 0, -1], scale: 0.95 });
        });
      });
      addKdBoltCluster(colBolts, 0.068);
      break;
    }
    case 'bracing': {
      addMesh(new THREE.BoxGeometry(4.6, 0.18, 0.14), primary, { pos: [0, 1.2, 0], rot: [0, 0, 0.56] });
      addMesh(new THREE.BoxGeometry(4.6, 0.18, 0.14), primary, { pos: [0, 1.2, 0.12], rot: [0, 0, -0.56] });
      // Central SS316 gusset plate
      addMesh(new THREE.CylinderGeometry(0.52, 0.52, 0.08, 8), '#cbd5e1', { pos: [0, 1.2, 0.06], rot: [Math.PI / 2, 0, 0], metalness: 0.88, roughness: 0.24 });
      addBoltRing(0.32, 8, [0, 1.2, 0.12], 'z', 0.045);
      break;
    }
    case 'casing': {
      // Corrugated FRP wall via extruded wave shape
      const wave = new THREE.Shape();
      const totalW = 4.8;
      wave.moveTo(-totalW / 2, 0);
      for (let i = 0; i <= 48; i++) {
        const x = -totalW / 2 + (i / 48) * totalW;
        const y = Math.sin((i / 48) * Math.PI * 2 * 8) * 0.12;
        wave.lineTo(x, y);
      }
      for (let i = 48; i >= 0; i--) {
        const x = -totalW / 2 + (i / 48) * totalW;
        const y = Math.sin((i / 48) * Math.PI * 2 * 8) * 0.12 - 0.08;
        wave.lineTo(x, y);
      }
      wave.closePath();
      const panelGeo = new THREE.ExtrudeGeometry(wave, { depth: 3.1, bevelEnabled: false });
      addMesh(panelGeo, '#dbeafe', { pos: [0, 0, -1.55], roughness: 0.38, metalness: 0.12 });
      // Perimeter stiffening ribs
      [-2.2, -0.75, 0.75, 2.2].forEach((rx) => {
        addMesh(new THREE.BoxGeometry(0.14, 0.24, 3.14), '#475569', { pos: [rx, 0.08, 0], metalness: 0.3 });
      });
      // Knockdown panel mounting bolt holes, EPDM grommets, flat washers & SS316 hex bolts
      const casBolts: { pos: [number, number, number]; normal: [number, number, number]; scale?: number }[] = [];
      [-2.2, -0.75, 0.75, 2.2].forEach((rx) => {
        [-1.32, -0.66, 0, 0.66, 1.32].forEach((rz) => {
          casBolts.push({ pos: [rx, 0.2, rz], normal: [0, 1, 0], scale: 0.85 });
        });
      });
      if (partId === 'casing_front') {
        addMesh(new THREE.BoxGeometry(1.1, 0.16, 1.45), '#0369a1', { pos: [-1.1, 0.18, 0.3], roughness: 0.35 });
        // Door perimeter & hinge fasteners
        [-1.6, -1.1, -0.6].forEach((dx) => {
          casBolts.push({ pos: [dx, 0.26, -0.35], normal: [0, 1, 0], scale: 0.68 });
          casBolts.push({ pos: [dx, 0.26, 0.95], normal: [0, 1, 0], scale: 0.68 });
        });
      }
      addKdBoltCluster(casBolts, 0.062);
      break;
    }
    case 'deck': {
      const sh = new THREE.Shape();
      sh.moveTo(-2.5, -2.5); sh.lineTo(2.5, -2.5); sh.lineTo(2.5, 2.5); sh.lineTo(-2.5, 2.5); sh.closePath();
      const hole = new THREE.Path();
      hole.absarc(0, 0, 1.55, 0, Math.PI * 2, true);
      sh.holes.push(hole);
      const dg = new THREE.ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.03 });
      dg.rotateX(Math.PI / 2);
      addMesh(dg, '#64748b', { pos: [0, 0.45, 0], roughness: 0.58 });
      // Curb ring around fan opening
      addMesh(new THREE.TorusGeometry(1.58, 0.09, 12, 48), '#334155', { pos: [0, 0.52, 0], rot: [Math.PI / 2, 0, 0], metalness: 0.5 });
      // 16-bolt circular fan stack mounting flange ring + perimeter deck knockdown seam bolts
      const deckBolts: { pos: [number, number, number]; normal: [number, number, number]; scale?: number }[] = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        deckBolts.push({ pos: [Math.cos(a) * 1.9, 0.48, Math.sin(a) * 1.9], normal: [0, 1, 0], scale: 0.92 });
      }
      for (let i = -3; i <= 3; i++) {
        deckBolts.push({ pos: [i * 0.72, 0.48, 2.3], normal: [0, 1, 0], scale: 0.78 });
        deckBolts.push({ pos: [i * 0.72, 0.48, -2.3], normal: [0, 1, 0], scale: 0.78 });
        if (Math.abs(i) < 3) {
          deckBolts.push({ pos: [2.3, 0.48, i * 0.72], normal: [0, 1, 0], scale: 0.78 });
          deckBolts.push({ pos: [-2.3, 0.48, i * 0.72], normal: [0, 1, 0], scale: 0.78 });
        }
      }
      addKdBoltCluster(deckBolts, 0.068);
      break;
    }
    case 'louver': {
      // Side frame channels
      addMesh(new THREE.BoxGeometry(0.18, 3.1, 0.68), '#334155', { pos: [-1.95, 1.55, 0] });
      addMesh(new THREE.BoxGeometry(0.18, 3.1, 0.68), '#334155', { pos: [1.95, 1.55, 0] });
      // 7 angled chevron blades
      for (let i = 0; i < 7; i++) {
        addMesh(new THREE.BoxGeometry(3.75, 0.06, 0.62), '#1e3a5f', {
          pos: [0, 0.35 + i * 0.4, 0],
          rot: [Math.PI / 4, 0, 0],
          roughness: 0.42,
        });
      }
      break;
    }
    case 'grating': {
      for (let i = -4; i <= 4; i++) {
        addMesh(new THREE.BoxGeometry(4.4, 0.28, 0.08), '#334155', { pos: [0, 0.14, i * 0.48] });
        addMesh(new THREE.BoxGeometry(0.08, 0.18, 4.4), '#475569', { pos: [i * 0.48, 0.18, 0] });
      }
      break;
    }
    case 'fill': {
      // Layered corrugated cross-flute fill block
      for (let i = -4; i <= 4; i++) {
        const s = new THREE.Shape();
        s.moveTo(-2.1, 0);
        for (let k = 0; k <= 24; k++) {
          const x = -2.1 + (k / 24) * 4.2;
          const y = Math.sin((k / 24) * Math.PI * 2 * 6) * 0.1;
          s.lineTo(x, y);
        }
        for (let k = 24; k >= 0; k--) {
          const x = -2.1 + (k / 24) * 4.2;
          const y = Math.sin((k / 24) * Math.PI * 2 * 6) * 0.1 - 0.04;
          s.lineTo(x, y);
        }
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: false });
        addMesh(g, i % 2 === 0 ? primary : '#0369a1', {
          pos: [0, 0.25 + i * 0.28, -1.1],
          rot: [0, 0, i % 2 === 0 ? 0.08 : -0.08],
          roughness: 0.45,
          edgeThresh: 35,
        });
      }
      break;
    }
    case 'drift': {
      // Sinusoidal 3-pass PVC mist eliminator bank
      for (let i = -5; i <= 5; i++) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(i * 0.36, 0, -1.1),
          new THREE.Vector3(i * 0.36 + 0.18, 0.32, -0.45),
          new THREE.Vector3(i * 0.36 - 0.18, 0.65, 0.35),
          new THREE.Vector3(i * 0.36 + 0.1, 1.0, 1.1),
        ]);
        addMesh(new THREE.TubeGeometry(curve, 18, 0.06, 6, false), '#0f766e', { roughness: 0.5 });
      }
      addMesh(new THREE.BoxGeometry(4.2, 0.12, 0.14), '#334155', { pos: [0, 0.06, -1.1] });
      addMesh(new THREE.BoxGeometry(4.2, 0.12, 0.14), '#334155', { pos: [0, 0.98, 1.1] });
      break;
    }
    case 'riser': {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.9, 0, 0),
        new THREE.Vector3(-0.9, 2.8, 0),
        new THREE.Vector3(-0.6, 3.6, 0),
        new THREE.Vector3(0.4, 3.85, 0),
        new THREE.Vector3(1.6, 3.85, 0),
      ]);
      // True hollow thick-walled curved 90-degree riser pipe
      addMesh(createHollowTubeGeo(curve, 0.38, 0.3, 44, 28), '#ea580c', { roughness: 0.32, metalness: 0.35, edgeThresh: 42 });
      // Bottom ANSI B16.5 RF weld-neck flange — real open bore!
      addDetailedFlange({ pos: [-0.9, 0.02, 0], axis: 'y', dir: -1, pipeR: 0.38, innerR: 0.3, flangeR: 0.66, thick: 0.12, boltCount: 12, openBore: true });
      // Intermediate mated bolted RF coupling flange above bellows
      addDetailedFlange({ pos: [-0.9, 2.15, 0], axis: 'y', dir: 1, pipeR: 0.38, innerR: 0.3, flangeR: 0.64, thick: 0.1, boltCount: 12, mated: true });
      // Top outlet ANSI B16.5 RF weld-neck flange — real open bore!
      addDetailedFlange({ pos: [1.62, 3.85, 0], axis: 'x', dir: 1, pipeR: 0.38, innerR: 0.3, flangeR: 0.66, thick: 0.12, boltCount: 12, openBore: true });
      // EPDM bellows expansion joint
      addMesh(new THREE.TorusGeometry(0.46, 0.12, 12, 24), '#1e293b', { pos: [-0.9, 1.45, 0], rot: [Math.PI / 2, 0, 0], roughness: 0.8 });
      break;
    }
    case 'header': {
      // Hollow thick-walled main header manifold pipe
      addHollowPipe({ outerR: 0.32, innerR: 0.25, length: 4.8, color: '#ea580c', pos: [0, 0.8, 0], rot: [0, 0, Math.PI / 2], roughness: 0.32, metalness: 0.35 });
      // Main left (-X) inlet ANSI B16.5 RF weld-neck flange — real open bore!
      addDetailedFlange({ pos: [-2.4, 0.8, 0], axis: 'x', dir: -1, pipeR: 0.32, innerR: 0.25, flangeR: 0.56, thick: 0.11, boltCount: 12, openBore: true });
      // Main right (+X) bolted blind end flange
      addDetailedFlange({ pos: [2.4, 0.8, 0], axis: 'x', dir: 1, pipeR: 0.32, innerR: 0.25, flangeR: 0.56, thick: 0.11, boltCount: 12, blind: true });
      // 4 hollow branch laterals with dual RF end flanges
      [-1.6, -0.55, 0.55, 1.6].forEach((lx) => {
        addHollowPipe({ outerR: 0.14, innerR: 0.108, length: 3.4, color: '#f97316', pos: [lx, 0.62, 0], rot: [Math.PI / 2, 0, 0], roughness: 0.34, metalness: 0.3, segs: 24 });
        addDetailedFlange({ pos: [lx, 0.62, -1.7], axis: 'z', dir: -1, pipeR: 0.14, innerR: 0.108, flangeR: 0.27, thick: 0.06, boltCount: 6, openBore: true });
        addDetailedFlange({ pos: [lx, 0.62, 1.7], axis: 'z', dir: 1, pipeR: 0.14, innerR: 0.108, flangeR: 0.27, thick: 0.06, boltCount: 6, blind: true });
      });
      break;
    }
    case 'nozzle': {
      // Hex inlet nut
      addMesh(new THREE.CylinderGeometry(0.72, 0.72, 0.45, 6), '#d97706', { pos: [0, 2.1, 0], roughness: 0.3 });
      // Threaded shank
      addMesh(new THREE.CylinderGeometry(0.52, 0.52, 0.55, 24), '#b45309', { pos: [0, 2.55, 0], roughness: 0.35 });
      // Whirl-jet chamber body
      const pts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.45, 0.0),
        new THREE.Vector2(0.85, 0.35),
        new THREE.Vector2(0.95, 1.05),
        new THREE.Vector2(0.55, 1.88),
        new THREE.Vector2(0.0, 1.88),
      ];
      addMesh(new THREE.LatheGeometry(pts, 32), '#fbbf24', { pos: [0, 0.02, 0], roughness: 0.28 });
      // Wide-angle spray ring collar
      addMesh(new THREE.TorusGeometry(0.58, 0.09, 12, 28), '#0f172a', { pos: [0, 0.06, 0], rot: [Math.PI / 2, 0, 0], roughness: 0.6 });
      break;
    }
    case 'stack': {
      const pts = [
        new THREE.Vector2(2.45, 0),
        new THREE.Vector2(2.15, 0.35),
        new THREE.Vector2(2.02, 0.85),
        new THREE.Vector2(2.12, 1.5),
        new THREE.Vector2(2.38, 2.25),
        new THREE.Vector2(2.52, 2.55),
        new THREE.Vector2(2.36, 2.55),
        new THREE.Vector2(2.22, 2.25),
        new THREE.Vector2(1.98, 1.5),
        new THREE.Vector2(1.88, 0.85),
        new THREE.Vector2(2.0, 0.35),
        new THREE.Vector2(2.28, 0),
      ];
      addMesh(new THREE.LatheGeometry(pts, 48), '#e2e8f0', { roughness: 0.3, metalness: 0.12 });
      [0.85, 1.72, 2.48].forEach((y, i) => {
        const rr = i === 0 ? 2.08 : i === 1 ? 2.24 : 2.5;
        addMesh(new THREE.TorusGeometry(rr, 0.055, 8, 48), '#475569', { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], metalness: 0.55 });
      });
      // Molded horizontal base mounting flange ring seated at y = 0
      addMesh(createHollowRingGeo(2.74, 2.74, 2.28, 0.1, 48), '#cbd5e1', { pos: [0, 0.05, 0], roughness: 0.35, metalness: 0.15, edgeThresh: 42 });
      const stackBolts: { pos: [number, number, number]; normal: [number, number, number]; scale?: number }[] = [];
      // 24× radial deck anchor bolts around base flange
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        stackBolts.push({ pos: [Math.cos(a) * 2.58, 0.1, Math.sin(a) * 2.58], normal: [0, 1, 0], scale: 0.92 });
      }
      // 4 vertical knockdown quadrant seam flanges (45°, 135°, 225°, 315°) with double-sided hex bolts
      const seamPts = [
        { r: 2.22, y: 0.25 },
        { r: 2.05, y: 0.65 },
        { r: 2.06, y: 1.05 },
        { r: 2.16, y: 1.5 },
        { r: 2.29, y: 1.95 },
        { r: 2.45, y: 2.38 },
      ];
      [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].forEach((ang) => {
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const tx = -sa, tz = ca;
        seamPts.forEach((pt, idx) => {
          const ribR = pt.r + 0.06;
          if (idx < seamPts.length - 1) {
            const nxt = seamPts[idx + 1];
            const dy = nxt.y - pt.y;
            const dr = nxt.r - pt.r;
            const segL = Math.hypot(dy, dr) + 0.06;
            const midR = (pt.r + nxt.r) * 0.5 + 0.07;
            const midY = (pt.y + nxt.y) * 0.5;
            const tilt = Math.atan2(dr, dy);
            addMesh(new THREE.BoxGeometry(0.18, segL, 0.11), '#cbd5e1', {
              pos: [ca * midR, midY, sa * midR],
              rot: [0, -ang, -tilt],
              roughness: 0.34,
              metalness: 0.16,
            });
          }
          stackBolts.push({ pos: [ca * (ribR + 0.05) + tx * 0.058, pt.y, sa * (ribR + 0.05) + tz * 0.058], normal: [tx, 0, tz], scale: 0.85 });
          stackBolts.push({ pos: [ca * (ribR + 0.05) - tx * 0.058, pt.y, sa * (ribR + 0.05) - tz * 0.058], normal: [-tx, 0, -tz], scale: 0.85 });
        });
      });
      addKdBoltCluster(stackBolts, 0.068);
      break;
    }
    case 'hub': {
      // Complete Fan Hub + Gearbox Output Shaft Mechanical Connection Assembly
      // 1. Stationary gearbox top bearing tower & bolted oil-seal cap (bottom reference)
      addMesh(new THREE.CylinderGeometry(0.68, 0.82, 0.34, 32), '#334155', { pos: [0, -0.58, 0], metalness: 0.58, roughness: 0.44, edgeThresh: 40 });
      addMesh(new THREE.CylinderGeometry(0.56, 0.62, 0.12, 32), '#1e293b', { pos: [0, -0.35, 0], metalness: 0.78, roughness: 0.3, edgeThresh: 40 });
      addBoltRing(0.49, 8, [0, -0.28, 0], 'y', 0.036);
      addMesh(new THREE.CylinderGeometry(0.32, 0.35, 0.09, 28), '#0f172a', { pos: [0, -0.26, 0], metalness: 0.35, roughness: 0.68, edgeThresh: 45 });

      // 2. Vertical machined alloy-steel gearbox output shaft + parallel steel key
      addMesh(new THREE.CylinderGeometry(0.24, 0.24, 1.38, 32), '#d1d9e0', { pos: [0, 0.46, 0], metalness: 0.94, roughness: 0.15, edgeThresh: 45 });
      addMesh(new THREE.BoxGeometry(0.085, 0.86, 0.09), '#f8fafc', { pos: [0, 0.56, 0.22], metalness: 0.9, roughness: 0.22 });

      // 3. Conical Taper-Lock Bushing + machined center hub boss (shows locking fit onto shaft!)
      addMesh(createHollowRingGeo(0.54, 0.42, 0.245, 0.46, 32), '#64748b', { pos: [0, 0.48, 0], metalness: 0.86, roughness: 0.24, edgeThresh: 40 });
      addBoltRing(0.42, 3, [0, 0.74, 0], 'y', 0.042); // Taper-lock jacking hex screws

      // 4. Wide thin FRP air-guiding seal disk mounted underneath hub flange
      addMesh(createHollowRingGeo(1.72, 1.72, 0.34, 0.06, 40), '#f1f5f9', { pos: [0, 0.04, 0], metalness: 0.08, roughness: 0.36, edgeThresh: 42 });

      // 5. Hot-dip galvanized spool hub (bottom plate, central sleeve, top plate & 6 radial gussets)
      addMesh(createHollowRingGeo(1.26, 1.26, 0.44, 0.11, 36), '#94a3b8', { pos: [0, 0.16, 0], metalness: 0.8, roughness: 0.28, edgeThresh: 40 });
      addMesh(createHollowRingGeo(0.68, 0.68, 0.42, 0.58, 32), '#475569', { pos: [0, 0.48, 0], metalness: 0.78, roughness: 0.3, edgeThresh: 40 });
      addMesh(createHollowRingGeo(1.2, 1.2, 0.44, 0.11, 36), '#94a3b8', { pos: [0, 0.8, 0], metalness: 0.8, roughness: 0.28, edgeThresh: 40 });
      // Top axial retaining cap plate & center lock bolt sealing hub onto gearbox shaft
      addMesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 28), '#334155', { pos: [0, 1.06, 0], metalness: 0.85, roughness: 0.24, edgeThresh: 40 });
      addMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 6), '#f8fafc', { pos: [0, 1.15, 0], metalness: 0.94, roughness: 0.16, edgeThresh: 40 });
      addBoltRing(0.92, 12, [0, 0.88, 0], 'y', 0.048);

      // 6. Radial stiffening gussets + 6 split U-bolt blade clamping saddles + pitch rings
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const cosA = Math.cos(a), sinA = Math.sin(a);
        // Inner radial web gusset
        addMesh(new THREE.BoxGeometry(0.56, 0.52, 0.08), '#64748b', {
          pos: [cosA * 0.88, 0.48, sinA * 0.88],
          rot: [0, -a, 0],
          metalness: 0.78,
          roughness: 0.32,
        });
        // Split saddle socket + outer clamp cap
        addMesh(new THREE.CylinderGeometry(0.26, 0.26, 0.56, 20), '#334155', {
          pos: [cosA * 1.24, 0.48, sinA * 1.24],
          rot: [0, -a, Math.PI / 2],
          metalness: 0.82,
          roughness: 0.3,
          edgeThresh: 40,
        });
        // Amber pitch-index degree collar on every socket mouth
        addMesh(createHollowRingGeo(0.3, 0.3, 0.23, 0.06, 20), '#f59e0b', {
          pos: [cosA * 1.5, 0.48, sinA * 1.5],
          rot: [0, -a, Math.PI / 2],
          metalness: 0.35,
          roughness: 0.38,
          edgeThresh: 42,
        });
        // Twin U-bolt clamping straps + top nuts
        [-0.14, 0.14].forEach((off) => {
          addMesh(new THREE.TorusGeometry(0.285, 0.028, 8, 18, Math.PI), '#dbe2e8', {
            pos: [cosA * (1.24 + off), 0.48, sinA * (1.24 + off)],
            rot: [0, -a + Math.PI / 2, 0],
            metalness: 0.92,
            roughness: 0.18,
            edgeThresh: 55,
          });
        });
      }

      // 7. Show 2 opposing blade root shanks seated inside clamps (one slightly pulled out to illustrate assembly!)
      [0, Math.PI].forEach((ang, idx) => {
        const pull = idx === 1 ? 0.32 : 0.0;
        const r = 1.62 + pull;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        addMesh(new THREE.CylinderGeometry(0.21, 0.21, 0.72, 24), '#475569', {
          pos: [ca * r, 0.48, sa * r],
          rot: [0, -ang, Math.PI / 2],
          metalness: 0.88,
          roughness: 0.24,
          edgeThresh: 42,
        });
        // Retention shoulder lip preventing pull-out
        addMesh(new THREE.CylinderGeometry(0.25, 0.25, 0.08, 24), '#cbd5e1', {
          pos: [ca * (r - 0.32), 0.48, sa * (r - 0.32)],
          rot: [0, -ang, Math.PI / 2],
          metalness: 0.92,
          roughness: 0.2,
          edgeThresh: 40,
        });
        // Short flared airfoil neck stub showing blade orientation
        addMesh(new THREE.BoxGeometry(0.46, 0.14, 0.42), '#0369a1', {
          pos: [ca * (r + 0.56), 0.48, sa * (r + 0.56)],
          rot: [0.38, -ang, 0],
          roughness: 0.26,
          metalness: 0.18,
        });
      });

      // 8. Semi-transparent aerodynamic FRP nose cone lifted slightly above cap to reveal inner bolt & shaft!
      addMesh(new THREE.SphereGeometry(1.06, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), '#e2e8f0', {
        pos: [0, 1.38, 0],
        metalness: 0.12,
        roughness: 0.28,
        transparent: true,
        opacity: 0.42,
        edgeThresh: 45,
      });
      break;
    }
    case 'blade': {
      // Complete Axial Cooling Tower Fan Blade Assembly (Root Shank + Pitch Clamp + Airfoil + Erosion Tape)
      // 1. Reference translucent hub clamp socket (shows exact clamping interface!)
      addMesh(createHollowRingGeo(0.42, 0.42, 0.29, 0.52, 24), '#64748b', {
        pos: [-2.42, 0.5, 0],
        rot: [0, 0, Math.PI / 2],
        metalness: 0.65,
        roughness: 0.4,
        transparent: true,
        opacity: 0.42,
        edgeThresh: 40,
      });
      // Twin U-bolt clamp straps around hub socket
      [-2.54, -2.28].forEach((ux) => {
        addMesh(new THREE.TorusGeometry(0.445, 0.032, 8, 20, Math.PI), '#cbd5e1', {
          pos: [ux, 0.5, 0],
          rot: [0, Math.PI / 2, 0],
          metalness: 0.92,
          roughness: 0.18,
          edgeThresh: 50,
        });
      });

      // 2. Machined steel mounting shank + anti-pullout retention shoulder lip
      addMesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 28), '#e2e8f0', { pos: [-2.74, 0.5, 0], rot: [0, 0, Math.PI / 2], metalness: 0.94, roughness: 0.16, edgeThresh: 40 });
      addMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.92, 28), '#475569', { pos: [-2.24, 0.5, 0], rot: [0, 0, Math.PI / 2], metalness: 0.88, roughness: 0.24, edgeThresh: 42 });
      // Retention grooves along shank grip zone
      [-2.48, -2.32, -2.16].forEach((gx) => {
        addMesh(new THREE.TorusGeometry(0.242, 0.015, 6, 24), '#1e293b', { pos: [gx, 0.5, 0], rot: [0, Math.PI / 2, 0], metalness: 0.8, roughness: 0.35, edgeThresh: 60 });
      });

      // 3. Two-piece split pitch-clamp collar + 4× SS316 socket bolts + amber pitch degree ring
      addMesh(new THREE.CylinderGeometry(0.36, 0.36, 0.2, 28), '#cbd5e1', { pos: [-1.82, 0.5, 0], rot: [0, 0, Math.PI / 2], metalness: 0.9, roughness: 0.22, edgeThresh: 40 });
      addMesh(createHollowRingGeo(0.39, 0.39, 0.26, 0.075, 28), '#f59e0b', { pos: [-1.7, 0.5, 0], rot: [0, 0, Math.PI / 2], metalness: 0.32, roughness: 0.36, edgeThresh: 42 });
      // Clamping ears + hex bolts across split collar
      [-0.36, 0.36].forEach((oz) => {
        addMesh(new THREE.BoxGeometry(0.18, 0.18, 0.14), '#94a3b8', { pos: [-1.82, 0.5, oz], metalness: 0.86, roughness: 0.26 });
        addMesh(new THREE.CylinderGeometry(0.042, 0.042, 0.26, 6), '#f8fafc', { pos: [-1.82, 0.5, oz], metalness: 0.94, roughness: 0.16, edgeThresh: 40 });
      });

      // 4. High-resolution hollow-molded cambered twisted FRP airfoil loft + sealed root/tip end-caps
      const stations = 28;
      const prof = 20;
      const posArr: number[] = [];
      const idxArr: number[] = [];

      const evalAirfoil = (t: number, ang: number) => {
        const x = -1.66 + t * 4.42;
        const chord = 0.86 - 0.36 * t + Math.sin(t * Math.PI) * 0.28;
        const twist = THREE.MathUtils.degToRad(26 * (1 - t * 0.68));
        const th = (0.19 - 0.1 * t) * chord;
        // NACA-style rounded leading edge (+Z) & tapered trailing edge (-Z) with subtle camber
        const u = Math.cos(ang); // +1 = LE, -1 = TE
        const s = Math.sin(ang);
        const cz = u * chord * 0.5;
        const camber = (1 - u * u) * chord * (0.048 - 0.015 * t);
        const thicknessFactor = s * Math.pow(Math.max(0.08, (1 - u) * 0.5), 0.35) * Math.pow(Math.max(0.05, (1 + u) * 0.5), 0.05);
        const cy = camber + thicknessFactor * th * 0.62;
        return [x, 0.5 + cy * Math.cos(twist) - cz * Math.sin(twist), cy * Math.sin(twist) + cz * Math.cos(twist)] as const;
      };

      for (let i = 0; i <= stations; i++) {
        const t = i / stations;
        for (let j = 0; j < prof; j++) {
          const ang = (j / prof) * Math.PI * 2;
          const [px, py, pz] = evalAirfoil(t, ang);
          posArr.push(px, py, pz);
        }
      }
      for (let i = 0; i < stations; i++) {
        for (let j = 0; j < prof; j++) {
          const nj = (j + 1) % prof;
          const a = i * prof + j, b = (i + 1) * prof + j, c = (i + 1) * prof + nj, d = i * prof + nj;
          idxArr.push(a, b, d, b, c, d);
        }
      }
      // Close root & tip end caps cleanly
      const rootCenterIdx = posArr.length / 3;
      posArr.push(-1.66, 0.5, 0);
      const tipCenterIdx = rootCenterIdx + 1;
      posArr.push(2.76, 0.5, 0);
      for (let j = 0; j < prof; j++) {
        const nj = (j + 1) % prof;
        idxArr.push(rootCenterIdx, nj, j);
        const ts = stations * prof;
        idxArr.push(tipCenterIdx, ts + j, ts + nj);
      }
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
      bg.setIndex(idxArr);
      bg.computeVertexNormals();
      addMesh(bg, '#0284c7', { roughness: 0.24, metalness: 0.16, edgeThresh: 42 });

      // 5. Flared FRP neck transition boot linking circular collar to airfoil root
      addMesh(new THREE.CylinderGeometry(0.28, 0.34, 0.36, 24), '#0369a1', {
        pos: [-1.56, 0.5, 0],
        rot: [0, 0, Math.PI / 2],
        roughness: 0.28,
        metalness: 0.18,
        edgeThresh: 42,
      });

      // 6. Polyurethane leading-edge erosion protection strip (gloss dark charcoal)
      for (let i = 9; i < stations; i++) {
        const tMid = (i + 0.5) / stations;
        const [ex, ey, ez] = evalAirfoil(tMid, 0);
        const [nx, ny, nz] = evalAirfoil(Math.min(1, tMid + 0.04), 0);
        const segLen = Math.hypot(nx - ex, ny - ey, nz - ez) * 1.15;
        addMesh(new THREE.BoxGeometry(segLen, 0.045, 0.075), '#0f172a', {
          pos: [ex, ey, ez + 0.02],
          rot: [0.22, -Math.atan2(nz - ez, nx - ex), Math.atan2(ny - ey, nx - ex)],
          roughness: 0.2,
          metalness: 0.15,
        });
      }
      // Red/orange high-visibility tip-clearance warning band near outer blade tip
      const [tx, ty, tz] = evalAirfoil(0.92, 0.2);
      addMesh(new THREE.BoxGeometry(0.18, 0.095, 0.58), '#ea580c', {
        pos: [tx, 0.5 + (ty - 0.5) * 0.15, tz * 0.08],
        rot: [THREE.MathUtils.degToRad(26 * (1 - 0.92 * 0.68)), 0, 0],
        roughness: 0.34,
        metalness: 0.1,
      });
      break;
    }
    case 'gearbox': {
      // Right-angle spiral bevel cooling tower gearbox (AGMA 6010 / CTI STD-111)
      const makeRoundedRectShape = (w: number, d: number, r: number) => {
        const s = new THREE.Shape();
        const hw = w / 2, hd = d / 2;
        s.moveTo(-hw + r, -hd);
        s.lineTo(hw - r, -hd);
        s.quadraticCurveTo(hw, -hd, hw, -hd + r);
        s.lineTo(hw, hd - r);
        s.quadraticCurveTo(hw, hd, hw - r, hd);
        s.lineTo(-hw + r, hd);
        s.quadraticCurveTo(-hw, hd, -hw, hd - r);
        s.lineTo(-hw, -hd + r);
        s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
        return s;
      };
      const addExtrudeBox = (w: number, d: number, h: number, r: number, color: string, yBot: number, opts?: { roughness?: number; metalness?: number; bevel?: number }) => {
        const bv = opts?.bevel ?? 0.04;
        const geo = new THREE.ExtrudeGeometry(makeRoundedRectShape(w, d, r), {
          depth: Math.max(0.02, h - bv * 2),
          bevelEnabled: true,
          bevelThickness: bv,
          bevelSize: bv,
          bevelSegments: 2,
          curveSegments: 10,
        });
        geo.rotateX(-Math.PI / 2);
        geo.translate(0, yBot + bv, 0);
        geo.computeVertexNormals();
        return addMesh(geo, color, { roughness: opts?.roughness ?? 0.56, metalness: opts?.metalness ?? 0.48, edgeThresh: 32 });
      };

      // 1. Machined baseplate & 4 gusseted mounting feet with SS316 anchor bolts
      addExtrudeBox(2.58, 2.18, 0.16, 0.14, '#1e293b', 0, { roughness: 0.44, metalness: 0.72, bevel: 0.025 });
      const footCoords: [number, number][] = [[-1.02, -0.84], [1.02, -0.84], [-1.02, 0.84], [1.02, 0.84]];
      footCoords.forEach(([fx, fz]) => {
        addMesh(new THREE.CylinderGeometry(0.18, 0.21, 0.05, 18), '#475569', { pos: [fx, 0.185, fz], metalness: 0.82, roughness: 0.28, edgeThresh: 40 });
        addMesh(new THREE.CylinderGeometry(0.095, 0.095, 0.12, 6), '#cbd5e1', { pos: [fx, 0.26, fz], metalness: 0.92, roughness: 0.18, edgeThresh: 40 });
        // Triangular stiffening gusset behind foot
        addMesh(new THREE.BoxGeometry(0.12, 0.28, 0.28), '#334155', {
          pos: [fx * 0.82, 0.28, fz * 0.78],
          rot: [fz > 0 ? -0.35 : 0.35, 0, fx > 0 ? 0.35 : -0.35],
          metalness: 0.52,
          roughness: 0.54,
        });
      });

      // 2. Lower cast-iron oil sump housing + vertical cooling/stiffening ribs
      addExtrudeBox(1.88, 1.66, 0.66, 0.18, '#3b4754', 0.16, { roughness: 0.58, metalness: 0.46, bevel: 0.045 });
      // Side vertical stiffening ribs along ±Z & -X walls
      [-0.64, -0.32, 0, 0.32, 0.64].forEach((rx) => {
        [-0.86, 0.86].forEach((rz) => {
          addMesh(new THREE.BoxGeometry(0.07, 0.54, 0.1), '#475569', { pos: [rx, 0.49, rz], metalness: 0.5, roughness: 0.54 });
        });
      });
      [-0.52, -0.18, 0.18, 0.52].forEach((rz) => {
        addMesh(new THREE.BoxGeometry(0.1, 0.54, 0.07), '#475569', { pos: [-0.97, 0.49, rz], metalness: 0.5, roughness: 0.54 });
      });

      // 3. Bolted horizontal split-line flange + dark gasket + perimeter hex bolts
      addExtrudeBox(2.06, 1.84, 0.07, 0.18, '#475569', 0.82, { roughness: 0.36, metalness: 0.68, bevel: 0.012 });
      addExtrudeBox(2.02, 1.8, 0.02, 0.17, '#0f172a', 0.89, { roughness: 0.88, metalness: 0.05, bevel: 0.004 });
      addExtrudeBox(2.06, 1.84, 0.07, 0.18, '#475569', 0.91, { roughness: 0.36, metalness: 0.68, bevel: 0.012 });
      const splitBoltGeo = track(new THREE.CylinderGeometry(0.042, 0.042, 0.21, 6));
      const splitBoltMat = trackM(new THREE.MeshStandardMaterial({ color: 0xdbe2e8, metalness: 0.92, roughness: 0.2 }));
      const splitPts: [number, number][] = [
        [-0.96, -0.82], [-0.48, -0.86], [0, -0.86], [0.48, -0.86], [0.96, -0.82],
        [-0.96, 0.82], [-0.48, 0.86], [0, 0.86], [0.48, 0.86], [0.96, 0.82],
        [-0.98, -0.4], [-0.98, 0], [-0.98, 0.4],
        [0.98, -0.4], [0.98, 0], [0.98, 0.4],
      ];
      const splitInst = new THREE.InstancedMesh(splitBoltGeo, splitBoltMat, splitPts.length);
      const sd = new THREE.Object3D();
      splitPts.forEach(([bx, bz], i) => {
        sd.position.set(bx, 0.905, bz);
        sd.rotation.set(0, 0, 0);
        sd.updateMatrix();
        splitInst.setMatrixAt(i, sd.matrix);
      });
      splitInst.instanceMatrix.needsUpdate = true;
      group.add(splitInst);

      // 4. Upper cast-iron gear case + horizontal wrap cooling fins
      addExtrudeBox(1.8, 1.58, 0.62, 0.22, '#3b4754', 0.98, { roughness: 0.54, metalness: 0.48, bevel: 0.05 });
      [1.12, 1.26, 1.4].forEach((fy) => {
        addExtrudeBox(1.9, 1.68, 0.045, 0.22, '#4b5968', fy, { roughness: 0.48, metalness: 0.55, bevel: 0.01 });
      });

      // 5. Top stepped spiral-bevel output bearing tower & retainer cap
      addMesh(new THREE.CylinderGeometry(0.68, 0.82, 0.28, 36), '#334155', { pos: [0, 1.73, 0], metalness: 0.6, roughness: 0.42, edgeThresh: 40 });
      addMesh(new THREE.CylinderGeometry(0.58, 0.62, 0.14, 36), '#1e293b', { pos: [0, 1.94, 0], metalness: 0.78, roughness: 0.3, edgeThresh: 40 });
      addBoltRing(0.5, 10, [0, 2.02, 0], 'y', 0.04);
      // Lip seal collar + dust shield ring
      addMesh(new THREE.CylinderGeometry(0.32, 0.36, 0.1, 32), '#0f172a', { pos: [0, 2.05, 0], metalness: 0.4, roughness: 0.65, edgeThresh: 45 });
      // Stepped alloy-steel output shaft with chamfer & parallel key
      addMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 32), '#94a3b8', { pos: [0, 2.18, 0], metalness: 0.92, roughness: 0.18, edgeThresh: 45 });
      addMesh(new THREE.CylinderGeometry(0.2, 0.2, 0.82, 32), '#d1d9e0', { pos: [0, 2.66, 0], metalness: 0.94, roughness: 0.14, edgeThresh: 45 });
      addMesh(new THREE.CylinderGeometry(0.16, 0.2, 0.05, 32), '#e2e8f0', { pos: [0, 3.095, 0], metalness: 0.94, roughness: 0.14, edgeThresh: 45 });
      // Machined shaft keyway + rectangular steel key
      addMesh(new THREE.BoxGeometry(0.08, 0.56, 0.08), '#f1f5f9', { pos: [0, 2.74, 0.19], metalness: 0.9, roughness: 0.22 });
      // Slotted output coupling hub collar (exploded lightly to show key)
      addMesh(createHollowRingGeo(0.42, 0.42, 0.205, 0.16, 32), '#475569', { pos: [0, 2.34, 0], metalness: 0.85, roughness: 0.24, edgeThresh: 40 });
      addBoltRing(0.32, 6, [0, 2.43, 0], 'y', 0.032);

      // 6. Horizontal high-speed input pinion housing (+X face)
      addMesh(new THREE.CylinderGeometry(0.48, 0.56, 0.42, 32), '#334155', { pos: [1.1, 0.88, 0], rot: [0, 0, Math.PI / 2], metalness: 0.6, roughness: 0.42, edgeThresh: 40 });
      addMesh(new THREE.CylinderGeometry(0.58, 0.58, 0.1, 32), '#475569', { pos: [1.32, 0.88, 0], rot: [0, 0, Math.PI / 2], metalness: 0.78, roughness: 0.3, edgeThresh: 40 });
      addBoltRing(0.48, 8, [1.38, 0.88, 0], 'x', 0.038);
      addMesh(new THREE.CylinderGeometry(0.28, 0.32, 0.1, 28), '#0f172a', { pos: [1.41, 0.88, 0], rot: [0, 0, Math.PI / 2], metalness: 0.38, roughness: 0.68, edgeThresh: 45 });
      // Horizontal machined input shaft + key
      addMesh(new THREE.CylinderGeometry(0.18, 0.18, 0.68, 32), '#d1d9e0', { pos: [1.78, 0.88, 0], rot: [0, 0, Math.PI / 2], metalness: 0.94, roughness: 0.14, edgeThresh: 45 });
      addMesh(new THREE.CylinderGeometry(0.18, 0.14, 0.04, 32), '#e2e8f0', { pos: [2.14, 0.88, 0], rot: [0, 0, Math.PI / 2], metalness: 0.94, roughness: 0.14, edgeThresh: 45 });
      addMesh(new THREE.BoxGeometry(0.46, 0.07, 0.07), '#f1f5f9', { pos: [1.84, 1.05, 0], metalness: 0.9, roughness: 0.22 });
      // Input coupling flange hub
      addMesh(createHollowRingGeo(0.36, 0.36, 0.185, 0.12, 28), '#64748b', { pos: [1.56, 0.88, 0], rot: [0, 0, Math.PI / 2], metalness: 0.86, roughness: 0.24, edgeThresh: 40 });
      addBoltRing(0.28, 6, [1.63, 0.88, 0], 'x', 0.028);

      // 7. Lubrication, inspection & lifting hardware
      // Forged top lifting eyebolts on opposite corners
      [[-0.68, 1.62, 0.56], [0.68, 1.62, -0.56]].forEach(([ex, ey, ez]) => {
        addMesh(new THREE.CylinderGeometry(0.08, 0.1, 0.1, 12), '#94a3b8', { pos: [ex, ey, ez], metalness: 0.88, roughness: 0.26, edgeThresh: 40 });
        addMesh(new THREE.TorusGeometry(0.12, 0.036, 10, 20), '#cbd5e1', { pos: [ex, ey + 0.14, ez], rot: [0, Math.PI / 4, 0], metalness: 0.88, roughness: 0.24, edgeThresh: 50 });
      });
      // Oil sight glass gauge (brass bezel + glass lens + amber ISO VG 320 oil behind!)
      addMesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 24), '#ca9a32', { pos: [-0.46, 0.52, 0.9], rot: [Math.PI / 2, 0, 0], metalness: 0.85, roughness: 0.26, edgeThresh: 40 });
      addMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 24), '#f59e0b', { pos: [-0.46, 0.52, 0.95], rot: [Math.PI / 2, 0, 0], metalness: 0.15, roughness: 0.2, edgeThresh: 45 });
      addMesh(new THREE.CylinderGeometry(0.115, 0.115, 0.025, 24), '#e0f2fe', { pos: [-0.46, 0.52, 0.97], rot: [Math.PI / 2, 0, 0], transparent: true, opacity: 0.45, roughness: 0.08, edgeThresh: 50 });
      // Oil breather / filler cap on standpipe
      addMesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 16), '#94a3b8', { pos: [-0.62, 1.72, -0.45], metalness: 0.86, roughness: 0.28, edgeThresh: 45 });
      addMesh(new THREE.CylinderGeometry(0.09, 0.08, 0.09, 16), '#d97706', { pos: [-0.62, 1.88, -0.45], metalness: 0.55, roughness: 0.36, edgeThresh: 40 });
      // Oil drain pipe + hex plug at lower base sump
      addMesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 16), '#64748b', { pos: [-0.46, 0.28, 0.98], rot: [Math.PI / 2, 0, 0], metalness: 0.82, roughness: 0.3, edgeThresh: 45 });
      addMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 6), '#ca9a32', { pos: [-0.46, 0.28, 1.11], rot: [Math.PI / 2, 0, 0], metalness: 0.88, roughness: 0.22, edgeThresh: 40 });
      // Temperature RTD sensor boss on -X face
      addMesh(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 12), '#cbd5e1', { pos: [-1.02, 0.62, 0.35], rot: [0, 0, Math.PI / 2], metalness: 0.9, roughness: 0.22, edgeThresh: 45 });
      addMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 16), '#0284c7', { pos: [-1.14, 0.62, 0.35], rot: [0, 0, Math.PI / 2], metalness: 0.4, roughness: 0.35, edgeThresh: 45 });
      // Riveted anodized nameplate on front (+Z) upper housing with flush backing boss
      addMesh(new THREE.BoxGeometry(0.76, 0.38, 0.06), '#1e293b', { pos: [0.28, 1.26, 0.84], metalness: 0.72, roughness: 0.38 });
      const gbxTex = makeNameplateTex('COOLWORKS GBX', ['MODEL: CW-SB-10:1', 'SF: 2.2 · AGMA 6010', 'OIL: ISO VG 320'], '#0f172a', '#f59e0b');
      const gbxPlateMat = trackM(new THREE.MeshStandardMaterial({ map: gbxTex, metalness: 0.45, roughness: 0.35 }));
      const gbxPlate = new THREE.Mesh(track(new THREE.PlaneGeometry(0.72, 0.34)), gbxPlateMat);
      gbxPlate.position.set(0.28, 1.26, 0.875);
      group.add(gbxPlate);
      break;
    }
    case 'shaft': {
      addMesh(new THREE.CylinderGeometry(0.22, 0.22, 4.4, 24), '#0f172a', { pos: [0, 0.6, 0], rot: [0, 0, Math.PI / 2], roughness: 0.32, metalness: 0.5 });
      [-2.2, 2.2].forEach((sx) => {
        addMesh(new THREE.CylinderGeometry(0.55, 0.55, 0.18, 24), '#cbd5e1', { pos: [sx, 0.6, 0], rot: [0, 0, Math.PI / 2], metalness: 0.9 });
        addBoltRing(0.42, 6, [sx > 0 ? sx + 0.1 : sx - 0.1, 0.6, 0], 'x', 0.045);
      });
      break;
    }
    case 'motor': {
      // TEFC IE3 Inverter-Duty Induction Motor (IEC 60034-1)
      // 1. Structural steel mounting skid (C-channel side rails + crossmembers + anchor slots)
      [-0.78, 0.78].forEach((rz) => {
        addMesh(new THREE.BoxGeometry(2.68, 0.18, 0.26), '#1e293b', { pos: [0, 0.09, rz], metalness: 0.72, roughness: 0.42 });
        addMesh(new THREE.BoxGeometry(2.68, 0.045, 0.34), '#334155', { pos: [0, 0.0225, rz], metalness: 0.76, roughness: 0.38 });
      });
      [-1.08, 0, 1.08].forEach((rx) => {
        addMesh(new THREE.BoxGeometry(0.18, 0.16, 1.32), '#1e293b', { pos: [rx, 0.08, 0], metalness: 0.72, roughness: 0.42 });
      });
      // Cast-iron motor mounting feet + gussets + SS316 anchor bolts
      [-0.76, 0.76].forEach((fz) => {
        addMesh(new THREE.BoxGeometry(1.76, 0.14, 0.36), '#0b4f4a', { pos: [-0.02, 0.25, fz], metalness: 0.56, roughness: 0.38 });
        [-0.64, 0.62].forEach((bx) => {
          addMesh(new THREE.CylinderGeometry(0.08, 0.08, 0.09, 6), '#d1d9e0', { pos: [bx, 0.36, fz + (fz > 0 ? 0.06 : -0.06)], metalness: 0.92, roughness: 0.18, edgeThresh: 40 });
          // Diagonal leg gusset from foot to barrel
          addMesh(new THREE.BoxGeometry(0.14, 0.46, 0.28), '#0d6e66', {
            pos: [bx, 0.48, fz * 0.78],
            rot: [fz > 0 ? -0.32 : 0.32, 0, 0],
            metalness: 0.52,
            roughness: 0.36,
          });
        });
      });

      const cy = 1.18;
      // 2. Main cast-iron stator frame barrel (stepped shoulders)
      const barrelPts = [
        new THREE.Vector2(0.01, -0.98),
        new THREE.Vector2(0.84, -0.98),
        new THREE.Vector2(0.92, -0.9),
        new THREE.Vector2(0.92, 0.9),
        new THREE.Vector2(0.84, 0.98),
        new THREE.Vector2(0.01, 0.98),
      ];
      const barrelGeo = new THREE.LatheGeometry(barrelPts, 36);
      barrelGeo.rotateZ(-Math.PI / 2);
      addMesh(barrelGeo, '#0d6e66', { pos: [0, cy, 0], metalness: 0.52, roughness: 0.34, edgeThresh: 42 });

      // 3. Radial longitudinal cooling fins (skipping top terminal box & bottom mounting feet zones)
      const finCount = 28;
      for (let i = 0; i < finCount; i++) {
        const a = (i / finCount) * Math.PI * 2; // 0=+Y, PI/2=+Z, PI=-Y
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);
        // Clear terminal box crown area and bottom skid clearance
        if (cosA > 0.88) continue;
        if (cosA < -0.68 && Math.abs(sinA) > 0.42) continue;
        addMesh(new THREE.BoxGeometry(1.74, 0.14, 0.045), '#108278', {
          pos: [0, cy + cosA * 0.97, sinA * 0.97],
          rot: [a, 0, 0],
          metalness: 0.48,
          roughness: 0.38,
        });
      }

      // 4. Drive-End (DE, +X) & Non-Drive-End (NDE, -X) bolted domed end-bells
      const deBellPts = [
        new THREE.Vector2(0.28, 0.0),
        new THREE.Vector2(0.42, 0.12),
        new THREE.Vector2(0.76, 0.14),
        new THREE.Vector2(0.95, 0.06),
        new THREE.Vector2(0.95, -0.1),
        new THREE.Vector2(0.84, -0.1),
      ];
      const deBellGeo = new THREE.LatheGeometry(deBellPts, 32);
      deBellGeo.rotateZ(-Math.PI / 2);
      addMesh(deBellGeo, '#0b4f4a', { pos: [1.0, cy, 0], metalness: 0.58, roughness: 0.34, edgeThresh: 42 });
      addBoltRing(0.84, 8, [1.08, cy, 0], 'x', 0.036);

      // Grease nipple fitting on DE bearing housing
      addMesh(new THREE.CylinderGeometry(0.03, 0.035, 0.12, 10), '#ca9a32', { pos: [1.09, cy + 0.36, 0], metalness: 0.88, roughness: 0.22, edgeThresh: 45 });

      // Shaft bearing cap + rubber V-ring slinger seal + stepped alloy-steel drive shaft with parallel key
      addMesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 28), '#1e293b', { pos: [1.19, cy, 0], rot: [0, 0, Math.PI / 2], metalness: 0.72, roughness: 0.32, edgeThresh: 42 });
      addMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 24), '#09090b', { pos: [1.28, cy, 0], rot: [0, 0, Math.PI / 2], metalness: 0.08, roughness: 0.85, edgeThresh: 45 });
      addMesh(new THREE.CylinderGeometry(0.19, 0.19, 0.18, 28), '#94a3b8', { pos: [1.39, cy, 0], rot: [0, 0, Math.PI / 2], metalness: 0.92, roughness: 0.18, edgeThresh: 45 });
      addMesh(new THREE.CylinderGeometry(0.165, 0.165, 0.68, 32), '#d8e0e6', { pos: [1.82, cy, 0], rot: [0, 0, Math.PI / 2], metalness: 0.95, roughness: 0.13, edgeThresh: 45 });
      addMesh(new THREE.CylinderGeometry(0.165, 0.13, 0.04, 32), '#e2e8f0', { pos: [2.18, cy, 0], rot: [0, 0, Math.PI / 2], metalness: 0.95, roughness: 0.13, edgeThresh: 45 });
      // Drive shaft rectangular steel key
      addMesh(new THREE.BoxGeometry(0.5, 0.065, 0.07), '#f8fafc', { pos: [1.88, cy + 0.16, 0], metalness: 0.9, roughness: 0.2 });

      // 5. NDE (-X) Cooling Fan Cowl with recessed dark intake grille & radial guard spokes
      const cowlPts = [
        new THREE.Vector2(0.88, 0.0),
        new THREE.Vector2(0.95, -0.06),
        new THREE.Vector2(0.95, -0.46),
        new THREE.Vector2(0.89, -0.62),
        new THREE.Vector2(0.76, -0.7),
        new THREE.Vector2(0.72, -0.66),
        new THREE.Vector2(0.72, -0.58),
      ];
      const cowlGeo = new THREE.LatheGeometry(cowlPts, 36);
      cowlGeo.rotateZ(-Math.PI / 2);
      addMesh(cowlGeo, '#0b4f4a', { pos: [-0.94, cy, 0], metalness: 0.56, roughness: 0.36, edgeThresh: 42 });
      // Dark interior cavity + subtle internal fan blades visible through rear screen
      addMesh(new THREE.CylinderGeometry(0.72, 0.72, 0.06, 28), '#0f172a', { pos: [-1.42, cy, 0], rot: [0, 0, Math.PI / 2], metalness: 0.15, roughness: 0.92, edgeThresh: 45 });
      for (let b = 0; b < 6; b++) {
        const a = (b / 6) * Math.PI * 2;
        addMesh(new THREE.BoxGeometry(0.05, 0.56, 0.18), '#64748b', {
          pos: [-1.46, cy + Math.cos(a) * 0.34, Math.sin(a) * 0.34],
          rot: [a, 0.35, 0],
          metalness: 0.55,
          roughness: 0.4,
        });
      }
      // Protective concentric wire grille rings & cross-spokes at NDE intake
      [0.24, 0.44, 0.64].forEach((r) => {
        addMesh(new THREE.TorusGeometry(r, 0.018, 6, 32), '#1e293b', { pos: [-1.61, cy, 0], rot: [0, Math.PI / 2, 0], metalness: 0.8, roughness: 0.3, edgeThresh: 60 });
      });
      for (let s = 0; s < 4; s++) {
        addMesh(new THREE.BoxGeometry(0.025, 1.4, 0.032), '#1e293b', { pos: [-1.62, cy, 0], rot: [(s / 4) * Math.PI, 0, 0], metalness: 0.8, roughness: 0.3 });
      }
      addBoltRing(0.86, 6, [-0.95, cy, 0], 'x', 0.032);

      // 6. Top Terminal Box with gasketed bolted lid & dual brass M40 IP66 cable glands
      addMesh(new THREE.BoxGeometry(0.68, 0.24, 0.62), '#0b4f4a', { pos: [0.16, cy + 0.92, 0], metalness: 0.54, roughness: 0.38 });
      addMesh(new THREE.BoxGeometry(0.82, 0.42, 0.76), '#0d6e66', { pos: [0.16, cy + 1.18, 0], metalness: 0.52, roughness: 0.35 });
      addMesh(new THREE.BoxGeometry(0.84, 0.035, 0.78), '#0f172a', { pos: [0.16, cy + 1.405, 0], metalness: 0.08, roughness: 0.88 });
      addMesh(new THREE.BoxGeometry(0.86, 0.08, 0.8), '#0b4f4a', { pos: [0.16, cy + 1.46, 0], metalness: 0.56, roughness: 0.32 });
      [[-0.33, -0.3], [0.33, -0.3], [-0.33, 0.3], [0.33, 0.3]].forEach(([bx, bz]) => {
        addMesh(new THREE.CylinderGeometry(0.036, 0.036, 0.05, 6), '#cbd5e1', { pos: [0.16 + bx, cy + 1.515, bz], metalness: 0.92, roughness: 0.18, edgeThresh: 40 });
      });
      // Dual brass M40 cable glands + rubber boots + auxiliary space heater gland (+Z face)
      [[-0.18, 0.068], [0.14, 0.068], [0.34, 0.042]].forEach(([ox, gr]) => {
        addMesh(new THREE.CylinderGeometry(gr * 1.25, gr * 1.25, 0.08, 6), '#ca9a32', { pos: [0.16 + ox, cy + 1.15, 0.42], rot: [Math.PI / 2, 0, 0], metalness: 0.88, roughness: 0.22, edgeThresh: 40 });
        addMesh(new THREE.CylinderGeometry(gr, gr * 0.82, 0.14, 16), '#18181b', { pos: [0.16 + ox, cy + 1.15, 0.52], rot: [Math.PI / 2, 0, 0], metalness: 0.08, roughness: 0.82, edgeThresh: 45 });
      });

      // 7. Forged top lifting eyebolt behind terminal box
      addMesh(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 14), '#94a3b8', { pos: [-0.56, cy + 0.94, 0], metalness: 0.88, roughness: 0.24, edgeThresh: 40 });
      addMesh(new THREE.TorusGeometry(0.16, 0.044, 12, 24), '#cbd5e1', { pos: [-0.56, cy + 1.15, 0], rot: [0, Math.PI / 2, 0], metalness: 0.9, roughness: 0.22, edgeThresh: 50 });

      // 8. Riveted motor nameplate on front (+Z) barrel flank
      const mtrTex = makeNameplateTex('COOLWORKS IE3', ['TEFC · 4P · 1480 RPM', '400V / 3Ph / 50Hz', 'IP55 · INS. CLASS F'], '#0f172a', '#2dd4bf');
      const mtrPlateMat = trackM(new THREE.MeshStandardMaterial({ map: mtrTex, metalness: 0.48, roughness: 0.34 }));
      const mtrPlate = new THREE.Mesh(track(new THREE.PlaneGeometry(0.76, 0.38)), mtrPlateMat);
      mtrPlate.position.set(-0.08, cy + 0.02, 1.06);
      group.add(mtrPlate);
      // Backing boss plate so nameplate sits flush off curved fins
      addMesh(new THREE.BoxGeometry(0.8, 0.42, 0.08), '#1e293b', { pos: [-0.08, cy + 0.02, 1.015], metalness: 0.72, roughness: 0.38 });
      break;
    }
    case 'handrail': {
      addMesh(new THREE.BoxGeometry(4.2, 0.12, 0.12), '#eab308', { pos: [0, 2.2, 0] });
      addMesh(new THREE.BoxGeometry(4.2, 0.1, 0.1), '#eab308', { pos: [0, 1.2, 0] });
      addMesh(new THREE.BoxGeometry(4.2, 0.28, 0.08), '#ca8a04', { pos: [0, 0.14, 0] });
      [-1.95, 0, 1.95].forEach((px) => {
        addMesh(new THREE.BoxGeometry(0.12, 2.25, 0.12), '#eab308', { pos: [px, 1.12, 0] });
      });
      // Safety hoop segment
      addMesh(new THREE.TorusGeometry(0.85, 0.055, 8, 24, Math.PI * 1.3), '#eab308', { pos: [1.1, 1.8, -0.85], rot: [Math.PI / 2, 0, -0.4] });
      break;
    }
    case 'instrument': {
      addMesh(new THREE.BoxGeometry(1.65, 2.25, 0.78), '#e2e8f0', { pos: [0, 1.2, 0], roughness: 0.35, metalness: 0.25 });
      // Clear window bezel
      addMesh(new THREE.BoxGeometry(1.25, 0.95, 0.08), '#0284c7', { pos: [0, 1.55, 0.42], transparent: true, opacity: 0.55 });
      // Dial pressure gauge + indicator LED
      addMesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 24), '#0f172a', { pos: [-0.35, 0.65, 0.42], rot: [Math.PI / 2, 0, 0] });
      addMesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 16), '#ef4444', { pos: [0.35, 0.65, 0.42], rot: [Math.PI / 2, 0, 0] });
      // RTD thermowell probe
      addMesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 16), '#cbd5e1', { pos: [1.2, 0.8, 0], metalness: 0.9 });
      break;
    }
  }

  // Fit camera automatically to bounding box
  const box = new THREE.Box3().setFromObject(group);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  group.position.sub(center); // center at origin
  const maxDim = Math.max(size.x, size.y, size.z, 1.5);
  const dist = maxDim * 1.95;

  return {
    group,
    cameraPos: [dist * 0.85, dist * 0.62, dist * 0.95],
    target: [0, 0, 0],
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
