import Phaser from 'phaser';
import { CELL_H, CELL_W, UI, W } from '../config';
import { BAD_TYPES, GOOD_TYPES, PHASE_INFO, POWERUPS } from '../data/powerups';
import { audio } from '../systems/audio';
import { save } from '../systems/save';
import { BaseScene, Button, Panel, backdrop, go, label } from '../ui/widgets';

const PAGES = ['CONTROLS', 'BRICKS', 'POWER-UPS', 'POWER-DOWNS'];

export class HowToPlayScene extends BaseScene {
  constructor() { super('HowToPlayScene'); }
  private bg!: { update: (dt: number) => void };
  private page = 0;
  private content?: Phaser.GameObjects.Container;
  private title!: Phaser.GameObjects.Text;
  private dots!: Phaser.GameObjects.Graphics;
  private prev!: Button;
  private next!: Button;

  create(): void {
    this.setupCamera();
    this.cameras.main.fadeIn(300, 5, 6, 15);
    this.bg = backdrop(this, save.bossOneBeaten() ? 2 : 1);
    audio.music('menu');
    this.page = 0;
    this.title = label(this, W / 2, 82, '', { size: 42, color: '#ffffff', stroke: '#05060f', strokeW: 6, shadow: '#22d3ff' });
    new Panel(this, W / 2, 609, 664, 974, UI.cyan, UI.panel, 0.88);
    this.dots = this.add.graphics();
    this.prev = new Button(this, 168, 1138, 'PREV', () => this.show(this.page - 1), { w: 230, h: 72, kind: 'secondary', size: 24 });
    this.next = new Button(this, W - 168, 1138, 'NEXT', () => this.show(this.page + 1), { w: 230, h: 72, size: 24 });
    new Button(this, W / 2, 1222, 'BACK', () => go(this, 'MenuScene'), { w: 260, h: 62, kind: 'ghost', size: 22 });
    this.input.keyboard!.on('keydown-ESC', () => go(this, 'MenuScene'));
    this.input.keyboard!.on('keydown-LEFT', () => this.show(this.page - 1));
    this.input.keyboard!.on('keydown-RIGHT', () => this.show(this.page + 1));
    this.show(0);
  }

  private show(p: number): void {
    if (p < 0 || p >= PAGES.length) return;
    this.page = p;
    this.content?.destroy();
    this.title.setText(PAGES[p]);
    this.prev.setEnabled(p > 0);
    this.next.setEnabled(p < PAGES.length - 1);
    this.dots.clear();
    for (let i = 0; i < PAGES.length; i++) {
      this.dots.fillStyle(i === p ? UI.cyan : 0x3b4a85, 1);
      this.dots.fillCircle(W / 2 - 45 + i * 30, 1076, i === p ? 8 : 6);
    }
    const c = this.add.container(0, 0);
    this.content = c;
    [this.pageControls, this.pageBricks, this.pagePowerUps, this.pagePowerDowns][p].call(this, c);
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 200 });
  }

  private row(c: Phaser.GameObjects.Container, y: number, icon: string, size: [number, number], name: string, desc: string, color = '#ffffff'): void {
    const g = this.add.graphics();
    g.fillStyle(0x0a0f30, 0.8);
    g.fillRoundedRect(58, y - 52, W - 116, 104, 16);
    g.lineStyle(1.5, 0x2a3466, 1);
    g.strokeRoundedRect(58, y - 52, W - 116, 104, 16);
    c.add(g);
    c.add(this.add.image(128, y, icon).setDisplaySize(size[0], size[1]));
    c.add(label(this, 196, y - 24, name, { size: 22, origin: [0, 0.5], color }));
    c.add(label(this, 196, y + 8, desc, { size: 14, origin: [0, 0], color: '#a9b8e0', wrap: 450, align: 'left' }));
  }

  private pageControls(c: Phaser.GameObjects.Container): void {
    const lines: [string, string][] = [
      ['MOVE', 'ARROWS / A D / MOUSE / DRAG'],
      ['LAUNCH', 'SPACE / CLICK / TAP'],
      ['FORCE', 'SPACE JUST BEFORE IMPACT'],
      ['PAUSE', 'P / ESC']
    ];
    lines.forEach(([k, v], i) => {
      const y = 228 + i * 66;
      c.add(label(this, 98, y, k, { size: 22, origin: [0, 0.5], color: k === 'FORCE' ? '#ffb21f' : '#7fe3ff' }));
      c.add(label(this, 290, y, v, { size: 16, origin: [0, 0.5], color: '#e8f1ff' }));
    });
    c.add(label(this, W / 2, 530, 'THE FORCE', { size: 26, color: '#ffb21f', spacing: 4 }));
    c.add(label(this, W / 2, 596, 'Press SPACE a moment before the ball touches the paddle. A perfectly timed hit powers the ball up one phase.', { size: 15, color: '#a9b8e0', wrap: 540 }));
    const info = [
      { n: 'FORCE', d: 'Faster ball. Lasts 10 seconds.' },
      { n: 'OVERDRIVE', d: 'Faster still. Lasts 10 seconds.' },
      { n: 'INFERNO', d: 'On fire and fastest. Burns through bricks, 5 seconds.' }
    ];
    info.forEach((it, i) => {
      const y = 722 + i * 104;
      const col = PHASE_INFO[i + 1].color;
      const gl = this.add.image(120, y, 'ball_glow').setTint(col).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(110 + i * 14, 110 + i * 14);
      c.add(gl);
      c.add(this.add.image(120, y, 'ball').setDisplaySize(32, 32));
      c.add(label(this, 200, y - 20, it.n, { size: 24, origin: [0, 0.5], color: `#${col.toString(16).padStart(6, '0')}` }));
      c.add(label(this, 200, y + 6, it.d, { size: 14, origin: [0, 0], color: '#a9b8e0', wrap: 420, align: 'left' }));
      this.tweens.add({ targets: gl, alpha: 0.5, duration: 700 + i * 150, yoyo: true, repeat: -1 });
    });
    c.add(label(this, W / 2, 1018, 'A phase fades if you do not force again. Inferno always ends.', { size: 13, color: '#8fa0c8', wrap: 560 }));
  }

  private pageBricks(c: Phaser.GameObjects.Container): void {
    const rows: [string, string, string, string][] = [
      ['b_cyan', 'REGULAR', '1 hit and it breaks.', '#ffffff'],
      ['g_blue', 'GLASS', '2 hits. The glass shatters first.', '#bfeaff'],
      ['c3_violet', 'CHAINED', '3 hits. The chain cracks, snaps, then the brick breaks.', '#d6adff'],
      ['steel', 'STEEL', 'Unbreakable. Bounce off it and aim around.', '#c7d0e0']
    ];
    rows.forEach(([k, n, d, col], i) => {
      this.row(c, 218 + i * 122, k, [CELL_W * 1.25, CELL_H * 1.25], n, d, col);
    });
    c.add(label(this, W / 2, 742, 'BOSS LEVELS', { size: 28, color: '#ff6d86', spacing: 4 }));
    c.add(this.add.image(W / 2, 806, 'skull').setDisplaySize(52, 52));
    c.add(label(this, W / 2, 908, 'Levels 10 and 20. A boss guards the top wall like a pong opponent. Send the ball past it three times to win.', { size: 15, color: '#e8f1ff', wrap: 540 }));
    c.add(label(this, W / 2, 1000, 'It can only chase one ball at a time and cannot match a forced ball. Use FORCE and MULTIBALL to overwhelm it.', { size: 15, color: '#ffb21f', wrap: 540 }));
  }

  private pagePowerUps(c: Phaser.GameObjects.Container): void {
    GOOD_TYPES.forEach((t, i) => {
      const d = POWERUPS[t];
      this.row(c, 246 + i * 218, `pu_${t}`, [92, 92], d.name, d.desc, `#${d.color.toString(16).padStart(6, '0')}`);
    });
  }

  private pagePowerDowns(c: Phaser.GameObjects.Container): void {
    BAD_TYPES.forEach((t, i) => {
      const d = POWERUPS[t];
      this.row(c, 246 + i * 218, `pu_${t}`, [92, 92], d.name, d.desc, `#${d.color.toString(16).padStart(6, '0')}`);
    });
  }

  update(_t: number, d: number): void { this.bg.update(Math.min(d, 50) / 1000); }
}
