import { UI, W, TOTAL_LEVELS } from '../config';
import { BOSS_LEVELS, getLevel } from '../data/levels';
import { audio } from '../systems/audio';
import { save } from '../systems/save';
import { BaseScene, Button, backdrop, go, label } from '../ui/widgets';

const CARD_W = 124, CARD_H = 168, GAP_X = 16, GAP_Y = 18;

export class LevelSelectScene extends BaseScene {
  constructor() { super('LevelSelectScene'); }
  private bg!: { update: (dt: number) => void };

  create(): void {
    this.setupCamera();
    this.cameras.main.fadeIn(300, 5, 6, 15);
    this.bg = backdrop(this, save.bossOneBeaten() ? 2 : 1);
    audio.music('menu');

    label(this, W / 2, 84, 'SELECT LEVEL', { size: 46, color: '#ffffff', stroke: '#05060f', strokeW: 6, shadow: '#22d3ff' });
    let total = 0;
    for (let i = 1; i <= TOTAL_LEVELS; i++) total += save.stars(i);
    this.add.image(W / 2 - 62, 138, 'star').setDisplaySize(30, 30);
    label(this, W / 2 - 36, 138, `${total} / ${TOTAL_LEVELS * 3}`, { size: 20, color: '#ffe27a', origin: [0, 0.5], spacing: 2 });

    const startX = (W - (5 * CARD_W + 4 * GAP_X)) / 2 + CARD_W / 2;
    const worlds = [
      { n: 1, name: 'NEON VOID', color: UI.cyan, y: 210 },
      { n: 2, name: 'CRIMSON CORE', color: 0xff8a2b, y: 658 }
    ];
    for (const w of worlds) {
      const g = this.add.graphics();
      g.lineStyle(2, w.color, 0.6);
      g.lineBetween(30, w.y, W - 30, w.y);
      const locked = w.n === 2 && !save.isUnlocked(11);
      const hex = `#${w.color.toString(16).padStart(6, '0')}`;
      const t = label(this, W / 2, w.y, `WORLD ${w.n}  ${w.name}${locked ? '  LOCKED' : ''}`, { size: 20, color: hex, spacing: 3 });
      const bg = this.add.image(W / 2, w.y, 'px').setDisplaySize(t.width + 40, 36).setTint(0x05060f).setAlpha(0.92).setDepth(0);
      bg.setDepth(1); t.setDepth(2);
      for (let i = 0; i < 10; i++) {
        const level = (w.n - 1) * 10 + i + 1;
        const col = i % 5, row = Math.floor(i / 5);
        this.card(level, startX + col * (CARD_W + GAP_X), w.y + 30 + CARD_H / 2 + row * (CARD_H + GAP_Y), w.color);
      }
    }
    new Button(this, W / 2, 1186, 'BACK', () => go(this, 'MenuScene'), { w: 300, h: 74, kind: 'secondary', size: 26 });
    this.input.keyboard!.on('keydown-ESC', () => go(this, 'MenuScene'));
  }

  private card(level: number, x: number, y: number, worldColor: number): void {
    const def = getLevel(level);
    const boss = BOSS_LEVELS.includes(level);
    const unlocked = save.isUnlocked(level);
    const stars = save.stars(level);
    const edge = boss ? 0xff3b5c : worldColor;
    const g = this.add.graphics();
    const c = this.add.container(x, y, [g]);
    const hw = CARD_W / 2, hh = CARD_H / 2;

    const draw = (hot: boolean) => {
      g.clear();
      if (unlocked) {
        g.fillStyle(edge, hot ? 0.25 : 0.1);
        g.fillRoundedRect(-hw - 5, -hh - 5, CARD_W + 10, CARD_H + 10, 22);
        g.fillGradientStyle(boss ? 0x4a1030 : 0x1c2872, boss ? 0x4a1030 : 0x1c2872, 0x090d2e, 0x090d2e, 1);
        g.fillRoundedRect(-hw, -hh, CARD_W, CARD_H, 18);
        g.lineStyle(hot ? 3.5 : 2.5, edge, 1);
        g.strokeRoundedRect(-hw, -hh, CARD_W, CARD_H, 18);
      } else {
        g.fillStyle(0x0a0e28, 0.92);
        g.fillRoundedRect(-hw, -hh, CARD_W, CARD_H, 18);
        g.lineStyle(2, 0x2a3466, 1);
        g.strokeRoundedRect(-hw, -hh, CARD_W, CARD_H, 18);
      }
    };
    draw(false);

    if (unlocked) {
      c.add(label(this, 0, -34, String(level), { size: 50, color: '#ffffff', stroke: '#05060f', strokeW: 5 }));
      c.add(label(this, 0, 16, def.name, { size: 11, color: boss ? '#ff9aae' : '#9fb0dc', spacing: 1 }));
      for (let i = 0; i < 3; i++) c.add(this.add.image(-34 + i * 34, 58, i < stars ? 'star' : 'star_off').setDisplaySize(30, 30));
      if (boss) c.add(this.add.image(0, -hh + 18, 'skull').setDisplaySize(26, 26));
    } else {
      c.add(this.add.image(0, -14, 'lock').setDisplaySize(46, 50));
      c.add(label(this, 0, 40, String(level), { size: 24, color: '#56648f' }));
      c.add(label(this, 0, 68, boss ? 'BOSS' : '', { size: 11, color: '#7a4458', spacing: 2 }));
    }

    const zone = this.add.zone(0, 0, CARD_W, CARD_H).setInteractive({ useHandCursor: unlocked });
    c.add(zone);
    zone.on('pointerover', () => {
      if (!unlocked) return;
      draw(true);
      audio.play('hover');
      this.tweens.add({ targets: c, scale: 1.07, duration: 110, ease: 'Sine.easeOut' });
    });
    zone.on('pointerout', () => { draw(false); this.tweens.add({ targets: c, scale: 1, duration: 110 }); });
    zone.on('pointerup', () => {
      if (!unlocked) {
        audio.play('powerdown');
        this.tweens.add({ targets: c, x: x + 6, duration: 40, yoyo: true, repeat: 3, onComplete: () => c.setX(x) });
        return;
      }
      audio.play('click');
      go(this, 'GameScene', { level });
    });
  }

  update(_t: number, d: number): void { this.bg.update(Math.min(d, 50) / 1000); }
}
