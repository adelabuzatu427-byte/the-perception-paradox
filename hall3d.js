/* The long hall of the second game: one straight corridor that Lumi walks down.
   The three looks hang on its side walls, each with a circle on the floor in front of it. The layout desk is the screen on the end wall.
   The page decides what happens when she presses E on a circle; this file only draws the hall, moves her, and says what she is standing at.

   HALL.start({ canvas, looks: [{ id, title, src }], onNear(target | null), onAct(target) })   target = { kind: 'look' | 'desk', id, title, locked }
   looks may also carry side (-1 left wall, 1 right wall), z, ar and sub (the small line on the plate); end is where the end wall stands.
   HALL.mark(id, 'seen' | 'picked') changes a picture's circle and frame; HALL.deskOpen(true) wakes the desk.  HALL.paused = true freezes her. */
import * as THREE from 'three';
import { makeRose } from './rose.js?v=10';

const W = 8, H = 5.6, ZS = 3; let ZE = -45, LEN = ZS - ZE, MID = (ZS + ZE) / 2, DESK_TXT = { locked: 'SEE ALL THREE LOOKS FIRST', open: 'LAY OUT ISSUE 08 HERE' };
const AR = { 'garment-0': 0.563, 'lilac-0': 0.5625, 'gown-mermaid': 1 };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), dampAng = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
const ICE = 0x8ff0ff, OK = 0x62f5b4;

let renderer, scene, camera, rose, keyLight, deskTex, deskCv, raf = 0, last = 0, started = false, CB = {}, NEAR = null, T = 0;
const TARGETS = [], K = {}, JOY = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, LOOK = { id: null, x: 0, y: 0 };
const PL = { pos: new THREE.Vector3(0, 0, 0.5), vel: new THREE.Vector3(), yaw: Math.PI, prev: Math.PI, phase: 0 }, CAM = { yaw: 0, pitch: 0.1, dist: 3.7 };
const S = { paused: false };

function canvasTex(w, h, draw){ const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const FONT = '"Montserrat","Helvetica Neue",Arial,sans-serif';
function drawDesk(open){ const x = deskCv.getContext('2d'), w = deskCv.width, h = deskCv.height; x.fillStyle = '#12131a'; x.fillRect(0, 0, w, h); x.fillStyle = '#0c0d12'; x.fillRect(0, 0, w, 54);
  x.font = `900 26px ${FONT}`; x.fillStyle = '#eef1f5'; x.textBaseline = 'middle'; x.fillText('GLITCH', 24, 28); x.font = `400 26px ${FONT}`; x.fillStyle = '#8ff0ff'; x.fillText('LAYOUT', 138, 28);
  /* a small empty spread: the cover and one inside page with its two places */
  const px = w / 2 - 250, py = 96; x.fillStyle = open ? '#ffffff' : '#5a5c66'; x.fillRect(px, py, 245, 330); x.fillRect(px + 255, py, 245, 330);
  x.strokeStyle = open ? '#19b5cf' : '#3a3c46'; x.lineWidth = 3; x.setLineDash([10, 8]); x.strokeRect(px + 26, py + 86, 193, 214); x.strokeRect(px + 281, py + 96, 110, 190); x.strokeRect(px + 401, py + 96, 74, 122); x.setLineDash([]);
  x.fillStyle = open ? '#17171b' : '#2a2b33'; x.font = `900 54px ${FONT}`; x.textAlign = 'center'; x.fillText('GLITCH', px + 122, py + 46); x.textAlign = 'left';
  x.textAlign = 'center'; x.font = `700 30px ${FONT}`; x.fillStyle = open ? '#8ff0ff' : '#7a7f8e'; x.fillText(open ? DESK_TXT.open : DESK_TXT.locked, w / 2, h - 58); x.textAlign = 'left'; deskTex.needsUpdate = true; }

function build(o){ const looks = o.looks;
  /* the page may say how long the hall is (where its end wall stands) and what the desk screen says */
  if (o.end){ ZE = o.end; LEN = ZS - ZE; MID = (ZS + ZE) / 2; } if (o.desk) DESK_TXT = o.desk;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x07060d); scene.fog = new THREE.Fog(0x07060d, 18, LEN + 24);
  camera = new THREE.PerspectiveCamera(56, 1, 0.1, 140);
  scene.add(new THREE.HemisphereLight(0xb3bccb, 0x14121c, 1.0)); const sun = new THREE.DirectionalLight(0xe6ecf5, 0.7); sun.position.set(2, 6, 4); scene.add(sun);
  keyLight = new THREE.PointLight(0xe6f2ff, 14, 12, 1.4); scene.add(keyLight);
  /* floor: a dark, slightly shiny grid, like the screen behind the game's cards */
  const grid = canvasTex(256, 256, (x, w) => { x.fillStyle = '#0b0a14'; x.fillRect(0, 0, w, w); x.strokeStyle = 'rgba(143,240,255,.28)'; x.lineWidth = 2; x.strokeRect(0, 0, w, w); });
  grid.wrapS = grid.wrapT = THREE.RepeatWrapping; grid.repeat.set(W / 2, LEN / 2);
  const flat = (w, h, mat, x, y, z, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); scene.add(m); return m; };
  const wallM = new THREE.MeshStandardMaterial({ color: 0x1b1a27, roughness: 0.85, metalness: 0.1 }), darkM = new THREE.MeshStandardMaterial({ color: 0x0d0c14, roughness: 0.9 });
  flat(W, LEN, new THREE.MeshStandardMaterial({ map: grid, roughness: 0.32, metalness: 0.55 }), 0, 0, MID, -Math.PI / 2);
  flat(W, LEN, darkM, 0, H, MID, Math.PI / 2);
  flat(LEN, H, wallM, -W / 2, H / 2, MID, 0, Math.PI / 2); flat(LEN, H, wallM, W / 2, H / 2, MID, 0, -Math.PI / 2);
  flat(W, H, wallM, 0, H / 2, ZS, 0, Math.PI); flat(W, H, wallM, 0, H / 2, ZE);
  /* light lines along the ceiling and the floor, and a rib every six metres, so the length of the hall can be read */
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); scene.add(m); return m; };
  const iceM = new THREE.MeshBasicMaterial({ color: ICE }), pinkM = new THREE.MeshBasicMaterial({ color: 0xff4fc3 }), ribM = new THREE.MeshStandardMaterial({ color: 0x2a2937, roughness: 0.5, metalness: 0.6 }), panelM = new THREE.MeshBasicMaterial({ color: 0xdcecff });
  [-1, 1].forEach(s => { box(0.05, 0.05, LEN, iceM, s * (W / 2 - 0.04), H - 0.05, MID); box(0.04, 0.04, LEN, pinkM, s * (W / 2 - 0.04), 0.03, MID); });
  for (let z = ZS - 3; z > ZE; z -= 6){ [-1, 1].forEach(s => box(0.22, H, 0.3, ribM, s * (W / 2 - 0.11), H / 2, z)); box(W, 0.22, 0.3, ribM, 0, H - 0.11, z);
    flat(2.6, 0.5, panelM, 0, H - 0.24, z - 3, Math.PI / 2); }
  for (let z = ZS - 6; z > ZE; z -= 12){ const p = new THREE.PointLight(0xe3eaff, 26, 18, 1.6); p.position.set(0, H - 0.6, z); scene.add(p); }
  /* a line of chevrons down the middle of the floor, pointing to the desk */
  const chev = canvasTex(128, 128, (x, w) => { x.clearRect(0, 0, w, w); x.strokeStyle = 'rgba(143,240,255,.55)'; x.lineWidth = 12; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(30, 84); x.lineTo(64, 46); x.lineTo(98, 84); x.stroke(); });
  chev.wrapT = THREE.RepeatWrapping; chev.repeat.set(1, LEN / 2.4); flat(0.9, LEN - 4, new THREE.MeshBasicMaterial({ map: chev, transparent: true, depthWrite: false }), 0, 0.012, MID, -Math.PI / 2);
  /* the looks: left, right, left */
  const loader = new THREE.TextureLoader();
  looks.forEach((l, i) => { const s = l.side || (i % 2 ? 1 : -1), z = l.z != null ? l.z : -9 - i * 12, h = 3.3, w = h * (l.ar || AR[l.id] || 0.6), g = new THREE.Group(); g.position.set(s * (W / 2 - 0.02), 2.55, z); g.rotation.y = -s * Math.PI / 2; scene.add(g);
    const add = (geo, mat, x, y, zz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, zz); g.add(m); return m; };
    /* each frame has its own border, so the one she picks can turn green */
    add(new THREE.BoxGeometry(w + 0.5, h + 0.5, 0.08), darkM, 0, 0, 0.04); const border = add(new THREE.PlaneGeometry(w + 0.12, h + 0.12), new THREE.MeshBasicMaterial({ color: ICE }), 0, 0, 0.085);
    add(new THREE.BoxGeometry(w * 0.7, 0.05, 0.05), panelM, 0, h / 2 + 0.42, 0.3);
    const tex = loader.load(l.src); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }), 0, 0, 0.09);
    const plate = canvasTex(512, 112, (x, cw, ch) => { x.fillStyle = '#0c0d12'; x.fillRect(0, 0, cw, ch); x.strokeStyle = '#8ff0ff'; x.lineWidth = 3; x.strokeRect(2, 2, cw - 4, ch - 4); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#eef1f5'; x.font = `900 44px ${FONT}`; x.fillText(l.title.toUpperCase(), cw / 2, 44); x.fillStyle = '#8ff0ff'; x.font = `600 20px ${FONT}`; x.fillText(l.sub || `LOOK ${i + 1} OF ${looks.length}`, cw / 2, 88); });
    add(new THREE.PlaneGeometry(1.5, 0.33), new THREE.MeshBasicMaterial({ map: plate, toneMapped: false }), 0, -h / 2 - 0.5, 0.06);
    TARGETS.push(ringAt({ kind: 'look', id: l.id, title: l.title, state: 'new', border, face: s < 0 ? Math.PI / 2 : -Math.PI / 2 }, s * (W / 2 - 2.5), z)); });
  /* the layout desk: the screen on the end wall. It wakes up when all three looks have been seen */
  deskCv = document.createElement('canvas'); deskCv.width = 1024; deskCv.height = 560; deskTex = new THREE.CanvasTexture(deskCv); deskTex.colorSpace = THREE.SRGBColorSpace; drawDesk(false);
  box(5.5, 3.2, 0.1, darkM, 0, 2.55, ZE + 0.05); flat(5.2, 2.85, new THREE.MeshBasicMaterial({ map: deskTex, toneMapped: false, fog: false }), 0, 2.55, ZE + 0.11);
  TARGETS.push(ringAt({ kind: 'desk', id: 'desk', title: 'the layout desk', locked: true, face: 0 }, 0, ZE + 3));
  rose = makeRose(); scene.add(rose.g); }
function ringAt(t, x, z){ const mat = new THREE.MeshBasicMaterial({ color: ICE, transparent: true, opacity: 0.9, depthWrite: false }), ring = new THREE.Mesh(new THREE.RingGeometry(0.78, 0.92, 56), mat), disc = new THREE.Mesh(new THREE.CircleGeometry(0.78, 40), new THREE.MeshBasicMaterial({ color: ICE, transparent: true, opacity: 0.1, depthWrite: false }));
  [ring, disc].forEach(m => { m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); scene.add(m); }); t.pos = new THREE.Vector3(x, 0, z); t.ring = ring; t.disc = disc; return t; }
const pub = t => t && ({ kind: t.kind, id: t.id, title: t.title, locked: !!t.locked, state: t.state || '' });

function resize(){ const c = renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
function act(){ if (S.paused || !NEAR || !CB.onAct) return; CB.onAct(pub(NEAR)); }

function tick(now){ raf = requestAnimationFrame(tick); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (S.paused) return; T += dt;
  /* where she wants to go, from the keys or the left thumb, in the direction the camera looks */
  let ix = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0) + JOY.x, iz = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) - JOY.y; const turn = (K.ArrowLeft ? 1 : 0) - (K.ArrowRight ? 1 : 0);
  CAM.yaw += turn * 1.9 * dt; const m = Math.hypot(ix, iz); if (m > 1){ ix /= m; iz /= m; }
  const sp = K.ShiftLeft || K.ShiftRight ? 6.8 : 4.2, sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw), fx = -sy, fz = -cy, rx = cy, rz = -sy;
  PL.vel.x = damp(PL.vel.x, (fx * iz + rx * ix) * sp, 10, dt); PL.vel.z = damp(PL.vel.z, (fz * iz + rz * ix) * sp, 10, dt);
  PL.pos.x = clamp(PL.pos.x + PL.vel.x * dt, -W / 2 + 0.7, W / 2 - 0.7); PL.pos.z = clamp(PL.pos.z + PL.vel.z * dt, ZE + 1.3, ZS - 0.8);
  const hs = Math.hypot(PL.vel.x, PL.vel.z); if (hs > 0.3) PL.yaw = dampAng(PL.yaw, Math.atan2(PL.vel.x, PL.vel.z), 12, dt);
  /* her gait, the same as in the Archive */
  const kk = Math.min(1, hs / 5), run = hs > 6, amp = run ? 0.85 : 0.55; PL.phase += hs * dt * (run ? 1.45 : 1.9); const ph = PL.phase, sw = Math.sin(ph), Lg = rose.legs, Kn = rose.knees, A = rose.arms, E = rose.elbows;
  Lg[0].rotation.x = sw * amp * kk; Lg[1].rotation.x = -sw * amp * kk; Kn[0].rotation.x = Math.max(0, Math.sin(ph + 2.3)) * (run ? 1.35 : 0.7) * kk; Kn[1].rotation.x = Math.max(0, Math.sin(ph + Math.PI + 2.3)) * (run ? 1.35 : 0.7) * kk;
  A[0].rotation.x = -sw * amp * 0.75 * kk; A[1].rotation.x = sw * amp * 0.75 * kk; E.forEach(e => { e.rotation.x = damp(e.rotation.x, -(0.25 + (run ? 0.9 : 0.25) * kk), 14, dt); }); A[0].rotation.z = damp(A[0].rotation.z, -0.1, 10, dt); A[1].rotation.z = damp(A[1].rotation.z, 0.1, 10, dt);
  rose.hips.position.y = 0.92 + Math.abs(Math.sin(ph)) * (run ? 0.05 : 0.025) * kk; rose.hips.rotation.x = damp(rose.hips.rotation.x, kk * (run ? 0.2 : 0.05), 8, dt); rose.hips.rotation.y = sw * 0.07 * kk;
  rose.head.rotation.z = Math.sin(T * 0.9) * 0.03; rose.head.rotation.y = damp(rose.head.rotation.y, kk > 0.1 ? 0 : Math.sin(T * 0.5) * 0.25, 2, dt);
  rose.g.position.copy(PL.pos); rose.g.rotation.y = PL.yaw;
  /* what she is standing at */
  let n = null, nd = 1.75; TARGETS.forEach(t => { const d = Math.hypot(t.pos.x - PL.pos.x, t.pos.z - PL.pos.z); if (d < nd){ nd = d; n = t; } });
  if (n !== NEAR){ NEAR = n; if (CB.onNear) CB.onNear(pub(n)); }
  /* standing still on a circle, the camera turns to what the circle is for */
  if (NEAR && hs < 0.3 && LOOK.id == null && !turn) CAM.yaw = dampAng(CAM.yaw, NEAR.face, 2.6, dt);
  TARGETS.forEach(t => { const dim = t.kind === 'desk' && t.locked; t.ring.material.opacity = dim ? 0.22 : t.state === 'picked' ? 0.95 : t.state === 'seen' ? 0.38 : 0.6 + 0.35 * Math.sin(T * 3.2); t.ring.scale.setScalar(t === NEAR ? 1.08 : 1); });
  /* camera: behind her, over her right shoulder, kept inside the hall */
  /* on a circle she steps further to the side of the view, so she does not stand in front of what she came to see */
  CAM.side = damp(CAM.side == null ? 0.55 : CAM.side, NEAR ? 1.25 : 0.55, 3, dt);
  const px = PL.pos.x + rx * CAM.side, pz = PL.pos.z + rz * CAM.side, cp = Math.cos(CAM.pitch), d = CAM.dist;
  camera.position.set(clamp(px - fx * d * cp, -W / 2 + 0.35, W / 2 - 0.35), clamp(1.62 + d * Math.sin(CAM.pitch), 0.5, H - 0.4), Math.min(ZS - 0.3, pz - fz * d * cp));
  camera.lookAt(px + fx * 6, 1.62 - Math.sin(CAM.pitch) * 3, pz + fz * 6); keyLight.position.set(camera.position.x, camera.position.y + 0.6, camera.position.z);
  renderer.render(scene, camera); }

function listen(canvas){
  addEventListener('keydown', e => { if (!started || S.paused) return; if (e.code === 'KeyE' || e.code === 'Enter'){ if (!e.repeat) act(); e.preventDefault(); return; }
    if (/^(Key[WASD]|Arrow|Shift)/.test(e.code)){ K[e.code] = 1; if (e.code.startsWith('Arrow')) e.preventDefault(); } });
  addEventListener('keyup', e => { delete K[e.code]; }); addEventListener('blur', () => { Object.keys(K).forEach(k => delete K[k]); });
  /* a finger on the left side of the screen walks her; anywhere else, a drag turns the view */
  canvas.addEventListener('pointerdown', e => { if (S.paused) return; if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.42 && JOY.id == null){ JOY.id = e.pointerId; JOY.ox = e.clientX; JOY.oy = e.clientY; } else if (LOOK.id == null){ LOOK.id = e.pointerId; LOOK.x = e.clientX; LOOK.y = e.clientY; } try { canvas.setPointerCapture(e.pointerId); } catch (x) {} });
  canvas.addEventListener('pointermove', e => { if (e.pointerId === JOY.id){ JOY.x = clamp((e.clientX - JOY.ox) / 55, -1, 1); JOY.y = clamp((e.clientY - JOY.oy) / 55, -1, 1); }
    else if (e.pointerId === LOOK.id){ CAM.yaw -= (e.clientX - LOOK.x) * 0.005; CAM.pitch = clamp(CAM.pitch + (e.clientY - LOOK.y) * 0.003, -0.12, 0.5); LOOK.x = e.clientX; LOOK.y = e.clientY; } });
  const up = e => { if (e.pointerId === JOY.id){ JOY.id = null; JOY.x = JOY.y = 0; } if (e.pointerId === LOOK.id) LOOK.id = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  addEventListener('resize', resize); }

window.HALL = {
  start(o){ if (started) return; started = true; CB = o; renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: true }); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    build(o); listen(o.canvas); resize(); last = performance.now(); raf = requestAnimationFrame(tick); },
  stop(){ cancelAnimationFrame(raf); S.paused = true; },
  /* a picture is new (its circle pulses), seen (dim), or picked (green circle and green frame) */
  act, mark(id, state){ const t = TARGETS.find(x => x.id === id); if (!t) return; t.state = state; const c = state === 'picked' ? OK : ICE; t.ring.material.color.set(c); t.disc.material.color.set(c); t.disc.material.opacity = state === 'picked' ? 0.3 : 0.1; if (t.border) t.border.material.color.set(c); if (NEAR && CB.onNear) CB.onNear(pub(NEAR)); },
  deskOpen(v){ const d = TARGETS.find(x => x.kind === 'desk'); d.locked = !v; drawDesk(!!v); if (NEAR && CB.onNear) CB.onNear(pub(NEAR)); },
  get paused(){ return S.paused; }, set paused(v){ S.paused = !!v; if (v){ Object.keys(K).forEach(k => delete K[k]); JOY.x = JOY.y = 0; } else last = performance.now(); },
  /* for testing by hand in the console */
  /* for the page's Go to label: where she is, which way the camera looks, and where the circles are */
  get yaw(){ return CAM.yaw; }, get targets(){ return TARGETS.map(t => ({ kind: t.kind, id: t.id, x: t.pos.x, z: t.pos.z })); },
  teleport(x, z, yaw){ PL.pos.set(x, 0, z); PL.vel.set(0, 0, 0); if (yaw != null) CAM.yaw = yaw; }, get near(){ return pub(NEAR); }, get pos(){ return [PL.pos.x, PL.pos.z]; } };
window.dispatchEvent(new Event('hallready'));
