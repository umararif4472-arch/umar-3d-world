# Umar's World — a 3D portfolio city

An interactive 3D portfolio you can walk and ride through, built with **Three.js + React + Vite**.

**Visit it live:** https://umararifrana.web.app/world/

## What is inside

- A sunset low-poly city with a spawn plaza, stat obelisks, zebra crossings and benches
- A walkable avatar and a **rideable yellow scooter** (press `E` near it)
- An Eiffel-style tower with a **working lift** up to a Cloud Gallery in the sky
- **Projects Plaza** — a gallery walk with my six real projects; walk up to any board for its full story, press `E` to open it live
- **Skills District**, **Experience District** (Riphah University, Artistic Milliners, NeighborMart HQ, RC3), **About Plaza** fountain, **Contact Gate**, a Journey Avenue with milestone signs, a river with bridges and a Ferris wheel

## Controls

- **WASD / arrows** — move · **Shift** — run · **drag** — look around
- **E** — interact: ride the scooter, take the lift, open the project you are standing before
- On mobile: virtual joystick + the gold **E** button

## Run it locally

```bash
npm install
npm run dev
```

The world content (profile, projects, skills, journey) lives in `src/config/content.ts`; the city is built in `src/game/world.ts` and driven by `src/game/engine.ts`.

Built by Umar Arif Rana — Software Engineering student at Riphah International University, Sahiwal, Pakistan.
