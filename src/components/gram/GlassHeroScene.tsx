import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { GlassHeroApi } from "./GlassHero";
import { cssColorToRgb } from "@/lib/css-color";

const MODEL_URL =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260929_212926_92423081-b0e4-4f5a-b650-14af6c05c058.glb";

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
uniform float uIorR; uniform float uIorY; uniform float uIorG; uniform float uIorC; uniform float uIorB; uniform float uIorP;
uniform float uRefractPower; uniform float uChromatic; uniform float uSaturation;
uniform float uShininess; uniform float uDiffuseness; uniform float uFresnelPower; uniform float uBackside;
uniform vec3 uLight;
varying vec3 vNormal; varying vec3 vEye;
const int LOOP = 16;
float specular(vec3 n, vec3 eye, vec3 light, float shininess, float diffuseness){
  vec3 lightVector = normalize(-light);
  vec3 halfVector = normalize(-eye + lightVector);
  return pow(max(dot(n, halfVector), 0.0), shininess) + max(0.0, dot(n, lightVector)) * diffuseness;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 n = normalize(vNormal);
  if (uBackside > 0.5) n = -n;
  vec3 eye = normalize(vEye);
  vec3 color = vec3(0.0);
  for (int i = 0; i < LOOP; i++) {
    float slide = float(i) / float(LOOP) * 0.045;
    vec3 tR = texture2D(uTexture, uv + refract(eye, n, 1.0 / uIorR).xy * (uRefractPower + slide * 1.0) * uChromatic).rgb;
    vec3 tY = texture2D(uTexture, uv + refract(eye, n, 1.0 / uIorY).xy * (uRefractPower + slide * 1.0) * uChromatic).rgb;
    vec3 tG = texture2D(uTexture, uv + refract(eye, n, 1.0 / uIorG).xy * (uRefractPower + slide * 2.0) * uChromatic).rgb;
    vec3 tC = texture2D(uTexture, uv + refract(eye, n, 1.0 / uIorC).xy * (uRefractPower + slide * 2.5) * uChromatic).rgb;
    vec3 tB = texture2D(uTexture, uv + refract(eye, n, 1.0 / uIorB).xy * (uRefractPower + slide * 3.0) * uChromatic).rgb;
    vec3 tP = texture2D(uTexture, uv + refract(eye, n, 1.0 / uIorP).xy * (uRefractPower + slide * 1.0) * uChromatic).rgb;
    float r = tR.x * 0.5;
    float y = (tY.x * 2.0 + tY.y * 2.0 - tY.z) / 6.0;
    float g = tG.y * 0.5;
    float c = (tC.y * 2.0 + tC.z * 2.0 - tC.x) / 6.0;
    float b = tB.z * 0.5;
    float p = (tP.z * 2.0 + tP.x * 2.0 - tP.y) / 6.0;
    color += vec3(r + (2.0 * p + 2.0 * y - c) / 3.0, g + (2.0 * y + 2.0 * c - p) / 3.0, b + (2.0 * c + 2.0 * p - y) / 3.0);
  }
  color /= float(LOOP);
  float luma = dot(color, vec3(0.2125, 0.7154, 0.0721));
  color = mix(vec3(luma), color, uSaturation);
  float back = step(0.5, uBackside);
  float spec = specular(n, eye, uLight, uShininess, uDiffuseness)
    + 0.6 * specular(n, eye, vec3(1.0, 1.0, -1.0), uShininess * 0.6, uDiffuseness * 0.5);
  color += spec * mix(1.0, 0.35, back);
  float f = pow(1.0 + dot(eye, n), uFresnelPower);
  color = mix(color, vec3(1.0), clamp(f, 0.0, 1.0) * mix(0.55, 0.25, back));
  color += vec3(0.004, 0.005, 0.007);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

function glassMaterial(backside: boolean) {
  return new THREE.ShaderMaterial({
    vertexShader: GLASS_VERT,
    fragmentShader: GLASS_FRAG,
    side: backside ? THREE.BackSide : THREE.FrontSide,
    uniforms: {
      uTexture: { value: null },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uIorR: { value: 1.15 }, uIorY: { value: 1.16 }, uIorG: { value: 1.18 },
      uIorC: { value: 1.22 }, uIorB: { value: 1.22 }, uIorP: { value: 1.22 },
      uRefractPower: { value: backside ? 0.22 : 0.3 },
      uChromatic: { value: 0.5 }, uSaturation: { value: 1.08 },
      uShininess: { value: 90 }, uDiffuseness: { value: 0.02 }, uFresnelPower: { value: 5 },
      uLight: { value: new THREE.Vector3(-1, 1, 1) },
      uBackside: { value: backside ? 1 : 0 },
    },
  });
}

function normalize(geometry: THREE.BufferGeometry) {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox ?? new THREE.Box3();
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  geometry.translate(-center.x, -center.y, -center.z);
  const largest = Math.max(size.x, size.y, size.z) || 1;
  geometry.scale(1 / largest, 1 / largest, 1 / largest);
  return geometry;
}

export default function GlassHeroScene({ lines, api, onReady, onFail }: {
  lines: readonly string[];
  api: RefObject<GlassHeroApi | null>;
  onReady: () => void;
  onFail: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    } catch {
      onFail();
      return;
    }
    const rootStyles = getComputedStyle(document.documentElement);
    const backgroundColor = rootStyles.getPropertyValue("--background").trim();
    const foregroundColor = rootStyles.getPropertyValue("--foreground").trim();
    const primaryColor = rootStyles.getPropertyValue("--primary").trim();
    const backgroundRgb = cssColorToRgb(backgroundColor);
    if (backgroundRgb) {
      renderer.setClearColor(new THREE.Color().setRGB(
        backgroundRgb[0] / 255,
        backgroundRgb[1] / 255,
        backgroundRgb[2] / 255,
        THREE.SRGBColorSpace,
      ));
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    const FOV = 30;
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
    camera.position.set(0, 0, 10);
    camera.lookAt(0, 0, 0);

    const textCanvas = document.createElement("canvas");
    const textTexture = new THREE.CanvasTexture(textCanvas);
    textTexture.colorSpace = THREE.SRGBColorSpace;
    textTexture.minFilter = THREE.LinearFilter;
    textTexture.magFilter = THREE.LinearFilter;
    textTexture.generateMipmaps = false;
    const bgMaterial = new THREE.ShaderMaterial({
      vertexShader: BG_VERT, fragmentShader: BG_FRAG, uniforms: { uTex: { value: textTexture } },
      depthTest: false, depthWrite: false,
    });
    const bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMaterial);
    bgQuad.frustumCulled = false;
    const bgScene = new THREE.Scene();
    bgScene.add(bgQuad);

    const scene = new THREE.Scene();
    const pivot = new THREE.Group();
    const spinner = new THREE.Group();
    spinner.rotation.set(-0.42, 0.62, 0.18);
    pivot.add(spinner);
    scene.add(pivot);
    const frontMat = glassMaterial(false);
    const backMat = glassMaterial(true);
    const rtBack = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    const rtFront = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    backMat.uniforms["uTexture"]!.value = rtBack.texture;
    frontMat.uniforms["uTexture"]!.value = rtFront.texture;
    let cube: THREE.Mesh | null = null;
    let disposed = false;

    const drawHeadline = (W: number, H: number, mobile: boolean) => {
      textCanvas.width = Math.max(1, Math.round(W * dpr));
      textCanvas.height = Math.max(1, Math.round(H * dpr));
      const ctx = textCanvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, W, H);
      let fs = Math.min(H * 0.21, W * (mobile ? 0.21 : 0.118));
      ctx.font = `800 ${fs}px Poppins`;
      const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
      const limit = W * (mobile ? 0.9 : 0.5);
      if (widest > limit) fs *= limit / widest;
      ctx.font = `800 ${fs}px Poppins`;
      ctx.fillStyle = foregroundColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      const cx = W * (mobile ? 0.5 : 0.505), cy = H * (mobile ? 0.45 : 0.468);
      const gap = fs * 1.07, cap = fs * 0.7;
      lines.forEach((line, i) => {
        ctx.fillStyle = i === lines.length - 1 ? primaryColor : foregroundColor;
        ctx.fillText(line, cx, cy + cap / 2 + (i - 1) * gap);
      });
      textTexture.needsUpdate = true;
    };

    const layout = () => {
      const W = host.clientWidth, H = host.clientHeight;
      if (!W || !H) return;
      const mobile = W < 768 || W / H < 1;
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      const bw = Math.round(W * dpr), bh = Math.round(H * dpr);
      rtBack.setSize(bw, bh);
      rtFront.setSize(bw, bh);
      frontMat.uniforms["uResolution"]!.value.set(bw, bh);
      backMat.uniforms["uResolution"]!.value.set(bw, bh);
      drawHeadline(W, H, mobile);
      const visH = 2 * Math.tan(THREE.MathUtils.degToRad(FOV) / 2) * 10, visW = visH * camera.aspect;
      const sx = mobile ? 0.5 : 0.517, sy = mobile ? 0.45 : 0.488;
      pivot.position.set((sx - 0.5) * visW, (0.5 - sy) * visH, 0);
      const px = Math.min(H * 0.44, W * (mobile ? 0.45 : 0.29));
      pivot.scale.setScalar((px / H) * visH);
    };

    const setGeometry = (geometry: THREE.BufferGeometry) => {
      if (disposed) return;
      cube = new THREE.Mesh(normalize(geometry), frontMat);
      spinner.add(cube);
      onReady();
    };
    new GLTFLoader().load(
      MODEL_URL,
      (gltf) => {
        try {
          const parts: THREE.BufferGeometry[] = [];
          gltf.scene.updateMatrixWorld(true);
          gltf.scene.traverse((node) => {
            if (!(node instanceof THREE.Mesh)) return;
            let g = (node.geometry as THREE.BufferGeometry).clone();
            for (const name of ["uv", "color", "tangent"]) g.deleteAttribute(name);
            g = mergeVertices(g, 1e-4);
            g.computeVertexNormals();
            g.applyMatrix4(node.matrixWorld);
            parts.push(g);
          });
          const merged = parts.length ? mergeGeometries(parts) : null;
          setGeometry(merged ?? new RoundedBoxGeometry(1, 1, 1, 8, 0.12));
        } catch {
          setGeometry(new RoundedBoxGeometry(1, 1, 1, 8, 0.12));
        }
      },
      undefined,
      () => setGeometry(new RoundedBoxGeometry(1, 1, 1, 8, 0.12)),
    );

    // Interaction state
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
    const rotate = (dx: number, dy: number) => {
      spinner.quaternion.premultiply(q.setFromAxisAngle(Y, dx));
      spinner.quaternion.premultiply(q.setFromAxisAngle(X, dy));
    };
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let dragging = false, lastX = 0, lastY = 0, lastMove = 0;
    let vx = 0, vy = 0, remaining = 0, idleSince = performance.now() - 600;
    const down = (e: PointerEvent) => {
      dragging = true; remaining = 0; vx = vy = 0;
      lastX = e.clientX; lastY = e.clientY; lastMove = performance.now();
      canvas.classList.add("dragging");
      try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = (e.clientX - lastX) * 0.008, dy = (e.clientY - lastY) * 0.008;
      const now = performance.now(), frames = Math.max(1, (now - lastMove) / 16.67);
      rotate(dx, dy);
      vx = dx / frames; vy = dy / frames;
      lastX = e.clientX; lastY = e.clientY; lastMove = now;
    };
    const up = () => {
      if (!dragging) return;
      dragging = false; idleSince = performance.now();
      if (performance.now() - lastMove > 80) vx = vy = 0;
      canvas.classList.remove("dragging");
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    api.current = { spin: (turns) => { remaining += turns * (Math.PI / 2); vx = vy = 0; } };

    let visible = true, frame = 0, last = performance.now();
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000), k = dt * 60;
      last = now;
      if (!visible) return;
      if (!dragging) {
        if (Math.abs(remaining) > 0.0005) {
          const step = remaining * Math.min(1, 0.09 * k);
          rotate(step, 0); remaining -= step;
        } else {
          rotate(vx * k, vy * k);
          const damp = Math.pow(0.94, k);
          vx *= damp; vy *= damp;
          if (!calm) {
            const blend = Math.min(1, Math.max(0, (now - idleSince - 600) / 1000));
            rotate(0.0035 * blend * k, 0.0012 * blend * k);
          }
        }
      }
      renderer.setRenderTarget(rtBack);
      renderer.render(bgScene, camera);
      renderer.setRenderTarget(rtFront);
      renderer.render(bgScene, camera);
      if (cube) { renderer.autoClear = false; cube.material = backMat; renderer.render(scene, camera); renderer.autoClear = true; }
      renderer.setRenderTarget(null);
      renderer.render(bgScene, camera);
      if (cube) { renderer.autoClear = false; renderer.clearDepth(); cube.material = frontMat; renderer.render(scene, camera); renderer.autoClear = true; }
    };

    const resize = new ResizeObserver(layout);
    resize.observe(host);
    const seen = new IntersectionObserver((entries) => { visible = entries.some((entry) => entry.isIntersecting); });
    seen.observe(host);
    const onFonts = () => layout();
    document.fonts.addEventListener("loadingdone", onFonts);
    void Promise.race([
      Promise.all([document.fonts.load("800 100px Poppins"), document.fonts.ready]),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]).then(() => {
      if (disposed) return;
      layout();
      frame = requestAnimationFrame(loop);
    });

    return () => {
      disposed = true;
      api.current = null;
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      document.fonts.removeEventListener("loadingdone", onFonts);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      cube?.geometry.dispose();
      bgQuad.geometry.dispose();
      bgMaterial.dispose(); frontMat.dispose(); backMat.dispose();
      rtBack.dispose(); rtFront.dispose(); textTexture.dispose();
      renderer.dispose();
    };
    // The scene is built once; props are stable for the page's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <canvas ref={canvasRef} aria-label="Rotatable glass cube. Drag to rotate." />;
}
