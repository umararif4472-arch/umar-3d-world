import * as THREE from 'three';
import { PROJECTS, SKILL_GROUPS, JOURNEY, STATS, type ZoneId } from '../config/content';
import { buildingTexture, waterTexture, billboardTexture, labelSprite, glowSprite, boardTexture, statTexture } from './textures';

export interface CircleCollider { x: number; z: number; r: number }
export interface BoxCollider { minX: number; maxX: number; minZ: number; maxZ: number }
export interface BillboardSpot { x: number; z: number; level: number; index: number }

export interface ZoneDef { id: ZoneId; x: number; z: number; r: number }

export const ZONES: ZoneDef[] = [
  { id: 'about', x: -54, z: -18, r: 11 },
  { id: 'projects', x: 53.5, z: -18, r: 15 },
  { id: 'skills', x: 36, z: 36, r: 14 },
  { id: 'contact', x: -18, z: 54, r: 10 },
  { id: 'wheel', x: -58, z: 112, r: 12 },
  { id: 'experience', x: -72, z: -36, r: 17 },
];

export interface AvatarRig {
  group: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  foreL: THREE.Group;
  foreR: THREE.Group;
  head: THREE.Group;
  body: THREE.Group;
}

export interface BikeRig {
  group: THREE.Group;
  body: THREE.Group;
  wheelFront: THREE.Group;
  wheelRear: THREE.Group;
  fork: THREE.Group;
  kickstand: THREE.Group;
  headlight: THREE.SpotLight;
  headlightLens: THREE.MeshStandardMaterial;
  headlightGlow: THREE.Sprite;
  tailLens: THREE.MeshStandardMaterial;
  wheelRadius: number;
}
/** Back-compat alias (the bike used to be a simple scooter). */
export type ScooterRig = BikeRig;

export interface CoinSpot { group: THREE.Group; x: number; z: number; taken: boolean }
export type TimeOfDay = 'sunset' | 'night' | 'day';

export interface WorldRefs {
  colliders: CircleCollider[];
  boxes: BoxCollider[];
  billboards: BillboardSpot[];
  liftPlatform: THREE.Group;
  liftBasePos: THREE.Vector3;
  deckY: number;
  deckCenter: THREE.Vector3;
  deckRadius: number;
  coins: CoinSpot[];
  setTimeOfDay: (mode: TimeOfDay, instant?: boolean) => void;
  update: (dt: number, t: number) => void;
}

const STEEL = new THREE.MeshStandardMaterial({ color: 0x2a2140, roughness: 0.7, metalness: 0.45, flatShading: true });
const GOLD = new THREE.MeshStandardMaterial({ color: 0xd99a2b, roughness: 0.35, metalness: 0.6, flatShading: true });

let seed = 1234567;
function rnd() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

function skillPillarTexture(title: string, skills: string[]): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#1d1440');
  g.addColorStop(1, '#3a2060');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = '#d99a2b';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 240, 496);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const words = title.split(' ');
  words.forEach((w, i) => ctx.fillText(w, 128, 64 + i * 36));
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 25px system-ui, sans-serif';
  skills.forEach((s, i) => {
    const parts = s.split(' ');
    if (s.length > 15) {
      ctx.fillText(parts.slice(0, Math.ceil(parts.length / 2)).join(' '), 128, 190 + i * 62);
      ctx.fillText(parts.slice(Math.ceil(parts.length / 2)).join(' '), 128, 190 + i * 62 + 28);
    } else {
      ctx.fillText(s, 128, 205 + i * 62);
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAvatar(): AvatarRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const skin = new THREE.MeshStandardMaterial({ color: 0xc98d64, roughness: 0.8, flatShading: true });
  const shirt = new THREE.MeshStandardMaterial({ color: 0xd99a2b, roughness: 0.75, flatShading: true });
  const pants = new THREE.MeshStandardMaterial({ color: 0x232c47, roughness: 0.85, flatShading: true });
  const hairM = new THREE.MeshStandardMaterial({ color: 0x191008, roughness: 0.9, flatShading: true });

  const torso = box(0.62, 0.72, 0.34, shirt, 0, 1.32, 0);
  body.add(torso);
  const head = new THREE.Group();
  head.position.set(0, 1.86, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 14), skin);
  skull.scale.set(0.94, 1.05, 0.98);
  head.add(skull);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 12), hairM);
  hair.scale.set(0.98, 0.82, 1.0);
  hair.position.set(0, 0.09, -0.02);
  head.add(hair);
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), hairM);
  beard.scale.set(0.92, 0.72, 0.9);
  beard.position.set(0, -0.13, 0.07);
  head.add(beard);
  const eyeM = new THREE.MeshStandardMaterial({ color: 0x120a06, roughness: 0.4 });
  for (const sx of [-0.095, 0.095]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeM);
    eye.position.set(sx, 0.03, 0.245);
    head.add(eye);
  }
  body.add(head);

  const mkArm = (side: 1 | -1) => {
    const gArm = new THREE.Group();
    gArm.position.set(0.4 * side, 1.6, 0);
    const upper = box(0.17, 0.36, 0.17, shirt, 0, -0.16, 0);
    const fore = new THREE.Group();
    fore.position.set(0, -0.34, 0);
    const foreMesh = box(0.15, 0.32, 0.15, skin, 0, -0.14, 0);
    const hand = box(0.15, 0.14, 0.15, skin, 0, -0.34, 0);
    fore.add(foreMesh, hand);
    gArm.add(upper, fore);
    body.add(gArm);
    return { arm: gArm, fore };
  };
  const mkLeg = (side: 1 | -1) => {
    const gLeg = new THREE.Group();
    gLeg.position.set(0.16 * side, 0.98, 0);
    const thigh = box(0.21, 0.48, 0.21, pants, 0, -0.22, 0);
    const shin = new THREE.Group();
    shin.position.set(0, -0.46, 0);
    const shinMesh = box(0.18, 0.44, 0.18, pants, 0, -0.2, 0);
    const shoe = box(0.22, 0.12, 0.34, hairM, 0, -0.46, 0.06);
    shin.add(shinMesh, shoe);
    gLeg.add(thigh, shin);
    body.add(gLeg);
    return { leg: gLeg, shin };
  };
  const aL = mkArm(-1);
  const aR = mkArm(1);
  const lL = mkLeg(-1);
  const lR = mkLeg(1);
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return { group, legL: lL.leg, legR: lR.leg, shinL: lL.shin, shinR: lR.shin, armL: aL.arm, armR: aR.arm, foreL: aL.fore, foreR: aR.fore, head, body };
}

/**
 * A detailed low-poly motorcycle — Umar's yellow bike.
 * Forward is +Z. Wheel radius 0.36, wheelbase 1.5 (front axle z=+0.78,
 * rear axle z=-0.72). The fork group steers; wheel groups spin on X;
 * the whole group leans on Z (engine sets rotation order YXZ).
 */
export function createMotorcycle(): BikeRig {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  const body = new THREE.Group();
  group.add(body);
  const paint = new THREE.MeshStandardMaterial({ color: 0xffc400, emissive: 0x4a3000, emissiveIntensity: 0.45, roughness: 0.28, metalness: 0.35, flatShading: true });
  const paintDark = new THREE.MeshStandardMaterial({ color: 0xc78f04, roughness: 0.4, metalness: 0.3, flatShading: true });
  const black = new THREE.MeshStandardMaterial({ color: 0x17181d, roughness: 0.85, flatShading: true });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.95, flatShading: true });
  const leather = new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.9, flatShading: true });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc7d0da, roughness: 0.22, metalness: 0.9, flatShading: true });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.45, metalness: 0.8, flatShading: true });
  const orange = new THREE.MeshStandardMaterial({ color: 0xff8c1a, emissive: 0xcc5e00, emissiveIntensity: 0.7, roughness: 0.5 });
  const WHEEL_R = 0.36;

  const mkWheel = (width: number): THREE.Group => {
    const spin = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.095, 10, 26), rubber);
    tire.rotation.y = Math.PI / 2;
    tire.scale.x = width / 0.19;
    spin.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, width * 0.62, 18), steelDark);
    rim.rotation.z = Math.PI / 2;
    spin.add(rim);
    for (let i = 0; i < 5; i++) {
      const spoke = box(width * 0.7, 0.4, 0.055, chrome);
      spoke.rotation.x = (i / 5) * Math.PI;
      spin.add(spoke);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, width * 0.95, 12), chrome);
    hub.rotation.z = Math.PI / 2;
    spin.add(hub);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 18), chrome);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = width * 0.42;
    spin.add(disc);
    return spin;
  };

  // rear wheel + swingarm + chain
  const wheelRear = mkWheel(0.17);
  wheelRear.position.set(0, WHEEL_R, -0.72);
  body.add(wheelRear);
  for (const sx of [-1, 1]) {
    const arm = box(0.05, 0.09, 0.62, steelDark, 0.11 * sx, 0.38, -0.44);
    arm.rotation.x = 0.06;
    body.add(arm);
    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8), chrome);
    shock.position.set(0.14 * sx, 0.58, -0.62);
    shock.rotation.x = 0.5;
    body.add(shock);
  }
  const chain = box(0.03, 0.05, 0.66, black, -0.13, 0.36, -0.42);
  body.add(chain);
  // rear fender + tail
  for (let i = 0; i < 4; i++) {
    const a = 0.5 + i * 0.42; // arc over the top-rear of the wheel
    const seg = box(0.24, 0.035, 0.2, paintDark, 0, WHEEL_R + Math.sin(a) * 0.42, -0.72 - Math.cos(a) * 0.42 + 0.42 * 0);
    seg.position.z = -0.72 + Math.cos(a + Math.PI / 2) * 0.42;
    seg.rotation.x = a - Math.PI / 2 + Math.PI;
    body.add(seg);
  }

  // engine + frame
  const engineBlock = box(0.34, 0.34, 0.5, steelDark, 0, 0.42, -0.02);
  body.add(engineBlock);
  for (let i = 0; i < 4; i++) body.add(box(0.4, 0.035, 0.34, black, 0, 0.56 + i * 0.07, 0.1));
  const frameTube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.85, 8), paintDark);
  frameTube.position.set(0, 0.78, 0.18);
  frameTube.rotation.x = 1.15;
  body.add(frameTube);

  // fuel tank (teardrop), seat, tail cowl, side panels
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), paint);
  tank.scale.set(0.62, 0.52, 1.25);
  tank.position.set(0, 0.84, 0.1);
  tank.rotation.x = -0.08;
  body.add(tank);
  const tankCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12), chrome);
  tankCap.position.set(0, 1.01, 0.16);
  body.add(tankCap);
  const seat = box(0.34, 0.11, 0.66, leather, 0, 0.88, -0.42);
  seat.rotation.x = 0.05;
  body.add(seat);
  const tailCowl = box(0.3, 0.16, 0.34, paint, 0, 0.86, -0.78);
  tailCowl.rotation.x = 0.18;
  body.add(tailCowl);
  for (const sx of [-1, 1]) {
    const panel = box(0.05, 0.26, 0.52, paint, 0.2 * sx, 0.62, -0.3);
    panel.rotation.x = -0.1;
    body.add(panel);
    const peg = box(0.16, 0.04, 0.09, black, 0.27 * sx, 0.34, -0.08);
    body.add(peg);
  }
  const tailLens = new THREE.MeshStandardMaterial({ color: 0xff4438, emissive: 0xcc1a10, emissiveIntensity: 1.8, roughness: 0.4 });
  const tailLight = box(0.2, 0.09, 0.05, tailLens, 0, 0.8, -0.96);
  body.add(tailLight);
  const plate = box(0.26, 0.18, 0.02, new THREE.MeshStandardMaterial({ color: 0xf2f0e6, roughness: 0.6 }), 0, 0.62, -0.98);
  plate.rotation.x = 0.15;
  body.add(plate);
  for (const sx of [-1, 1]) {
    const ind = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), orange);
    ind.position.set(0.22 * sx, 0.78, -0.9);
    body.add(ind);
  }

  // exhaust: header pipe curving back to a chrome muffler (right side)
  const header = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.7, 10), chrome);
  header.position.set(0.17, 0.34, 0.05);
  header.rotation.x = Math.PI / 2 - 0.12;
  body.add(header);
  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.52, 14), chrome);
  muffler.position.set(0.2, 0.42, -0.62);
  muffler.rotation.x = Math.PI / 2 - 0.1;
  body.add(muffler);
  const mufflerTip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), black);
  mufflerTip.position.set(0.2, 0.45, -0.89);
  mufflerTip.rotation.x = Math.PI / 2 - 0.1;
  body.add(mufflerTip);

  // kickstand (left side, shown when parked)
  const kickstand = new THREE.Group();
  kickstand.position.set(-0.16, 0.36, -0.18);
  const standLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.52, 8), steelDark);
  standLeg.position.set(-0.13, -0.2, 0);
  standLeg.rotation.z = 0.55;
  const standFoot = box(0.14, 0.03, 0.09, steelDark, -0.27, -0.42, 0);
  kickstand.add(standLeg, standFoot);
  body.add(kickstand);

  // ---- steering assembly: fork, front wheel, bars, mirrors, headlight ----
  const fork = new THREE.Group();
  fork.position.set(0, 1.06, 0.52); // steering head
  fork.rotation.order = 'YXZ';
  const rake = 0.42; // fork angle from vertical
  const forkLen = 0.92;
  const axleLocal = new THREE.Vector3(0, -Math.cos(rake) * forkLen, Math.sin(rake) * forkLen);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, forkLen, 10), chrome);
    leg.position.set(0.09 * sx, axleLocal.y / 2, axleLocal.z / 2);
    leg.rotation.x = rake;
    fork.add(leg);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.42, 10), paintDark);
    lower.position.set(0.09 * sx, axleLocal.y * 0.78, axleLocal.z * 0.78);
    lower.rotation.x = rake;
    fork.add(lower);
  }
  const wheelFront = mkWheel(0.14);
  wheelFront.position.copy(axleLocal);
  fork.add(wheelFront);
  for (let i = 0; i < 4; i++) {
    const a = -0.55 + i * 0.42;
    const seg = box(0.22, 0.035, 0.2, paint,
      0,
      axleLocal.y + Math.cos(a) * 0.43,
      axleLocal.z + Math.sin(a) * 0.43);
    seg.rotation.x = -a;
    fork.add(seg);
  }
  const triple = box(0.3, 0.07, 0.16, steelDark, 0, 0.02, 0);
  fork.add(triple);
  // handlebar with grips, levers, mirrors, dash
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.66, 10), chrome);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.14, -0.04);
  fork.add(bar);
  for (const sx of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.15, 10), black);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(0.3 * sx, 0.14, -0.04);
    fork.add(grip);
    const lever = box(0.16, 0.015, 0.03, chrome, 0.26 * sx, 0.12, 0.05);
    lever.rotation.y = -0.3 * sx;
    fork.add(lever);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.3, 6), steelDark);
    stalk.position.set(0.27 * sx, 0.3, -0.05);
    stalk.rotation.z = -0.35 * sx;
    fork.add(stalk);
    const mirror = box(0.17, 0.11, 0.03, black, 0.33 * sx, 0.46, -0.06);
    mirror.rotation.y = 0.25 * sx;
    fork.add(mirror);
    const glass = box(0.15, 0.09, 0.012, chrome, 0.33 * sx, 0.46, -0.078);
    glass.rotation.y = 0.25 * sx;
    fork.add(glass);
    const indF = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), orange);
    indF.position.set(0.24 * sx, -0.08, 0.16);
    fork.add(indF);
  }
  const dash = box(0.2, 0.05, 0.14, black, 0, 0.17, 0.03);
  dash.rotation.x = -0.5;
  fork.add(dash);
  const dashScreen = box(0.16, 0.012, 0.1,
    new THREE.MeshStandardMaterial({ color: 0x0b2b33, emissive: 0x1b7f8c, emissiveIntensity: 1.4 }), 0, 0.195, 0.028);
  dashScreen.rotation.x = -0.5;
  fork.add(dashScreen);
  // windscreen
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.4, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.28, roughness: 0.15, metalness: 0.1, side: THREE.DoubleSide }),
  );
  screen.position.set(0, 0.3, 0.14);
  screen.rotation.x = -0.42;
  fork.add(screen);
  // headlight bucket + lens + real spotlight beam
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.09, 0.16, 16), black);
  bucket.rotation.x = Math.PI / 2;
  bucket.position.set(0, -0.06, 0.18);
  fork.add(bucket);
  const headlightLens = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffdf9e, emissiveIntensity: 2.6, roughness: 0.3 });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.105, 18), headlightLens);
  lens.position.set(0, -0.06, 0.265);
  fork.add(lens);
  const headlightGlow = glowSprite('#ffd9a0', 0.85);
  headlightGlow.material.opacity = 0.3;
  headlightGlow.position.set(0, -0.06, 0.32);
  fork.add(headlightGlow);
  const headlight = new THREE.SpotLight(0xffdf9e, 0, 34, 0.46, 0.55, 1.4);
  headlight.position.set(0, -0.06, 0.3);
  headlight.target.position.set(0, -0.85, 14);
  fork.add(headlight, headlight.target);
  body.add(fork);

  group.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  screen.castShadow = false;
  return { group, body, wheelFront, wheelRear, fork, kickstand, headlight, headlightLens, headlightGlow, tailLens, wheelRadius: WHEEL_R };
}

/** Back-compat: the old scooter is now the motorcycle. */
export const createScooter = createMotorcycle;

/** A billboard with a correctly-readable face on BOTH sides — a
 *  single DoubleSide plane shows mirrored text from behind. */
function doubleFacedBillboard(tex: THREE.Texture, w: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  front.position.z = 0.02;
  front.castShadow = true;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  back.position.z = -0.02;
  back.rotation.y = Math.PI;
  back.castShadow = true;
  g.add(front, back);
  return g;
}

export function buildWorld(scene: THREE.Scene): WorldRefs {
  const colliders: CircleCollider[] = [];
  const boxes: BoxCollider[] = [];
  const billboards: BillboardSpot[] = [];
  const dynamic: { update: (dt: number, t: number) => void }[] = [];

  // ---------- sky, lights, fog ----------
  const skyGeo = new THREE.SphereGeometry(420, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x1a0840) },
      mid: { value: new THREE.Color(0x6b2461) },
      hor: { value: new THREE.Color(0xff852f) },
    },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 hor;
      void main(){
        float h = normalize(vP).y;
        vec3 col = h > 0.28 ? mix(mid, top, smoothstep(0.28, 0.85, h)) : mix(hor, mid, smoothstep(-0.02, 0.28, h));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));
  scene.fog = new THREE.Fog(0x351b4d, 130, 380);

  const sun = new THREE.DirectionalLight(0xffb36b, 2.4);
  sun.position.set(-90, 62, -30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -110;
  sun.shadow.camera.right = 110;
  sun.shadow.camera.top = 110;
  sun.shadow.camera.bottom = -110;
  sun.shadow.camera.far = 320;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  const hemi = new THREE.HemisphereLight(0x8a5aa8, 0x1c1026, 0.98);
  scene.add(hemi);
  const sunBall = glowSprite('#ff9a4a', 90);
  sunBall.position.set(-330, 52, -110);
  scene.add(sunBall);

  // ---------- ground & streets ----------
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(280, 280),
    new THREE.MeshStandardMaterial({ color: 0x2b1d3d, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const plateMat = new THREE.MeshStandardMaterial({ color: 0x392a52, roughness: 1 });
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb36b, emissiveIntensity: 0.35, roughness: 0.8 });
  // street dashes along street centers
  const streetLines = [-90, -54, -18, 18, 54, 90];
  for (const s of streetLines) {
    for (let p = -104; p <= 104; p += 9) {
      if (Math.abs(p) < 8) continue;
      const d1 = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 3.4), dashMat);
      d1.rotation.x = -Math.PI / 2;
      d1.position.set(s, 0.02, p);
      scene.add(d1);
      if (s < 80) {
        const d2 = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.22), dashMat);
        d2.rotation.x = -Math.PI / 2;
        d2.position.set(p, 0.02, s);
        scene.add(d2);
      }
    }
  }

  // ---------- river & bridges ----------
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(280, 26),
    new THREE.MeshStandardMaterial({ map: waterTexture(), roughness: 0.35, metalness: 0.4 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.05, 90);
  scene.add(water);
  const waterTex = water.material.map as THREE.Texture;
  dynamic.push({ update: (dt) => { waterTex.offset.x += dt * 0.008; waterTex.offset.y += dt * 0.002; } });
  boxes.push({ minX: -140, maxX: -38, minZ: 76, maxZ: 104 });
  boxes.push({ minX: -22, maxX: 27, minZ: 76, maxZ: 104 });
  boxes.push({ minX: 43, maxX: 140, minZ: 76, maxZ: 104 });
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x4a3566, roughness: 0.9, flatShading: true });
  for (const bx of [-30, 35]) {
    const deck = box(15, 0.24, 34, bridgeMat, bx, -0.08, 90);
    deck.receiveShadow = true;
    scene.add(deck);
    for (const side of [-7.2, 7.2]) {
      const rail = box(0.35, 0.8, 34, STEEL, bx + side, 0.45, 90);
      scene.add(rail);
    }
  }

  // ---------- buildings on blocks ----------
  const facades = [
    buildingTexture('#33244d', 0.5, 3),
    buildingTexture('#2c2044', 0.62, 11),
    buildingTexture('#3a2854', 0.42, 23),
    buildingTexture('#2a1e40', 0.55, 37),
  ];
  const skip = new Set(['0,-36', '0,-72', '-36,72', '0,72', '36,72', '-72,72', '72,72', '36,36', '0,0', '-72,-36']);
  const blockCenters = [-72, -36, 0, 36, 72];
  for (const bx of blockCenters) {
    for (const bz of blockCenters) {
      if (skip.has(`${bx},${bz}`)) continue;
      const plate = box(27, 0.14, 27, plateMat, bx, 0.07, bz);
      plate.receiveShadow = true;
      scene.add(plate);
      const n = 2 + Math.floor(rnd() * 2);
      const spots: [number, number][] = n === 2 ? [[-6.5, -6.5], [6.5, 6.5]] : [[-6.5, -6], [6.5, -5], [0, 6.5]];
      for (const [ox, oz] of spots) {
        const w = 8 + rnd() * 3.5;
        const d = 8 + rnd() * 3.5;
        const hgt = 9 + rnd() * rnd() * 22;
        const tex = facades[Math.floor(rnd() * facades.length)];
        const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), mat);
        b.position.set(bx + ox, hgt / 2 + 0.1, bz + oz);
        b.castShadow = true;
        b.receiveShadow = true;
        scene.add(b);
        const roof = box(w * 0.5, 1 + rnd() * 1.4, d * 0.5, STEEL, bx + ox, hgt + 0.6, bz + oz);
        scene.add(roof);
        colliders.push({ x: bx + ox, z: bz + oz, r: Math.max(w, d) * 0.64 });
      }
    }
  }

  // ---------- trees & lamps ----------
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 1, flatShading: true });
  const leafM = new THREE.MeshStandardMaterial({ color: 0x2e5d3a, roughness: 1, flatShading: true });
  const leafM2 = new THREE.MeshStandardMaterial({ color: 0x7a4a2e, roughness: 1, flatShading: true });
  const addTree = (x: number, z: number) => {
    const gTree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.4, 6), trunkM);
    trunk.position.y = 0.7;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.8, 7), rnd() > 0.5 ? leafM : leafM2);
    crown.position.y = 2.7;
    crown.castShadow = true;
    gTree.add(trunk, crown);
    gTree.position.set(x, 0, z);
    scene.add(gTree);
    colliders.push({ x, z, r: 0.5 });
  };
  const lampPoleM = STEEL;
  const lampHeadMats: THREE.MeshStandardMaterial[] = [];
  const lampGlows: THREE.Sprite[] = [];
  const addLamp = (x: number, z: number) => {
    const gLamp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.4, 6), lampPoleM);
    pole.position.y = 2.2;
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffe9bb, emissive: 0xffc478, emissiveIntensity: 2.4 });
    lampHeadMats.push(headMat);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), headMat);
    head.position.y = 4.45;
    const glow = glowSprite('#ffc478', 2.4);
    lampGlows.push(glow);
    glow.position.y = 4.45;
    gLamp.add(pole, head, glow);
    gLamp.position.set(x, 0, z);
    scene.add(gLamp);
  };
  for (const sx of streetLines) {
    for (const sz of [-90, -54, -18, 18, 54]) {
      addLamp(sx + 6.4, sz + 6.4);
      if (rnd() > 0.4) addTree(sx - 6.6, sz - 6.2);
    }
  }

  // ---------- spawn plaza + welcome arch ----------
  const pillarM = new THREE.MeshStandardMaterial({ color: 0x3a2854, roughness: 0.85, flatShading: true });
  const spawnPlate = box(27, 0.14, 27, new THREE.MeshStandardMaterial({ color: 0x413061, roughness: 1 }), 0, 0.07, 0);
  spawnPlate.receiveShadow = true;
  scene.add(spawnPlate);
  const arch = new THREE.Group();
  for (const sx of [-4.4, 4.4]) {
    const p = box(0.9, 6.4, 0.9, pillarM, sx, 3.2, 0);
    p.castShadow = true;
    arch.add(p);
    colliders.push({ x: sx, z: -2, r: 0.75 });
  }
  const beam = box(10.6, 1.1, 1.1, GOLD, 0, 6.6, 0);
  beam.castShadow = true;
  arch.add(beam);
  const archLabel = labelSprite("UMAR'S WORLD", '#ffd9a0');
  archLabel.position.set(0, 8.3, 0);
  arch.add(archLabel);
  arch.position.set(0, 0, -2);
  scene.add(arch);
  addLamp(-7.5, 9);
  addLamp(7.5, 9);
  const spawnLight = new THREE.PointLight(0xffc478, 200, 30, 1.8);
  spawnLight.position.set(0, 5, 4);
  scene.add(spawnLight);

  // ---------- stat obelisks on the spawn plaza ----------
  const statPositions: [number, number][] = [[-10.5, -10.5], [10.5, -10.5], [-10.5, 10.5], [10.5, 10.5]];
  STATS.forEach((s, i) => {
    const [ox, oz] = statPositions[i];
    const ob = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 3.6, 1.6),
      new THREE.MeshStandardMaterial({ map: statTexture(s.value, s.label), roughness: 0.8 }),
    );
    ob.position.set(ox, 1.8, oz);
    ob.castShadow = true;
    scene.add(ob);
    const capOb = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.9, 4), GOLD);
    capOb.position.set(ox, 4.05, oz);
    capOb.rotation.y = Math.PI / 4;
    scene.add(capOb);
    colliders.push({ x: ox, z: oz, r: 1 });
  });

  // ---------- street detail: zebra crossings + benches ----------
  const zebraM = new THREE.MeshStandardMaterial({ color: 0xd9d4e8, roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    scene.add(box(0.7, 0.03, 3, zebraM, -3.9 + i * 1.55, 0.03, 13.5));
    const zb = box(3, 0.03, 0.7, zebraM, 41, 0.03, -25.5 + i * 1.55);
    scene.add(zb);
  }
  const benchM = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 });
  const addBench = (x: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.6), benchM);
    seat.position.y = 0.55;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 0.1), benchM);
    back.position.set(0, 0.95, -0.28);
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.5), STEEL);
    leg1.position.set(-0.9, 0.27, 0);
    const leg2 = leg1.clone();
    leg2.position.x = 0.9;
    g.add(seat, back, leg1, leg2);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
    colliders.push({ x, z, r: 0.8 });
  };
  addBench(-8, 14.5, 0.4);
  addBench(8, 14.5, -0.4);
  addBench(50, -0.5, Math.PI / 2);
  addBench(57, -35.5, -Math.PI / 2);
  addBench(-47, -11, Math.PI / 2);

  // ---------- Eiffel tower ----------
  const tower = new THREE.Group();
  tower.position.set(0, 0, -62);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(23, 36), new THREE.MeshStandardMaterial({ color: 0x3d2c55, roughness: 1 }));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.04, -62);
  plaza.receiveShadow = true;
  scene.add(plaza);
  // Tapered lattice legs: beams between shrinking corner squares give the
  // tower its curved, Eiffel-like sweep.
  const beamBetween = (a: THREE.Vector3, b: THREE.Vector3, thick: number, mat: THREE.Material) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.BoxGeometry(thick, len, thick), mat);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true;
    tower.add(m);
    return m;
  };
  const corner = (half: number, y: number, sx: number, sz: number) => new THREE.Vector3(half * sx, y, half * sz);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      beamBetween(corner(7.6, 0, sx, sz), corner(4.4, 18, sx, sz), 1.2, STEEL);
      beamBetween(corner(4.4, 18, sx, sz), corner(2.3, 30, sx, sz), 0.8, STEEL);
      beamBetween(corner(2.3, 30, sx, sz), new THREE.Vector3(0, 38.5, 0), 0.38, STEEL);
      colliders.push({ x: 7.6 * sx, z: -62 + 7.6 * sz, r: 1.8 });
    }
  }
  // X-braces on all four faces, both tiers
  for (const face of [0, 1, 2, 3]) {
    const rot = (v: THREE.Vector3) => {
      for (let i = 0; i < face; i++) {
        const x = v.x;
        v.x = -v.z;
        v.z = x;
      }
      return v;
    };
    beamBetween(rot(corner(7.6, 1.5, -1, 1)), rot(corner(4.4, 16.5, 1, 1)), 0.3, STEEL);
    beamBetween(rot(corner(7.6, 1.5, 1, 1)), rot(corner(4.4, 16.5, -1, 1)), 0.3, STEEL);
    beamBetween(rot(corner(4.4, 19.5, -1, 1)), rot(corner(2.3, 28.5, 1, 1)), 0.22, STEEL);
    beamBetween(rot(corner(4.4, 19.5, 1, 1)), rot(corner(2.3, 28.5, -1, 1)), 0.22, STEEL);
  }
  const plat1 = box(11.5, 1, 11.5, STEEL, 0, 18.2, 0);
  plat1.castShadow = true;
  tower.add(plat1);
  tower.add(box(12.2, 0.32, 12.2, GOLD, 0, 18.85, 0));
  const plat2 = box(6.8, 0.9, 6.8, STEEL, 0, 30.2, 0);
  plat2.castShadow = true;
  tower.add(plat2);
  tower.add(box(7.4, 0.28, 7.4, GOLD, 0, 30.8, 0));
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.55, 6.5, 6), STEEL);
  spire.position.set(0, 41, 0);
  spire.castShadow = true;
  tower.add(spire);
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xffc478, emissive: 0xff9a4a, emissiveIntensity: 3 }),
  );
  beacon.position.set(0, 44.6, 0);
  tower.add(beacon);
  const beaconGlow = glowSprite('#ff9a4a', 7);
  beaconGlow.position.copy(beacon.position);
  tower.add(beaconGlow);
  const towerLight = new THREE.PointLight(0xff9a4a, 900, 90, 1.8);
  towerLight.position.set(0, 40, -62);
  scene.add(towerLight);
  const towerLabel = labelSprite('THE TOWER · LIFT TO THE CLOUDS', '#ffd9a0');
  towerLabel.position.set(0, 23, 14);
  tower.add(towerLabel);
  scene.add(tower);
  dynamic.push({
    update: (_dt, t) => {
      const s = 6.4 + Math.sin(t * 2.2) * 1.1;
      beaconGlow.scale.set(s, s, 1);
    },
  });

  // ---------- lift platform + cloud deck ----------
  const liftPlatform = new THREE.Group();
  const liftDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 0.35, 20), GOLD);
  liftDisc.castShadow = true;
  liftPlatform.add(liftDisc);
  const liftPost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), STEEL);
  liftPost.position.set(1.6, 0.7, 0);
  liftPlatform.add(liftPost);
  const liftButton = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x7dff9a, emissive: 0x22cc55, emissiveIntensity: 2 }),
  );
  liftButton.position.set(1.6, 1.32, 0);
  liftPlatform.add(liftButton);
  const liftBasePos = new THREE.Vector3(0, 0.18, -46);
  liftPlatform.position.copy(liftBasePos);
  scene.add(liftPlatform);
  const guideRail = box(0.18, 37, 0.18, STEEL, 2.6, 18.5, -46);
  scene.add(guideRail);

  const deckY = 37;
  const deckCenter = new THREE.Vector3(0, deckY, -46);
  const deck = new THREE.Group();
  // Floor is a ring: the lift platform docks through the centre hole.
  const deckFloor = new THREE.Mesh(
    new THREE.RingGeometry(2.32, 8.6, 28),
    new THREE.MeshStandardMaterial({ color: 0x4a3566, roughness: 0.9, flatShading: true, side: THREE.DoubleSide }),
  );
  deckFloor.rotation.x = -Math.PI / 2;
  deckFloor.position.y = 0.4;
  deckFloor.receiveShadow = true;
  deck.add(deckFloor);
  const deckUnder = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 4.6, 1.1, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x5a3d75, roughness: 0.95, flatShading: true, side: THREE.DoubleSide }));
  deckUnder.position.y = -0.15;
  deck.add(deckUnder);
  // A bank of clouds hugs the deck so from the ground it reads as a
  // gallery floating in clouds, not a bare disc.
  const deckCloudMat = new THREE.MeshStandardMaterial({ color: 0xffe8dd, roughness: 1, flatShading: true, transparent: true, opacity: 0.95 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.35;
    const r = 7.6 + (i % 3) * 1.6;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(2.4 + (i % 4) * 0.7, 10, 8), deckCloudMat);
    puff.position.set(Math.cos(a) * r, -0.9 + (i % 3) * 0.5, Math.sin(a) * r);
    puff.scale.y = 0.55;
    deck.add(puff);
  }
  const deckCloudCore = new THREE.Mesh(new THREE.SphereGeometry(3.4, 10, 8), deckCloudMat);
  deckCloudCore.position.set(0, -1.6, 0);
  deckCloudCore.scale.y = 0.5;
  deck.add(deckCloudCore);
  const deckRim = new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.14, 8, 32), GOLD);
  deckRim.rotation.x = Math.PI / 2;
  deckRim.position.y = 0.55;
  deck.add(deckRim);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6), STEEL);
    post.position.set(Math.cos(a) * 8.6, 0.9, Math.sin(a) * 8.6);
    deck.add(post);
  }
  const beamToTower = box(0.5, 0.5, 17, STEEL, 0, -0.2, -8.5);
  deck.add(beamToTower);
  PROJECTS.forEach((p, i) => {
    const a = (i / PROJECTS.length) * Math.PI * 2 + 0.5;
    const bx = Math.cos(a) * 7.1;
    const bz = Math.sin(a) * 7.1;
    const bb = doubleFacedBillboard(billboardTexture(p), 4.6, 3.05);
    bb.position.set(bx, 2.6, bz);
    bb.lookAt(0, 2.6, 0);
    deck.add(bb);
    const postB = box(0.16, 1.4, 0.16, STEEL, bx, 0.7, bz);
    deck.add(postB);
    billboards.push({ x: deckCenter.x + bx, z: deckCenter.z + bz, level: deckY + 0.4, index: i });
  });
  const deckLabel = labelSprite('CLOUD GALLERY', '#ffd9a0');
  deckLabel.position.set(0, 5.6, 0);
  deck.add(deckLabel);
  deck.position.copy(deckCenter);
  scene.add(deck);

  // ---------- fountain / About plaza ----------
  const fountain = new THREE.Group();
  fountain.position.set(-54, 0, -18);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.9, 0.7, 18), new THREE.MeshStandardMaterial({ color: 0x51406e, roughness: 0.9, flatShading: true }));
  basin.position.y = 0.35;
  const fWater = new THREE.Mesh(new THREE.CircleGeometry(3.3, 18), new THREE.MeshStandardMaterial({ color: 0x2e6b8a, roughness: 0.25, metalness: 0.3 }));
  fWater.rotation.x = -Math.PI / 2;
  fWater.position.y = 0.72;
  const fSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 2.2, 8), STEEL);
  fSpire.position.y = 1.6;
  const fTop = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), GOLD);
  fTop.position.y = 2.9;
  fountain.add(basin, fWater, fSpire, fTop);
  fountain.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  scene.add(fountain);
  colliders.push({ x: -54, z: -18, r: 4.1 });
  const fLight = new THREE.PointLight(0xffc478, 260, 34, 1.8);
  fLight.position.set(-54, 5, -18);
  scene.add(fLight);
  const aboutLabel = labelSprite('ABOUT PLAZA', '#ffd9a0');
  aboutLabel.position.set(-54, 6.4, -18);
  scene.add(aboutLabel);
  addTree(-63, -26);
  addTree(-45, -26);
  addTree(-63, -9);
  addTree(-45, -9);

  // ---------- Projects plaza: a two-row gallery walk ----------
  // Two parallel rows of billboards face a central walkway, so every
  // board is fully visible from the walk — no arc crowding.
  const projLabel = labelSprite('PROJECTS PLAZA', '#ffd9a0');
  projLabel.position.set(53.5, 8.5, -18);
  scene.add(projLabel);
  const plazaPlate = box(26, 0.14, 40, plateMat, 53.5, 0.07, -18);
  plazaPlate.receiveShadow = true;
  scene.add(plazaPlate);
  PROJECTS.forEach((p, i) => {
    const row = i < 3 ? 0 : 1; // 0 = east row facing west, 1 = west row facing east
    const k = i % 3;
    const bx = row === 0 ? 58 : 49;
    const bz = -29 + k * 11;
    const bb = doubleFacedBillboard(billboardTexture(p), 5.4, 3.6);
    bb.position.set(bx, 3.1, bz);
    bb.lookAt(53.5, 3.1, bz);
    scene.add(bb);
    const post = box(0.2, 1.6, 0.2, STEEL, bx, 0.8, bz);
    scene.add(post);
    colliders.push({ x: bx, z: bz, r: 0.7 });
    billboards.push({ x: bx, z: bz, level: 0, index: i });
    // podium base + a soft halo in the project's own colour
    scene.add(box(6, 0.35, 1.4, STEEL, bx, 0.18, bz));
    const halo = glowSprite(p.gradient[1], 9);
    halo.position.set(bx, 3.2, bz);
    halo.scale.set(9.5, 6.5, 1);
    halo.material.opacity = 0.32;
    scene.add(halo);
  });
  addLamp(53.5, -35);
  addLamp(53.5, -1);
  // carpet path down the walkway + festoon string lights overhead
  const carpet = box(3.2, 0.05, 36, new THREE.MeshStandardMaterial({ color: 0x5e2149, roughness: 1 }), 53.5, 0.17, -18);
  carpet.receiveShadow = true;
  scene.add(carpet);
  const bulbM = new THREE.MeshStandardMaterial({ color: 0xffca7a, emissive: 0xff9d45, emissiveIntensity: 2.4 });
  const bulbGeo = new THREE.SphereGeometry(0.14, 8, 6);
  for (const fx of [50.6, 56.4]) {
    for (let i = 0; i <= 14; i++) {
      const fz = -34 + i * (32 / 14);
      const sag = Math.sin((i / 14) * Math.PI * 7) * 0.22;
      const bulb = new THREE.Mesh(bulbGeo, bulbM);
      bulb.position.set(fx, 4.55 - sag, fz);
      scene.add(bulb);
    }
  }
  const plazaLight = new THREE.PointLight(0xffb36b, 160, 26, 1.8);
  plazaLight.position.set(53.5, 4.5, -18);
  scene.add(plazaLight);

  // ---------- Skills district ----------
  const skillsPlate = box(27, 0.16, 27, new THREE.MeshStandardMaterial({ color: 0x2c2145, roughness: 1 }), 36, 0.08, 36);
  skillsPlate.receiveShadow = true;
  scene.add(skillsPlate);
  SKILL_GROUPS.forEach((g, i) => {
    const px = 36 + (i % 2 === 0 ? -6.5 : 6.5);
    const pz = 36 + (i < 2 ? -6.5 : 6.5);
    const pillar = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 6.4, 3.4),
      new THREE.MeshStandardMaterial({ map: skillPillarTexture(g.title, g.skills), roughness: 0.85 }),
    );
    pillar.position.set(px, 3.2, pz);
    pillar.castShadow = true;
    scene.add(pillar);
    const cap = box(3.8, 0.4, 3.8, GOLD, px, 6.6, pz);
    scene.add(cap);
    colliders.push({ x: px, z: pz, r: 2.6 });
  });
  const skillsLabel = labelSprite('SKILLS DISTRICT', '#ffd9a0');
  skillsLabel.position.set(36, 9.6, 36);
  scene.add(skillsLabel);

  // ---------- Experience district (block -72,-36) ----------
  const expPlate = box(27, 0.14, 27, plateMat, -72, 0.07, -36);
  expPlate.receiveShadow = true;
  scene.add(expPlate);
  // Riphah University — wide block with columns and a name board
  const uni = new THREE.Mesh(
    new THREE.BoxGeometry(14, 7, 8),
    new THREE.MeshStandardMaterial({ map: buildingTexture('#3a2a55', 0.4, 51), roughness: 0.9 }),
  );
  uni.position.set(-79, 3.6, -43);
  uni.castShadow = true;
  scene.add(uni);
  scene.add(box(15, 0.5, 9, GOLD, -79, 7.35, -43));
  for (let i = 0; i < 5; i++) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 5.6, 8), new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.8, flatShading: true }));
    col.position.set(-84.4 + i * 2.7, 2.8, -38.4);
    col.castShadow = true;
    scene.add(col);
  }
  const uniSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 2.6),
    new THREE.MeshStandardMaterial({ map: boardTexture('RIPHAH INTERNATIONAL UNIVERSITY', ['Sahiwal · Software Engineering'], '#ffd9a0', 1024, 232), roughness: 0.85 }),
  );
  uniSign.position.set(-79, 5.6, -38.85);
  scene.add(uniSign);
  colliders.push({ x: -79, z: -43, r: 7.6 });
  // Artistic Milliners — office tower with its own sign
  const mill = new THREE.Mesh(
    new THREE.BoxGeometry(7, 13, 7),
    new THREE.MeshStandardMaterial({ map: buildingTexture('#2c2044', 0.6, 67), roughness: 0.9 }),
  );
  mill.position.set(-63, 6.6, -27);
  mill.castShadow = true;
  scene.add(mill);
  scene.add(box(7.8, 0.5, 7.8, GOLD, -63, 13.35, -27));
  const millSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 2.2),
    new THREE.MeshStandardMaterial({ map: boardTexture('ARTISTIC MILLINERS', ['IT Department · Internship'], '#ffd9a0', 1024, 352), roughness: 0.85 }),
  );
  millSign.position.set(-63, 10.6, -23.4);
  scene.add(millSign);
  colliders.push({ x: -63, z: -27, r: 5.2 });
  // Two pavilions: NeighborMart HQ + RC3
  const pavilions: { x: number; z: number; title: string; lines: string[] }[] = [
    { x: -79, z: -26, title: 'NEIGHBORMART HQ', lines: ['Independent Product Developer', 'Designed, built & shipped solo', 'Live in production'] },
    { x: -64, z: -45, title: 'RC3 HACKATHON', lines: ['Riphah Computing Challenge Cup', 'Lahore · November 2026', 'HomeSplit built in 5 hours'] },
  ];
  for (const pv of pavilions) {
    const board = doubleFacedBillboard(boardTexture(pv.title, pv.lines), 5, 3.1);
    board.position.set(pv.x, 2.9, pv.z);
    board.lookAt(-72, 2.9, -36);
    scene.add(board);
    scene.add(box(0.18, 1.6, 0.18, STEEL, pv.x, 0.8, pv.z));
    colliders.push({ x: pv.x, z: pv.z, r: 0.6 });
  }
  const expLabel = labelSprite('EXPERIENCE DISTRICT', '#ffd9a0');
  expLabel.position.set(-72, 11, -36);
  scene.add(expLabel);
  addTree(-85, -24);
  addTree(-58, -47);

  // ---------- Contact gate ----------
  const gate = new THREE.Group();
  gate.position.set(-18, 0, 54);
  for (const sx of [-3.6, 3.6]) {
    const p = box(0.8, 5.6, 0.8, pillarM, sx, 2.8, 0);
    p.castShadow = true;
    gate.add(p);
    colliders.push({ x: -18 + sx, z: 54, r: 0.7 });
  }
  const gBeam = box(8.6, 0.9, 0.9, GOLD, 0, 5.9, 0);
  gate.add(gBeam);
  const gateLabel = labelSprite('CONTACT GATE', '#ffd9a0');
  gateLabel.position.set(0, 7.6, 0);
  gate.add(gateLabel);
  scene.add(gate);

  // ---------- Journey signs along the tower avenue ----------
  JOURNEY.forEach((j, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const jx = side * 5.6;
    const jz = -19 - i * 6.3;
    const sign = doubleFacedBillboard(boardTexture(j.year, [j.text], '#ffd9a0', 512, 320), 3.6, 2.25);
    sign.position.set(jx, 2.2, jz);
    sign.rotation.y = side * -0.38;
    scene.add(sign);
    scene.add(box(0.16, 1.4, 0.16, STEEL, jx, 0.7, jz));
    colliders.push({ x: jx, z: jz, r: 0.45 });
  });

  // ---------- Ferris wheel ----------
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(-58, 0, 114);
  const wheelSpin = new THREE.Group();
  wheelSpin.position.set(0, 12.5, 0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(10.5, 0.28, 10, 40), GOLD);
  wheelSpin.add(rim);
  const rim2 = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.18, 8, 32), STEEL);
  wheelSpin.add(rim2);
  const cabins: THREE.Group[] = [];
  const cabinColors = [0xff6b9d, 0xffd166, 0x7fb069, 0x6ec3df, 0xff9478, 0xb388ff, 0xff6b9d, 0xffd166];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 10.5, 6), STEEL);
    spoke.position.set(Math.cos(a) * 5.25, Math.sin(a) * 5.25, 0);
    spoke.rotation.z = a - Math.PI / 2;
    wheelSpin.add(spoke);
    const cabin = new THREE.Group();
    cabin.position.set(Math.cos(a) * 10.5, Math.sin(a) * 10.5, 0);
    const cabBox = box(1.7, 1.5, 1.5, new THREE.MeshStandardMaterial({ color: cabinColors[i], roughness: 0.6, flatShading: true, emissive: cabinColors[i], emissiveIntensity: 0.25 }), 0, -1.15, 0);
    cabBox.castShadow = true;
    cabin.add(cabBox);
    const hanger = box(0.12, 0.6, 0.12, STEEL, 0, -0.25, 0);
    cabin.add(hanger);
    wheelSpin.add(cabin);
    cabins.push(cabin);
  }
  wheelGroup.add(wheelSpin);
  for (const sx of [-1, 1]) {
    const support = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 13.5, 8), STEEL);
    support.position.set(4.4 * sx, 6.2, 0);
    support.rotation.z = 0.34 * sx;
    wheelGroup.add(support);
    colliders.push({ x: -58 + 4.4 * sx, z: 114, r: 0.9 });
  }
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 10), GOLD);
  hub.position.set(0, 12.5, 0);
  wheelGroup.add(hub);
  const wheelGlow = glowSprite('#ff6b9d', 16);
  wheelGlow.position.set(0, 12.5, 1);
  wheelGroup.add(wheelGlow);
  const wheelLight = new THREE.PointLight(0xff6b9d, 500, 55, 1.8);
  wheelLight.position.set(-58, 13, 110);
  scene.add(wheelLight);
  const wheelLabel = labelSprite('THE BIG WHEEL', '#ffb3cd');
  wheelLabel.position.set(-58, 27, 114);
  scene.add(wheelLabel);
  scene.add(wheelGroup);
  dynamic.push({
    update: (dt, t) => {
      wheelSpin.rotation.z = t * 0.07;
      for (const cab of cabins) cab.rotation.z = -t * 0.07;
      void dt;
    },
  });

  // ---------- clouds ----------
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffe8dd, roughness: 1, flatShading: true, transparent: true, opacity: 0.92 });
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 16; i++) {
    const gCloud = new THREE.Group();
    const puffs = 3 + Math.floor(rnd() * 3);
    for (let j = 0; j < puffs; j++) {
      const r = 2 + rnd() * 3.4;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      puff.position.set(j * 2.6 - puffs * 1.3, rnd() * 0.8, rnd() * 2 - 1);
      puff.scale.y = 0.55;
      gCloud.add(puff);
    }
    gCloud.position.set(-150 + rnd() * 300, 33 + rnd() * 16, -140 + rnd() * 280);
    scene.add(gCloud);
    clouds.push(gCloud);
  }
  dynamic.push({
    update: (dt) => {
      for (const cl of clouds) {
        cl.position.x += dt * 0.55;
        if (cl.position.x > 170) cl.position.x = -170;
      }
    },
  });


  // ---------- collectible gold stars ----------
  const coins: CoinSpot[] = [];
  const coinMat = new THREE.MeshStandardMaterial({ color: 0xffc93c, emissive: 0xd99a2b, emissiveIntensity: 0.85, roughness: 0.3, metalness: 0.7, flatShading: true });
  const coinSpots: [number, number][] = [
    [0, 8], [0, -14], [0, -30], [18, 0], [-18, 0], [18, -36], [-18, -36],
    [36, 0], [-36, 0], [54, -18], [53.5, -6], [-54, -10], [36, 24], [36, 48],
    [-18, 46], [-30, 90], [35, 90], [-58, 104], [72, 36], [-72, 18],
    [90, -18], [-90, -54], [54, 54], [0, 62],
  ];
  for (const [cx2, cz2] of coinSpots) {
    const gCoin = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.1, 20), coinMat);
    disc.rotation.x = Math.PI / 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), coinMat);
    star.scale.z = 0.45;
    const glow = glowSprite('#ffd166', 2.1);
    glow.material.opacity = 0.55;
    gCoin.add(disc, star, glow);
    gCoin.position.set(cx2, 1.15, cz2);
    scene.add(gCoin);
    coins.push({ group: gCoin, x: cx2, z: cz2, taken: false });
  }
  dynamic.push({
    update: (_dt, t) => {
      coins.forEach((c, i) => {
        if (c.taken) return;
        c.group.rotation.y = t * 2.2 + i;
        c.group.position.y = 1.15 + Math.sin(t * 2.4 + i * 1.3) * 0.16;
      });
    },
  });

  // ---------- NPC traffic: cars on street loops ----------
  interface NpcCar { group: THREE.Group; wheels: THREE.Group[]; path: [number, number][]; seg: number; t: number; speed: number }
  const npcCars: NpcCar[] = [];
  const carColors = [0xc94f4f, 0x4f7fc9, 0xe8e4da, 0x3f9e6b, 0x8a5fc9, 0xd97b2b];
  const mkCar = (color: number) => {
    const g = new THREE.Group();
    const paintM = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.4, flatShading: true });
    const glassM = new THREE.MeshStandardMaterial({ color: 0x18222e, roughness: 0.2, metalness: 0.6, flatShading: true });
    const bodyC = box(1.8, 0.55, 4.1, paintM, 0, 0.55, 0);
    const cabin = box(1.6, 0.55, 2.1, glassM, 0, 1.08, -0.15);
    const roofC = box(1.66, 0.08, 2.2, paintM, 0, 1.4, -0.15);
    g.add(bodyC, cabin, roofC);
    const wheels: THREE.Group[] = [];
    for (const [wx, wz] of [[-0.82, 1.35], [0.82, 1.35], [-0.82, -1.35], [0.82, -1.35]] as [number, number][]) {
      const w = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14), new THREE.MeshStandardMaterial({ color: 0x141519, roughness: 0.95 }));
      tire.rotation.z = Math.PI / 2;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 10), new THREE.MeshStandardMaterial({ color: 0xb9c2cc, roughness: 0.35, metalness: 0.8 }));
      hub.rotation.z = Math.PI / 2;
      w.add(tire, hub);
      w.position.set(wx, 0.36, wz);
      g.add(w);
      wheels.push(w);
    }
    const lampM = new THREE.MeshStandardMaterial({ color: 0xfff3c9, emissive: 0xffd9a0, emissiveIntensity: 2 });
    for (const sx of [-0.6, 0.6]) {
      const hl = box(0.34, 0.14, 0.06, lampM, sx, 0.62, 2.06);
      g.add(hl);
      const tl = box(0.34, 0.12, 0.06, new THREE.MeshStandardMaterial({ color: 0xff4438, emissive: 0xcc1a10, emissiveIntensity: 1.4 }), sx, 0.66, -2.06);
      g.add(tl);
    }
    g.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
    return { group: g, wheels };
  };
  const carLoops: [number, number][][] = [
    [[20.5, -70], [20.5, 66], [15.5, 66], [15.5, -70]],
    [[-15.5, -70], [-15.5, 66], [-20.5, 66], [-20.5, -70]],
    [[56.5, -70], [56.5, 66], [51.5, 66], [51.5, -70]],
    [[-70, 20.5], [70, 20.5], [70, 15.5], [-70, 15.5]],
    [[70, -15.5], [-70, -15.5], [-70, -20.5], [70, -20.5]],
    [[-51.5, 66], [-51.5, -70], [-56.5, -70], [-56.5, 66]],
  ];
  carLoops.forEach((path, i) => {
    const { group, wheels } = mkCar(carColors[i % carColors.length]);
    scene.add(group);
    npcCars.push({ group, wheels, path, seg: i % 4, t: (i * 0.37) % 1, speed: 7.5 + (i % 3) * 1.6 });
  });
  dynamic.push({
    update: (dt) => {
      for (const car of npcCars) {
        const a = car.path[car.seg];
        const b = car.path[(car.seg + 1) % car.path.length];
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
        car.t += (car.speed * dt) / segLen;
        if (car.t >= 1) {
          car.t = 0;
          car.seg = (car.seg + 1) % car.path.length;
        }
        const a2 = car.path[car.seg];
        const b2 = car.path[(car.seg + 1) % car.path.length];
        const x = a2[0] + (b2[0] - a2[0]) * car.t;
        const z = a2[1] + (b2[1] - a2[1]) * car.t;
        car.group.position.set(x, 0, z);
        const targetYaw = Math.atan2(b2[0] - a2[0], b2[1] - a2[1]);
        let diff = targetYaw - car.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        car.group.rotation.y += diff * Math.min(1, dt * 3.2);
        for (const w of car.wheels) w.rotation.x += (car.speed * dt) / 0.36;
      }
    },
  });

  // ---------- NPC pedestrians on the plazas ----------
  interface Ped { group: THREE.Group; legL: THREE.Mesh; legR: THREE.Mesh; cx: number; cz: number; r: number; a: number; speed: number; phase: number }
  const peds: Ped[] = [];
  const pedColors = [0x4f7fc9, 0xc94f7f, 0x3f9e6b, 0xe8e4da, 0xd97b2b, 0x8a5fc9, 0x2b8a8f, 0xc9b44f];
  const pedSpots: [number, number, number][] = [
    [0, 2, 9], [-54, -18, 7.5], [53.5, -18, 6], [36, 36, 9], [0, -52, 8],
    [-18, 48, 6], [18, 18, 5], [-36, 36, 8],
  ];
  pedSpots.forEach(([cx3, cz3, r], i) => {
    const g = new THREE.Group();
    const shirtM = new THREE.MeshStandardMaterial({ color: pedColors[i % pedColors.length], roughness: 0.85, flatShading: true });
    const skinM = new THREE.MeshStandardMaterial({ color: 0xc98d64, roughness: 0.85, flatShading: true });
    const pantsM = new THREE.MeshStandardMaterial({ color: 0x2a2f3d, roughness: 0.9, flatShading: true });
    const torso = box(0.46, 0.62, 0.28, shirtM, 0, 1.12, 0);
    const headP = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), skinM);
    headP.position.y = 1.68;
    const hairP = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshStandardMaterial({ color: 0x1c130c, roughness: 0.95, flatShading: true }));
    hairP.scale.y = 0.75;
    hairP.position.y = 1.78;
    const legL = box(0.16, 0.78, 0.16, pantsM, -0.12, 0.42, 0);
    const legR = box(0.16, 0.78, 0.16, pantsM, 0.12, 0.42, 0);
    const armL = box(0.13, 0.56, 0.13, shirtM, -0.32, 1.12, 0);
    const armR = box(0.13, 0.56, 0.13, shirtM, 0.32, 1.12, 0);
    g.add(torso, headP, hairP, legL, legR, armL, armR);
    g.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
    scene.add(g);
    peds.push({ group: g, legL, legR, cx: cx3, cz: cz3, r, a: i * 0.9, speed: (0.14 + (i % 3) * 0.035) * (i % 2 ? 1 : -1), phase: i * 1.7 });
  });
  dynamic.push({
    update: (dt, t) => {
      for (const ped of peds) {
        ped.a += ped.speed * dt;
        const x = ped.cx + Math.cos(ped.a) * ped.r;
        const z = ped.cz + Math.sin(ped.a) * ped.r;
        ped.group.position.set(x, Math.abs(Math.sin(t * 5.2 + ped.phase)) * 0.045, z);
        const dirSign = ped.speed > 0 ? 1 : -1;
        ped.group.rotation.y = Math.atan2(-Math.sin(ped.a) * dirSign, Math.cos(ped.a) * dirSign);
        const swing = Math.sin(t * 5.2 + ped.phase) * 0.34;
        ped.legL.rotation.x = swing;
        ped.legR.rotation.x = -swing;
      }
    },
  });

  // ---------- time of day ----------
  const TOD: Record<TimeOfDay, {
    top: number; mid: number; hor: number; fog: number;
    sunColor: number; sunI: number; sunPos: [number, number, number];
    hemiI: number; lampI: number; lampGlow: number;
  }> = {
    sunset: { top: 0x1a0840, mid: 0x6b2461, hor: 0xff852f, fog: 0x351b4d, sunColor: 0xffb36b, sunI: 2.4, sunPos: [-90, 62, -30], hemiI: 0.98, lampI: 2.4, lampGlow: 1 },
    night: { top: 0x030612, mid: 0x0a1230, hor: 0x1d2a52, fog: 0x0a1024, sunColor: 0x9db8ff, sunI: 0.55, sunPos: [60, 90, -40], hemiI: 0.42, lampI: 3.4, lampGlow: 1.5 },
    day: { top: 0x2e7fd9, mid: 0x7ec3ee, hor: 0xd8f0fb, fog: 0xbfe0f2, sunColor: 0xfff3dd, sunI: 3.4, sunPos: [70, 120, 40], hemiI: 1.55, lampI: 0.25, lampGlow: 0.06 },
  };
  let todTarget = TOD.sunset;
  const setTimeOfDay = (mode: TimeOfDay, instant = false) => {
    todTarget = TOD[mode];
    if (instant) {
      const u = skyMat.uniforms;
      (u.top.value as THREE.Color).set(todTarget.top);
      (u.mid.value as THREE.Color).set(todTarget.mid);
      (u.hor.value as THREE.Color).set(todTarget.hor);
      if (scene.fog) scene.fog.color.set(todTarget.fog);
      sun.color.set(todTarget.sunColor);
      sun.intensity = todTarget.sunI;
      sun.position.set(...todTarget.sunPos);
      hemi.intensity = todTarget.hemiI;
      for (const m of lampHeadMats) m.emissiveIntensity = todTarget.lampI;
      for (const gSprite of lampGlows) (gSprite.material as THREE.SpriteMaterial).opacity = todTarget.lampGlow;
    }
  };
  dynamic.push({
    update: (dt) => {
      const k = Math.min(1, dt * 1.6);
      const u = skyMat.uniforms;
      (u.top.value as THREE.Color).lerp(new THREE.Color(todTarget.top), k);
      (u.mid.value as THREE.Color).lerp(new THREE.Color(todTarget.mid), k);
      (u.hor.value as THREE.Color).lerp(new THREE.Color(todTarget.hor), k);
      if (scene.fog) scene.fog.color.lerp(new THREE.Color(todTarget.fog), k);
      sun.color.lerp(new THREE.Color(todTarget.sunColor), k);
      sun.intensity += (todTarget.sunI - sun.intensity) * k;
      sun.position.lerp(new THREE.Vector3(...todTarget.sunPos), k);
      hemi.intensity += (todTarget.hemiI - hemi.intensity) * k;
      for (const m of lampHeadMats) m.emissiveIntensity += (todTarget.lampI - m.emissiveIntensity) * k;
      for (const gSprite of lampGlows) {
        const m = gSprite.material as THREE.SpriteMaterial;
        m.opacity += (todTarget.lampGlow - m.opacity) * k;
      }
    },
  });

  return {
    colliders,
    boxes,
    billboards,
    liftPlatform,
    liftBasePos,
    deckY,
    deckCenter,
    deckRadius: 8.2,
    coins,
    setTimeOfDay,
    update: (dt, t) => {
      for (const d of dynamic) d.update(dt, t);
    },
  };
}
