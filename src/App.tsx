import { useEffect, useRef, useState } from 'react';
import { Engine, type HudState } from './game/engine';
import { MUSIC } from './config/content';
import { PROFILE, PROJECTS, ZONE_INFO, type ZoneId } from './config/content';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const [started, setStarted] = useState(false);
  const [zone, setZone] = useState<ZoneId | null>(null);
  const [projectIdx, setProjectIdx] = useState<number | null>(null);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [mode, setMode] = useState('walk');
  const [hud, setHud] = useState<HudState>({
    speedKmh: 0, riding: false, coins: 0, totalCoins: 24,
    musicOn: false, headlightOn: false, timeOfDay: 'sunset',
  });
  const [volume, setVolume] = useState(0.7);
  const [songOpen, setSongOpen] = useState(
    () => new URLSearchParams(window.location.search).has('song'),
  );
  const [banner, setBanner] = useState<string | null>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyRef = useRef<{ id: number; cx: number; cy: number } | null>(null);
  const joyBaseRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new Engine(canvasRef.current, {
      onZone: setZone,
      onPrompt: setPrompt,
      onMode: setMode,
      onStart: () => setStarted(true),
      onProject: setProjectIdx,
      onHud: setHud,
    });
    engineRef.current = engine;
    const params = new URLSearchParams(window.location.search);
    if (params.has('cam') || params.has('deck') || params.has('avatar') || params.has('ride')) {
      engine.start();
      setStarted(true);
    }
    return () => engine.dispose();
  }, []);

  const enter = () => {
    engineRef.current?.start();
    engineRef.current?.startMusic(); // user gesture — autoplay-safe
    setStarted(true);
  };

  useEffect(() => {
    if (!zone) return;
    setBanner(ZONE_INFO[zone].title);
    const id = window.setTimeout(() => setBanner(null), 2600);
    return () => window.clearTimeout(id);
  }, [zone]);

  useEffect(() => {
    if (!started) return;
    const draw = () => {
      const canvas = minimapRef.current;
      const engine = engineRef.current;
      if (!canvas || !engine) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const S = canvas.width;
      const scale = S / 250;
      const px = (x: number) => (x + 125) * scale;
      const pz = (z: number) => (z + 125) * scale;
      ctx.clearRect(0, 0, S, S);
      ctx.fillStyle = 'rgba(10,6,24,0.72)';
      ctx.beginPath();
      ctx.roundRect(0, 0, S, S, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.stroke();
      // streets
      ctx.strokeStyle = 'rgba(255,217,160,0.35)';
      ctx.lineWidth = Math.max(1, 3.4 * scale);
      for (const st of [-90, -54, -18, 18, 54, 90]) {
        ctx.beginPath(); ctx.moveTo(px(st), pz(-110)); ctx.lineTo(px(st), pz(110)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px(-110), pz(st)); ctx.lineTo(px(110), pz(st)); ctx.stroke();
      }
      // river
      ctx.fillStyle = 'rgba(64,140,190,0.5)';
      ctx.fillRect(px(-125), pz(77), S, 26 * scale);
      const st = engine.minimapState();
      // coins
      ctx.fillStyle = '#ffd166';
      for (const c of st.coins) {
        ctx.beginPath();
        ctx.arc(px(c.x), pz(c.z), Math.max(1.6, 1.1 * scale), 0, Math.PI * 2);
        ctx.fill();
      }
      // bike marker
      if (!st.riding) {
        ctx.fillStyle = '#f2b705';
        ctx.beginPath();
        ctx.arc(px(st.bikeX), pz(st.bikeZ), Math.max(2.4, 1.8 * scale), 0, Math.PI * 2);
        ctx.fill();
      }
      // player arrow
      ctx.save();
      ctx.translate(px(st.x), pz(st.z));
      ctx.rotate(Math.atan2(Math.sin(st.heading), -Math.cos(st.heading)) + Math.PI);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      const r = Math.max(4, 3.4 * scale);
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.7, r * 0.8);
      ctx.lineTo(-r * 0.7, r * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    draw();
    const id = window.setInterval(draw, 130);
    return () => window.clearInterval(id);
  }, [started]);

  const takePhoto = () => {
    const url = engineRef.current?.screenshot();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = 'umars-world.png';
    a.click();
  };

  const joyStart = (e: React.PointerEvent) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const r = base.getBoundingClientRect();
    joyRef.current = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    base.setPointerCapture(e.pointerId);
    joyMove(e);
  };
  const joyMove = (e: React.PointerEvent) => {
    const j = joyRef.current;
    if (!j || e.pointerId !== j.id) return;
    let dx = e.clientX - j.cx;
    let dy = e.clientY - j.cy;
    const len = Math.hypot(dx, dy);
    const max = 36;
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    setKnob({ x: dx, y: dy });
    engineRef.current?.setJoystick(dx / max, dy / max);
  };
  const joyEnd = (e: React.PointerEvent) => {
    if (joyRef.current && e.pointerId === joyRef.current.id) {
      joyRef.current = null;
      setKnob({ x: 0, y: 0 });
      engineRef.current?.setJoystick(0, 0);
    }
  };

  const zoneInfo = zone ? ZONE_INFO[zone] : null;
  const project = projectIdx !== null ? PROJECTS[projectIdx] : null;

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#14092b] font-sans text-white select-none">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" />

      {/* brand chip */}
      <div className="pointer-events-none absolute left-4 top-4 rounded-full bg-black/45 px-4 py-2 text-sm font-bold tracking-wide ring-1 ring-white/20 backdrop-blur-sm">
        UMAR'S WORLD <span className="font-medium text-amber-300">· a 3D portfolio city</span>
      </div>
      {started && (
        <div className="pointer-events-none absolute left-4 top-16 rounded-full bg-black/45 px-4 py-1.5 text-sm font-bold text-amber-300 ring-1 ring-white/20 backdrop-blur-sm">
          ★ {hud.coins} / {hud.totalCoins} gold stars
        </div>
      )}
      {banner && started && (
        <div key={banner} className="pointer-events-none absolute left-1/2 top-20 -translate-x-1/2 whitespace-nowrap rounded-2xl bg-black/50 px-6 py-2.5 text-lg font-black tracking-wide text-amber-200 ring-1 ring-amber-300/40 backdrop-blur-md">
          {banner}
        </div>
      )}

      {/* top-right control cluster: music, time of day, photo */}
      {started && (
        <div className="absolute right-4 top-4 flex flex-col items-end gap-2">
          <div className="flex items-center gap-2 rounded-full bg-black/45 py-1.5 pl-2 pr-3 ring-1 ring-white/20 backdrop-blur-sm">
            <button
              type="button"
              aria-label={hud.musicOn ? 'Pause music' : 'Play music'}
              title={MUSIC.title}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-400 text-sm font-black text-[#23130a] active:scale-95"
              onClick={() => engineRef.current?.toggleMusic()}
            >
              {hud.musicOn ? '❚❚' : '▶'}
            </button>
            <span className="hidden max-w-36 truncate text-xs font-semibold text-white/85 sm:block">{MUSIC.title}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              aria-label="Music volume"
              className="w-16 accent-amber-400"
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                engineRef.current?.setMusicVolume(v);
              }}
            />
          </div>
          <button
            type="button"
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold ring-1 backdrop-blur-sm active:scale-95 ${songOpen ? 'bg-amber-400 text-[#23130a] ring-amber-200' : 'bg-black/45 ring-white/20'}`}
            onClick={() => {
              const next = !songOpen;
              setSongOpen(next);
              // avoid two tracks at once: pause the built-in loop for the song
              if (next && hud.musicOn) engineRef.current?.toggleMusic();
            }}
            title="Umar's favourite song — official Kaavish video on YouTube"
          >
            {MUSIC.favourite.label} {songOpen ? '▾' : '▸'}
          </button>
          {songOpen && (
            <div className="w-60 overflow-hidden rounded-2xl bg-black/70 ring-1 ring-amber-300/40 backdrop-blur-md sm:w-72">
              <iframe
                title="Kaavish - Tere pyaar mein (official video)"
                src={`https://www.youtube-nocookie.com/embed/${MUSIC.favourite.youtubeId}?autoplay=1&loop=1&playlist=${MUSIC.favourite.youtubeId}&rel=0`}
                className="aspect-video w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
              <p className="px-3 py-1.5 text-[11px] font-semibold text-white/70">
                Umar's favourite · streaming from Kaavish's official YouTube
              </p>
            </div>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              className="rounded-full bg-black/45 px-3.5 py-1.5 text-xs font-bold ring-1 ring-white/20 backdrop-blur-sm active:scale-95"
              onClick={() => engineRef.current?.cycleTimeOfDay()}
              title="Change time of day (N)"
            >
              {hud.timeOfDay === 'sunset' ? '🌇 Sunset' : hud.timeOfDay === 'night' ? '🌙 Night' : '☀️ Day'}
            </button>
            <button
              type="button"
              className="rounded-full bg-black/45 px-3.5 py-1.5 text-xs font-bold ring-1 ring-white/20 backdrop-blur-sm active:scale-95"
              onClick={takePhoto}
              title="Save a screenshot"
            >
              📷 Photo
            </button>
          </div>
          {mode === 'ride' && (
            <div className="rounded-full bg-amber-400 px-4 py-1.5 text-xs font-bold text-[#23130a]">On the motorcycle</div>
          )}
          {mode === 'deck' && (
            <div className="rounded-full bg-sky-300 px-4 py-1.5 text-xs font-bold text-[#0b2233]">Cloud Gallery</div>
          )}
        </div>
      )}

      {/* speedometer */}
      {started && hud.riding && (
        <div className="pointer-events-none absolute bottom-32 right-5 flex h-28 w-28 flex-col items-center justify-center rounded-full bg-black/55 ring-2 ring-amber-400/70 backdrop-blur-md md:bottom-24">
          <span className="text-4xl font-black leading-none text-white">{hud.speedKmh}</span>
          <span className="mt-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">km/h</span>
          <div className="mt-2 h-1.5 w-16 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: `${Math.min(100, (hud.speedKmh / 76) * 100)}%` }} />
          </div>
        </div>
      )}

      {/* minimap */}
      {started && (
        <canvas
          ref={minimapRef}
          width={132}
          height={132}
          className="pointer-events-none absolute bottom-40 left-4 h-28 w-28 md:bottom-24 md:h-36 md:w-36"
          aria-label="City minimap"
        />
      )}

      {/* project detail card — appears when you walk up to a billboard */}
      {started && project && (
        <div className="absolute bottom-36 left-4 max-w-sm overflow-hidden rounded-2xl bg-black/60 ring-1 ring-white/20 backdrop-blur-md sm:bottom-24">
          <div
            className="px-4 py-2.5"
            style={{ background: `linear-gradient(120deg, ${project.gradient[0]}, ${project.gradient[1]})` }}
          >
            <h2 className="text-base font-extrabold tracking-wide text-white">{project.title}</h2>
          </div>
          <div className="p-4 pt-3">
            <p className="text-sm leading-relaxed text-white/85">{project.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {project.tech.map((t) => (
                <span key={t} className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/80 ring-1 ring-white/15">{t}</span>
              ))}
            </div>
            {(project.liveUrl || project.codeUrl) && (
              <div className="mt-3 flex flex-wrap gap-2">
                {project.liveUrl && (
                  <a className="rounded-full bg-amber-400 px-3 py-1.5 text-xs font-bold text-[#23130a]" href={project.liveUrl} target="_blank" rel="noreferrer">Visit live ↗</a>
                )}
                {project.codeUrl && (
                  <a className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold ring-1 ring-white/25" href={project.codeUrl} target="_blank" rel="noreferrer">Source code ↗</a>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* zone info card */}
      {started && !project && zoneInfo && (
        <div className="absolute bottom-36 left-4 max-w-sm rounded-2xl bg-black/55 p-4 ring-1 ring-white/20 backdrop-blur-md sm:bottom-24">
          <h2 className="text-base font-extrabold tracking-wide text-amber-300">{zoneInfo.title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-white/85">{zoneInfo.body}</p>
          {zone === 'contact' && (
            <div className="mt-3 flex flex-wrap gap-2">
              <a className="rounded-full bg-amber-400 px-3 py-1.5 text-xs font-bold text-[#23130a]" href={`mailto:${PROFILE.email}`}>Email</a>
              <a className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold ring-1 ring-white/25" href={PROFILE.github} target="_blank" rel="noreferrer">GitHub</a>
              <a className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold ring-1 ring-white/25" href={PROFILE.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
              <a className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold ring-1 ring-white/25" href={PROFILE.portfolio} target="_blank" rel="noreferrer">Classic portfolio</a>
            </div>
          )}
          {zone === 'projects' && (
            <div className="mt-3 flex flex-wrap gap-2">
              <a className="rounded-full bg-amber-400 px-3 py-1.5 text-xs font-bold text-[#23130a]" href="https://neighbormart-7eff0.web.app" target="_blank" rel="noreferrer">NeighborMart — live</a>
              <a className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold ring-1 ring-white/25" href="https://smilecare-dental-clinic.web.app" target="_blank" rel="noreferrer">Dental Clinic — live</a>
            </div>
          )}
        </div>
      )}

      {/* interact prompt */}
      {started && prompt && (
        <div className="pointer-events-none absolute bottom-40 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-400 px-5 py-2.5 text-sm font-extrabold text-[#23130a] shadow-lg shadow-amber-400/30 sm:bottom-28">
          {prompt}
        </div>
      )}

      {/* desktop controls hint */}
      {started && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 hidden -translate-x-1/2 rounded-full bg-black/40 px-4 py-1.5 text-xs text-white/70 ring-1 ring-white/15 backdrop-blur-sm md:block">
          WASD — move / ride · Shift — run · drag — look · E — interact · H — horn · L — headlight · M — music · N — time of day
        </div>
      )}

      {/* mobile joystick */}
      {started && (
        <div
          ref={joyBaseRef}
          className="absolute bottom-6 left-5 flex h-28 w-28 touch-none items-center justify-center rounded-full bg-white/8 ring-1 ring-white/25 backdrop-blur-sm md:hidden"
          onPointerDown={joyStart}
          onPointerMove={joyMove}
          onPointerUp={joyEnd}
          onPointerCancel={joyEnd}
        >
          <div
            className="h-12 w-12 rounded-full bg-amber-400/90 shadow-lg"
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          />
        </div>
      )}

      {started && hud.riding && (
        <div className="absolute bottom-64 right-6 flex flex-col gap-2 md:hidden">
          <button
            type="button"
            className="rounded-full bg-black/55 px-4 py-2.5 text-xs font-extrabold ring-1 ring-white/30 backdrop-blur-sm active:scale-95"
            onClick={() => engineRef.current?.horn()}
          >
            📯 Horn
          </button>
          <button
            type="button"
            className={`rounded-full px-4 py-2.5 text-xs font-extrabold ring-1 backdrop-blur-sm active:scale-95 ${hud.headlightOn ? 'bg-amber-400 text-[#23130a] ring-amber-200' : 'bg-black/55 ring-white/30'}`}
            onClick={() => engineRef.current?.toggleHeadlight()}
          >
            💡 Light
          </button>
        </div>
      )}

      {/* mobile interact button */}
      {started && (
        <button
          type="button"
          aria-label="Interact"
          className="absolute bottom-9 right-6 flex h-16 w-16 items-center justify-center rounded-full bg-amber-400 text-xl font-black text-[#23130a] shadow-lg shadow-amber-400/30 ring-2 ring-white/40 active:scale-95 md:hidden"
          onClick={() => engineRef.current?.pressInteract()}
        >
          E
        </button>
      )}
      {started && prompt && (
        <button
          type="button"
          className="absolute bottom-6 right-6 hidden rounded-full bg-amber-400 px-5 py-3 text-sm font-extrabold text-[#23130a] shadow-lg active:scale-95 md:block"
          onClick={() => engineRef.current?.pressInteract()}
        >
          Interact (E)
        </button>
      )}

      {/* start overlay */}
      {!started && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-[#14092b]/60 via-transparent to-[#14092b]/80 p-5">
          <div className="max-w-lg text-center">
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-amber-300">An interactive 3D portfolio</p>
            <h1 className="mt-3 text-5xl font-black leading-tight sm:text-6xl">
              UMAR'S<br />WORLD
            </h1>
            <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-white/80">
              A little sunset city that holds my real portfolio. Walk it, ride my yellow
              motorcycle through traffic, collect the gold stars, and take the tower lift
              into the clouds to find my projects floating there.
            </p>
            <button
              type="button"
              onClick={enter}
              className="mt-7 rounded-full bg-amber-400 px-8 py-3.5 text-base font-extrabold text-[#23130a] shadow-xl shadow-amber-400/25 transition hover:bg-amber-300 active:scale-95"
            >
              Enter the city
            </button>
            <p className="mt-5 text-xs leading-relaxed text-white/55">
              WASD to move &amp; ride · Shift to run · drag to look · E to interact · H horn · L headlight · music starts when you enter
              <br className="sm:hidden" />
              <span className="hidden sm:inline"> · </span>On mobile: joystick + the gold E button
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
