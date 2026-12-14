/** Umar's real portfolio content, placed inside the 3D world. */
export const PROFILE = {
  name: 'Umar Arif Rana',
  role: 'Software Engineering Student & Web/Mobile Developer',
  location: 'Sahiwal, Punjab, Pakistan',
  education: 'Riphah International University, Sahiwal',
  bio: 'I build web and mobile products end to end — from the first sketch to a live, tested release. My marketplace NeighborMart is running in production, and I completed an IT internship at Artistic Milliners, a multinational denim manufacturer.',
  email: 'umararif4472@gmail.com',
  github: 'https://github.com/umararif4472-arch',
  linkedin: 'https://www.linkedin.com/in/umar-arif-rana-36118a382/',
  portfolio: 'https://umararifrana.web.app',
};

/**
 * Background music. Leave `url` empty to play the built-in chill loop
 * generated live with WebAudio (original, no copyright issues).
 * To use a favourite song instead, drop the audio file in public/ and set
 * url to its path, e.g. '/world/my-song.mp3' — that is the only change
 * needed. Only publish music you have the rights to host.
 */
export const MUSIC = {
  title: 'Sunset City — built-in chill loop',
  url: '',
  // Umar's favourite song, streamed legally via YouTube embed (official
  // Kaavish channel upload, verified via YouTube oEmbed 2026-12-14).
  // The visitor presses play; no copyrighted audio is hosted here.
  favourite: {
    label: '♪ Tere Pyar Mein — Kaavish',
    youtubeId: '0jrikeZ7a5k',
  },
};

export interface WorldProject {
  title: string;
  tagline: string;
  description: string;
  tech: string[];
  liveUrl?: string;
  codeUrl?: string;
  gradient: [string, string];
  monogram: string;
}

export const PROJECTS: WorldProject[] = [
  {
    title: 'NeighborMart',
    tagline: 'A 4-section marketplace for borrowing, renting & selling — live in production, with AI camera, smart search and a voice advisor.',
    description: 'NeighborMart is a complete marketplace (Flutter app + React web) with four sections — Items & Tools, Vehicles, Properties and Arenas & Venues — where people borrow, rent and sell in PKR. It runs on Firebase with Cloudinary photo uploads, trust scores, an admin moderation panel, AI features (camera listing, smart search, a voice advisor that understands Urdu, Roman Urdu and English) and 500+ automated tests. I designed, built and shipped it solo.',
    tech: ['Flutter', 'React', 'Firebase'],
    liveUrl: 'https://neighbormart-7eff0.web.app',
    codeUrl: 'https://github.com/umararif4472-arch/neighbormart',
    gradient: ['#0b3b36', '#D99A2B'],
    monogram: 'NM',
  },
  {
    title: 'HomeSplit · SharedNest',
    tagline: 'Shared-living expense splitter with exact integer-paisa maths — built in 5 hours at the Riphah Computing Challenge Cup.',
    description: 'HomeSplit splits shared-house shopping and expenses with exact integer-paisa maths — no floating-point rounding errors, ever. It has smart settlement suggestions, payment-request confirmations for JazzCash/Easypaisa/Bank, receipt upload with a verify/dispute audit trail, and real auth (email + PIN sessions and Google sign-in). Built from scratch — Flutter app plus a zero-dependency Node API — inside a 5-hour hackathon window.',
    tech: ['Flutter', 'Node.js', 'REST API'],
    liveUrl: 'https://umararif4472-arch.github.io/homesplit-web/',
    gradient: ['#123c33', '#7fb069'],
    monogram: 'HS',
  },
  {
    title: 'Target Reviews Scraper',
    tagline: 'API-first Python/Flask scraper from my Artistic Milliners IT internship — 581+ real reviews pulled at $0/month.',
    description: 'During my IT internship at Artistic Milliners I built this scraper for free instead of paying for scraping services. Instead of driving a browser that gets blocked, it calls the site\u2019s own public APIs directly, extracting 581+ product reviews into clean spreadsheets — a $0/month pipeline replacing tools that cost $16\u2013250/month.',
    tech: ['Python', 'Flask', 'curl_cffi'],
    codeUrl: 'https://github.com/umararif4472-arch/target-reviews-scraper',
    gradient: ['#3d2c29', '#e07a5f'],
    monogram: 'TS',
  },
  {
    title: 'SmileCare Dental Clinic',
    tagline: 'A full dental clinic site — React + Django, appointment tokens on WhatsApp, doctor confirmation, and a 3D teeth model.',
    description: 'A complete clinic website with a React front end and a Django back end: services, doctor listings, appointment booking with a token sent on WhatsApp, doctor confirmation, and a real database behind it. One of my full-stack web projects, built with a clean front-end/back-end split — plus an interactive 3D teeth model.',
    tech: ['React', 'Django', 'Three.js'],
    liveUrl: 'https://smilecare-dental-clinic.web.app',
    codeUrl: 'https://github.com/umararif4472-arch/Dental-Clinic',
    gradient: ['#0F2E2A', '#FF7A59'],
    monogram: 'SD',
  },
  {
    title: 'PaperPilot',
    tagline: 'An offline-first document toolkit for Android — smart scanner, on-device OCR, and auto-filing by subject. Currently in testing.',
    description: 'PaperPilot is an offline-first document toolkit: a built-in scanner with edge detection, on-device OCR (ML Kit with a Tesseract fallback), PDF tools (merge, split, reorder, compress), and a library that auto-files documents under subjects you create yourself, learning from your corrections. No cloud, no account needed for local use — currently being tested on my own phone.',
    tech: ['Flutter', 'ML Kit', 'SQLite'],
    gradient: ['#17191F', '#D6A94F'],
    monogram: 'PP',
  },
  {
    title: 'PatternLab',
    tagline: 'Flutter architecture lab — Riverpod + Bloc side by side, offline-first.',
    description: 'PatternLab is my testing ground for professional Flutter architecture: feature-first clean architecture, Riverpod code generation next to Bloc/Cubit, Dio interceptors, an offline-first cache, and a Firebase-ready auth seam. Verified with static analysis and tests — it is where I prove patterns before they go into real products.',
    tech: ['Flutter', 'Dart', 'Riverpod', 'Bloc'],
    gradient: ['#2a2140', '#8f7ff5'],
    monogram: 'PL',
  },
];

export const JOURNEY: { year: string; text: string }[] = [
  { year: '2024', text: 'BS Software Engineering begins — Riphah International University, Sahiwal' },
  { year: 'SEP 2026', text: 'IT Internship — Artistic Milliners, IT Department' },
  { year: 'NOV 2026', text: 'RC3 Hackathon, Lahore — HomeSplit built in 5 hours' },
  { year: '2026', text: 'NeighborMart goes LIVE — and PaperPilot enters testing' },
];

export const STATS: { value: string; label: string }[] = [
  { value: '6', label: 'PROJECTS BUILT' },
  { value: '1', label: 'LIVE MARKETPLACE' },
  { value: '500+', label: 'AUTOMATED TESTS' },
  { value: '581+', label: 'REVIEWS SCRAPED' },
];

export const SKILL_GROUPS: { title: string; skills: string[] }[] = [
  { title: 'Mobile', skills: ['Flutter', 'Dart'] },
  { title: 'Web', skills: ['React', 'TypeScript', 'JavaScript', 'Django', 'Flask'] },
  { title: 'Backend & Data', skills: ['Firebase / Firestore', 'Node.js', 'REST APIs'] },
  { title: 'Tools & Craft', skills: ['Python', 'Web Scraping', 'Git & GitHub', 'Testing & QA'] },
];

export type ZoneId = 'about' | 'projects' | 'skills' | 'contact' | 'wheel' | 'deck' | 'experience';

export const ZONE_INFO: Record<ZoneId, { title: string; body: string }> = {
  about: {
    title: 'About Plaza',
    body: `${PROFILE.bio} Based in ${PROFILE.location} · studying at ${PROFILE.education}.`,
  },
  projects: {
    title: 'Projects Plaza',
    body: 'Six real products, built end to end. Walk up to any billboard to read its full story — or ride the tower lift into the clouds for the gallery in the sky.',
  },
  skills: {
    title: 'Skills District',
    body: SKILL_GROUPS.map((g) => `${g.title}: ${g.skills.join(' · ')}`).join('  |  '),
  },
  contact: {
    title: 'Contact Gate',
    body: `Say hello: ${PROFILE.email} · GitHub: github.com/umararif4472-arch · LinkedIn and the classic portfolio are one tap away in this card.`,
  },
  wheel: {
    title: 'The Big Wheel',
    body: 'Every portfolio needs a little wonder. This city runs at sunset, on free tiers, with 500+ automated tests behind the products it celebrates.',
  },
  deck: {
    title: 'Cloud Gallery',
    body: 'You rode the lift above the city. All six projects are on the ring around you — walk around the deck and read them in the clouds.',
  },
  experience: {
    title: 'Experience District',
    body: 'IT Intern at Artistic Milliners (multinational denim manufacturer) — I built the Target Reviews Scraper the team used, for free, and published it on GitHub. Independent product developer behind NeighborMart. Hackathon builder at RC3 Lahore. And a Software Engineering student at Riphah International University, Sahiwal, with strong projects across almost all my subjects.',
  },
};
