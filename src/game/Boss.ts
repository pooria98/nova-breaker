import Phaser from 'phaser';
import { BOSS_LIVES, FIELD_TOP, W, clamp } from '../config';
import type { BossDef } from '../types';
import type { Ball } from './Ball';

/**
 * The boss is a "pong opponent": it guards the top edge. It tracks only the single most
 * urgent ball, reacts after a delay, and has a limited speed, so fast (forced) balls and
 * multiball overwhelm it.
 */
export class Boss {
  x = W / 2;
  readonly y: number;
  readonly w: number;
  readonly h = 40;
  lives = BOSS_LIVES;
  stun = 0;
  private enrage = 1;
  private reaction: number;
  private vx = 0;
  private t = 0;
  private target: Ball | null = null;
  private reactT = 0;
  private err = 0;
  private root: Phaser.GameObjects.Container;
  private hull: Phaser.GameObjects.Image;
  private eyes: { img: Phaser.GameObjects.Image; ox: number; oy: number }[] = [];
  private pulse: Phaser.GameObjects.Image;
  private introDone = true;

  constructor(private scene: Phaser.Scene, readonly def: BossDef) {
    this.y = def.y;
    this.w = def.width;
    this.reaction = def.reaction;
    const v = def.variant;
    const tw = v === 1 ? 270 : 300, th = v === 1 ? 124 : 132;
    this.hull = scene.add.image(0, 0, `boss${v}`).setDisplaySize(tw, th).setOrigin(0.5, 78 / th);
    this.pulse = scene.add.image(0, 14, 'pad_glow').setTint(v === 1 ? 0xff3b5c : 0xff6a3d).setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(def.width + 80, 80).setAlpha(0.7);
    const sockets = v === 1 ? [[0, -12]] : [[-52, -6], [52, -6]];
    this.root = scene.add.container(this.x, this.y, [this.pulse, this.hull]).setDepth(12);
    sockets.forEach(([ox, oy]) => {
      const img = scene.add.image(ox, oy, `eye${v}`).setDisplaySize(v === 1 ? 32 : 28, v === 1 ? 32 : 28);
      this.root.add(img);
      this.eyes.push({ img, ox, oy });
    });
  }

  get left(): number { return this.x - this.w / 2; }
  get right(): number { return this.x + this.w / 2; }
  get top(): number { return this.y - this.h / 2; }
  get bottom(): number { return this.y + this.h / 2; }

  private predict(b: Ball, t: number): number {
    const r = b.r;
    const span = W - 2 * r;
    let p = (b.x + b.vx * t - r) % (2 * span);
    if (p < 0) p += 2 * span;
    if (p > span) p = 2 * span - p;
    return p + r;
  }

  update(dt: number, balls: Ball[]): void {
    this.t += dt;
    // pick the most urgent ball heading for the boss
    let best: Ball | null = null;
    let bestT = Infinity;
    for (const b of balls) {
      if (b.stuck || b.vy >= 0) continue;
      const tt = (b.y - this.y) / -b.vy;
      if (tt < bestT) { bestT = tt; best = b; }
    }
    if (best !== this.target) {
      this.target = best;
      this.reactT = this.reaction;
      this.err = Phaser.Math.FloatBetween(-this.def.error, this.def.error);
    }
    if (this.reactT > 0) this.reactT -= dt;

    let desired = W / 2 + Math.sin(this.t * 0.9) * 70;
    if (best && this.reactT <= 0) desired = this.predict(best, bestT) + this.err;

    if (this.stun > 0) {
      this.stun -= dt;
      this.vx *= Math.max(0, 1 - 6 * dt);
      this.root.x = this.x + Math.sin(this.t * 60) * 3;
    } else {
      const maxV = this.def.speed * this.enrage;
      const want = clamp((desired - this.x) * 6, -maxV, maxV);
      this.vx += (want - this.vx) * Math.min(1, 9 * dt);
      this.x = clamp(this.x + this.vx * dt, this.w / 2 + 6, W - this.w / 2 - 6);
      this.root.x = this.x;
    }
    if (this.introDone) this.root.y = this.y + Math.sin(this.t * 2.4) * 2.5;
    this.pulse.setAlpha(0.55 + Math.sin(this.t * 5) * 0.2);
    this.root.rotation = clamp(this.vx / 4500, -0.05, 0.05);

    // eyes follow the nearest ball
    let look: Ball | null = null;
    let bd = Infinity;
    for (const b of balls) {
      const d = Math.hypot(b.x - this.x, b.y - this.y);
      if (d < bd) { bd = d; look = b; }
    }
    for (const e of this.eyes) {
      if (!look) { e.img.setPosition(e.ox, e.oy); continue; }
      const dx = look.x - (this.x + e.ox), dy = look.y - (this.y + e.oy);
      const m = Math.hypot(dx, dy) || 1;
      e.img.setPosition(e.ox + (dx / m) * 5, e.oy + (dy / m) * 5);
    }
  }

  /** Called when a ball got past the boss. */
  takeHit(): number {
    this.lives--;
    this.stun = 1.6;
    this.enrage *= 1.14;
    this.reaction *= 0.88;
    this.hull.setTint(0xff7a7a);
    this.scene.time.delayedCall(140, () => this.hull.clearTint());
    this.scene.tweens.add({ targets: this.root, scaleX: 1.12, scaleY: 0.86, duration: 90, yoyo: true, repeat: 2 });
    return this.lives;
  }

  flash(): void {
    this.hull.setTint(0xffd0d0);
    this.scene.time.delayedCall(70, () => this.hull.clearTint());
  }

  intro(): void {
    this.introDone = false;
    this.root.setY(FIELD_TOP - 160);
    this.scene.tweens.add({ targets: this.root, y: this.y, duration: 900, ease: 'Back.easeOut', onComplete: () => { this.introDone = true; } });
  }

  explodeTween(): void {
    this.scene.tweens.add({ targets: this.root, alpha: 0, scaleX: 1.4, scaleY: 0.2, duration: 700, delay: 900, ease: 'Cubic.easeIn' });
  }

  destroy(): void { this.root.destroy(); }
}
