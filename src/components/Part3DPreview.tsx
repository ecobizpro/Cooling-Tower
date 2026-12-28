import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildIsolatedPart3D, type IsolatedPartScene } from '../three/buildPartDetail3D';
import { MST_WATERMARK_SRC, captureCanvasWithWatermarkSync } from '../utils/watermark';

export interface Part3DPreviewHandle {
  capturePng: () => string;
}

interface Part3DPreviewProps {
  partId: string;
  className?: string;
}

export const Part3DPreview = forwardRef<Part3DPreviewHandle, Part3DPreviewProps>(function Part3DPreview(
  { partId, className = '' },
  ref,
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const partRef = useRef<IsolatedPartScene | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);

  useImperativeHandle(ref, () => ({
    capturePng: () => {
      const r = rendererRef.current;
      const s = sceneRef.current;
      const c = cameraRef.current;
      if (!r || !s || !c) return '';
      try {
        r.render(s, c);
        return captureCanvasWithWatermarkSync(r.domElement);
      } catch {
        return '';
      }
    },
  }));

  // Init WebGL once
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

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || 320, container.clientHeight || 220);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf8fafc);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.2);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff7ed, 1.55);
    key.position.set(10, 14, 12);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xdbeafe, 0.9);
    rim.position.set(-10, 8, -10);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 320) / Math.max(1, container.clientHeight || 220),
      0.1,
      80,
    );
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.9;
    controls.minPolarAngle = 0;
    controls.maxPolarAngle = Math.PI;
    controls.minDistance = 2;
    controls.maxDistance = 24;
    controlsRef.current = controls;

    let disposed = false;
    let frameId = 0;
    let busy = false;
    let dirty = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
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
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 8);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 65);
        }
      };
      frameId = window.setTimeout(poll, 8);
    };

    const requestRender = () => {
      if (disposed) return;
      if (busy) {
        dirty = true;
        return;
      }
      busy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        dirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          busy = false;
          if (dirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };
    requestRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    ro.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      partRef.current?.dispose();
      controls.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  // Swap isolated 3D part geometry whenever partId changes
  useEffect(() => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!scene || !camera || !controls) return;

    if (partRef.current) {
      scene.remove(partRef.current.group);
      partRef.current.dispose();
    }

    const built = buildIsolatedPart3D(partId);
    scene.add(built.group);
    partRef.current = built;

    camera.position.set(...built.cameraPos);
    controls.target.set(...built.target);
    controls.update();
    requestRenderRef.current?.();
  }, [partId]);

  return (
    <div className={`relative h-full w-full ${className}`}>
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        title="Drag to orbit 3D part · Scroll to zoom"
      />
      <img
        src={MST_WATERMARK_SRC}
        alt="MST Pasti Nempel"
        draggable={false}
        className="pointer-events-none absolute right-1.5 bottom-1.5 h-5 w-auto object-contain opacity-55 select-none"
      />
    </div>
  );
});

/** Offscreen helper to render a crisp PNG thumbnail of any single part (used for full-book PDF export!) */
export function renderPartSnapshotOffscreen(partId: string, width = 560, height = 380): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setSize(width, height, false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf8fafc);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.15));
    const key = new THREE.DirectionalLight(0xfff7ed, 1.55);
    key.position.set(10, 14, 12);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xdbeafe, 0.9);
    rim.position.set(-10, 8, -10);
    scene.add(rim);

    const built = buildIsolatedPart3D(partId);
    scene.add(built.group);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 80);
    camera.position.set(...built.cameraPos);
    camera.lookAt(...built.target);

    renderer.render(scene, camera);
    const url = captureCanvasWithWatermarkSync(canvas);

    built.dispose();
    envTex.dispose();
    renderer.dispose();
    return url;
  } catch {
    return '';
  }
}
