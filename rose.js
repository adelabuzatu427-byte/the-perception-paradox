import * as THREE from 'three';
const TAU = Math.PI * 2, V3 = THREE.Vector3;
/* Rose, from the game: her materials, the model, and the seated pose. Shared by the office and the planet. */
export const RM = {
  suit: new THREE.MeshPhysicalMaterial({ color: 0x23262e, roughness: 0.5, metalness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
  trim: new THREE.MeshStandardMaterial({ color: 0x8ff0ff, roughness: 0.4, metalness: 0.1, emissive: new THREE.Color(0x19b5cf), emissiveIntensity: 0.9 }),
  navy: new THREE.MeshStandardMaterial({ color: 0x1e2233, roughness: 0.6, metalness: 0.15 }), skin: new THREE.MeshStandardMaterial({ color: 0xffe3d4, roughness: 0.65, metalness: 0 }),
  blush: new THREE.MeshStandardMaterial({ color: 0xffb0bf, roughness: 0.9 }),
  hair: new THREE.MeshPhysicalMaterial({ color: 0xd9382f, roughness: 0.5, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.35, sheen: 0.6, sheenColor: new THREE.Color(0xff9a8a), sheenRoughness: 0.5 }),
  hairDark: new THREE.MeshPhysicalMaterial({ color: 0xa3231d, roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.4 }),
  eyeW: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }), iris: new THREE.MeshStandardMaterial({ color: 0x3f9bff, roughness: 0.25 }), pupil: new THREE.MeshStandardMaterial({ color: 0x0e1a33, roughness: 0.2 }), shine: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  lash: new THREE.MeshStandardMaterial({ color: 0x24314d, roughness: 0.8 }), mouth: new THREE.MeshStandardMaterial({ color: 0xc24f62, roughness: 0.55 }), mouthIn: new THREE.MeshStandardMaterial({ color: 0x6b1f2c, roughness: 0.75 }), tongue: new THREE.MeshStandardMaterial({ color: 0xe8808f, roughness: 0.6 }),
  warmer: new THREE.MeshStandardMaterial({ color: 0xcfd5df, roughness: 0.3, metalness: 0.85 }), shoe: new THREE.MeshStandardMaterial({ color: 0x15161c, roughness: 0.55, metalness: 0.1 }), sole: new THREE.MeshStandardMaterial({ color: 0xbff6ff, roughness: 0.5, emissive: new THREE.Color(0x19b5cf), emissiveIntensity: 0.5 }),
  metal: new THREE.MeshStandardMaterial({ color: 0xc9ced8, roughness: 0.35, metalness: 0.9 }), glove: new THREE.MeshStandardMaterial({ color: 0xd6e9f3, roughness: 0.45, metalness: 0.2, emissive: new THREE.Color(0x19b5cf), emissiveIntensity: 0.15 }),
};
export function makeRose(){
  const g = new THREE.Group(), hips = new THREE.Group(); hips.position.y = 0.92; g.add(hips);
  const cast = m => { m.castShadow = true; return m; };
  const add = (geo, mat, x, y, z, parent, rx = 0, ry = 0, rz = 0) => { const m = cast(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };
  const shorts = cast(new THREE.Mesh(new THREE.LatheGeometry([[0.001, -0.2], [0.135, -0.2], [0.15, -0.1], [0.15, 0.02], [0.12, 0.06], [0.001, 0.07]].map(([x, y]) => new THREE.Vector2(x, y)), 28), RM.suit)); shorts.scale.z = 0.8; hips.add(shorts);
  add(new THREE.TorusGeometry(0.14, 0.012, 8, 40), RM.trim, 0, -0.19, 0, hips, Math.PI / 2).scale.z = 0.8;
  const knees = [];
  const legs = [-1, 1].map(k => { const p = new THREE.Group(); p.position.set(k * 0.085, -0.02, 0); hips.add(p);
    add(new THREE.CapsuleGeometry(0.058, 0.3, 8, 20), RM.skin, 0, -0.22, 0, p);
    const knee = new THREE.Group(); knee.position.y = -0.44; p.add(knee); knees.push(knee);
    add(new THREE.CapsuleGeometry(0.047, 0.26, 8, 20), RM.skin, 0, -0.18, 0, knee);
    add(new THREE.CylinderGeometry(0.07, 0.078, 0.12, 22), RM.warmer, 0, -0.2, 0, knee); add(new THREE.CylinderGeometry(0.078, 0.07, 0.11, 22), RM.warmer, 0, -0.31, 0.005, knee, 0.05); add(new THREE.CylinderGeometry(0.072, 0.08, 0.08, 22), RM.warmer, 0, -0.395, 0, knee);
    add(new THREE.BoxGeometry(0.12, 0.085, 0.27), RM.shoe, 0, -0.455, 0.05, knee); add(new THREE.BoxGeometry(0.13, 0.035, 0.285), RM.sole, 0, -0.5, 0.05, knee); add(new THREE.SphereGeometry(1, 12, 8), RM.sole, 0, -0.45, 0.17, knee).scale.set(0.062, 0.045, 0.05);
    return p; });
  const torso = cast(new THREE.Mesh(new THREE.LatheGeometry([[0.001, -0.06], [0.145, -0.05], [0.15, 0.1], [0.128, 0.25], [0.145, 0.38], [0.165, 0.46], [0.11, 0.54], [0.001, 0.57]].map(([x, y]) => new THREE.Vector2(x, y)), 28), RM.suit)); torso.scale.z = 0.8; hips.add(torso);
  add(new THREE.BoxGeometry(0.03, 0.5, 0.012), RM.navy, 0, 0.24, 0.125, hips); add(new THREE.BoxGeometry(0.045, 0.03, 0.02), RM.metal, 0, 0.5, 0.13, hips);
  add(new THREE.BoxGeometry(0.08, 0.06, 0.015), RM.trim, 0.08, 0.38, 0.118, hips, -0.12); add(new THREE.BoxGeometry(0.045, 0.045, 0.018), RM.navy, 0.08, 0.38, 0.123, hips, -0.12);
  add(new THREE.BoxGeometry(0.09, 0.04, 0.02), RM.trim, -0.075, 0.1, 0.11, hips); add(new THREE.BoxGeometry(0.09, 0.04, 0.02), RM.trim, 0.075, 0.1, 0.11, hips);
  add(new THREE.CylinderGeometry(0.075, 0.08, 0.08, 16), RM.navy, 0, 0.57, 0, hips);
  add(new THREE.TorusGeometry(0.115, 0.032, 12, 40), RM.trim, 0, 0.6, 0, hips, Math.PI / 2).scale.z = 0.85;
  [-1, 1].forEach(k => add(new THREE.BoxGeometry(0.012, 0.4, 0.012), RM.trim, k * 0.135, 0.26, 0.045, hips, 0, 0, k * 0.06)); add(new THREE.BoxGeometry(0.1, 0.012, 0.012), RM.trim, 0, 0.44, 0.128, hips);
  const elbows = [], hands = [], eyes = [];
  const arms = [-1, 1].map(k => { const p = new THREE.Group(); p.position.set(k * 0.165, 0.5, 0); hips.add(p);
    add(new THREE.SphereGeometry(1, 16, 10), RM.suit, 0, 0.01, 0, p).scale.set(0.068, 0.06, 0.068);
    add(new THREE.CapsuleGeometry(0.047, 0.19, 8, 20), RM.suit, 0, -0.16, 0, p);
    const el = new THREE.Group(); el.position.y = -0.3; p.add(el); elbows.push(el);
    add(new THREE.CapsuleGeometry(0.041, 0.17, 8, 20), RM.suit, 0, -0.12, 0, el); add(new THREE.TorusGeometry(0.043, 0.012, 8, 28), RM.trim, 0, -0.1, 0, el, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.044, 0.04, 0.06, 14), RM.navy, 0, -0.24, 0, el); add(new THREE.TorusGeometry(0.036, 0.009, 8, 24), RM.trim, 0, -0.272, 0, el, Math.PI / 2);
    const hand = new THREE.Group(); hand.position.set(0, -0.285, 0.004); el.add(hand); hands.push(hand);
    add(new THREE.SphereGeometry(1, 18, 12), RM.glove, 0, -0.02, 0, hand).scale.set(0.038, 0.046, 0.021);
    [-1, 0, 1].forEach(i => add(new THREE.CapsuleGeometry(0.0085, 0.036, 4, 10), RM.glove, i * 0.017, -0.075, 0.003, hand, 0.3 + Math.abs(i) * 0.12, 0, i * 0.1));
    add(new THREE.CapsuleGeometry(0.009, 0.028, 4, 10), RM.glove, k * 0.038, -0.03, 0.012, hand, 0.35, 0, k * 0.95);
    p.rotation.z = k * 0.1; return p; });
  add(new THREE.CylinderGeometry(0.04, 0.045, 0.09, 12), RM.skin, 0, 0.61, 0.01, hips);
  const head = new THREE.Group(); head.position.y = 0.65; hips.add(head);
  add(new THREE.SphereGeometry(1, 30, 20), RM.skin, 0, 0.14, 0, head).scale.set(0.128, 0.138, 0.128);
  add(new THREE.SphereGeometry(1, 24, 14), RM.skin, 0, 0.065, 0.02, head).scale.set(0.108, 0.088, 0.105);
  for (const k of [-1, 1]){
    const eye = new THREE.Group(); eye.position.set(k * 0.05, 0.112, 0); head.add(eye); eyes.push(eye);
    add(new THREE.SphereGeometry(1, 20, 14), RM.eyeW, 0, 0.003, 0.108, eye).scale.set(0.034, 0.044, 0.012);
    add(new THREE.SphereGeometry(1, 16, 12), RM.iris, 0, 0, 0.116, eye).scale.set(0.024, 0.034, 0.007);
    add(new THREE.SphereGeometry(1, 12, 8), RM.pupil, 0, -0.004, 0.121, eye).scale.set(0.011, 0.018, 0.004);
    add(new THREE.SphereGeometry(1, 8, 6), RM.shine, k * 0.008, 0.016, 0.124, eye).scale.set(0.009, 0.009, 0.003).castShadow = false;
    add(new THREE.SphereGeometry(1, 8, 6), RM.shine, -k * 0.007, -0.011, 0.1235, eye).scale.set(0.0042, 0.0042, 0.002).castShadow = false;
    add(new THREE.BoxGeometry(0.064, 0.01, 0.012), RM.lash, k * 0.052, 0.142, 0.112, head, 0, 0, -k * 0.15);
    add(new THREE.BoxGeometry(0.045, 0.006, 0.01), RM.hairDark, k * 0.05, 0.168, 0.114, head, 0, 0, -k * 0.1);
    add(new THREE.SphereGeometry(1, 10, 8), RM.blush, k * 0.085, 0.082, 0.098, head).scale.set(0.024, 0.013, 0.006);
    add(new THREE.SphereGeometry(1, 10, 8), RM.skin, k * 0.126, 0.11, 0.005, head).scale.set(0.012, 0.022, 0.012); }
  add(new THREE.SphereGeometry(1, 8, 6), RM.skin, 0, 0.085, 0.118, head).scale.set(0.008, 0.012, 0.008);
  const mouth = add(new THREE.TorusGeometry(0.017, 0.0036, 8, 24, Math.PI), RM.mouth, 0, 0.063, 0.1235, head, 0.12, 0, Math.PI); mouth.castShadow = false;
  add(new THREE.SphereGeometry(0.145, 30, 18, 0, TAU, 0, Math.PI * 0.5), RM.hair, 0, 0.15, -0.01, head, -0.2).scale.set(1.0, 1.0, 1.06);
  [[-0.1, 0.2, 0.3], [-0.05, 0.18, -0.15], [0.01, 0.2, 0.1], [0.06, 0.19, -0.25], [0.105, 0.21, 0.35]].forEach(([x, y, rz]) => add(new THREE.CapsuleGeometry(0.028, 0.05, 4, 10), RM.hair, x, y + 0.03, 0.105, head, 0.12, 0, rz));
  /* her hair falls as one smooth sheet from the crown down her back, the way hair does: no tubes. A darker layer just inside gives it thickness at the edges */
  /* fine strands drawn into it, so it reads as hair and not plastic */
  const sc = document.createElement('canvas'); sc.width = 256; sc.height = 32; const sx = sc.getContext('2d'); sx.fillStyle = '#e8e8e8'; sx.fillRect(0, 0, 256, 32);
  for (let i = 0; i < 90; i++){ const v = 170 + Math.floor(Math.random() * 85); sx.fillStyle = `rgb(${v},${v},${v})`; sx.fillRect(Math.random() * 256, 0, 1 + Math.random() * 2, 32); }
  const strands = new THREE.CanvasTexture(sc); strands.wrapS = THREE.RepeatWrapping; strands.colorSpace = THREE.SRGBColorSpace;
  const sheetMat = RM.hair.clone(); sheetMat.side = THREE.DoubleSide; sheetMat.map = strands; const innerMat = RM.hairDark.clone(); innerMat.side = THREE.DoubleSide;
  /* one piece from the crown to the ends: over the top of the head and down the back, a little wider than the cap so there's no step between them,
     past the shoulders, the ends flicking a little out */
  const prof = (d) => [[0.001, 0.305], [0.07, 0.295], [0.118, 0.265], [0.146, 0.215], [0.158, 0.15], [0.158, 0.06], [0.155, -0.04], [0.158, -0.12], [0.172, -0.2], [0.192, -0.255], [0.202, -0.27]].map(([r, y]) => new THREE.Vector2(Math.max(0.001, r - d), y));
  add(new THREE.LatheGeometry(prof(0), 56, Math.PI * 0.44, Math.PI * 1.12), sheetMat, 0, 0, -0.008, head).scale.set(1, 1, 1.06);
  add(new THREE.LatheGeometry(prof(0.01), 56, Math.PI * 0.44, Math.PI * 1.12), innerMat, 0, 0, -0.008, head).scale.set(1, 1, 1.06);
  /* two soft locks in front of the ears, framing her face */
  [-1, 1].forEach(k => add(new THREE.CapsuleGeometry(0.03, 0.2, 4, 12), RM.hair, k * 0.128, -0.02, 0.035, head, 0, 0, k * 0.05).scale.set(0.55, 1, 0.8));
  /* the headset sits on top of the hair: band over the crown, a cup over each ear */
  add(new THREE.TorusGeometry(0.17, 0.014, 8, 40, Math.PI), RM.navy, 0, 0.14, 0, head); [-1, 1].forEach(k => { add(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 18), RM.navy, k * 0.172, 0.1, 0, head, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 12), RM.trim, k * 0.19, 0.1, 0, head, 0, 0, Math.PI / 2).castShadow = false; });
  return { g, hips, legs, knees, arms, elbows, hands, eyes, head };
}
export function seatPose(k, who){ who.legs.forEach(l => l.rotation.x = -1.45 * k); who.knees.forEach(n => n.rotation.x = 1.25 * k);
  who.arms.forEach((a, i) => { a.rotation.x = -1.05 * k; a.rotation.z = (i ? 0.1 : -0.1) * (1 - k) + (i ? 0.05 : -0.05) * k; }); who.elbows.forEach(e => e.rotation.x = -0.6 * k);
  who.hips.rotation.x = 0.12 * k; who.head.rotation.x = 0.18 * k; }

/* Pip, her dog: white fur, a cyan collar, four legs that trot. Shared by the office and the planet. */
export const FUR = new THREE.MeshStandardMaterial({ color: 0xeef1f6, roughness: 0.9, metalness: 0.05 }), FURD = new THREE.MeshStandardMaterial({ color: 0x8f97a6, roughness: 0.9 });
export function makePip(){ const g = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.32; g.add(body);
  const add = (geo, mat, x, y, z, parent, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m; };
  add(new THREE.CapsuleGeometry(0.13, 0.3, 6, 14), FUR, 0, 0, 0, body, Math.PI / 2);
  const head = new THREE.Group(); head.position.set(0, 0.12, 0.26); body.add(head); add(new THREE.SphereGeometry(0.13, 18, 12), FUR, 0, 0, 0, head); add(new THREE.CapsuleGeometry(0.05, 0.08, 4, 10), FUR, 0, -0.03, 0.12, head, Math.PI / 2); add(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshStandardMaterial({ color: 0x0a0c12 }), 0, -0.02, 0.19, head);
  [-1, 1].forEach(k => { add(new THREE.ConeGeometry(0.045, 0.14, 8), FURD, k * 0.08, 0.13, -0.02, head, -0.3, 0, k * 0.5); add(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshStandardMaterial({ color: 0x0a0c12 }), k * 0.05, 0.03, 0.11, head); });
  const legs = [-1, 1].flatMap(k => [[k * 0.08, 0.14], [k * 0.08, -0.14]].map(([x, z]) => { const p = new THREE.Group(); p.position.set(x, -0.06, z); body.add(p); add(new THREE.CapsuleGeometry(0.035, 0.18, 4, 8), FUR, 0, -0.1, 0, p); return p; }));
  const tail = add(new THREE.CapsuleGeometry(0.03, 0.18, 4, 8), FUR, 0, 0.06, -0.28, body, -0.9); const collar = add(new THREE.TorusGeometry(0.11, 0.02, 8, 24), new THREE.MeshStandardMaterial({ color: 0x8ff0ff, emissive: 0x19b5cf, emissiveIntensity: 0.6 }), 0, 0.04, 0.16, body, Math.PI / 2);
  return { g, body, head, legs, tail, pos: new V3(-1.2, 0, 0.6), yaw: 0, ph: 0, spd: 0 }; }
