import { useEffect, useRef } from "react";
import { useLocation } from "@tanstack/react-router";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { cssColorToRgb } from "@/lib/css-color";
import { buildRunningHorses } from './RunningHorses';

/**
 * Shared 3D stage for the whole bot: one real WebGL glass object refracting a
 * painted backdrop, mounted once behind every page. Every screen gets its own
 * looping glass figure, so each page plays its own 3D clip while the renderer,
 * the backdrop and the material stay shared.
 */

const BG_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const BG_FRAG = `uniform sampler2D uTex; varying vec2 vUv;
void main(){
  gl_FragColor = texture2D(uTex, vUv);
  #include <colorspace_fragment>
}`;

const GLASS_VERT = `varying vec3 vNormal; varying vec3 vEye;
void main(){
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec4 mvPos = viewMatrix * worldPos;
  gl_Position = projectionMatrix * mvPos;
  vNormal = normalize(normalMatrix * normal);
  vEye = normalize(mvPos.xyz);
}`;

const GLASS_FRAG = `uniform sampler2D uTexture; uniform vec2 uResolution;
varying vec3 vNormal; varying vec3 vEye;
const int LOOP = 6;
void main(){
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 n = normalize(vNormal);
  vec3 eye = normalize(vEye);
  vec3 color = vec3(0.0);
  for (int i = 0; i < LOOP; i++) {
    float slide = float(i) / float(LOOP) * 0.05;
    color += texture2D(uTexture, uv + refract(eye, n, 1.18).xy * (0.26 + slide) * 0.7).rgb;
  }
  color /= float(LOOP);
  float luma = dot(color, vec3(0.2125, 0.7154, 0.0721));
  color = mix(vec3(luma), color, 1.18);
  vec3 light = normalize(vec3(-1.0, 1.0, 1.0));
  vec3 halfVec = normalize(-eye + light);
  color += pow(max(dot(n, halfVec), 0.0), 55.0) * 0.9;
  float f = pow(1.0 + dot(eye, n), 4.0);
  color = mix(color, vec3(1.0), clamp(f, 0.0, 1.0) * 0.55);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

function tokenHex(name: string, fallback: string) {
  const rgb = cssColorToRgb(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
  if (!rgb) return fallback;
  return `#${rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

/** Paint the backdrop the glass will bend: field, glow, hairline grid, sparks. */
function paintBackdrop(canvas: HTMLCanvasElement, width: number, height: number, dpr: number) {
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const field = tokenHex("--background", "#102a2e");
  const deep = tokenHex("--poster-ink", "#0b2024");
  const lime = tokenHex("--primary", "#ccff00");
  const coral = tokenHex("--accent", "#ff7a45");
  const azure = tokenHex("--poster-blue", "#4fb3ff");

  const wash = ctx.createLinearGradient(0, 0, width, height);
  wash.addColorStop(0, deep);
  wash.addColorStop(0.55, field);
  wash.addColorStop(1, deep);
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);

  const glow = (x: number, y: number, r: number, color: string, alpha: number) => {
    const radial = ctx.createRadialGradient(x, y, 0, x, y, r);
    radial.addColorStop(0, color);
    radial.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = alpha;
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  };
  glow(width * 0.18, height * 0.16, Math.max(width, height) * 0.5, lime, 0.2);
  glow(width * 0.86, height * 0.78, Math.max(width, height) * 0.45, coral, 0.16);
  glow(width * 0.62, height * 0.35, Math.max(width, height) * 0.4, azure, 0.12);

  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 1;
  const step = Math.max(48, Math.min(width, height) / 9);
  for (let x = 0; x <= width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(255,255,255,0.5)";
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = Math.random() * 1.6 + 0.3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Each screen plays its own looping glass figure. */
type VariantName = "home" | "games" | "tasks" | "shop" | "wallet" | "nfts" | "refer" | "admin";

function variantFor(pathname: string): VariantName {
  if (pathname.startsWith("/games")) return "games";
  if (pathname.startsWith("/tasks")) return "tasks";
  if (pathname.startsWith("/shop")) return "shop";
  if (pathname.startsWith("/wallet")) return "wallet";
  if (pathname.startsWith("/servers")) return "nfts";
  if (pathname.startsWith("/refer")) return "refer";
  if (pathname.startsWith("/101")) return "admin";
  return "home";
}

type PartSpec = {
  geometry: THREE.BufferGeometry;
  scale?: number;
  offset?: [number, number, number];
  rot?: [number, number, number];
  orbit?: { radius: number; speed: number; phase: number; tilt: number };
  spin?: [number, number, number];
  bob?: { amp: number; speed: number; phase: number };
};

type Variant = {
  name: VariantName;
  group: THREE.Group;
  geometries: THREE.BufferGeometry[];
  update: (elapsed: number, dt: number) => void;
};

function buildVariant(name: VariantName, material: THREE.Material): Variant {
  if (name === 'home') return buildRunningHorses(material);
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const parts: { mesh: THREE.Mesh; spec: PartSpec }[] = [];

  const add = (spec: PartSpec) => {
    geometries.push(spec.geometry);
    const mesh = new THREE.Mesh(spec.geometry, material);
    if (spec.scale) mesh.scale.setScalar(spec.scale);
    if (spec.offset) mesh.position.set(spec.offset[0], spec.offset[1], spec.offset[2]);
    if (spec.rot) mesh.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
    group.add(mesh);
    parts.push({ mesh, spec });
  };

  switch (name) {
    case "games":
      add({ geometry: new RoundedBoxGeometry(1.05, 1.05, 1.05, 5, 0.16), spin: [0.1, 0.22, 0.04] });
      for (let i = 0; i < 6; i += 1) {
        add({
          geometry: new RoundedBoxGeometry(0.46, 0.1, 0.46, 3, 0.04),
          orbit: { radius: 1.8, speed: 0.34, phase: (i / 6) * Math.PI * 2, tilt: 0.3 },
          spin: [0, 0.6, 0],
        });
      }
      break;
    case "tasks":
      for (let i = 0; i < 3; i += 1) {
        add({
          geometry: new RoundedBoxGeometry(1.55, 0.14, 1.05, 4, 0.06),
          offset: [0, (i - 1) * 0.46, 0],
          bob: { amp: 0.09, speed: 0.9 + i * 0.22, phase: i * 1.1 },
          spin: [0, 0.16, 0],
        });
      }
      break;
    case "shop":
      add({ geometry: new RoundedBoxGeometry(1.05, 1.05, 1.05, 5, 0.14), spin: [0, 0.24, 0.03] });
      for (let i = 0; i < 4; i += 1) {
        add({
          geometry: new THREE.CylinderGeometry(0.3, 0.3, 0.07, 24),
          rot: [Math.PI / 2, 0, 0],
          orbit: { radius: 1.62, speed: 0.5, phase: (i / 4) * Math.PI * 2, tilt: 0.5 },
          spin: [0, 0, 0.9],
        });
      }
      break;
    case "wallet":
      add({ geometry: new THREE.CylinderGeometry(0.85, 0.85, 0.14, 40), rot: [Math.PI / 2, 0, 0], spin: [0, 0.5, 0] });
      for (let i = 0; i < 2; i += 1) {
        add({
          geometry: new THREE.CylinderGeometry(0.32, 0.32, 0.08, 28),
          rot: [Math.PI / 2, 0, 0],
          orbit: { radius: 1.7, speed: 0.42 + i * 0.12, phase: i * Math.PI, tilt: 0.42 },
          spin: [0, 0, 0.7],
        });
      }
      break;
    case "nfts":
      add({ geometry: new THREE.OctahedronGeometry(0.92, 0), spin: [0.1, 0.3, 0.05] });
      for (let i = 0; i < 3; i += 1) {
        add({
          geometry: new THREE.OctahedronGeometry(0.22, 0),
          orbit: { radius: 1.55 + i * 0.28, speed: 0.36 + i * 0.08, phase: (i / 3) * Math.PI * 2, tilt: 0.4 },
          spin: [0.5, 0.4, 0],
        });
      }
      break;
    case "refer":
      add({ geometry: new THREE.SphereGeometry(0.6, 28, 18), spin: [0, 0.18, 0] });
      for (let i = 0; i < 3; i += 1) {
        add({
          geometry: new THREE.SphereGeometry(0.26, 22, 14),
          orbit: { radius: 1.72, speed: 0.4, phase: (i / 3) * Math.PI * 2, tilt: 0.55 },
          spin: [0.3, 0.3, 0],
        });
      }
      break;
    case "admin":
      add({ geometry: new THREE.TorusKnotGeometry(0.62, 0.19, 96, 12), spin: [0.2, 0.28, 0] });
      break;
    default:
      add({ geometry: new RoundedBoxGeometry(1, 1, 1, 6, 0.18), spin: [0.05, 0.1, 0] });
      for (let i = 0; i < 3; i += 1) {
        add({
          geometry: new THREE.IcosahedronGeometry(0.16, 0),
          orbit: { radius: 1.55 + i * 0.35, speed: 0.32 + i * 0.1, phase: (i / 3) * Math.PI * 2, tilt: 0.35 + i * 0.22 },
          spin: [0.4, 0.3, 0],
        });
      }
  }

  const update = (elapsed: number, dt: number) => {
    for (const { mesh, spec } of parts) {
      if (spec.spin) {
        mesh.rotation.x += spec.spin[0] * dt;
        mesh.rotation.y += spec.spin[1] * dt;
        mesh.rotation.z += spec.spin[2] * dt;
      }
      if (spec.orbit) {
        const { radius, speed, phase, tilt } = spec.orbit;
        const angle = phase + elapsed * speed;
        mesh.position.set(Math.cos(angle) * radius, Math.sin(angle * 0.8) * tilt, Math.sin(angle) * radius);
      } else if (spec.bob) {
        mesh.position.y = (spec.offset?.[1] ?? 0) + Math.sin(elapsed * spec.bob.speed + spec.bob.phase) * spec.bob.amp;
      }
    }
  };

  return { name, group, geometries, update };
}

export function Scene3D() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { pathname } = useLocation();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const apiRef = useRef<{ setVariant: (name: VariantName) => void } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
    } catch {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0, 10);
    camera.lookAt(0, 0, 0);

    const backdropCanvas = document.createElement("canvas");
    const backdropTexture = new THREE.CanvasTexture(backdropCanvas);
    backdropTexture.colorSpace = THREE.SRGBColorSpace;
    backdropTexture.minFilter = THREE.LinearFilter;
    backdropTexture.magFilter = THREE.LinearFilter;
    backdropTexture.generateMipmaps = false;

    const bgScene = new THREE.Scene();
    const bgQuad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: BG_VERT,
        fragmentShader: BG_FRAG,
        uniforms: { uTex: { value: backdropTexture } },
        depthTest: false,
        depthWrite: false,
      }),
    );
    bgQuad.frustumCulled = false;
    bgScene.add(bgQuad);

    const glassMaterial = new THREE.ShaderMaterial({
      vertexShader: GLASS_VERT,
      fragmentShader: GLASS_FRAG,
      uniforms: {
        uTexture: { value: null },
        uResolution: { value: new THREE.Vector2(1, 1) },
      },
    });

    const scene = new THREE.Scene();
    const pivot = new THREE.Group();
    const spinner = new THREE.Group();
    spinner.rotation.set(-0.4, 0.6, 0.16);
    if (variantFor(pathnameRef.current) === 'home') spinner.rotation.set(0, -0.22, 0);
    pivot.add(spinner);
    scene.add(pivot);

    let variant = buildVariant(variantFor(pathnameRef.current), glassMaterial);
    variant.update(0.6, 0);
    spinner.add(variant.group);

    const renderTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    const textureUniform = glassMaterial.uniforms['uTexture'];
    if (textureUniform) textureUniform.value = renderTarget.texture;

    let disposed = false;
    const layout = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const rtWidth = Math.max(1, Math.round(width * dpr * 0.5));
      const rtHeight = Math.max(1, Math.round(height * dpr * 0.5));
      renderTarget.setSize(rtWidth, rtHeight);
      glassMaterial.uniforms['uResolution']?.value.set(
        Math.round(width * dpr),
        Math.round(height * dpr),
      );
      paintBackdrop(backdropCanvas, width, height, dpr);
      backdropTexture.needsUpdate = true;

      const visibleHeight = 2 * Math.tan(THREE.MathUtils.degToRad(34) / 2) * 10;
      const visibleWidth = visibleHeight * camera.aspect;
      const compact = width < 760;
      pivot.position.set(
        (compact ? 0.28 : 0.33) * visibleWidth,
        (0.5 - (compact ? 0.3 : 0.42)) * visibleHeight,
        0,
      );
      const span = Math.min(height * (compact ? 0.5 : 0.42), width * (compact ? 0.62 : 0.34));
      pivot.scale.setScalar((span / height) * visibleHeight);
      if (variant.name === 'home') {
        pivot.position.set(0, visibleHeight * 0.23, 0);
        pivot.scale.multiplyScalar(compact ? 0.29 : 0.22);
      }
    };

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointer = (event: PointerEvent) => {
      pointer.tx = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (event.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    let visible = !document.hidden;
    const onVisibility = () => {
      visible = !document.hidden;
      cancelAnimationFrame(frame);
      last = performance.now();
      if (visible && !calm && !disposed) frame = requestAnimationFrame(loop);
    };
    document.addEventListener("visibilitychange", onVisibility);
    // Freeze the decorative stage during active canvas play so the phone's
    // rendering budget belongs to the game, without remounting the scene.
    let gameRunning = Boolean(document.querySelector('[data-game-running="true"]'));
    const gameplayObserver = new MutationObserver(() => {
      gameRunning = Boolean(document.querySelector('[data-game-running="true"]'));
    });
    gameplayObserver.observe(document.body, { subtree:true, childList:true, attributes:true, attributeFilter:['data-game-running'] });

    const X = new THREE.Vector3(1, 0, 0);
    const Y = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion();
    let frame = 0;
    let elapsed = 0;
    let last = performance.now();

    const draw = () => {
      renderer.setRenderTarget(renderTarget);
      renderer.render(bgScene, camera);
      renderer.setRenderTarget(null);
      renderer.render(bgScene, camera);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
      renderer.autoClear = true;
    };

    apiRef.current = {
      setVariant(next: VariantName) {
        if (disposed || next === variant.name) return;
        spinner.remove(variant.group);
        variant.geometries.forEach((geometry) => geometry.dispose());
        variant = buildVariant(next, glassMaterial);
        variant.update(0.6, 0);
        spinner.add(variant.group);
        if (next === 'home') spinner.rotation.set(0, -0.22, 0);
        else spinner.rotation.set(-0.4, 0.6, 0.16);
        layout();
        if (calm) draw();
      },
    };

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (disposed || !visible || gameRunning) { last = now; return; }
      if (now - last < 1000 / 30) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;
      pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3);
      pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3);
      camera.position.x = pointer.x * 0.55;
      camera.position.y = -pointer.y * 0.4;
      camera.lookAt(0, 0, 0);
      if (variant.name !== 'home') {
        spinner.quaternion.premultiply(q.setFromAxisAngle(Y, dt * 0.22));
        spinner.quaternion.premultiply(q.setFromAxisAngle(X, dt * 0.07));
      }
      variant.update(elapsed, dt);
      draw();
    };

    layout();
    const resize = () => layout();
    window.addEventListener("resize", resize);
    if (calm) {
      draw();
    } else {
      frame = requestAnimationFrame(loop);
    }

    return () => {
      disposed = true;
      apiRef.current = null;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
      gameplayObserver.disconnect();
      variant.geometries.forEach((geometry) => geometry.dispose());
      bgQuad.geometry.dispose();
      (bgQuad.material as THREE.Material).dispose();
      glassMaterial.dispose();
      renderTarget.dispose();
      backdropTexture.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    apiRef.current?.setVariant(variantFor(pathname));
  }, [pathname]);

  return <canvas ref={canvasRef} className="scene3d" aria-hidden="true" />;
}

export default Scene3D;
