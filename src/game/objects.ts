import Phaser from 'phaser';
import { CELL_H, CELL_W, GRID_LEFT, type ColorName } from '../config';
import type { BrickKind, PowerUpType } from '../types';
import { POWERUPS } from '../data/powerups';

export type BrickHit = 'steel' | 'glassBreak' | 'chainDamage' | 'chainBreak' | 'destroy';

export class Brick {
  hp: number;
  readonly maxHp: number;
  alive = true;
  readonly x: number;
  readonly y: number;
  img: Phaser.GameObjects.Image;
  baseSx = 1;
  baseSy = 1;

  constructor(scene: Phaser.Scene, public kind: BrickKind, public color: ColorName, public row: number, public col: number, top: number) {
    this.maxHp = kind === 'regular' ? 1 : kind === 'glass' ? 2 : kind === 'chain' ? 3 : 999;
    this.hp = this.maxHp;
    this.x = GRID_LEFT + col * CELL_W + CELL_W / 2;
    this.y = top + row * CELL_H + CELL_H / 2;
    this.img = scene.add.image(this.x, this.y, this.texture()).setDisplaySize(CELL_W, CELL_H).setDepth(5);
    this.baseSx = this.img.scaleX;
    this.baseSy = this.img.scaleY;
  }

  get breakable(): boolean { return this.kind !== 'steel'; }
  get left(): number { return this.x - CELL_W / 2; }
  get right(): number { return this.x + CELL_W / 2; }
  get top(): number { return this.y - CELL_H / 2; }
  get bottom(): number { return this.y + CELL_H / 2; }

  texture(): string {
    if (this.kind === 'steel') return 'steel';
    if (this.kind === 'regular') return `b_${this.color}`;
    if (this.kind === 'glass') return this.hp >= 2 ? `g_${this.color}` : `b_${this.color}`;
    return this.hp >= 3 ? `c3_${this.color}` : this.hp === 2 ? `c2_${this.color}` : `b_${this.color}`;
  }

  /** Applies damage and reports what happened (the scene handles visuals/sound). */
  damage(n: number): BrickHit {
    if (!this.breakable) return 'steel';
    const before = this.hp;
    this.hp -= n;
    if (this.hp <= 0) { this.alive = false; return 'destroy'; }
    this.img.setTexture(this.texture()).setDisplaySize(CELL_W, CELL_H);
    if (this.kind === 'glass') return 'glassBreak';
    return before === 3 ? 'chainDamage' : 'chainBreak';
  }
}

export class PowerUp {
  x: number;
  y: number;
  t = Math.random() * 6;
  alive = true;
  img: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  readonly good: boolean;
  readonly r = 27;

  constructor(scene: Phaser.Scene, public type: PowerUpType, x: number, y: number) {
    this.x = x;
    this.y = y;
    const def = POWERUPS[type];
    this.good = def.good;
    this.glow = scene.add.image(x, y, 'ball_glow').setTint(def.color).setBlendMode(Phaser.BlendModes.ADD).setDepth(17).setDisplaySize(120, 120).setAlpha(0.8);
    this.img = scene.add.image(x, y, `pu_${type}`).setDepth(18).setDisplaySize(60, 60);
  }

  update(dt: number, speed: number): void {
    this.t += dt;
    this.y += speed * dt;
    const wob = Math.sin(this.t * 3.2) * 5;
    this.img.setPosition(this.x + wob, this.y);
    this.glow.setPosition(this.x + wob, this.y).setAlpha(0.55 + Math.sin(this.t * 7) * 0.25);
    const s = 1 + Math.sin(this.t * 5) * 0.045;
    this.img.setDisplaySize(60 * s, 60 * s);
    if (!this.good) this.img.setRotation(Math.sin(this.t * 9) * 0.1);
  }

  destroy(): void {
    this.alive = false;
    this.img.destroy();
    this.glow.destroy();
  }
}

export class Missile {
  alive = true;
  img: Phaser.GameObjects.Image;
  readonly vy = -900;
  readonly w = 12;

  constructor(scene: Phaser.Scene, public x: number, public y: number) {
    this.img = scene.add.image(x, y, 'missile').setDepth(16).setDisplaySize(14, 36);
  }

  destroy(): void {
    this.alive = false;
    this.img.destroy();
  }
}
