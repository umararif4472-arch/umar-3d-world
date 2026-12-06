import * as THREE from 'three';
import { buildWorld, createAvatar, createScooter, ZONES, type WorldRefs, type AvatarRig, type ScooterRig } from './world';
import { PROJECTS, type ZoneId } from '../config/content';

export interface HudCallbacks {
  onZone: (z: ZoneId | null) => void;
  onPrompt: (text: string | null) => void;
  onMode: (m: string) => void;
  onStart: () => void;
  onProject: (index: number | null) => void;
}

type Mode = 'walk' | 'ride' | 'lift-up' | 'deck' | 'lift-down';

const PLATFORM_TOP = 0.175; // lift disc half-height above its group origin
const DECK_TOP = 37.4;

export class Engine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private world: WorldRefs;
  private avatar: AvatarRig;
  private scooter: ScooterRig;
  private cb: HudCallbacks;
  private clock = new THREE.Clock();
  private raf = 0;
  private disposed = false;

  started = false;
  private keys = new Set<string>();
  private joy = { x: 0, y: 0 };

  // avatar state
  private pos = new THREE.Vector3(0, 0, 19);
  private heading = Math.PI; // face the tower (-Z)
  private speed = 0;
  private walkPhase = 0;
  private groundY = 0;

  // scooter state
  private scooterPos = new THREE.Vector3(4.5, 0, 21.5);
  private scooterHeading = Math.PI * 0.9;
  private scooterSpeed = 0;
  private steerVis = 0;

  private mode: Mode = 'walk';
  private liftT = 0;

  // camera state
  private camYaw = Math.PI;
  private camPitch = 0.32;
  private dragging = false;
  private lastDragEnd = 0;
  private camPos = new THREE.Vector3(0, 26, 74);
  private fixedCam: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;

  private zoneNow: ZoneId | null = null;
  private promptNow: string | null = null;
  private projectNow: number | null = null;

  constructor(private canvas: HTMLCanvasElement, cb: HudCallbacks) {
    this.cb = cb;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
    this.world = buildWorld(this.scene);
    this.avatar = createAvatar();
    this.scene.add(this.avatar.group);
    this.scooter = createScooter();
    this.scooter.group.position.copy(this.scooterPos);
    this.scooter.group.rotation.y = this.scooterHeading;
    this.scene.add(this.scooter.group);

    const params = new URLSearchParams(window.location.search);
    const cam = params.get('cam');
    if (cam) {
      const n = cam.split(',').map(Number);
      if (n.length === 6) {
        this.fixedCam = { pos: new THREE.Vector3(n[0], n[1], n[2]), target: new THREE.Vector3(n[3], n[4], n[5]) };
        this.started = true;
      }
    }
    const av = params.get('avatar');
    if (av) {
      const n = av.split(',').map(Number);
      if (n.length >= 2) this.pos.set(n[0], 0, n[1]);
      if (n.length >= 3) this.heading = n[2];
    }
    if (params.get('deck')) {
      this.mode = 'deck';
      this.pos.set(3.5, DECK_TOP, -42);
      this.groundY = DECK_TOP;
      this.world.liftPlatform.position.y = this.world.deckY + 0.225;
    }

    this.bind();
    this.resize();
    this.loop();
  }

  start() {
    if (!this.started) {
      this.started = true;
      this.cb.onStart();
    }
  }

  setJoystick(x: number, y: number) {
    this.joy.x = x;
    this.joy.y = y;
  }

  pressInteract() {
    if (!this.started) {
      this.start();
      return;
    }
    if (this.mode === 'walk' || this.mode === 'deck') {
      // Near a project billboard? E opens that project's page.
      if (this.projectNow !== null) {
        const p = PROJECTS[this.projectNow];
        const url = p.liveUrl ?? p.codeUrl;
        if (url) {
          window.open(url, '_blank', 'noopener');
          return;
        }
      }
    }
    if (this.mode === 'walk') {
      if (this.pos.distanceTo(new THREE.Vector3(this.scooterPos.x, 0, this.scooterPos.z)) < 3.1) {
        this.mode = 'ride';
        this.cb.onMode('ride');
      } else if (Math.hypot(this.pos.x - 0, this.pos.z + 46) < 2.8 && this.groundY < 2) {
        this.mode = 'lift-up';
        this.liftT = 0;
        this.cb.onMode('lift');
      }
    } else if (this.mode === 'ride') {
      this.mode = 'walk';
      this.scooterSpeed = 0;
      // step off to the side
      const side = new THREE.Vector3(Math.cos(this.scooterHeading), 0, -Math.sin(this.scooterHeading));
      this.pos.copy(this.scooterPos).addScaledVector(side, 1.1);
      this.pos.y = 0;
      this.groundY = 0;
      this.cb.onMode('walk');
    } else if (this.mode === 'deck') {
      if (Math.hypot(this.pos.x - this.world.deckCenter.x, this.pos.z - this.world.deckCenter.z) < 3) {
        this.mode = 'lift-down';
        this.liftT = 0;
        this.cb.onMode('lift');
      }
    }
  }

  private bind() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.resize);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    this.keys.add(k);
    if (k === 'e' || k === ' ') {
      e.preventDefault();
      this.pressInteract();
    }
    if (this.started && ['arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };
  private onPointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.canvas.setPointerCapture?.(e.pointerId);
    this.lastPX = e.clientX;
    this.lastPY = e.clientY;
  };
  private lastPX = 0;
  private lastPY = 0;
  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPX;
    const dy = e.clientY - this.lastPY;
    this.lastPX = e.clientX;
    this.lastPY = e.clientY;
    this.camYaw -= dx * 0.005;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, 0.05, 1.15);
  };
  private onPointerUp = () => {
    this.dragging = false;
    this.lastDragEnd = performance.now();
  };
  private resize = () => {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.resize);
    this.renderer.dispose();
  }

  private inputVec(): { f: number; s: number } {
    let f = 0;
    let s = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) f += 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) f -= 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) s -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) s += 1;
    f += -this.joy.y;
    s += this.joy.x;
    return { f: THREE.MathUtils.clamp(f, -1, 1), s: THREE.MathUtils.clamp(s, -1, 1) };
  }

  private resolveCollisions(p: THREE.Vector3) {
    for (const c of this.world.colliders) {
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const d2 = dx * dx + dz * dz;
      const rr = c.r + 0.45;
      if (d2 < rr * rr && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        p.x = c.x + (dx / d) * rr;
        p.z = c.z + (dz / d) * rr;
      }
    }
    for (const b of this.world.boxes) {
      const rr = 0.45;
      if (p.x > b.minX - rr && p.x < b.maxX + rr && p.z > b.minZ - rr && p.z < b.maxZ + rr) {
        const dl = p.x - (b.minX - rr);
        const dr = (b.maxX + rr) - p.x;
        const dn = p.z - (b.minZ - rr);
        const df = (b.maxZ + rr) - p.z;
        const m = Math.min(dl, dr, dn, df);
        if (m === dl) p.x = b.minX - rr;
        else if (m === dr) p.x = b.maxX + rr;
        else if (m === dn) p.z = b.minZ - rr;
        else p.z = b.maxZ + rr;
      }
    }
    p.x = THREE.MathUtils.clamp(p.x, -118, 118);
    p.z = THREE.MathUtils.clamp(p.z, -118, 124);
  }

  private setPrompt(text: string | null) {
    if (text !== this.promptNow) {
      this.promptNow = text;
      this.cb.onPrompt(text);
    }
  }

  private setZone(z: ZoneId | null) {
    if (z !== this.zoneNow) {
      this.zoneNow = z;
      this.cb.onZone(z);
    }
  }

  private clearProject() {
    if (this.projectNow !== null) {
      this.projectNow = null;
      this.cb.onProject(null);
    }
  }

  private updateProjectProximity() {
    const level = this.mode === 'deck' ? DECK_TOP : 0;
    let best: number | null = null;
    let bestD = 6.5;
    for (const b of this.world.billboards) {
      if (Math.abs(b.level - level) > 0.6) continue;
      const d = Math.hypot(this.pos.x - b.x, this.pos.z - b.z);
      if (d < bestD) {
        bestD = d;
        best = b.index;
      }
    }
    if (best !== this.projectNow) {
      this.projectNow = best;
      this.cb.onProject(best);
    }
    // Contextual E prompt: near a billboard, E opens that project.
    if (best !== null) {
      const p = PROJECTS[best];
      if ((p.liveUrl || p.codeUrl) && this.promptNow === null) {
        this.setPrompt(`E — open ${p.title} ↗`);
      }
    } else if (this.promptNow?.startsWith('E — open')) {
      this.setPrompt(null);
    }
  }

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;
    this.world.update(dt, t);
    this.update(dt, t);
    (window as unknown as { __state: unknown }).__state = {
      x: +this.pos.x.toFixed(2),
      z: +this.pos.z.toFixed(2),
      heading: +this.heading.toFixed(2),
      camYaw: +this.camYaw.toFixed(2),
      mode: this.mode,
      started: this.started,
      scooterX: +this.scooterPos.x.toFixed(2),
      scooterZ: +this.scooterPos.z.toFixed(2),
      scooterSpeed: +this.scooterSpeed.toFixed(2),
      liftY: +this.world.liftPlatform.position.y.toFixed(2),
      proj: this.projectNow,
      zone: this.zoneNow,
    };
    this.renderer.render(this.scene, this.camera);
  };

  private update(dt: number, t: number) {
    const { f, s } = this.inputVec();
    const running = this.keys.has('shift');

    if (this.mode === 'walk' || this.mode === 'deck') {
      const onDeck = this.mode === 'deck';
      const maxSpeed = running ? 9 : 5.6;
      const move = new THREE.Vector3();
      if (f !== 0 || s !== 0) {
        const fwd = new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));
        const right = new THREE.Vector3(-Math.cos(this.camYaw), 0, Math.sin(this.camYaw));
        move.addScaledVector(fwd, f).addScaledVector(right, s);
        if (move.lengthSq() > 1) move.normalize();
      }
      const targetSpeed = move.length() > 0.05 ? maxSpeed * Math.min(1, move.length()) : 0;
      this.speed += (targetSpeed - this.speed) * Math.min(1, dt * 8);
      if (move.lengthSq() > 0.001) {
        const targetHeading = Math.atan2(move.x, move.z);
        let diff = targetHeading - this.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.heading += diff * Math.min(1, dt * 10);
        this.pos.addScaledVector(move, this.speed * dt);
      }
      if (onDeck) {
        const dx = this.pos.x - this.world.deckCenter.x;
        const dz = this.pos.z - this.world.deckCenter.z;
        const d = Math.hypot(dx, dz);
        if (d > this.world.deckRadius) {
          this.pos.x = this.world.deckCenter.x + (dx / d) * this.world.deckRadius;
          this.pos.z = this.world.deckCenter.z + (dz / d) * this.world.deckRadius;
        }
        this.groundY = DECK_TOP;
      } else {
        this.resolveCollisions(this.pos);
        // stepping onto the lift disc
        const onLift = Math.hypot(this.pos.x, this.pos.z + 46) < 2.3;
        const target = onLift ? this.world.liftPlatform.position.y + PLATFORM_TOP : 0;
        this.groundY += (target - this.groundY) * Math.min(1, dt * 10);
      }
      this.pos.y = this.groundY;
      this.animateAvatar(dt, this.speed);
      this.updatePromptsAndZones();
      this.updateProjectProximity();
    } else if (this.mode === 'ride') {
      const maxF = 15.5;
      const target = f > 0 ? maxF * f : f < 0 ? 5 * f : 0;
      const accel = target > this.scooterSpeed ? 9 : 16;
      this.scooterSpeed += THREE.MathUtils.clamp(target - this.scooterSpeed, -accel * dt, accel * dt);
      if (Math.abs(this.scooterSpeed) > 0.1) {
        this.scooterHeading -= s * dt * 1.35 * Math.sign(this.scooterSpeed) * Math.min(1, Math.abs(this.scooterSpeed) / 6);
      }
      this.steerVis += ((s * -0.4) - this.steerVis) * Math.min(1, dt * 8);
      const dir = new THREE.Vector3(Math.sin(this.scooterHeading), 0, Math.cos(this.scooterHeading));
      this.scooterPos.addScaledVector(dir, this.scooterSpeed * dt);
      this.resolveCollisions(this.scooterPos);
      this.scooter.group.position.copy(this.scooterPos);
      this.scooter.group.rotation.y = this.scooterHeading;
      this.scooter.fork.rotation.y = this.steerVis;
      for (const w of this.scooter.wheels) w.rotation.x -= (this.scooterSpeed * dt) / 0.34;
      // avatar rides (seated on the rear seat, hands on the bar)
      this.pos.copy(this.scooterPos);
      this.pos.y = 0;
      this.heading = this.scooterHeading;
      this.avatar.group.position.set(
        this.scooterPos.x - dir.x * 0.18,
        0,
        this.scooterPos.z - dir.z * 0.18,
      );
      this.avatar.group.rotation.y = this.scooterHeading;
      this.avatar.legL.rotation.x = -0.95;
      this.avatar.legR.rotation.x = -0.95;
      this.avatar.armL.rotation.x = -0.95;
      this.avatar.armR.rotation.x = -0.95;
      this.avatar.armL.rotation.z = 0.12;
      this.avatar.armR.rotation.z = -0.12;
      this.avatar.body.position.y = Math.sin(t * 31) * 0.008 * Math.abs(this.scooterSpeed);
      this.setPrompt('E / tap button — get off the scooter');
      this.setZone(null);
      this.clearProject();
      this.updateCamera(dt, 11.5);
      return;
    } else if (this.mode === 'lift-up' || this.mode === 'lift-down') {
      const dur = 6.5;
      this.liftT += dt / dur;
      const p = Math.min(1, this.liftT);
      const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const from = this.mode === 'lift-up' ? this.world.liftBasePos.y : this.world.deckY + 0.225;
      const to = this.mode === 'lift-up' ? this.world.deckY + 0.225 : this.world.liftBasePos.y;
      this.world.liftPlatform.position.y = THREE.MathUtils.lerp(from, to, ease);
      this.pos.set(0, this.world.liftPlatform.position.y + PLATFORM_TOP, -46);
      this.groundY = this.pos.y;
      this.avatar.group.position.copy(this.pos);
      this.avatar.group.rotation.y = this.heading;
      this.animateAvatar(dt, 0);
      if (p >= 1) {
        if (this.mode === 'lift-up') {
          this.mode = 'deck';
          this.pos.set(0, DECK_TOP, -46);
          this.cb.onMode('deck');
        } else {
          this.mode = 'walk';
          this.pos.set(0, 0, -46);
          this.groundY = 0;
          this.cb.onMode('walk');
        }
      }
      this.setPrompt(null);
      this.setZone(this.mode === 'deck' ? 'deck' : null);
      this.clearProject();
      this.updateCamera(dt, 10.5);
      return;
    }

    // place avatar (walk/deck)
    if (this.mode === 'walk' || this.mode === 'deck') {
      this.avatar.group.position.copy(this.pos);
      this.avatar.group.rotation.y = this.heading;
      this.avatar.armL.rotation.z = 0.06;
      this.avatar.armR.rotation.z = -0.06;
      this.updateCamera(dt, 9.5);
    }

    if (!this.started && !this.fixedCam) {
      // attract orbit
      const a = t * 0.045;
      const target = new THREE.Vector3(Math.sin(a) * 76, 25 + Math.sin(t * 0.11) * 4, Math.cos(a) * 76);
      this.camPos.lerp(target, Math.min(1, dt * 1.5));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(0, 9, -18);
      this.avatar.group.position.copy(this.pos);
      this.avatar.group.rotation.y = Math.PI + Math.sin(t * 0.4) * 0.14;
      this.animateAvatar(dt, 0);
    }
  }

  private animateAvatar(dt: number, speedNow: number) {
    const a = this.avatar;
    if (this.mode === 'ride') return;
    if (speedNow > 0.3) {
      this.walkPhase += dt * (4.4 + speedNow * 1.15);
      const swing = Math.sin(this.walkPhase) * Math.min(0.62, 0.25 + speedNow * 0.055);
      a.legL.rotation.x = swing;
      a.legR.rotation.x = -swing;
      a.armL.rotation.x = -swing * 0.8;
      a.armR.rotation.x = swing * 0.8;
      a.body.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.055;
    } else {
      const breathe = Math.sin(this.clock.elapsedTime * 1.6) * 0.02;
      a.legL.rotation.x *= 0.8;
      a.legR.rotation.x *= 0.8;
      a.armL.rotation.x = breathe;
      a.armR.rotation.x = -breathe;
      a.body.position.y = breathe * 0.4;
    }
  }

  private updatePromptsAndZones() {
    if (this.mode === 'walk') {
      const dScooter = Math.hypot(this.pos.x - this.scooterPos.x, this.pos.z - this.scooterPos.z);
      const dLift = Math.hypot(this.pos.x, this.pos.z + 46);
      if (dScooter < 3.1) this.setPrompt('E / tap button — ride the scooter');
      else if (dLift < 2.9) this.setPrompt('E / tap button — ride the lift to the clouds');
      else this.setPrompt(null);
      let zone: ZoneId | null = null;
      for (const z of ZONES) {
        if (Math.hypot(this.pos.x - z.x, this.pos.z - z.z) < z.r) {
          zone = z.id;
          break;
        }
      }
      this.setZone(zone);
    } else if (this.mode === 'deck') {
      const dCenter = Math.hypot(this.pos.x - this.world.deckCenter.x, this.pos.z - this.world.deckCenter.z);
      this.setPrompt(dCenter < 3 ? 'E / tap button — ride the lift down' : null);
      this.setZone('deck');
    }
  }

  private updateCamera(dt: number, dist: number) {
    if (this.fixedCam) {
      this.camera.position.copy(this.fixedCam.pos);
      this.camera.lookAt(this.fixedCam.target);
      return;
    }
    if (!this.started) return;
    // ease the orbit back behind the avatar while moving
    if (!this.dragging && performance.now() - this.lastDragEnd > 2500 && this.speed > 1) {
      let diff = this.heading - this.camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camYaw += diff * Math.min(1, dt * 1.1);
    }
    const anchor = new THREE.Vector3(this.pos.x, this.pos.y + 1.7, this.pos.z);
    const cx = this.pos.x - Math.sin(this.camYaw) * dist * Math.cos(this.camPitch);
    const cz = this.pos.z - Math.cos(this.camYaw) * dist * Math.cos(this.camPitch);
    const cy = this.pos.y + 1.6 + Math.sin(this.camPitch) * dist;
    const target = new THREE.Vector3(cx, Math.max(1.1, cy), cz);
    this.camPos.lerp(target, Math.min(1, dt * 5.5));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(anchor);
  }
}
