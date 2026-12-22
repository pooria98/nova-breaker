import { UI, W } from '../config';
import { audio } from '../systems/audio';
import { save } from '../systems/save';
import { BaseScene, Button, Panel, Toggle, backdrop, go, label, volumeRow } from '../ui/widgets';

export class OptionsScene extends BaseScene {
  constructor() { super('OptionsScene'); }
  private bg!: { update: (dt: number) => void };

  create(): void {
    this.setupCamera();
    this.cameras.main.fadeIn(300, 5, 6, 15);
    this.bg = backdrop(this, save.bossOneBeaten() ? 2 : 1);
    audio.music('menu');
    label(this, W / 2, 110, 'OPTIONS', { size: 48, color: '#ffffff', stroke: '#05060f', strokeW: 6, shadow: '#22d3ff' });
    new Panel(this, W / 2, 600, 620, 760, UI.cyan, UI.panel, 0.9);

    volumeRow(this, 270, 'MUSIC', 'music');
    volumeRow(this, 360, 'EFFECTS', 'sfx');
    label(this, 110, 456, 'SCREEN SHAKE', { size: 22, origin: [0, 0.5] });
    new Toggle(this, 566, 456, save.settings.shake, (v) => save.setSetting('shake', v));

    const g = this.add.graphics();
    g.lineStyle(2, 0x2a3466, 1);
    g.lineBetween(100, 530, W - 100, 530);

    label(this, W / 2, 580, 'PROGRESS', { size: 18, color: '#8fa0c8', spacing: 4 });
    const unlock = new Button(this, W / 2, 660, 'UNLOCK ALL LEVELS', () => {
      save.unlockAll();
      unlock.setLabel('ALL LEVELS UNLOCKED');
    }, { w: 520, h: 78, kind: 'secondary', size: 22 });

    let armed = false;
    const reset = new Button(this, W / 2, 770, 'RESET PROGRESS', () => {
      if (!armed) {
        armed = true;
        reset.setLabel('TAP AGAIN TO CONFIRM');
        this.time.delayedCall(3000, () => { armed = false; reset.setLabel('RESET PROGRESS'); });
        return;
      }
      save.reset();
      armed = false;
      reset.setLabel('PROGRESS RESET');
    }, { w: 520, h: 78, kind: 'danger', size: 22 });

    label(this, W / 2, 890, 'Your progress is saved in this browser.', { size: 14, color: '#8fa0c8' });
    new Button(this, W / 2, 1100, 'BACK', () => go(this, 'MenuScene'), { w: 360, h: 80, size: 26 });
    this.input.keyboard!.on('keydown-ESC', () => go(this, 'MenuScene'));
  }

  update(_t: number, d: number): void { this.bg.update(Math.min(d, 50) / 1000); }
}
