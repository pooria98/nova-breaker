import { UI, W } from '../config';
import { getLevel } from '../data/levels';
import { audio } from '../systems/audio';
import { BaseScene, Button, Panel, dim, label, volumeRow } from '../ui/widgets';

export class PauseScene extends BaseScene {
  constructor() { super('PauseScene'); }
  private level = 1;

  init(data: { level: number }): void { this.level = data.level; }

  create(): void {
    this.setupCamera();
    const cam = this.cameras.main;
    cam.setBackgroundColor('rgba(0,0,0,0)');
    cam.setAlpha(0);
    this.tweens.add({ targets: cam, alpha: 1, duration: 170 });

    const def = getLevel(this.level);
    const accent = def.world === 1 ? UI.cyan : 0xff8a2b;
    dim(this, 0.76);
    new Panel(this, W / 2, 640, 590, 880, accent, UI.panel, 0.95);

    label(this, W / 2, 262, 'PAUSED', { size: 54, color: '#ffffff', stroke: '#05060f', strokeW: 6, shadow: def.world === 1 ? '#22d3ff' : '#ff8a2b' });
    label(this, W / 2, 326, `LEVEL ${this.level}  ${def.boss ? def.boss.name : def.name}`, { size: 17, color: '#9fb0dc', spacing: 2 });

    new Button(this, W / 2, 430, 'RESUME', () => this.resume(), { w: 470, h: 84, size: 32 });
    new Button(this, W / 2, 528, 'RESTART', () => this.restart(), { w: 470, h: 78, kind: 'secondary', size: 26 });

    const g = this.add.graphics();
    g.lineStyle(2, 0x2a3466, 1);
    g.lineBetween(120, 600, W - 120, 600);
    volumeRow(this, 654, 'MUSIC', 'music');
    volumeRow(this, 726, 'EFFECTS', 'sfx');
    g.lineBetween(120, 786, W - 120, 786);

    new Button(this, W / 2, 866, 'LEVEL SELECT', () => this.leave('LevelSelectScene'), { w: 470, h: 78, kind: 'secondary', size: 26 });
    new Button(this, W / 2, 962, 'MAIN MENU', () => this.leave('MenuScene'), { w: 470, h: 78, kind: 'ghost', size: 26 });

    this.input.keyboard!.on('keydown-P', () => this.resume());
    this.input.keyboard!.on('keydown-ESC', () => this.resume());
  }

  private resume(): void {
    audio.play('click');
    this.scene.resume('GameScene');
    this.scene.stop();
  }

  private restart(): void {
    this.scene.stop('GameScene');
    this.scene.start('GameScene', { level: this.level });
  }

  private leave(key: string): void {
    this.scene.stop('GameScene');
    this.scene.start(key);
  }
}
