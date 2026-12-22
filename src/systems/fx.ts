import Phaser from 'phaser';
import { FONT, RES, W } from '../config';
import { save } from './save';

interface P {
  img: Phaser.GameObjects.Image;
  on: boolean;
  vx: number; vy: number; ax: number; ay: number; drag: number;
  life: number; max: number;
  s0: number; s1: number; a0: number; a1: number;
  rot: number;
  c0: number; c1: number;
}

export interface Burst {
  tex?: string;
  count: number;
  speed?: [number, number];
  angle?: [number, number]; // radians
  life?: [number, number];
  scale?: [number, number]; // start -> end multiplier
  size?: [number, number]; // random base scale
  alpha?: [number, number];
  color?: number | [number, number];
  gravity?: number;
  drag?: number;
  spin?: number;
  add?: boolean;
}

const lerpC = (a: number, b: number, t: number): number => {
  const r = ((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = ((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = (a & 255) + (((b & 255) - (a & 255)) * t);
  return ((r | 0) << 16) | ((g | 0) << 8) | (bl | 0);
};

/** Tiny pooled particle system built on plain Images (cheap, predictable in Phaser 4). */
export class FX {
  private pool: P[] = [];
  private texts: Phaser.GameObjects.Text[] = [];
  private shakeOn = true;

  constructor(private scene: Phaser.Scene, private depth = 50) {
    this.shakeOn = save.settings.shake;
  }

  private get(): P {
    for (const p of this.pool) if (!p.on) return p;
    if (this.pool.length > 900) return this.pool[0]; // recycle the oldest under extreme load
    const img = this.scene.add.image(0, 0, 'spark').setDepth(this.depth).setVisible(false);
    const p: P = { img, on: false, vx: 0, vy: 0, ax: 0, ay: 0, drag: 0, life: 0, max: 1, s0: 1, s1: 0, a0: 1, a1: 0, rot: 0, c0: 0xffffff, c1: 0xffffff };
    this.pool.push(p);
    return p;
  }

  burst(x: number, y: number, o: Burst): void {
    const tex = o.tex ?? 'spark';
    const speed = o.speed ?? [60, 220];
    const ang = o.angle ?? [0, Math.PI * 2];
    const life = o.life ?? [0.3, 0.7];
    const size = o.size ?? [0.4, 0.8];
    const sc = o.scale ?? [1, 0];
    const al = o.alpha ?? [1, 0];
    for (let i = 0; i < o.count; i++) {
      const p = this.get();
      const a = Phaser.Math.FloatBetween(ang[0], ang[1]);
      const sp = Phaser.Math.FloatBetween(speed[0], speed[1]);
      const base = Phaser.Math.FloatBetween(size[0], size[1]);
      p.on = true;
      p.vx = Math.cos(a) * sp;
      p.vy = Math.sin(a) * sp;
      p.ax = 0;
      p.ay = o.gravity ?? 0;
      p.drag = o.drag ?? 0;
      p.max = p.life = Phaser.Math.FloatBetween(life[0], life[1]);
      p.s0 = base * sc[0];
      p.s1 = base * sc[1];
      p.a0 = al[0];
      p.a1 = al[1];
      p.rot = (o.spin ?? 0) * Phaser.Math.FloatBetween(-1, 1);
      const c = o.color ?? 0xffffff;
      if (Array.isArray(c)) { p.c0 = c[0]; p.c1 = c[1]; } else { p.c0 = p.c1 = c; }
      p.img.setTexture(tex).setPosition(x, y).setRotation(Math.random() * 6.28)
        .setBlendMode(o.add === false ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD)
        .setTint(p.c0).setAlpha(p.a0).setScale(p.s0 / (tex === 'px' ? 1 : 1)).setVisible(true);
    }
  }

  /** Expanding shockwave ring. */
  ring(x: number, y: number, color: number, from = 0.15, to = 1.2, dur = 420, alpha = 0.9): void {
    const r = this.scene.add.image(x, y, 'ring').setScale(from).setTint(color).setAlpha(alpha)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(this.depth);
    this.scene.tweens.add({ targets: r, scale: to, alpha: 0, duration: dur, ease: 'Cubic.easeOut', onComplete: () => r.destroy() });
  }

  /** Floating label ("+50", "WIDE PADDLE"). */
  popup(x: number, y: number, text: string, color: string, size = 22, rise = 56, dur = 800): void {
    let t = this.texts.find((q) => !q.active || !q.visible);
    if (!t) {
      t = this.scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '22px', color: '#fff', resolution: RES })
        .setOrigin(0.5).setDepth(this.depth + 5);
      this.texts.push(t);
    }
    const tx = Phaser.Math.Clamp(x, 80, W - 80);
    t.setText(text).setColor(color).setFontSize(size).setStroke('#05060f', 5).setPosition(tx, y).setAlpha(1).setScale(0.6).setVisible(true).setActive(true);
    this.scene.tweens.killTweensOf(t);
    this.scene.tweens.add({ targets: t, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: t, y: y - rise, alpha: 0, duration: dur, delay: 120, ease: 'Sine.easeIn',
      onComplete: () => { t!.setVisible(false).setActive(false); }
    });
  }

  shake(duration: number, intensity: number): void {
    if (!this.shakeOn) return;
    this.scene.cameras.main.shake(duration, intensity);
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (!p.on) continue;
      p.life -= dt;
      if (p.life <= 0) { p.on = false; p.img.setVisible(false); continue; }
      const t = 1 - p.life / p.max;
      if (p.drag) { const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d; }
      p.vx += p.ax * dt;
      p.vy += p.ay * dt;
      p.img.x += p.vx * dt;
      p.img.y += p.vy * dt;
      p.img.rotation += p.rot * dt;
      p.img.setScale(p.s0 + (p.s1 - p.s0) * t);
      p.img.setAlpha(p.a0 + (p.a1 - p.a0) * t);
      if (p.c0 !== p.c1) p.img.setTint(lerpC(p.c0, p.c1, t));
    }
  }

  destroy(): void {
    this.pool.forEach((p) => p.img.destroy());
    this.pool = [];
    this.texts.forEach((t) => t.destroy());
    this.texts = [];
  }
}
