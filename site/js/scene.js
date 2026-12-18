// The 3D scene: a glass-and-metal TradeGuard shield inside two thin orbit rings, with a few faint
// candles drifting around it. Drag to rotate. Uses Three.js (vendor/three.module.js). Falls back to a
// flat SVG shield without WebGL, and stays still for people who prefer reduced motion.
import * as THREE from "three";
import { RoomEnvironment } from "../vendor/RoomEnvironment.js";

const GREEN = 0x59cd5f, RED = 0xf25555;

function shieldShape() {
  // The logo's shield path (a 40×40 SVG), scaled to about 3.4 units tall.
  const p = (x, y) => [(x - 20) / 10, (20 - y) / 10];
  const s = new THREE.Shape();
  s.moveTo(...p(20, 3));
  s.lineTo(...p(35, 9));
  s.lineTo(...p(35, 19));
  s.bezierCurveTo(...p(35, 28), ...p(28.5, 34.5), ...p(20, 37));
  s.bezierCurveTo(...p(11.5, 34.5), ...p(5, 28), ...p(5, 19));
  s.lineTo(...p(5, 9));
  s.closePath();
  return s;
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(89,205,95,0.45)"); grad.addColorStop(0.45, "rgba(89,205,95,0.12)"); grad.addColorStop(1, "rgba(89,205,95,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

function ring(radius, tiltX, tiltZ) {
  const curve = new THREE.EllipseCurve(0, 0, radius, radius, 0, Math.PI * 2);
  const pts = curve.getPoints(160).map((p) => new THREE.Vector3(p.x, p.y, 0));
  const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: 0x8fe896, transparent: true, opacity: 0.45 }));
  line.rotation.set(tiltX, 0, tiltZ);
  return line;
}

function candles() {
  // A dozen thin candles floating around the shield, quiet in colour.
  const group = new THREE.Group();
  const list = [];
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 12; i++) {
    const up = rnd() > 0.45, h = 0.5 + rnd() * 1.3, side = i % 2 ? 1 : -1;
    const mat = new THREE.MeshStandardMaterial({ color: up ? GREEN : RED, roughness: 0.5, metalness: 0.1, transparent: true, opacity: 0.55 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, 0.16), mat);
    const wick = new THREE.Mesh(new THREE.BoxGeometry(0.025, h + 0.5, 0.025), mat);
    const c = new THREE.Group();
    c.add(body, wick);
    // Kept beside and behind the shield, never in front of it.
    c.position.set(side * (2.4 + rnd() * 1.9), (rnd() - 0.5) * 3.4, -1.2 - rnd() * 2);
    c.userData = { y: c.position.y, phase: rnd() * 6 };
    group.add(c); list.push(c);
  }
  return { group, list };
}

export function startScene(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    document.documentElement.classList.add("no-webgl");
    return { pause() {}, resume() {} };
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  camera.position.set(0, 0, 11);

  scene.add(new THREE.HemisphereLight(0x9fdcff, 0x050505, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(4, 6, 8); scene.add(key);
  const gl = new THREE.PointLight(GREEN, 36, 20); gl.position.set(-3, 1, 4); scene.add(gl);

  const world = new THREE.Group();
  const spin = new THREE.Group();
  world.add(spin);

  const depth = 0.42;
  const shieldGeo = new THREE.ExtrudeGeometry(shieldShape(), { depth, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 8, curveSegments: 48 });
  shieldGeo.translate(0, 0, -depth / 2);
  const shield = new THREE.Mesh(shieldGeo, new THREE.MeshPhysicalMaterial({
    color: 0x10301c, metalness: 0.7, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08,
    emissive: 0x0b4019, emissiveIntensity: 0.55, envMapIntensity: 1.4,
  }));
  spin.add(shield);
  spin.add(new THREE.LineSegments(new THREE.EdgesGeometry(shieldGeo, 30),
    new THREE.LineBasicMaterial({ color: GREEN, transparent: true, opacity: 0.4 })));
  const p = (x, y) => new THREE.Vector3((x - 20) / 10, (20 - y) / 10, depth / 2 + 0.2);
  const tick = new THREE.CatmullRomCurve3([p(12, 22), p(18, 27), p(28, 15)], false, "catmullrom", 0.02);
  const tickMat = new THREE.MeshPhysicalMaterial({ color: 0xcfe9d2, metalness: 1, roughness: 0.15, clearcoat: 1, emissive: 0x2a6b30, emissiveIntensity: 0.4 });
  spin.add(new THREE.Mesh(new THREE.TubeGeometry(tick, 64, 0.15, 20, false), tickMat));
  for (const end of [tick.getPoint(0), tick.getPoint(1)]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 20), tickMat);
    cap.position.copy(end); spin.add(cap);
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  glow.scale.set(8, 8, 1); glow.position.z = -1; world.add(glow);

  const rings = [ring(3.1, 1.25, 0.25), ring(2.7, 0.35, -0.55)];
  rings.forEach((r) => world.add(r));
  const field = candles();
  world.add(field.group);
  scene.add(world);

  const layout = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    world.scale.setScalar(Math.min(1, camera.aspect * 0.95));
  };
  new ResizeObserver(layout).observe(canvas);
  layout();

  // Drag to rotate; otherwise follow the pointer gently.
  const target = { x: 0, y: 0 };
  let drag = null, extra = 0;
  canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, start: extra }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (drag) extra = drag.start + (e.clientX - drag.x) * 0.012; });
  canvas.addEventListener("pointerup", () => (drag = null));
  canvas.addEventListener("pointercancel", () => (drag = null));
  addEventListener("pointermove", (e) => {
    target.x = (e.clientX / innerWidth - 0.5) * 2;
    target.y = (e.clientY / innerHeight - 0.5) * 2;
  });

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const t0 = performance.now();
  let running = false, visible = true, raf = 0;
  const frame = () => {
    const t = (performance.now() - t0) / 1000;
    const yaw = extra + target.x * 0.25 + Math.sin(t * 0.35) * 0.3;
    spin.rotation.y += (yaw - spin.rotation.y) * 0.06;
    spin.rotation.x += (target.y * 0.12 - spin.rotation.x) * 0.06;
    spin.position.y = Math.sin(t * 0.8) * 0.06;
    rings[0].rotation.z = 0.25 + t * 0.08;
    rings[1].rotation.z = -0.55 - t * 0.06;
    field.group.rotation.y = Math.sin(t * 0.2) * 0.08;
    field.list.forEach((c) => (c.position.y = c.userData.y + Math.sin(t * 0.6 + c.userData.phase) * 0.15));
    renderer.render(scene, camera);
  };
  const loop = () => { if (!running) return; frame(); raf = requestAnimationFrame(loop); };
  const resume = () => {
    if (still) { frame(); return; }
    if (running || !visible) return;
    running = true; loop();
  };
  const pause = () => { running = false; cancelAnimationFrame(raf); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? resume() : pause(); }).observe(canvas);
  document.addEventListener("visibilitychange", () => (document.hidden ? pause() : resume()));
  resume();
  return { pause, resume };
}
