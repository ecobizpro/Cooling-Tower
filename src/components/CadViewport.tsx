import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, FileText, RotateCw } from 'lucide-react';
import { buildCoolingTowerScene, type TowerSceneController } from '../three/buildCoolingTower';
import type {
  CameraPreset,
  ContourMode,
  CutawayMode,
  DisplayMode,
  Lang,
  SimParams,
  SimResults,
} from '../types/engineering';
import { I18N } from '../i18n/translations';
import { getPartById } from '../data/parts';
import { MST_WATERMARK_SRC, captureCanvasWithWatermarkSync } from '../utils/watermark';

export interface CadViewportHandle {
  captureSnapshot: (includeWatermark?: boolean) => string;
}

interface CadViewportProps {
  lang: Lang;
  params: SimParams;
  results: SimResults;
  displayMode: DisplayMode;
  contourMode: ContourMode;
  cutawayMode: CutawayMode;
  sectionView: boolean;
  sectionOffset: number;
  explode: number;
  paused: boolean;
  showStreamlines: boolean;
  showMesh: boolean;
  showVectors: boolean;
  hiddenParts: Set<string>;
  selectedPart: string | null;
  cameraPreset: CameraPreset;
  onCameraPresetChange: (preset: CameraPreset) => void;
  onSelectPart: (partId: string | null) => void;
  onOpenPartSheet?: (partId: string) => void;
  darkMode?: boolean;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  iso: { pos: [11.8, 6.9, 11.4], target: [0, 3.6, 0] },
  front: { pos: [0, 4.4, 15.8], target: [0, 3.6, 0] },
  rear: { pos: [0, 4.4, -15.8], target: [0, 3.6, 0] },
  side: { pos: [15.2, 4.4, 0], target: [0, 3.6, 0] },
  top: { pos: [0.01, 18.5, 0.01], target: [0, 3.0, 0] },
  bottom: { pos: [0.01, -13.5, 0.01], target: [0, 2.2, 0] },
  fan: { pos: [5.4, 10.6, 6.2], target: [0, 6.8, 0] },
};

function getScaledCameraPose(
  preset: CameraPreset,
  bounds?: { sizeX: number; sizeY: number; sizeZ: number; cells: number },
): { pos: [number, number, number]; target: [number, number, number] } {
  const base = CAMERA_PRESETS[preset];
  if (!bounds) return base;
  const maxHoriz = Math.max(bounds.sizeX, bounds.sizeZ);
  const scale = Math.max(0.95, maxHoriz / 6.8);
  const targetY = Math.max(3.0, bounds.sizeY * 0.48);
  if (preset === 'iso') {
    return {
      pos: [base.pos[0] * scale, Math.max(6.4, base.pos[1] * (0.72 + scale * 0.3)), base.pos[2] * scale],
      target: [0, targetY, 0],
    };
  }
  if (preset === 'front') {
    return { pos: [0, targetY + 0.6, Math.max(12.5, bounds.sizeX * 1.45 + 6.5)], target: [0, targetY, 0] };
  }
  if (preset === 'rear') {
    return { pos: [0, targetY + 0.6, -Math.max(12.5, bounds.sizeX * 1.45 + 6.5)], target: [0, targetY, 0] };
  }
  if (preset === 'side') {
    return { pos: [Math.max(13.5, bounds.sizeX * 0.72 + 10.5), targetY + 0.6, 0], target: [0, targetY, 0] };
  }
  if (preset === 'top') {
    return { pos: [0.01, Math.max(16.5, maxHoriz * 2.15), 0.01], target: [0, targetY * 0.8, 0] };
  }
  if (preset === 'bottom') {
    return { pos: [0.01, -Math.max(11.5, maxHoriz * 1.65), 0.01], target: [0, 2.0, 0] };
  }
  return {
    pos: [5.4 + (bounds.cells - 1) * 0.8, bounds.sizeY + 3.2, 6.2],
    target: [0, bounds.sizeY - 0.5, 0],
  };
}

const LEGEND_SCALES: Record<
  ContourMode,
  { grad: string; getLabels: (r: SimResults) => string[] }
> = {
  cad: {
    grad: 'linear-gradient(to bottom, #ef4444, #f59e0b, #10b981, #0ea5e9, #334155)',
    getLabels: () => ['10.2', '7.6', '5.1', '2.5', '0.0'],
  },
  cfd: {
    grad: 'linear-gradient(to bottom, #ef4444, #f97316, #eab308, #10b981, #0284c7)',
    getLabels: (r) => [
      r.stackExitVelocityMs.toFixed(1),
      (r.stackExitVelocityMs * 0.78).toFixed(1),
      (r.stackExitVelocityMs * 0.56).toFixed(1),
      r.fillFaceVelocityMs.toFixed(1),
      r.louverVelocityMs.toFixed(1),
    ],
  },
  thermal: {
    grad: 'linear-gradient(to bottom, #dc2626, #f97316, #facc15, #38bdf8, #0369a1)',
    getLabels: (r) => [
      (r.tColdPredicted + r.rangeC).toFixed(1),
      (r.tColdPredicted + r.rangeC * 0.75).toFixed(1),
      (r.tColdPredicted + r.rangeC * 0.5).toFixed(1),
      (r.tColdPredicted + r.rangeC * 0.25).toFixed(1),
      r.tColdPredicted.toFixed(1),
    ],
  },
  fea: {
    grad: 'linear-gradient(to bottom, #dc2626, #f97316, #facc15, #38bdf8, #0284c7)',
    getLabels: (r) => [
      r.maxVonMisesMpa.toFixed(1),
      (r.maxVonMisesMpa * 0.75).toFixed(1),
      (r.maxVonMisesMpa * 0.5).toFixed(1),
      (r.maxVonMisesMpa * 0.25).toFixed(1),
      '0.0',
    ],
  },
  acoustic: {
    grad: 'linear-gradient(to bottom, #dc2626, #f97316, #facc15, #22c55e, #0ea5e9)',
    getLabels: (r) => [
      r.totalSoundPowerDba.toFixed(0),
      r.splAt1mDba.toFixed(0),
      r.splAt15mDba.toFixed(0),
      r.splAt50mDba.toFixed(0),
      '45',
    ],
  },
};

export const CadViewport = forwardRef<CadViewportHandle, CadViewportProps>(function CadViewport(
  {
    lang,
    params,
    results,
    displayMode,
    contourMode,
    cutawayMode,
    sectionView,
    sectionOffset,
    explode,
    paused,
    showStreamlines,
    showMesh,
    showVectors,
    hiddenParts,
    selectedPart,
    cameraPreset,
    onCameraPresetChange,
    onSelectPart,
    onOpenPartSheet,
    darkMode = true,
  },
  ref,
) {
  const dict = I18N[lang];
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const controllerRef = useRef<TowerSceneController | null>(null);
  const lightsRef = useRef<{
    hemi: THREE.HemisphereLight;
    keyLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    underFillLight: THREE.DirectionalLight;
  } | null>(null);
  const camTransitionRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  // Refs synced for animation loop without rebuilding WebGL
  const stateRef = useRef({ paused, results, params, contourMode, selectedPart });
  stateRef.current = { paused, results, params, contourMode, selectedPart };
  const appearanceRef = useRef({
    displayMode,
    contourMode,
    cutawayMode,
    sectionView,
    sectionOffset,
    explode,
    hiddenParts,
    selectedPart,
    showStreamlines,
    showMesh,
    showVectors,
    darkMode,
  });
  appearanceRef.current = {
    displayMode,
    contourMode,
    cutawayMode,
    sectionView,
    sectionOffset,
    explode,
    hiddenParts,
    selectedPart,
    showStreamlines,
    showMesh,
    showVectors,
    darkMode,
  };
  const onSelectRef = useRef(onSelectPart);
  onSelectRef.current = onSelectPart;
  const cameraPresetRef = useRef(cameraPreset);
  cameraPresetRef.current = cameraPreset;
  const mountedModelIdRef = useRef<string>(params.seriesModelId ?? 'XF-250');
  const mountedGeomKeyRef = useRef<string>(
    `${params.seriesModelId ?? 'XF-250'}|${params.towerWidth.toFixed(2)}|${params.towerHeight.toFixed(2)}|${params.fillHeight.toFixed(2)}|${params.fanDiameter.toFixed(2)}|${params.fanBlades}|${params.casingThicknessMm.toFixed(1)}`,
  );

  const [triadAngles, setTriadAngles] = useState({ rx: 0, ry: 0, rz: 0, axes: { x: [18, 0], y: [0, -18], z: [-10, 10] } });
  const [kpiOpen, setKpiOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 768 : true));
  const [autoRoll, setAutoRoll] = useState(false);
  const autoRollRef = useRef(false);
  autoRollRef.current = autoRoll;
  const [webglError, setWebglError] = useState(false);

  useImperativeHandle(ref, () => ({
    captureSnapshot: (includeWatermark = true) => {
      const r = rendererRef.current;
      const s = sceneRef.current;
      const c = cameraRef.current;
      if (!r || !s || !c) return '';
      try {
        r.render(s, c);
        return includeWatermark
          ? captureCanvasWithWatermarkSync(r.domElement)
          : r.domElement.toDataURL('image/png');
      } catch {
        return '';
      }
    },
  }));

  // Mount Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.localClippingEnabled = true;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 500);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const handleContextRestored = () => setWebglError(false);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const initDark = appearanceRef.current.darkMode;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initDark ? 0x0b1220 : 0xeef3f8);
    scene.fog = new THREE.Fog(initDark ? 0x0b1220 : 0xeef3f8, initDark ? 34 : 32, initDark ? 78 : 74);
    sceneRef.current = scene;

    // Procedural studio environment map (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      38,
      (container.clientWidth || 800) / Math.max(1, container.clientHeight || 500),
      0.2,
      140,
    );
    camera.position.set(...CAMERA_PRESETS.iso.pos);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.iso.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.rotateSpeed = 0.9;
    controls.minDistance = 5.5;
    controls.maxDistance = 68;
    // Full 360-degree vertical + horizontal spherical orbit (inspect top, sides, rear & underside)
    controls.minPolarAngle = 0;
    controls.maxPolarAngle = Math.PI;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.8;
    controls.update();
    controls.addEventListener('start', () => {
      camTransitionRef.current = null;
      if (autoRollRef.current) {
        autoRollRef.current = false;
        setAutoRoll(false);
      }
    });
    controlsRef.current = controls;

    // 3-point + cool rim + soft under-bounce CAD studio lighting rig (dark/light adaptive)
    const hemi = new THREE.HemisphereLight(
      initDark ? 0xf1f5f9 : 0xf8fbff,
      initDark ? 0x1e293b : 0xcbd5e1,
      initDark ? 0.95 : 1.15,
    );
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(initDark ? 0xfff8f0 : 0xfff7ed, initDark ? 1.75 : 1.65);
    keyLight.position.set(16, 24, 14);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 16;
    keyLight.shadow.camera.bottom = -16;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 65;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initDark ? 0x7dd3fc : 0xdbeafe, initDark ? 1.05 : 0.85);
    rimLight.position.set(-14, 12, -16);
    scene.add(rimLight);

    const underFillLight = new THREE.DirectionalLight(initDark ? 0x94a3b8 : 0xe2e8f0, initDark ? 0.6 : 0.55);
    underFillLight.position.set(0, -18, 6);
    scene.add(underFillLight);

    lightsRef.current = { hemi, keyLight, rimLight, underFillLight };

    const controller = buildCoolingTowerScene(renderer, stateRef.current.params);
    scene.add(controller.root);
    controllerRef.current = controller;
    mountedModelIdRef.current = controller.bounds.modelId;
    const initPose = getScaledCameraPose('iso', controller.bounds);
    camera.position.set(...initPose.pos);
    controls.target.set(...initPose.target);
    controls.update();

    // Raycasting selection (distinguish click vs drag)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let lastHoverCheck = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const activeCtrl = controllerRef.current;
      if (!activeCtrl) return;
      const hits = raycaster.intersectObjects(activeCtrl.root.children, true);
      const hit = hits.find((h) => h.object.visible && h.object.userData.partId);
      if (hit) {
        onSelectRef.current(hit.object.userData.partId);
      } else {
        onSelectRef.current(null);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 90) return;
      lastHoverCheck = now;
      const activeCtrl = controllerRef.current;
      if (!activeCtrl) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(activeCtrl.root.children, true);
      const hit = hits.find((h) => h.object.visible && h.object.userData.partId);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    // Resize observer
    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    // Animation loop with software WebGL fence pacing
    let disposed = false;
    let frameId = 0;
    let prevTime = performance.now();
    let triadTick = 0;
    const _vX = new THREE.Vector3();
    const _vY = new THREE.Vector3();
    const _vZ = new THREE.Vector3();
    const _invQ = new THREE.Quaternion();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 100);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 8);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;

      // Smooth camera preset transition
      if (camTransitionRef.current) {
        const tgt = camTransitionRef.current;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, tgt.pos.x, 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, tgt.pos.y, 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, tgt.pos.z, 7, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, tgt.target.x, 7, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, tgt.target.y, 7, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, tgt.target.z, 7, dt);
        if (camera.position.distanceTo(tgt.pos) < 0.08 && controls.target.distanceTo(tgt.target) < 0.05) {
          camTransitionRef.current = null;
        }
      }

      controls.autoRotate = autoRollRef.current && !camTransitionRef.current;
      controls.update();
      controllerRef.current?.updateAnimation(
        dt,
        stateRef.current.paused,
        stateRef.current.results,
        stateRef.current.params,
        stateRef.current.contourMode,
      );
      renderer.render(scene, camera);

      // Update axis triad at ~10 fps to avoid React churn
      triadTick += dt;
      if (triadTick > 0.1) {
        triadTick = 0;
        _invQ.copy(camera.quaternion).invert();
        _vX.set(1, 0, 0).applyQuaternion(_invQ);
        _vY.set(0, 1, 0).applyQuaternion(_invQ);
        _vZ.set(0, 0, 1).applyQuaternion(_invQ);
        setTriadAngles({
          rx: 0,
          ry: 0,
          rz: 0,
          axes: {
            x: [_vX.x * 22, -_vX.y * 22],
            y: [_vY.x * 22, -_vY.y * 22],
            z: [_vZ.x * 22, -_vZ.y * 22],
          },
        });
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controllerRef.current?.dispose();
      controls.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  // Rebuild 3D tower dynamically when user switches Series XF catalog model OR adjusts geometry sliders
  useEffect(() => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const oldCtrl = controllerRef.current;
    if (!renderer || !scene || !oldCtrl) return;

    const targetId = params.seriesModelId ?? 'XF-250';
    const geomKey = `${targetId}|${params.towerWidth.toFixed(2)}|${params.towerHeight.toFixed(2)}|${params.fillHeight.toFixed(2)}|${params.fanDiameter.toFixed(2)}|${params.fanBlades}|${params.casingThicknessMm.toFixed(1)}`;
    const modelChanged = mountedModelIdRef.current !== targetId;
    if (!modelChanged && mountedGeomKeyRef.current === geomKey) return;

    const performRebuild = () => {
      const r = rendererRef.current;
      const s = sceneRef.current;
      const prev = controllerRef.current;
      if (!r || !s || !prev) return;

      s.remove(prev.root);
      prev.dispose();

      const nextCtrl = buildCoolingTowerScene(r, stateRef.current.params);
      s.add(nextCtrl.root);
      controllerRef.current = nextCtrl;
      mountedModelIdRef.current = nextCtrl.bounds.modelId;
      mountedGeomKeyRef.current = `${stateRef.current.params.seriesModelId ?? 'XF-250'}|${stateRef.current.params.towerWidth.toFixed(2)}|${stateRef.current.params.towerHeight.toFixed(2)}|${stateRef.current.params.fillHeight.toFixed(2)}|${stateRef.current.params.fanDiameter.toFixed(2)}|${stateRef.current.params.fanBlades}|${stateRef.current.params.casingThicknessMm.toFixed(1)}`;

      const ap = appearanceRef.current;
      nextCtrl.clipPlane.constant = ap.sectionOffset;
      nextCtrl.updateExplode(ap.explode / 100);
      nextCtrl.applyAppearance({
        displayMode: ap.displayMode,
        contourMode: ap.contourMode,
        cutawayMode: ap.cutawayMode,
        sectionView: ap.sectionView,
        hiddenParts: ap.hiddenParts,
        selectedPart: ap.selectedPart,
        showStreamlines: ap.showStreamlines,
        showMesh: ap.showMesh,
        showVectors: ap.showVectors,
        params: stateRef.current.params,
        results: stateRef.current.results,
        darkMode: ap.darkMode,
      });

      // Only reset/re-frame camera when switching catalog model; keep user's angle undisturbed while dragging sliders!
      if (modelChanged) {
        const pose = getScaledCameraPose(cameraPresetRef.current, nextCtrl.bounds);
        camTransitionRef.current = {
          pos: new THREE.Vector3(...pose.pos),
          target: new THREE.Vector3(...pose.target),
        };
      }
    };

    if (modelChanged) {
      performRebuild();
      return;
    }
    const timer = window.setTimeout(performRebuild, 70);
    return () => window.clearTimeout(timer);
  }, [
    params.seriesModelId,
    params.towerWidth,
    params.towerHeight,
    params.fillHeight,
    params.fanDiameter,
    params.fanBlades,
    params.casingThicknessMm,
  ]);

  // Sync appearance & clipping
  useEffect(() => {
    const c = controllerRef.current;
    if (!c) return;
    c.clipPlane.constant = sectionOffset;
    c.updateExplode(explode / 100);
    c.applyAppearance({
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
      results,
      darkMode,
    });
  }, [
    displayMode,
    contourMode,
    cutawayMode,
    sectionView,
    sectionOffset,
    explode,
    hiddenParts,
    selectedPart,
    showStreamlines,
    showMesh,
    showVectors,
    params,
    results,
    darkMode,
  ]);

  // Switch scene backdrop, fog, and lighting rig live between Dark and Light mode
  useEffect(() => {
    const scene = sceneRef.current;
    const lights = lightsRef.current;
    if (!scene || !lights) return;
    const bgHex = darkMode ? 0x0b1220 : 0xeef3f8;
    if (scene.background instanceof THREE.Color) {
      scene.background.setHex(bgHex);
    } else {
      scene.background = new THREE.Color(bgHex);
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.setHex(bgHex);
      scene.fog.near = darkMode ? 34 : 32;
      scene.fog.far = darkMode ? 78 : 74;
    } else {
      scene.fog = new THREE.Fog(bgHex, darkMode ? 34 : 32, darkMode ? 78 : 74);
    }
    lights.hemi.color.setHex(darkMode ? 0xf1f5f9 : 0xf8fbff);
    lights.hemi.groundColor.setHex(darkMode ? 0x1e293b : 0xcbd5e1);
    lights.hemi.intensity = darkMode ? 0.95 : 1.15;
    lights.keyLight.color.setHex(darkMode ? 0xfff8f0 : 0xfff7ed);
    lights.keyLight.intensity = darkMode ? 1.75 : 1.65;
    lights.rimLight.color.setHex(darkMode ? 0x7dd3fc : 0xdbeafe);
    lights.rimLight.intensity = darkMode ? 1.05 : 0.85;
    lights.underFillLight.color.setHex(darkMode ? 0x94a3b8 : 0xe2e8f0);
    lights.underFillLight.intensity = darkMode ? 0.6 : 0.55;
  }, [darkMode]);

  // Trigger camera preset transition
  useEffect(() => {
    const pose = getScaledCameraPose(cameraPreset, controllerRef.current?.bounds);
    camTransitionRef.current = {
      pos: new THREE.Vector3(...pose.pos),
      target: new THREE.Vector3(...pose.target),
    };
  }, [cameraPreset]);

  const legend = LEGEND_SCALES[contourMode];
  const legendLabels = legend.getLabels(results);
  const selectedPartDef = getPartById(selectedPart);

  return (
    <div className={`relative h-full w-full overflow-hidden transition-colors duration-200 ${darkMode ? 'bg-[#0b1220]' : 'bg-[#eef3f8]'}`}>
      {/* Dedicated WebGL Mount */}
      <div ref={mountRef} className="h-full w-full touch-none" />

      {webglError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-100 p-6 text-center">
          <p className="text-sm font-semibold text-slate-900">
            {lang === 'id' ? 'WebGL tidak tersedia pada perangkat ini' : 'WebGL unavailable on this device'}
          </p>
          <p className="mt-1 max-w-sm text-xs text-slate-600">
            {lang === 'id'
              ? 'Gunakan tab Gambar 2D (Sheet), Termodinamika, FEA, CFD, atau Kebisingan untuk analisis visual penuh.'
              : 'Use 2D Drawing (Sheet), Thermodynamics, FEA, CFD, or Noise tabs for full visual analysis.'}
          </p>
        </div>
      )}

      {/* Floating Camera Presets & 360° Orbit Roll Bar (Center Top) */}
      <div className="pointer-events-auto absolute top-2.5 left-1/2 z-10 flex max-w-[96%] -translate-x-1/2 items-center gap-0.5 overflow-x-auto no-scrollbar rounded-lg border border-slate-200 bg-white/95 p-1 shadow-sm sm:top-3">
        {(['iso', 'front', 'rear', 'side', 'top', 'bottom', 'fan'] as CameraPreset[]).map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onCameraPresetChange(preset)}
            className={`whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-[11px] font-medium transition-colors sm:px-2.5 sm:text-xs ${
              cameraPreset === preset
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {dict.cameras[preset]}
          </button>
        ))}
        <span className="mx-0.5 h-4 w-px shrink-0 bg-slate-200" />
        <button
          type="button"
          onClick={() => setAutoRoll((v) => !v)}
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-semibold transition-colors sm:px-2.5 sm:text-xs ${
            autoRoll
              ? 'bg-sky-600 text-white'
              : 'text-sky-700 hover:bg-sky-50'
          }`}
          title={lang === 'id' ? 'Putar otomatis 360° (seret bebas ke segala sisi & bawah)' : 'Auto-rotate 360° (drag freely to any angle & underside)'}
        >
          <RotateCw className={`h-3 w-3 ${autoRoll ? 'animate-spin' : ''}`} />
          360°
        </button>
      </div>

      {/* Floating Live Vectors & KPI Card (Top Left; starts collapsed on mobile for clear 3D view) */}
      <div className={`pointer-events-auto absolute top-14 left-2.5 z-10 rounded-lg border border-slate-200 bg-white/95 shadow-sm sm:top-3 sm:left-3 ${kpiOpen ? 'w-[186px] sm:w-[196px]' : 'w-auto sm:w-[196px]'}`}>
        <button
          type="button"
          onClick={() => setKpiOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[11px] font-semibold text-slate-800 sm:px-3 sm:py-2"
        >
          <span>{dict.liveMetricsTitle}</span>
          {kpiOpen ? <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-500" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-500" />}
        </button>
        {kpiOpen && (
          <div className="space-y-1 border-t border-slate-100 px-3 py-2 text-[11px] tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sky-700 font-medium">↑ {lang === 'id' ? 'Beban Q' : 'Duty Q'}</span>
              <span className="font-mono font-semibold text-slate-900">{(results.heatDutyKw / 1000).toFixed(2)} MW</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-amber-700 font-medium">↓ {lang === 'id' ? 'Range ΔT' : 'Range ΔT'}</span>
              <span className="font-mono font-semibold text-slate-900">{results.rangeC.toFixed(1)} °C</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-emerald-700 font-medium">→ Approach</span>
              <span className="font-mono font-semibold text-slate-900">{results.approachC.toFixed(1)} °C</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-600 font-medium">⟳ Airflow</span>
              <span className="font-mono font-semibold text-slate-900">{results.airflowM3s.toFixed(0)} m³/s</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-rose-700 font-medium">⇄ {lang === 'id' ? 'Statis ΔP' : 'Static ΔP'}</span>
              <span className="font-mono font-semibold text-slate-900">{results.totalStaticPressurePa.toFixed(0)} Pa</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-indigo-700 font-medium">◎ SPL @{params.observerDistM}m</span>
              <span className="font-mono font-semibold text-slate-900">{results.splAtObserverDba.toFixed(1)} dBA</span>
            </div>
          </div>
        )}
      </div>

      {/* Floating Colorbar Legend (Top Right, matches screenshot) */}
      <div className="pointer-events-none absolute top-14 right-3 z-10 hidden rounded-lg border border-slate-200 bg-white/92 p-2.5 shadow-sm sm:block sm:top-3">
        <div className="mb-1.5 max-w-[116px] text-[10px] font-semibold leading-tight text-slate-700">
          {dict.legendTitles[contourMode]}
        </div>
        <div className="flex items-stretch gap-2">
          <div className="h-28 w-2.5 rounded-sm border border-slate-200" style={{ background: legend.grad }} />
          <div className="flex flex-col justify-between text-[10px] font-mono tabular-nums text-slate-700">
            {legendLabels.map((lbl, idx) => (
              <span key={idx}>{lbl}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Part Floating Callout (full-width sheet on mobile so nothing overlaps) */}
      {selectedPartDef && (
        <div className="pointer-events-auto absolute bottom-11 right-2.5 left-2.5 z-20 rounded-lg border border-amber-300 bg-white/95 p-2.5 shadow-md sm:left-auto sm:right-3 sm:bottom-12 sm:w-[260px]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold text-amber-700">{selectedPartDef.code}</span>
            <button
              type="button"
              onClick={() => onSelectPart(null)}
              className="rounded px-1.5 py-0.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Close part callout"
            >
              ×
            </button>
          </div>
          <div className="mt-0.5 text-xs font-semibold text-slate-900">
            {lang === 'id' ? selectedPartDef.nameId : selectedPartDef.nameEn}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-600">{selectedPartDef.material}</div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 tabular-nums">
            <span>{selectedPartDef.massKg.toLocaleString()} kg</span>
            <span>·</span>
            <span>Qty {selectedPartDef.qty}</span>
            <span>·</span>
            <span>{selectedPartDef.standard}</span>
          </div>
          {onOpenPartSheet && (
            <button
              type="button"
              onClick={() => onOpenPartSheet(selectedPartDef.id)}
              className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-slate-900 px-2.5 py-2 text-[11px] font-medium text-white transition-colors hover:bg-slate-800 sm:py-1.5"
            >
              <FileText className="h-3.5 w-3.5" />
              {lang === 'id' ? 'Buka Sheet Gambar 2D + 3D' : 'Open 2D Detail Sheet + 3D'}
            </button>
          )}
        </div>
      )}

      {/* Synced 3D Axis Triad (Bottom Left; hidden on small phones when part callout is open) */}
      <div className={`pointer-events-none absolute bottom-10 left-2.5 z-10 items-center gap-2 sm:left-3 ${selectedPartDef ? 'hidden sm:flex' : 'flex'}`}>
        <svg width="56" height="56" viewBox="-32 -32 64 64" className="drop-shadow-sm sm:h-[62px] sm:w-[62px]">
          <line x1="0" y1="0" x2={triadAngles.axes.x[0]} y2={triadAngles.axes.x[1]} stroke={darkMode ? '#f87171' : '#dc2626'} strokeWidth="2.2" />
          <text x={triadAngles.axes.x[0] * 1.28} y={triadAngles.axes.x[1] * 1.28 + 3} fontSize="9" fontWeight="700" fill={darkMode ? '#f87171' : '#dc2626'} textAnchor="middle">X</text>
          <line x1="0" y1="0" x2={triadAngles.axes.y[0]} y2={triadAngles.axes.y[1]} stroke={darkMode ? '#4ade80' : '#16a34a'} strokeWidth="2.2" />
          <text x={triadAngles.axes.y[0] * 1.28} y={triadAngles.axes.y[1] * 1.28 + 3} fontSize="9" fontWeight="700" fill={darkMode ? '#4ade80' : '#16a34a'} textAnchor="middle">Y</text>
          <line x1="0" y1="0" x2={triadAngles.axes.z[0]} y2={triadAngles.axes.z[1]} stroke={darkMode ? '#60a5fa' : '#2563eb'} strokeWidth="2.2" />
          <text x={triadAngles.axes.z[0] * 1.28} y={triadAngles.axes.z[1] * 1.28 + 3} fontSize="9" fontWeight="700" fill={darkMode ? '#60a5fa' : '#2563eb'} textAnchor="middle">Z</text>
          <circle cx="0" cy="0" r="2.6" fill={darkMode ? '#e2e8f0' : '#0f172a'} />
        </svg>
      </div>

      {/* Bottom-left active operating chip (never overflows narrow screens) */}
      <div className="pointer-events-none absolute bottom-2 left-2.5 z-10 max-w-[calc(100%-9.5rem)] truncate rounded-md border border-slate-200 bg-white/95 px-2.5 py-1 font-mono text-[10px] tabular-nums text-slate-700 shadow-xs sm:bottom-2.5 sm:left-3 sm:max-w-[calc(100%-12rem)]">
        VFD {params.vfdPercent}% · {results.fanRpm.toFixed(0)} RPM · L/G {results.lgRatio.toFixed(2)} · T<sub>wb</sub> {params.tWetBulb.toFixed(1)}°C<span className="hidden sm:inline"> · Pitch {params.bladePitchDeg.toFixed(1)}°</span>
      </div>

      {/* Subtle live MST Pasti Nempel center watermark */}
      <div className="pointer-events-none absolute inset-0 z-[5] flex items-center justify-center overflow-hidden select-none" aria-hidden="true">
        <img
          src={MST_WATERMARK_SRC}
          alt=""
          draggable={false}
          className={`w-[min(46%,380px)] -rotate-[18deg] object-contain ${darkMode ? 'opacity-[0.11] brightness-110' : 'opacity-[0.09]'}`}
        />
      </div>

      {/* Crisp transparent live MST Pasti Nempel corner logo */}
      <div className="pointer-events-none absolute right-2.5 bottom-2 z-10 select-none sm:right-3 sm:bottom-2.5">
        <img
          src={MST_WATERMARK_SRC}
          alt="MST Pasti Nempel"
          draggable={false}
          className={`h-7 w-auto object-contain sm:h-9 ${darkMode ? 'opacity-65 brightness-110' : 'opacity-60'}`}
        />
      </div>
    </div>
  );
});
