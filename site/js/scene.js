// The 3D scene: a glass-and-metal TradeGuard shield, floating verdict cards and a field of
// green and red candles. Uses Three.js (vendor/three.module.js). Falls back to a flat SVG
// shield when WebGL isn't available, and stays still for people who prefer reduced motion.
import * as THREE from "three";
import { RoomEnvironment } from "../vendor/RoomEnvironment.js";

const GREEN = 0x59cd5f, AMBER = 0xf2c14e, RED = 0xf25555;
const CARDS = [
  { level: "OK", color: "#59cd5f", lines: ["Risk ₹1,500 · 1.5% of capital", "Within your ₹2,000 limit"], at: [-2.35, 1.15, 0.4], rot: 0.28 },
  { level: "Warning", color: "#f2c14e", lines: ["2 losses in a row, 10 min ago", "Possible revenge trade"], at: [1.95, 0.6, 0.8], rot: -0.34 },
  { level: "Breaks a rule", color: "#f25555", lines: ["Futures with no stop-loss", "The loss has no limit"], at: [-1.75, -1.45, 0.9], rot: 0.22 },
];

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

function cardTexture({ level, color, lines }) {
  const c = document.createElement("canvas");
  c.width = 640; c.height = 360;
  const g = c.getContext("2d");
  const r = 34;
  g.beginPath(); g.roundRect(6, 6, 628, 348, r);
  const grad = g.createLinearGradient(0, 0, 640, 360);
  grad.addColorStop(0, "rgba(22,34,44,0.92)"); grad.addColorStop(1, "rgba(8,13,18,0.92)");
  g.fillStyle = grad; g.fill();
  g.lineWidth = 4; g.strokeStyle = color; g.globalAlpha = 0.9; g.stroke(); g.globalAlpha = 1;
  g.fillStyle = color; g.globalAlpha = 0.16;
  g.beginPath(); g.roundRect(40, 44, level.length * 30 + 60, 76, 18); g.fill(); g.globalAlpha = 1;
  g.font = "700 50px 'IBM Plex Sans', system-ui, sans-serif"; g.fillStyle = color;
  g.fillText(level, 70, 100);
  g.font = "500 34px 'IBM Plex Sans', system-ui, sans-serif"; g.fillStyle = "#eef3f0";
  g.fillText(lines[0], 44, 200);
  g.fillStyle = "#93a69d"; g.fillText(lines[1], 44, 256);
  g.fillStyle = color; g.beginPath(); g.arc(600, 82, 10, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(89,205,95,0.55)"); grad.addColorStop(0.4, "rgba(89,205,95,0.16)"); grad.addColorStop(1, "rgba(89,205,95,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

function candles(count) {
  // A random walk of prices drawn as candles, far behind the shield.
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 1, 0.22),
    new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.2 }), count);
  const wick = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 1, 0.04),
    new THREE.MeshBasicMaterial({ color: 0x3a4a55 }), count);
  const data = [];
  let price = 0;
  for (let i = 0; i < count; i++) {
    const open = price, close = price + (Math.random() - 0.48) * 0.9;
    const hi = Math.max(open, close) + Math.random() * 0.4, lo = Math.min(open, close) - Math.random() * 0.4;
    data.push({ open, close, hi, lo, x: -16 + i * 0.5, z: -7 - Math.random() * 3 });
    price = close * 0.92;
  }
  const m = new THREE.Matrix4(), col = new THREE.Color();
  const place = (shift) => {
    data.forEach((d, i) => {
      let x = d.x - shift;
      x = ((x + 16) % 32 + 32) % 32 - 16;
      const h = Math.max(Math.abs(d.close - d.open), 0.06);
      m.makeScale(1, h, 1).setPosition(x, (d.open + d.close) / 2 - 1, d.z);
      body.setMatrixAt(i, m);
      m.makeScale(1, d.hi - d.lo, 1).setPosition(x, (d.hi + d.lo) / 2 - 1, d.z);
      wick.setMatrixAt(i, m);
    });
    body.instanceMatrix.needsUpdate = true; wick.instanceMatrix.needsUpdate = true;
  };
  data.forEach((d, i) => body.setColorAt(i, col.set(d.close >= d.open ? GREEN : RED).multiplyScalar(0.55)));
  body.instanceColor.needsUpdate = true;
  place(0);
  const group = new THREE.Group();
  group.add(body, wick);
  return { group, place };
}

export function startScene(canvas, { mode = "hero" } = {}) {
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
  scene.fog = new THREE.Fog(0x020406, 9, 22);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  scene.add(new THREE.HemisphereLight(0x9fdcff, 0x050505, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(4, 6, 8); scene.add(key);
  const gl = new THREE.PointLight(GREEN, 40, 20); gl.position.set(-3, 1, 4); scene.add(gl);
  const rl = new THREE.PointLight(RED, 18, 20); rl.position.set(4, -3, 3); scene.add(rl);

  // The shield and its check mark.
  const hero = new THREE.Group();
  const depth = 0.42;
  const shieldGeo = new THREE.ExtrudeGeometry(shieldShape(), { depth, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 8, curveSegments: 48 });
  shieldGeo.translate(0, 0, -depth / 2);
  const shield = new THREE.Mesh(shieldGeo, new THREE.MeshPhysicalMaterial({
    color: 0x0c1a12, metalness: 0.75, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08,
    emissive: 0x0a3d16, emissiveIntensity: 0.6, envMapIntensity: 1.4,
  }));
  hero.add(shield);
  const rim = new THREE.LineSegments(new THREE.EdgesGeometry(shieldGeo, 30),
    new THREE.LineBasicMaterial({ color: GREEN, transparent: true, opacity: 0.55 }));
  hero.add(rim);
  const p = (x, y) => new THREE.Vector3((x - 20) / 10, (20 - y) / 10, depth / 2 + 0.2);
  const tick = new THREE.CatmullRomCurve3([p(12, 22), p(18, 27), p(28, 15)], false, "catmullrom", 0.02);
  const tickMesh = new THREE.Mesh(new THREE.TubeGeometry(tick, 64, 0.17, 20, false),
    new THREE.MeshStandardMaterial({ color: GREEN, emissive: GREEN, emissiveIntensity: 1.6, roughness: 0.3 }));
  hero.add(tickMesh);
  for (const end of [tick.getPoint(0), tick.getPoint(1)]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 20), tickMesh.material);
    cap.position.copy(end); hero.add(cap);
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  glow.scale.set(8, 8, 1); glow.position.z = -0.8; hero.add(glow);

  // Orbiting ring of light points.
  const ringGeo = new THREE.BufferGeometry();
  const pts = [];
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    pts.push(Math.cos(a) * 2.7, Math.sin(a) * 2.7 * 0.32, Math.sin(a) * 0.6);
  }
  ringGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  const ring = new THREE.Points(ringGeo, new THREE.PointsMaterial({ color: GREEN, size: 0.045, transparent: true, opacity: 0.8 }));
  ring.rotation.x = 0.35; hero.add(ring);

  // Floating verdict cards.
  const cards = (mode === "hero" ? CARDS : CARDS.slice(0, 2)).map((c, i) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.07),
      new THREE.MeshBasicMaterial({ map: cardTexture(c), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    mesh.position.set(...c.at); mesh.rotation.y = c.rot;
    mesh.userData = { base: c.at[1], phase: i * 2.1 };
    hero.add(mesh);
    return mesh;
  });
  scene.add(hero);

  // Candles and a floor grid, only on the home page.
  let field = null;
  if (mode === "hero") {
    field = candles(64);
    scene.add(field.group);
    const grid = new THREE.GridHelper(60, 60, 0x1d3a26, 0x0f1c14);
    grid.position.y = -3.2; scene.add(grid);
  }

  // Layout follows the canvas shape: shield to the right on wide screens, above the text on phones.
  const layout = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const wide = camera.aspect > 1.15;
    if (mode === "hero") {
      hero.position.set(wide ? Math.min(3.1, camera.aspect * 1.55) : 0, wide ? 0.1 : 2.15, 0);
      hero.scale.setScalar(wide ? 1 : 0.62);
    } else {
      hero.position.set(0, 0, 0); hero.scale.setScalar(wide ? 0.85 : 0.7);
    }
  };
  const ro = new ResizeObserver(layout);
  ro.observe(canvas);
  layout();

  // Follow the pointer gently.
  const target = { x: 0, y: 0 };
  addEventListener("pointermove", (e) => {
    target.x = (e.clientX / innerWidth - 0.5) * 2;
    target.y = (e.clientY / innerHeight - 0.5) * 2;
  });

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const t0 = performance.now();
  let running = false, visible = true, raf = 0;
  const frame = () => {
    const t = (performance.now() - t0) / 1000;
    hero.rotation.y += ((target.x * 0.35 + Math.sin(t * 0.4) * 0.25) - hero.rotation.y) * 0.05;
    hero.rotation.x += ((target.y * 0.18) - hero.rotation.x) * 0.05;
    shield.position.y = Math.sin(t * 0.9) * 0.06;
    ring.rotation.z = t * 0.25;
    cards.forEach((m) => {
      m.position.y = m.userData.base + Math.sin(t * 0.8 + m.userData.phase) * 0.12;
      m.rotation.x = Math.sin(t * 0.6 + m.userData.phase) * 0.05;
    });
    if (field) field.place(t * 0.35);
    renderer.render(scene, camera);
  };
  const loop = () => {
    if (!running) return;
    frame();
    raf = requestAnimationFrame(loop);
  };
  const resume = () => {
    if (still) { frame(); return; }
    if (running || !visible) return;
    running = true; loop();
  };
  const pause = () => { running = false; cancelAnimationFrame(raf); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? resume() : pause(); }).observe(canvas);
  document.addEventListener("visibilitychange", () => (document.hidden ? pause() : resume()));
  // Redraw the card text once the web font arrives.
  document.fonts?.ready.then(() => cards.forEach((m, i) => {
    m.material.map = cardTexture((mode === "hero" ? CARDS : CARDS.slice(0, 2))[i]); m.material.needsUpdate = true;
    if (still) frame();
  }));
  resume();
  return { pause, resume };
}
