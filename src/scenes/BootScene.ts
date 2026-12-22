import { H, UI, W } from '../config';
import { generateTextures } from '../systems/textures';
import { BaseScene, label } from '../ui/widgets';

export class BootScene extends BaseScene {
  constructor() { super('BootScene'); }

  create(): void {
    this.setupCamera();
    label(this, W / 2, H / 2, 'LOADING', { size: 26, color: '#22d3ff', spacing: 6 });
    // let one frame render, then build all procedural art
    this.time.delayedCall(60, () => {
      generateTextures(this);
      document.getElementById('boot')?.classList.add('done');
      this.cameras.main.setBackgroundColor(UI.bg);
      this.scene.start('MenuScene');
    });
  }
}
