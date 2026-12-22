import Phaser from 'phaser';
import { TOTAL_LEVELS, UI, W } from '../config';
import { getLevel } from '../data/levels';
import { audio } from '../systems/audio';
import { FX } from '../systems/fx';
import { BaseScene, Button, Panel, dim, label } from '../ui/widgets';

interface Data { level: number; score: number; bonus: number; total: number; stars: number; best: number; newBest: boolean; boss: boolean }

export class LevelCompleteScene extends BaseScene {
  constructor() { super('LevelCompleteScene'); }
  private d!: Data;
  private fx!: FX;

  init(data: Data): void { this.d = data; }

  create(): void {
    this.setupCamera();
    const cam = this.cameras.main;
    cam.setBackgroundColor('rgba(0,0,0,0)');
    cam.setAlpha(0);
    this.tweens.add({ targets: cam, alpha: 1, duration: 300 });
    this.fx = new FX(this, 40);
    const d = this.d;
    const def = getLevel(d.level);
    const last = d.level >= TOTAL_LEVELS;
    const accent = d.boss ? 0xff8a2b : 0x2bd96b;

    dim(this, 0.78);
    new Panel(this, W / 2, 652, 610, 884, accent, UI.panel, 0.96);

    const title = last ? 'CAMPAIGN COMPLETE' : d.boss ? 'BOSS DEFEATED' : 'LEVEL CLEARED';
    label(this, W / 2, 268, title, { size: last ? 36 : 44, color: '#ffffff', stroke: '#05060f', strokeW: 6, shadow: d.boss ? '#ff8a2b' : '#2bd96b' });
    label(this, W / 2, 330, `LEVEL ${d.level}  ${d.boss ? def.boss!.name : def.name}`, { size: 17, color: '#9fb0dc', spacing: 2 });

    // stars
    for (let i = 0; i < 3; i++) {
      const on = i < d.stars;
      const s = this.add.image(W / 2 + (i - 1) * 118, 440, on ? 'star' : 'star_off').setDisplaySize(on ? 96 : 84, on ? 96 : 84).setScale(0).setAlpha(on ? 1 : 0.9);
      const target = on ? 96 / s.width : 84 / s.width;
      this.tweens.add({
        targets: s, scale: target, duration: 420, delay: 500 + i * 330, ease: 'Back.easeOut',
        onStart: () => {
          if (!on) return;
          audio.play('star', i);
          this.fx.burst(s.x, s.y, { count: 22, color: [0xffffff, 0xffcc1f], speed: [80, 330], life: [0.35, 0.8], size: [0.4, 0.9] });
          this.fx.ring(s.x, s.y, 0xffcc1f, 0.1, 0.9, 420);
        }
      });
    }

    // stats
    const rows: [string, number][] = [['SCORE', d.score], ['LIFE BONUS', d.bonus]];
    rows.forEach(([k, v], i) => {
      label(this, 120, 560 + i * 46, k, { size: 20, origin: [0, 0.5], color: '#a9b8e0' });
      const t = label(this, W - 120, 560 + i * 46, '0', { size: 22, origin: [1, 0.5] });
      this.countUp(t, v, 700 + i * 150);
    });
    const g = this.add.graphics();
    g.lineStyle(2, 0x2a3466, 1);
    g.lineBetween(110, 636, W - 110, 636);
    label(this, 120, 682, 'TOTAL', { size: 26, origin: [0, 0.5], color: '#ffffff' });
    const tot = label(this, W - 120, 682, '0', { size: 36, origin: [1, 0.5], color: '#ffe27a' });
    this.countUp(tot, d.total, 1000);
    if (d.newBest) {
      const nb = label(this, W / 2, 748, 'NEW BEST', { size: 24, color: '#ff7ae8', spacing: 4, stroke: '#05060f', strokeW: 5 }).setAlpha(0);
      this.tweens.add({ targets: nb, alpha: 1, duration: 300, delay: 1500 });
      this.tweens.add({ targets: nb, scale: 1.12, duration: 520, yoyo: true, repeat: -1, delay: 1500 });
    } else {
      label(this, W / 2, 748, `BEST ${d.best.toLocaleString('en-US')}`, { size: 17, color: '#8fa0c8', spacing: 2 });
    }
    if (d.level === 10) {
      label(this, W / 2, 800, 'WORLD 2 UNLOCKED: CRIMSON CORE', { size: 16, color: '#ffb27a', spacing: 2 });
    }
    if (last) label(this, W / 2, 800, 'YOU DEFEATED THE OVERLORD', { size: 16, color: '#ffb27a', spacing: 2 });

    // buttons: NEXT LEVEL and MAIN MENU
    let y = 862;
    if (!last) {
      new Button(this, W / 2, y, 'NEXT LEVEL', () => this.next(d.level + 1), { w: 480, h: 92, size: 32 });
      y += 102;
    } else {
      new Button(this, W / 2, y, 'LEVEL SELECT', () => this.leave('LevelSelectScene'), { w: 480, h: 86, size: 28 });
      y += 102;
    }
    new Button(this, W / 2, y, 'MAIN MENU', () => this.leave('MenuScene'), { w: 480, h: 86, kind: 'secondary', size: 28 });
    new Button(this, W / 2, y + 88, 'REPLAY LEVEL', () => this.next(d.level), { w: 330, h: 60, kind: 'ghost', size: 18 });

    this.input.keyboard!.on('keydown-ENTER', () => { if (!last) this.next(d.level + 1); });
    if (d.stars === 3) this.time.delayedCall(450, () => this.confetti());
  }

  private countUp(t: Phaser.GameObjects.Text, v: number, delay: number): void {
    const o = { n: 0 };
    this.tweens.add({ targets: o, n: v, duration: 700, delay, ease: 'Cubic.easeOut', onUpdate: () => t.setText(Math.round(o.n).toLocaleString('en-US')) });
  }

  private confetti(): void {
    const cols = [0xff3b5c, 0xffcc1f, 0x2bd96b, 0x22d3ff, 0xf02bd0];
    for (let i = 0; i < 6; i++) {
      this.time.delayedCall(i * 140, () => {
        this.fx.burst(Phaser.Math.Between(120, W - 120), 240, {
          tex: 'shard', count: 16, color: cols[i % cols.length], speed: [100, 420], angle: [Math.PI * 0.1, Math.PI * 0.9],
          life: [0.9, 1.6], size: [0.5, 1], gravity: 500, spin: 10, add: false
        });
      });
    }
  }

  update(_t: number, d: number): void { this.fx.update(Math.min(d, 50) / 1000); }

  private next(level: number): void {
    audio.play('click');
    this.scene.stop('GameScene');
    this.scene.start('GameScene', { level });
  }

  private leave(key: string): void {
    this.scene.stop('GameScene');
    this.scene.start(key);
  }
}
