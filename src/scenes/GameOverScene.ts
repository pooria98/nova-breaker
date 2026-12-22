import { UI, W } from '../config';
import { getLevel } from '../data/levels';
import { audio } from '../systems/audio';
import { save } from '../systems/save';
import { BaseScene, Button, Panel, dim, label } from '../ui/widgets';

export class GameOverScene extends BaseScene {
  constructor() { super('GameOverScene'); }
  private d!: { level: number; score: number; boss: boolean };

  init(data: { level: number; score: number; boss: boolean }): void { this.d = data; }

  create(): void {
    this.setupCamera();
    const cam = this.cameras.main;
    cam.setBackgroundColor('rgba(0,0,0,0)');
    cam.setAlpha(0);
    this.tweens.add({ targets: cam, alpha: 1, duration: 300 });
    const def = getLevel(this.d.level);

    dim(this, 0.8);
    new Panel(this, W / 2, 640, 590, 780, UI.red, 0x2a0a1c, 0.96);
    label(this, W / 2, 330, 'GAME OVER', { size: 54, color: '#ff6d86', stroke: '#05060f', strokeW: 7, shadow: '#ff3b5c' });
    label(this, W / 2, 396, `LEVEL ${this.d.level}  ${def.boss ? def.boss.name : def.name}`, { size: 17, color: '#c9a0ad', spacing: 2 });
    label(this, W / 2, 490, 'SCORE', { size: 17, color: '#c9a0ad', spacing: 4 });
    label(this, W / 2, 546, this.d.score.toLocaleString('en-US'), { size: 52, color: '#ffffff' });
    const best = save.best(this.d.level);
    label(this, W / 2, 610, best > 0 ? `BEST ${best.toLocaleString('en-US')}` : 'NO BEST YET', { size: 16, color: '#8fa0c8', spacing: 2 });
    if (this.d.boss) label(this, W / 2, 664, 'Hint: FORCE the ball and use MULTIBALL', { size: 14, color: '#ffb21f', wrap: 480 });

    new Button(this, W / 2, 760, 'TRY AGAIN', () => this.go('GameScene', { level: this.d.level }), { w: 460, h: 88, size: 30 });
    new Button(this, W / 2, 862, 'LEVEL SELECT', () => this.go('LevelSelectScene'), { w: 460, h: 78, kind: 'secondary', size: 24 });
    new Button(this, W / 2, 954, 'MAIN MENU', () => this.go('MenuScene'), { w: 460, h: 78, kind: 'secondary', size: 24 });
    this.input.keyboard!.on('keydown-ENTER', () => this.go('GameScene', { level: this.d.level }));
  }

  private go(key: string, data?: object): void {
    audio.play('click');
    this.scene.stop('GameScene');
    this.scene.start(key, data);
  }
}
