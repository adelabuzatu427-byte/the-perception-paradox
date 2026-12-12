/* Inside the Archive: its memory, as a place. A circuit board for a floor under a great fan, banks of memory for halls,
   a red-hot core, cables and arms and screens everywhere. Rose walks it, with Pip. Exposes window.PLANET. */
import * as THREE from 'three';
import { makeRose } from './rose.js?v=10';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2, V3 = THREE.Vector3, $ = s => document.querySelector(s);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, sstep = THREE.MathUtils.smoothstep, damp = THREE.MathUtils.damp;
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const angLerp = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; };
function mulberry(seed){ return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const COARSE = matchMedia('(pointer:coarse)').matches || !matchMedia('(hover:hover)').matches;
const FONT = '"Montserrat", "Helvetica Neue", Arial, sans-serif';

/* ---------- renderer, scene, camera ---------- */
const canvas = $('#planetCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
/* drawn at the screen's real sharpness (also when the page is zoomed in), up to 2x so it stays smooth */
const DPR = () => Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(DPR()); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x07080d, 0.0095);
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 1600);
const TIME = { value: 0 }, ME_U = { value: new THREE.Vector3(0, 0, 0) };

/* ---------- the sky: a data moon, stars, a silver ribbon ---------- */
const GLSL_NOISE = `
float hh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vn(p); p *= 2.02; a *= 0.5; } return s; }`;
const MOON_DIR = new V3(-0.25, 0.9, 0.25).normalize();
const SKY_U = { uTime: TIME, moonDir: { value: MOON_DIR } };
const VS_SKY = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const SKY_FS = `uniform float uTime; uniform vec3 moonDir; varying vec3 vDir; ${GLSL_NOISE}
  void main(){ vec3 d = normalize(vDir); float y = d.y, az = atan(d.z, d.x);
    /* no sky in here: the dark inside of the case, ribbed and seamed, a red glow from the core in the north */
    vec3 col = mix(vec3(0.022, 0.024, 0.028), vec3(0.004, 0.004, 0.006), smoothstep(0.0, 0.6, max(y, 0.0)));
    float rib = smoothstep(0.96, 1.0, abs(sin(az * 12.0))) * smoothstep(0.02, 0.5, y) * 0.03, seam = smoothstep(0.97, 1.0, abs(sin(y * 40.0))) * 0.015;
    col += vec3(0.62, 0.66, 0.72) * (rib + seam);
    float core = pow(max(dot(normalize(d.xz + 1e-4), vec2(0.0, -1.0)), 0.0), 6.0) * exp(-max(y, 0.0) * 3.0); col += vec3(0.5, 0.03, 0.04) * core * 0.5;
    if (y < 0.0) col = vec3(0.008, 0.008, 0.01);
    gl_FragColor = vec4(col, 1.0); }`;
const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 40, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: SKY_U, vertexShader: VS_SKY, fragmentShader: SKY_FS }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
/* reflections: the sky baked once into an environment map */
{ const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: SKY_U, vertexShader: VS_SKY, fragmentShader: SKY_FS })));
  const fl = new THREE.Mesh(new THREE.CircleGeometry(60, 24), new THREE.MeshBasicMaterial({ color: 0x14161c })); fl.rotation.x = -Math.PI / 2; fl.position.y = -3; es.add(fl);
  for (let i = 0; i < 8; i++){ const a = i / 8 * TAU, st = new THREE.Mesh(new THREE.PlaneGeometry(3, 26), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3.1, 3.3), side: THREE.DoubleSide })); st.position.set(Math.cos(a) * 30, 8 + (i % 2) * 6, Math.sin(a) * 30); st.lookAt(0, 8, 0); es.add(st); }
  { const rg = new THREE.Mesh(new THREE.TorusGeometry(22, 1.2, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4.1, 4.4) })); rg.rotation.x = Math.PI / 2; rg.position.y = 30; es.add(rg); }
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, 0.02, 0.1, 200).texture; }

/* ---------- the ground ---------- */
function hash2(x, z){ let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise2(x, z){ const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1); return lerp(lerp(a, b, u), lerp(c, d, u), v); }
/* where everything is (x, z) */
/* the places she walks between are close together, so getting around takes little time: from where she lands it is about 30 m to the Atelier Bank
   (it was 56 m when the bank stood at [-32, -4] and the core at [0, -34]). Everything else is placed from these points */
/* the Atelier Bank stands straight ahead of where she lands: one straight walkway from the core, over the crossing, to its door. No turn to find */
const S = { start: [0, 0], gal1: [0, 28], gal2: [35, -10], gal3: [-22, 38], gal4: [24, 38], well: [0, -22], towers: [0, -44] };
const FLAT = [[S.start, 8], [S.gal1, 9], [S.gal2, 9], [S.gal3, 9], [S.gal4, 9], [S.well, 11], [S.towers, 12]].map(([p, r]) => ({ x: p[0], z: p[1], r }));
function terrainH(x, z){
  let h = 0, a = 1, f = 0.035;
  for (let i = 0; i < 3; i++){ h += (vnoise2(x * f + 11.3, z * f + 3.1) - 0.5) * a; a *= 0.5; f *= 2.1; }
  h *= 0.6;
  for (const s of FLAT){ const d = Math.hypot(x - s.x, z - s.z); if (d < s.r + 9){ const k = sstep(d, s.r, s.r + 9); h = h * k; } }
  const r = Math.hypot(x, z), ang = Math.atan2(z, x);
  h += Math.pow(sstep(r, 61, 92), 1.3) * (18 + 16 * vnoise2(ang * 5 + 5, 2.3) + 8 * vnoise2(ang * 13, 7.1));
  return h;
}
/* the floor is the board: dark green, and its copper traces carry light. The light runs in pulses toward the core */
const PCB = (() => { const N = 1024, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }, C = mk(), E = mk(), c = C.getContext('2d'), e = E.getContext('2d'), r = mulberry(4004), G = 16;
  /* a real board in the Archive's own metal: dark lacquer, silver traces and pads, white silkscreen, little parts soldered everywhere */
  c.fillStyle = '#08090c'; c.fillRect(0, 0, N, N); e.fillStyle = '#000'; e.fillRect(0, 0, N, N);
  for (let k = 0; k < 2500; k++){ c.fillStyle = `rgba(${60 + r() * 40 | 0},${64 + r() * 40 | 0},${78 + r() * 40 | 0},${r() * 0.16})`; c.fillRect(r() * N, r() * N, 2, 2); }
  const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const trace = (ctx, pts, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); };
  for (let n = 0; n < 80; n++){ let x = Math.floor(r() * N / G) * G, y = Math.floor(r() * N / G) * G, d = Math.floor(r() * 4) * 2; const pts = [[x, y]], bus = r() < 0.12 ? 2 : 1;
    for (let s = 0; s < 4 + r() * 6; s++){ const len = (2 + Math.floor(r() * 7)) * G; x += DIRS[d][0] * len; y += DIRS[d][1] * len; pts.push([x, y]); d = (d + (r() < 0.5 ? 1 : 7)) % 8; }
    for (let b = 0; b < bus; b++){ const off = pts.map(([px, py]) => [px + b * 7, py + b * 7]); trace(c, off, 3.4, '#5b6270'); trace(c, off, 1.2, '#aeb5c2'); trace(e, off, 2.2, '#ffffff'); }
    [pts[0], pts[pts.length - 1]].forEach(([px, py]) => { c.fillStyle = '#d5dae3'; c.beginPath(); c.arc(px, py, 6, 0, 6.3); c.fill(); c.fillStyle = '#08090c'; c.beginPath(); c.arc(px, py, 2.4, 0, 6.3); c.fill(); e.fillStyle = '#ffffff'; e.beginPath(); e.arc(px, py, 3.5, 0, 6.3); e.fill(); }); }
  /* footprints where chips would sit, silkscreen letters */
  for (let n = 0; n < 12; n++){ const w = (3 + Math.floor(r() * 5)) * G, h = (2 + Math.floor(r() * 4)) * G, x = Math.floor(r() * (N - w) / G) * G, y = Math.floor(r() * (N - h) / G) * G; c.strokeStyle = 'rgba(230,240,235,.55)'; c.lineWidth = 1.5; c.strokeRect(x, y, w, h);
    c.fillStyle = '#aeb5c2'; for (let p = G / 2; p < w; p += G / 2){ c.fillRect(x + p - 2, y - 7, 4, 6); c.fillRect(x + p - 2, y + h + 1, 4, 6); } c.fillStyle = 'rgba(235,245,238,.75)'; c.font = `600 11px ${FONT}`; c.fillText(['U', 'C', 'R', 'Q', 'L'][n % 5] + (n + 1), x + 4, y + 13); }
  /* surface-mount parts: black resistors with their value printed, tan capacitors, tin ends; vias by the hundred; silkscreen names */
  for (let n = 0; n < 55; n++){ const x = r() * N, y = r() * N, v = r() < 0.5, L = 14 + r() * 8, W = 7 + r() * 3, res = r() < 0.6;
    c.save(); c.translate(x, y); if (v) c.rotate(Math.PI / 2); c.fillStyle = '#c9ccd2'; c.fillRect(-L / 2, -W / 2, 4, W); c.fillRect(L / 2 - 4, -W / 2, 4, W);
    c.fillStyle = res ? '#111214' : '#5d636e'; c.fillRect(-L / 2 + 4, -W / 2, L - 8, W); if (res){ c.fillStyle = '#e8e8e8'; c.font = `600 6px ${FONT}`; c.fillText(['272', '103', '2R0', '4R7', '101', '0'][n % 6], -L / 2 + 5, 2.5); } c.restore();
    if (r() < 0.35){ c.fillStyle = 'rgba(235,245,238,.7)'; c.font = `600 8px ${FONT}`; c.fillText((res ? 'R' : 'C') + (n + 10), x + 10, y - 6); } }
  for (let n = 0; n < 90; n++){ const x = r() * N, y = r() * N; c.fillStyle = '#b9c0cb'; c.beginPath(); c.arc(x, y, 2.6, 0, 6.3); c.fill(); c.fillStyle = '#08090c'; c.beginPath(); c.arc(x, y, 1.1, 0, 6.3); c.fill(); }
  c.fillStyle = 'rgba(235,245,238,.7)'; c.font = `700 14px ${FONT}`; ['DIMM_A1', 'CPU_FAN', 'SATA3', 'ARCHIVE-2090 REV 1.08'].forEach((t, i) => c.fillText(t, 40 + (i * 331) % (N - 200), 60 + (i * 197) % (N - 80)));
  const tex = cv => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); t.anisotropy = 8; return t; }, map = tex(C), em = tex(E); map.colorSpace = THREE.SRGBColorSpace; em.colorSpace = THREE.SRGBColorSpace; return { map, em }; })();
const ground = (() => {
  const geo = new THREE.PlaneGeometry(220, 220, 170, 170); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++){ const x = pos.getX(i), z = pos.getZ(i), h = terrainH(x, z); pos.setY(i, h);
    /* the board is board-coloured; the plazas round each bank a little paler; the case wall, rising at the rim, bare dark metal */
    let fl = 0; for (const s of FLAT){ fl = Math.max(fl, 1 - sstep(Math.hypot(x - s.x, z - s.z), s.r - 1.5, s.r + 0.6)); }
    /* the board runs right to the end: its print continues up the rising rim instead of turning to bare metal */
    const kS = 0.25 * sstep(h, 1.5, 30), n = vnoise2(x * 0.3, z * 0.3) * 0.12; col.set([lerp(1 + fl * 0.35, 0.55 + n, kS), lerp(1 + fl * 0.35, 0.6 + n, kS), lerp(1 + fl * 0.35, 0.68 + n, kS)], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: PCB.map, emissiveMap: PCB.em, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.9, envMapIntensity: 0.45 });
  mat.onBeforeCompile = sh => { sh.uniforms.uTime = TIME; sh.uniforms.uMe = ME_U;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;\nuniform float uTime;\nuniform vec3 uMe;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rr = length(vP.xz - vec2(0.0, -34.0)); float pulse = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(rr * 0.42 + uTime * 2.2), 3.0);
        float hot = 1.0 - smoothstep(6.0, 26.0, rr);
        /* printed like the magazine: every trace struck twice, once in ice and once in magenta, a hair out of register, white where they meet */
        float off = 0.0028 + 0.0014 * sin(uTime * 0.7 + vP.x * 0.05);
        float eI = texture2D(emissiveMap, vEmissiveMapUv + vec2(off, 0.0)).r, eM = texture2D(emissiveMap, vEmissiveMapUv - vec2(off, off * 0.4)).r, eW = texture2D(emissiveMap, vEmissiveMapUv).r;
        vec3 ink = vec3(0.88, 0.93, 1.0) * eW * 0.9;
        /* the traces under her feet light up as she walks: a pool of cyan that follows her, brighter while she moves */
        float me = 1.0 - smoothstep(0.4, 3.2, length(vP.xz - uMe.xy));
        totalEmissiveRadiance = emissive * ink * pulse * mix(vec3(1.0), vec3(2.6, 0.3, 0.28), hot) + emissive * eW * me * vec3(0.55, 1.6, 1.9) * (0.6 + uMe.z * 1.6);`); };
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; scene.add(m); return m;
})();
/* a sea of mercury around the island */
{ const sea = new THREE.Mesh(new THREE.CircleGeometry(1400, 48), new THREE.MeshStandardMaterial({ color: 0x0b0d13, metalness: 1, roughness: 0.12, envMapIntensity: 1 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -1.6; scene.add(sea); }
const moon = new THREE.DirectionalLight(0xe6ecf5, 1.25); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024);
Object.assign(moon.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 160 }); moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.05; scene.add(moon, moon.target);
scene.add(new THREE.HemisphereLight(0xa3acb9, 0x0e0f12, 0.85));
function at(obj, x, z, lift = 0, yaw = 0){ obj.position.set(x, terrainH(x, z) + lift, z); obj.rotation.y = yaw; scene.add(obj); return obj; }
const PILLARS = [], ANIM = [], PC_AT = {}; let DIMM_AT = null;
const addPillar = (x, z, r, top = Infinity, bottom = -Infinity) => { const p = { x, z, r, top, bottom }; PILLARS.push(p); return p; };

/* ---------- materials ---------- */
const STONE = new THREE.MeshStandardMaterial({ color: 0x626973, roughness: 0.3, metalness: 0.95 });
const WALL = new THREE.MeshStandardMaterial({ color: 0x343940, roughness: 0.4, metalness: 0.9 });
const STEEL = new THREE.MeshStandardMaterial({ color: 0x3c3f47, metalness: 0.85, roughness: 0.38 });
const CHROME = new THREE.MeshStandardMaterial({ color: 0xe8ecf3, metalness: 1, roughness: 0.08 });
const MIRROR = new THREE.MeshStandardMaterial({ color: 0xf4f6fa, metalness: 1, roughness: 0.03 });
const ROCK = new THREE.MeshStandardMaterial({ color: 0x4a4f5a, roughness: 0.85, metalness: 0.2, flatShading: true });
const IRID = new THREE.MeshPhysicalMaterial({ color: 0xc8cdd8, metalness: 0.9, roughness: 0.25, iridescence: 0.7, iridescenceIOR: 1.5, iridescenceThicknessRange: [200, 600] });
const FRAME = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.45, metalness: 0.4 });
function glow(hex, k = 2){ const m = new THREE.MeshBasicMaterial({ color: hex, toneMapped: false }); m.color.multiplyScalar(k); return m; }
const RADIAL = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const halo = (hex, k = 1.3, op = 0.8) => new THREE.Sprite(new THREE.SpriteMaterial({ map: RADIAL, color: new THREE.Color(hex).multiplyScalar(k), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));

/* ---------- signs ---------- */
function fasciaSign(text, sub){ const c = document.createElement('canvas'); c.width = 2048; c.height = 112; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const draw = (t, s) => { g.clearRect(0, 0, 2048, 112); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 54px ${FONT}`; g.fillStyle = '#eef1f6'; g.fillText(t, 1024, s ? 40 : 56); if (s){ g.font = `500 26px ${FONT}`; g.fillStyle = '#9aa3b4'; g.fillText(s.toUpperCase(), 1024, 88); } tex.needsUpdate = true; };
  draw(text, sub); const m = new THREE.Mesh(new THREE.PlaneGeometry(15, 15 * 112 / 2048), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })); m.userData.draw = draw; return m; }
function plaqueSign(letter, title){ const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  g.fillStyle = 'rgba(20,22,28,.9)'; g.fillRect(0, 0, 512, 256); g.strokeStyle = 'rgba(230,234,240,.5)'; g.lineWidth = 4; g.strokeRect(6, 6, 500, 244); g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `900 96px ${FONT}`; g.fillStyle = '#eef1f6'; g.fillText(letter, 36, 92); g.font = `500 30px ${FONT}`; g.fillStyle = '#9aa3b4'; g.fillText(title.toUpperCase(), 36, 190);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); return m; }

/* ---------- the four galleries ---------- */
const ARTLOAD = new THREE.TextureLoader();
export const GALLERIES = [];
const CENTER = new V3(0, 0, 0);
function buildGallery(def){
  const [cx, cz] = def.at, base = terrainH(cx, cz), f = new V3(-cx, 0, -cz).normalize(), G = { ...def, base, f, works: [], said: false };
  const P = new THREE.Group(); P.position.set(cx, base, cz); P.rotation.y = Math.atan2(f.x, f.z); scene.add(P); P.updateMatrixWorld(true); G.P = P;
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; P.add(m); return m; };
  const wp = (x, z) => P.localToWorld(new V3(x, 0, z));
  box(15.2, 0.3, 10.4, STONE, 0, 0, -1.6); box(6, 0.16, 0.9, STONE, 0, -0.07, 3.95);
  box(15.2, 4.5, 0.4, WALL, 0, 2.4, -6.6); [-1, 1].forEach(k => box(0.4, 4.5, 7.6, WALL, k * 7.4, 2.4, -2.6));
  for (let i = 0; i < 9; i++) box(15.6, 0.22, 0.12, STEEL, 0, 4.78, -6.5 + i * 1.18);
  box(15.6, 0.42, 0.28, STEEL, 0, 4.6, 3.3);
  [-1, 1].forEach(k => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 4.6, 12), CHROME); c.position.set(k * 7.4, 2.3, 3.3); c.castShadow = true; P.add(c); });
  /* a floor of light along the back wall, a strip light under the roof edge, and a sign */
  const strip = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.05, 0.05), glow(0xdfe8ff, 2.2)); strip.position.set(0, 4.36, 3.18); P.add(strip);
  const title = fasciaSign(def.name.toUpperCase(), ''); title.position.set(0, 4.05, 3.46); P.add(title); G.title = title;
  const lamp = new THREE.PointLight(0xe3eaff, 22, 16, 1.6); lamp.position.set(0, 4.2, -2.6); P.add(lamp);
  for (let x = -7.4; x <= 7.41; x += 0.8){ const q = wp(x, -6.6); addPillar(q.x, q.z, 0.45); }
  for (let z = -6.2; z <= 1.21; z += 0.8) [-1, 1].forEach(k => { const q = wp(k * 7.4, z); addPillar(q.x, q.z, 0.45); });
  [-1, 1].forEach(k => { const q = wp(k * 7.4, 3.3); addPillar(q.x, q.z, 0.3); });
  { const q = wp(0, -1.6); addPillar(q.x, q.z, 7.3, base + 0.15); }
  /* a holographic beacon above the roof, so the gallery reads from far away */
  const bc = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), glow(0xdfe8ff, 2.4)); bc.position.set(0, 9.5, -1.6); P.add(bc); const bh = halo(0xdfe8ff, 1.2, 0.7); bh.scale.setScalar(5); bh.position.copy(bc.position); P.add(bh); G.beacon = bc;
  ANIM.push(t => { bc.rotation.y = t * 0.8; bc.position.y = 9.5 + Math.sin(t * 1.3) * 0.3; bh.position.y = bc.position.y; });
  /* a holographic sign turning above the roof, readable from any side */
  const hs = holoSign(def.name.toUpperCase(), '', 9); hs.position.set(0, 12.4, -1.6); P.add(hs);
  ANIM.push(t => { hs.rotation.y = t * 0.25; hs.material.opacity = 0.7 + Math.sin(t * 13) * 0.06; });
  def.works.forEach((wk, j) => { const x = (j - (def.works.length - 1) / 2) * 4.6, H = Math.min(2.7, 2.6 / wk.ar), W = H * wk.ar, yc = 2.3, src = wk.src || `art/${wk.id}.jpg?v=2`;
    const tex = ARTLOAD.load(src); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.32, roughness: 0.6 })); pic.position.set(x, yc, -6.33); P.add(pic);
    [[0, H / 2 + 0.06, W + 0.24, 0.12], [0, -H / 2 - 0.06, W + 0.24, 0.12], [-W / 2 - 0.06, 0, 0.12, H], [W / 2 + 0.06, 0, 0.12, H]].forEach(([fx, fy, w, h]) => box(w, h, 0.1, FRAME, x + fx, yc + fy, -6.33));
    const fix = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.34, 12), STEEL); fix.position.set(x, 4.5, -5.1); fix.rotation.x = -0.85; P.add(fix);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.8, H + 1.8), new THREE.MeshBasicMaterial({ map: RADIAL, color: new THREE.Color(0.9, 0.93, 1).multiplyScalar(0.32), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); pool.position.set(x, yc + 0.25, -6.38); P.add(pool);
    const plaque = plaqueSign('ABC'[j], wk.title); plaque.position.set(x + W / 2 + 0.62, 1.45, -6.38); P.add(plaque);
    /* a ring on the floor where she stands to step in: big and bright, with a faint fill, so it reads as a spot to stand on */
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.0, 48), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.55, toneMapped: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.17, -4.0); P.add(ring);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(0.85, 48), new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.1, toneMapped: false, depthWrite: false, side: THREE.DoubleSide })); fill.position.z = -0.002; ring.add(fill);
    const vw = wp(x, -4.0); G.works.push({ ...wk, src, view: new V3(vw.x, 0, vw.z), letter: 'ABC'[j], ring, pic }); });
  GALLERIES.push(G); return G;
}

/* ---------- the bus: a black ribbon across the board, six lanes of packets running both ways ---------- */
const RIVER = (() => {
  const pts = [[-62, 12], [-46, 17], [-30, 15], [-14, 10], [2, 13], [18, 9], [34, 12], [48, 18], [62, 24]].map(([x, z]) => new V3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), N = 120, W = 5.2, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++){ const t = i / N, p = curve.getPoint(t), tg = curve.getTangent(t), n = new V3(-tg.z, 0, tg.x).normalize();
    for (const k of [-1, 1]){ const x = p.x + n.x * W / 2 * k, z = p.z + n.z * W / 2 * k; pos.push(x, terrainH(x, z) + 0.12, z); uv.push(t * 14, k < 0 ? 0 : 1); }
    if (i < N){ const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x05080b, metalness: 0.6, roughness: 0.25, envMapIntensity: 0.8, side: THREE.DoubleSide }); mat.defines = { USE_UV: '' };
  mat.onBeforeCompile = sh => { sh.uniforms.uTime = TIME; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float lane = floor(vUv.y * 6.0), ly = fract(vUv.y * 6.0); float sp = 1.2 + fract(sin(lane * 12.9898) * 43758.5) * 2.2, dir = mod(lane, 2.0) < 1.0 ? 1.0 : -1.0;
      float run = vUv.x * 3.0 - uTime * sp * 0.25 * dir + lane * 0.37; float pk = step(0.7, fract(run)) * step(0.25, ly) * step(ly, 0.75) * step(0.35, fract(sin((floor(run) + lane * 7.0) * 78.233) * 43758.5));
      float rail = step(0.93, ly) + step(ly, 0.07);
      totalEmissiveRadiance += vec3(0.9, 0.95, 1.0) * pk * 1.2 + vec3(0.5, 0.54, 0.6) * rail * 0.3;`); };
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; scene.add(m);
  const dist = (x, z) => { let best = 1e9; for (let i = 0; i <= 80; i++){ const p = curve.getPoint(i / 80); best = Math.min(best, Math.hypot(p.x - x, p.z - z)); } return best; };
  return { curve, dist, W };
})();
/* light bridges where the paths cross it */
[0.3, 0.62].forEach(t => { const p = RIVER.curve.getPoint(t), tg = RIVER.curve.getTangent(t), n = new V3(-tg.z, 0, tg.x).normalize();
  const g = new THREE.Group(); g.position.set(p.x, terrainH(p.x, p.z) + 0.32, p.z); g.rotation.y = Math.atan2(n.x, n.z); scene.add(g);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, RIVER.W + 2.6), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.32, toneMapped: false })); g.add(slab);
  [-1, 1].forEach(k => [-1, 1].forEach(j => { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.2, 8), CHROME); post.position.set(k * 1.3, 0.6, j * (RIVER.W / 2 + 1.2)); g.add(post); const h = halo(0xdfe8ff, 1.2, 0.7); h.scale.setScalar(0.8); h.position.set(k * 1.3, 1.3, j * (RIVER.W / 2 + 1.2)); g.add(h); })); });
/* ---------- what stands on the board: chips, capacitors, coils, heat sinks; trees of monitors that remember the pictures;
   memory modules round the rim like a skyline, with little cities of light on the far chips ---------- */
/* the straight ways from where she lands to each bank and the core are kept clear */
const LANES = [S.gal1, S.gal2, S.gal3, S.well].map(p => [S.start[0], S.start[1], p[0], p[1]]);
const laneDist = (x, z) => { let b = 1e9; for (const [ax, az, bx, bz] of LANES){ const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b; };
const TL = new THREE.TextureLoader();
const SCREENS = (() => { /* what the screens in here show: the nine pictures, colour bars, static, no signal */
  const art = ['garment-0', 'lilac-0', 'chrome-b', 'gown-mermaid', 'gown-slash', 'gown-cape', 'chrome-a', 'chrome-b', 'chrome-c'].map(id => { const t = TL.load(`art/${id}.jpg?v=2`); t.colorSpace = THREE.SRGBColorSpace; const m0 = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(0.95, 0.98, 1.05) }); m0.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));'); }; return m0; });
  const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return { c, t }; };
  const bars = cv(64, 48, g => { ['#e6e6e6', '#c2c2c2', '#9e9e9e', '#7a7a7a', '#565656', '#323232', '#141414'].forEach((col, i) => { g.fillStyle = col; g.fillRect(i * 64 / 7, 0, 64 / 7 + 1, 34); }); g.fillStyle = '#111'; g.fillRect(0, 34, 64, 14); g.fillStyle = '#fff'; g.fillRect(8, 38, 10, 6); g.fillStyle = '#555'; g.fillRect(26, 38, 12, 6); });
  const nosig = cv(64, 48, g => { g.fillStyle = '#1b1d22'; g.fillRect(0, 0, 64, 48); g.fillStyle = '#dfe8ff'; g.font = `700 8px ${FONT}`; g.fillText('NO SIGNAL', 8, 26); });
  const st = cv(64, 48, g => { g.fillStyle = '#777'; g.fillRect(0, 0, 64, 48); }), sg = st.c.getContext('2d'), sd = sg.createImageData(64, 48);
  const m = t => new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(0.9, 0.95, 1), toneMapped: false });
  let acc = 0; const tick = dt => { acc += dt; if (acc < 0.07) return; acc = 0; for (let i = 0; i < sd.data.length; i += 4){ const v = Math.random() * 255 | 0; sd.data[i] = sd.data[i + 1] = sd.data[i + 2] = v; sd.data[i + 3] = 255; } sg.putImageData(sd, 0, 0); st.t.needsUpdate = true; };
  return { art, bars: m(bars.t), nosig: m(nosig.t), stat: m(st.t), tick }; })();
const CRT_BODY = new THREE.MeshStandardMaterial({ color: 0x3e424a, roughness: 0.38, metalness: 0.8 }), CABLE = new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.55, metalness: 0.2 }), CABLE_RED = new THREE.MeshStandardMaterial({ color: 0x9199a5, roughness: 0.32, metalness: 0.95 });
/* monitors are gathered up and merged: one mesh for all the cases, one for each kind of picture */
const CRTS = { body: [], scr: new Map(), M: new THREE.Matrix4(), one: new V3(1, 1, 1) };
function placeCRT(w, pos, quat, mat){ const h = w * 0.78, d = w * 0.8, snow = mat === SCREENS.stat; CRTS.M.compose(pos, quat, CRTS.one);
  CRTS.body.push(new THREE.BoxGeometry(w, h, d * 0.5).applyMatrix4(CRTS.M)); if (!snow) CRTS.body.push(new THREE.BoxGeometry(w * 0.7, h * 0.7, d * 0.5).translate(0, 0, -d * 0.45).applyMatrix4(CRTS.M));
  if (!CRTS.scr.has(mat)) CRTS.scr.set(mat, []); const L = CRTS.scr.get(mat), o = 0.012, dd = d * 0.5;
  L.push(new THREE.PlaneGeometry(w * 0.82, h * 0.78).translate(0, 0, dd / 2 + o).applyMatrix4(CRTS.M));
  /* a static TV is static on every face: back, both sides, top and bottom too (no tube behind it) */
  if (snow) L.push(new THREE.PlaneGeometry(w * 0.82, h * 0.78).rotateY(Math.PI).translate(0, 0, -dd / 2 - o).applyMatrix4(CRTS.M),
    new THREE.PlaneGeometry(dd * 0.82, h * 0.78).rotateY(Math.PI / 2).translate(w / 2 + o, 0, 0).applyMatrix4(CRTS.M),
    new THREE.PlaneGeometry(dd * 0.82, h * 0.78).rotateY(-Math.PI / 2).translate(-w / 2 - o, 0, 0).applyMatrix4(CRTS.M),
    new THREE.PlaneGeometry(w * 0.82, dd * 0.82).rotateX(-Math.PI / 2).translate(0, h / 2 + o, 0).applyMatrix4(CRTS.M),
    new THREE.PlaneGeometry(w * 0.82, dd * 0.82).rotateX(Math.PI / 2).translate(0, -h / 2 - o, 0).applyMatrix4(CRTS.M)); }
function flushCRTs(){ if (CRTS.body.length){ const m = new THREE.Mesh(mergeGeometries(CRTS.body), CRT_BODY); m.castShadow = true; scene.add(m); } CRTS.scr.forEach((geos, mat) => scene.add(new THREE.Mesh(mergeGeometries(geos), mat))); CRTS.body = []; CRTS.scr = new Map(); }
const pickScreen = r => { const v = r(); return v < 0.62 ? SCREENS.art[Math.floor(r() * 9)] : v < 0.8 ? SCREENS.stat : v < 0.92 ? SCREENS.bars : SCREENS.nosig; };
ANIM.push((t, dt) => SCREENS.tick(dt));
(() => { const r = mulberry(31), Y = new V3(0, 1, 0), q = new THREE.Quaternion(), e = new THREE.Euler();
  const free = (x, z, pad = 2.5) => !FLAT.some(s => Math.hypot(x - s.x, z - s.z) < s.r + pad) && RIVER.dist(x, z) > RIVER.W / 2 + 1.4 && laneDist(x, z) > Math.min(5, pad + 1.5);
  const spot = (dmin, dmax, pad) => { for (let k = 0; k < 60; k++){ const a = r() * TAU, d = dmin + r() * (dmax - dmin), x = Math.cos(a) * d, z = Math.sin(a) * d; if (free(x, z, pad)) return [x, z]; } return null; };

  /* monitor trees: a trunk of twisted cable, and screens for leaves, each one holding a picture or nothing but snow */
  const cables = [], redCables = [];
  for (let i = 0; i < 16; i++){ const p = spot(9, 54, 7); if (!p) continue; const [x, z] = p, y = terrainH(x, z), h = 5 + r() * 4.5;
    for (let k = 0; k < 4; k++){ const ph = r() * TAU, pts = []; for (let s = 0; s <= 6; s++){ const u = s / 6; pts.push(new V3(x + Math.cos(ph + u * 4) * 0.22 * (1 - u * 0.5), y - 0.2 + u * h, z + Math.sin(ph + u * 4) * 0.22 * (1 - u * 0.5))); } (k === 3 ? redCables : cables).push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.09 + r() * 0.05, 6)); }
    const n = 5 + Math.floor(r() * 3); for (let k = 0; k < n; k++){ const a = k / n * TAU + r() * 0.6, hy = y + h * (0.45 + 0.55 * (k / n)) + r() * 0.4, len = 0.9 + r() * 1.3, w = 0.75 + r() * 0.6, tip = new V3(x + Math.cos(a) * len, hy, z + Math.sin(a) * len);
      cables.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(x, hy - 0.5, z), new V3(x + Math.cos(a) * len * 0.5, hy + 0.25, z + Math.sin(a) * len * 0.5), tip]), 8, 0.05, 5));
      e.set(-0.15 + r() * 0.3, Math.atan2(Math.cos(a), Math.sin(a)) + (r() - 0.5) * 0.5, (r() - 0.5) * 0.25); q.setFromEuler(e); placeCRT(w, tip.clone().add(new V3(Math.cos(a) * w * 0.3, 0, Math.sin(a) * w * 0.3)), q.clone(), pickScreen(r)); }
    addPillar(x, z, 0.45); const hl = halo(0xe6f0ff, 0.7, 0.3); hl.scale.setScalar(4.5); hl.position.set(x, y + h * 0.75, z); scene.add(hl); }

  flushCRTs(); const cm = new THREE.Mesh(mergeGeometries(cables.map(g => g.toNonIndexed())), CABLE); cm.castShadow = true; scene.add(cm); scene.add(new THREE.Mesh(mergeGeometries(redCables), CABLE_RED));

  /* chips: black slabs with silver legs. Low enough to climb on */
  /* their tops are printed like real parts: a maker's mark, a part number, a date code, the pin-1 dot */
  const chipTex = (() => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const g = cv.getContext('2d'); g.fillStyle = '#17191e'; g.fillRect(0, 0, 256, 160);
    for (let k = 0; k < 1400; k++){ g.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`; g.fillRect(Math.random() * 256, Math.random() * 160, 1, 1); }
    g.fillStyle = 'rgba(235,238,242,.82)'; g.font = `700 22px ${FONT}`; g.fillText('ARC-2090', 22, 52); g.font = `600 17px ${FONT}`; g.fillText('14 01A 2211', 22, 82); g.fillText('K4F8E3 · TW', 22, 108); g.font = `500 13px ${FONT}`; g.fillText('© 2089', 22, 132);
    g.strokeStyle = 'rgba(235,238,242,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(220, 128, 9, 0, TAU); g.stroke(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const CHIPM = new THREE.MeshStandardMaterial({ color: 0xffffff, map: chipTex, roughness: 0.4, metalness: 0.5 }), LEG = new THREE.MeshStandardMaterial({ color: 0xcfd5de, roughness: 0.25, metalness: 1 }), chips = [], legs = [];
  for (let i = 0; i < 44; i++){ const p = spot(8, 56, 2); if (!p) continue; const [x, z] = p, y = terrainH(x, z), w = 1.2 + r() * r() * 4, d = 1 + r() * r() * 3, h = 0.3 + r() * 0.35, yaw = Math.floor(r() * 4) * Math.PI / 4;
    chips.push(new THREE.BoxGeometry(w, h, d).rotateY(yaw).translate(x, y + h / 2 + 0.08, z));
    for (let k = -w / 2 + 0.2; k < w / 2; k += 0.32) [-1, 1].forEach(s => legs.push(new THREE.BoxGeometry(0.12, 0.1, 0.3).translate(k, 0.05, s * (d / 2 + 0.1)).rotateY(yaw).translate(x, y, z)));
    addPillar(x, z, Math.max(w, d) * 0.5, y + h + 0.08); }
  const chipMesh = new THREE.Mesh(mergeGeometries(chips), CHIPM); chipMesh.castShadow = chipMesh.receiveShadow = true; scene.add(chipMesh, new THREE.Mesh(mergeGeometries(legs), LEG));

  /* capacitors: dark cans with a stripe and a silver lid. Coils of copper. Finned heat sinks */
  const caps = [], lids = [], bands = [], coils = [], cores = [], fins = [], vents = [];
  for (let i = 0; i < 34; i++){ const p = spot(8, 56, 8); if (!p) continue; const [x, z] = p, y = terrainH(x, z), rad = 0.45 + r() * 0.75, h = 1.6 + r() * 4.2;
    caps.push(new THREE.CylinderGeometry(rad, rad, h, 20).translate(x, y + h / 2, z)); lids.push(new THREE.CylinderGeometry(rad * 0.92, rad * 0.92, 0.06, 20).translate(x, y + h + 0.03, z));
    /* the vent scored into the lid, a cross like on a real electrolytic */
    [0, Math.PI / 2].forEach(a => vents.push(new THREE.BoxGeometry(rad * 1.5, 0.03, 0.06).rotateY(a).translate(x, y + h + 0.075, z))); bands.push(new THREE.CylinderGeometry(rad * 1.01, rad * 1.01, h * 0.86, 20, 1, true, r() * TAU, 0.9).translate(x, y + h / 2, z)); addPillar(x, z, rad); }
  for (let i = 0; i < 10; i++){ const p = spot(10, 54, 6); if (!p) continue; const [x, z] = p, y = terrainH(x, z), n = 5 + Math.floor(r() * 4); cores.push(new THREE.CylinderGeometry(0.5, 0.5, n * 0.3 + 0.3, 14).translate(x, y + (n * 0.3 + 0.3) / 2, z));
    for (let k = 0; k < n; k++) coils.push(new THREE.TorusGeometry(0.66, 0.14, 8, 28).rotateX(Math.PI / 2).translate(x, y + 0.3 + k * 0.3, z)); addPillar(x, z, 0.85); }
  for (let i = 0; i < 9; i++){ const p = spot(12, 54, 7); if (!p) continue; const [x, z] = p, y = terrainH(x, z), w = 2 + r() * 1.5, h = 1.6 + r() * 1.6; fins.push(new THREE.BoxGeometry(w, 0.3, w).translate(x, y + 0.15, z)); for (let k = -w / 2 + 0.12; k < w / 2; k += 0.3) fins.push(new THREE.BoxGeometry(0.1, h, w).translate(x + k, y + 0.3 + h / 2, z)); addPillar(x, z, w * 0.62); }
  const mk = (geos, mat, sh = true) => { if (!geos.length) return; const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = sh; m.receiveShadow = true; scene.add(m); };
  /* real capacitors: a brushed metal can, a dark stripe down the negative side, a vented lid */
  mk(caps, new THREE.MeshStandardMaterial({ color: 0x8a929e, roughness: 0.24, metalness: 1 })); mk(lids, LEG, false); mk(vents, new THREE.MeshStandardMaterial({ color: 0x4a4f58, roughness: 0.5, metalness: 0.8 }), false); mk(bands, new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.45, metalness: 0.6, side: THREE.DoubleSide }), false);
  mk(coils, new THREE.MeshStandardMaterial({ color: 0xd2d8e0, roughness: 0.18, metalness: 1 })); mk(cores, CHIPM); mk(fins, new THREE.MeshStandardMaterial({ color: 0x8e96a3, roughness: 0.35, metalness: 0.9 }));

  /* memory modules round the rim: green slabs as tall as buildings, rows of black chips, gold teeth, a bar of light along the top */
  const slabs = [], mchips = [], gold = [], N = 24, bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.5, 0.5), new THREE.MeshBasicMaterial({ toneMapped: false }), N), M = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < N; i++){ const a = i / N * TAU + r() * 0.12, d = 68 + r() * 16, x = Math.cos(a) * d, z = Math.sin(a) * d, y = terrainH(x, z) - 2, w = 13 + r() * 9, h = 12 + r() * 12, yaw = Math.atan2(-x, -z) + (r() - 0.5) * 0.5;
    const put = (g, lx, ly, lz) => g.translate(lx, ly, lz).rotateY(yaw).translate(x, y, z);
    slabs.push(put(new THREE.BoxGeometry(w, h, 0.9), 0, h / 2, 0)); gold.push(put(new THREE.BoxGeometry(w * 0.92, 1.1, 1.0), 0, 0.9, 0));
    for (let cx = -w / 2 + 2; cx < w / 2 - 1; cx += 3.4) for (let cy = 4; cy < h - 3; cy += 4.6) mchips.push(put(new THREE.BoxGeometry(2.4, 3.2, 0.5), cx, cy, 0.55));
    q.setFromAxisAngle(Y, yaw); M.compose(new V3(x, y + h + 0.3, z), q, new V3(w, 1, 1)); bars.setMatrixAt(i, M); col.setRGB(0.9, 0.95, 1).multiplyScalar(1.0 + (i % 3) * 0.35); bars.setColorAt(i, col); }
  const RAM_PCB = new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: 0.35, metalness: 0.85 }), GOLD = new THREE.MeshStandardMaterial({ color: 0xd5dae3, roughness: 0.16, metalness: 1 });
  mk(slabs, RAM_PCB); mk(mchips, CHIPM, false); mk(gold, GOLD, false); scene.add(bars);

  /* RAM in its slots beside the core, at her scale: four sticks standing in black slots with white latches, rows of chips, a label, gold fingers */
  { const L = 12, H = 4.6, gap = 1.7, cands = [];
    /* the first clear patch on a ring round the core, close enough to see from it */
    for (const d of [17, 21, 25, 29]) for (let a = 0; a < TAU; a += 0.3) cands.push([S.well[0] + Math.cos(a) * d, S.well[1] + Math.sin(a) * d]);
    const PILL = PILLARS.slice(), ok = ([bx, bz]) => [0, 1, 2, 3].every(i => [-L / 2, -L / 4, 0, L / 4, L / 2].every(dz => { const x = bx + i * gap, z = bz + dz; return free(x, z, 0.5) && PILL.every(p => Math.hypot(p.x - x, p.z - z) > p.r + 1.2); }));
    const base = cands.find(ok); DIMM_AT = base || null;
    if (base){ const [bx, bz] = base, sticks = [], dchips = [], fingers = [], slots = [], latches = [], labels = [], lbl = (() => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const g = cv.getContext('2d'); g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#16181c'; g.font = `800 26px ${FONT}`; g.fillText('ARCHIVE DDR9', 12, 36); g.font = `600 18px ${FONT}`; g.fillText('64 GB · 12800 MT/s', 12, 64); g.fillText('MEMORY · DO NOT REMOVE', 12, 86); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
      for (let i = 0; i < 4; i++){ const x = bx + i * gap, y = Math.min(...[-L / 2, 0, L / 2].map(dz => terrainH(x, bz + dz)));
        slots.push(new THREE.BoxGeometry(0.9, 0.8, L + 0.8).translate(x, y + 0.4, bz));
        [-1, 1].forEach(s => latches.push(new THREE.BoxGeometry(0.7, 1.4, 0.35).translate(x, y + 0.9, bz + s * (L / 2 + 0.45))));
        sticks.push(new THREE.BoxGeometry(0.16, H, L).translate(x, y + 0.75 + H / 2, bz)); fingers.push(new THREE.BoxGeometry(0.18, 0.35, L * 0.96).translate(x, y + 0.9, bz));
        [-1, 1].forEach(s => { for (let k = 0; k < 8; k++) dchips.push(new THREE.BoxGeometry(0.12, 1.5, 1.15).translate(x + s * 0.14, y + 0.75 + H * 0.45, bz - L / 2 + 0.9 + k * 1.47)); });
        labels.push(new THREE.PlaneGeometry(3.6, 1.35).rotateY(Math.PI / 2).translate(x + 0.215, y + 0.75 + H * 0.82, bz + 1.5));
        for (let dz = -L / 2; dz <= L / 2; dz += 1.2) addPillar(x, bz + dz, 0.55); }
      mk(slots, new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.55, metalness: 0.3 })); mk(latches, new THREE.MeshStandardMaterial({ color: 0xe9ebee, roughness: 0.5, metalness: 0.1 }));
      mk(sticks, RAM_PCB); mk(dchips, CHIPM); mk(fingers, GOLD, false); mk(labels, new THREE.MeshStandardMaterial({ map: lbl, roughness: 0.6, metalness: 0 }), false); } }

  /* cities of light on the far chips: towers no taller than a pin, by the hundred */
  const CN = 420, city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), CN); let ci = 0; const palette = [0xffffff, 0xdfe8f2, 0xaeb8c6, 0xeaf4ff, 0x8f99a8];
  for (let b = 0; b < 7; b++){ const a = b / 7 * TAU + 0.4, d = 58 + r() * 6, bx = Math.cos(a) * d, bz = Math.sin(a) * d, by = terrainH(bx, bz), W = 9 + r() * 5; chips.length = 0;
    const base = new THREE.Mesh(new THREE.BoxGeometry(W, 1.2, W), CHIPM); base.position.set(bx, by + 0.6, bz); base.rotation.y = a; base.castShadow = true; scene.add(base);
    for (let k = 0; k < CN / 7 && ci < CN; k++){ const lx = (r() - 0.5) * W * 0.86, lz = (r() - 0.5) * W * 0.86, c = Math.cos(a), s = Math.sin(a), h = 0.6 + Math.pow(r(), 2.2) * 7 * (1 - Math.hypot(lx, lz) / W), tw = 0.3 + r() * 0.5;
      M.compose(new V3(bx + lx * c + lz * s, by + 1.2, bz - lx * s + lz * c), q.setFromAxisAngle(Y, a), new V3(tw, h, tw)); city.setMatrixAt(ci, M); col.setHex(palette[Math.floor(r() * palette.length)]).multiplyScalar(0.25 + r() * 0.9); city.setColorAt(ci, col); ci++; } }
  city.count = ci; scene.add(city);

  /* the drive towers in the north, where the rest of the archive is kept */
  const [tx, tz] = S.towers, tb = terrainH(tx, tz);
  for (let i = 0; i < 14; i++){ const a = r() * TAU, d = r() * 10, x = tx + Math.cos(a) * d, z = tz + Math.sin(a) * d, h = 10 + r() * 22, w = 1.2 + r() * 2.2;
    const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: 0x14171d, metalness: 0.9, roughness: 0.3 })); t.position.set(x, tb + h / 2, z); t.castShadow = true; scene.add(t); addPillar(x, z, w * 0.8);
    for (let k = 0; k < Math.floor(h / 1.1); k++){ if (r() < 0.4) continue; const led = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.7, 0.1), glow(0xe6f0ff, r() < 0.15 ? 2.4 : 1.2)); led.position.set(x, tb + 0.9 + k * 1.1, z + w / 2 + 0.01); scene.add(led); } }

  /* ---------- the big parts of a real case, at her scale: a CPU tower cooler, the power supply with its cables, a graphics card, a drive cage.
     Brushed aluminium and chrome like the rest of the board, with cyan light where a real build would have its RGB ---------- */
  const ALU = new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.22, metalness: 1 }), PIPE = new THREE.MeshStandardMaterial({ color: 0xeef1f6, roughness: 0.08, metalness: 1 });
  const DARKM = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.42, metalness: 0.65 }), BLADE = new THREE.MeshStandardMaterial({ color: 0x2a2e36, roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide });
  const RGB = glow(0x8ff0ff, 1.7), SLEEVE = new THREE.MeshStandardMaterial({ color: 0xb8bfca, roughness: 0.3, metalness: 0.9 }), SLEEVE_R = new THREE.MeshStandardMaterial({ color: 0xc0262d, roughness: 0.4, metalness: 0.3 });
  const part = (geo, mat, x, y, z, parent, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const faceStart = (x, z) => Math.atan2(-x, -z);
  /* a fan: square frame, seven swept blades on a hub, a ring of light; it spins */
  const makeFan = (size, parent, x, y, z, rx = 0, ry = 0, speed = 3) => { const f = new THREE.Group(); f.position.set(x, y, z); f.rotation.set(rx, ry, 0); parent.add(f); const R = size * 0.46;
    [[0, size / 2 - 0.12, size, 0.24], [0, -size / 2 + 0.12, size, 0.24], [size / 2 - 0.12, 0, 0.24, size], [-size / 2 + 0.12, 0, 0.24, size]].forEach(([bx, by, bw, bh]) => part(new THREE.BoxGeometry(bw, bh, 0.5), DARKM, bx, by, 0, f));
    part(new THREE.TorusGeometry(R + 0.06, 0.07, 8, 48), RGB, 0, 0, 0.22, f).castShadow = false; part(new THREE.TorusGeometry(R + 0.2, 0.12, 8, 48), DARKM, 0, 0, 0, f);
    const rot = new THREE.Group(); f.add(rot); part(new THREE.CylinderGeometry(R * 0.28, R * 0.28, 0.45, 24), DARKM, 0, 0, 0, rot, Math.PI / 2);
    for (let i = 0; i < 7; i++){ const b = part(new THREE.BoxGeometry(R * 0.68, R * 0.3, 0.05), BLADE, Math.cos(i / 7 * TAU) * R * 0.6, Math.sin(i / 7 * TAU) * R * 0.6, 0, rot, 0.45, 0, i / 7 * TAU); b.castShadow = false; }
    ANIM.push((t, dt) => { rot.rotation.z -= dt * speed; }); return f; };

  /* 1 · the CPU tower cooler, on the empty pad to the north-west: a stack of thin aluminium fins, chrome heat pipes rising through it, a fan on its face */
  { const [x, z] = S.gal3, c = at(new THREE.Group(), x, z, 0, faceStart(x, z)), fins = [];
    part(new THREE.BoxGeometry(6.4, 0.7, 6.4), DARKM, 0, 0.35, 0, c); part(new THREE.BoxGeometry(3.2, 0.5, 3.2), PIPE, 0, 0.95, 0, c);
    for (let y = 1.6; y < 9.2; y += 0.22) fins.push(new THREE.BoxGeometry(7.2, 0.06, 4.6).translate(0, y, 0)); part(mergeGeometries(fins), ALU, 0, 0, 0, c);
    part(new THREE.BoxGeometry(7.4, 0.35, 4.8), DARKM, 0, 9.35, 0, c); part(new THREE.BoxGeometry(7.0, 0.1, 0.12), RGB, 0, 9.55, 2.3, c).castShadow = false;
    for (let i = 0; i < 4; i++){ const xl = -2.9 + i * 0.42, xr = 1.64 + i * 0.42, zz = -1.2 + (i % 2) * 2.4;
      const curve = new THREE.CatmullRomCurve3([new V3(xl, 9.9, zz), new V3(xl, 2.0, zz), new V3(xl * 0.45, 1.0, zz), new V3(xr * 0.45, 1.0, zz), new V3(xr, 2.0, zz), new V3(xr, 9.9, zz)], false, 'catmullrom', 0.3);
      part(new THREE.TubeGeometry(curve, 64, 0.17, 10), PIPE, 0, 0, 0, c); [xl, xr].forEach(px => part(new THREE.SphereGeometry(0.17, 10, 8), PIPE, px, 9.9, zz, c)); }
    makeFan(7.2, c, 0, 5.4, 2.65, 0, 0, 4.5); addPillar(x, z, 4.4); }

  /* 2 · the power supply, on the empty pad to the north-east: a black block with a big fan in its top, a printed label, and a bundle of sleeved cables to the board */
  { const [x, z] = S.gal4, yaw = faceStart(x, z), p = at(new THREE.Group(), x, z, 0, yaw), W = 11, H = 5.6, D = 8;
    part(new THREE.BoxGeometry(W, H, D), DARKM, 0, H / 2, 0, p); part(new THREE.BoxGeometry(W + 0.1, 0.12, D + 0.1), ALU, 0, H, 0, p);
    makeFan(6.4, p, 0, H + 0.3, -0.3, -Math.PI / 2, 0, 6); for (let k = 1; k <= 5; k++) part(new THREE.TorusGeometry(k * 0.6, 0.05, 6, 48), ALU, 0, H + 0.58, -0.3, p, -Math.PI / 2);
    const lbl = (() => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160; const g = cv.getContext('2d'); g.fillStyle = '#e9ecf1'; g.fillRect(0, 0, 512, 160); g.fillStyle = '#121418'; g.font = `900 40px ${FONT}`; g.fillText('ARCHIVE PSU', 24, 58); g.font = `600 26px ${FONT}`; g.fillText('2090 W · 80 PLUS TITANIUM', 24, 98); g.font = `500 18px ${FONT}`; g.fillText('AC INPUT 100-240V ~ · DO NOT OPEN', 24, 134); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    part(new THREE.PlaneGeometry(4.6, 1.44), new THREE.MeshStandardMaterial({ map: lbl, roughness: 0.6 }), -2.6, H * 0.55, D / 2 + 0.01, p);
    for (let k = 0; k < 6; k++) part(new THREE.BoxGeometry(0.9, 0.6, 0.3), new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.6 }), 1.0 + (k % 3) * 1.2, 1.4 + Math.floor(k / 3) * 0.9, D / 2 + 0.15, p);
    addPillar(x, z, 6.4);
    /* the cables: out of the modular sockets, down to the board, across it, and up into a 24-pin plug */
    const c = Math.cos(yaw), s = Math.sin(yaw), wx = (lx, lz) => x + lx * c + lz * s, wz = (lx, lz) => z - lx * s + lz * c, endD = 16, tubes = [], reds = [];
    for (let k = 0; k < 8; k++){ const off = (k - 3.5) * 0.32, sx = 1.0 + (k % 3) * 1.2, sy = 1.4 + Math.floor((k % 6) / 3) * 0.9, pts = [];
      [[sx, sy, D / 2 + 0.3], [sx + off * 0.3, 0.4, D / 2 + 2.2], [off * 1.2, 0.3, D / 2 + 6], [off * 0.6 - 1.5, 0.3, D / 2 + 11], [off * 0.25 - 2, 0.6, D / 2 + endD - 0.6], [off * 0.25 - 2, 1.0, D / 2 + endD]].forEach(([lx, ly, lz]) => pts.push(new V3(wx(lx, lz), terrainH(wx(lx, lz), wz(lx, lz)) + ly + 0.12, wz(lx, lz))));
      (k === 2 || k === 5 ? reds : tubes).push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.13, 8)); }
    mk(tubes, SLEEVE); mk(reds, SLEEVE_R);
    const plug = at(new THREE.Group(), wx(-2, D / 2 + endD + 0.4), wz(-2, D / 2 + endD + 0.4), 0, yaw); part(new THREE.BoxGeometry(3.4, 1.3, 1.1), new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.6 }), 0, 0.65, 0, plug); part(new THREE.BoxGeometry(3.0, 0.1, 0.9), RGB, 0, 1.32, 0, plug).castShadow = false; }

  /* 3 · a graphics card lying on the board: its shroud, three fans, a light strip, a steel bracket at one end. Low enough to climb on */
  { const ok = (cx, cz, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, 0, 1]){ const lx = u * 9, lz = v * 3.6, px = cx + lx * c + lz * s, pz = cz - lx * s + lz * c; if (!free(px, pz, 1.2) || PILLARS.some(p => Math.hypot(p.x - px, p.z - pz) < p.r + 0.8)) return false; } return true; };
    let found = null; for (let k = 0; k < 400 && !found; k++){ const a = r() * TAU, d = 16 + r() * 30, cx = Math.cos(a) * d, cz = Math.sin(a) * d, yaw = Math.floor(r() * 4) * Math.PI / 4; if (ok(cx, cz, yaw)) found = [cx, cz, yaw]; }
    if (found){ const [cx, cz, yaw] = found, g = at(new THREE.Group(), cx, cz, 0, yaw); PC_AT.gpu = [cx, cz];
      part(new THREE.BoxGeometry(17, 0.25, 6.4), RAM_PCB, 0, 0.13, 0, g); part(new THREE.BoxGeometry(15.6, 1.2, 6.0), DARKM, -0.4, 0.85, 0, g); part(new THREE.BoxGeometry(15.4, 0.06, 0.08), RGB, -0.4, 1.0, 3.02, g).castShadow = false;
      part(new THREE.BoxGeometry(14, 0.3, 0.5), GOLD, -0.5, 0.13, -3.4, g); part(new THREE.BoxGeometry(0.25, 3.4, 6.6), ALU, 8.6, 1.7, 0, g);
      [-5.2, -0.4, 4.4].forEach(fx => makeFan(4.6, g, fx, 1.5, 0, -Math.PI / 2, 0, 5));
      const lab = (() => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const q = cv.getContext('2d'); q.fillStyle = 'rgba(0,0,0,0)'; q.fillRect(0, 0, 512, 64); q.fillStyle = '#e6ebf2'; q.font = `900 40px ${FONT}`; q.fillText('ARC-X 9090', 14, 46); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
      part(new THREE.PlaneGeometry(4, 0.5), new THREE.MeshBasicMaterial({ map: lab, transparent: true, toneMapped: false }), -4.4, 0.85, 3.01, g).castShadow = false;
      const c = Math.cos(yaw), s = Math.sin(yaw); for (let u = -8; u <= 8; u += 2.6) addPillar(cx + u * c, cz - u * s, 3.3, terrainH(cx, cz) + 1.45); } }

  /* 4 · a drive cage: an open steel frame with drive sleds slid into it, their activity lights blinking */
  { let found = null; for (let k = 0; k < 300 && !found; k++){ const a = r() * TAU, d = 14 + r() * 34, cx = Math.cos(a) * d, cz = Math.sin(a) * d; if ([[0, 0], [3, 3], [-3, 3], [3, -3], [-3, -3]].every(([ox, oz]) => free(cx + ox, cz + oz, 1) && PILLARS.every(p => Math.hypot(p.x - cx - ox, p.z - cz - oz) > p.r + 1))) found = [cx, cz]; }
    if (found){ const [cx, cz] = found, g = at(new THREE.Group(), cx, cz, 0, faceStart(cx, cz)), Wc = 6; PC_AT.cage = [cx, cz]; const Hc = 7.5, Dc = 5.5, leds = [];
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => part(new THREE.BoxGeometry(0.25, Hc, 0.25), ALU, sx * Wc / 2, Hc / 2, sz * Dc / 2, g));
      for (let y = 0.2; y <= Hc; y += Hc / 4) [-1, 1].forEach(sx => part(new THREE.BoxGeometry(0.15, 0.15, Dc), ALU, sx * Wc / 2, y, 0, g));
      for (let k = 0; k < 4; k++){ if (k === 2) continue; const y = 0.9 + k * (Hc / 4); part(new THREE.BoxGeometry(Wc - 0.5, 1.0, Dc - 0.3), DARKM, 0, y, 0, g); part(new THREE.BoxGeometry(Wc - 0.5, 0.06, 0.06), ALU, 0, y + 0.52, Dc / 2 - 0.14, g); const led = part(new THREE.BoxGeometry(0.22, 0.12, 0.05), glow(0x8ff0ff, 2), Wc / 2 - 0.6, y, Dc / 2 - 0.12, g); led.castShadow = false; leds.push(led); }
      ANIM.push(t => leds.forEach((l, i) => { l.visible = Math.sin(t * (7 + i * 3.1) + i) > -0.2; })); addPillar(cx, cz, 4); } }
})();

/* ---------- the technology of 2090: drones on patrol, holographic signs, data rising in columns, pods on the river, a ring in orbit ---------- */
function holoSign(text, sub, w = 7){ const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  g.fillStyle = 'rgba(225,235,245,.10)'; g.fillRect(0, 0, 1024, 256); g.strokeStyle = 'rgba(225,235,245,.9)'; g.lineWidth = 6; g.strokeRect(8, 8, 1008, 240); g.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 0; y < 256; y += 6) g.fillRect(0, y, 1024, 2);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 88px ${FONT}`; g.fillStyle = '#ffffff'; g.fillText(text, 512, sub ? 104 : 128); if (sub){ g.font = `500 38px ${FONT}`; g.fillStyle = '#e6f0ff'; g.fillText(sub, 512, 194); }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); }
(() => { const r = mulberry(2090);
  /* nothing flies in here, and there is no sign. Instead, walkways: brushed metal strips laid on the board from where she lands to each bank and to the core,
     silver rails along both edges, arrows pointing the way. A round landing plate where she starts */
  const pathTex = (() => { const mk = () => { const c = document.createElement('canvas'); c.width = 128; c.height = 256; return c; }, C = mk(), E = mk(), g = C.getContext('2d'), e = E.getContext('2d');
    g.fillStyle = '#1b1d22'; g.fillRect(0, 0, 128, 256); for (let y = 0; y < 256; y += 2){ g.fillStyle = `rgba(255,255,255,${0.015 + Math.random() * 0.03})`; g.fillRect(14, y, 100, 1); }
    e.fillStyle = '#000'; e.fillRect(0, 0, 128, 256);
    [[0, 10], [118, 10]].forEach(([x, w]) => { g.fillStyle = '#c9cfd8'; g.fillRect(x, 0, w, 256); e.fillStyle = '#9aa3b0'; e.fillRect(x + 3, 0, w - 6, 256); });
    /* no arrows painted on the strip itself: the only arrows are the glowing ones that show the way */
    const t = cv => { const x = new THREE.CanvasTexture(cv); x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; x.colorSpace = THREE.SRGBColorSpace; return x; }; return { map: t(C), em: t(E) }; })();
  const PATH_M = new THREE.MeshStandardMaterial({ map: pathTex.map, emissiveMap: pathTex.em, emissive: 0xffffff, emissiveIntensity: 0.55, metalness: 0.75, roughness: 0.38, polygonOffset: true, polygonOffsetFactor: -2 });
  const walk = (a, b, endGap, from = 3) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux, W = 1.3, to = L - endGap, pos = [], uv = [], idx = [];
    for (let d = from, k = 0; d <= to + 0.01; d += 0.8, k++){ const cx = a[0] + ux * d, cz = a[1] + uz * d;
      [-1, 1].forEach(s => { const x = cx + nx * W * s, z = cz + nz * W * s; pos.push(x, Math.max(terrainH(x, z), terrainH(cx, cz)) + 0.07, z); uv.push(s < 0 ? 0 : 1, (d - from) / 5); });
      if (k) { const i = k * 2; idx.push(i - 2, i - 1, i, i - 1, i + 1, i); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, PATH_M); m.receiveShadow = true; scene.add(m); };
  /* the bank walkways run right up to the doorstep (4.4 m from the middle of the hall) */
  /* only two walkways: to the one bank and to the core. The third, which led to an empty spot where no bank stands, is gone */
  /* the two walkways meet in the middle and run on as one: there is no round plate between them any more */
  walk(S.start, S.gal1, 4.5, 0); walk(S.start, S.well, 11.5, 0);
  /* a round plate with a glowing rim: one at the crossing, and the same one where she starts, in front of the core */
  const pad = (x, z) => { const plate = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.3, 0.12, 48), new THREE.MeshStandardMaterial({ color: 0x23262c, metalness: 0.85, roughness: 0.32 })); plate.position.set(x, terrainH(x, z) + 0.06, z); plate.receiveShadow = true; scene.add(plate);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.07, 8, 64).rotateX(Math.PI / 2), glow(0xdfe8ff, 1.2)); rim.position.copy(plate.position).add(new V3(0, 0.07, 0)); scene.add(rim); };
  pad(0, S.well[1] + 10);
})();

/* ---------- the machine around her: the great fan in the lid with its ring of green light, the walls of the case and their screens,
   cables hanging down, the arms that read and write the banks, and the places where the memory has gone bad ---------- */
const GLITCH = { until: 0, next: 9 };
function glitch(ms){ const now = performance.now(); if (now < GLITCH.until) return; GLITCH.until = now + ms; canvas.classList.add('tear'); canvas.style.setProperty('--gx', ((Math.random() - 0.5) * 22).toFixed(0) + 'px'); setTimeout(() => canvas.classList.remove('tear'), ms); }
const BAD = [];
(() => { const r = mulberry(2090), noFog = m => { m.fog = false; return m; };
  /* the fan: nine blades the size of streets, turning slowly; a hub; a ring of green light round it and a smaller cold one inside */
  const FAN = new THREE.Group(); FAN.position.set(0, 54, -6); scene.add(FAN);
  const bladeM = noFog(new THREE.MeshStandardMaterial({ color: 0x9aa3ae, metalness: 0.95, roughness: 0.3, side: THREE.DoubleSide, emissive: 0x1c2229, emissiveIntensity: 0.6 }));
  for (let i = 0; i < 9; i++){ const h = new THREE.Group(); h.rotation.y = i / 9 * TAU; const b = new THREE.Mesh(new THREE.BoxGeometry(74, 0.9, 20), bladeM); b.position.x = 52; b.rotation.x = 0.42; h.add(b); FAN.add(h); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 6, 40), bladeM); FAN.add(hub);
  const ringG = new THREE.Mesh(new THREE.TorusGeometry(96, 1.7, 14, 140), noFog(new THREE.MeshStandardMaterial({ color: 0xe6ebf2, metalness: 1, roughness: 0.16, emissive: 0x9aa6b6, emissiveIntensity: 0.28 })));
  const ringL = new THREE.Mesh(new THREE.TorusGeometry(93.6, 0.4, 8, 140), noFog(glow(0xeaf6ff, 1.3))); ringL.rotation.x = Math.PI / 2; ringL.position.set(0, 50.3, -6); scene.add(ringL); ringG.rotation.x = Math.PI / 2; ringG.position.set(0, 51, -6); scene.add(ringG);
  const ringC = new THREE.Mesh(new THREE.TorusGeometry(17, 0.7, 8, 64), noFog(glow(0xe6f0ff, 1.8))); ringC.rotation.x = Math.PI / 2; ringC.position.set(0, 50.5, -6); scene.add(ringC);
  const under = new THREE.Mesh(new THREE.CircleGeometry(14, 40), noFog(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.92, 1).multiplyScalar(0.45), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))); under.rotation.x = Math.PI / 2; under.position.set(0, 50.4, -6); scene.add(under);
  for (let i = 0; i < 4; i++){ const s = new THREE.Mesh(new THREE.BoxGeometry(200, 1.6, 2.4), bladeM); s.rotation.y = i / 4 * Math.PI; s.position.set(0, 58.5, -6); scene.add(s); }
  const green = new THREE.PointLight(0xdfeaff, 520, 130, 1.6); green.position.set(0, 44, -6); scene.add(green);
  ANIM.push(t => { FAN.rotation.y = t * 0.22; ringL.material.color.setRGB(0.9, 0.96, 1).multiplyScalar(1.25 + Math.sin(t * 1.3) * 0.2); });

  /* the case: a wall all the way round, dark panels, vents, and screens nobody is watching */
  const wc = document.createElement('canvas'); wc.width = 2048; wc.height = 512; const wg = wc.getContext('2d'); wg.fillStyle = '#04090b'; wg.fillRect(0, 0, 2048, 512);
  for (let x = 0; x < 2048; x += 128){ wg.fillStyle = 'rgba(200,210,225,.09)'; wg.fillRect(x, 0, 2, 512); for (let y = 60; y < 512; y += 150){ wg.fillStyle = 'rgba(200,210,225,.06)'; wg.fillRect(x, y, 128, 2); } }
  for (let i = 0; i < 46; i++){ const w = 40 + r() * 90, h = 26 + r() * 50, x = r() * 2000, y = 150 + r() * 300, hot = r() < 0.2; wg.fillStyle = hot ? 'rgba(255,255,255,.95)' : r() < 0.5 ? 'rgba(200,215,235,.85)' : 'rgba(140,150,165,.8)'; wg.globalAlpha = 0.25 + r() * 0.6; wg.fillRect(x, y, w, h);
    wg.globalAlpha = 1; wg.strokeStyle = 'rgba(0,0,0,.6)'; wg.lineWidth = 2; wg.beginPath(); for (let k = 0; k < 8; k++) wg.lineTo(x + k * w / 7, y + h * (0.2 + r() * 0.6)); wg.stroke(); }
  for (let i = 0; i < 20; i++){ const x = r() * 2000, y = 40 + r() * 80; wg.fillStyle = 'rgba(0,0,0,.8)'; for (let k = 0; k < 9; k++) wg.fillRect(x, y + k * 7, 90, 3); }
  const wt = new THREE.CanvasTexture(wc); wt.colorSpace = THREE.SRGBColorSpace; wt.wrapS = THREE.RepeatWrapping; wt.repeat.set(3, 1);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(150, 150, 110, 72, 1, true), noFog(new THREE.MeshBasicMaterial({ map: wt, side: THREE.BackSide, color: new THREE.Color(0.75, 0.75, 0.75) }))); wall.position.y = 44; scene.add(wall);

  /* cables: loops sagging between points on the lid, and thick bundles coming down to the core and the banks */
  const cab = [], red = [];
  for (let i = 0; i < 26; i++){ const a1 = r() * TAU, d1 = 10 + r() * 70, a2 = a1 + 0.5 + r() * 1.5, d2 = 10 + r() * 70, p1 = new V3(Math.cos(a1) * d1, 53, Math.sin(a1) * d1), p2 = new V3(Math.cos(a2) * d2, 53, Math.sin(a2) * d2), mid = p1.clone().lerp(p2, 0.5); mid.y = 24 + r() * 20;
    (r() < 0.22 ? red : cab).push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p1, p1.clone().lerp(mid, 0.5).setY((53 + mid.y) / 2 - 3), mid, p2.clone().lerp(mid, 0.5).setY((53 + mid.y) / 2 - 3), p2]), 30, 0.18 + r() * 0.3, 6)); }
  const drops = [[S.well[0], S.well[1], 9, 9], [S.gal1[0], S.gal1[1], 5.2, 4], [S.gal2[0], S.gal2[1], 5.2, 4], [S.gal3[0], S.gal3[1], 5.2, 4], [S.towers[0], S.towers[1], 30, 5]];
  drops.forEach(([x, z, yb, n]) => { const base = terrainH(x, z) + yb; for (let k = 0; k < n; k++){ const ox = (r() - 0.5) * 5, oz = (r() - 0.5) * 5, top = new V3(x + ox * 4, 54, z + oz * 4);
      (k % 3 === 0 ? red : cab).push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(x + ox * 0.25, base, z + oz * 0.25), new V3(x + ox, base + (54 - base) * 0.35, z + oz), new V3(x + ox * 2.6, base + (54 - base) * 0.75, z + oz * 2.6), top]), 24, 0.2 + r() * 0.25, 6)); } });
  scene.add(new THREE.Mesh(mergeGeometries(cab), CABLE), new THREE.Mesh(mergeGeometries(red), CABLE_RED));

  /* the arms: one over each bank, hung from the lid, three joints and a claw with a red eye. They never stop adjusting */
  const ARM = new THREE.MeshStandardMaterial({ color: 0x4a5059, metalness: 0.95, roughness: 0.3 }), ACC = new THREE.MeshStandardMaterial({ color: 0xd2d8e0, metalness: 1, roughness: 0.18 });
  const arms = [S.gal1, S.gal2, S.gal3, [14, 22]].map(([x, z], i) => { const root = new THREE.Group(); root.position.set(x * 1.12, 53, z * 1.12); scene.add(root);
    const seg = (len, w, parent) => { const j = new THREE.Group(); parent.add(j); const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, w), ARM); m.position.y = -len / 2; m.castShadow = true; j.add(m);
      const k = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.85, w * 0.85, w * 1.5, 16), ACC); k.rotation.z = Math.PI / 2; j.add(k); const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, len * 0.9, 6), CABLE); hose.position.set(w * 0.62, -len / 2, 0); j.add(hose); const tip = new THREE.Group(); tip.position.y = -len; j.add(tip); return { j, tip }; };
    const a = seg(15, 2.4, root), b = seg(14, 1.9, a.tip), c = seg(8, 1.4, b.tip);
    [-1, 0, 1].forEach(k => { const f = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.4, 0.5), ARM); f.position.set(k * 0.9, -1.6, k === 0 ? 0.8 : -0.4); f.rotation.x = k === 0 ? -0.35 : 0.3; c.tip.add(f); });
    const eye = halo(0xffffff, 1.4, 0.9); eye.scale.setScalar(2.2); eye.position.y = -0.6; c.tip.add(eye);    return { root, a: a.j, b: b.j, c: c.j, ph: i * 1.7 }; });
  ANIM.push(t => arms.forEach(A => { const u = t * 0.22 + A.ph; A.root.rotation.y = Math.sin(u * 0.7) * 0.9; A.a.rotation.x = 0.35 + Math.sin(u) * 0.22; A.b.rotation.x = -0.75 + Math.sin(u * 1.3 + 1) * 0.3; A.c.rotation.x = 0.4 + Math.sin(u * 1.9 + 2) * 0.35; A.c.rotation.z = Math.sin(u * 2.3) * 0.25; }));

  /* bad sectors: patches of the board where the memory has burnt out. Walk in and the picture tears */
  const burnTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), rg = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    rg.addColorStop(0, 'rgba(5,4,4,.98)'); rg.addColorStop(0.45, 'rgba(22,16,12,.85)'); rg.addColorStop(0.8, 'rgba(40,34,30,.35)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(160,165,172,.35)'; g.lineWidth = 1.2; for (let k = 0; k < 9; k++){ g.beginPath(); let px = 128, py = 128; g.moveTo(px, py); const a = Math.random() * TAU; for (let s = 0; s < 6; s++){ px += Math.cos(a + (Math.random() - 0.5)) * 16; py += Math.sin(a + (Math.random() - 0.5)) * 16; g.lineTo(px, py); } g.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const BURN = new THREE.MeshBasicMaterial({ map: burnTex, transparent: true, depthWrite: false }), DEADCHIP = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.85, metalness: 0.3 }),
    DEADCAN = new THREE.MeshStandardMaterial({ color: 0x5c626b, roughness: 0.55, metalness: 0.8 }), LEAK = new THREE.MeshBasicMaterial({ color: 0x2a221a, transparent: true, opacity: 0.75, depthWrite: false });
  const badMat = new THREE.ShaderMaterial({ uniforms: { uTime: TIME }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vW; float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){ float t = floor(uTime * 7.0); vec2 c = floor(vec2(vW.x + vW.z, vW.y * 2.0 + vW.z * 0.5) * 1.6); float h = h2(c + t), k = h2(c * 1.7 + floor(uTime * 2.0));
        vec3 col = h < 0.3 ? vec3(1.0) : h < 0.55 ? vec3(0.55, 0.58, 0.62) : h < 0.7 ? vec3(0.2, 0.21, 0.23) : vec3(0.02);
        float a = step(0.42, k) * (0.55 + 0.45 * step(0.5, h2(c + 9.0))); gl_FragColor = vec4(col * 1.4, a * 0.85); }` });
  for (let i = 0; i < 6; i++){ let x = 0, z = 0; for (let k = 0; k < 80; k++){ const a = r() * TAU, d = 12 + r() * 40; x = Math.cos(a) * d; z = Math.sin(a) * d; if (!FLAT.some(s => Math.hypot(x - s.x, z - s.z) < s.r + 8) && RIVER.dist(x, z) > 7 && laneDist(x, z) > 7) break; }
    /* what a dead patch of a real board looks like: a scorch mark, chips cracked and blackened, capacitors that have blown their tops, one red warning LED */
    const y = terrainH(x, z), W = 6 + r() * 3; const tile = new THREE.Mesh(new THREE.PlaneGeometry(W, W).rotateX(-Math.PI / 2), BURN); tile.position.set(x, y + 0.1, z); tile.rotation.y = r() * TAU; scene.add(tile);
    for (let k = 0; k < 3; k++){ const cw = 1.2 + r() * 1.6, cd = 1 + r() * 1.2, chip = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.4, cd), DEADCHIP); chip.position.set(x + (r() - 0.5) * W * 0.6, y + 0.28, z + (r() - 0.5) * W * 0.6); chip.rotation.set((r() - 0.5) * 0.12, r() * TAU, (r() - 0.5) * 0.12); chip.castShadow = true; scene.add(chip); addPillar(chip.position.x, chip.position.z, Math.max(cw, cd) * 0.5, y + 0.5); }
    for (let k = 0; k < 2; k++){ const cx = x + (r() - 0.5) * W * 0.7, cz = z + (r() - 0.5) * W * 0.7, rad = 0.4 + r() * 0.3, h = 1.4 + r() * 1.2;
      const can = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, h, 18), DEADCAN); can.position.set(cx, y + h / 2, cz); can.rotation.z = (r() - 0.5) * 0.2; can.castShadow = true; scene.add(can);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.95, 16, 8, 0, TAU, 0, Math.PI / 2), DEADCAN); dome.scale.y = 0.45; dome.position.set(cx, y + h, cz); scene.add(dome);
      const leak = new THREE.Mesh(new THREE.CircleGeometry(rad * 1.8, 20).rotateX(-Math.PI / 2), LEAK); leak.position.set(cx, y + 0.12, cz); scene.add(leak); addPillar(cx, cz, rad); }
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), glow(0xff3344, 2.6)); led.position.set(x + W * 0.32, y + 0.25, z - W * 0.3); scene.add(led); ANIM.push(t => { led.visible = Math.sin(t * 6 + i) > 0; });
    const lab = labelSprite('BAD SECTOR'); lab.position.set(x, y + 1.6, z); lab.scale.multiplyScalar(1.2); scene.add(lab); ANIM.push(t => { lab.material.opacity = Math.sin(t * 11 + i) > 0 ? 1 : 0.35; });
    BAD.push({ x, z, r: W / 2 }); }
})();

/* ---------- the core: the Archive's processor. A die glowing red in its socket, heat coming off it, slabs of memory circling ---------- */
const WELL = { x: S.well[0], z: S.well[1], open: 0, want: 0 };
(() => { const { x: cx, z: cz } = WELL, g = new THREE.Group(); at(g, cx, cz); const r = mulberry(5);
  const sock = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.5, metalness: 0.6 }), goldM = new THREE.MeshStandardMaterial({ color: 0xd5dae3, roughness: 0.18, metalness: 1 });
  [[5.4, 0.6, 0, 2.4], [5.4, 0.6, 0, -2.4], [0.6, 4.2, 2.4, 0], [0.6, 4.2, -2.4, 0]].forEach(([w, d, x, z]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, d), sock); b.position.set(x, 0.28, z); b.castShadow = b.receiveShadow = true; g.add(b); });
  const pins = []; for (let i = -9; i <= 9; i++) [-1, 1].forEach(s => { pins.push(new THREE.BoxGeometry(0.1, 0.5, 0.1).translate(i * 0.28, 0.3, s * 2.85), new THREE.BoxGeometry(0.1, 0.5, 0.1).translate(s * 2.85, 0.3, i * 0.28)); }); g.add(new THREE.Mesh(mergeGeometries(pins), goldM));
  /* the die: black glass with the heat showing through in a grid */
  const dc = document.createElement('canvas'); dc.width = dc.height = 256; const dg = dc.getContext('2d'); dg.fillStyle = '#120203'; dg.fillRect(0, 0, 256, 256); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++){ const v = r(); dg.fillStyle = `rgba(255,${40 + v * 120 | 0},${20 + v * 30 | 0},${(0.15 + v * 0.85).toFixed(2)})`; dg.fillRect(x * 16 + 2, y * 16 + 2, 12, 12); }
  const dt = new THREE.CanvasTexture(dc); dt.colorSpace = THREE.SRGBColorSpace;
  const die = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.3, 3.8), new THREE.MeshStandardMaterial({ color: 0x0a0102, roughness: 0.15, metalness: 0.6, emissive: 0xffffff, emissiveMap: dt, emissiveIntensity: 1.6 })); die.position.y = 0.5; g.add(die);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.6, 46, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); column.position.y = 23.6; g.add(column);
  const light = new THREE.PointLight(0xff3a2a, 26, 26, 1.5); light.position.y = 2.2; g.add(light);
  const hl = halo(0xff4a3a, 1.2, 0.5); hl.scale.setScalar(12); hl.position.y = 1.5; g.add(hl);
  /* memory slabs standing round it, drifting; they draw back when the labels are restored */
  const slabM = new THREE.MeshStandardMaterial({ color: 0x15171d, roughness: 0.4, metalness: 0.7 }), stones = [];
  for (let i = 0; i < 9; i++){ const h = 3.2 + r() * 1.6, st = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(1.2 + r() * 0.4, h, 0.16), slabM); b.castShadow = b.receiveShadow = true; st.add(b);
    for (let k = -1; k <= 1; k++){ const c = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.06), new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.45 })); c.position.set(k * 0.4, h * 0.15, 0.1); st.add(c); }
    const edge = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.18), glow(0xe6f0ff, 1.6)); edge.position.y = h / 2; st.add(edge); const gf = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.18), goldM); gf.position.y = -h / 2 + 0.1; st.add(gf);
    st.userData = { a: i / 9 * TAU, h, r0: 4.8, r1: 7.4, tilt: (r() - 0.5) * 0.12 }; g.add(st); stones.push(st); }
  ANIM.push((t, dt2) => { WELL.open = damp(WELL.open, WELL.want, 1.4, dt2); const k = WELL.open; column.material.opacity = 0.1 + k * 0.25; light.intensity = 26 + k * 40 + Math.sin(t * 5) * 3; die.material.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.3 + k;
    stones.forEach(st => { const u = st.userData, a = u.a + t * 0.06 * (1 + k * 2), rr = lerp(u.r0, u.r1, k); st.position.set(Math.cos(a) * rr, u.h / 2 + 0.25 + Math.sin(t * 0.8 + u.a * 3) * 0.2 + k * 0.4, Math.sin(a) * rr); st.rotation.set(u.tilt, -a, 0); }); });
  addPillar(cx, cz, 3.1);
})();

/* ---------- the Archive: the computer that runs 2090. A hovering terminal unit with a face on its screen ---------- */
const SCREEN_TEX = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 192; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (blink, talk) => { g.fillStyle = '#05070c'; g.fillRect(0, 0, 256, 192); g.fillStyle = 'rgba(225,235,245,.08)'; for (let y = 0; y < 192; y += 4) g.fillRect(0, y, 256, 1);
    g.fillStyle = '#e6f0ff'; const eh = blink ? 3 : 22; [70, 186].forEach(x => { g.fillRect(x - 22, 78 - eh / 2, 44, eh); }); g.fillRect(96, 128, 64, talk ? 10 : 4); g.font = `900 15px ${FONT}`; g.fillStyle = 'rgba(225,235,245,.55)'; g.fillText('ARCHIVE.sys', 12, 24); g.fillText('2090', 196, 24); tex.needsUpdate = true; };
  draw(false, false); return { tex, draw }; })();
const AM = { shell: new THREE.MeshStandardMaterial({ color: 0xd8dde6, metalness: 0.9, roughness: 0.22 }), dark: new THREE.MeshStandardMaterial({ color: 0x1a1d25, metalness: 0.8, roughness: 0.35 }),
  screen: new THREE.MeshStandardMaterial({ map: SCREEN_TEX.tex, emissive: 0xffffff, emissiveMap: SCREEN_TEX.tex, emissiveIntensity: 1.3, roughness: 0.3, metalness: 0.1 }), led: glow(0xe6f0ff, 2.5) };
function makeArchive(){
  const g = new THREE.Group(), rig = new THREE.Group(); g.add(rig); rig.position.y = 1.25;
  const add = (geo, mat, x, y, z, parent, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m; };
  const body = add(new THREE.BoxGeometry(0.72, 0.54, 0.16), AM.shell, 0, 0, 0, rig); add(new THREE.BoxGeometry(0.62, 0.44, 0.02), AM.dark, 0, 0, 0.08, rig);
  add(new THREE.PlaneGeometry(0.56, 0.42), AM.screen, 0, 0, 0.092, rig).castShadow = false;
  add(new THREE.BoxGeometry(0.76, 0.06, 0.2), AM.dark, 0, -0.3, 0, rig); add(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 6), AM.dark, 0.28, 0.42, 0, rig); const led = add(new THREE.SphereGeometry(0.03, 10, 8), AM.led, 0.28, 0.6, 0, rig); led.castShadow = false;
  /* no thrusters: it stands on the floor like a monitor on its stand, a pole down to a round base that glides along the ground */
  add(new THREE.CylinderGeometry(0.035, 0.045, 0.94, 10), AM.dark, 0, 0.47, -0.02, g);
  add(new THREE.CylinderGeometry(0.3, 0.34, 0.06, 28), AM.shell, 0, 0.03, -0.02, g);
  add(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 24), AM.dark, 0, 0.07, -0.02, g);
  const h = halo(0xdfe6f2, 0.8, 0.35); h.scale.setScalar(2.4); h.position.y = 1.2; g.add(h);
  return { g, rig, led, thr: [], blinkAt: 2, talk: 0 };
}
const LUMI = Object.assign(makeArchive(), { pos: new V3(9, 0, -14), goal: new V3(9, 0, -14), yaw: 0, home: new V3(S.well[0] + 0.6, 0, S.well[1] + 7.2) }); scene.add(LUMI.g);
/* no small robot any more: the Archive is the tower of monitors over the core, and talks to her from its screens. The unit is kept, unseen, to drive its face */
LUMI.g.visible = false;
let blinkT = 0, talkT = 0;
function updateLumi(dt, t){
  const dx = LUMI.goal.x - LUMI.pos.x, dz = LUMI.goal.z - LUMI.pos.z, d = Math.hypot(dx, dz); let moving = 0;
  if (d > 0.5){ const sp = Math.min(4.2, d * 1.5); LUMI.pos.x += dx / d * sp * dt; LUMI.pos.z += dz / d * sp * dt; LUMI.yaw = angLerp(LUMI.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 6)); moving = Math.min(1, sp / 4); }
  else { const rx = PL.pos.x - LUMI.pos.x, rz = PL.pos.z - LUMI.pos.z; if (Math.hypot(rx, rz) < 9) LUMI.yaw = angLerp(LUMI.yaw, Math.atan2(rx, rz), 1 - Math.exp(-dt * 4)); }
  LUMI.pos.y = terrainH(LUMI.pos.x, LUMI.pos.z);
  LUMI.g.position.copy(LUMI.pos); LUMI.g.rotation.y = LUMI.yaw; LUMI.rig.rotation.x = damp(LUMI.rig.rotation.x, moving * 0.06, 4, dt); LUMI.rig.rotation.z = 0;
  LUMI.led.material.color.setScalar(1 + Math.sin(t * 6) * 0.8); LUMI.thr.forEach(h => { h.material.opacity = 0.4 + Math.random() * 0.3; });
  if (t > blinkT){ blinkT = t + 2.5 + Math.random() * 3; SCREEN_TEX.draw(true, false); setTimeout(() => SCREEN_TEX.draw(false, LUMI.talk > 0), 140); }
  if (LUMI.talk > 0){ LUMI.talk -= dt; talkT += dt; if (talkT > 0.18){ talkT = 0; SCREEN_TEX.draw(false, Math.random() < 0.6); } if (LUMI.talk <= 0) SCREEN_TEX.draw(false, false); }
}

/* ---------- the Archive itself, over the core: a stack of old monitors hung in a knot of cable, its face on every side ---------- */
(() => { const g = new THREE.Group(); g.position.set(WELL.x, terrainH(WELL.x, WELL.z), WELL.z); scene.add(g); const body = new THREE.MeshStandardMaterial({ color: 0x2a2b30, roughness: 0.6, metalness: 0.15 });
  const tier = (w, y, yaw, mats) => { const t = new THREE.Group(); t.position.y = y; t.rotation.y = yaw; g.add(t); const c = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, w * 0.72, w * 0.9), body); c.castShadow = true; t.add(c);
    for (let k = 0; k < 4; k++){ const f = new THREE.Group(); f.rotation.y = k * Math.PI / 2; t.add(f); const bz = new THREE.Mesh(new THREE.BoxGeometry(w, w * 0.8, 0.5), body); bz.position.z = w * 0.5; f.add(bz);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.84, w * 0.64), mats[k % mats.length]); s.position.z = w * 0.5 + 0.26; f.add(s); } return t; };
  const face = new THREE.MeshBasicMaterial({ map: SCREEN_TEX.tex, toneMapped: false, color: new THREE.Color(1.3, 1.3, 1.3) });
  const t1 = tier(3.0, 6.2, 0, [face, SCREENS.stat, face, SCREENS.bars]), t2 = tier(2.1, 8.9, Math.PI / 4, [SCREENS.stat, face, SCREENS.nosig, face]), t3 = tier(1.3, 4.1, 0.5, [face, SCREENS.art[6], SCREENS.stat, SCREENS.art[0]]);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 46, 10), new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.5, metalness: 0.7 })); pole.position.y = 32; g.add(pole);
  /* a skirt of cable from under the lowest set down to the socket */
  const r = mulberry(9), skirt = []; for (let i = 0; i < 12; i++){ const a = i / 12 * TAU + r(), rr = 2.2 + r() * 0.8; skirt.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(Math.cos(a) * 0.4, 3.4, Math.sin(a) * 0.4), new V3(Math.cos(a) * rr * 0.9, 2.2 + r(), Math.sin(a) * rr * 0.9), new V3(Math.cos(a) * rr, 0.6, Math.sin(a) * rr)]), 10, 0.07 + r() * 0.05, 5)); }
  g.add(new THREE.Mesh(mergeGeometries(skirt), CABLE));
  const glowL = new THREE.PointLight(0xe6f0ff, 10, 16, 1.6); glowL.position.y = 6.5; g.add(glowL);
  /* while it talks to her its faces light up and pulse with the words, and the big screen turns to look at her */
  ANIM.push((t, dt) => { const talking = LUMI.talk > 0; face.color.setScalar(1.3 + (talking ? 0.5 + Math.abs(Math.sin(t * 9)) * 0.5 : 0)); glowL.intensity = 10 + (talking ? 8 : 0);
    const toHer = Math.atan2(PL.pos.x - WELL.x, PL.pos.z - WELL.z);
    t1.rotation.y = talking ? angLerp(t1.rotation.y, toHer, 1 - Math.exp(-dt * 3)) : angLerp(t1.rotation.y, Math.sin(t * 0.2) * 0.25, 1 - Math.exp(-dt * 1.5)); t2.rotation.y = Math.PI / 4 - t * 0.12; t3.rotation.y = 0.5 + t * 0.3; t1.position.y = 6.2 + Math.sin(t * 0.7) * 0.12; });
})();

/* ---------- Pip ---------- */
import { makePip } from './rose.js?v=10';
const PIP = makePip(); scene.add(PIP.g); PIP.given = false; PIP.arrive = 1; PIP.g.visible = false;
/* Pip is not hers at first: the Archive makes him in its core and sends him out to her. He appears at the core's edge in a burst of light, then runs to her. */
const PIP_GLOW = halo(0x9fefff, 1.1, 0.8); PIP_GLOW.visible = false; scene.add(PIP_GLOW);
function givePip(){ if (PIP.given) return; PIP.given = true; PIP.arrive = 0;
  const dx = PL.pos.x - WELL.x, dz = PL.pos.z - WELL.z, dl = Math.hypot(dx, dz) || 1;
  PIP.pos.set(WELL.x + dx / dl * 3.9, 0, WELL.z + dz / dl * 3.9); PIP.pos.y = terrainH(PIP.pos.x, PIP.pos.z); PIP.yaw = Math.atan2(dx, dz);
  PIP.g.position.copy(PIP.pos); PIP.g.rotation.y = PIP.yaw; PIP.g.scale.setScalar(0.01); PIP.g.visible = true; PIP_GLOW.visible = true; }
function updatePip(dt, t){
  if (!PIP.given){ PIP.g.visible = false; return; }
  if (PIP.arrive < 1){ PIP.arrive = Math.min(1, PIP.arrive + dt / 1.4); const a = PIP.arrive, grow = Math.min(1, a / 0.55), s = grow < 1 ? 1 - Math.pow(1 - grow, 3) * Math.cos(grow * 4.2) : 1;
    PIP.g.scale.setScalar(Math.max(0.01, s)); PIP_GLOW.position.set(PIP.pos.x, PIP.pos.y + 0.45, PIP.pos.z); PIP_GLOW.scale.setScalar(3.2 * (1 - a) + 0.3); PIP_GLOW.material.opacity = 1 - a;
    PIP.tail.rotation.x = -0.9 + Math.sin(t * 14) * 0.45; if (a < 0.6) return; }
  else if (PIP_GLOW.visible){ PIP_GLOW.visible = false; PIP.g.scale.setScalar(1); }
  const want = new V3(PL.pos.x - Math.sin(PL.yaw) * 0.9 + Math.cos(PL.yaw) * 0.7, 0, PL.pos.z - Math.cos(PL.yaw) * 0.9 - Math.sin(PL.yaw) * 0.7);
  const dx = want.x - PIP.pos.x, dz = want.z - PIP.pos.z, d = Math.hypot(dx, dz); let sp = 0;
  if (d > 0.35){ sp = Math.min(9, d * 3.2); PIP.pos.x += dx / d * sp * dt; PIP.pos.z += dz / d * sp * dt; PIP.yaw = angLerp(PIP.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 8)); }
  else if (Math.hypot(PL.pos.x - PIP.pos.x, PL.pos.z - PIP.pos.z) < 3) PIP.yaw = angLerp(PIP.yaw, PL.yaw, 1 - Math.exp(-dt * 2));
  PIP.spd = damp(PIP.spd, sp, 8, dt); const k = Math.min(1, PIP.spd / 4); PIP.ph += PIP.spd * dt * 2.6;
  PIP.legs.forEach((l, i) => { l.rotation.x = Math.sin(PIP.ph + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.5 : 0)) * 0.7 * k; });
  PIP.body.position.y = 0.32 + Math.abs(Math.sin(PIP.ph)) * 0.05 * k; PIP.tail.rotation.x = -0.9 + Math.sin(t * 9) * 0.3; PIP.head.rotation.y = Math.sin(t * 0.7) * 0.2 * (1 - k);
  PIP.pos.y = terrainH(PIP.pos.x, PIP.pos.z); PIP.g.position.copy(PIP.pos); PIP.g.rotation.y = PIP.yaw;
}

/* ---------- Rose, walking ---------- */
const rose = makeRose(); scene.add(rose.g);
/* a soft light that travels with the camera, so she is never just a silhouette in here */
const ROSE_LIGHT = new THREE.PointLight(0xe6f2ff, 9, 12, 1.4); scene.add(ROSE_LIGHT);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0x05060a, transparent: true, opacity: 0.4, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
/* she arrives in front of the core, facing the Archive's tower of monitors */
const START = new V3(0, 0, S.well[1] + 10), CHASE_OFF = 0.36; /* she starts in front of the core, on the walkway that leads away from it */
const PL = { pos: START.clone(), vel: new V3(), spd: 0, yaw: 0.6, onGround: true, coyote: 0, buffer: 0, phase: 0, landK: 0, prevYaw: 0 };
const CAMS = { yaw: -0.42, pitch: 0.17, dist: 4.2, lastDrag: -10, pos: new V3(), look: new V3() };
const keys = new Set(); let jumpWas = false, tJump = false, running = false, paused = false, simT = 0;
addEventListener('keydown', e => { if (!running || paused) return; if (e.target.closest && e.target.closest('button, input, textarea')) return; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); if (e.code === 'KeyV' && !e.repeat) POV = !POV; keys.add(e.code); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
(() => { let drag = null;
  canvas.addEventListener('pointerdown', e => { if (!running || paused) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; CAMS.yaw -= dx * 0.005; CAMS.pitch = clamp(CAMS.pitch + dy * 0.003, -0.42, 1.1); CAMS.lastDrag = simT; });
  const end = e => { if (drag && e.pointerId === drag.id) drag = null; }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', e => { if (running) CAMS.dist = clamp(CAMS.dist + e.deltaY * 0.01, 2.2, 6); } /* the view from behind never pulls back so far that she is a dot */, { passive: true });
})();
const stickIn = { x: 0, y: 0, on: false };
(() => { const stick = $('#stick'), knob = $('#knob'); if (!stick) return;
  const set = e => { const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46; const l = Math.hypot(x, y); if (l > 1){ x /= l; y /= l; } stickIn.x = x; stickIn.y = y; knob.style.transform = `translate(${x * 40}px, ${y * 40}px)`; };
  stick.addEventListener('pointerdown', e => { stickIn.on = true; stick.setPointerCapture(e.pointerId); set(e); e.stopPropagation(); });
  stick.addEventListener('pointermove', e => { if (stickIn.on) set(e); });
  const end = () => { stickIn.on = false; stickIn.x = stickIn.y = 0; knob.style.transform = ''; }; stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  const jb = $('#jumpBtn'); if (jb){ jb.addEventListener('pointerdown', e => { e.preventDefault(); tJump = true; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => jb.addEventListener(ev, () => { tJump = false; })); }
})();
function supportAt(x, z, y){ let g = terrainH(x, z); for (const p of PILLARS){ if (p.top === Infinity) continue; const d = Math.hypot(x - p.x, z - p.z); if (d < p.r && y >= p.top - 0.55 && p.top > g) g = p.top; } return g; }
function updatePlayer(dt, t){
  const k = c => keys.has(c);
  let fwd = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0), side = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
  if (stickIn.on){ fwd = -stickIn.y; side = stickIn.x; } if (paused || LOCK){ fwd = 0; side = 0; }
  /* while the Archive is talking she stays put and turns to face it */
  if (LOCK && FOCUS){ PL.yaw = angLerp(PL.yaw, Math.atan2(WELL.x - PL.pos.x, WELL.z - PL.pos.z), 1 - Math.exp(-dt * 3)); }
  const jump = !paused && !LOCK && (k('Space') || tJump), pressed = jump && !jumpWas; jumpWas = jump;
  const run = k('ShiftLeft') || k('ShiftRight') || (stickIn.on && Math.hypot(stickIn.x, stickIn.y) > 0.92);
  const cy = CAMS.yaw - chaseOff(), fx = -Math.sin(cy), fz = -Math.cos(cy), rx = Math.cos(cy), rz = -Math.sin(cy);
  let mx = fx * fwd + rx * side, mz = fz * fwd + rz * side; const ml = Math.hypot(mx, mz);
  const speed = run ? 8.5 : 4.8, mag = Math.min(1, ml); let align = 1;
  if (ml > 0.01){ mx /= Math.max(1, ml); mz /= Math.max(1, ml); const want = Math.atan2(mx, mz), diff = Math.abs(angDiff(PL.yaw, want)); const turn = !PL.onGround ? 4 : diff > 2.1 ? 16 : lerp(13, 7.5, Math.min(1, PL.spd / 9)); PL.yaw = angLerp(PL.yaw, want, 1 - Math.exp(-dt * turn)); align = 0.3 + 0.7 * Math.max(0, Math.cos(diff)); }
  const wantSpd = ml > 0.01 ? speed * mag * align : 0; PL.spd = damp(PL.spd, wantSpd, wantSpd > PL.spd ? (PL.onGround ? 6.5 : 2.5) : (PL.onGround ? 9 : 1.5), dt);
  if (PL.onGround){ PL.vel.x = Math.sin(PL.yaw) * PL.spd; PL.vel.z = Math.cos(PL.yaw) * PL.spd; } else { const kA = 1 - Math.exp(-dt * 2.5); PL.vel.x += (mx * speed - PL.vel.x) * kA; PL.vel.z += (mz * speed - PL.vel.z) * kA; }
  if (ml > 0.01 && PL.onGround && simT - CAMS.lastDrag > 1.0 && (mx * fx + mz * fz) > 0.15) CAMS.yaw = angLerp(CAMS.yaw, PL.yaw + Math.PI + chaseOff(), 1 - Math.exp(-dt * 1.5 * Math.min(1, PL.spd / 5)));
  if (pressed) PL.buffer = 0.13; PL.buffer -= dt; PL.coyote -= dt;
  if (PL.buffer > 0 && (PL.onGround || PL.coyote > 0)){ PL.vel.y = 8.2; PL.buffer = 0; PL.coyote = 0; PL.onGround = false; }
  if (!jump && PL.vel.y > 3.2) PL.vel.y = 3.2; PL.vel.y -= 22 * dt;
  PL.pos.x += PL.vel.x * dt; PL.pos.z += PL.vel.z * dt; PL.pos.y += PL.vel.y * dt;
  for (const p of PILLARS){ const dx = PL.pos.x - p.x, dz = PL.pos.z - p.z, d = Math.hypot(dx, dz), min = p.r + 0.32; const blocks = PL.pos.y < p.top - 0.55 && PL.pos.y + 1.7 > p.bottom;
    if (d < min && blocks){ const n = d > 1e-4 ? 1 / d : 0; PL.pos.x = p.x + dx * n * min; PL.pos.z = p.z + dz * n * min; } }
  const rr = Math.hypot(PL.pos.x, PL.pos.z); if (rr > 58){ PL.pos.x *= 58 / rr; PL.pos.z *= 58 / rr; }
  const g = supportAt(PL.pos.x, PL.pos.z, PL.pos.y), was = PL.onGround; PL.onGround = false;
  if (was && PL.vel.y <= 0.01 && PL.pos.y - g < 0.4) PL.pos.y = g;
  if (PL.pos.y <= g + 0.02 && PL.vel.y <= 0.01){ if (!was) PL.landK = Math.min(1, -PL.vel.y / 12); PL.pos.y = g; PL.vel.y = 0; PL.onGround = true; PL.coyote = 0.1; } else if (PL.pos.y < g) PL.pos.y = g;
  /* her gait */
  const hs = Math.hypot(PL.vel.x, PL.vel.z), kk = Math.min(1, hs / 5), isRun = hs > 6.5, air = !PL.onGround; PL.phase += hs * dt * (isRun ? 1.45 : 1.9);
  const ph = PL.phase, sw = Math.sin(ph), amp = isRun ? 0.85 : 0.55, L = rose.legs, K = rose.knees, A = rose.arms, E = rose.elbows, lerpTo = (o, key, v) => { o.rotation[key] = damp(o.rotation[key], v, 14, dt); };
  if (air){ lerpTo(L[0], 'x', 0.55); lerpTo(L[1], 'x', -0.3); lerpTo(K[0], 'x', 0.9); lerpTo(K[1], 'x', 0.5); lerpTo(A[0], 'x', -0.3); lerpTo(A[1], 'x', -0.3); lerpTo(E[0], 'x', -0.6); lerpTo(E[1], 'x', -0.6); }
  else { L[0].rotation.x = sw * amp * kk; L[1].rotation.x = -sw * amp * kk; K[0].rotation.x = Math.max(0, Math.sin(ph + 2.3)) * (isRun ? 1.35 : 0.7) * kk; K[1].rotation.x = Math.max(0, Math.sin(ph + Math.PI + 2.3)) * (isRun ? 1.35 : 0.7) * kk;
    A[0].rotation.x = -sw * amp * 0.75 * kk; A[1].rotation.x = sw * amp * 0.75 * kk; lerpTo(E[0], 'x', -(0.25 + (isRun ? 0.9 : 0.25) * kk)); lerpTo(E[1], 'x', -(0.25 + (isRun ? 0.9 : 0.25) * kk)); }
  const wing = air ? 0.45 : 0.1; A[0].rotation.z = damp(A[0].rotation.z, -wing, 10, dt); A[1].rotation.z = damp(A[1].rotation.z, wing, 10, dt);
  rose.hips.position.y = 0.92 + Math.abs(Math.sin(ph)) * (isRun ? 0.05 : 0.025) * kk; rose.hips.rotation.x = damp(rose.hips.rotation.x, air ? -0.1 : kk * (isRun ? 0.2 : 0.05), 8, dt); rose.hips.rotation.y = sw * 0.07 * kk;
  { let dy = PL.yaw - PL.prevYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); PL.prevYaw = PL.yaw; rose.hips.rotation.z = damp(rose.hips.rotation.z, air ? 0 : clamp(-dy / Math.max(dt, 1e-4) * 0.045 * kk, -0.22, 0.22), 7, dt); }
  PL.landK = damp(PL.landK, 0, 7, dt); if (PL.landK > 0.01 && !air){ rose.hips.position.y -= PL.landK * 0.13; K[0].rotation.x += PL.landK * 0.75; K[1].rotation.x += PL.landK * 0.75; }
  rose.head.rotation.z = Math.sin(t * 0.9) * 0.03; rose.head.rotation.y = damp(rose.head.rotation.y, kk > 0.1 ? 0 : Math.sin(t * 0.5) * 0.25, 2, dt); rose.head.rotation.x = -rose.hips.rotation.x * 0.8;
  rose.g.position.copy(PL.pos); rose.g.rotation.y = PL.yaw; shadow.position.set(PL.pos.x, g + 0.04, PL.pos.z); shadow.material.opacity = 0.35 / (1 + (PL.pos.y - g) * 0.4);
  /* her steps light up: the board glows round her feet, and each footfall leaves a print of light that fades */
  ME_U.value.set(PL.pos.x, PL.pos.z, damp(ME_U.value.z, air ? 0 : kk, 6, dt));
  const sgn = Math.sin(ph) >= 0; if (!air && hs > 0.6 && sgn !== STEPS.last){ const side = sgn ? 1 : -1, px = PL.pos.x + Math.cos(PL.yaw) * 0.1 * side + Math.sin(PL.yaw) * 0.12, pz = PL.pos.z - Math.sin(PL.yaw) * 0.1 * side + Math.cos(PL.yaw) * 0.12; stepPrint(px, supportAt(px, pz, PL.pos.y) + 0.03, pz, PL.yaw); } STEPS.last = sgn;
  STEPS.pool.forEach(s => { if (s.life <= 0) return; s.life -= dt; const k = Math.max(0, s.life / 1.6); s.m.material.opacity = k * 0.9; s.ring.material.opacity = k * 0.5; const rs = 1 + (1 - k) * 2.2; s.ring.scale.set(rs, rs, rs); if (s.life <= 0){ s.m.visible = s.ring.visible = false; } });
}
/* the prints: a pool of glowing footprints and ripples, reused in turn */
const STEPS = { pool: [], i: 0, last: false };
{ const foot = new THREE.CircleGeometry(1, 20); foot.rotateX(-Math.PI / 2); const ring = new THREE.RingGeometry(0.16, 0.2, 32); ring.rotateX(-Math.PI / 2);
  for (let i = 0; i < 16; i++){ const m = new THREE.Mesh(foot, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8ff0ff).multiplyScalar(2.2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.scale.set(0.07, 1, 0.13); m.visible = false;
    const rg = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8ff0ff).multiplyScalar(1.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); rg.visible = false; scene.add(m, rg); STEPS.pool.push({ m, ring: rg, life: 0 }); } }
function stepPrint(x, y, z, yaw){ const s = STEPS.pool[STEPS.i++ % STEPS.pool.length]; s.life = 1.6; s.m.position.set(x, y, z); s.m.rotation.y = yaw; s.ring.position.set(x, y + 0.005, z); s.ring.scale.setScalar(1); s.m.visible = s.ring.visible = true; }
function updateCamera(dt){
  const runK = clamp((PL.spd - 4.5) / 4.5, 0, 1), lead = Math.min(1, PL.spd / 9) * 0.4, base = lerp(BASE_FOV, Math.max(BASE_FOV, 60), PV), fovWant = base + runK * 4;
  if (Math.abs(camera.fov - fovWant) > 0.01){ camera.fov = damp(camera.fov, fovWant, 3, dt); camera.updateProjectionMatrix(); }
  const tgt = new V3(PL.pos.x + Math.cos(CAMS.yaw) * 0.5 + Math.sin(PL.yaw) * lead, PL.pos.y + 1.35, PL.pos.z - Math.sin(CAMS.yaw) * 0.5 + Math.cos(PL.yaw) * lead);
  /* the intro: the camera comes in low over her shoulder, looking up past her at the Archive's tower of monitors talking to her */
  FK = damp(FK, FOCUS ? 1 : 0, 1.8, dt); let dist = CAMS.dist, pitch = CAMS.pitch;
  if (FK > 0.001){ const dx = WELL.x - PL.pos.x, dz = WELL.z - PL.pos.z, dl = Math.hypot(dx, dz) || 1, behind = Math.atan2(-dx, -dz) + 0.32;
    if (FOCUS) CAMS.yaw = angLerp(CAMS.yaw, behind, 1 - Math.exp(-dt * 1.6));
    /* about 6 m behind her and 3 m up, tilted a little down: her head and shoulders above the dialogue box, the tower's big face at the top of the frame */
    tgt.x = lerp(tgt.x, PL.pos.x + dx / dl * 2.0, FK); tgt.z = lerp(tgt.z, PL.pos.z + dz / dl * 2.0, FK); tgt.y = lerp(tgt.y, PL.pos.y + 2.1, FK); dist = lerp(dist, 8.0, FK); pitch = lerp(pitch, 0.11, FK); }
  CAMS.look.lerp(tgt, 1 - Math.exp(-dt * 7));
  /* inside a hall: on a work's circle the camera swings round to face the wall of pictures (unless she is turning it herself) */
  const HALL = GALLERIES.find(G => { const lp = G.P.worldToLocal(PL.pos.clone()); return Math.abs(lp.x) < 7.2 && lp.z > -6.4 && lp.z < 3.4; });
  if (HALL && FK < 0.01 && simT - CAMS.lastDrag > 1.0 && NEAR && NEAR.kind === 'work') CAMS.yaw = angLerp(CAMS.yaw, Math.atan2(HALL.f.x, HALL.f.z), 1 - Math.exp(-dt * 2.5));
  const cp = Math.cos(pitch), want = new V3(Math.sin(CAMS.yaw) * cp, Math.sin(pitch), Math.cos(CAMS.yaw) * cp).multiplyScalar(dist * (1 + runK * 0.06)).add(CAMS.look);
  /* and it never goes through the hall's side walls, back wall or roof: it pulls in along the line to her until it is clear */
  if (HALL){ const off = want.clone().sub(CAMS.look); let k = 1;
    for (; k > 0.12; k -= 0.04){ const c = HALL.P.worldToLocal(off.clone().multiplyScalar(k).add(CAMS.look)); if (Math.abs(c.x) < 6.95 && c.z > -6.15 && (c.y < 4.3 || c.z > 3.6)) break; }
    if (k < 1) want.copy(off.multiplyScalar(Math.max(k, 0.12)).add(CAMS.look)); }
  const floor = terrainH(want.x, want.z) + 0.45; if (want.y < floor) want.y = floor;
  CAMS.pos.lerp(want, 1 - Math.exp(-dt * (INTRO_K < 1 ? 1.6 : 4.5))); camera.position.copy(CAMS.pos); camera.lookAt(CAMS.look);
  /* her point of view, with her still in the picture: once the Archive has finished talking the camera comes in tight over her right shoulder,
     at her head height, and looks where she looks. You see what she sees and still see her walking. V switches to the view from further back */
  PV = damp(PV, POV && !FOCUS && INTRO_K >= 1 ? 1 : 0, 3.2, dt);
  if (PV > 0.001){ const cq = Math.cos(CAMS.pitch), dir = new V3(-Math.sin(CAMS.yaw) * cq, -Math.sin(CAMS.pitch), -Math.cos(CAMS.yaw) * cq);
    const bob = Math.sin(simT * 9) * 0.03 * Math.min(1, Math.hypot(PL.vel ? PL.vel.x : 0, PL.vel ? PL.vel.z : 0) / 4);
    const pivot = new V3(PL.pos.x + Math.cos(CAMS.yaw) * 0.5, PL.pos.y + 1.68 + bob, PL.pos.z - Math.sin(CAMS.yaw) * 0.5), eye = pivot.clone().addScaledVector(dir, -1.25), ahead = pivot.clone().addScaledVector(dir, 10);
    const fl = terrainH(eye.x, eye.z) + 0.45; if (eye.y < fl) eye.y = fl;
    /* inside a hall it stays inside the walls and under the roof */
    if (HALL){ const c = HALL.P.worldToLocal(eye.clone()); c.x = clamp(c.x, -6.9, 6.9); if (c.z < 3.4) c.y = Math.min(c.y, 4.2); c.z = Math.max(c.z, -6.1); eye.copy(HALL.P.localToWorld(c)); }
    camera.position.lerpVectors(CAMS.pos, eye, PV); camera.lookAt(ahead.lerpVectors(CAMS.look, ahead, PV)); }
  ROSE_LIGHT.position.set(camera.position.x, camera.position.y + 0.7, camera.position.z); sky.position.copy(camera.position); moon.position.copy(CAMS.look).addScaledVector(MOON_DIR, 60); moon.target.position.copy(CAMS.look);
}
let BASE_FOV = 52, INTRO_K = 1, LOCK = false, FOCUS = false, FK = 0, POV = true, PV = 0;
/* in her own eyes straight ahead is where she looks; from behind, the camera sits a little to one side of her */
const chaseOff = () => PV > 0.5 ? 0 : CHASE_OFF;
function resize(){ const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; if (w < 2 || h < 2) return; if (renderer.getPixelRatio() !== DPR()) renderer.setPixelRatio(DPR()); renderer.setSize(w, h, false); camera.aspect = w / h; BASE_FOV = w / h < 0.9 ? 74 : w / h < 1.3 ? 62 : 52; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);

/* ---------- the clues: files from each work's making, scattered round its hall as data shards ---------- */
const SHARDS = [];
function labelSprite(text){ const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 40px ${FONT}`; g.fillStyle = 'rgba(5,7,12,.7)'; const w = g.measureText(text).width + 40; g.fillRect(256 - w / 2, 18, w, 60); g.fillStyle = '#eef1f6'; g.fillText(text, 256, 48);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })); sp.scale.set(2.2, 2.2 * 96 / 512, 1); return sp; }
function placeShards(G, workId, names){ /* seeded by the work's own name, so three works in one hall never drop their files on the same spots */
  const r = mulberry([...workId].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) | 0, 7) + names.length), n = names.length, [cx, cz] = G.at, f = G.f, a0 = Math.atan2(f.x, f.z);
  names.forEach((name, i) => { /* in front of and beside the hall, never inside it: 9 to 15 m out, spread over a 200 degree fan facing the island */
    const a = a0 + (i - (n - 1) / 2) / Math.max(1, n - 1) * 3.5 + (r() - 0.5) * 0.3, d = 9.5 + r() * 5.5, x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d, y = terrainH(x, z);
    /* a file, not a crystal: a document card on a short pedestal standing on the floor, its type tagged in colour, turning to face her */
    const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
    fileAdd(new THREE.CylinderGeometry(0.2, 0.3, 0.5, 20), FILE_M.base, 0, 0.25, 0, g); fileAdd(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 20), FILE_M.edge, 0, 0.51, 0, g);
    const core = new THREE.Group(); core.position.y = 0.95; g.add(core);
    const face = new THREE.MeshBasicMaterial({ map: fileTex(name), toneMapped: false }), card = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.025), [FILE_M.edge, FILE_M.edge, FILE_M.edge, FILE_M.edge, face, face]); core.add(card);
    const h = halo(0xdfe8ff, 0.9, 0.5); h.scale.setScalar(1.6); h.position.z = -0.05; core.add(h);
    const lab = labelSprite(name); lab.position.y = 1.62; g.add(lab);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 40), new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
    SHARDS.push({ g, core, ring, x, z, y, ph: r() * TAU, workId, name, i, found: false }); }); }
const FILE_M = { base: new THREE.MeshStandardMaterial({ color: 0x1a1d25, metalness: 0.8, roughness: 0.35 }), edge: new THREE.MeshStandardMaterial({ color: 0xd8dde6, metalness: 0.6, roughness: 0.3 }) };
const FILE_COL = { jpg: '#3fae6a', jpeg: '#3fae6a', png: '#3fae6a', psd: '#3f7fd9', pdf: '#d9483f', log: '#8a90a0', txt: '#c9ced8', json: '#d9a13f', mov: '#9a5fd9', mp4: '#9a5fd9', obj: '#d97a3f', blend: '#d97a3f' };
function fileAdd(geo, mat, x, y, z, parent){ const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; }
/* the card's face: white paper, a folded corner, a few lines of content, and the file type on a coloured tag */
function fileTex(name){ const ext = (name.split('.').pop() || '').toLowerCase(), col = FILE_COL[ext] || '#8a90a0', c = document.createElement('canvas'); c.width = 256; c.height = 330; const g = c.getContext('2d');
  g.fillStyle = '#eef1f6'; g.beginPath(); g.moveTo(0, 0); g.lineTo(196, 0); g.lineTo(256, 60); g.lineTo(256, 330); g.lineTo(0, 330); g.closePath(); g.fill();
  g.fillStyle = '#c3c9d4'; g.beginPath(); g.moveTo(196, 0); g.lineTo(196, 60); g.lineTo(256, 60); g.closePath(); g.fill();
  if (['jpg', 'jpeg', 'png'].includes(ext)){ g.fillStyle = '#d5dbe5'; g.fillRect(28, 70, 200, 120); g.fillStyle = col; g.beginPath(); g.moveTo(40, 180); g.lineTo(100, 110); g.lineTo(140, 150); g.lineTo(170, 125); g.lineTo(215, 180); g.closePath(); g.fill(); g.beginPath(); g.arc(190, 95, 12, 0, TAU); g.fill(); }
  else { g.fillStyle = '#b9c0cc'; for (let k = 0; k < 7; k++) g.fillRect(28, 78 + k * 18, k % 3 === 2 ? 120 : 190, 7); }
  g.fillStyle = col; g.fillRect(28, 236, 120, 54); g.fillStyle = '#ffffff'; g.font = `900 30px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ext.toUpperCase().slice(0, 5), 88, 264);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
ANIM.push(t => { SHARDS.forEach(s => { if (s.found) return; s.core.rotation.y = Math.atan2(PL.pos.x - s.x, PL.pos.z - s.z); s.ring.material.opacity = 0.25 + 0.25 * (0.5 + 0.5 * Math.sin(t * 2.2 + s.ph)); }); });

/* ---------- what she is near, the compass, the HUD ---------- */
let NEAR = null, GOAL = null, onEvent = null;
const emit = (type, data) => { if (onEvent) onEvent(type, data); };
const nearKey = n => n ? n.kind + ':' + (n.id || '') : '';
function updateNear(){ /* no screen-tear glitches any more */
  let near = null;
  for (const s of SHARDS){ if (!s.found && Math.hypot(PL.pos.x - s.x, PL.pos.z - s.z) < 1.5){ s.found = true; s.g.visible = false; emit('shard', { workId: s.workId, name: s.name, i: s.i }); } }
  /* she can step into a work while she stands on its circle on the floor (the ring is 1 m across the middle).
     Close to a look but not on its circle: 'close', so the hint says to step onto the circle and that circle pulses */
  let close = null;
  for (const G of GALLERIES){ for (const w of G.works){ const d = Math.hypot(PL.pos.x - w.view.x, PL.pos.z - w.view.z); if (d < 1.05){ near = { kind: 'work', id: w.id, cat: G.key, title: w.title }; break; } if (d < 3.2 && (!close || d < close.d)) close = { kind: 'close', id: w.id, title: w.title, d }; } if (near) break;
    if (!G.said && Math.hypot(PL.pos.x - G.at[0], PL.pos.z - G.at[1]) < 14){ G.said = true; emit('gallery', G.key); } }
  if (!near && Math.hypot(PL.pos.x - WELL.x, PL.pos.z - WELL.z) < 4.8) near = { kind: 'well' };
  if (!near && close){ delete close.d; near = close; }
  if (nearKey(near) !== nearKey(NEAR)){ NEAR = near; emit('near', near); }
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 260);
  GALLERIES.forEach(G => G.works.forEach(w => { const on = NEAR && NEAR.id === w.id; w.ring.material.opacity = on && NEAR.kind === 'work' ? 1 : on ? 0.6 + 0.4 * pulse : 0.55; }));
}
const _cf = new V3();
/* is she already at the place the label points to: on the floor of that bank, or at the edge of the core */
function atGoal(){ const G = GALLERIES.find(g => g.at[0] === GOAL.x && g.at[1] === GOAL.z), dx = PL.pos.x - GOAL.x, dz = PL.pos.z - GOAL.z;
  if (!G) return Math.hypot(dx, dz) < 5; const lz = dx * G.f.x + dz * G.f.z, lx = dx * G.f.z - dz * G.f.x; return Math.abs(lx) < 7.6 && lz > -6.8 && lz < 4.4; }
/* the Go to label is gone once she is inside: she has arrived */
function updateCompass(){ const el = $('#compass'); if (!el) return; if (!GOAL || paused || atGoal()){ el.hidden = true; return; } el.hidden = false;
  camera.getWorldDirection(_cf); const a1 = Math.atan2(_cf.x, _cf.z), a2 = Math.atan2(GOAL.x - PL.pos.x, GOAL.z - PL.pos.z); let ang = a1 - a2; ang = Math.atan2(Math.sin(ang), Math.cos(ang));
  $('#compassArrow').setAttribute('transform', `rotate(${(ang * 180 / Math.PI).toFixed(1)} 12 12)`); $('#compassText').textContent = `Go to: ${GOAL.name} · ${Math.round(Math.hypot(GOAL.x - PL.pos.x, GOAL.z - PL.pos.z))} m`; }
/* the way there, impossible to miss: a beam of light standing on the place she has to go, and glowing arrows on the floor
   that run from her feet towards it, pulsing forward. They fade out once she is close */
const GUIDE = { arrows: [], beam: null, ring: null, me: null };
/* the walkways, as laid above: each runs straight from the crossing to a place and stops `gap` metres short of its middle */
const WALKS = [[S.gal1, 4.5], [S.well, 11.5]].map(([to, gap]) => { const dx = to[0] - S.start[0], dz = to[1] - S.start[1], L = Math.hypot(dx, dz); return { to, gap, L, ux: dx / L, uz: dz / L }; });
/* the walkway nearest to a point: which one, how far from its middle line, and how far along it from the crossing */
function laneAt(x, z){ let best = null; for (const l of WALKS){ const px = x - S.start[0], pz = z - S.start[1], t = clamp(px * l.ux + pz * l.uz, 0, l.L), d = Math.hypot(px - l.ux * t, pz - l.uz * t); if (!best || d < best.d) best = { lane: l, d, t }; } return best; }
{ const sh = new THREE.Shape(); sh.moveTo(0, 0.55); sh.lineTo(0.5, -0.15); sh.lineTo(0.28, -0.15); sh.lineTo(0, 0.2); sh.lineTo(-0.28, -0.15); sh.lineTo(-0.5, -0.15); sh.closePath();
  const geo = new THREE.ShapeGeometry(sh); geo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 60; i++){ const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8ff0ff).multiplyScalar(2.4), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); m.scale.setScalar(1.15); m.material.polygonOffset = true; m.material.polygonOffsetFactor = -4; m.visible = false; scene.add(m); GUIDE.arrows.push(m); }
  /* a glowing circle round her feet: you are here */
  GUIDE.me = new THREE.Mesh(new THREE.RingGeometry(0.78, 0.95, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8ff0ff).multiplyScalar(2.4), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); GUIDE.me.rotation.x = -Math.PI / 2; GUIDE.me.material.depthTest = false; GUIDE.me.renderOrder = 21; GUIDE.me.visible = false; scene.add(GUIDE.me);
  GUIDE.beam =new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, 60, 24, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8ff0ff).multiplyScalar(1.6), transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); GUIDE.beam.visible = false; scene.add(GUIDE.beam);
  GUIDE.ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.1, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8ff0ff).multiplyScalar(2.2), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); GUIDE.ring.rotation.x = -Math.PI / 2; GUIDE.ring.visible = false; scene.add(GUIDE.ring); }
/* the route along the walkways: they all run straight out from the crossing (S.start) to each place, so the way is
   her feet, then the crossing, then the place — unless she is already on that place's own walkway */
function guideRoute(){ const P0 = [PL.pos.x, PL.pos.z], G = [GOAL.x, GOAL.z], C = S.start;
  const onLane = (() => { const dx = G[0] - C[0], dz = G[1] - C[1], L2 = dx * dx + dz * dz, t = ((P0[0] - C[0]) * dx + (P0[1] - C[1]) * dz) / L2; if (t < 0.05) return false; const tt = Math.min(1, t); return Math.hypot(P0[0] - C[0] - dx * tt, P0[1] - C[1] - dz * tt) < 4; })();
  return onLane || Math.hypot(P0[0] - C[0], P0[1] - C[1]) < 2 ? [P0, G] : [P0, C, G]; }
/* how far along the path she is, and how far from it */
function distToRoute(R, x, z){ let best = { d: 1e9, along: 0 }, acc = 0;
  for (let k = 0; k < R.length - 1; k++){ const [ax, az] = R[k], [bx, bz] = R[k + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, L = Math.sqrt(L2), t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best.d) best = { d, along: acc + t * L }; acc += L; }
  return best; }
ANIM.push((t) => { const on = !!GOAL && !LOCK && !FOCUS;
  const dx = on ? GOAL.x - PL.pos.x : 0, dz = on ? GOAL.z - PL.pos.z : 0, d = Math.hypot(dx, dz), near = d < 7;
  GUIDE.beam.visible = GUIDE.ring.visible = false; /* no beam: the arrows alone show the way */
  if (on){ const gy = terrainH(GOAL.x, GOAL.z); GUIDE.beam.position.set(GOAL.x, gy + 30, GOAL.z); GUIDE.beam.material.opacity = 0.2 + 0.1 * Math.sin(t * 2.4);
    GUIDE.ring.position.set(GOAL.x, gy + 0.05, GOAL.z); const s = 1 + (t * 0.6 % 1) * 0.8; GUIDE.ring.scale.setScalar(s); GUIDE.ring.material.opacity = 0.7 * (1 - (t * 0.6 % 1)); }
  /* the circle round her feet, breathing */
  GUIDE.me.visible = false; if (GUIDE.me.visible){ GUIDE.me.position.set(PL.pos.x, PL.pos.y + 0.05, PL.pos.z); GUIDE.me.scale.setScalar(1 + 0.08 * Math.sin(t * 4)); }
  /* arrows every 1.5 m along the whole route, from where she stood all the way to the door, with a pulse running towards the goal.
     They stay on the floor behind her as she walks, and stay lit when she arrives */
  let n = 0;
  const lane = on && WALKS.find(l => l.to[0] === GOAL.x && l.to[1] === GOAL.z);
  if (lane){
    /* the arrows are only ever on the walkways, never on the open board: along the walkway she came in on, pointing back to the crossing,
       then along the goal's own walkway from the crossing to its door. They do not follow her off the path */
    const key = GOAL.x + ',' + GOAL.z, here = laneAt(PL.pos.x, PL.pos.z);
    if (GUIDE.key !== key){ GUIDE.key = key; GUIDE.from = here.lane !== lane ? here.lane : null; }
    else if (here.lane !== lane && here.d < 2.5 && here.t > 3) GUIDE.from = here.lane;
    const put = (x, z, yaw, total) => { if (n >= GUIDE.arrows.length) return; const m = GUIDE.arrows[n++]; m.visible = true; m.position.set(x, terrainH(x, z) + 0.16, z); m.rotation.y = yaw;
      const ph = ((t * 1.1 - total / 9) % 1 + 1) % 1; m.material.opacity = 0.35 + 0.65 * Math.pow(1 - ph, 4); };
    const C = S.start, F = GUIDE.from; let base = 0;
    if (F){ const far = F.L - F.gap; for (let d = far; d >= 0.6; d -= 1.5) put(C[0] + F.ux * d, C[1] + F.uz * d, Math.atan2(F.ux, F.uz), far - d); base = far; }
    for (let d = 0.6; d <= lane.L - lane.gap; d += 1.5) put(C[0] + lane.ux * d, C[1] + lane.uz * d, Math.atan2(-lane.ux, -lane.uz), base + d);
  } else if (on){
    /* a place with no walkway: the path is laid on the floor once, when the goal is set, and stays put; it is only laid again if she wanders well off it */
    const key = GOAL.x + ',' + GOAL.z, offPath = GUIDE.route && distToRoute(GUIDE.route, PL.pos.x, PL.pos.z).d > 9;
    if (GUIDE.key !== key || !GUIDE.route || offPath){ GUIDE.key = key; GUIDE.route = guideRoute(); }
    /* the last arrow sits at the door: the doorstep of a bank, or the edge of the core */
    const R = GUIDE.route, stop = GOAL.x === S.well[0] && GOAL.z === S.well[1] ? 5 : 4.6; let walked = 0;
    for (let k = 0; k < R.length - 1 && n < GUIDE.arrows.length; k++){ const [ax, az] = R[k], [bx, bz] = R[k + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue; const ux = (bx - ax) / L, uz = (bz - az) / L, yaw = Math.atan2(-ux, -uz), last = k === R.length - 2;
      let s = k === 0 ? 0.45 : (1.5 - ((walked - 0.45) % 1.5)) % 1.5; /* the first arrow sits right at her feet */
      for (; s < L - (last ? stop : 0) && n < GUIDE.arrows.length; s += 1.5){ const total = walked + s;
        const m = GUIDE.arrows[n++], x = ax + ux * s, z = az + uz * s;
        m.visible = true; m.position.set(x, terrainH(x, z) + 0.16, z); /* on the floor, just above the walkway and the start circle */ m.rotation.y = yaw;
        const ph = ((t * 1.1 - total / 9) % 1 + 1) % 1; m.material.opacity = 0.35 + 0.65 * Math.pow(1 - ph, 4); }
      walked += L; } }
  for (let i = n; i < GUIDE.arrows.length; i++) GUIDE.arrows[i].visible = false; });
let hudT = 0;
function updateHud(dt){ hudT += dt; if (hudT < 0.4) return; hudT = 0; const c = $('#cases'), i = $('#ink'), k = $('#keys'); if (c && $('#pCases')){ $('#pCases').textContent = c.textContent; $('#pInk').textContent = i.textContent; $('#pKeys').textContent = k.textContent; } }

/* ---------- the loop ---------- */
const clock = new THREE.Clock(); let frames = 0, fpsT = 0, FPS = 0;
function frame(){ if (!running) return; const dt = Math.min(0.05, clock.getDelta()); simT += dt; TIME.value = simT; frames++; fpsT += dt; if (fpsT >= 1){ FPS = frames / fpsT; frames = 0; fpsT = 0; }
  if (INTRO_K < 1) INTRO_K = Math.min(1, INTRO_K + dt / 4.5);
  updatePlayer(dt, simT); updateLumi(dt, simT); updatePip(dt, simT); ANIM.forEach(fn => fn(simT, dt)); updateCamera(dt); if (!paused) updateNear(); updateCompass(); updateHud(dt);
  renderer.render(scene, camera); requestAnimationFrame(frame); }

/* loose magazine pages hanging on thin wires all over the Archive, like an issue that came apart in the air.
   Each is a printed page: a small GLITCH header, a picture, a page number. They sway slowly and turn a little.
   They are scenery only (nothing to press) and they keep clear of the walkways, the banks and the core.
   To add pictures (for example posts saved from Glitch's Instagram into art/instagram/), add their paths to PAGE_ART */
const PAGE_ART = ['art/team/chrome-2.webp', 'art/team/bloom-3.webp', 'art/team/chrome-5.webp', 'art/team/bloom-2.webp', 'art/team/chrome-4.webp', 'art/team/bloom-4.webp', 'art/team/chrome-6.webp',
  'art/chrome-a.jpg', 'art/fashion-a.jpg', 'art/illustration-b.jpg', 'art/chrome-b.jpg', 'art/fashion-b.jpg', 'art/illustration-c.jpg', 'art/chrome-c.jpg', 'art/fashion-c.jpg', 'art/lilac-0.jpg',
  'art/gown-mermaid.jpg', 'art/garment-0.jpg', 'art/room-a.jpg', 'art/room-c.jpg', 'art/illustration-a.jpg', 'art/environment-0.jpg', 'art/p/gown-mood-l1.jpg', 'art/p/green-3d.jpg'];
function pageTexture(src, n){ const W = 512, H = 680, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const paint = im => { g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, W, H); g.fillStyle = '#17171b'; g.font = `900 40px ${FONT}`; g.fillText('GLITCH', 30, 62);
    g.font = `600 13px ${FONT}`; g.fillStyle = '#7a7a82'; g.fillText('ISSUE 08 · THE FUTURE ISSUE', W - 250, 58);
    const x = 30, y = 84, w = W - 60, h = H - 150; g.fillStyle = '#d9d6cd'; g.fillRect(x, y, w, h);
    if (im){ const s = Math.max(w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(im, x + (w - dw) / 2, y + (h - dh) * 0.15, dw, dh); g.restore(); }
    g.fillStyle = '#17171b'; g.font = `800 15px ${FONT}`; g.fillText('THE NEW COUTURE', 30, H - 34); g.font = `500 15px ${FONT}`; g.fillStyle = '#7a7a82'; g.fillText(String(n).padStart(2, '0'), W - 56, H - 34); tex.needsUpdate = true; };
  paint(null); const im = new Image(); im.onload = () => paint(im); im.src = src; return tex; }
function hangPages(){ const rnd = mulberryP(9091), pages = [], geo = new THREE.PlaneGeometry(1.8, 2.4), wireGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 4), wireMat = new THREE.MeshBasicMaterial({ color: 0x8a8f9c });
  /* a spot is fine if it is off the walkways (a band round the straight path from the landing to the bank and to the core) and away from the banks and the core */
  const clear = (x, z) => !(Math.abs(x) < 4.5 && z > -30 && z < 36) && Math.hypot(x - S.gal1[0], z - S.gal1[1]) > 12 && Math.hypot(x - S.well[0], z - S.well[1]) > 13 && Math.hypot(x - S.start[0], z - S.start[1]) > 6 && Math.hypot(x, z) < 52;
  let tries = 0; while (pages.length < PAGE_ART.length && tries++ < 900){
    /* most pages float near the walk from the landing to the bank, so she passes them; the rest are spread wider */
    const near = pages.length < PAGE_ART.length * 0.65, x = near ? (rnd() < 0.5 ? -1 : 1) * (5.5 + rnd() * 9) : (rnd() * 2 - 1) * 45, z = near ? -18 + rnd() * 50 : (rnd() * 2 - 1) * 45;
    if (!clear(x, z) || pages.some(p => Math.hypot(p.x - x, p.z - z) < 3.2)) continue;
    const i = pages.length, tex = pageTexture(PAGE_ART[i], 9 + i * 2), mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.32, roughness: 0.85, side: THREE.DoubleSide });
    /* hung at eye height or a little above, so they sit in view as she walks */
    const top = terrainH(x, z) + 3.9 + rnd() * 1.8, G = new THREE.Group(); G.position.set(x, top, z);
    const pg = new THREE.Mesh(geo, mat); pg.position.y = -1.35; G.add(pg);
    const wire = new THREE.Mesh(wireGeo, wireMat); wire.scale.y = 24; wire.position.y = 12; G.add(wire);
    /* turned roughly towards the walkway so she sees the picture side as she passes */
    const yaw = Math.atan2(-x, 4 - z) * 0.6 + (rnd() - 0.5) * 1.2; G.rotation.y = yaw; scene.add(G);
    pages.push({ G, x, z, top, yaw, ph: rnd() * 6.28, sp: 0.3 + rnd() * 0.35 }); }
  ANIM.push(t => pages.forEach(p => { p.G.rotation.y = p.yaw + Math.sin(t * p.sp + p.ph) * 0.4; p.G.rotation.z = Math.sin(t * p.sp * 1.7 + p.ph) * 0.05; p.G.position.y = p.top + Math.sin(t * p.sp * 1.3 + p.ph) * 0.15; }));
  return pages.length; }
function mulberryP(seed){ return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
window.PLANET = {
  build(cats){ cats.forEach((c, i) => { const G = buildGallery({ key: c.key, name: c.name, at: S['gal' + (i + 1)], works: c.works }); c.works.forEach(w => { if (w.files) placeShards(G, w.id, w.files); }); }); /* the loose hanging pages are switched off: only the three looks in their frames */ this.pages = 0; },
  say(sec = 3){ LUMI.talk = sec; }, shardsLeft(workId){ return SHARDS.filter(s => s.workId === workId && !s.found).length; },
  prepare(){ resize(); camera.position.set(-12, 60, 26); camera.lookAt(0, 0, 0); renderer.compile(scene, camera); renderer.render(scene, camera); },
  start(){ resize(); setTimeout(resize, 50); running = true; paused = false; simT = 0; INTRO_K = 0; PL.pos.copy(START); PL.pos.y = terrainH(START.x, START.z); PL.vel.set(0, 0, 0); PL.yaw = Math.PI;
    CAMS.yaw = 0; CAMS.pitch = 0.17; CAMS.dist = 3.4; CAMS.look.copy(PL.pos); CAMS.pos.set(PL.pos.x - 12, PL.pos.y + 60, PL.pos.z + 26);
    LUMI.pos.set(PL.pos.x + 5, 0, PL.pos.z - 4); LUMI.goal.copy(LUMI.home); PIP.pos.set(PL.pos.x - 1.2, 0, PL.pos.z + 0.6); clock.getDelta(); frame(); },
  stop(){ running = false; },
  get paused(){ return paused; }, set paused(v){ paused = v; keys.clear(); if (v){ NEAR = null; } },
  /* locked: she can't walk or jump yet (the Archive is still talking). focus: the camera's close two-shot of her and the Archive */
  get locked(){ return LOCK; }, set locked(v){ LOCK = !!v; keys.clear(); }, focus(v){ FOCUS = !!v; },
  set onEvent(f){ onEvent = f; },
  act(){ if (NEAR && NEAR.kind !== 'close') emit('act', NEAR); }, get near(){ return NEAR; },
  setGoal(g){ GOAL = g; },
  /* turn her and the camera towards the goal, so the arrows and the beam are right in front of her */
  faceGoal(){ if (!GOAL) return; const R = guideRoute(), dx = R[1][0] - PL.pos.x, dz = R[1][1] - PL.pos.z; PL.yaw = Math.atan2(dx, dz); CAMS.yaw = Math.atan2(-dx, -dz); CAMS.pitch = 0.32; CAMS.lastDrag = simT; }, sites: S, lumiHome(){ LUMI.goal.copy(LUMI.home); }, lumiCome(){ LUMI.goal.set(PL.pos.x + 2.0, 0, PL.pos.z - 1.5); },
  openWell(){ WELL.want = 1; }, givePip, get pipGiven(){ return PIP.given; }, lookAtArchive(){ CAMS.yaw = Math.atan2(PL.pos.x - LUMI.pos.x, PL.pos.z - LUMI.pos.z); CAMS.pitch = 0.12; }, get dimmAt(){ return DIMM_AT; }, get pcAt(){ return PC_AT; }, get archivePos(){ return LUMI.pos.toArray().map(v => +v.toFixed(1)); }, teleport(x, z){ PL.pos.set(x, terrainH(x, z), z); PL.vel.set(0, 0, 0); CAMS.look.copy(PL.pos); CAMS.pos.set(x - 3, terrainH(x, z) + 2, z + 3); },
  _step(n = 1, dt = 1 / 30){ for (let i = 0; i < n; i++){ simT += dt; TIME.value = simT; if (INTRO_K < 1) INTRO_K = Math.min(1, INTRO_K + dt / 4.5); updatePlayer(dt, simT); updateLumi(dt, simT); updatePip(dt, simT); ANIM.forEach(fn => fn(simT, dt)); updateCamera(dt); if (!paused) updateNear(); } renderer.render(scene, camera); },
  /* for the small map: where she is, which way the camera looks, the works, the banks, the core and the files still lying around */
  get mapData(){ const fx = PL.pos.x - camera.position.x, fz = PL.pos.z - camera.position.z; return { me: [PL.pos.x, PL.pos.z], fwd: Math.atan2(fx, -fz), near: NEAR && NEAR.id, core: [WELL.x, WELL.z], start: S.start,
    banks: GALLERIES.map(G => ({ key: G.key, name: G.name, x: G.at[0], z: G.at[1] })), works: GALLERIES.flatMap(G => G.works.map(w => ({ id: w.id, x: w.view.x, z: w.view.z }))), shards: SHARDS.filter(s => !s.found).map(s => [s.x, s.z]) }; },
  _cam(yaw, pitch, dist){ CAMS.yaw = yaw; CAMS.pitch = pitch; CAMS.dist = dist; CAMS.lastDrag = simT + 999; },
  get info(){ return { fps: +FPS.toFixed(1), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, pos: PL.pos.toArray().map(v => +v.toFixed(1)), near: NEAR }; }, galleries: GALLERIES,
};

