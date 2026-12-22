import Phaser from 'phaser';
import { BALL_R, PHASE_SPEED, PHASE_TIME } from '../config';
import { PHASE_INFO } from '../data/powerups';

const TRAIL = 14;

export class Ball {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  speed = 0; // current magnitude (eases toward the target)
  readonly r = BALL_R;
  stuck = false;
  alive = true;
  phase = 0;
  phaseTime = 0;
  combo = 0;
  private spr: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Image;
  private trail: Phaser.GameObjects.Image[] = [];
  private hist: { x: number; y: number }[] = [];
  private flicker = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.x = x;
    this.y = y;
    this.glow = scene.add.image(x, y, 'ball_glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(14).setDisplaySize(70, 70);
    for (let i = 0; i < TRAIL; i++) {
      this.trail.push(scene.add.image(x, y, 'ball_glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(13).setVisible(false));
    }
    this.spr = scene.add.image(x, y, 'ball').setDepth(15).setDisplaySize(26, 26);
  }

  setVelocity(angle: number, speed: number): void {
    this.speed = speed;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  /** Re-scale the velocity vector to `speed`, keeping direction. */
  setSpeed(speed: number): void {
    const m = Math.hypot(this.vx, this.vy) || 1;
    this.speed = speed;
    this.vx = (this.vx / m) * speed;
    this.vy = (this.vy / m) * speed;
  }

  /** Keeps the ball from travelling almost horizontally (which would stall the game). */
  clampAngle(minVert = 0.22): void {
    const m = Math.hypot(this.vx, this.vy) || 1;
    const sy = this.vy / m;
    if (Math.abs(sy) < minVert) {
      const ny = Math.sign(sy || -1) * minVert;
      const nx = Math.sign(this.vx || 1) * Math.sqrt(1 - ny * ny);
      this.vx = nx * m;
      this.vy = ny * m;
    }
  }

  /** Rotates the velocity by a small random angle so that no rally can repeat forever. */
  jitter(amount: number): void {
    const a = (Math.random() * 2 - 1) * amount;
    const c = Math.cos(a), sn = Math.sin(a);
    const vx = this.vx * c - this.vy * sn;
    this.vy = this.vx * sn + this.vy * c;
    this.vx = vx;
  }

  /** @returns the new phase (1-3) or 0 if the ball is already at maximum. */
  force(): number {
    if (this.phase >= 3) return 0;
    this.phase++;
    this.phaseTime = PHASE_TIME[this.phase];
    return this.phase;
  }

  get fire(): boolean { return this.phase === 3; }
  get phaseSpeed(): number { return PHASE_SPEED[this.phase]; }

  /** @returns true when the ball cooled down to normal this frame. */
  tickPhase(dt: number): boolean {
    if (this.phase === 0) return false;
    this.phaseTime -= dt;
    if (this.phaseTime <= 0) { this.phase = 0; return true; }
    return false;
  }

  visual(dt: number, powerless: boolean): void {
    this.flicker += dt * 30;
    const info = PHASE_INFO[this.phase];
    const gs = [58, 84, 104, 124][this.phase] * (this.phase === 3 ? 1 + Math.sin(this.flicker) * 0.07 : 1);
    this.spr.setPosition(this.x, this.y);
    this.glow.setPosition(this.x, this.y).setDisplaySize(gs, gs);
    if (powerless) {
      this.spr.setTint(0x8c96b2).setAlpha(0.8);
      this.glow.setTint(0x8c96b2).setAlpha(0.3);
    } else {
      this.spr.setTint(this.phase === 3 ? 0xffd9b0 : this.phase === 2 ? 0xfff0c8 : this.phase === 1 ? 0xdbe8ff : 0xffffff).setAlpha(1);
      this.glow.setTint(info.color).setAlpha(this.phase === 0 ? 0.55 : 0.9);
    }
    this.hist.unshift({ x: this.x, y: this.y });
    if (this.hist.length > TRAIL) this.hist.pop();
    const len = powerless ? 0 : 5 + this.phase * 3;
    for (let i = 0; i < TRAIL; i++) {
      const t = this.trail[i];
      const h = this.hist[i + 1];
      if (!h || i >= len || this.stuck) { t.setVisible(false); continue; }
      const k = 1 - i / len;
      t.setVisible(true).setPosition(h.x, h.y).setTint(info.color).setAlpha(k * 0.55).setDisplaySize(30 * k + 8, 30 * k + 8);
    }
  }

  destroy(): void {
    this.alive = false;
    this.spr.destroy();
    this.glow.destroy();
    this.trail.forEach((t) => t.destroy());
  }
}
