import Phaser from 'phaser';
import {
  CELL_H, CELL_W, COLOR_NAMES, FONT, H, PADDLE_H, PALETTE, RES, TS, W, css,
  type ColorDef
} from '../config';
import type { PowerUpType } from '../types';
import { POWERUPS } from '../data/powerups';

type Ctx = CanvasRenderingContext2D;

// ───────────────────────── helpers ─────────────────────────
const rgba = (n: number, a: number): string =>
  `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function canvas(w: number, h: number, scale: number): { cv: HTMLCanvasElement; c: Ctx } {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * scale);
  cv.height = Math.ceil(h * scale);
  const c = cv.getContext('2d') as Ctx;
  c.scale(scale, scale);
  return { cv, c };
}

function mk(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx, w: number, h: number) => void, scale = TS): void {
  if (scene.textures.exists(key)) return;
  const { cv, c } = canvas(w, h, scale);
  draw(c, w, h);
  scene.textures.addCanvas(key, cv);
}

/** Draws a soft halo of a shape only (the shape itself is moved off-canvas). */
function halo(c: Ctx, color: string, blur: number, shape: (c: Ctx) => void): void {
  c.save();
  c.shadowColor = color;
  c.shadowBlur = blur;
  c.shadowOffsetX = 2000;
  c.translate(-2000, 0);
  c.fillStyle = '#fff';
  shape(c);
  c.restore();
}

function radial(c: Ctx, x: number, y: number, r: number, stops: [number, string][]): CanvasGradient {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  return g;
}

// ───────────────────────── public entry ─────────────────────────
export function generateTextures(scene: Phaser.Scene): void {
  basics(scene);
  for (const name of COLOR_NAMES) {
    const col = PALETTE[name];
    mk(scene, `b_${name}`, CELL_W, CELL_H, (c) => brickBody(c, col));
    mk(scene, `g_${name}`, CELL_W, CELL_H, (c) => glassBrick(c, col));
    mk(scene, `c3_${name}`, CELL_W, CELL_H, (c) => chainBrick(c, col, 3));
    mk(scene, `c2_${name}`, CELL_W, CELL_H, (c) => chainBrick(c, col, 2));
  }
  mk(scene, 'steel', CELL_W, CELL_H, steelBrick);
  paddle(scene);
  mk(scene, 'missile', 14, 36, missile);
  (Object.keys(POWERUPS) as PowerUpType[]).forEach((t) => mk(scene, `pu_${t}`, 60, 60, (c) => powerIcon(c, t)));
  hudIcons(scene);
  bosses(scene);
  mk(scene, 'bg1', W, H, (c) => space(c, 1), RES);
  mk(scene, 'bg2', W, H, (c) => space(c, 2), RES);
  mk(scene, 'stars_far', W, H, (c) => starLayer(c, 7, 150, 0.9, 1.1), RES);
  mk(scene, 'stars_near', W, H, (c) => starLayer(c, 21, 55, 1.4, 2), RES);
}

// ───────────────────────── basic particles ─────────────────────────
function basics(scene: Phaser.Scene): void {
  mk(scene, 'px', 4, 4, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); }, 1);
  mk(scene, 'spark', 32, 32, (c) => {
    c.fillStyle = radial(c, 16, 16, 16, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);
    c.fillRect(0, 0, 32, 32);
  });
  mk(scene, 'dot', 12, 12, (c) => {
    c.fillStyle = radial(c, 6, 6, 6, [[0, '#fff'], [0.7, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
    c.fillRect(0, 0, 12, 12);
  });
  mk(scene, 'shard', 12, 12, (c) => {
    c.fillStyle = '#fff';
    c.beginPath();
    c.moveTo(1, 3); c.lineTo(9, 0); c.lineTo(11, 8); c.lineTo(4, 11);
    c.closePath();
    c.fill();
  });
  mk(scene, 'streak', 6, 44, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 44);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,0.95)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(3, 0); c.lineTo(6, 44); c.lineTo(0, 44);
    c.closePath();
    c.fill();
  });
  mk(scene, 'ring', 136, 136, (c) => {
    c.strokeStyle = '#fff';
    c.lineWidth = 5;
    c.shadowColor = '#fff';
    c.shadowBlur = 8;
    c.beginPath();
    c.arc(68, 68, 58, 0, Math.PI * 2);
    c.stroke();
  });
  mk(scene, 'smoke', 64, 64, (c) => {
    c.fillStyle = radial(c, 32, 32, 32, [[0, 'rgba(255,255,255,0.55)'], [0.5, 'rgba(255,255,255,0.2)'], [1, 'rgba(255,255,255,0)']]);
    c.fillRect(0, 0, 64, 64);
  });
  mk(scene, 'flame', 40, 40, (c) => {
    c.fillStyle = radial(c, 20, 20, 20, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']]);
    c.fillRect(0, 0, 40, 40);
  });
  mk(scene, 'star4', 36, 36, (c) => {
    c.fillStyle = '#fff';
    c.shadowColor = '#fff';
    c.shadowBlur = 6;
    c.beginPath();
    c.moveTo(18, 2); c.quadraticCurveTo(20, 16, 34, 18); c.quadraticCurveTo(20, 20, 18, 34);
    c.quadraticCurveTo(16, 20, 2, 18); c.quadraticCurveTo(16, 16, 18, 2);
    c.closePath();
    c.fill();
  });
  // Ball
  mk(scene, 'ball', 26, 26, (c) => {
    c.fillStyle = radial(c, 13, 13, 12, [[0, 'rgba(255,255,255,0.0)'], [1, 'rgba(255,255,255,0)']]);
    const g = c.createRadialGradient(10, 9, 1, 13, 13, 11);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#dff3ff');
    g.addColorStop(1, '#79c4ff');
    c.fillStyle = g;
    c.beginPath(); c.arc(13, 13, 10, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = 1;
    c.beginPath(); c.arc(13, 13, 10, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.beginPath(); c.ellipse(9.5, 8.5, 3.2, 2, -0.7, 0, Math.PI * 2); c.fill();
  });
  mk(scene, 'ball_glow', 96, 96, (c) => {
    c.fillStyle = radial(c, 48, 48, 48, [[0, 'rgba(255,255,255,0.95)'], [0.22, 'rgba(255,255,255,0.4)'], [0.55, 'rgba(255,255,255,0.1)'], [1, 'rgba(255,255,255,0)']]);
    c.fillRect(0, 0, 96, 96);
  });
  mk(scene, 'glow_soft', 128, 128, (c) => {
    c.fillStyle = radial(c, 64, 64, 64, [[0, 'rgba(255,255,255,0.8)'], [0.4, 'rgba(255,255,255,0.25)'], [1, 'rgba(255,255,255,0)']]);
    c.fillRect(0, 0, 128, 128);
  });
}

// ───────────────────────── bricks ─────────────────────────
function brickBody(c: Ctx, col: ColorDef, dim = 0): void {
  const x = 2, y = 2, w = CELL_W - 4, h = CELL_H - 4;
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, css(col.light));
  g.addColorStop(0.2, css(col.base));
  g.addColorStop(1, css(col.dark));
  rr(c, x, y, w, h, 5);
  c.fillStyle = g;
  c.fill();
  c.save();
  rr(c, x, y, w, h, 5);
  c.clip();
  c.fillStyle = 'rgba(255,255,255,0.15)';
  c.beginPath();
  c.moveTo(x, y); c.lineTo(x + w * 0.52, y); c.lineTo(x + w * 0.3, y + h); c.lineTo(x, y + h);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(0,0,0,0.2)';
  c.fillRect(x, y + h * 0.66, w, h);
  c.restore();
  c.lineWidth = 1;
  c.strokeStyle = 'rgba(0,0,0,0.4)';
  rr(c, x + 0.5, y + 0.5, w - 1, h - 1, 5);
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.6)';
  c.beginPath();
  c.moveTo(x + 5, y + 1.6);
  c.lineTo(x + w - 5, y + 1.6);
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.16)';
  rr(c, x + 4, y + 4, w - 8, h - 9, 3);
  c.stroke();
  if (dim > 0) {
    rr(c, x, y, w, h, 5);
    c.fillStyle = `rgba(6,10,26,${dim})`;
    c.fill();
  }
}

function glassBrick(c: Ctx, col: ColorDef): void {
  brickBody(c, col, 0.22);
  const x = 1, y = 1, w = CELL_W - 2, h = CELL_H - 2;
  const g = c.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, 'rgba(215,246,255,0.58)');
  g.addColorStop(0.5, 'rgba(120,205,255,0.16)');
  g.addColorStop(1, 'rgba(205,240,255,0.45)');
  rr(c, x, y, w, h, 6);
  c.fillStyle = g;
  c.fill();
  c.lineWidth = 1.8;
  c.strokeStyle = 'rgba(205,242,255,0.95)';
  c.stroke();
  c.lineWidth = 1;
  c.strokeStyle = 'rgba(255,255,255,0.35)';
  rr(c, x + 3, y + 3, w - 6, h - 6, 4);
  c.stroke();
  c.save();
  rr(c, x, y, w, h, 6);
  c.clip();
  c.fillStyle = 'rgba(255,255,255,0.5)';
  c.beginPath();
  c.moveTo(10, 0); c.lineTo(20, 0); c.lineTo(8, h + 2); c.lineTo(-2, h + 2);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.28)';
  c.beginPath();
  c.moveTo(26, 0); c.lineTo(30, 0); c.lineTo(18, h + 2); c.lineTo(14, h + 2);
  c.closePath();
  c.fill();
  c.restore();
  c.fillStyle = '#fff';
  [[5, 5], [w - 4, 5], [5, h - 4], [w - 4, h - 4]].forEach(([px, py]) => {
    c.beginPath(); c.arc(px, py, 1.3, 0, Math.PI * 2); c.fill();
  });
}

function chainLinks(c: Ctx, x1: number, y1: number, x2: number, y2: number, t0: number, t1: number, n: number, lift = 0): void {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  for (let i = 0; i < n; i++) {
    const t = t0 + ((t1 - t0) * i) / Math.max(1, n - 1);
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t + lift * Math.sin(t * 3);
    c.save();
    c.translate(x, y + 1.2);
    c.rotate(ang);
    c.fillStyle = 'rgba(0,0,0,0.45)';
    if (i % 2 === 0) { c.beginPath(); c.ellipse(0, 0, 5.4, 3.3, 0, 0, Math.PI * 2); c.fill(); }
    else { rr(c, -3.4, -1.7, 6.8, 3.4, 1.7); c.fill(); }
    c.restore();
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    if (i % 2 === 0) {
      c.lineWidth = 2.4;
      c.strokeStyle = '#8c98ad';
      c.beginPath(); c.ellipse(0, 0, 5.2, 3.1, 0, 0, Math.PI * 2); c.stroke();
      c.lineWidth = 0.9;
      c.strokeStyle = '#eaf0ff';
      c.beginPath(); c.ellipse(0, -0.5, 5.2, 3.1, 0, Math.PI * 1.05, Math.PI * 1.9); c.stroke();
    } else {
      const g = c.createLinearGradient(0, -1.7, 0, 1.7);
      g.addColorStop(0, '#e6ecfa'); g.addColorStop(1, '#6f7b92');
      rr(c, -3.2, -1.6, 6.4, 3.2, 1.6);
      c.fillStyle = g;
      c.fill();
    }
    c.restore();
  }
}

function chainBrick(c: Ctx, col: ColorDef, hp: 2 | 3): void {
  brickBody(c, col, 0.42);
  const a = [7, 6], b = [CELL_W - 7, CELL_H - 6], d = [CELL_W - 7, 6], e = [7, CELL_H - 6];
  if (hp === 3) {
    chainLinks(c, a[0], a[1], b[0], b[1], 0, 1, 9);
    chainLinks(c, d[0], d[1], e[0], e[1], 0, 1, 9);
    // padlock
    const cx = CELL_W / 2, cy = CELL_H / 2;
    c.strokeStyle = '#aab5c9';
    c.lineWidth = 2;
    c.beginPath(); c.arc(cx, cy - 3, 4, Math.PI, 0); c.stroke();
    const g = c.createLinearGradient(0, cy - 3, 0, cy + 7);
    g.addColorStop(0, '#f2f6ff'); g.addColorStop(1, '#7d8aa3');
    rr(c, cx - 6, cy - 2, 12, 9, 2);
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 0.8; c.stroke();
    c.fillStyle = '#26304a';
    c.beginPath(); c.arc(cx, cy + 2, 1.6, 0, Math.PI * 2); c.fill();
    c.fillRect(cx - 0.7, cy + 2, 1.4, 3);
  } else {
    // one diagonal still holds, the other is snapped in the middle
    chainLinks(c, a[0], a[1], b[0], b[1], 0, 1, 9);
    chainLinks(c, d[0], d[1], e[0], e[1], 0, 0.36, 4);
    chainLinks(c, d[0], d[1], e[0], e[1], 0.7, 1, 3, 1.2);
    // cracks
    c.strokeStyle = 'rgba(0,0,0,0.65)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(30, 5); c.lineTo(27, 11); c.lineTo(31, 15); c.lineTo(28, 24);
    c.moveTo(27, 11); c.lineTo(20, 13);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.25)';
    c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(31, 5); c.lineTo(28, 11); c.lineTo(32, 15); c.stroke();
  }
}

function steelBrick(c: Ctx): void {
  const x = 1.5, y = 1.5, w = CELL_W - 3, h = CELL_H - 3;
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#e1e8f3');
  g.addColorStop(0.14, '#a9b4c6');
  g.addColorStop(0.6, '#79859a');
  g.addColorStop(1, '#4a5468');
  rr(c, x, y, w, h, 4);
  c.fillStyle = g;
  c.fill();
  c.save();
  rr(c, x, y, w, h, 4);
  c.clip();
  const r = rng(7);
  for (let i = 0; i < 22; i++) {
    const yy = y + r() * h;
    c.strokeStyle = `rgba(255,255,255,${0.05 + r() * 0.09})`;
    c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy + (r() - 0.5) * 2); c.stroke();
  }
  // hazard braces
  c.strokeStyle = 'rgba(30,38,56,0.38)';
  c.lineWidth = 2;
  c.beginPath(); c.moveTo(x + 10, y + h - 2); c.lineTo(x + 22, y + 2); c.moveTo(x + w - 22, y + h - 2); c.lineTo(x + w - 10, y + 2); c.stroke();
  c.restore();
  c.lineWidth = 1.4;
  c.strokeStyle = '#272f40';
  rr(c, x + 0.5, y + 0.5, w - 1, h - 1, 4);
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.7)';
  c.lineWidth = 1;
  c.beginPath(); c.moveTo(x + 4, y + 1.5); c.lineTo(x + w - 4, y + 1.5); c.stroke();
  [[6, 6], [w - 3, 6], [6, h - 3], [w - 3, h - 3]].forEach(([px, py]) => {
    c.fillStyle = radial(c, px - 0.6, py - 0.6, 3, [[0, '#ffffff'], [0.6, '#9aa6ba'], [1, '#4a5468']]);
    c.beginPath(); c.arc(px, py, 2.6, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 0.6; c.stroke();
  });
}

// ───────────────────────── paddle & missile ─────────────────────────
function paddle(scene: Phaser.Scene): void {
  if (scene.textures.exists('pad_l')) return;
  const BW = 200, BH = PADDLE_H;
  const { cv, c } = canvas(BW, BH, TS);
  const g = c.createLinearGradient(0, 0, 0, BH);
  g.addColorStop(0, '#f1f6ff');
  g.addColorStop(0.18, '#aebfe6');
  g.addColorStop(0.55, '#5e72a8');
  g.addColorStop(1, '#26335a');
  rr(c, 0.8, 0.8, BW - 1.6, BH - 1.6, BH / 2);
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = '#0a1030';
  c.lineWidth = 1.6;
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.8)';
  c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(12, 3.4); c.lineTo(BW - 12, 3.4); c.stroke();
  c.strokeStyle = 'rgba(0,0,0,0.35)';
  c.beginPath(); c.moveTo(12, BH - 3.4); c.lineTo(BW - 12, BH - 3.4); c.stroke();
  // end lights
  [11, BW - 11].forEach((px) => {
    c.fillStyle = radial(c, px, BH / 2, 5, [[0, '#fff3c0'], [0.5, '#ffb21f'], [1, 'rgba(255,120,0,0)']]);
    c.beginPath(); c.arc(px, BH / 2, 5, 0, Math.PI * 2); c.fill();
  });
  const slice = (key: string, sx: number, sw: number) => {
    const out = document.createElement('canvas');
    out.width = Math.round(sw * TS);
    out.height = cv.height;
    out.getContext('2d')!.drawImage(cv, Math.round(sx * TS), 0, Math.round(sw * TS), cv.height, 0, 0, Math.round(sw * TS), cv.height);
    scene.textures.addCanvas(key, out);
  };
  slice('pad_l', 0, 30);
  slice('pad_m', 90, 8);
  slice('pad_r', BW - 30, 30);

  mk(scene, 'pad_strip', 16, 6, (cc) => {
    const gg = cc.createLinearGradient(0, 0, 0, 6);
    gg.addColorStop(0, 'rgba(255,255,255,1)');
    gg.addColorStop(1, 'rgba(255,255,255,0.75)');
    rr(cc, 0, 0, 16, 6, 3);
    cc.fillStyle = gg;
    cc.fill();
  });
  mk(scene, 'pad_glow', 128, 64, (cc) => {
    halo(cc, '#fff', 20, (x) => { rr(x, 24, 26, 80, 12, 6); x.fill(); });
    halo(cc, '#fff', 20, (x) => { rr(x, 24, 26, 80, 12, 6); x.fill(); });
  });
  mk(scene, 'pad_barrel', 12, 22, (cc) => {
    const gg = cc.createLinearGradient(0, 0, 12, 0);
    gg.addColorStop(0, '#3d4a6e'); gg.addColorStop(0.5, '#b4c3e6'); gg.addColorStop(1, '#3d4a6e');
    rr(cc, 2, 4, 8, 18, 2);
    cc.fillStyle = gg; cc.fill();
    cc.strokeStyle = '#0a1030'; cc.lineWidth = 1; cc.stroke();
    cc.fillStyle = '#ff8a2b';
    rr(cc, 1.5, 0.5, 9, 5, 2); cc.fill();
    cc.strokeStyle = '#0a1030'; cc.stroke();
  });
}

function missile(c: Ctx): void {
  // fins
  c.fillStyle = '#c93a2f';
  c.beginPath(); c.moveTo(3, 22); c.lineTo(0, 33); c.lineTo(5, 29); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(11, 22); c.lineTo(14, 33); c.lineTo(9, 29); c.closePath(); c.fill();
  const g = c.createLinearGradient(0, 0, 14, 0);
  g.addColorStop(0, '#8d99b3'); g.addColorStop(0.45, '#f4f7ff'); g.addColorStop(1, '#6d7a96');
  rr(c, 3.5, 8, 7, 24, 2.5);
  c.fillStyle = g; c.fill();
  c.strokeStyle = 'rgba(10,16,48,0.7)'; c.lineWidth = 0.8; c.stroke();
  c.fillStyle = '#ff4d3a';
  c.beginPath(); c.moveTo(3.5, 9); c.quadraticCurveTo(7, -2, 10.5, 9); c.closePath(); c.fill();
  c.fillStyle = '#ffcc1f';
  c.fillRect(3.5, 17, 7, 2.5);
}

// ───────────────────────── power-up icons ─────────────────────────
function powerIcon(c: Ctx, type: PowerUpType): void {
  const def = POWERUPS[type];
  const col = def.color;
  const cx = 30, cy = 30;
  // halo
  halo(c, css(col), 10, (x) => { x.beginPath(); x.arc(cx, cy, 24, 0, Math.PI * 2); x.fill(); });
  // body
  const bg = radial(c, cx - 5, cy - 6, 28, [[0, rgba(col, 0.55)], [0.55, def.good ? 'rgba(10,22,52,0.96)' : 'rgba(40,6,20,0.96)'], [1, 'rgba(4,8,22,0.98)']]);
  c.fillStyle = bg;
  c.beginPath(); c.arc(cx, cy, 23.5, 0, Math.PI * 2); c.fill();
  // ring
  c.lineWidth = 3.2;
  c.strokeStyle = css(col);
  if (!def.good) c.setLineDash([5.5, 3.2]);
  c.beginPath(); c.arc(cx, cy, 23, 0, Math.PI * 2); c.stroke();
  c.setLineDash([]);
  c.lineWidth = 1;
  c.strokeStyle = 'rgba(255,255,255,0.4)';
  c.beginPath(); c.arc(cx, cy, 20, Math.PI * 1.1, Math.PI * 1.75); c.stroke();

  c.save();
  c.translate(cx, cy);
  c.shadowColor = css(col);
  c.shadowBlur = 5;
  c.fillStyle = '#fff';
  c.strokeStyle = '#fff';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const tri = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.closePath(); c.fill();
  };
  switch (type) {
    case 'grow':
      rr(c, -7, -3.5, 14, 7, 3.5); c.fill();
      tri(-10, 0, -17, -6.5, -17, 6.5);
      tri(10, 0, 17, -6.5, 17, 6.5);
      break;
    case 'shrink':
      rr(c, -6, -3.5, 12, 7, 3.5); c.fill();
      tri(-9, 0, -17, -6.5, -17, 6.5);
      tri(9, 0, 17, -6.5, 17, 6.5);
      break;
    case 'multiball':
      [[0, -8], [-8.5, 6], [8.5, 6]].forEach(([x, y]) => {
        c.fillStyle = radial(c, x - 1.5, y - 1.5, 6, [[0, '#ffffff'], [1, '#8fe3ff']]);
        c.beginPath(); c.arc(x, y, 5.4, 0, Math.PI * 2); c.fill();
      });
      break;
    case 'cannon':
      // flame
      c.fillStyle = '#ffb21f';
      tri(-3.5, 12, 3.5, 12, 0, 20);
      // fins
      c.fillStyle = '#ff6a3d';
      tri(-4.5, 4, -10.5, 13, -4.5, 11);
      tri(4.5, 4, 10.5, 13, 4.5, 11);
      // body
      c.fillStyle = '#f4f7ff';
      rr(c, -4.5, -9, 9, 22, 3); c.fill();
      // nose
      c.fillStyle = '#ff4d3a';
      c.beginPath(); c.moveTo(-4.5, -8); c.quadraticCurveTo(0, -22, 4.5, -8); c.closePath(); c.fill();
      c.fillStyle = '#26335a';
      c.beginPath(); c.arc(0, 1, 2.2, 0, Math.PI * 2); c.fill();
      break;
    case 'shield': {
      const g = c.createLinearGradient(0, -16, 0, 16);
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#8fb4ff');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, -16); c.lineTo(13, -10.5); c.lineTo(13, 0);
      c.quadraticCurveTo(13, 11, 0, 17);
      c.quadraticCurveTo(-13, 11, -13, 0);
      c.lineTo(-13, -10.5);
      c.closePath(); c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = '#2a58c8';
      c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(0, -10); c.lineTo(0, 11); c.moveTo(-8, -2); c.lineTo(8, -2); c.stroke();
      break;
    }
    case 'speedup':
      c.beginPath();
      c.moveTo(4, -17); c.lineTo(-9, 2); c.lineTo(-1.5, 2); c.lineTo(-5, 17); c.lineTo(10, -4); c.lineTo(2, -4);
      c.closePath(); c.fill();
      break;
    case 'reverse':
      c.lineWidth = 3.4;
      c.beginPath(); c.moveTo(-14, -7); c.lineTo(8, -7); c.stroke();
      tri(15, -7, 6, -14, 6, 0);
      c.beginPath(); c.moveTo(14, 7); c.lineTo(-8, 7); c.stroke();
      tri(-15, 7, -6, 0, -6, 14);
      break;
    case 'powerless':
      c.fillStyle = radial(c, -1.5, -1.5, 8, [[0, '#ffffff'], [1, '#8d98b4']]);
      c.beginPath(); c.arc(0, 0, 6.5, 0, Math.PI * 2); c.fill();
      c.lineWidth = 3.4;
      c.beginPath(); c.arc(0, 0, 13.5, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(-9.5, 9.5); c.lineTo(9.5, -9.5); c.stroke();
      break;
  }
  c.restore();
}

// ───────────────────────── HUD / UI icons ─────────────────────────
function hudIcons(scene: Phaser.Scene): void {
  const heartPath = (c: Ctx, s: number) => {
    c.beginPath();
    c.moveTo(16 * s, 29 * s);
    c.bezierCurveTo(2 * s, 19 * s, 0, 11 * s, 4 * s, 6 * s);
    c.bezierCurveTo(9 * s, 0, 16 * s, 3 * s, 16 * s, 9 * s);
    c.bezierCurveTo(16 * s, 3 * s, 23 * s, 0, 28 * s, 6 * s);
    c.bezierCurveTo(32 * s, 11 * s, 30 * s, 19 * s, 16 * s, 29 * s);
    c.closePath();
  };
  mk(scene, 'heart', 32, 32, (c) => {
    halo(c, '#ff3b5c', 6, (x) => heartPath(x, 1));
    const g = c.createLinearGradient(0, 0, 0, 30);
    g.addColorStop(0, '#ff8aa0'); g.addColorStop(0.5, '#ff3b5c'); g.addColorStop(1, '#a50f33');
    heartPath(c, 1);
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.75)';
    c.beginPath(); c.ellipse(9, 9, 3.4, 2, -0.6, 0, Math.PI * 2); c.fill();
  });
  mk(scene, 'heart_off', 32, 32, (c) => {
    heartPath(c, 1);
    c.fillStyle = 'rgba(40,52,92,0.55)'; c.fill();
    c.strokeStyle = 'rgba(120,140,190,0.6)'; c.lineWidth = 1.5; c.stroke();
  });
  mk(scene, 'heart_boss', 32, 32, (c) => {
    halo(c, '#f02bd0', 6, (x) => heartPath(x, 1));
    const g = c.createLinearGradient(0, 0, 0, 30);
    g.addColorStop(0, '#ffb0f0'); g.addColorStop(0.5, '#f02bd0'); g.addColorStop(1, '#7a0a6a');
    heartPath(c, 1);
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.2; c.stroke();
  });
  const starPath = (c: Ctx, cx: number, cy: number, R: number, r: number) => {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? R : r;
      c.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    c.closePath();
  };
  mk(scene, 'star', 44, 44, (c) => {
    halo(c, '#ffcc1f', 8, (x) => starPath(x, 22, 23, 19, 8.5));
    const g = c.createLinearGradient(0, 4, 0, 42);
    g.addColorStop(0, '#fff6b0'); g.addColorStop(0.5, '#ffcc1f'); g.addColorStop(1, '#e08a00');
    starPath(c, 22, 23, 19, 8.5);
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1.4; c.lineJoin = 'round'; c.stroke();
  });
  mk(scene, 'star_off', 44, 44, (c) => {
    starPath(c, 22, 23, 19, 8.5);
    c.fillStyle = 'rgba(40,52,92,0.55)'; c.fill();
    c.strokeStyle = 'rgba(120,140,190,0.55)'; c.lineWidth = 1.6; c.lineJoin = 'round'; c.stroke();
  });
  mk(scene, 'lock', 40, 44, (c) => {
    c.strokeStyle = '#8fa0c8'; c.lineWidth = 4.5;
    c.beginPath(); c.arc(20, 17, 8, Math.PI, 0); c.lineTo(28, 22); c.moveTo(12, 17); c.lineTo(12, 22); c.stroke();
    const g = c.createLinearGradient(0, 20, 0, 40);
    g.addColorStop(0, '#9fb0d8'); g.addColorStop(1, '#52628f');
    rr(c, 7, 21, 26, 19, 4);
    c.fillStyle = g; c.fill();
    c.fillStyle = '#16204a';
    c.beginPath(); c.arc(20, 29, 3, 0, Math.PI * 2); c.fill();
    c.fillRect(18.8, 29, 2.4, 6);
  });
  mk(scene, 'skull', 44, 44, (c) => {
    halo(c, '#ff3b5c', 6, (x) => { x.beginPath(); x.arc(22, 19, 15, 0, Math.PI * 2); x.fill(); });
    c.fillStyle = '#f4f7ff';
    c.beginPath(); c.arc(22, 19, 15, 0, Math.PI * 2); c.fill();
    rr(c, 14, 28, 16, 11, 3); c.fill();
    c.fillStyle = '#0b1030';
    c.beginPath(); c.arc(16, 20, 4.2, 0, Math.PI * 2); c.arc(28, 20, 4.2, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(22, 24); c.lineTo(19.5, 29); c.lineTo(24.5, 29); c.closePath(); c.fill();
    c.fillRect(18, 33, 1.6, 6); c.fillRect(22.2, 33, 1.6, 6); c.fillRect(26.4, 33, 1.6, 6);
  });
  mk(scene, 'fist', 40, 40, (c) => {
    // generic "force" icon: concentric impact
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = 'round';
    c.shadowColor = '#4d8dff'; c.shadowBlur = 6;
    c.beginPath(); c.arc(20, 26, 5, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(20, 26, 11, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    c.beginPath(); c.arc(20, 26, 17, Math.PI * 1.2, Math.PI * 1.8); c.stroke();
  });
}

// ───────────────────────── bosses ─────────────────────────
function bosses(scene: Phaser.Scene): void {
  // Both hulls: the collision "paddle face" is the flat bottom plate, 40 px tall,
  // centred on y = 78 in texture space. Width is the collision width plus wings.
  mk(scene, 'boss1', 270, 124, (c) => {
    const cx = 135;
    // wings
    [-1, 1].forEach((s) => {
      c.save(); c.translate(cx, 0); c.scale(s, 1);
      const g = c.createLinearGradient(0, 50, 0, 104);
      g.addColorStop(0, '#46557f'); g.addColorStop(1, '#16203f');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(88, 62); c.lineTo(130, 46); c.lineTo(134, 62); c.lineTo(122, 100); c.lineTo(86, 100); c.closePath(); c.fill();
      c.strokeStyle = '#22d3ff'; c.lineWidth = 1.6; c.stroke();
      c.fillStyle = '#22d3ff';
      c.fillRect(106, 74, 18, 2.6); c.fillRect(106, 82, 14, 2.6);
      c.restore();
    });
    // antennae
    c.strokeStyle = '#7f90bd'; c.lineWidth = 2;
    [[-62, 0], [62, 0]].forEach(([dx]) => {
      c.beginPath(); c.moveTo(cx + dx, 60); c.lineTo(cx + dx * 1.15, 22); c.stroke();
      c.fillStyle = radial(c, cx + dx * 1.15, 20, 6, [[0, '#fff'], [0.4, '#ff3b5c'], [1, 'rgba(255,59,92,0)']]);
      c.beginPath(); c.arc(cx + dx * 1.15, 20, 6, 0, Math.PI * 2); c.fill();
    });
    // dome
    const dg = c.createRadialGradient(cx - 10, 28, 4, cx, 58, 40);
    dg.addColorStop(0, '#6a7cc0'); dg.addColorStop(0.6, '#1d2a58'); dg.addColorStop(1, '#0a1030');
    c.fillStyle = dg;
    c.beginPath(); c.arc(cx, 62, 38, Math.PI, 0); c.closePath(); c.fill();
    c.strokeStyle = '#22d3ff'; c.lineWidth = 2; c.stroke();
    // hull
    const hg = c.createLinearGradient(0, 58, 0, 98);
    hg.addColorStop(0, '#9bb0e0'); hg.addColorStop(0.2, '#5a6ea8'); hg.addColorStop(1, '#1b2750');
    c.fillStyle = hg;
    c.beginPath(); c.moveTo(34, 78); c.quadraticCurveTo(34, 58, 58, 58); c.lineTo(212, 58); c.quadraticCurveTo(236, 58, 236, 78);
    c.quadraticCurveTo(236, 98, 212, 98); c.lineTo(58, 98); c.quadraticCurveTo(34, 98, 34, 78); c.closePath(); c.fill();
    c.strokeStyle = '#0a1030'; c.lineWidth = 2; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(60, 62); c.lineTo(210, 62); c.stroke();
    c.strokeStyle = 'rgba(10,16,48,0.5)'; c.lineWidth = 1.5;
    [76, 100, 170, 194].forEach((x) => { c.beginPath(); c.moveTo(x, 60); c.lineTo(x, 96); c.stroke(); });
    // face plate (hit surface)
    c.strokeStyle = '#ff3b5c'; c.lineWidth = 3;
    c.shadowColor = '#ff3b5c'; c.shadowBlur = 8;
    c.beginPath(); c.moveTo(48, 96); c.lineTo(222, 96); c.stroke();
    c.shadowBlur = 0;
    // lights
    for (let i = 0; i < 7; i++) {
      const x = 58 + i * 25.5;
      c.fillStyle = radial(c, x, 86, 5, [[0, '#fff'], [0.5, i % 2 ? '#22d3ff' : '#f02bd0'], [1, 'rgba(0,0,0,0)']]);
      c.beginPath(); c.arc(x, 86, 5, 0, Math.PI * 2); c.fill();
    }
    // eye socket
    c.fillStyle = '#04071a';
    c.beginPath(); c.arc(cx, 66, 19, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#22d3ff'; c.lineWidth = 2.4; c.stroke();
  });

  mk(scene, 'boss2', 300, 132, (c) => {
    const cx = 150;
    // horns
    [-1, 1].forEach((s) => {
      c.save(); c.translate(cx, 0); c.scale(s, 1);
      const g = c.createLinearGradient(60, 70, 120, 8);
      g.addColorStop(0, '#3a0d1f'); g.addColorStop(1, '#ff6a3d');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(52, 70); c.bezierCurveTo(70, 36, 112, 28, 128, 4);
      c.bezierCurveTo(124, 40, 108, 58, 96, 72); c.closePath(); c.fill();
      c.strokeStyle = '#ffcc1f'; c.lineWidth = 1.4; c.stroke();
      // side blade
      c.fillStyle = '#25081a';
      c.beginPath(); c.moveTo(100, 84); c.lineTo(136, 60); c.lineTo(140, 74); c.lineTo(118, 106); c.lineTo(96, 106); c.closePath(); c.fill();
      c.strokeStyle = '#f02bd0'; c.lineWidth = 1.6; c.stroke();
      c.restore();
    });
    // crest
    c.fillStyle = '#25081a';
    c.beginPath(); c.moveTo(cx - 34, 66); c.lineTo(cx - 20, 24); c.lineTo(cx, 40); c.lineTo(cx + 20, 24); c.lineTo(cx + 34, 66); c.closePath(); c.fill();
    c.strokeStyle = '#ffcc1f'; c.lineWidth = 2; c.stroke();
    // hull
    const hg = c.createLinearGradient(0, 58, 0, 100);
    hg.addColorStop(0, '#b0497a'); hg.addColorStop(0.2, '#6a1a45'); hg.addColorStop(1, '#1c0614');
    c.fillStyle = hg;
    c.beginPath(); c.moveTo(34, 78); c.lineTo(52, 58); c.lineTo(248, 58); c.lineTo(266, 78); c.lineTo(248, 100); c.lineTo(52, 100); c.closePath(); c.fill();
    c.strokeStyle = '#12030c'; c.lineWidth = 2.2; c.stroke();
    c.strokeStyle = 'rgba(255,200,120,0.7)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(60, 62); c.lineTo(240, 62); c.stroke();
    // gold trim studs
    for (let i = 0; i < 9; i++) {
      const x = 66 + i * 21;
      c.fillStyle = '#ffcc1f';
      c.beginPath(); c.moveTo(x, 94); c.lineTo(x + 6, 94); c.lineTo(x + 3, 86); c.closePath(); c.fill();
    }
    c.strokeStyle = '#ff3b5c'; c.lineWidth = 3;
    c.shadowColor = '#ff3b5c'; c.shadowBlur = 8;
    c.beginPath(); c.moveTo(52, 98); c.lineTo(248, 98); c.stroke();
    c.shadowBlur = 0;
    // gem
    c.fillStyle = radial(c, cx, 76, 14, [[0, '#fff'], [0.35, '#ff3b5c'], [1, 'rgba(255,59,92,0)']]);
    c.beginPath(); c.arc(cx, 76, 14, 0, Math.PI * 2); c.fill();
    // eye sockets
    [-52, 52].forEach((dx) => {
      c.fillStyle = '#12030c';
      c.beginPath(); c.arc(cx + dx, 72, 15, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#ffcc1f'; c.lineWidth = 2.2; c.stroke();
    });
  });

  const eye = (key: string, inner: string, outer: string) =>
    mk(scene, key, 30, 30, (c) => {
      c.fillStyle = radial(c, 15, 15, 14, [[0, inner], [0.7, outer], [1, 'rgba(0,0,0,0)']]);
      c.beginPath(); c.arc(15, 15, 14, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#05030c';
      c.beginPath(); c.ellipse(15, 15, 3, 8.5, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.beginPath(); c.arc(11, 10, 2, 0, Math.PI * 2); c.fill();
    });
  eye('eye1', '#fff2a0', '#ff3b5c');
  eye('eye2', '#e6ff9a', '#b6f01f');
}

// ───────────────────────── backgrounds ─────────────────────────
function space(c: Ctx, world: 1 | 2): void {
  const r = rng(world === 1 ? 1337 : 4242);
  const w1 = world === 1;
  const g = c.createLinearGradient(0, 0, 0, H);
  if (w1) { g.addColorStop(0, '#0b0c33'); g.addColorStop(0.5, '#150a3d'); g.addColorStop(1, '#050722'); }
  else { g.addColorStop(0, '#220509'); g.addColorStop(0.5, '#3a0a16'); g.addColorStop(1, '#0c0207'); }
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);

  // nebulae
  const neb = w1
    ? [[34, 211, 255], [240, 43, 208], [110, 70, 255], [30, 120, 255]]
    : [[255, 110, 30], [255, 40, 70], [210, 30, 120], [255, 170, 40]];
  c.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 9; k++) {
    const col = neb[k % neb.length];
    const cx = r() * W, cy = r() * H;
    const spread = 140 + r() * 160;
    for (let i = 0; i < 46; i++) {
      const a = r() * Math.PI * 2, d = Math.pow(r(), 0.7) * spread;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 1.3;
      const rad = 50 + r() * 150;
      c.fillStyle = radial(c, x, y, rad, [[0, `rgba(${col[0]},${col[1]},${col[2]},${0.03 + r() * 0.035})`], [1, `rgba(${col[0]},${col[1]},${col[2]},0)`]]);
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
  c.globalCompositeOperation = 'source-over';

  // distant stars
  for (let i = 0; i < 380; i++) {
    const x = r() * W, y = r() * H, s = r() * 1.3 + 0.2;
    c.fillStyle = `rgba(255,255,255,${0.18 + r() * 0.5})`;
    c.fillRect(x, y, s, s);
  }

  // hero object
  c.save();
  c.globalAlpha = 0.62;
  if (w1) {
    const px = 600, py = 330, pr = 105;
    ring(c, px, py, 190, 40, -0.38, 'rgba(240,43,208,0.7)', 'back');
    const pg = c.createRadialGradient(px - 38, py - 36, 8, px, py, pr);
    pg.addColorStop(0, '#9aa8ff'); pg.addColorStop(0.45, '#4a3fd0'); pg.addColorStop(1, '#0b0a40');
    c.fillStyle = pg;
    c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(160,230,255,0.55)'; c.lineWidth = 2;
    c.beginPath(); c.arc(px, py, pr - 1, Math.PI * 1.1, Math.PI * 1.65); c.stroke();
    ring(c, px, py, 190, 40, -0.38, 'rgba(34,211,255,0.8)', 'front');
  } else {
    const px = 110, py = 760, pr = 150;
    const halo2 = radial(c, px, py, pr * 2.2, [[0, 'rgba(255,150,40,0.55)'], [0.5, 'rgba(255,60,40,0.18)'], [1, 'rgba(255,60,40,0)']]);
    c.fillStyle = halo2;
    c.fillRect(0, py - pr * 2.2, pr * 3, pr * 4.4);
    const pg = c.createRadialGradient(px + 30, py - 20, 10, px, py, pr);
    pg.addColorStop(0, '#fff2b0'); pg.addColorStop(0.35, '#ff9a2b'); pg.addColorStop(0.8, '#c4202a'); pg.addColorStop(1, '#3a0510');
    c.fillStyle = pg;
    c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2); c.fill();
    ring(c, px, py, 260, 34, 0.32, 'rgba(255,190,80,0.6)', 'front');
  }
  c.restore();

  if (w1) {
    // synthwave floor
    c.save();
    const horizon = 1060;
    const fg = c.createLinearGradient(0, horizon, 0, H);
    fg.addColorStop(0, 'rgba(240,43,208,0)'); fg.addColorStop(1, 'rgba(34,211,255,0.14)');
    c.fillStyle = fg;
    c.fillRect(0, horizon, W, H - horizon);
    c.lineWidth = 1;
    for (let i = -14; i <= 14; i++) {
      c.strokeStyle = `rgba(240,43,208,${0.16 - Math.abs(i) * 0.006})`;
      c.beginPath(); c.moveTo(W / 2 + i * 12, horizon); c.lineTo(W / 2 + i * 120, H); c.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const y = horizon + Math.pow(t, 1.9) * (H - horizon);
      c.strokeStyle = `rgba(34,211,255,${0.05 + t * 0.14})`;
      c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
    }
    c.restore();
  } else {
    // embers + jagged horizon
    c.save();
    const hg = c.createLinearGradient(0, 1100, 0, H);
    hg.addColorStop(0, 'rgba(255,60,30,0)'); hg.addColorStop(1, 'rgba(255,90,30,0.28)');
    c.fillStyle = hg;
    c.fillRect(0, 1100, W, H - 1100);
    c.fillStyle = '#0a0105';
    c.beginPath(); c.moveTo(0, H);
    let x = 0;
    while (x < W + 40) { c.lineTo(x, 1225 + r() * 55); x += 24 + r() * 40; }
    c.lineTo(W, H); c.closePath(); c.fill();
    for (let i = 0; i < 90; i++) {
      c.fillStyle = `rgba(255,${120 + r() * 100 | 0},40,${0.2 + r() * 0.6})`;
      const s = r() * 2.2 + 0.6;
      c.fillRect(r() * W, 300 + r() * 960, s, s);
    }
    c.restore();
  }

  // vignette
  const vg = c.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.62)');
  c.fillStyle = vg;
  c.fillRect(0, 0, W, H);
}

function ring(c: Ctx, cx: number, cy: number, rx: number, ry: number, rot: number, color: string, half: 'back' | 'front'): void {
  c.save();
  c.translate(cx, cy);
  c.rotate(rot);
  c.strokeStyle = color;
  c.lineWidth = 9;
  c.beginPath();
  if (half === 'back') c.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
  else c.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
  c.stroke();
  c.lineWidth = 3;
  c.strokeStyle = 'rgba(255,255,255,0.35)';
  c.beginPath();
  if (half === 'back') c.ellipse(0, 0, rx - 12, ry - 3, 0, Math.PI, Math.PI * 2);
  else c.ellipse(0, 0, rx - 12, ry - 3, 0, 0, Math.PI);
  c.stroke();
  c.restore();
}

function starLayer(c: Ctx, seed: number, count: number, minS: number, maxS: number): void {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = 4 + r() * (W - 8), y = 8 + r() * (H - 16), s = minS + r() * (maxS - minS);
    c.fillStyle = `rgba(${200 + (r() * 55) | 0},${220 + (r() * 35) | 0},255,${0.35 + r() * 0.55})`;
    c.beginPath(); c.arc(x, y, s / 2, 0, Math.PI * 2); c.fill();
    if (s > 1.7 && r() > 0.55) {
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 0.6;
      c.beginPath(); c.moveTo(x - s * 3, y); c.lineTo(x + s * 3, y); c.moveTo(x, y - s * 3); c.lineTo(x, y + s * 3); c.stroke();
    }
  }
}

// ───────────────────────── glowing title text ─────────────────────────
/** Renders text into a texture with a gradient fill and neon glow. Returns the logical size. */
export function glowText(
  scene: Phaser.Scene, key: string, text: string, px: number,
  stops: [string, string], glow: string, spacing = 0, blur = 18
): { w: number; h: number } {
  const pad = blur * 1.6;
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = `${px}px ${FONT}`;
  (probe as unknown as { letterSpacing: string }).letterSpacing = `${spacing}px`;
  const tw = Math.ceil(probe.measureText(text).width);
  const w = tw + pad * 2, h = Math.ceil(px * 1.3 + pad * 2);
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const { cv, c } = canvas(w, h, RES * 1.34);
  c.font = `${px}px ${FONT}`;
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  (c as unknown as { letterSpacing: string }).letterSpacing = `${spacing}px`;
  const g = c.createLinearGradient(0, pad, 0, h - pad);
  g.addColorStop(0, stops[0]);
  g.addColorStop(1, stops[1]);
  c.shadowColor = glow;
  c.shadowBlur = blur;
  c.fillStyle = g;
  c.fillText(text, w / 2 + spacing / 2, h / 2);
  c.shadowBlur = blur * 0.35;
  c.fillText(text, w / 2 + spacing / 2, h / 2);
  c.shadowBlur = 0;
  c.lineWidth = 1.4;
  c.strokeStyle = 'rgba(255,255,255,0.55)';
  c.strokeText(text, w / 2 + spacing / 2, h / 2);
  scene.textures.addCanvas(key, cv);
  return { w, h };
}
