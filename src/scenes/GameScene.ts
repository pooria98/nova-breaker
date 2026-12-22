import Phaser from 'phaser';
import {
  CELL_H, CELL_W, COLS, FIELD_TOP, FORCE_ARM_WINDOW, FORCE_COOLDOWN, GRID_LEFT, H, LIVES,
  PADDLE_BASE_W, PHASE_TIME, SHIELD_Y, T_CANNON, T_GROW, T_POWERLESS, T_REVERSE, T_SHRINK,
  T_SPEEDUP, CANNON_INTERVAL, UI, W, clamp, PALETTE
} from '../config';
import { getLevel, levelTop, parseLevel } from '../data/levels';
import { BAD_TYPES, GOOD_TYPES, PHASE_INFO, POWERUPS } from '../data/powerups';
import { Ball } from '../game/Ball';
import { Boss } from '../game/Boss';
import { Hud, type Chip } from '../game/Hud';
import { Brick, Missile, PowerUp } from '../game/objects';
import { Paddle } from '../game/Paddle';
import { audio, type Sfx } from '../systems/audio';
import { FX } from '../systems/fx';
import { save } from '../systems/save';
import type { LevelDef, PowerUpType } from '../types';
import { BaseScene, backdrop, label, lx, ly } from '../ui/widgets';

type State = 'intro' | 'ready' | 'playing' | 'ending';

const KEY_SPEED = 940;
const TIPS = [
  'Press SPACE just before the ball hits the paddle to FORCE it.',
  'Force again and again: FORCE, then OVERDRIVE, then INFERNO.',
  'An INFERNO ball burns straight through bricks. Steel still stops it.',
  'Glass breaks in 2 hits, chains need 3. Steel never breaks.',
  'Forced balls and multiball overwhelm bosses.',
  'Catch a shield to survive one missed ball.',
  'Powerless balls bounce but cannot break bricks: dodge the grey capsule.'
];

export class GameScene extends BaseScene {
  constructor() { super('GameScene'); }

  level = 1;
  def!: LevelDef;
  isBoss = false;
  state: State = 'intro';
  grid: (Brick | null)[][] = [];
  gridTop = 0;
  breakableLeft = 0;
  balls: Ball[] = [];
  powerups: PowerUp[] = [];
  missiles: Missile[] = [];
  paddle!: Paddle;
  hud!: Hud;
  fx!: FX;
  boss: Boss | null = null;
  bgFx!: { update: (dt: number) => void };

  lives = LIVES;
  livesLost = 0;
  score = 0;
  eff = { grow: 0, shrink: 0, cannon: 0, speed: 0, reverse: 0, powerless: 0 };
  shield = false;
  private shieldObjs: Phaser.GameObjects.GameObject[] = [];
  private shieldPulse = 0;
  cannonCd = 0;
  forceArm = 0;
  forceCd = 0;
  freeze = 0;
  countdown = 0;
  private lastCount = 0;
  private useKeys = false;
  private pointerX = W / 2;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private hint?: Phaser.GameObjects.Text;
  private tip?: Phaser.GameObjects.Text;
  private countText?: Phaser.GameObjects.Text;
  private forceBtn?: { x: number; y: number; r: number; g: Phaser.GameObjects.Graphics };
  private bossVignette?: Phaser.GameObjects.Image;
  private onBlur = (): void => { if (this.state === 'playing' || this.state === 'ready') this.pauseGame(); };

  init(data: { level?: number }): void {
    this.level = clamp(data?.level ?? 1, 1, 20);
    this.def = getLevel(this.level);
    this.isBoss = !!this.def.boss;
    this.state = 'intro';
    this.grid = [];
    this.balls = [];
    this.powerups = [];
    this.missiles = [];
    this.boss = null;
    this.lives = LIVES;
    this.livesLost = 0;
    this.score = 0;
    this.eff = { grow: 0, shrink: 0, cannon: 0, speed: 0, reverse: 0, powerless: 0 };
    this.shield = false;
    this.shieldObjs = [];
    this.cannonCd = 0;
    this.forceArm = 0;
    this.forceCd = 0;
    this.freeze = 0;
    this.countdown = 0;
    this.lastCount = 0;
    this.useKeys = false;
    this.pointerX = W / 2;
    this.breakableLeft = 0;
  }

  // ───────────────────────────── setup ─────────────────────────────
  create(): void {
    this.setupCamera();
    this.cameras.main.fadeIn(350, 5, 6, 15);
    this.bgFx = backdrop(this, this.def.world);
    this.fx = new FX(this, 60);
    this.buildField();
    this.buildBricks();
    this.paddle = new Paddle(this);
    this.paddle.x = W / 2;
    if (this.isBoss) {
      this.boss = new Boss(this, this.def.boss!);
      this.boss.intro();
    }
    this.hud = new Hud(this, this.def, this.lives, () => this.pauseGame());
    if (this.boss) this.hud.setBossLives(this.boss.lives);
    this.spawnBall(true);
    this.setupInput();
    this.introBanner();

    audio.music(this.isBoss ? (this.def.world === 1 ? 'boss1' : 'boss2') : this.def.world === 1 ? 'world1' : 'world2');

    this.game.events.on(Phaser.Core.Events.BLUR, this.onBlur);
    this.events.on(Phaser.Scenes.Events.RESUME, this.onResume, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.onBlur);
      this.events.off(Phaser.Scenes.Events.RESUME, this.onResume, this);
      this.fx.destroy();
    });
  }

  private accent(): number { return this.def.world === 1 ? UI.cyan : 0xff8a2b; }

  private buildField(): void {
    const accent = this.accent();
    const g = this.add.graphics().setDepth(1);
    g.fillStyle(0x02030c, 0.3);
    g.fillRect(0, FIELD_TOP, W, H - FIELD_TOP);
    g.lineStyle(1, accent, 0.045);
    for (let x = GRID_LEFT; x <= W - GRID_LEFT + 1; x += CELL_W) g.lineBetween(x, FIELD_TOP, x, H);
    for (let y = FIELD_TOP + 30; y < H; y += 60) g.lineBetween(0, y, W, y);
    g.lineStyle(14, accent, 0.1);
    g.lineBetween(4, FIELD_TOP, 4, H);
    g.lineBetween(W - 4, FIELD_TOP, W - 4, H);
    g.lineStyle(3, accent, 0.95);
    g.lineBetween(2, FIELD_TOP, 2, H);
    g.lineBetween(W - 2, FIELD_TOP, W - 2, H);
    // the pit
    g.fillGradientStyle(0xff3b5c, 0xff3b5c, 0xff3b5c, 0xff3b5c, 0, 0, 0.3, 0.3);
    g.fillRect(0, H - 64, W, 64);

    if (this.isBoss) {
      const gg = this.add.graphics().setDepth(2);
      gg.fillGradientStyle(0xff3b5c, 0xff3b5c, 0xff3b5c, 0xff3b5c, 0.5, 0.5, 0, 0);
      gg.fillRect(0, FIELD_TOP, W, 44);
      gg.lineStyle(3, 0xff3b5c, 0.9);
      gg.lineBetween(0, FIELD_TOP + 8, W, FIELD_TOP + 8);
      gg.fillStyle(0xff3b5c, 0.7);
      for (let x = 20; x < W; x += 40) gg.fillTriangle(x, FIELD_TOP + 14, x + 10, FIELD_TOP + 30, x - 10, FIELD_TOP + 30);
      this.tweens.add({ targets: gg, alpha: 0.45, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.bossVignette = this.add.image(W / 2, H / 2, 'glow_soft').setDisplaySize(W * 2.6, H * 1.7).setTint(0xff2040)
        .setAlpha(0.0).setBlendMode(Phaser.BlendModes.ADD).setDepth(0);
    }
  }

  private buildBricks(): void {
    this.gridTop = levelTop(this.def);
    const rows = this.def.rows.length;
    this.grid = Array.from({ length: rows }, () => Array<Brick | null>(COLS).fill(null));
    for (const cell of parseLevel(this.def)) {
      const b = new Brick(this, cell.kind, cell.color, cell.row, cell.col, this.gridTop);
      this.grid[cell.row][cell.col] = b;
      if (b.breakable) this.breakableLeft++;
      // drop-in animation
      b.img.setAlpha(0).setY(b.y - 46).setScale(b.baseSx * 0.7, b.baseSy * 0.7);
      this.tweens.add({
        targets: b.img, y: b.y, alpha: 1, scaleX: b.baseSx, scaleY: b.baseSy,
        duration: 520, delay: 250 + cell.row * 55 + cell.col * 14, ease: 'Back.easeOut'
      });
    }
  }

  private setupInput(): void {
    const kb = this.input.keyboard!;
    kb.addCapture('SPACE,UP,DOWN,LEFT,RIGHT');
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      left: kb.addKey(K.LEFT), right: kb.addKey(K.RIGHT), a: kb.addKey(K.A), d: kb.addKey(K.D)
    };
    kb.on('keydown-SPACE', (e: KeyboardEvent) => { if (!e.repeat) this.onAction(); });
    kb.on('keydown-UP', (e: KeyboardEvent) => { if (!e.repeat) this.onAction(); });
    kb.on('keydown-P', () => this.pauseGame());
    kb.on('keydown-ESC', () => this.pauseGame());
    this.input.mouse?.disableContextMenu();

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      this.useKeys = false;
      this.pointerX = lx(p);
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.useKeys = false;
      this.pointerX = lx(p);
      if (ly(p) < FIELD_TOP) return;
      if (this.forceBtn && Math.hypot(lx(p) - this.forceBtn.x, ly(p) - this.forceBtn.y) < this.forceBtn.r + 14) {
        this.onAction(true);
        return;
      }
      if (p.wasTouch) { if (this.state === 'ready') this.onAction(); return; }
      this.onAction();
    });

    if (this.sys.game.device.input.touch) {
      const x = W - 72, y = H - 56, r = 42;
      const g = this.add.graphics().setDepth(90);
      g.fillStyle(0x0b1030, 0.7); g.fillCircle(x, y, r);
      g.lineStyle(4, 0x4d8dff, 0.95); g.strokeCircle(x, y, r);
      g.lineStyle(2, 0xffffff, 0.35); g.strokeCircle(x, y, r - 8);
      label(this, x, y, 'FORCE', { size: 14, color: '#ffffff' }).setDepth(91);
      this.forceBtn = { x, y, r, g };
    }
  }

  private introBanner(): void {
    const cy = 600;
    const world = this.def.world;
    const t1 = label(this, W / 2, cy - 30, this.isBoss ? 'BOSS BATTLE' : `LEVEL ${this.level}`, {
      size: 62, color: this.isBoss ? '#ff6d86' : '#ffffff', stroke: '#05060f', strokeW: 8, shadow: this.isBoss ? '#ff3b5c' : world === 1 ? '#22d3ff' : '#ff8a2b'
    }).setDepth(80).setAlpha(0).setScale(1.5);
    const t2 = label(this, W / 2, cy + 38, this.isBoss ? this.def.boss!.name : this.def.name, {
      size: 34, color: world === 1 ? '#7fe3ff' : '#ffb27a', stroke: '#05060f', strokeW: 6
    }).setDepth(80).setAlpha(0);
    this.tweens.add({ targets: t1, alpha: 1, scale: 1, duration: 380, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: t2, alpha: 1, duration: 380, delay: 160 });
    this.tweens.add({ targets: [t1, t2], alpha: 0, y: '-=30', duration: 380, delay: 1500, onComplete: () => { t1.destroy(); t2.destroy(); } });
    if (this.isBoss) this.cameras.main.flash(300, 255, 40, 70, true);
    this.time.delayedCall(1850, () => {
      if (this.state !== 'intro') return;
      this.state = 'ready';
      this.showHint();
    });
  }

  private showHint(): void {
    this.hint?.destroy();
    this.tip?.destroy();
    const touch = !!this.forceBtn;
    this.hint = label(this, W / 2, 1062, touch ? 'TAP TO LAUNCH' : 'PRESS SPACE OR CLICK TO LAUNCH', { size: 21, color: '#bff4ff', stroke: '#05060f', strokeW: 6 }).setDepth(80);
    this.tweens.add({ targets: this.hint, alpha: 0.35, duration: 650, yoyo: true, repeat: -1 });
    this.tip = label(this, W / 2, 1008, TIPS[(this.level - 1) % TIPS.length], { size: 15, color: '#9fb0dc', wrap: 560, stroke: '#05060f', strokeW: 4 }).setDepth(80);
  }

  // ───────────────────────────── helpers ─────────────────────────────
  private baseSpeed(): number {
    return (this.isBoss ? 590 : 520) + Math.min(120, (this.level - 1) * 6);
  }

  private targetSpeed(b: Ball): number {
    return this.baseSpeed() * b.phaseSpeed * (this.eff.speed > 0 ? 1.4 : 1);
  }

  private spawnBall(stuck: boolean): Ball {
    const b = new Ball(this, this.paddle ? this.paddle.x : W / 2, 1130);
    b.stuck = stuck;
    b.speed = this.baseSpeed();
    this.balls.push(b);
    return b;
  }

  private brickAt(r: number, c: number): Brick | null {
    if (r < 0 || c < 0 || c >= COLS || r >= this.grid.length) return null;
    const b = this.grid[r][c];
    return b && b.alive ? b : null;
  }

  private brickAtPoint(x: number, y: number): Brick | null {
    const c = Math.floor((x - GRID_LEFT) / CELL_W);
    const r = Math.floor((y - this.gridTop) / CELL_H);
    return this.brickAt(r, c);
  }

  // ───────────────────────────── input actions ─────────────────────────────
  private onAction(forceOnly = false): void {
    if (this.countdown > 0 || this.freeze > 0.2) return;
    if (this.state === 'ready' && !forceOnly) { this.launch(); return; }
    if (this.state === 'playing') this.tryForce();
  }

  private launch(): void {
    const b = this.balls.find((q) => q.stuck);
    if (!b) return;
    b.stuck = false;
    const ang = -Math.PI / 2 + clamp(this.paddle.vx / 4000, -0.22, 0.22) + Phaser.Math.FloatBetween(-0.16, 0.16);
    b.setVelocity(ang, this.baseSpeed());
    this.state = 'playing';
    audio.play('launch');
    this.hint?.destroy(); this.tip?.destroy();
    this.hint = this.tip = undefined;
    this.fx.burst(b.x, b.y, { count: 10, speed: [60, 200], color: [0xffffff, 0x22d3ff], life: [0.2, 0.4], size: [0.3, 0.6] });
  }

  private tryForce(): void {
    if (this.forceCd > 0 || this.forceArm > 0) return;
    this.forceArm = FORCE_ARM_WINDOW;
    this.forceCd = FORCE_ARM_WINDOW + FORCE_COOLDOWN;
    const p = this.paddle;
    p.arm();
    audio.play('armed');
    for (let i = 0; i < 14; i++) {
      this.fx.burst(p.left + 10 + Math.random() * (p.width - 20), p.top, {
        count: 1, angle: [-Math.PI * 0.68, -Math.PI * 0.32], speed: [150, 380],
        color: [0xffffff, 0x7fe3ff], life: [0.18, 0.42], size: [0.3, 0.65]
      });
    }
  }

  pauseGame(): void {
    if (this.state === 'ending' || this.state === 'intro' || this.countdown > 0) return;
    if (this.scene.isPaused()) return;
    this.scene.launch('PauseScene', { level: this.level, boss: this.isBoss });
    this.scene.pause();
  }

  private onResume(): void {
    this.useKeys = false;
    if (this.state === 'playing') {
      this.countdown = 3;
      this.lastCount = 0;
      this.countText?.destroy();
      this.countText = label(this, W / 2, 620, '3', { size: 150, color: '#ffffff', stroke: '#05060f', strokeW: 10, shadow: '#22d3ff' }).setDepth(95);
    }
  }

  // ───────────────────────────── main loop ─────────────────────────────
  update(_t: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.bgFx.update(dt);
    this.fx.update(dt);
    this.hud.update(dt);
    if (this.bossVignette) this.bossVignette.setAlpha(0.05 + Math.sin(this.time.now / 450) * 0.025);

    this.updatePaddle(dt);
    this.paddle.update(dt);

    if (this.countdown > 0) { this.tickCountdown(dt); this.syncVisuals(dt); return; }
    if (this.freeze > 0) { this.freeze -= dt; this.syncVisuals(0); return; }

    this.updateTimers(dt);
    if (this.boss) this.boss.update(dt, this.balls.filter((b) => b.alive));

    if (this.state === 'ready' || this.state === 'playing') {
      for (const b of [...this.balls]) {
        if (!b.alive) continue;
        if (b.stuck) {
          b.x = this.paddle.x;
          b.y = this.paddle.top - b.r - 1;
          continue;
        }
        this.stepBall(b, dt);
      }
      this.balls = this.balls.filter((b) => b.alive);
      this.updateCannon(dt);
      this.updateMissiles(dt);
      this.updatePowerUps(dt);
      this.resolveForceFrame();
      this.checkBallsGone();
    }
    this.syncVisuals(dt);
    this.refreshHud();
  }

  private syncVisuals(dt: number): void {
    const powerless = this.eff.powerless > 0;
    for (const b of this.balls) {
      if (!b.alive) continue;
      b.visual(dt, powerless);
      if (dt > 0 && !b.stuck) this.ballParticles(b, powerless);
    }
    if (this.shield) this.shieldFx(dt);
  }

  private ballParticles(b: Ball, powerless: boolean): void {
    if (powerless) return;
    if (b.fire) {
      this.fx.burst(b.x, b.y, { tex: 'flame', count: 3, color: [0xffe27a, 0xff2a00], life: [0.25, 0.55], size: [0.5, 0.95], scale: [1, 0.1], speed: [10, 70], angle: [0, Math.PI * 2], alpha: [0.9, 0] });
      if (Math.random() < 0.5) this.fx.burst(b.x, b.y, { tex: 'dot', count: 1, color: 0xffcc66, life: [0.4, 0.8], size: [0.3, 0.5], speed: [40, 140], gravity: -120, angle: [0, Math.PI * 2] });
    } else if (b.phase > 0 && Math.random() < 0.5) {
      this.fx.burst(b.x, b.y, { count: 1, color: PHASE_INFO[b.phase].color, life: [0.2, 0.4], size: [0.3, 0.5], speed: [10, 50] });
    }
  }

  private updatePaddle(dt: number): void {
    const p = this.paddle;
    const rev = this.eff.reverse > 0 ? -1 : 1;
    let dir = 0;
    if (this.keys.left.isDown || this.keys.a.isDown) dir -= 1;
    if (this.keys.right.isDown || this.keys.d.isDown) dir += 1;
    if (dir !== 0) {
      this.useKeys = true;
      p.x += dir * rev * KEY_SPEED * dt;
    } else if (!this.useKeys) {
      const target = rev > 0 ? this.pointerX : W - this.pointerX;
      const diff = target - p.x;
      const max = 2600 * dt;
      p.x += clamp(diff * Math.min(1, 24 * dt), -max, max);
    }
    p.x = clamp(p.x, p.width / 2 + 2, W - p.width / 2 - 2);
    p.locked = this.forceCd > 0 && this.forceArm <= 0;
  }

  private updateTimers(dt: number): void {
    const e = this.eff;
    if (this.forceArm > 0) {
      this.forceArm = Math.max(0, this.forceArm - dt);
      if (this.forceArm === 0) this.paddle.whiff(); // window closed without a ball
    }
    if (this.forceCd > 0) this.forceCd = Math.max(0, this.forceCd - dt);
    (Object.keys(e) as (keyof typeof e)[]).forEach((k) => { if (e[k] > 0) e[k] = Math.max(0, e[k] - dt); });
    const w = e.grow > 0 ? 1.65 : e.shrink > 0 ? 0.6 : 1;
    this.paddle.targetWidth = PADDLE_BASE_W * w;
    this.paddle.setCannon(e.cannon > 0);
    this.paddle.setColor(e.reverse > 0 ? 0xa65bff : e.shrink > 0 ? 0xff3b5c : e.cannon > 0 ? 0xff8a2b : e.grow > 0 ? 0x2bd96b : 0x22d3ff);
  }

  private tickCountdown(dt: number): void {
    this.countdown -= dt;
    const n = Math.ceil(this.countdown);
    if (n !== this.lastCount) {
      this.lastCount = n;
      if (n > 0 && this.countText) {
        this.countText.setText(String(n)).setScale(1.5).setAlpha(1);
        this.tweens.add({ targets: this.countText, scale: 1, duration: 260, ease: 'Back.easeOut' });
        audio.play('countdown');
      }
    }
    if (this.countdown <= 0) {
      this.countdown = 0;
      audio.play('go');
      const t = this.countText;
      if (t) this.tweens.add({ targets: t, alpha: 0, scale: 2, duration: 250, onComplete: () => t.destroy() });
      this.countText = undefined;
    }
  }

  // ───────────────────────────── ball physics ─────────────────────────────
  private forcedThisFrame = false;

  private stepBall(b: Ball, dt: number): void {
    const target = this.targetSpeed(b);
    b.speed += (target - b.speed) * Math.min(1, 9 * dt);
    b.setSpeed(b.speed);
    if (b.tickPhase(dt)) {
      this.fx.burst(b.x, b.y, { count: 8, color: 0x9fe8ff, speed: [40, 120], life: [0.2, 0.4], size: [0.3, 0.5] });
    }
    const n = Math.max(1, Math.ceil((b.speed * dt) / 5));
    const h = dt / n;
    for (let i = 0; i < n && b.alive; i++) {
      b.x += b.vx * h;
      b.y += b.vy * h;
      this.collideWalls(b);
      if (!b.alive) return;
      this.collideShield(b);
      this.collidePaddle(b);
      this.collideBricks(b);
      if (this.boss) { this.collideBoss(b); if (!b.alive) return; }
      if (b.y - b.r > H) { this.dropBall(b); return; }
    }
  }

  private collideWalls(b: Ball): void {
    const r = b.r;
    if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx); b.clampAngle(); audio.play('wall'); }
    else if (b.x > W - r) { b.x = W - r; b.vx = -Math.abs(b.vx); b.clampAngle(); audio.play('wall'); }
    if (this.boss) {
      if (b.y < FIELD_TOP + 6) this.bossGoal(b);
    } else if (b.y < FIELD_TOP + r) {
      b.y = FIELD_TOP + r;
      b.vy = Math.abs(b.vy);
      b.clampAngle();
      audio.play('wall');
    }
  }

  private collideShield(b: Ball): void {
    if (!this.shield || b.vy <= 0 || b.y + b.r < SHIELD_Y || b.y - b.r > SHIELD_Y + 20) return;
    b.y = SHIELD_Y - b.r;
    b.vy = -Math.abs(b.vy);
    b.clampAngle();
    this.breakShield(b.x);
  }

  private collidePaddle(b: Ball): void {
    const p = this.paddle;
    if (b.y < p.top - b.r - 2 || b.y > p.bottom + b.r) return;
    const cx = clamp(b.x, p.left, p.right), cy = clamp(b.y, p.top, p.bottom);
    const dx = b.x - cx, dy = b.y - cy;
    if (dx * dx + dy * dy > b.r * b.r) return;
    if (b.vy > 0 && b.y <= p.top + 9) {
      // top face: angle depends on where the ball lands
      const rel = clamp((b.x - p.x) / (p.width / 2), -1, 1);
      const ang = clamp(rel * 1.08 + clamp(p.vx / 4200, -0.14, 0.14), -1.2, 1.2);
      b.y = p.top - b.r - 0.1;
      b.vx = Math.sin(ang) * b.speed;
      b.vy = -Math.cos(ang) * b.speed;
      b.jitter(0.05);
      b.clampAngle();
      b.combo = 0;
      p.squash();
      audio.play('paddle');
      this.fx.burst(b.x, p.top, { count: 6, angle: [-Math.PI * 0.95, -Math.PI * 0.05], speed: [60, 190], color: [0xffffff, 0x22d3ff], life: [0.15, 0.35], size: [0.25, 0.5] });
      if (this.forceArm > 0) this.applyForce(b);
    } else if (b.y > p.top + 9 && b.vy > -50) {
      // side hit: it is not saved
      const dir = b.x < p.x ? -1 : 1;
      b.x = dir < 0 ? p.left - b.r : p.right + b.r;
      b.vx = dir * Math.max(Math.abs(b.vx), b.speed * 0.35);
      b.vy = Math.max(b.vy, b.speed * 0.2);
      audio.play('wall');
    }
  }

  private applyForce(b: Ball): void {
    this.forcedThisFrame = true;
    const ph = b.force();
    const p = this.paddle;
    audio.play('force');
    const col = PHASE_INFO[Math.max(1, ph)].color;
    if (ph > 0) {
      audio.play(`phase${ph}` as Sfx);
      this.fx.popup(p.x, p.top - 54, `${PHASE_INFO[ph].name}${ph === 3 ? '!' : ''}`, `#${col.toString(16).padStart(6, '0')}`, ph === 3 ? 34 : 26, 70, 900);
      this.fx.burst(b.x, p.top - 6, { count: 14 + ph * 8, color: [0xffffff, col], speed: [100, 340], life: [0.25, 0.55], size: [0.35, 0.8], angle: [-Math.PI, 0] });
      if (ph === 3) {
        this.cameras.main.flash(220, 255, 110, 30, true);
        this.fx.shake(260, 0.012);
      } else {
        this.fx.shake(140, 0.005 + ph * 0.002);
      }
    } else {
      this.fx.popup(p.x, p.top - 54, 'MAX', '#ffb21f', 22, 50, 600);
      this.fx.shake(90, 0.004);
    }
    this.fx.ring(b.x, p.top, col, 0.15, 1.25, 460);
    p.pulse(col);
    this.freeze = 0.045;
  }

  private resolveForceFrame(): void {
    if (this.forcedThisFrame) {
      this.forcedThisFrame = false;
      this.forceArm = 0;
      this.forceCd = 0.08;
    }
  }

  private collideBricks(b: Ball): void {
    const rows = this.grid.length;
    const r = b.r;
    const fire = b.fire && this.eff.powerless <= 0;
    const c0 = clamp(Math.floor((b.x - r - GRID_LEFT) / CELL_W), 0, COLS - 1);
    const c1 = clamp(Math.floor((b.x + r - GRID_LEFT) / CELL_W), 0, COLS - 1);
    const r0 = Math.floor((b.y - r - this.gridTop) / CELL_H);
    const r1 = Math.floor((b.y + r - this.gridTop) / CELL_H);
    if (r1 < 0 || r0 >= rows) return;

    let best: Brick | null = null;
    let bestDepth = 0, bnx = 0, bny = 0;
    for (let rr = Math.max(0, r0); rr <= Math.min(rows - 1, r1); rr++) {
      for (let cc = c0; cc <= c1; cc++) {
        const br = this.brickAt(rr, cc);
        if (!br) continue;
        const cx = clamp(b.x, br.left, br.right), cy = clamp(b.y, br.top, br.bottom);
        const dx = b.x - cx, dy = b.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 > r * r) continue;
        if (fire && br.breakable) { this.hitBrick(br, b, true); continue; }
        let nx: number, ny: number, depth: number;
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          nx = dx / d; ny = dy / d; depth = r - d;
        } else {
          const l = b.x - br.left, rt = br.right - b.x, t = b.y - br.top, bt = br.bottom - b.y;
          const m = Math.min(l, rt, t, bt);
          if (m === l) { nx = -1; ny = 0; depth = r + l; }
          else if (m === rt) { nx = 1; ny = 0; depth = r + rt; }
          else if (m === t) { nx = 0; ny = -1; depth = r + t; }
          else { nx = 0; ny = 1; depth = r + bt; }
        }
        // a face hidden behind a neighbouring brick can never be hit
        const axisX = Math.abs(nx) > Math.abs(ny);
        if (this.brickAt(axisX ? rr : rr + Math.sign(ny), axisX ? cc + Math.sign(nx) : cc)) continue;
        if (b.vx * nx + b.vy * ny >= 0) continue; // already moving away
        if (depth > bestDepth) { best = br; bestDepth = depth; bnx = nx; bny = ny; }
      }
    }
    if (!best) return;
    if (Math.abs(bnx) > Math.abs(bny)) b.vx = Math.abs(b.vx) * Math.sign(bnx);
    else b.vy = Math.abs(b.vy) * Math.sign(bny);
    b.x += bnx * bestDepth;
    b.y += bny * bestDepth;
    b.jitter(0.03);
    b.clampAngle();
    this.hitBrick(best, b, false);
  }

  private collideBoss(b: Ball): void {
    const bs = this.boss!;
    const r = b.r;
    const cx = clamp(b.x, bs.left, bs.right), cy = clamp(b.y, bs.top, bs.bottom);
    const dx = b.x - cx, dy = b.y - cy;
    if (dx * dx + dy * dy > r * r) return;
    if (b.vy < 0 && b.y >= bs.bottom - 8) {
      const rel = clamp((b.x - bs.x) / (bs.w / 2), -1, 1);
      const ang = rel * 0.95;
      b.y = bs.bottom + r + 0.1;
      b.vx = Math.sin(ang) * b.speed;
      b.vy = Math.cos(ang) * b.speed;
      b.combo = 0;
      b.clampAngle();
      bs.flash();
      audio.play('bossPaddle');
      this.fx.burst(b.x, bs.bottom, { count: 8, angle: [0.1, Math.PI - 0.1], speed: [80, 240], color: [0xffffff, 0xff3b5c], life: [0.15, 0.35], size: [0.3, 0.6] });
    } else if (b.vy > 0 && b.y <= bs.top + 8) {
      b.y = bs.top - r;
      b.vy = -Math.abs(b.vy);
    } else {
      const dir = b.x < bs.x ? -1 : 1;
      b.x = dir < 0 ? bs.left - r : bs.right + r;
      b.vx = dir * Math.max(Math.abs(b.vx), b.speed * 0.4);
    }
  }

  // ───────────────────────────── bricks ─────────────────────────────
  private punch(br: Brick, k = 1.2): void {
    this.tweens.killTweensOf(br.img);
    br.img.setScale(br.baseSx, br.baseSy).setY(br.y);
    this.tweens.add({ targets: br.img, scaleX: br.baseSx * (1 + (k - 1) * 0.5), scaleY: br.baseSy * k, duration: 60, yoyo: true, ease: 'Sine.easeOut' });
  }

  private hitBrick(br: Brick, ball: Ball | null, fire: boolean, byMissile = false): void {
    const col = PALETTE[br.color].base;
    if (!br.breakable) {
      audio.play('steel');
      this.fx.burst(ball ? ball.x : br.x, ball ? ball.y : br.y, { count: 7, color: [0xffffff, 0xaebbd6], speed: [90, 260], life: [0.12, 0.3], size: [0.15, 0.35] });
      this.punch(br, 1.06);
      return;
    }
    if (!byMissile && this.eff.powerless > 0) {
      audio.play('wall');
      this.fx.burst(ball!.x, ball!.y, { count: 4, color: 0x8c96b2, speed: [30, 90], life: [0.2, 0.4], size: [0.2, 0.4] });
      this.punch(br, 1.05);
      return;
    }
    const combo = ball ? ++ball.combo : 0;
    const mult = Math.min(5, 1 + Math.floor(combo / 4));
    const res = br.damage(fire ? 99 : 1);
    switch (res) {
      case 'glassBreak':
        audio.play('glassBreak');
        this.fx.burst(br.x, br.y, { tex: 'shard', count: 12, color: [0xffffff, 0xaee8ff], speed: [80, 300], life: [0.35, 0.7], size: [0.45, 0.9], gravity: 700, spin: 14, add: false });
        this.fx.burst(br.x, br.y, { count: 5, color: 0xcff3ff, speed: [40, 150], life: [0.15, 0.3], size: [0.4, 0.8] });
        this.punch(br, 1.3);
        this.addScore(10 * mult);
        break;
      case 'chainDamage':
        audio.play('chainHit');
        this.fx.burst(br.x, br.y, { count: 8, color: [0xffffff, 0xb8c4dc], speed: [80, 220], life: [0.15, 0.35], size: [0.2, 0.4] });
        this.punch(br, 1.25);
        this.addScore(10 * mult);
        break;
      case 'chainBreak':
        audio.play('chainBreak');
        this.fx.burst(br.x, br.y, { tex: 'shard', count: 10, color: [0xe0e8f8, 0x7f8ba3], speed: [100, 320], life: [0.4, 0.8], size: [0.45, 0.8], gravity: 800, spin: 16, add: false });
        this.punch(br, 1.35);
        this.addScore(10 * mult);
        break;
      case 'destroy': {
        const pts = br.kind === 'regular' ? 10 : br.kind === 'glass' ? 25 : 45;
        audio.play('brick', Math.min(9, combo));
        this.destroyBrick(br, col);
        this.addScore(pts * mult);
        if (mult > 1 && this.score > 0) this.fx.popup(br.x, br.y - 8, `+${pts * mult}`, '#ffe27a', 17, 34, 600);
        break;
      }
    }
  }

  private destroyBrick(br: Brick, col: number): void {
    this.grid[br.row][br.col] = null;
    this.fx.burst(br.x, br.y, { tex: 'shard', count: 9, color: [col, PALETTE[br.color].dark], speed: [70, 280], life: [0.35, 0.75], size: [0.45, 0.95], gravity: 650, spin: 12, add: false });
    this.fx.burst(br.x, br.y, { count: 4, color: [0xffffff, col], speed: [30, 120], life: [0.15, 0.3], size: [0.5, 0.9] });
    const img = br.img;
    this.tweens.killTweensOf(img);
    this.tweens.add({ targets: img, alpha: 0, scaleX: br.baseSx * 1.35, scaleY: br.baseSy * 1.5, duration: 140, ease: 'Cubic.easeOut', onComplete: () => img.destroy() });
    this.breakableLeft--;
    this.maybeDrop(br);
    if (this.breakableLeft <= 0 && !this.isBoss && this.state !== 'ending') this.winLevel();
  }

  private addScore(n: number): void {
    this.score += n;
    this.hud.setScore(this.score);
  }

  // ───────────────────────────── power-ups ─────────────────────────────
  private maybeDrop(br: Brick): void {
    const chance = this.isBoss ? 0.3 : 0.17;
    if (Math.random() > chance || this.powerups.length >= 6) return;
    const badShare = this.level <= 2 ? 0.12 : 0.38;
    const pool = (Math.random() < badShare ? BAD_TYPES : GOOD_TYPES).filter((t) => !(t === 'shield' && this.shield));
    const total = pool.reduce((a, t) => a + POWERUPS[t].weight, 0);
    let roll = Math.random() * total;
    let pick = pool[0];
    for (const t of pool) { roll -= POWERUPS[t].weight; if (roll <= 0) { pick = t; break; } }
    this.powerups.push(new PowerUp(this, pick, br.x, br.y));
  }

  private updatePowerUps(dt: number): void {
    const p = this.paddle;
    const fall = 175 + Math.min(60, this.level * 3);
    for (const u of this.powerups) {
      u.update(dt, fall);
      const hit = u.y + u.r >= p.top && u.y - u.r <= p.bottom && u.x + u.r * 0.7 >= p.left && u.x - u.r * 0.7 <= p.right;
      if (hit) { this.collect(u.type, u.x, u.y); u.destroy(); }
      else if (u.y - u.r > H) u.destroy();
    }
    this.powerups = this.powerups.filter((u) => u.alive);
  }

  private collect(type: PowerUpType, x: number, y: number): void {
    const def = POWERUPS[type];
    const e = this.eff;
    audio.play(def.good ? 'powerup' : 'powerdown');
    const col = `#${def.color.toString(16).padStart(6, '0')}`;
    this.fx.popup(x, y - 40, def.name, col, 24, 80, 1100);
    this.fx.burst(x, y, { count: 18, color: [0xffffff, def.color], speed: [80, 300], life: [0.3, 0.6], size: [0.4, 0.9] });
    this.fx.ring(x, y, def.color, 0.2, 0.9, 380);
    this.paddle.pulse(def.color);
    if (!def.good) this.fx.shake(120, 0.004);
    this.addScore(def.good ? 50 : 0);
    switch (type) {
      case 'grow': e.grow = T_GROW; e.shrink = 0; break;
      case 'shrink': e.shrink = T_SHRINK; e.grow = 0; break;
      case 'cannon': e.cannon = T_CANNON; this.cannonCd = 0; break;
      case 'speedup': e.speed = T_SPEEDUP; break;
      case 'reverse': e.reverse = T_REVERSE; break;
      case 'powerless': e.powerless = T_POWERLESS; break;
      case 'multiball': this.multiball(); break;
      case 'shield': this.makeShield(); break;
    }
  }

  private multiball(): void {
    const src = this.balls.find((b) => !b.stuck && b.alive);
    if (!src) return;
    const base = Math.atan2(src.vy, src.vx);
    [-0.5, 0.5].forEach((off) => {
      if (this.balls.length >= 9) return;
      const nb = this.spawnBall(false);
      nb.x = src.x; nb.y = src.y;
      nb.setVelocity(base + off + Phaser.Math.FloatBetween(-0.08, 0.08), src.speed);
      nb.clampAngle();
    });
    this.fx.burst(src.x, src.y, { count: 16, color: [0xffffff, 0x22d3ff], speed: [80, 260], life: [0.25, 0.5], size: [0.4, 0.8] });
  }

  // ───────────────────────────── shield ─────────────────────────────
  private makeShield(): void {
    if (this.shield) return;
    this.shield = true;
    audio.play('shield');
    const line = this.add.image(W / 2, SHIELD_Y, 'px').setDisplaySize(W, 5).setTint(0x7fb4ff).setBlendMode(Phaser.BlendModes.ADD).setDepth(30);
    const glow = this.add.image(W / 2, SHIELD_Y, 'pad_glow').setDisplaySize(W + 60, 90).setTint(0x4d8dff).setBlendMode(Phaser.BlendModes.ADD).setDepth(29).setAlpha(0.8);
    line.setScale(0.01, line.scaleY);
    this.tweens.add({ targets: line, scaleX: W / 4, duration: 320, ease: 'Cubic.easeOut' });
    this.shieldObjs = [line, glow];
  }

  private shieldFx(dt: number): void {
    this.shieldPulse += dt;
    const glow = this.shieldObjs[1] as Phaser.GameObjects.Image | undefined;
    if (glow) glow.setAlpha(0.6 + Math.sin(this.shieldPulse * 6) * 0.2);
    if (Math.random() < 0.3) this.fx.burst(Phaser.Math.Between(10, W - 10), SHIELD_Y, { count: 1, color: 0x9ec8ff, life: [0.3, 0.6], size: [0.2, 0.4], speed: [10, 40], angle: [-Math.PI, 0] });
  }

  private breakShield(x: number): void {
    this.shield = false;
    audio.play('shieldBreak');
    this.fx.shake(200, 0.008);
    this.cameras.main.flash(120, 120, 170, 255, true);
    this.fx.burst(x, SHIELD_Y, { count: 36, color: [0xffffff, 0x4d8dff], speed: [120, 520], life: [0.3, 0.8], size: [0.4, 1], angle: [-Math.PI, 0], gravity: 300 });
    for (let i = 0; i < 14; i++) this.fx.burst(Phaser.Math.Between(20, W - 20), SHIELD_Y, { count: 3, color: [0xffffff, 0x4d8dff], speed: [60, 200], life: [0.3, 0.7], size: [0.3, 0.7], angle: [-Math.PI, 0] });
    this.fx.ring(x, SHIELD_Y, 0x7fb4ff, 0.2, 1.8, 520);
    this.shieldObjs.forEach((o) => this.tweens.add({ targets: o, alpha: 0, duration: 260, onComplete: () => o.destroy() }));
    this.shieldObjs = [];
  }

  // ───────────────────────────── cannon ─────────────────────────────
  private updateCannon(dt: number): void {
    if (this.eff.cannon <= 0 || this.state !== 'playing') return;
    this.cannonCd -= dt;
    if (this.cannonCd <= 0) {
      this.cannonCd += CANNON_INTERVAL;
      audio.play('cannon');
      audio.play('missile');
      for (const m of this.paddle.muzzles()) {
        this.missiles.push(new Missile(this, m.x, m.y));
        this.fx.burst(m.x, m.y, { count: 7, angle: [-Math.PI * 0.8, -Math.PI * 0.2], speed: [60, 220], color: [0xffe27a, 0xff6a1f], life: [0.15, 0.3], size: [0.4, 0.8] });
      }
    }
  }

  private updateMissiles(dt: number): void {
    for (const m of this.missiles) {
      m.y += m.vy * dt;
      m.img.setPosition(m.x, m.y);
      this.fx.burst(m.x, m.y + 18, { tex: 'flame', count: 1, color: [0xffd060, 0xff3a10], life: [0.15, 0.3], size: [0.5, 0.8], scale: [1, 0.1], speed: [10, 50], angle: [Math.PI / 2 - 0.4, Math.PI / 2 + 0.4] });
      const tip = m.y - 16;
      let hit: Brick | null = null;
      for (const dx of [-5, 0, 5]) { hit = this.brickAtPoint(m.x + dx, tip); if (hit) break; }
      if (hit) {
        this.hitBrick(hit, null, false, true);
        this.explode(m.x, tip);
        m.destroy();
        continue;
      }
      if (this.boss && m.x > this.boss.left && m.x < this.boss.right && tip < this.boss.bottom && tip > this.boss.top - 10) {
        this.boss.flash();
        this.explode(m.x, tip);
        m.destroy();
        continue;
      }
      if (tip < FIELD_TOP) { this.explode(m.x, FIELD_TOP + 4); m.destroy(); }
    }
    this.missiles = this.missiles.filter((m) => m.alive);
  }

  private explode(x: number, y: number): void {
    audio.play('explosion');
    this.fx.burst(x, y, { count: 14, color: [0xffe27a, 0xff3a10], speed: [60, 280], life: [0.2, 0.5], size: [0.5, 1.1] });
    this.fx.ring(x, y, 0xffaa40, 0.1, 0.6, 280, 0.8);
  }

  // ───────────────────────────── boss ─────────────────────────────
  private bossGoal(b: Ball): void {
    const bs = this.boss!;
    b.destroy();
    this.balls = this.balls.filter((q) => q !== b);
    audio.play('bossHit');
    this.fx.shake(380, 0.016);
    this.cameras.main.flash(220, 255, 60, 90, true);
    this.fx.burst(b.x, FIELD_TOP + 10, { count: 40, color: [0xffffff, 0xff3b5c], speed: [120, 520], life: [0.3, 0.8], size: [0.5, 1.2], angle: [0.1, Math.PI - 0.1] });
    this.fx.ring(b.x, FIELD_TOP + 10, 0xff3b5c, 0.2, 2, 600);
    const left = bs.takeHit();
    this.hud.setBossLives(left);
    this.addScore(500);
    this.fx.popup(W / 2, 330, left > 0 ? `${left} ${left === 1 ? 'LIFE' : 'LIVES'} LEFT` : 'DEFEATED', '#ff6d86', 34, 40, 1200);
    if (left <= 0) { this.bossDefeated(); return; }
    this.freeze = 0.12;
    this.checkBallsGone(true);
  }

  private bossDefeated(): void {
    this.state = 'ending';
    const bs = this.boss!;
    audio.play('bossDie');
    this.balls.forEach((b) => { this.fx.burst(b.x, b.y, { count: 12, color: 0xffffff, speed: [50, 200] }); b.destroy(); });
    this.balls = [];
    this.missiles.forEach((m) => m.destroy()); this.missiles = [];
    this.powerups.forEach((u) => u.destroy()); this.powerups = [];
    this.hint?.destroy();
    for (let i = 0; i < 12; i++) {
      this.time.delayedCall(i * 130, () => {
        const x = bs.x + Phaser.Math.Between(-bs.w / 2, bs.w / 2), y = bs.y + Phaser.Math.Between(-40, 30);
        this.fx.burst(x, y, { count: 22, color: [0xffe27a, 0xff2a1a], speed: [80, 420], life: [0.3, 0.9], size: [0.6, 1.4] });
        this.fx.ring(x, y, 0xffa040, 0.2, 1.2, 420);
        this.fx.shake(160, 0.012);
        audio.play('explosion');
      });
    }
    bs.explodeTween();
    this.time.delayedCall(1700, () => {
      this.cameras.main.flash(500, 255, 255, 255, true);
      this.fx.burst(bs.x, bs.y, { count: 120, color: [0xffffff, 0xff5a2a], speed: [150, 800], life: [0.5, 1.4], size: [0.6, 1.6] });
    });
    this.time.delayedCall(3100, () => this.finishLevel());
  }

  // ───────────────────────────── life cycle ─────────────────────────────
  private dropBall(b: Ball): void {
    b.destroy();
    this.balls = this.balls.filter((q) => q !== b);
  }

  private checkBallsGone(bossReset = false): void {
    if (this.state === 'ending') return;
    if (this.balls.some((b) => b.alive)) return;
    if (bossReset) {
      // the boss lost a life: serve a fresh ball, no penalty
      this.state = 'ready';
      this.spawnBall(true);
      this.showHint();
      return;
    }
    this.loseLife();
  }

  private loseLife(): void {
    this.lives--;
    this.livesLost++;
    audio.play('lifeLost');
    this.fx.shake(300, 0.014);
    this.cameras.main.flash(180, 255, 40, 70, true);
    this.hud.setLives(this.lives);
    this.powerups.forEach((u) => u.destroy()); this.powerups = [];
    this.missiles.forEach((m) => m.destroy()); this.missiles = [];
    if (this.shield) this.breakShield(W / 2);
    this.eff = { grow: 0, shrink: 0, cannon: 0, speed: 0, reverse: 0, powerless: 0 };
    this.cannonCd = 0;
    if (this.lives <= 0) { this.gameOver(); return; }
    this.state = 'ready';
    this.spawnBall(true);
    this.fx.popup(W / 2, 760, `${this.lives} ${this.lives === 1 ? 'LIFE' : 'LIVES'} LEFT`, '#ff6d86', 30, 40, 1200);
    this.time.delayedCall(450, () => { if (this.state === 'ready') this.showHint(); });
  }

  private winLevel(): void {
    this.state = 'ending';
    audio.play('win');
    this.hint?.destroy();
    this.balls.forEach((b) => { this.fx.burst(b.x, b.y, { count: 16, color: [0xffffff, 0x22d3ff], speed: [60, 260] }); b.destroy(); });
    this.balls = [];
    this.missiles.forEach((m) => m.destroy()); this.missiles = [];
    const t = label(this, W / 2, 640, 'LEVEL CLEARED', { size: 54, color: '#ffffff', stroke: '#05060f', strokeW: 8, shadow: '#2bd96b' }).setDepth(90).setScale(0.4).setAlpha(0);
    this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 420, ease: 'Back.easeOut' });
    this.fx.burst(W / 2, 640, { count: 70, color: [0xffffff, 0x2bd96b], speed: [100, 480], life: [0.5, 1.1], size: [0.5, 1.1] });
    this.time.delayedCall(1700, () => this.finishLevel());
  }

  private finishLevel(): void {
    const bonus = this.lives * 500;
    const total = this.score + bonus;
    const stars = this.livesLost === 0 ? 3 : this.livesLost === 1 ? 2 : 1;
    const prevBest = save.best(this.level);
    const { newBest } = save.complete(this.level, stars, total);
    audio.stopMusic();
    this.scene.launch('LevelCompleteScene', { level: this.level, score: this.score, bonus, total, stars, best: Math.max(prevBest, total), newBest, boss: this.isBoss });
  }

  private gameOver(): void {
    this.state = 'ending';
    audio.stopMusic();
    audio.play('lose');
    this.hint?.destroy();
    const t = label(this, W / 2, 640, 'GAME OVER', { size: 60, color: '#ff6d86', stroke: '#05060f', strokeW: 8, shadow: '#ff3b5c' }).setDepth(90).setScale(0.4).setAlpha(0);
    this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 420, ease: 'Back.easeOut' });
    this.time.delayedCall(1500, () => this.scene.launch('GameOverScene', { level: this.level, score: this.score, boss: this.isBoss }));
  }

  // ───────────────────────────── HUD ─────────────────────────────
  private refreshHud(): void {
    const e = this.eff;
    const chips: Chip[] = [];
    const push = (t: PowerUpType, rem: number, total: number) => { if (rem > 0) chips.push(this.hud.chipFor(t, rem, total)); };
    push('grow', e.grow, T_GROW);
    push('shrink', e.shrink, T_SHRINK);
    push('cannon', e.cannon, T_CANNON);
    push('speedup', e.speed, T_SPEEDUP);
    push('reverse', e.reverse, T_REVERSE);
    push('powerless', e.powerless, T_POWERLESS);
    if (this.shield) chips.push(this.hud.chipFor('shield', -1, 1));
    let top: Ball | null = null;
    for (const b of this.balls) if (b.phase > 0 && (!top || b.phase > top.phase || (b.phase === top.phase && b.phaseTime > top.phaseTime))) top = b;
    if (top) chips.push(this.hud.forceChip(top.phase, top.phaseTime, PHASE_TIME[top.phase]));
    this.hud.setChips(chips);
    this.hud.setCombo(this.balls.reduce((m, b) => Math.max(m, b.combo), 0));
  }
}
