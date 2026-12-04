/* Rose's own office at night. Rose (the game's model) sits at her desk, and the page lays her
   layout program over the monitor. Exposes window.OFFICE3D = { start, sleep, stop, onSit, seated }. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2, V3 = THREE.Vector3, $ = s => document.querySelector(s);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, damp = THREE.MathUtils.damp;
const angLerp = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; };

const canvas = $('#officeCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.44; renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05060a); scene.fog = new THREE.Fog(0x05060a, 14, 40);
const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);

/* lights: the city through the glass, her lamp, her screen, a whisper from the emergency fittings */
scene.add(new THREE.HemisphereLight(0xcfd6ff, 0x1a1012, 0.1));
const city = new THREE.DirectionalLight(0x9a8cff, 0.35); city.position.set(-1, 3, -6); scene.add(city, city.target);
const lamp = new THREE.SpotLight(0xffd9a0, 24, 10, Math.PI * 0.42, 0.6, 2); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.002; scene.add(lamp, lamp.target);
const lampFill = new THREE.PointLight(0xffd9a0, 2.5, 4, 2); scene.add(lampFill);
const screenLight = new THREE.PointLight(0x8fb0ff, 6, 3.5, 2); scene.add(screenLight);
const fill = new THREE.PointLight(0xffe2c0, 0.1, 7, 2); fill.position.set(0.4, 2.6, 0.3); scene.add(fill);

/* her office: a small room of her own at night. A white molded pod with round windows onto the city, a shelf niche, a bed under dark red velvet,
   warm lamps, a plant, Pip asleep in his bed. Built here from simple shapes, so it loads at once. */
const ROOM = { W: 4.4, D: 4.4, H: 3.4 }, SOLIDS = [];
let desk = null, screenMesh = null, seat = new V3(), ready = false;
let STATUS = '', ERR = null;
function fail(e){ ERR = (e && (e.message || String(e))) || 'unknown error'; STATUS = 'could not build the office: ' + ERR; console.error('office', e); window.dispatchEvent(new CustomEvent('officefail', { detail: ERR })); }
const TEXL = new THREE.TextureLoader();
function canvasTex(w, h, draw){ const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function artTex(src){ const t = TEXL.load(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function rnd(seed){ return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
function buildOffice(){
  /* her room: one white molded pod, the walls running up into the ceiling without a corner. Round windows onto the city at night,
     a shelf niche pressed into the wall, a desk that grows out of it, an oval bed under dark red velvet. Warm lamps, no overhead light. */
  const g = new THREE.Group(); scene.add(g); const R = rnd(42), RX = 3.2, RY = 2.3, CY = 1.1;
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, envMapIntensity: 0.25, ...o });
  const gloss = (color = 0xe2ded4, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.2, ...o });
  const add = (geo, m, x, y, z, parent = g, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const box = (w, h, d, m, x, y, z, parent = g) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, parent);
  const solid = o => { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); b.min.y = 0; SOLIDS.push(b); };
  const glowM = (hex, k = 1.6) => { const m = new THREE.MeshBasicMaterial({ color: hex, toneMapped: false }); m.color.multiplyScalar(k); return m; };
  const WHITE = gloss(0xb9b5ac), RED = new THREE.MeshPhysicalMaterial({ color: 0x5c0f1a, roughness: 0.85, metalness: 0, sheen: 1, sheenColor: new THREE.Color(0xc0303c), sheenRoughness: 0.45, envMapIntensity: 0.2 }), DARK = mat(0x15151a, { roughness: 0.35, metalness: 0.3 });
  /* how far the wall is from the middle at height y, and a point on it looking at the middle */
  const wallR = y => RX * Math.sqrt(Math.max(0, 1 - ((y - CY) / RY) ** 2));
  const onWall = (az, y, inset = 0.94) => { const rr = wallR(y) * inset; return new V3(Math.sin(az) * rr, y, -Math.cos(az) * rr); };
  const atWall = (az, y, inset) => { const o = new THREE.Group(); o.position.copy(onWall(az, y, inset)); o.lookAt(0, y, 0); g.add(o); return o; };

  /* the shell: an egg, bulged a little here and there so it reads as poured, not built */
  const shellG = new THREE.SphereGeometry(1, 72, 48), sp = shellG.attributes.position;
  for (let i = 0; i < sp.count; i++){ const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i), th = Math.atan2(x, z), k = 1 + 0.015 * Math.sin(th * 3 + 1) * Math.cos(y * 3) + 0.01 * Math.sin(th * 5 + y * 4); sp.setXYZ(i, x * RX * k, y * RY, z * RX * k); }
  shellG.computeVertexNormals(); const shell = add(shellG, gloss(0x8d8a84, { side: THREE.BackSide }), 0, CY, 0); shell.castShadow = false;
  const floor = add(new THREE.CircleGeometry(3.3, 64), gloss(0x6e6b66, { roughness: 0.22 }), 0, 0, 0, g, -Math.PI / 2); floor.castShadow = false;
  /* one poured arch crossing behind the bed, from floor to floor */
  add(new THREE.TorusGeometry(2.35, 0.17, 16, 64, Math.PI), WHITE, -0.25, -0.05, -1.75, g, 0, 0.42, 0);

  /* the windows: holes in the shell with a fat rounded rim, the city behind them */
  const night = canvasTex(1024, 768, (c, w, h) => { const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#05060f'); sky.addColorStop(1, '#141024'); c.fillStyle = sky; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++){ c.fillStyle = `rgba(255,255,255,${0.2 + R() * 0.6})`; c.fillRect(R() * w, R() * h * 0.5, 1.5, 1.5); }
    for (let layer = 0; layer < 2; layer++){ let x = -20; while (x < w){ const bw = 50 + R() * 90, bh = (layer ? 220 : 140) + R() * (layer ? 300 : 200); c.fillStyle = layer ? '#07070d' : '#0e0d18'; c.fillRect(x, h - bh, bw, bh);
        for (let yy = h - bh + 12; yy < h - 8; yy += 16) for (let xx = x + 8; xx < x + bw - 8; xx += 13){ if (R() < 0.6) continue; c.fillStyle = ['#ffd27a', '#ffe9b0', '#ffb070', '#bfe6ff'][Math.floor(R() * 4)]; c.globalAlpha = 0.5 + R() * 0.5; c.fillRect(xx, yy, 6, 8); c.globalAlpha = 1; }
        x += bw + 4 + R() * 10; } } });
  const windowAt = (az, y, rx, ry) => { const o = atWall(az, y, 0.955); const pane = add(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ map: night }), 0, 0, 0, o); pane.scale.set(rx, ry, 1); pane.castShadow = false;
    const rim = add(new THREE.TorusGeometry(1, 0.13, 14, 56), WHITE, 0, 0, 0.02, o); rim.scale.set(rx, ry, 1.6); };
  windowAt(-0.2, 1.75, 0.82, 0.62); windowAt(-1.1, 1.5, 0.46, 0.46); windowAt(0.62, 2.05, 0.27, 0.27); windowAt(-1.95, 1.9, 0.36, 0.5);

  /* the shelf niche: a tall rounded recess, white boards, her books and prints from the issue */
  { const o = atWall(-0.74, 1.12, 0.93), W2 = 0.78, H2 = 1.86; const back = add(new THREE.PlaneGeometry(W2, H2), mat(0x0c0c10, { roughness: 1 }), 0, 0, 0, o); back.castShadow = false;
    [[W2 + 0.2, 0.1, 0, H2 / 2 + 0.03], [W2 + 0.2, 0.1, 0, -H2 / 2 - 0.03]].forEach(([w, h, x, y]) => add(new THREE.CapsuleGeometry(h / 2, w - h, 6, 12), WHITE, x, y, 0.05, o, 0, 0, Math.PI / 2));
    [-1, 1].forEach(k => add(new THREE.CapsuleGeometry(0.06, H2, 6, 12), WHITE, k * (W2 / 2 + 0.05), 0, 0.05, o));
    const cols = [0xb3202c, 0x2f4a7a, 0xe8d9a8, 0x1f6a55, 0xd98a2b, 0x6b2f55, 0xe9e6de, 0x3a3a44];
    for (let s = 0; s < 5; s++){ const sy = -H2 / 2 + 0.16 + s * 0.36; box(W2, 0.03, 0.2, WHITE, 0, sy, 0.1, o); let x = s === 4 ? 0.12 : -W2 / 2 + 0.05;
      if (s === 2){ ['chrome-a', 'garment-0'].forEach((id, i) => { const p = add(new THREE.PlaneGeometry(0.22, 0.29), mat(0xffffff, { map: artTex(`art/${id}.jpg?v=2`), roughness: 0.6 }), -0.18 + i * 0.34, sy + 0.17, 0.12, o, -0.12, 0, 0); p.castShadow = false; }); continue; }
      if (s === 4){ box(0.3, 0.2, 0.03, DARK, -0.12, sy + 0.12, 0.14, o); add(new THREE.PlaneGeometry(0.27, 0.17), glowM(0x9fc4ff, 0.9), -0.12, sy + 0.12, 0.158, o).castShadow = false; }
      while (x < W2 / 2 - 0.06){ const t = 0.03 + R() * 0.035, h = 0.2 + R() * 0.1; if (R() < 0.18){ x += 0.06; continue; } box(t, h, 0.15, mat(cols[Math.floor(R() * cols.length)], { roughness: 0.75 }), x + t / 2, sy + 0.015 + h / 2, 0.1, o).rotation.z = R() < 0.12 ? 0.18 : 0; x += t + 0.004; } }
    const bulb = add(new THREE.SphereGeometry(0.035, 10, 8), glowM(0xffd9a0, 2.2), 0, H2 / 2 + 0.22, 0.12, o); bulb.castShadow = false; const lt = new THREE.PointLight(0xffc98a, 2.2, 3.2, 2); lt.position.set(0, H2 / 2 + 0.2, 0.35); o.add(lt); }

  /* a long shelf of books high on the wall, following the curve, with two little lamps */
  { const y = 2.62, rail = []; for (let i = 0; i < 42; i++){ const az = -1.6 + i * 0.03, p = onWall(az, y, 0.93), h = 0.2 + R() * 0.1, b = box(0.035 + R() * 0.03, h, 0.15, mat([0xb3202c, 0x2f4a7a, 0xe8d9a8, 0x1f6a55, 0xd98a2b, 0x3a3a44, 0x7a1f2a][Math.floor(R() * 7)], { roughness: 0.75 }), p.x, y + h / 2, p.z); b.rotation.y = -az; b.castShadow = false; }
    for (let i = -2; i < 45; i++) rail.push(onWall(-1.6 + i * 0.03, y - 0.02, 0.93)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), 60, 0.035, 8), WHITE, 0, 0, 0).castShadow = false;
    [-1.72, -0.3].forEach(az => { const p = onWall(az, y + 0.12, 0.9); add(new THREE.SphereGeometry(0.04, 10, 8), glowM(0xffd9a0, 2.2), p.x, p.y, p.z).castShadow = false; const lt = new THREE.PointLight(0xffc98a, 1.6, 3.4, 2); lt.position.copy(p); scene.add(lt); }); }

  /* the bed: an oval white base, a dark red velvet cover thrown over it, two pillows, an open book */
  { const bx = -0.55, bz = 0.0, bed = new THREE.Group(); bed.position.set(bx, 0, bz); bed.rotation.y = 0.35; g.add(bed);
    const base = add(new THREE.CylinderGeometry(1, 0.86, 0.42, 48), WHITE, 0, 0.21, 0, bed); base.scale.set(0.82, 1, 1.08); solid(base);
    const cg = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), cp = cg.attributes.position;
    for (let i = 0; i < cp.count; i++){ const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), wr = 0.05 * Math.sin(x * 9 + z * 4) * Math.sin(z * 7 - x * 3) + 0.03 * Math.sin(x * 17 + 2) * Math.cos(z * 13); cp.setXYZ(i, x * 0.86, Math.max(0, y) * 0.3 + wr * (0.4 + (1 - y)), z * 1.12); }
    cg.computeVertexNormals(); const cover = add(cg, RED, 0, 0.4, 0.12, bed); cover.scale.set(1, 1, 0.9);
    [[-0.3, 0.02], [0.3, -0.04]].forEach(([x, rz]) => { const p = add(new THREE.SphereGeometry(0.3, 20, 14), mat(0xece7dc, { roughness: 0.95 }), x, 0.52, -0.78, bed, 0, rz, 0); p.scale.set(1, 0.42, 0.7); });
    [-1, 1].forEach(k => add(new THREE.BoxGeometry(0.2, 0.012, 0.28), mat(0xf4f1e8, { roughness: 0.9 }), 0.12 + k * 0.1, 0.71, 0.25, bed, 0, 0.4, k * -0.12));
    const lt = new THREE.PointLight(0xffb070, 1.2, 3, 2); lt.position.set(bx - 0.6, 1.3, bz + 0.4); scene.add(lt); }

  /* a dark red rug under her chair, and a plant in a white pot by the desk */
  const rugT = canvasTex(256, 256, (c, w) => { c.fillStyle = '#4a0c16'; c.beginPath(); c.arc(128, 128, 128, 0, Math.PI * 2); c.fill(); for (let k = 0; k < 2600; k++){ c.fillStyle = R() < 0.5 ? 'rgba(140,30,45,.35)' : 'rgba(20,4,8,.35)'; c.fillRect(R() * w, R() * w, 2, 3); } });
  add(new THREE.CircleGeometry(0.95, 48), mat(0xffffff, { map: rugT, roughness: 1, transparent: true }), 0.1, 0.008, -1.5, g, -Math.PI / 2).castShadow = false;
  { const px = 1.55, pz = -2.05; add(new THREE.SphereGeometry(0.24, 20, 14), WHITE, px, 0.2, pz).scale.set(1, 0.85, 1); const leafM = new THREE.MeshStandardMaterial({ color: 0x2c6e47, roughness: 0.6, side: THREE.DoubleSide, envMapIntensity: 0.25 });
    for (let i = 0; i < 10; i++){ const a = i / 10 * Math.PI * 2 + R(), h = 0.5 + R() * 0.7, tip = new V3(px + Math.cos(a) * (0.22 + R() * 0.2), 0.4 + h, pz + Math.sin(a) * (0.22 + R() * 0.2));
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(px, 0.38, pz), new V3((tip.x + px) / 2, 0.4 + h * 0.7, (tip.z + pz) / 2), tip]), 8, 0.007, 5), leafM, 0, 0, 0).castShadow = false;
      add(new THREE.CircleGeometry(0.15 + R() * 0.06, 14).scale(1, 1.25, 1), leafM, tip.x, tip.y, tip.z, g, -0.9 + R() * 0.6, a + Math.PI / 2, 0); } }

  /* her desk grows out of the wall: a white kidney of a top on two poured feet. Two screens, a red mug, a lamp on a white stem */
  const deskNode = new THREE.Object3D(); deskNode.position.set(0, 0, -2.3); g.add(deskNode); deskNode.updateMatrixWorld(true);
  const top = add(new THREE.CylinderGeometry(1, 1, 0.05, 56), WHITE, 0, 0.75, -0.12, deskNode); top.scale.set(1.25, 1, 0.5); solid(top);
  [-0.8, 0.8].forEach(x => { const f = add(new THREE.CylinderGeometry(0.1, 0.24, 0.73, 24), WHITE, x, 0.365, -0.22, deskNode); f.scale.z = 0.8; });
  box(0.22, 0.012, 0.16, DARK, 0, 0.782, -0.24, deskNode); add(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 10), DARK, 0, 0.9, -0.25, deskNode);
  box(0.68, 0.41, 0.03, DARK, 0, 1.2, -0.218, deskNode);
  screenMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x05070c, emissive: 0x1a2a55, emissiveIntensity: 0.8, roughness: 0.2 })); screenMesh.scale.set(0.63, 0.36, 0.002); screenMesh.position.set(0, 1.2, -0.202); deskNode.add(screenMesh);
  /* the second, smaller screen to her left, showing one of the pictures */
  { const s2 = new THREE.Group(); s2.position.set(-0.66, 1.02, -0.12); s2.rotation.y = 0.5; deskNode.add(s2); box(0.36, 0.25, 0.025, DARK, 0, 0, 0, s2); add(new THREE.PlaneGeometry(0.33, 0.22), new THREE.MeshBasicMaterial({ map: artTex('art/environment-4.jpg'), color: new THREE.Color(0.8, 0.8, 0.8) }), 0, 0, 0.014, s2).castShadow = false; add(new THREE.CylinderGeometry(0.015, 0.05, 0.14, 10), DARK, 0, -0.19, -0.02, s2); }
  /* her keyboard: dark, with the keys drawn on, so it reads against the white desk. A dark mouse beside it */
  { const kT = canvasTex(512, 160, (c, w, h) => { c.fillStyle = '#121318'; c.fillRect(0, 0, w, h);
      const rows = [14, 14, 13, 12, 9], kw = (w - 20) / 14.6, kh = (h - 16) / 5.25;
      rows.forEach((n, r) => { let x = 10 + r * kw * 0.25; for (let i = 0; i < n; i++){ const big = (r === 4 && i === 4) ? 5.2 : (r > 0 && i === n - 1 ? 1.6 : 1), ww = kw * big - 4, y = 8 + r * kh * 1.05;
        c.fillStyle = '#2e313b'; c.beginPath(); c.roundRect(x + 2, y + 2, ww, kh - 4, 4); c.fill(); c.fillStyle = '#3d4150'; c.fillRect(x + 4, y + 3, ww - 4, 2);
        if (big === 1 && (r + i) % 2 === 0){ c.fillStyle = 'rgba(190,200,220,.55)'; c.fillRect(x + ww / 2 - 1, y + kh / 2 - 3, 4, 4); } x += kw * big; } }); });
    box(0.44, 0.018, 0.14, DARK, 0, 0.784, 0.1, deskNode);
    add(new THREE.PlaneGeometry(0.43, 0.13), mat(0xffffff, { map: kT, roughness: 0.55, envMapIntensity: 0.1 }), 0, 0.7935, 0.1, deskNode, -Math.PI / 2).castShadow = false;
    const ms = add(new THREE.SphereGeometry(0.04, 16, 10), DARK, 0.32, 0.79, 0.11, deskNode); ms.scale.set(0.75, 0.3, 1.2); }
  add(new THREE.CylinderGeometry(0.04, 0.036, 0.1, 16), mat(0x7a1420, { roughness: 0.35 }), 0.52, 0.825, 0.02, deskNode); add(new THREE.TorusGeometry(0.026, 0.008, 8, 16), mat(0x7a1420, { roughness: 0.35 }), 0.565, 0.825, 0.02, deskNode, 0, 0, Math.PI / 2);
  add(new THREE.SphereGeometry(0.055, 14, 10), WHITE, -0.95, 0.82, -0.2, deskNode); for (let i = 0; i < 7; i++) add(new THREE.ConeGeometry(0.018, 0.08, 6), mat(0x4f9a6c), -0.95 + Math.cos(i) * 0.02, 0.9, -0.2 + Math.sin(i) * 0.02, deskNode, Math.cos(i) * 0.4, 0, Math.sin(i) * 0.4);
  add(new THREE.TorusGeometry(0.09, 0.014, 8, 20, Math.PI), DARK, -0.35, 0.785, 0.12, deskNode, -Math.PI / 2, 0, 0.4);
  for (let i = 0; i < 3; i++) box(0.21, 0.004, 0.29, mat(0xf7f5ee, { roughness: 0.9 }), 0.78, 0.78 + i * 0.004, 0.02, deskNode).rotation.y = 0.2 + i * 0.12;
  /* the lamp the warm light comes from: a white stem bending over, a dark red shade */
  add(new THREE.SphereGeometry(0.07, 16, 10), WHITE, 0.6, 0.79, -0.26, deskNode).scale.y = 0.4;
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(0.6, 0.8, -0.26), new V3(0.64, 1.18, -0.24), new V3(0.5, 1.32, -0.14)]), 14, 0.013, 8), WHITE, 0, 0, 0, deskNode);
  add(new THREE.SphereGeometry(0.09, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x6a111c, { roughness: 0.45, side: THREE.DoubleSide }), 0.48, 1.24, -0.1, deskNode, 0.25, 0, 0);
  add(new THREE.SphereGeometry(0.03, 10, 8), glowM(0xffe2b0, 2.2), 0.48, 1.24, -0.1, deskNode).castShadow = false;
  /* her chair: a white tulip foot, a dark red velvet seat */
  add(new THREE.CylinderGeometry(0.04, 0.27, 0.4, 28), WHITE, 0, 0.2, 0.74, deskNode); const seatB = add(new THREE.SphereGeometry(0.3, 24, 16), RED, 0, 0.46, 0.74, deskNode); seatB.scale.set(1, 0.3, 0.95);
  const backB = add(new THREE.SphereGeometry(0.3, 24, 16), RED, 0, 0.82, 1.0, deskNode); backB.scale.set(0.95, 1, 0.22); add(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10), WHITE, 0, 0.55, 0.98, deskNode);
  /* Pip's bed by the desk: a white ring, a red cushion */
  add(new THREE.TorusGeometry(0.26, 0.08, 12, 28), WHITE, -1.2, 0.07, 0.35, deskNode, Math.PI / 2, 0, 0); add(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 24), mat(0x5c0f1a, { roughness: 1 }), -1.2, 0.03, 0.35, deskNode);

  desk = deskNode; desk.updateMatrixWorld(true); seat.copy(desk.localToWorld(new V3(0, 0, 0.72)));
  lamp.position.copy(desk.localToWorld(new V3(0.48, 1.25, -0.1))); lamp.target.position.copy(desk.localToWorld(new V3(0.1, 0.3, 0.6))); lampFill.position.copy(lamp.position); screenLight.position.copy(desk.localToWorld(new V3(0, 1.2, 0.15)));
  pip.g.position.copy(desk.localToWorld(new V3(-1.2, 0.06, 0.35))); pip.g.rotation.y = desk.rotation.y + 2.3; pip.g.visible = true; pip.body.position.y = 0.2; pip.body.rotation.z = 0.35; pip.legs.forEach((l, i) => { l.rotation.x = i % 2 === 0 ? -1.3 : 1.3; }); pip.head.rotation.x = 0.55; pip.head.rotation.z = -0.3;
  ready = true; STATUS = ''; const db = $('#deskBtn'), sk = $('#skipBtn'); if (db && state === 'walk') db.hidden = false; if (sk) sk.hidden = true;
  window.dispatchEvent(new CustomEvent('officeready'));
}
let NEON = null;


/* Rose, from the game */
import { RM, makeRose, seatPose, makePip } from './rose.js?v=10';
const rose = makeRose(); scene.add(rose.g);
/* Pip, asleep beside her desk: curled up, breathing, tail now and then */
const pip = makePip(); scene.add(pip.g); pip.g.visible = false;
let ALARM = false, T = 0;
const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0x0a0612, transparent: true, opacity: 0.4, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.012; scene.add(shadow);

/* walking, the camera, the chair */
const PL = { pos: new V3(-6.2, 0, -3.6), yaw: Math.PI / 2, spd: 0, phase: 0 }, CAMS = { yaw: Math.PI / 2 + 0.3, pitch: 0.2, dist: 3.4, pos: new V3(), look: new V3(), lastDrag: -10 };
const keys = new Set(); let state = 'off', running = false, seatedT = 0, sleepT = -1, onSit = null;
addEventListener('keydown', e => { if (state !== 'walk') return; keys.add(e.code); if (e.code === 'KeyE' && nearSeat()){ e.preventDefault(); sit(); } });
addEventListener('keyup', e => keys.delete(e.code));
let drag = null;
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (!drag || state !== 'walk') return; CAMS.yaw -= (e.clientX - drag.x) * 0.006; CAMS.pitch = clamp(CAMS.pitch + (e.clientY - drag.y) * 0.004, -0.2, 0.9); drag = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('wheel', e => { if (state === 'walk') CAMS.dist = clamp(CAMS.dist + e.deltaY * 0.004, 1.8, 6); }, { passive: true });
const nearSeat = () => ready && Math.hypot(PL.pos.x - seat.x, PL.pos.z - seat.z) < 1.5;
const COARSE = matchMedia('(pointer:coarse)').matches || !matchMedia('(hover:hover)').matches;
function resize(){ const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.9 ? 78 : w / h < 1.3 ? 64 : 52; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);

let AUTO = null; /* {t}: she walks to her desk on her own (the button, for phones and anyone stuck) */
function updateWalk(dt){
  let fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0), side = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight'); let vx = 0, vz = 0;
  if (AUTO){ AUTO.t += dt; if (fwd || side) AUTO = null; else if (nearSeat()){ AUTO = null; sit(); return; } else if (AUTO.t > 7){ AUTO = null; PL.pos.set(seat.x - 0.6, 0, seat.z + 0.6); sit(); return; }
    else { const dx = seat.x - PL.pos.x, dz = seat.z - PL.pos.z, L = Math.hypot(dx, dz) || 1; vx = dx / L * 2.6; vz = dz / L * 2.6; PL.yaw = angLerp(PL.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 12)); CAMS.yaw = angLerp(CAMS.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 2)); } }
  else if (fwd || side){ const a = CAMS.yaw; const dx = Math.sin(a) * fwd + Math.cos(a) * side, dz = Math.cos(a) * fwd - Math.sin(a) * side, L = Math.hypot(dx, dz) || 1, sp = run ? 4.2 : 2.3; vx = dx / L * sp; vz = dz / L * sp; PL.yaw = angLerp(PL.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 12)); }
  PL.spd = damp(PL.spd, Math.hypot(vx, vz), 10, dt);
  let nx = clamp(PL.pos.x + vx * dt, -ROOM.W / 2 + 0.5, ROOM.W / 2 - 0.6), nz = clamp(PL.pos.z + vz * dt, -ROOM.D / 2 + 0.5, ROOM.D / 2 - 0.5);
  for (const b of SOLIDS){ const r = 0.32; if (nx > b.min.x - r && nx < b.max.x + r && nz > b.min.z - r && nz < b.max.z + r){
      const px = Math.min(nx - (b.min.x - r), (b.max.x + r) - nx), pz = Math.min(nz - (b.min.z - r), (b.max.z + r) - nz);
      if (px < pz) nx = nx - (b.min.x - r) < (b.max.x + r) - nx ? b.min.x - r : b.max.x + r; else nz = nz - (b.min.z - r) < (b.max.z + r) - nz ? b.min.z - r : b.max.z + r; } }
  PL.pos.set(nx, 0, nz);
  /* the walk: legs and arms swing with speed */
  const k = clamp(PL.spd / 2.3, 0, 1); PL.phase += PL.spd * dt * 3.2; const sw = Math.sin(PL.phase);
  rose.legs[0].rotation.x = sw * 0.6 * k; rose.legs[1].rotation.x = -sw * 0.6 * k; rose.knees[0].rotation.x = Math.max(0, Math.sin(PL.phase + 2.3)) * 0.8 * k; rose.knees[1].rotation.x = Math.max(0, Math.sin(PL.phase + Math.PI + 2.3)) * 0.8 * k;
  rose.arms[0].rotation.x = -sw * 0.45 * k; rose.arms[1].rotation.x = sw * 0.45 * k; rose.elbows.forEach(e => e.rotation.x = -0.25 * k); rose.hips.position.y = 0.92 + Math.abs(Math.sin(PL.phase)) * 0.03 * k;
  rose.g.position.copy(PL.pos); rose.g.rotation.y = PL.yaw; shadow.position.set(PL.pos.x, 0.012, PL.pos.z);
  const hint = $('#officeHint'); if (hint){
    /* on a keyboard: the keys drawn as key caps. Touch screens keep the plain line */
    const kh = window.keyHint, plain = t => { if (hint.dataset.sig){ hint.dataset.sig = ''; hint.classList.remove('keys'); } if (hint.textContent !== t) hint.textContent = t; hint.classList.toggle('near', nearSeat()); };
    if (COARSE || !kh) plain(nearSeat() ? 'tap the button to sit down' : AUTO ? 'walking over…' : 'drag to look around · tap the button to go to your desk');
    else if (nearSeat()) kh(hint, [[['E'], 'sit down at your desk']], true);
    else if (AUTO) plain('walking over…');
    else kh(hint, [[['W', 'A', 'S', 'D'], 'walk'], [['Drag'], 'look'], [[], 'your desk is the lit one']]); }
  /* camera follows behind her */
  const look = new V3(PL.pos.x, PL.pos.y + 1.25, PL.pos.z), off = new V3(Math.sin(CAMS.yaw) * Math.cos(CAMS.pitch), Math.sin(CAMS.pitch), Math.cos(CAMS.yaw) * Math.cos(CAMS.pitch)).multiplyScalar(-CAMS.dist);
  const want = look.clone().add(off); want.y = clamp(want.y, 0.5, 2.7); want.x = clamp(want.x, -ROOM.W / 2 + 0.7, ROOM.W / 2 - 0.7); want.z = clamp(want.z, -ROOM.D / 2 + 0.7, ROOM.D / 2 - 0.7);
  CAMS.pos.lerp(want, 1 - Math.exp(-dt * 7)); CAMS.look.lerp(look, 1 - Math.exp(-dt * 9)); camera.position.copy(CAMS.pos); camera.lookAt(CAMS.look);
}
/* the seated shot: close, over her right shoulder, the screen and her hands in frame */
const SEAT_CAM = new V3(1.0, 1.5, 1.45), SEAT_LOOK = new V3(-0.12, 1.08, -0.2);
/* her typing pose: shoulders and elbows set so her hands land on the keys, a little in from the keyboard's ends */
const TYPE = { ax: -0.75, ex: -0.85, az: 0.12, wrist: 0 };
function sit(){ state = 'seated'; seatedT = 0; if (desk){ camera.position.copy(desk.localToWorld(SEAT_CAM.clone())); CAMS.look.copy(desk.localToWorld(SEAT_LOOK.clone())); camera.lookAt(CAMS.look); } keys.clear(); AUTO = null; $('#officeHint')?.classList.add('off'); const db = $('#deskBtn'); if (db) db.hidden = true;
  rose.g.position.copy(desk.localToWorld(new V3(0, -0.3, 0.62))); rose.g.rotation.y = desk.rotation.y + Math.PI; seatPose(1, rose); rose.hips.position.y = 0.92; shadow.visible = false;
  if (onSit) onSit(); }
const SCR = [new V3(-0.5, 0.5, 0.5), new V3(0.5, 0.5, 0.5), new V3(0.5, -0.5, 0.5), new V3(-0.5, -0.5, 0.5)];
let ZOOM = false, ZK = 0, PUSH = false, PK = 0;
function updateSeated(dt){
  seatedT += dt; const k = 1 - Math.exp(-dt * 2.2);
  const cpos = desk.localToWorld(SEAT_CAM.clone()), clook = desk.localToWorld(SEAT_LOOK.clone());
  /* asleep: she folds forward onto her arms on the desk, head turned to the side, eyes shut. Her legs stay where they were under the desk
     (they hang from her hips, so they turn back as far as she leans), and the camera comes round to her side to see her face */
  if (sleepT >= 0){ sleepT += dt; const s = clamp(sleepT / 4, 0, 1), e = s * s * (3 - 2 * s), lean = 0.95 * e;
    rose.hips.rotation.x = 0.12 + lean; rose.hips.position.y = 0.92 - e * 0.04;
    rose.legs.forEach(l => l.rotation.x = -1.45 - lean); rose.knees.forEach(n => n.rotation.x = 1.25);
    rose.arms.forEach((a, i) => { a.rotation.x = lerp(TYPE.ax, -1.6, e); a.rotation.z = (i ? -1 : 1) * lerp(TYPE.az, 0.35, e); }); rose.elbows.forEach(el => el.rotation.x = lerp(TYPE.ex, -1.5, e));
    rose.head.rotation.x = 0.18 + e * 0.35; rose.head.rotation.y = -e * 0.65; rose.head.rotation.z = -e * 0.4; rose.eyes.forEach(ey => ey.scale.y = 1 - e * 0.92);
    cpos.lerp(desk.localToWorld(new V3(1.75, 1.5, 0.85)), e); clook.lerp(desk.localToWorld(new V3(0.05, 0.92, 0.3)), e); }
  else { /* she types: arms lowered and in, so her hands rest on the keyboard; they tap, head follows the screen a little */
    rose.arms.forEach((a, i) => { a.rotation.x = TYPE.ax; a.rotation.z = (i ? -1 : 1) * TYPE.az; }); rose.elbows.forEach(el => el.rotation.x = TYPE.ex);
    rose.hands[0].rotation.x = TYPE.wrist + Math.sin(seatedT * 11) * 0.12; rose.hands[1].rotation.x = TYPE.wrist + Math.sin(seatedT * 11 + 1.9) * 0.12; rose.head.rotation.y = Math.sin(seatedT * 0.6) * 0.06 + (ALARM ? 0.08 : 0); rose.head.rotation.x = 0.18 - (ALARM ? 0.1 : 0); }
  /* the glitch: the camera leans in until the monitor fills the view, square on, so the red message can be read */
  ZK = damp(ZK, ZOOM ? 1 : 0, ZOOM ? 1.6 : 2.4, dt);
  if (ZK > 0.001 && screenMesh){ const c = SCR.map(v => screenMesh.localToWorld(v.clone())), mid = c[0].clone().add(c[2]).multiplyScalar(0.5);
    const n = new V3().subVectors(c[1], c[0]).cross(new V3().subVectors(c[3], c[0])).normalize(); if (n.dot(new V3().subVectors(cpos, mid)) < 0) n.negate();
    const w = c[0].distanceTo(c[1]), h = c[0].distanceTo(c[3]), vf = THREE.MathUtils.degToRad(camera.fov) / 2, hf = Math.atan(Math.tan(vf) * camera.aspect);
    PK = damp(PK, PUSH ? 1 : 0, 1.5, dt); const dist = Math.max(w / 2 / Math.tan(hf), h / 2 / Math.tan(vf)) * 1.24 * (1 - 0.94 * PK * PK), e = ZK * ZK * (3 - 2 * ZK);
    /* on the way in the camera swings up and out over her right shoulder, not through her head */
    const arc = Math.sin(Math.PI * Math.min(1, e * 1.15)), side = new V3(1, 0, 0).applyQuaternion(desk.quaternion);
    cpos.lerp(mid.clone().addScaledVector(n, dist), e).addScaledVector(side, arc * 0.55).add(new V3(0, arc * 0.42, 0)); clook.lerp(mid, e); }
  camera.position.lerp(cpos, ZOOM ? 1 - Math.exp(-dt * 6) : k); CAMS.look.lerp(clook, k); camera.lookAt(CAMS.look);
  /* and if it still comes within reach of her head, she is not drawn for that moment */
  { const hp = rose.head.getWorldPosition(new V3()).add(new V3(0, 0.12, 0)); rose.g.visible = ZK < 0.02 || camera.position.distanceTo(hp) > 0.5; }
  /* the screen's four corners, as pixels on the page, so the layout program can sit on the monitor */
  if (screenMesh && window.placeScreenPts){ const w = canvas.clientWidth, h = canvas.clientHeight; const pts = SCR.map(c => { const p = screenMesh.localToWorld(c.clone()).project(camera); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h]; }); window.placeScreenPts(pts); }
}
const clock = new THREE.Clock(); let frames = 0, fpsT = 0, FPS = 0;
function frame(){ if (!running) return; const dt = Math.min(0.05, clock.getDelta()); frames++; fpsT += dt; if (fpsT >= 1){ FPS = frames / fpsT; frames = 0; fpsT = 0; } T += dt;
  if (pip.g.visible){ pip.body.scale.set(1, 1 + Math.sin(T * 1.6) * 0.035, 1); pip.tail.rotation.x = -0.9 + (Math.sin(T * 0.7) > 0.92 ? Math.sin(T * 14) * 0.4 : 0); }
  if (ALARM){ lamp.intensity = 24 * (0.5 + Math.random() * 0.55); lampFill.intensity = 2.5 * (0.4 + Math.random() * 0.8); screenLight.intensity = 12 + Math.sin(T * 7) * 6; }
  if (ready){ if (state === 'walk') updateWalk(dt); else if (state === 'seated') updateSeated(dt); }
  else { const h = $('#officeHint'); if (h && h.textContent !== STATUS) h.textContent = STATUS; rose.g.position.copy(PL.pos); rose.g.rotation.y = PL.yaw; camera.position.copy(CAMS.pos); camera.lookAt(CAMS.look); }
  renderer.render(scene, camera); requestAnimationFrame(frame); }
window.OFFICE3D = {
  get seated(){ return state === 'seated'; }, set onSit(f){ onSit = f; },
  /* test hook: advance n frames by hand (for headless checks where the browser holds back animation frames) */
  _step(n = 1, dt = 1 / 30){ for (let i = 0; i < n; i++){ T += dt; if (ready && state === 'seated') updateSeated(dt); } renderer.render(scene, camera); },
  goToDesk(){ if (state !== 'walk' || !ready) return; if (nearSeat()) sit(); else AUTO = { t: 0 }; },
  get status(){ return STATUS; }, get error(){ return ERR; },
  /* test hook: where her hands are, in the desk's own coordinates (the keyboard top is at y 0.794, z 0.03 to 0.17) */
  get _rose(){ return rose; }, _type: TYPE,
  get _hands(){ return desk ? rose.hands.map(h => desk.worldToLocal(h.getWorldPosition(new V3())).toArray().map(v => +v.toFixed(3))) : null; },
  start(){ resize(); setTimeout(resize, 50); state = 'walk'; running = true; sleepT = -1; ZOOM = false; PUSH = false; ZK = 0; PK = 0; AUTO = null; const db = $('#deskBtn'); if (db) db.hidden = !ready; $('#officeHint')?.classList.remove('off'); PL.pos.set(0.6, 0, 0.6); PL.yaw = Math.PI; CAMS.yaw = Math.PI / 2 - 0.35; CAMS.dist = 3.2; CAMS.pos.set(1.9, 2.2, 1.9); CAMS.look.set(0, 1.1, -1.5); seatPose(0, rose); rose.head.rotation.set(0, 0, 0); rose.eyes.forEach(ey => ey.scale.y = 1); shadow.visible = true; clock.getDelta(); frame(); },
  sleep(){ if (state === 'seated') sleepT = 0; ZOOM = false; },
  zoom(on){ ZOOM = !!on; if (!on) PUSH = false; },
  /* after the message: the camera keeps going, through the glass, into the screen */
  enter(){ ZOOM = true; PUSH = true; },
  alarm(on){ ALARM = !!on; screenLight.color.set(on ? 0xff2a3a : 0x8fb0ff); if (!on){ lamp.intensity = 40; lampFill.intensity = 6; screenLight.intensity = 6; } },
  stop(){ running = false; state = 'off'; },
  teleport(x, z){ PL.pos.set(x, 0, z); }, sitNow(){ if (state === 'walk' && ready) sit(); }, get ready(){ return ready; },
  names(re){ const out = []; scene.traverse(o => { if (re.test(o.name)) out.push(`${o.name} [${o.type}] ${o.position.toArray().map(v => v.toFixed(2)).join(',')}`); }); return out; },
  get info(){ return { desk: desk && desk.name, screen: screenMesh && screenMesh.name, seat: seat.toArray().map(v => +v.toFixed(2)), solids: SOLIDS.length, fps: +FPS.toFixed(1), calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; },
  dbg(){ const f = v => v.toArray().map(x => +x.toFixed(2)); return { cam: f(camera.position), look: f(CAMS.look), deskFwd: f(desk.localToWorld(new V3(0, 0, 1))), deskRot: desk.rotation.toArray().slice(0, 3).map(x => +x.toFixed(2)), screen: f(screenMesh.getWorldPosition(new V3())), screenFront: f(screenMesh.localToWorld(new V3(0, 0, 0.5))), rose: f(rose.g.position), roseRot: +rose.g.rotation.y.toFixed(2), state }; },
};
/* built last, once Rose, Pip and the walking state exist */
try { buildOffice(); } catch (e){ fail(e); }
