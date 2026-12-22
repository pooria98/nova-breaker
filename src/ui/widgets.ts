import Phaser from 'phaser';
import { FONT, RES, UI, W, H, clamp, css } from '../config';
import { audio } from '../systems/audio';
import { save } from '../systems/save';

/** Converts a pointer to logical (720x1280) coordinates. */
export const lx = (p: Phaser.Input.Pointer): number => p.x / RES;
export const ly = (p: Phaser.Input.Pointer): number => p.y / RES;

/** Every scene extends this so the camera maps 720x1280 logical units onto the 1.5x canvas. */
export class BaseScene extends Phaser.Scene {
  protected setupCamera(): void {
    const cam = this.cameras.main;
    cam.setZoom(RES);
    cam.centerOn(W / 2, H / 2);
    cam.setBackgroundColor(UI.bg);
  }
}

export interface LabelOpts {
  size?: number;
  color?: string;
  stroke?: string;
  strokeW?: number;
  origin?: [number, number];
  align?: 'left' | 'center' | 'right';
  wrap?: number;
  spacing?: number;
  shadow?: string;
}

export function label(scene: Phaser.Scene, x: number, y: number, text: string, o: LabelOpts = {}): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, text, {
    fontFamily: FONT,
    fontSize: `${o.size ?? 24}px`,
    color: o.color ?? UI.text,
    align: o.align ?? 'center',
    resolution: RES,
    wordWrap: o.wrap ? { width: o.wrap } : undefined,
    letterSpacing: o.spacing ?? 0
  } as Phaser.Types.GameObjects.Text.TextStyle);
  const [ox, oy] = o.origin ?? [0.5, 0.5];
  t.setOrigin(ox, oy);
  if (o.stroke) t.setStroke(o.stroke, o.strokeW ?? 4);
  if (o.shadow) t.setShadow(0, 0, o.shadow, 12, true, true);
  return t;
}

export type BtnKind = 'primary' | 'secondary' | 'danger' | 'ghost';
const KIND_COLORS: Record<BtnKind, { a: number; b: number; edge: number; text: string }> = {
  primary:   { a: 0x1aa7d6, b: 0x0b4f9e, edge: 0x7ff0ff, text: '#ffffff' },
  secondary: { a: 0x2a3466, b: 0x141a3c, edge: 0x6f86d6, text: '#dbe6ff' },
  danger:    { a: 0xc4264a, b: 0x6a0f2a, edge: 0xff8aa0, text: '#ffffff' },
  ghost:     { a: 0x10163a, b: 0x080b22, edge: 0x3b4a85, text: '#9fb0dc' }
};

export interface ButtonOpts {
  w?: number;
  h?: number;
  kind?: BtnKind;
  size?: number;
  accent?: number;
}

export class Button extends Phaser.GameObjects.Container {
  private g: Phaser.GameObjects.Graphics;
  private txt: Phaser.GameObjects.Text;
  private zone: Phaser.GameObjects.Zone;
  private kind: BtnKind;
  private bw: number;
  private bh: number;
  private hot = false;
  private accent?: number;
  enabled = true;

  constructor(scene: Phaser.Scene, x: number, y: number, text: string, onClick: () => void, o: ButtonOpts = {}) {
    super(scene, x, y);
    this.bw = o.w ?? 420;
    this.bh = o.h ?? 84;
    this.kind = o.kind ?? 'primary';
    this.accent = o.accent;
    this.g = scene.add.graphics();
    this.txt = label(scene, 0, 1, text, { size: o.size ?? 28, color: KIND_COLORS[this.kind].text, spacing: 2 });
    this.zone = scene.add.zone(0, 0, this.bw, this.bh).setInteractive({ useHandCursor: true });
    this.add([this.g, this.txt, this.zone]);
    this.setSize(this.bw, this.bh);
    this.draw();
    scene.add.existing(this);

    this.zone.on('pointerover', () => {
      if (!this.enabled) return;
      this.hot = true;
      audio.play('hover');
      this.draw();
      scene.tweens.add({ targets: this, scale: 1.045, duration: 110, ease: 'Sine.easeOut' });
    });
    this.zone.on('pointerout', () => {
      this.hot = false;
      this.draw();
      scene.tweens.add({ targets: this, scale: 1, duration: 110, ease: 'Sine.easeOut' });
    });
    this.zone.on('pointerdown', () => {
      if (!this.enabled) return;
      scene.tweens.add({ targets: this, scale: 0.95, duration: 70, yoyo: true, ease: 'Sine.easeOut' });
    });
    this.zone.on('pointerup', () => {
      if (!this.enabled) return;
      audio.play('click');
      onClick();
    });
  }

  setLabel(t: string): this { this.txt.setText(t); return this; }

  setEnabled(v: boolean): this {
    this.enabled = v;
    this.setAlpha(v ? 1 : 0.45);
    return this;
  }

  private draw(): void {
    const c = KIND_COLORS[this.kind];
    const w = this.bw, h = this.bh, g = this.g;
    const edge = this.accent ?? c.edge;
    g.clear();
    g.fillStyle(edge, this.hot ? 0.22 : 0.1);
    g.fillRoundedRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 20);
    g.fillGradientStyle(c.a, c.a, c.b, c.b, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 16);
    g.fillStyle(0xffffff, this.hot ? 0.16 : 0.08);
    g.fillRoundedRect(-w / 2 + 4, -h / 2 + 4, w - 8, h / 2 - 4, { tl: 12, tr: 12, bl: 4, br: 4 });
    g.lineStyle(this.hot ? 3 : 2, edge, this.hot ? 1 : 0.85);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 16);
  }
}

export class Panel extends Phaser.GameObjects.Graphics {
  constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number, edge = UI.cyan, fill = UI.panel, alpha = 0.92) {
    super(scene);
    this.setPosition(x, y);
    this.fillStyle(0x000000, 0.35);
    this.fillRoundedRect(-w / 2 + 6, -h / 2 + 12, w, h, 26);
    this.fillGradientStyle(fill, fill, 0x05071c, 0x05071c, alpha);
    this.fillRoundedRect(-w / 2, -h / 2, w, h, 26);
    this.lineStyle(4, edge, 0.28);
    this.strokeRoundedRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 29);
    this.lineStyle(2.5, edge, 0.95);
    this.strokeRoundedRect(-w / 2, -h / 2, w, h, 26);
    scene.add.existing(this);
  }
}

export class Slider extends Phaser.GameObjects.Container {
  private g: Phaser.GameObjects.Graphics;
  private val: number;
  private dragging = false;

  constructor(scene: Phaser.Scene, x: number, y: number, private sw: number, value: number, private onChange: (v: number) => void, private color = UI.cyan) {
    super(scene, x, y);
    this.val = clamp(value, 0, 1);
    this.g = scene.add.graphics();
    const zone = scene.add.zone(0, 0, sw + 50, 56).setInteractive({ useHandCursor: true });
    this.add([this.g, zone]);
    this.setSize(sw + 50, 56);
    scene.add.existing(this);
    this.draw();

    const setFrom = (p: Phaser.Input.Pointer) => {
      const left = this.x - this.sw / 2;
      this.val = clamp((lx(p) - left) / this.sw, 0, 1);
      this.draw();
      this.onChange(this.val);
    };
    zone.on('pointerdown', (p: Phaser.Input.Pointer) => { this.dragging = true; setFrom(p); });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (this.dragging && p.isDown) setFrom(p); });
    scene.input.on('pointerup', () => {
      if (this.dragging) { this.dragging = false; audio.play('click'); }
    });
  }

  get value(): number { return this.val; }

  private draw(): void {
    const g = this.g, w = this.sw;
    g.clear();
    g.fillStyle(0x0a0f2c, 1);
    g.fillRoundedRect(-w / 2, -8, w, 16, 8);
    g.lineStyle(2, 0x3b4a85, 1);
    g.strokeRoundedRect(-w / 2, -8, w, 16, 8);
    const fw = Math.max(16, w * this.val);
    g.fillGradientStyle(this.color, this.color, 0xf02bd0, 0xf02bd0, 1);
    g.fillRoundedRect(-w / 2, -8, fw, 16, 8);
    const kx = -w / 2 + w * this.val;
    g.fillStyle(this.color, 0.25);
    g.fillCircle(kx, 0, 22);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(kx, 0, 14);
    g.lineStyle(3, this.color, 1);
    g.strokeCircle(kx, 0, 14);
  }
}

export class Toggle extends Phaser.GameObjects.Container {
  private g: Phaser.GameObjects.Graphics;
  private isOn: boolean;

  constructor(scene: Phaser.Scene, x: number, y: number, value: boolean, private onChange: (v: boolean) => void) {
    super(scene, x, y);
    this.isOn = value;
    this.g = scene.add.graphics();
    const zone = scene.add.zone(0, 0, 110, 56).setInteractive({ useHandCursor: true });
    this.add([this.g, zone]);
    this.setSize(110, 56);
    scene.add.existing(this);
    this.draw();
    zone.on('pointerup', () => {
      this.isOn = !this.isOn;
      audio.play('click');
      this.draw();
      this.onChange(this.isOn);
    });
  }

  private draw(): void {
    const g = this.g;
    g.clear();
    g.fillStyle(this.isOn ? 0x1aa7d6 : 0x141a3c, 1);
    g.fillRoundedRect(-48, -22, 96, 44, 22);
    g.lineStyle(2.5, this.isOn ? 0x7ff0ff : 0x3b4a85, 1);
    g.strokeRoundedRect(-48, -22, 96, 44, 22);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(this.isOn ? 26 : -26, 0, 15);
  }
}

/** Dim full-screen backdrop used by overlay scenes. */
export function dim(scene: Phaser.Scene, alpha = 0.72): Phaser.GameObjects.Image {
  return scene.add.image(W / 2, H / 2, 'px').setDisplaySize(W + 4, H + 4).setTint(0x02030c).setAlpha(alpha).setInteractive();
}

/** Scene-to-scene transition helper. */
export function go(scene: Phaser.Scene, key: string, data?: object, ms = 260): void {
  const cam = scene.cameras.main;
  cam.fadeOut(ms, 5, 6, 15);
  cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => scene.scene.start(key, data));
}

export function backdrop(scene: Phaser.Scene, world: 1 | 2): { update: (dt: number) => void } {
  scene.add.image(0, 0, `bg${world}`).setOrigin(0).setScale(1 / RES).setDepth(-30);
  const layers = [
    { key: 'stars_far', speed: 6, a: 0.7 },
    { key: 'stars_near', speed: 16, a: 0.9 }
  ].map((l) => {
    const a = scene.add.image(0, 0, l.key).setOrigin(0).setScale(1 / RES).setDepth(-20).setAlpha(l.a);
    const b = scene.add.image(0, -H, l.key).setOrigin(0).setScale(1 / RES).setDepth(-20).setAlpha(l.a);
    return { a, b, speed: l.speed, ofs: 0 };
  });
  return {
    update(dt: number) {
      for (const l of layers) {
        l.ofs = (l.ofs + l.speed * dt) % H;
        l.a.y = l.ofs;
        l.b.y = l.ofs - H;
      }
    }
  };
}

export function volumeRow(scene: Phaser.Scene, y: number, title: string, kind: 'music' | 'sfx', x = W / 2): void {
  label(scene, x - 250, y, title, { size: 22, origin: [0, 0.5], color: UI.text });
  new Slider(scene, x + 110, y, 250, save.settings[kind], (v) => {
    save.setSetting(kind, v);
    audio.applyVolumes();
  });
}

export const hexStr = css;
