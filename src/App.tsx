import { useEffect, useRef, useState } from 'react';
import { Engine } from './game/engine';
import { PROFILE, PROJECTS, ZONE_INFO, type ZoneId } from './config/content';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const [started, setStarted] = useState(false);
  const [zone, setZone] = useState<ZoneId | null>(null);
  const [projectIdx, setProjectIdx] = useState<number | null>(null);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [mode, setMode] = useState('walk');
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
    });
    engineRef.current = engine;
    const params = new URLSearchParams(window.location.search);
    if (params.has('cam') || params.has('deck') || params.has('avatar')) {
      engine.start();
      setStarted(true);
    }
    return () => engine.dispose();
  }, []);

  const enter = () => {
    engineRef.current?.start();
    setStarted(true);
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
      {mode === 'ride' && (
        <div className="pointer-events-none absolute right-4 top-4 rounded-full bg-amber-400 px-4 py-2 text-sm font-bold text-[#23130a]">
          On the scooter
        </div>
      )}
      {mode === 'deck' && (
        <div className="pointer-events-none absolute right-4 top-4 rounded-full bg-sky-300 px-4 py-2 text-sm font-bold text-[#0b2233]">
          Cloud Gallery
        </div>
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
          WASD / arrows — move · Shift — run · drag — look around · E — interact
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
              A little sunset city that holds my real portfolio. Walk it, ride the yellow
              scooter, and take the tower lift into the clouds to find my projects floating there.
            </p>
            <button
              type="button"
              onClick={enter}
              className="mt-7 rounded-full bg-amber-400 px-8 py-3.5 text-base font-extrabold text-[#23130a] shadow-xl shadow-amber-400/25 transition hover:bg-amber-300 active:scale-95"
            >
              Enter the city
            </button>
            <p className="mt-5 text-xs leading-relaxed text-white/55">
              WASD / arrows to move · Shift to run · drag to look · E to interact
              <br className="sm:hidden" />
              <span className="hidden sm:inline"> · </span>On mobile: joystick + the gold E button
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
