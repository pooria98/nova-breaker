import Phaser from 'phaser';
import { FORCE_ARM_WINDOW, PADDLE_BASE_W, PADDLE_H, PADDLE_Y, W } from '../config';

export class Paddle {
  x = W / 2;
  y = PADDLE_Y;
  vx = 0;
  width = PADDLE_BASE_W;
  targetWidth = PADDLE_BASE_W;
  readonly h = PADDLE_H;
  private root: Phaser.GameObjects.Container;
  private glow: Phaser.GameObjects.Image;
  private armGlow: Phaser.GameObjects.Image;
  private l: Phaser.GameObjects.Image;
  private m: Phaser.GameObjects.Image;
  private r: Phaser.GameObjects.Image;
  private strip: Phaser.GameObjects.Image;
  private flash: Phaser.GameObjects.Image[];
  private baseColor = 0x22d3ff;
  private whiffT = 0; // red flicker after a force press that hit nothing
  private barrels: Phaser.GameObjects.Image[];
  private armT = 0; // 0..1 visual intensity of the force charge
  private lastX = W / 2;
  private t = 0;
  cannon = false;
  locked = false; // true while the force button is cooling down

  constructor(private scene: Phaser.Scene) {
    this.glow = scene.add.image(0, 0, 'pad_glow').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.85);
    this.armGlow = scene.add.image(0, 0, 'pad_glow').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setTint(0xffffff);
    this.l = scene.add.image(0, 0, 'pad_l');
    this.m = scene.add.image(0, 0, 'pad_m');
    this.r = scene.add.image(0, 0, 'pad_r');
    this.strip = scene.add.image(0, 0, 'pad_strip');
    // white-hot overlay (same shape as the body) that lights up while the force window is open
    this.flash = ['pad_l', 'pad_m', 'pad_r'].map((k) => scene.add.image(0, 0, k).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
    this.barrels = [scene.add.image(0, -17, 'pad_barrel'), scene.add.image(0, -17, 'pad_barrel')];
    this.barrels.forEach((b) => b.setVisible(false).setDisplaySize(12, 22));
    this.root = scene.add.container(this.x, this.y, [this.glow, this.armGlow, ...this.barrels, this.l, this.m, this.r, ...this.flash, this.strip]).setDepth(20);
    this.layout();
    this.setColor(0x22d3ff);
  }

  get left(): number { return this.x - this.width / 2; }
  get right(): number { return this.x + this.width / 2; }
  get top(): number { return this.y - this.h / 2; }
  get bottom(): number { return this.y + this.h / 2; }

  setColor(c: number): void {
    this.baseColor = c;
    this.glow.setTint(c);
  }

  setCannon(on: boolean): void {
    this.cannon = on;
    this.barrels.forEach((b) => b.setVisible(on));
  }

  /** Called the moment a force press is registered (before the ball arrives): flash, kick, shockwave. */
  arm(): void {
    this.armT = 1;
    this.whiffT = 0;
    this.scene.tweens.killTweensOf(this.root);
    this.root.setScale(1, 1);
    this.scene.tweens.add({ targets: this.root, scaleY: 1.4, scaleX: 1.05, duration: 60, yoyo: true, ease: 'Sine.easeOut' });
    this.pulse(0xbfeaff);
  }

  /** The force window closed without a ball: brief red flicker so the player sees the miss. */
  whiff(): void { this.whiffT = 1; }

  /** Muzzle position of each cannon barrel. */
  muzzles(): { x: number; y: number }[] {
    const o = this.width / 2 - 18;
    return [{ x: this.x - o, y: this.y - 26 }, { x: this.x + o, y: this.y - 26 }];
  }

  squash(): void {
    this.scene.tweens.killTweensOf(this.root);
    this.root.setScale(1, 1);
    this.scene.tweens.add({ targets: this.root, scaleY: 0.72, scaleX: 1.06, duration: 60, yoyo: true, ease: 'Sine.easeOut' });
  }

  pulse(color: number): void {
    const g = this.scene.add.image(this.x, this.y, 'pad_glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(19)
      .setDisplaySize(this.width + 110, 100).setAlpha(1);
    this.scene.tweens.add({ targets: g, alpha: 0, displayWidth: this.width + 260, displayHeight: 170, duration: 360, ease: 'Cubic.easeOut', onComplete: () => g.destroy() });
  }

  private layout(): void {
    const w = this.width, h = this.h;
    const cap = 30;
    this.l.setDisplaySize(cap, h).setX(-w / 2 + cap / 2);
    this.r.setDisplaySize(cap, h).setX(w / 2 - cap / 2);
    this.m.setDisplaySize(Math.max(1, w - cap * 2 + 1), h).setX(0);
    this.strip.setDisplaySize(Math.max(8, w - 52), 5).setY(1);
    this.glow.setDisplaySize(w + 70, 76);
    this.armGlow.setDisplaySize(w + 170, 130);
    this.flash[0].setDisplaySize(cap, h).setX(-w / 2 + cap / 2);
    this.flash[2].setDisplaySize(cap, h).setX(w / 2 - cap / 2);
    this.flash[1].setDisplaySize(Math.max(1, w - cap * 2 + 1), h).setX(0);
    const o = w / 2 - 18;
    this.barrels[0].setX(-o);
    this.barrels[1].setX(o);
  }

  update(dt: number): void {
    this.t += dt;
    if (Math.abs(this.width - this.targetWidth) > 0.4) {
      this.width += (this.targetWidth - this.width) * Math.min(1, 12 * dt);
      this.layout();
    }
    this.vx = dt > 0 ? (this.x - this.lastX) / dt : 0;
    this.lastX = this.x;
    this.root.setPosition(this.x, this.y);

    // the charge stays lit for exactly the timing window, then fades
    this.armT = Math.max(0, this.armT - dt / FORCE_ARM_WINDOW);
    this.whiffT = Math.max(0, this.whiffT - dt * 3.5);
    this.armGlow.setAlpha(this.armT);
    this.flash.forEach((f) => f.setAlpha(this.armT * 0.95));
    const dimmed = this.locked && this.armT <= 0;
    this.strip.setTint(this.armT > 0 ? 0xffffff : this.whiffT > 0 ? 0xff3b5c : this.baseColor);
    this.strip.setAlpha(dimmed ? 0.35 : this.armT > 0 ? 1 : 0.9 + Math.sin(this.t * 6) * 0.1);
    this.glow.setAlpha(dimmed ? 0.35 : 0.8 + Math.sin(this.t * 4) * 0.12);
  }

  destroy(): void { this.root.destroy(); }
}
