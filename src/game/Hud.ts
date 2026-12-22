import Phaser from 'phaser';
import { HUD_H, UI, W } from '../config';
import { POWERUPS, PHASE_INFO } from '../data/powerups';
import type { LevelDef, PowerUpType } from '../types';
import { label } from '../ui/widgets';

export interface Chip {
  id: string;
  icon: string;
  remaining: number; // seconds, or -1 for "no timer"
  total: number;
  color: number;
  tint?: number;
}

interface ChipView {
  c: Phaser.GameObjects.Container;
  icon: Phaser.GameObjects.Image;
  bar: Phaser.GameObjects.Graphics;
}

export class Hud {
  private score = 0;
  private shown = 0;
  private scoreText: Phaser.GameObjects.Text;
  private comboText: Phaser.GameObjects.Text;
  private hearts: Phaser.GameObjects.Image[] = [];
  private bossHearts: Phaser.GameObjects.Image[] = [];
  private chips = new Map<string, ChipView>();
  private root: Phaser.GameObjects.Container;

  constructor(private scene: Phaser.Scene, level: LevelDef, lives: number, onPause: () => void) {
    const accent = level.world === 1 ? UI.cyan : 0xff8a2b;
    const g = scene.add.graphics();
    g.fillGradientStyle(0x0c1240, 0x0c1240, 0x050720, 0x050720, 0.96);
    g.fillRect(0, 0, W, HUD_H);
    g.fillStyle(accent, 0.12);
    g.fillRect(0, HUD_H - 10, W, 10);
    g.lineStyle(6, accent, 0.18);
    g.lineBetween(0, HUD_H, W, HUD_H);
    g.lineStyle(2.5, accent, 1);
    g.lineBetween(0, HUD_H, W, HUD_H);

    // pause button
    const pb = scene.add.graphics();
    pb.fillStyle(0x141c4c, 1);
    pb.fillCircle(0, 0, 26);
    pb.lineStyle(2.5, accent, 1);
    pb.strokeCircle(0, 0, 26);
    pb.fillStyle(0xffffff, 1);
    pb.fillRoundedRect(-9, -11, 6.5, 22, 2);
    pb.fillRoundedRect(2.5, -11, 6.5, 22, 2);
    const pz = scene.add.zone(0, 0, 70, 70).setInteractive({ useHandCursor: true });
    const pc = scene.add.container(48, 40, [pb, pz]);
    pz.on('pointerup', onPause);
    pz.on('pointerover', () => scene.tweens.add({ targets: pc, scale: 1.1, duration: 100 }));
    pz.on('pointerout', () => scene.tweens.add({ targets: pc, scale: 1, duration: 100 }));

    const lvl = label(scene, 92, 30, `LEVEL ${level.id}`, { size: 26, origin: [0, 0.5], color: '#ffffff' });
    const name = label(scene, 92, 60, level.name, { size: 14, origin: [0, 0.5], color: level.world === 1 ? '#7fe3ff' : '#ffb27a' });
    this.scoreText = label(scene, 424, 32, '0', { size: 30, color: '#ffffff', origin: [0.5, 0.5] });
    this.comboText = label(scene, 424, 62, '', { size: 15, color: '#ff7ae8', origin: [0.5, 0.5] });

    for (let i = 0; i < 3; i++) {
      const h = scene.add.image(572 + i * 50, 38, 'heart').setDisplaySize(38, 38);
      this.hearts.push(h);
    }

    this.root = scene.add.container(0, 0, [g, pc, lvl, name, this.scoreText, this.comboText, ...this.hearts]).setDepth(100);

    if (level.boss) {
      const skull = scene.add.image(440, 90, 'skull').setDisplaySize(30, 30);
      const bn = label(scene, 462, 90, level.boss.name, { size: 14, origin: [0, 0.5], color: '#ff9aae' });
      this.root.add([skull, bn]);
      for (let i = 0; i < 3; i++) {
        const h = scene.add.image(634 + i * 34, 90, 'heart_boss').setDisplaySize(28, 28);
        this.bossHearts.push(h);
        this.root.add(h);
      }
    }
    this.setLives(lives, false);
  }

  setScore(s: number): void { this.score = s; }

  setCombo(c: number): void {
    this.comboText.setText(c >= 3 ? `COMBO x${Math.min(5, 1 + Math.floor(c / 4))}  (${c})` : '');
  }

  setLives(n: number, animate = true): void {
    this.hearts.forEach((h, i) => {
      const had = h.texture.key === 'heart';
      const has = i < n;
      h.setTexture(has ? 'heart' : 'heart_off').setDisplaySize(38, 38);
      if (animate && had && !has) {
        this.scene.tweens.add({ targets: h, scale: h.scale * 1.7, alpha: 0.2, duration: 160, yoyo: true });
      }
    });
  }

  setBossLives(n: number): void {
    this.bossHearts.forEach((h, i) => {
      const was = h.texture.key === 'heart_boss';
      const has = i < n;
      h.setTexture(has ? 'heart_boss' : 'heart_off').setDisplaySize(28, 28);
      if (was && !has) this.scene.tweens.add({ targets: h, scale: h.scale * 1.8, duration: 160, yoyo: true });
    });
  }

  setChips(chips: Chip[]): void {
    // remove stale
    for (const [id, v] of this.chips) {
      if (!chips.some((c) => c.id === id)) { v.c.destroy(); this.chips.delete(id); }
    }
    chips.forEach((chip, i) => {
      let v = this.chips.get(chip.id);
      if (!v) {
        const icon = this.scene.add.image(0, 0, chip.icon).setDisplaySize(30, 30);
        const bar = this.scene.add.graphics();
        const c = this.scene.add.container(0, 0, [icon, bar]);
        this.root.add(c);
        c.setScale(0.2);
        this.scene.tweens.add({ targets: c, scale: 1, duration: 200, ease: 'Back.easeOut' });
        v = { c, icon, bar };
        this.chips.set(chip.id, v);
      }
      if (chip.tint !== undefined) v.icon.setTint(chip.tint); else v.icon.clearTint();
      if (v.icon.texture.key !== chip.icon) v.icon.setTexture(chip.icon).setDisplaySize(30, 30);
      v.c.setPosition(46 + i * 46, 88);
      const frac = chip.remaining < 0 ? 1 : Math.max(0, Math.min(1, chip.remaining / chip.total));
      v.bar.clear();
      v.bar.fillStyle(0x0a0f2c, 1);
      v.bar.fillRoundedRect(-17, 17, 34, 5, 2.5);
      const low = chip.remaining >= 0 && chip.remaining < 3;
      v.bar.fillStyle(low && Math.floor(this.scene.time.now / 160) % 2 ? 0xffffff : chip.color, 1);
      v.bar.fillRoundedRect(-17, 17, 34 * frac, 5, 2.5);
    });
  }

  update(dt: number): void {
    if (this.shown !== this.score) {
      this.shown += Math.ceil((this.score - this.shown) * Math.min(1, 10 * dt));
      if (Math.abs(this.score - this.shown) < 2) this.shown = this.score;
      this.scoreText.setText(this.shown.toLocaleString('en-US'));
    }
  }

  chipFor(type: PowerUpType, remaining: number, total: number): Chip {
    const d = POWERUPS[type];
    return { id: type, icon: `pu_${type}`, remaining, total, color: d.color };
  }

  forceChip(phase: number, remaining: number, total: number): Chip {
    const info = PHASE_INFO[phase];
    return { id: 'force', icon: 'fist', remaining, total, color: info.color, tint: info.color };
  }
}
