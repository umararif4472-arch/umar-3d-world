# Umar's World — a 3D portfolio city

An interactive 3D portfolio you can walk and ride through, built with **Three.js + React + Vite**.

**Visit it live:** https://umararifrana.web.app/world/

## What is inside

- A sunset low-poly city with a spawn plaza, stat obelisks, zebra crossings and benches
- A walkable avatar and a **rideable yellow motorcycle** (press `E` near it) — detailed model (spoked wheels, mirrors, headlight, exhaust, kickstand), realistic riding: acceleration/braking curves, lean into turns, steering, speedometer, engine sound and horn
- **Background music** — a built-in chill loop generated live with WebAudio (play/pause + volume in the HUD), plus a collapsible mini-player for my favourite song, *Tere Pyar Mein* by Kaavish, streamed from their official YouTube
- **Day / sunset / night** toggle with street-lamp glow and a real headlight beam, a **minimap**, **24 collectible gold stars**, NPC cars and pedestrians, zone banners and a photo button
- An Eiffel-style tower with a **working lift** up to a Cloud Gallery in the sky
- **Projects Plaza** — a gallery walk with my six real projects; walk up to any board for its full story, press `E` to open it live
- **Skills District**, **Experience District** (Riphah University, Artistic Milliners, NeighborMart HQ, RC3), **About Plaza** fountain, **Contact Gate**, a Journey Avenue with milestone signs, a river with bridges and a Ferris wheel

## Controls

- **WASD / arrows** — move / ride (S brakes, then reverses) · **Shift** — run · **drag** — look around (camera follows behind you)
- **E** — interact: ride the motorcycle, take the lift, open the project you are standing before
- **H** — horn · **L** — headlight · **M** — music · **N** — time of day
- On mobile: virtual joystick + the gold **E** button (horn/light buttons appear while riding)

## Run it locally

```bash
npm install
npm run dev
```

The world content (profile, projects, skills, journey) lives in `src/config/content.ts`; the city is built in `src/game/world.ts` and driven by `src/game/engine.ts`.

Built by Umar Arif Rana — Software Engineering student at Riphah International University, Sahiwal, Pakistan.
