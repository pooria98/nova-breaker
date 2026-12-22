import './style.css';
import Phaser from 'phaser';
import { FONT, H, RES, W } from './config';
import { audio } from './systems/audio';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { LevelSelectScene } from './scenes/LevelSelectScene';
import { HowToPlayScene } from './scenes/HowToPlayScene';
import { OptionsScene } from './scenes/OptionsScene';
import { GameScene } from './scenes/GameScene';
import { PauseScene } from './scenes/PauseScene';
import { LevelCompleteScene } from './scenes/LevelCompleteScene';
import { GameOverScene } from './scenes/GameOverScene';

async function start(): Promise<void> {
  // The custom font must be ready before any Phaser text (or canvas texture text) is drawn.
  try {
    await Promise.race([
      Promise.all([document.fonts.load(`28px ${FONT}`), document.fonts.ready]),
      new Promise((r) => setTimeout(r, 4000))
    ]);
  } catch {
    /* fall back to the system font */
  }

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: W * RES,
    height: H * RES,
    backgroundColor: '#05060f',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [BootScene, MenuScene, LevelSelectScene, HowToPlayScene, OptionsScene, GameScene, PauseScene, LevelCompleteScene, GameOverScene],
    input: { activePointers: 3 },
    audio: { noAudio: true }, // sound is synthesised with the Web Audio API (systems/audio.ts)
    render: { antialias: true, powerPreference: 'high-performance' },
    banner: false,
    disableContextMenu: true
  });

  const unlock = (): void => audio.unlock();
  (['pointerdown', 'keydown', 'touchend'] as const).forEach((ev) => window.addEventListener(ev, unlock, { capture: true }));
  // handy for debugging / automated tests
  Object.assign(window, { __game: game, __audio: audio });
}

void start();
