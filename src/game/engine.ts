import * as THREE from 'three';
import { buildWorld, createAvatar, createMotorcycle, ZONES, type WorldRefs, type AvatarRig, type BikeRig, type TimeOfDay } from './world';
import { PROJECTS, type ZoneId } from '../config/content';
import { AudioSystem } from './audio';

export interface HudState {
  speedKmh: number;
  riding: boolean;
  coins: number;
  totalCoins: number;
  musicOn: boolean;
  headlightOn: boolean;
  timeOfDay: TimeOfDay;
}

export interface HudCallbacks {
  onZone: (z: ZoneId | null) => void;
  onPrompt: (text: string | null) => void;
  onMode: (m: string) => void;
  onStart: () => void;
  onProject: (index: number | null) => void;
  onHud: (h: HudState) => void;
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
  private scooter: BikeRig;
  private audio = new AudioSystem();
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
  // parked front-right of spawn, in the player's first view of the city
  private scooterPos = new THREE.Vector3(3.4, 0, 15.2);
  private bikeMarker: THREE.Mesh | null = null;
  private scooterHeading = Math.PI * 0.9;
  private scooterSpeed = 0;
  private steerVis = 0;
  private steerInput = 0;
  private lean = 0;
  private parkedLean = 0.13;
  private coinsCollected = 0;
  private headlightOn = false;
  private timeOfDay: TimeOfDay = 'sunset';
  private lastHudAt = 0;
  private fovNow = 55;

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
    this.scooter = createMotorcycle();
    this.scooter.group.position.copy(this.scooterPos);
    this.scooter.group.rotation.y = this.scooterHeading;
    this.scooter.group.rotation.z = this.parkedLean; // resting on its kickstand
    this.scene.add(this.scooter.group);
    // pulsing gold ring so the parked bike is easy to spot
    this.bikeMarker = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 1.78, 40),
      new THREE.MeshBasicMaterial({ color: 0xffc94d, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.bikeMarker.rotation.x = -Math.PI / 2;
    this.bikeMarker.position.set(this.scooterPos.x, 0.06, this.scooterPos.z);
    this.scene.add(this.bikeMarker);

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
    const tod = params.get('tod');
    if (tod === 'night' || tod === 'day' || tod === 'sunset') {
      this.timeOfDay = tod;
      this.world.setTimeOfDay(tod, true);
      if (tod === 'night') this.setHeadlight(true);
    }
    if (params.get('ride')) {
      this.started = true;
      this.mode = 'ride';
      this.parkedLean = 0;
      this.scooter.kickstand.visible = false;
      this.scooter.group.rotation.z = 0;
      const sp = Number(params.get('speed') || 0);
      if (sp) this.scooterSpeed = sp;
      if (params.get('bike')) {
        const n = (params.get('bike') as string).split(',').map(Number);
        if (n.length >= 2) this.scooterPos.set(n[0], 0, n[1]);
        if (n.length >= 3) this.scooterHeading = n[2];
      }
      this.camYaw = this.scooterHeading;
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

  toggleMusic(): boolean {
    const on = this.audio.toggleMusic();
    this.pushHud(true);
    return on;
  }
  startMusic() {
    this.audio.startMusic();
    this.pushHud(true);
  }
  setMusicVolume(v: number) {
    this.audio.setVolume(v);
  }
  horn() {
    this.audio.horn();
  }
  toggleHeadlight(): boolean {
    this.setHeadlight(!this.headlightOn);
    return this.headlightOn;
  }
  private setHeadlight(on: boolean) {
    this.headlightOn = on;
    this.scooter.headlight.intensity = on ? 260 : 0;
    this.scooter.headlightLens.emissiveIntensity = on ? 4.2 : 1.1;
    this.scooter.headlightGlow.material.opacity = on ? 1 : 0.35;
    this.scooter.tailLens.emissiveIntensity = on ? 2.6 : 1.4;
    this.pushHud(true);
  }
  cycleTimeOfDay(): TimeOfDay {
    const order: TimeOfDay[] = ['sunset', 'night', 'day'];
    this.timeOfDay = order[(order.indexOf(this.timeOfDay) + 1) % order.length];
    this.world.setTimeOfDay(this.timeOfDay);
    if (this.timeOfDay === 'night' && !this.headlightOn) this.setHeadlight(true);
    this.pushHud(true);
    return this.timeOfDay;
  }
  screenshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL('image/png');
  }
  minimapState() {
    return {
      x: this.pos.x, z: this.pos.z, heading: this.heading,
      bikeX: this.scooterPos.x, bikeZ: this.scooterPos.z,
      riding: this.mode === 'ride',
      coins: this.world.coins.filter((c) => !c.taken).map((c) => ({ x: c.x, z: c.z })),
    };
  }
  private pushHud(force = false) {
    const now = performance.now();
    if (!force && now - this.lastHudAt < 90) return;
    this.lastHudAt = now;
    this.cb.onHud({
      speedKmh: Math.round(Math.abs(this.scooterSpeed) * 3.6),
      riding: this.mode === 'ride',
      coins: this.coinsCollected,
      totalCoins: this.world.coins.length,
      musicOn: this.audio.musicOn,
      headlightOn: this.headlightOn,
      timeOfDay: this.timeOfDay,
    });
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
        this.scooter.kickstand.visible = false;
        this.camYaw = this.scooterHeading;
        this.cb.onMode('ride');
        this.pushHud(true);
      } else if (Math.hypot(this.pos.x - 0, this.pos.z + 46) < 2.8 && this.groundY < 2) {
        this.mode = 'lift-up';
        this.liftT = 0;
        this.cb.onMode('lift');
      }
    } else if (this.mode === 'ride') {
      if (Math.abs(this.scooterSpeed) > 2.2) {
        this.setPrompt('Slow down first — then E to get off');
        return;
      }
      this.mode = 'walk';
      this.scooterSpeed = 0;
      this.lean = 0;
      this.scooter.kickstand.visible = true;
      this.audio.setEngine(false, 0, 0);
      this.pushHud(true);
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
    if (k === 'h') this.horn();
    if (k === 'l') this.toggleHeadlight();
    if (k === 'm') this.toggleMusic();
    if (k === 'n') this.cycleTimeOfDay();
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
      speedKmh: Math.round(Math.abs(this.scooterSpeed) * 3.6),
      lean: +this.lean.toFixed(3),
      steer: +this.steerVis.toFixed(3),
      coins: this.coinsCollected,
      fov: +this.camera.fov.toFixed(1),
      headlight: this.headlightOn,
      tod: this.timeOfDay,
      music: this.audio.musicOn,
    };
    this.pushHud();
    this.renderer.render(this.scene, this.camera);
  };

  private collectCoins() {
    for (const c of this.world.coins) {
      if (c.taken) continue;
      if (Math.hypot(this.pos.x - c.x, this.pos.z - c.z) < 1.7) {
        c.taken = true;
        c.group.visible = false;
        this.coinsCollected += 1;
        this.audio.coin();
        this.pushHud(true);
        if (this.coinsCollected === this.world.coins.length) {
          this.setPrompt('All gold stars collected — city champion!');
        }
      }
    }
  }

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
      if (this.mode === 'walk') this.collectCoins();
      this.updatePromptsAndZones();
      this.updateProjectProximity();
    } else if (this.mode === 'ride') {
      // --- realistic motorcycle movement ---
      const MAX_SPEED = 21; // m/s ≈ 76 km/h
      const MAX_REVERSE = 4.5;
      // smooth steering input (bars don't teleport)
      this.steerInput += (s - this.steerInput) * Math.min(1, dt * 7);
      if (f > 0) {
        // throttle: strong launch, easing off near top speed
        const accel = 8.2 * (1 - Math.max(0, this.scooterSpeed) / (MAX_SPEED * 1.12)) * f;
        this.scooterSpeed += accel * dt;
      } else if (f < 0) {
        if (this.scooterSpeed > 0.6) {
          this.scooterSpeed -= 15 * dt; // braking
        } else {
          this.scooterSpeed = Math.max(-MAX_REVERSE, this.scooterSpeed + 4.5 * f * dt); // reverse
        }
      } else {
        // engine braking + rolling drag when coasting
        const drag = 1.1 + Math.abs(this.scooterSpeed) * 0.16;
        this.scooterSpeed -= Math.sign(this.scooterSpeed) * Math.min(Math.abs(this.scooterSpeed), drag * dt);
      }
      this.scooterSpeed = THREE.MathUtils.clamp(this.scooterSpeed, -MAX_REVERSE, MAX_SPEED);
      const speedAbs = Math.abs(this.scooterSpeed);
      const speed01 = speedAbs / MAX_SPEED;
      if (speedAbs > 0.15) {
        // steering authority: nimble slow, stable fast
        const yawRate = this.steerInput * 1.55 * Math.min(1, speedAbs / 5) / (1 + speedAbs * 0.055);
        this.scooterHeading -= yawRate * dt * Math.sign(this.scooterSpeed);
      }
      // lean into the turn, proportional to steering and speed
      const leanTarget = -this.steerInput * 0.52 * Math.min(1, speedAbs / 11) * Math.sign(this.scooterSpeed || 1);
      this.lean += (leanTarget - this.lean) * Math.min(1, dt * 5.5);
      // front wheel visual steering (more angle at low speed)
      const steerTarget = -this.steerInput * 0.48 / (1 + speedAbs * 0.14);
      this.steerVis += (steerTarget - this.steerVis) * Math.min(1, dt * 9);
      const dir = new THREE.Vector3(Math.sin(this.scooterHeading), 0, Math.cos(this.scooterHeading));
      const prevX = this.scooterPos.x;
      const prevZ = this.scooterPos.z;
      this.scooterPos.addScaledVector(dir, this.scooterSpeed * dt);
      this.resolveCollisions(this.scooterPos);
      // hitting something scrubs speed, like a real bump
      const moved = Math.hypot(this.scooterPos.x - prevX, this.scooterPos.z - prevZ);
      if (speedAbs > 3 && moved < speedAbs * dt * 0.35) this.scooterSpeed *= 0.55;
      // suspension bob: idle thump + road buzz at speed
      const bob = Math.sin(t * 26) * 0.006 * (0.4 + speed01) + Math.sin(t * 9.3) * 0.008 * speed01;
      this.scooter.group.position.set(this.scooterPos.x, bob, this.scooterPos.z);
      this.scooter.group.rotation.y = this.scooterHeading;
      this.scooter.group.rotation.z = this.lean;
      this.scooter.body.position.y = Math.sin(t * 31) * 0.004 * speed01;
      this.scooter.fork.rotation.y = this.steerVis;
      const spin = (this.scooterSpeed * dt) / this.scooter.wheelRadius;
      this.scooter.wheelFront.rotation.x += spin;
      this.scooter.wheelRear.rotation.x += spin;
      if (this.bikeMarker) this.bikeMarker.visible = false;
      this.audio.setEngine(true, speed01, f);
      // --- rider seated properly: hips on seat, hands on bars, feet on pegs ---
      this.pos.copy(this.scooterPos);
      this.pos.y = 0;
      this.heading = this.scooterHeading;
      const side = new THREE.Vector3(Math.cos(this.scooterHeading), 0, -Math.sin(this.scooterHeading));
      this.avatar.group.position.copy(this.scooterPos)
        .addScaledVector(dir, -0.34)
        .addScaledVector(side, Math.sin(this.lean) * -0.85);
      this.avatar.group.position.y = 0.1 + bob;
      this.avatar.group.rotation.order = 'YXZ';
      this.avatar.group.rotation.y = this.scooterHeading;
      this.avatar.group.rotation.z = this.lean * 0.92;
      this.avatar.body.rotation.x = 0.22 + speed01 * 0.12; // crouch with speed
      this.avatar.body.position.y = 0;
      this.avatar.legL.rotation.x = -1.32;
      this.avatar.legR.rotation.x = -1.32;
      this.avatar.legL.rotation.z = 0.22;
      this.avatar.legR.rotation.z = -0.22;
      this.avatar.shinL.rotation.x = 1.28;
      this.avatar.shinR.rotation.x = 1.28;
      this.avatar.armL.rotation.x = -0.92;
      this.avatar.armR.rotation.x = -0.92;
      this.avatar.armL.rotation.z = 0.34;
      this.avatar.armR.rotation.z = -0.34;
      this.avatar.foreL.rotation.x = -0.38;
      this.avatar.foreR.rotation.x = -0.38;
      this.avatar.head.rotation.x = -0.14;
      this.collectCoins();
      this.setPrompt(speedAbs > 2.2 ? null : 'E — get off · H horn · L headlight');
      this.setZone(null);
      this.clearProject();
      this.updateCamera(dt, 10.5 + speed01 * 3.2);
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
      this.avatar.group.rotation.z = 0;
      this.avatar.body.rotation.x = 0;
      this.avatar.head.rotation.x = 0;
      this.avatar.legL.rotation.z = 0;
      this.avatar.legR.rotation.z = 0;
      this.avatar.shinL.rotation.x = 0;
      this.avatar.shinR.rotation.x = 0;
      this.avatar.foreL.rotation.x = -0.12;
      this.avatar.foreR.rotation.x = -0.12;
      this.avatar.armL.rotation.z = 0.06;
      this.avatar.armR.rotation.z = -0.06;
      // pulsing marker follows the parked bike, hidden while riding
      if (this.bikeMarker) {
        this.bikeMarker.visible = true; // this branch runs when not riding
        this.bikeMarker.position.set(this.scooterPos.x, 0.06, this.scooterPos.z);
        const pulse = 1 + Math.sin(t * 3.2) * 0.12;
        this.bikeMarker.scale.set(pulse, pulse, 1);
        (this.bikeMarker.material as THREE.MeshBasicMaterial).opacity = 0.65 + Math.sin(t * 3.2) * 0.25;
      }
      // parked bike settles onto its kickstand
      this.parkedLean += (0.13 - this.parkedLean) * Math.min(1, dt * 4);
      if (this.mode === 'walk') this.scooter.group.rotation.z = this.parkedLean;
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
      if (dScooter < 3.1) this.setPrompt('E / tap button — ride the motorcycle');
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
    const riding = this.mode === 'ride';
    const moving = riding ? Math.abs(this.scooterSpeed) > 1.2 : this.speed > 1;
    const faceHeading = riding ? this.scooterHeading : this.heading;
    // chase cam: ease in behind the character/bike while moving;
    // a drag orbits freely, then the camera glides back behind.
    if (!this.dragging && moving && performance.now() - this.lastDragEnd > 1100) {
      let diff = faceHeading - this.camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camYaw += diff * Math.min(1, dt * (riding ? 2.4 : 1.7));
      const pitchTarget = riding ? 0.23 : 0.32;
      this.camPitch += (pitchTarget - this.camPitch) * Math.min(1, dt * 1.6);
    }
    // FOV kick with bike speed sells the velocity
    const fovTarget = riding ? 55 + Math.min(1, Math.abs(this.scooterSpeed) / 21) * 11 : 55;
    if (Math.abs(fovTarget - this.fovNow) > 0.05) {
      this.fovNow += (fovTarget - this.fovNow) * Math.min(1, dt * 3.5);
      this.camera.fov = this.fovNow;
      this.camera.updateProjectionMatrix();
    }
    const anchorBase = riding ? this.scooterPos : this.pos;
    const lookAhead = riding ? Math.min(4.5, Math.abs(this.scooterSpeed) * 0.22) : 0;
    const anchor = new THREE.Vector3(
      anchorBase.x + Math.sin(faceHeading) * lookAhead,
      anchorBase.y + 1.65,
      anchorBase.z + Math.cos(faceHeading) * lookAhead,
    );
    const cx = anchorBase.x - Math.sin(this.camYaw) * dist * Math.cos(this.camPitch);
    const cz = anchorBase.z - Math.cos(this.camYaw) * dist * Math.cos(this.camPitch);
    const cy = anchorBase.y + 1.6 + Math.sin(this.camPitch) * dist;
    const target = new THREE.Vector3(cx, Math.max(1.25, cy), cz);
    // smooth follow: critically-damped-ish lerp, tighter while riding
    this.camPos.lerp(target, Math.min(1, dt * (riding ? 6.5 : 5.5)));
    if (this.camPos.y < 1.1) this.camPos.y = 1.1; // never under the street
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(anchor);
  }
}
