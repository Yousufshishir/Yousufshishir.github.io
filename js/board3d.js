// Smart Fire — interactive 3D model of the STM32 circuit on a drawing-sheet bench.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';

const INK = 0x1b2026, ACC = 0xf7915c;
const PARTS = ['mcu', 'dht', 'sr04', 'mq2', 'flame', 'oled', 'buzz', 'led'];
const INFO = {
  mcu: ['01 · STM32F103C8T6', 'Blue Pill microcontroller. Reads every sensor, drives the outputs.'],
  dht: ['02 · DHT11', 'Temperature and humidity sensor.'],
  sr04: ['03 · HC-SR04', 'Ultrasonic distance sensor.'],
  mq2: ['04 · MQ-2', 'Gas and smoke sensor.'],
  flame: ['05 · Flame sensor', 'Infrared flame detector.'],
  oled: ['06 · SSD1306 OLED', 'Status display over I²C, refreshed every 500 ms.'],
  buzz: ['07 · Buzzer', 'Audible alarm.'],
  led: ['08 · Red / green LEDs', 'Green for clear, red for alarm.'],
};
// footprints on the bench sheet: [x, z, w, d]
const HOME = {
  mcu: [-2.2, 1.4, 5.3, 2.2], sr04: [-3.5, -2.3, 4.5, 2.0], oled: [1.9, -1.9, 2.7, 2.8], dht: [4.9, -2.4, 1.5, 2.0],
  mq2: [4.5, 0.9, 2.0, 3.2], flame: [2.0, 2.2, 1.5, 3.0], buzz: [-0.1, -0.4, 1.3, 1.3], led: [4.4, 3.0, 1.7, 0.9],
};

function seeded(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function pcbTex(w, h, label, seed) {
  return canvasTex(Math.round(w * 140), Math.round(h * 140), (g, W, H) => {
    g.fillStyle = '#1f252b'; g.fillRect(0, 0, W, H);
    const r = seeded(seed); g.strokeStyle = '#2f3840'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 26; i++) { g.beginPath(); let x = r() * W, y = r() * H; g.moveTo(x, y); for (let k = 0; k < 3; k++) { if (k % 2) y = r() * H; else x = r() * W; g.lineTo(x, y); } g.stroke(); }
    g.strokeStyle = '#cfc9b8'; g.lineWidth = 2; g.globalAlpha = 0.5; g.strokeRect(8, 8, W - 16, H - 16); g.globalAlpha = 1;
    g.fillStyle = '#d9d3c2'; g.font = `600 ${Math.round(H * 0.075)}px "IBM Plex Mono", monospace`; g.fillText(label, 18, H - 18);
  });
}
function mat(color, o = {}) { return new THREE.MeshStandardMaterial({ color, metalness: 0.1, roughness: 0.55, ...o }); }
function box(w, h, d, m, x = 0, y = 0, z = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; }
function cyl(r, h, m, x = 0, y = 0, z = 0, seg = 32) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); c.position.set(x, y, z); return c; }
function board(w, d, label, seed, top = 0x1f252b) {
  const side = mat(0x161b20, { roughness: 0.7 });
  const m = [side, side, new THREE.MeshStandardMaterial({ map: pcbTex(w, d, label, seed), roughness: 0.5, metalness: 0.15 }), side, side, side];
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), m); b.position.y = 0.05; return b;
}
function pins(n, sp, x, z, vertical = true) {
  const g = new THREE.Group(); const metal = mat(0xcfc8b4, { metalness: 0.9, roughness: 0.28 });
  g.add(box(n * sp, 0.1, 0.14, mat(0x0e1114), x, 0.15, z));
  for (let i = 0; i < n; i++) g.add(box(0.05, 0.34, 0.05, metal, x - (n * sp) / 2 + sp / 2 + i * sp, 0.27, z));
  return g;
}
const silver = () => mat(0xc9ccd0, { metalness: 0.95, roughness: 0.25 });

export function initBoard({ wrap, canvas, pinsEl, tipEl, legendEl, btnExplode, btnFlame, reduce }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 120);
  const dirVec = new THREE.Vector3(0, 0.66, 0.75).normalize();
  camera.position.copy(dirVec).multiplyScalar(19);
  scene.add(new THREE.HemisphereLight(0xfff4e4, 0x8d9299, 0.8));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(5, 11, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 }); sun.shadow.bias = -0.0004; sun.shadow.radius = 4;
  scene.add(sun);
  const warm = new THREE.DirectionalLight(ACC, 0.7); warm.position.set(-7, 4, -5); scene.add(warm);

  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = 0.07;
  controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.38; controls.rotateSpeed = 0.7;
  canvas.style.touchAction = 'pan-y';

  const world = new THREE.Group(); scene.add(world);

  // ----- bench sheet -----
  const SW = 13, SD = 7.6;
  const sheetTex = canvasTex(1300, 760, (g, W, H) => {
    g.fillStyle = '#e6e1d2'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(27,32,38,.10)'; g.lineWidth = 1;
    for (let x = 0; x <= W; x += 50) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y <= H; y += 50) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.strokeStyle = 'rgba(27,32,38,.24)';
    for (let x = 0; x <= W; x += 250) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y <= H; y += 250) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.strokeStyle = '#1b2026'; g.lineWidth = 3; g.strokeRect(14, 14, W - 28, H - 28);
    g.font = '500 17px "IBM Plex Mono", monospace'; g.fillStyle = 'rgba(27,32,38,.7)';
    g.fillText('BENCH 01 — SMART FIRE · SCALE 1:1', 34, H - 34);
    g.setLineDash([8, 6]); g.lineWidth = 2; g.strokeStyle = 'rgba(247,145,92,.85)'; g.fillStyle = 'rgba(247,145,92,.95)';
    g.font = '600 18px "IBM Plex Mono", monospace';
    PARTS.forEach((id, i) => {
      const [x, z, w, d] = HOME[id]; const px = (x + SW / 2) * 100, pz = (z + SD / 2) * 100;
      g.strokeRect(px - (w / 2) * 100 - 14, pz - (d / 2) * 100 - 14, w * 100 + 28, d * 100 + 28);
      g.fillText(String(i + 1).padStart(2, '0'), px - (w / 2) * 100 - 8, pz - (d / 2) * 100 - 22);
    });
  });
  const sideM = mat(0xd5cfbd, { roughness: 0.8 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(SW, 0.3, SD), [sideM, sideM, new THREE.MeshStandardMaterial({ map: sheetTex, roughness: 0.9 }), sideM, sideM, sideM]);
  slab.position.y = -0.15; slab.receiveShadow = true; world.add(slab);

  // ----- modules -----
  const parts = {}; const meshesByPart = [];
  const reg = (id, g) => {
    const [x, z] = HOME[id]; g.position.set(x, 0, z); g.userData.partId = id;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (!o.userData.shared) o.material = Array.isArray(o.material) ? o.material : o.material; } });
    world.add(g); parts[id] = { id, g, home: g.position.clone(), off: new THREE.Vector3(), hl: 0, box: null, anchor: new THREE.Vector3() };
  };

  // 01 STM32 Blue Pill
  { const g = new THREE.Group();
    g.add(board(5.3, 2.2, 'STM32F103C8T6 · BLUE PILL', 11));
    const chipTop = canvasTex(256, 256, (c) => { c.fillStyle = '#0d1013'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#9aa0a6'; c.font = '600 30px "IBM Plex Mono",monospace'; c.fillText('STM32', 40, 100); c.fillText('F103', 40, 140); c.fillText('C8T6', 40, 180); c.beginPath(); c.arc(32, 32, 9, 0, 7); c.fill(); });
    const ch = [mat(0x0d1013), mat(0x0d1013), new THREE.MeshStandardMaterial({ map: chipTop, roughness: 0.45 }), mat(0x0d1013), mat(0x0d1013), mat(0x0d1013)];
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.95), ch); chip.position.set(0.35, 0.16, 0); g.add(chip);
    const lead = mat(0xb9b6ac, { metalness: 0.9, roughness: 0.3 });
    for (let i = 0; i < 12; i++) { const o = -0.5 + (i + 0.5) * (1 / 12); [[o, -0.52, 0.04, 0.12], [o, 0.52, 0.04, 0.12]].forEach(([dx, dz]) => g.add(box(0.04, 0.025, 0.12, lead, 0.35 + dx, 0.12, dz))); [[-0.52, o], [0.52, o]].forEach(([dx, dz]) => g.add(box(0.12, 0.025, 0.04, lead, 0.35 + dx, 0.12, dz))); }
    g.add(box(0.42, 0.11, 0.16, silver(), 1.55, 0.155, 0.15));
    g.add(box(0.75, 0.26, 0.6, silver(), -2.4, 0.23, 0));
    g.add(box(0.22, 0.12, 0.22, mat(0x3a4148), -1.4, 0.16, 0.5)); g.add(cyl(0.07, 0.05, silver(), -1.4, 0.24, 0.5, 16));
    g.add(pins(20, 0.25, 0, -0.95)); g.add(pins(20, 0.25, 0, 0.95));
    reg('mcu', g); }

  // 02 DHT11
  { const g = new THREE.Group(); g.add(board(1.5, 2.0, 'DHT11', 21));
    const top = canvasTex(128, 160, (c, W, H) => { c.fillStyle = '#f7915c'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) c.fillRect(14 + x * 18, 16 + y * 17, 9, 11); });
    const om = mat(0xf7915c, { roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.5, 1.45), [om, om, new THREE.MeshStandardMaterial({ map: top, roughness: 0.6 }), om, om, om]); body.position.set(0, 0.35, -0.1); g.add(body);
    g.add(pins(3, 0.25, 0, 0.88)); reg('dht', g); }

  // 03 HC-SR04
  { const g = new THREE.Group(); g.add(board(4.5, 2.0, 'HC-SR04', 31));
    const can = (x) => { const c = new THREE.Group(); c.add(cyl(0.8, 0.75, silver(), 0, 0.475, 0, 40)); c.add(cyl(0.64, 0.02, mat(0x0f1215, { roughness: 0.9 }), 0, 0.86, 0, 40)); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.018, 8, 48), mat(0xe6e0cf, { metalness: 0.9, roughness: 0.3 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.87; c.add(ring); c.position.x = x; return c; };
    g.add(can(-1.2), can(1.2)); g.add(box(0.7, 0.1, 0.5, mat(0x0d1013), 0, 0.15, -0.2)); g.add(box(0.5, 0.12, 0.14, silver(), 0, 0.16, 0.45));
    g.add(pins(4, 0.25, 0, 0.9)); reg('sr04', g); }

  // 04 MQ-2
  { const g = new THREE.Group(); g.add(board(2.0, 3.2, 'MQ-2', 41)); g.children[0].rotation.y = 0;
    const meshTop = canvasTex(128, 128, (c) => { c.fillStyle = '#9ea3a8'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#4b535c'; for (let y = 4; y < 128; y += 8) for (let x = 4; x < 128; x += 8) { c.beginPath(); c.arc(x, y, 2.2, 0, 7); c.fill(); } });
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.62, 40), [silver(), new THREE.MeshStandardMaterial({ map: meshTop, metalness: 0.7, roughness: 0.4 }), silver()]); can.position.set(0, 0.41, -0.6); g.add(can);
    g.add(box(0.5, 0.3, 0.5, mat(0xcfc8b4, { roughness: 0.5 }), 0.4, 0.25, 0.85)); g.add(cyl(0.12, 0.02, mat(0x1b2026), 0.4, 0.41, 0.85, 20));
    const p = pins(4, 0.25, 0, 0); p.rotation.y = Math.PI / 2; p.position.set(-0.95, 0, 0.45); g.add(p);
    reg('mq2', g); }

  // 05 Flame sensor
  { const g = new THREE.Group(); g.add(board(1.5, 3.0, 'FLAME', 51));
    g.add(cyl(0.2, 0.45, mat(0x0d1013, { roughness: 0.3 }), -0.1, 0.32, 0.85, 24)); const dome = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x0d1013, { roughness: 0.15, metalness: 0.4 })); dome.position.set(-0.1, 0.545, 0.85); g.add(dome);
    g.add(box(0.5, 0.32, 0.5, mat(0xcfc8b4, { roughness: 0.5 }), 0.3, 0.26, -0.4)); g.add(cyl(0.11, 0.02, mat(0x1b2026), 0.3, 0.43, -0.4, 20));
    g.add(box(0.5, 0.1, 0.4, mat(0x0d1013), -0.3, 0.15, -0.9));
    const p = pins(4, 0.25, 0, -1.4); g.add(p); reg('flame', g); }

  // 06 OLED
  const oledCanvas = document.createElement('canvas'); oledCanvas.width = 512; oledCanvas.height = 256;
  // the same screen, shown large in a corner of the model so it can be read
  oledCanvas.className = 'oled-zoom'; oledCanvas.setAttribute('aria-hidden', 'true'); wrap.append(oledCanvas);
  const oledTex = new THREE.CanvasTexture(oledCanvas); oledTex.colorSpace = THREE.SRGBColorSpace; oledTex.anisotropy = 8;
  { const g = new THREE.Group(); g.add(board(2.7, 2.8, 'SSD1306 · I2C', 61));
    g.add(box(2.3, 0.07, 1.35, mat(0x05070a, { roughness: 0.15, metalness: 0.3 }), 0, 0.135, -0.3));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05), new THREE.MeshBasicMaterial({ map: oledTex })); scr.rotation.x = -Math.PI / 2; scr.position.set(0, 0.176, -0.3); scr.userData.shared = true; g.add(scr);
    g.add(pins(4, 0.25, 0, 1.25)); reg('oled', g); }

  // 07 Buzzer
  { const g = new THREE.Group(); g.add(cyl(0.62, 0.56, mat(0x101316, { roughness: 0.4 }), 0, 0.28, 0, 40)); g.add(cyl(0.1, 0.02, mat(0x000000), 0, 0.57, 0, 16));
    const plus = canvasTex(64, 64, (c) => { c.fillStyle = '#101316'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#cfc9b8'; c.fillRect(28, 12, 8, 40); c.fillRect(12, 28, 40, 8); });
    const mk = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: plus })); mk.rotation.x = -Math.PI / 2; mk.position.set(0.38, 0.575, -0.3); g.add(mk);
    reg('buzz', g); }

  // 08 LEDs
  const OFF_G = new THREE.Color(0x1d4a31), ON_G = new THREE.Color(0x2fd46f), OFF_R = new THREE.Color(0x5a1f1d), ON_R = new THREE.Color(0xff3b30);
  const ledGlow = {}, ledLights = {}; let ledRedMat, ledGreenMat;
  { const g = new THREE.Group();
    const mk = (x, color, emissive) => { const m = new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0.2, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.92 });
      const l = new THREE.Group(); l.add(cyl(0.2, 0.06, m, 0, 0.03, 0, 24)); l.add(cyl(0.14, 0.26, m, 0, 0.19, 0, 24)); const d = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m); d.position.y = 0.32; l.add(d);
      l.add(box(0.03, 0.3, 0.03, silver(), -0.05, -0.1, 0)); l.add(box(0.03, 0.2, 0.03, silver(), 0.05, -0.05, 0));
      l.position.set(x, 0, -0.1); g.add(l); return m; };
    ledGreenMat = mk(-0.45, 0x2fbf6a, 0x18e060); ledRedMat = mk(0.45, 0xe53935, 0xff1a14);
    ledGreenMat.toneMapped = false; ledRedMat.toneMapped = false;   // keep the colour saturated, never washed out to white
    g.add(box(0.5, 0.1, 0.2, mat(0xcfc8b4, { roughness: 0.6 }), -0.45, 0.05, 0.28)); g.add(box(0.5, 0.1, 0.2, mat(0xcfc8b4, { roughness: 0.6 }), 0.45, 0.05, 0.28));
    reg('led', g);
    const glow = (col) => { const t = canvasTex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, col); gr.addColorStop(1, col.replace(/,[^,]*\)$/, ',0)')); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, toneMapped: false })); s.scale.setScalar(1.3); return s; };
    ledGlow.g = glow('rgba(30,230,100,.9)'); ledGlow.r = glow('rgba(255,30,20,.95)');
    ledGlow.w = glow('rgba(255,40,25,.6)'); ledGlow.w.scale.setScalar(4.2); ledGlow.w.position.set(0.45, 0.5, -0.1); g.add(ledGlow.w);   // wide red warning halo
    ledLights.r = new THREE.PointLight(0xff2a1a, 0, 11, 1.4); ledLights.r.position.set(0.45, 1.1, 0.1); g.add(ledLights.r);
    ledLights.g = new THREE.PointLight(0x2bff7a, 0, 5, 1.6); ledLights.g.position.set(-0.45, 0.9, 0.1); g.add(ledLights.g);
    ledGlow.g.position.set(-0.45, 0.36, -0.1); ledGlow.r.position.set(0.45, 0.36, -0.1); g.add(ledGlow.g, ledGlow.r); }

  // flame prop (appears on simulate)
  const flameGrp = new THREE.Group();
  { const outer = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 20), new THREE.MeshBasicMaterial({ color: 0xf7915c, transparent: true, opacity: 0.9 }));
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 16), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.95 })); inner.position.y = -0.08;
    flameGrp.add(outer, inner); flameGrp.position.set(0.9, 1.0, 1.9); flameGrp.visible = false; flameGrp.userData.outer = outer; world.add(flameGrp);
    const stick = cyl(0.07, 0.6, mat(0xe9e3d2, { roughness: 0.8 }), 0.9, 0.3, 1.9, 16); stick.castShadow = true; stick.visible = false; world.add(stick); flameGrp.userData.stick = stick; }

  // ----- wires -----
  const mcuHome = HOME.mcu; const hx = (i) => mcuHome[0] - 2.375 + i * 0.25;
  const back = (i) => new THREE.Vector3(hx(i), 0.44, mcuHome[1] - 0.95);
  const front = (i) => new THREE.Vector3(hx(i), 0.44, mcuHome[1] + 0.95);
  const wp = (id, dx, dz, y = 0.4) => new THREE.Vector3(HOME[id][0] + dx, y, HOME[id][1] + dz);
  const WIRES = [
    { a: back(3), b: wp('sr04', -0.375, 0.9), c: 0x4b535c, h: 1.3 }, { a: back(4), b: wp('sr04', -0.125, 0.9), c: 0x1b2026, h: 1.0 },
    { a: back(12), b: wp('oled', -0.375, 1.25), c: ACC, h: 1.3 }, { a: back(13), b: wp('oled', -0.125, 1.25), c: ACC, h: 1.05 },
    { a: back(9), b: wp('dht', 0, 0.88), c: 0x4b535c, h: 1.6 }, { a: back(7), b: new THREE.Vector3(HOME.buzz[0] - 0.55, 0.45, HOME.buzz[1] + 0.2), c: 0x1b2026, h: 0.9 },
    { a: front(15), b: wp('mq2', -0.95, 0.45 - 0.375), c: 0x4b535c, h: 1.2 }, { a: back(17), b: wp('flame', -0.375, -1.4), c: 0x1b2026, h: 1.1 },
    { a: front(17), b: new THREE.Vector3(HOME.led[0] - 0.45, 0.15, HOME.led[1] + 0.3), c: 0x4b535c, h: 0.9 }, { a: front(18), b: new THREE.Vector3(HOME.led[0] + 0.45, 0.15, HOME.led[1] + 0.3), c: 0x1b2026, h: 0.7 },
  ];
  const wireGrp = new THREE.Group(); world.add(wireGrp);
  const pulses = new THREE.Group(); world.add(pulses);
  const pulseMat = new THREE.MeshBasicMaterial({ color: ACC });
  WIRES.forEach((w, i) => {
    const mid = w.a.clone().lerp(w.b, 0.5); mid.y = w.h;
    const curve = new THREE.CatmullRomCurve3([w.a, w.a.clone().setY(w.a.y + 0.35), mid, w.b.clone().setY(w.b.y + 0.35), w.b], false, 'catmullrom', 0.5);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.028, 6, false), new THREE.MeshStandardMaterial({ color: w.c, roughness: 0.55, transparent: true }));
    m.castShadow = true; wireGrp.add(m); w.mesh = m; w.curve = curve;
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), pulseMat); p.userData.u = (i * 0.137) % 1; p.userData.sp = 0.16 + (i % 4) * 0.035; pulses.add(p); w.pulse = p;
  });

  // leader lines for the exploded view
  const leaderG = new THREE.Group(); world.add(leaderG); leaderG.visible = false;
  const leaders = PARTS.filter((p) => p !== 'mcu').map((id) => { const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]); const l = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: INK, dashSize: 0.1, gapSize: 0.08, transparent: true, opacity: 0.6 })); leaderG.add(l); return { id, l }; });

  // explode offsets + anchors + highlight boxes
  const EXP = { mcu: [0, 0.2, 1.0], dht: [1.3, 3.2, -0.6], sr04: [-1.6, 2.4, -1.2], mq2: [1.8, 2.4, 0.8], flame: [0.2, 1.7, 1.6], oled: [0.2, 3.7, -1.2], buzz: [-0.8, 1.9, -0.5], led: [1.2, 1.5, 1.2] };
  world.updateMatrixWorld(true);
  PARTS.forEach((id) => {
    const p = parts[id]; p.off.set(...EXP[id]);
    const b = new THREE.Box3().setFromObject(p.g); const size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    p.size = size; p.center = p.g.worldToLocal(c.clone()); p.anchor = p.g.worldToLocal(new THREE.Vector3(c.x, b.max.y + 0.05, c.z));
    const hb = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x + 0.2, size.y + 0.2, size.z + 0.2)), new THREE.LineBasicMaterial({ color: ACC, depthTest: false, transparent: true, opacity: 0 }));
    hb.position.copy(p.center); hb.renderOrder = 10; p.g.add(hb); p.hb = hb;
  });

  // ----- badges -----
  const badges = PARTS.map((id, i) => { const el = document.createElement('span'); el.className = 'pin'; el.textContent = String(i + 1).padStart(2, '0'); pinsEl.appendChild(el); return el; });
  const legendRows = Object.fromEntries([...legendEl.querySelectorAll('li')].map((li) => [li.dataset.part, li]));

  // ----- OLED drawing -----
  let alert = false, tick = false, fontReady = false;
  document.fonts?.load('600 16px "IBM Plex Mono"').then(() => { fontReady = true; drawOled(); }).catch(() => {});
  let temp = 29, hum = 64;                     // simulated readings, like a DHT11 would give
  function drawOled() {
    const c = oledCanvas.getContext('2d'); const bg = '#04060a', ink = '#dfeaf5';
    const inv = alert && tick;                  // the whole screen flashes during an alert
    const fg = inv ? bg : ink;
    const text = (t, x, y, size, align = 'left', w = 600) => { c.font = `${w} ${size}px "IBM Plex Mono", monospace`; c.textAlign = align; c.fillText(t, x, y); };
    c.setTransform(2, 0, 0, 2, 0, 0); c.textBaseline = 'middle';
    c.fillStyle = inv ? ink : bg; c.fillRect(0, 0, 256, 128); c.fillStyle = fg;
    if (alert) {
      text('FIRE!', 128, 36, 52, 'center', 700);
      text('FLAME DETECTED', 128, 73, 19, 'center', 700);
      c.fillRect(8, 87, 240, 2);
      text(`TEMP ${temp}\u00b0C`, 128, 108, 24, 'center', 700);
    } else {
      text('SMART FIRE MONITOR', 128, 11, 14, 'center');
      c.fillRect(8, 22, 240, 2);
      text(`${temp}\u00b0C`, 12, 58, 46, 'left', 700);
      text('TEMP', 244, 44, 13, 'right'); text(`HUM ${hum}%`, 244, 70, 17, 'right');
      c.fillRect(8, 88, 240, 2);
      text('DIST OK  GAS OK  FLAME OK', 128, 108, 13, 'center');
      if (tick) c.fillRect(246, 6, 5, 5);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    oledTex.needsUpdate = true;
  }
  // readings drift a little; with a flame they climb, then cool down again
  function sense() {
    if (alert) { temp = Math.min(68, temp + 4); hum = Math.max(31, hum - 4); }
    else if (temp > 30) { temp = Math.max(30, temp - 3); hum = Math.min(63, hum + 3); }
    else if (Math.random() < 0.12) { temp = temp === 29 ? 30 : 29; hum = temp === 29 ? 64 : 63; }
  }
  drawOled();

  // ----- buzzer waves -----
  const waves = []; const waveGeo = new THREE.RingGeometry(0.66, 0.7, 48);
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({ color: ACC, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; world.add(m); waves.push({ m, t: -1 }); }

  // ----- state -----
  let explode = 0, explodeT = 0, hover = null, ext = null;
  const setHover = (id, fromLegend) => {
    if (hover === id) return; hover = id;
    PARTS.forEach((p, i) => { badges[i].classList.toggle('on', p === id); legendRows[p]?.classList.toggle('on', p === id); });
    if (id) { tipEl.textContent = `${INFO[id][0]} — ${INFO[id][1]}`; tipEl.classList.add('on'); } else tipEl.classList.remove('on');
    paused = !!id || pointerIn;
  };
  let pointerIn = false, paused = false;
  btnExplode.addEventListener('click', () => { explodeT = explodeT ? 0 : 1; btnExplode.setAttribute('aria-pressed', explodeT ? 'true' : 'false'); btnExplode.textContent = explodeT ? 'Assemble' : 'Explode view'; });
  btnFlame.addEventListener('click', () => { alert = !alert; btnFlame.setAttribute('aria-pressed', alert ? 'true' : 'false'); btnFlame.textContent = alert ? 'Clear flame' : 'Simulate flame'; flameGrp.visible = alert; flameGrp.userData.stick.visible = alert; drawOled(); });
  legendEl.addEventListener('pointerover', (e) => { const li = e.target.closest('li[data-part]'); if (li) { ext = li.dataset.part; setHover(ext, true); } });
  legendEl.addEventListener('pointerleave', () => { ext = null; setHover(null); });

  // raycast hover
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2(); let moved = false, mx = 0, my = 0;
  canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; moved = true; });
  canvas.addEventListener('pointerenter', () => { pointerIn = true; paused = true; });
  canvas.addEventListener('pointerleave', () => { pointerIn = false; if (!ext) setHover(null); paused = false; });
  const pickables = PARTS.map((id) => parts[id].g);

  // ----- sizing -----
  let W = 1, H = 1;
  function fit() {
    const r = wrap.getBoundingClientRect(); W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    renderer.setSize(W, H, false); camera.aspect = W / H;
    const f = Math.tan((camera.fov * Math.PI) / 360) * 2; const d = Math.max(13.2 / camera.aspect / f, 9.2 / f) * 1.02;
    const off = camera.position.clone().sub(controls.target).normalize(); camera.position.copy(controls.target).addScaledVector(off, d);
    camera.updateProjectionMatrix(); controls.update();
  }
  new ResizeObserver(fit).observe(wrap); fit();

  // ----- loop -----
  const v = new THREE.Vector3(); let visible = false, raf = 0, last = performance.now(), time = 0, autoT = 0, accT = 0, blink = 0;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; time += dt;
    if (!paused && !reduce) autoT += dt;
    world.rotation.y = reduce ? 0 : Math.sin(autoT * 0.22) * 0.42;
    explode += (explodeT - explode) * Math.min(1, dt * 4.2); const e = explode * explode * (3 - 2 * explode);
    PARTS.forEach((id) => { const p = parts[id]; p.g.position.copy(p.home).addScaledVector(p.off, e); p.hl += ((hover === id ? 1 : 0) - p.hl) * Math.min(1, dt * 14); p.hb.material.opacity = p.hl; p.hb.scale.setScalar(1.06 - 0.06 * p.hl); });
    camera.zoom = 1 - 0.27 * e; camera.updateProjectionMatrix();
    leaderG.visible = e > 0.02;
    leaders.forEach(({ id, l }) => { const p = parts[id]; const a = l.geometry.attributes.position; a.setXYZ(0, p.home.x, 0.02, p.home.z); a.setXYZ(1, p.g.position.x, p.g.position.y, p.g.position.z); a.needsUpdate = true; l.computeLineDistances(); l.material.opacity = 0.6 * e; });
    wireGrp.children.forEach((m) => { m.material.opacity = 1 - e; m.visible = e < 0.98; }); pulses.visible = e < 0.5;
    // pulses
    WIRES.forEach((w) => { const sp = w.pulse.userData.sp * (alert && w === WIRES[7] ? 3.2 : 1); w.pulse.userData.u = (w.pulse.userData.u + dt * sp) % 1; w.pulse.position.copy(w.curve.getPointAt(w.pulse.userData.u)); w.pulse.scale.setScalar(alert && w === WIRES[7] ? 1.5 : 1); w.pulse.visible = e < 0.5; });
    // OLED refresh (500 ms)
    blink += dt; if (blink >= 0.5) { blink -= 0.5; tick = !tick; sense(); drawOled(); }
    // LEDs
    const gOn = alert ? 0 : 1, rOn = alert ? (tick ? 1 : 0.2) : 0, k = Math.min(1, dt * 12);
    ledGreenMat.emissiveIntensity += ((0.12 + gOn * 0.95) - ledGreenMat.emissiveIntensity) * k;
    ledRedMat.emissiveIntensity += ((0.1 + rOn * 1.1) - ledRedMat.emissiveIntensity) * k;
    ledGlow.g.material.opacity += (gOn * 0.7 - ledGlow.g.material.opacity) * k;
    ledGlow.r.material.opacity += (rOn * 0.95 - ledGlow.r.material.opacity) * k;
    ledGlow.w.material.opacity += (rOn * 0.6 - ledGlow.w.material.opacity) * k;
    ledGreenMat.color.lerpColors(OFF_G, ON_G, Math.max(0, Math.min(1, (ledGreenMat.emissiveIntensity - 0.12) / 0.95)));
    ledRedMat.color.lerpColors(OFF_R, ON_R, Math.max(0, Math.min(1, (ledRedMat.emissiveIntensity - 0.1) / 1.1)));
    ledLights.r.intensity += (rOn * 26 - ledLights.r.intensity) * k;
    ledLights.g.intensity += (gOn * 2.5 - ledLights.g.intensity) * k;
    const bz = parts.buzz.g; bz.rotation.z = alert ? Math.sin(time * 70) * 0.025 : 0;
    if (alert) { accT += dt; if (accT > 0.5) { accT = 0; const w = waves.find((x) => x.t < 0); if (w) { w.t = 0; } } }
    waves.forEach((w) => { if (w.t >= 0) { w.t += dt / 1.1; const s = 1 + w.t * 2.6; w.m.scale.setScalar(s); w.m.position.set(parts.buzz.g.position.x, 0.62, parts.buzz.g.position.z); w.m.material.opacity = (1 - w.t) * 0.8; if (w.t >= 1) { w.t = -1; w.m.material.opacity = 0; } } });
    // flame flicker
    if (flameGrp.visible) { const f = 1 + Math.sin(time * 18) * 0.12 + Math.sin(time * 31) * 0.08; flameGrp.scale.set(1 / f, f, 1 / f); flameGrp.rotation.y = time * 3; }
    controls.update(); world.updateMatrixWorld(true);
    // hover pick
    if (moved && !ext) { moved = false; ndc.set((mx / W) * 2 - 1, -(my / H) * 2 + 1); ray.setFromCamera(ndc, camera); const hit = ray.intersectObjects(pickables, true).find((h) => h.object.isMesh); let id = null; if (hit) { let o = hit.object; while (o && !o.userData.partId) o = o.parent; id = o ? o.userData.partId : null; } setHover(id); canvas.style.cursor = id ? 'pointer' : ''; }
    // badges
    PARTS.forEach((id, i) => { const p = parts[id]; v.copy(p.anchor); p.g.localToWorld(v); v.y += 0.35; v.project(camera); badges[i].style.transform = `translate(${((v.x * 0.5 + 0.5) * W).toFixed(1)}px,${((-v.y * 0.5 + 0.5) * H).toFixed(1)}px)`; });
    renderer.render(scene, camera);
  }
  function loop(now) { frame(now); raf = visible && !document.hidden ? requestAnimationFrame(loop) : 0; }
  function start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  new IntersectionObserver((ens) => { visible = ens[ens.length - 1].isIntersecting; if (visible) start(); }, { rootMargin: '80px' }).observe(wrap);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) start(); });
  window.__board = { frame, setHover, parts, camera, controls, renderer, get visible() { return visible; }, get raf() { return raf; } };
  return { renderer };
}
