import * as THREE from 'three';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') as CanvasRenderingContext2D };
}

/** Building facade: dark dusk body with a grid of warm lit windows. */
export function buildingTexture(base: string, litRatio: number, seed: number): THREE.Texture {
  const { c, ctx } = canvas(128, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 256);
  let s = seed * 7919 + 13;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const cols = 6;
  const rows = 12;
  const ww = 128 / cols;
  const wh = 256 / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const lit = rnd() < litRatio;
      if (lit) {
        const warm = ['#ffd9a0', '#ffc478', '#fff3c9', '#ffb36b'][Math.floor(rnd() * 4)];
        ctx.fillStyle = warm;
        ctx.globalAlpha = 0.75 + rnd() * 0.25;
      } else {
        ctx.fillStyle = '#17102a';
        ctx.globalAlpha = 0.9;
      }
      ctx.fillRect(x * ww + 3, y * wh + 4, ww - 6, wh - 8);
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Water: deep blue with soft sparkle streaks. */
export function waterTexture(): THREE.Texture {
  const { c, ctx } = canvas(256, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#16324e');
  g.addColorStop(0.5, '#1d4258');
  g.addColorStop(1, '#12283f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  let s = 4242;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = rnd() > 0.6 ? '#ffb36b' : '#9fd8e8';
    ctx.globalAlpha = 0.05 + rnd() * 0.16;
    const w = 6 + rnd() * 26;
    ctx.fillRect(rnd() * 256, rnd() * 256, w, 1.6);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** A project billboard face: gradient, monogram, title, tagline, tech. */
export function billboardTexture(p: {
  title: string;
  tagline: string;
  tech: string[];
  gradient: [string, string];
  monogram: string;
}): THREE.Texture {
  const { c, ctx } = canvas(512, 340);
  const g = ctx.createLinearGradient(0, 0, 512, 340);
  g.addColorStop(0, p.gradient[0]);
  g.addColorStop(1, p.gradient[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 340);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 320);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.arc(452, 52, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(p.monogram, 452, 68);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 40px system-ui, sans-serif';
  const titleLines = wrapText(ctx, p.title, 400);
  titleLines.forEach((ln, i) => ctx.fillText(ln, 30, 62 + i * 46));
  ctx.font = '400 23px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  const lines = wrapText(ctx, p.tagline, 452).slice(0, 5);
  lines.forEach((ln, i) => ctx.fillText(ln, 30, 140 + i * 31));
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(p.tech.join('  ·  '), 30, 308);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** A dark information board: accent title + wrapped body lines. */
export function boardTexture(title: string, lines: string[], accent = '#d99a2b', w = 512, h = 320): THREE.Texture {
  const { c, ctx } = canvas(w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1d1440');
  g.addColorStop(1, '#2c1a4d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(9, 9, w - 18, h - 18);
  ctx.fillStyle = accent;
  ctx.font = `800 ${Math.round(h * 0.11)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const titleLines = wrapText(ctx, title, w - 70);
  titleLines.forEach((ln, i) => ctx.fillText(ln, w / 2, h * 0.2 + i * h * 0.13));
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = `500 ${Math.round(h * 0.075)}px system-ui, sans-serif`;
  let y = h * (0.2 + titleLines.length * 0.13) + h * 0.1;
  for (const raw of lines) {
    for (const ln of wrapText(ctx, raw, w - 64)) {
      if (y > h - 24) break;
      ctx.fillText(ln, w / 2, y);
      y += h * 0.095;
    }
    y += h * 0.03;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** A stat face: one huge number + a small label under it. */
export function statTexture(value: string, label: string): THREE.Texture {
  const { c, ctx } = canvas(256, 320);
  const g = ctx.createLinearGradient(0, 0, 0, 320);
  g.addColorStop(0, '#241647');
  g.addColorStop(1, '#3a2060');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = '#d99a2b';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 240, 304);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(value, 128, 150);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '800 25px system-ui, sans-serif';
  wrapText(ctx, label, 210).forEach((ln, i) => ctx.fillText(ln, 128, 215 + i * 32));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Floating zone label sprite. */
export function labelSprite(text: string, color = '#ffd9a0'): THREE.Sprite {
  const { c, ctx } = canvas(512, 112);
  // Auto-fit: shrink the font until the text fits the pill.
  let fontSize = 44;
  ctx.font = `800 ${fontSize}px system-ui, sans-serif`;
  const measured = ctx.measureText(text).width;
  if (measured > 446) {
    fontSize = Math.floor(44 * (446 / measured));
    ctx.font = `800 ${fontSize}px system-ui, sans-serif`;
  }
  const w = Math.min(500, ctx.measureText(text).width + 56);
  ctx.fillStyle = 'rgba(16,8,28,0.72)';
  const x0 = (512 - w) / 2;
  ctx.beginPath();
  ctx.roundRect(x0, 18, w, 76, 38);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 57);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const spr = new THREE.Sprite(mat);
  spr.scale.set(13, 2.85, 1);
  return spr;
}

/** Small round glow sprite for lamps and the beacon. */
export function glowSprite(color: string, scale: number): THREE.Sprite {
  const { c, ctx } = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, color);
  g.addColorStop(0.35, color + 'aa');
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const spr = new THREE.Sprite(mat);
  spr.scale.set(scale, scale, 1);
  return spr;
}
