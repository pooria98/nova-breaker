import Phaser from "phaser";
import { COLOR_NAMES, H, UI, W } from "../config";
import { audio } from "../systems/audio";
import { FX } from "../systems/fx";
import { save } from "../systems/save";
import { glowText } from "../systems/textures";
import { BaseScene, Button, backdrop, go, label } from "../ui/widgets";

interface Floater {
  img: Phaser.GameObjects.Image;
  vy: number;
  spin: number;
}

export class MenuScene extends BaseScene {
  constructor() {
    super("MenuScene");
  }
  private bg!: { update: (dt: number) => void };
  private fx!: FX;
  private floaters: Floater[] = [];
  private ball = { x: 120, y: 900, vx: 230, vy: -310 };
  private ballImg!: Phaser.GameObjects.Image;
  private ballGlow!: Phaser.GameObjects.Image;

  create(): void {
    this.setupCamera();
    this.cameras.main.fadeIn(350, 5, 6, 15);
    const world = save.bossOneBeaten() ? 2 : 1;
    this.bg = backdrop(this, world);
    this.fx = new FX(this, -8);
    audio.music("menu");

    // drifting bricks
    for (let i = 0; i < 18; i++) {
      const color = COLOR_NAMES[Phaser.Math.Between(0, COLOR_NAMES.length - 1)];
      const img = this.add
        .image(
          Phaser.Math.Between(0, W),
          Phaser.Math.Between(0, H),
          `b_${color}`,
        )
        .setDepth(-12)
        .setAlpha(Phaser.Math.FloatBetween(0.18, 0.4))
        .setScale(Phaser.Math.FloatBetween(0.7, 1.7) / 2)
        .setRotation(Phaser.Math.FloatBetween(-0.6, 0.6));
      this.floaters.push({
        img,
        vy: Phaser.Math.FloatBetween(8, 34),
        spin: Phaser.Math.FloatBetween(-0.3, 0.3),
      });
    }
    // attract-mode ball
    this.ballGlow = this.add
      .image(0, 0, "ball_glow")
      .setDepth(-6)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(90, 90)
      .setTint(world === 1 ? 0x22d3ff : 0xff8a2b);
    this.ballImg = this.add
      .image(0, 0, "ball")
      .setDepth(-5)
      .setDisplaySize(26, 26);

    // title
    const accentA = world === 1 ? "#7ff0ff" : "#ffd27a";
    const accentB = world === 1 ? "#f02bd0" : "#ff3b5c";
    const glowC = world === 1 ? "#22d3ff" : "#ff6a2b";
    const t1 = glowText(
      this,
      "title_nova",
      "NOVA",
      75,
      [accentA, accentB],
      glowC,
      8,
      22,
    );
    const t2 = glowText(
      this,
      "title_breaker",
      "BREAKER",
      48,
      [accentA, accentB],
      glowC,
      5,
      18,
    );
    const nova = this.add
      .image(W / 2, 232, "title_nova")
      .setDisplaySize(t1.w, t1.h);
    const breaker = this.add
      .image(W / 2, 338, "title_breaker")
      .setDisplaySize(t2.w, t2.h);
    this.tweens.add({
      targets: [nova, breaker],
      y: "+=7",
      duration: 2200,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    this.tweens.add({
      targets: nova,
      scale: { from: 0.8, to: 1 },
      alpha: { from: 0, to: 1 },
      duration: 600,
      ease: "Back.easeOut",
    });
    this.tweens.add({
      targets: breaker,
      scale: { from: 0.8, to: 1 },
      alpha: { from: 0, to: 1 },
      duration: 600,
      delay: 150,
      ease: "Back.easeOut",
    });

    // sparkles around the title
    for (let i = 0; i < 9; i++) {
      const s = this.add
        .image(
          Phaser.Math.Between(70, W - 70),
          Phaser.Math.Between(120, 440),
          "star4",
        )
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDisplaySize(26, 26)
        .setAlpha(0)
        .setTint(i % 2 ? 0xffffff : 0x9fe8ff)
        .setDepth(2);
      this.tweens.add({
        targets: s,
        alpha: 0.9,
        scale: s.scale * 1.4,
        duration: 900,
        yoyo: true,
        repeat: -1,
        delay: i * 330,
        ease: "Sine.easeInOut",
      });
    }

    // buttons
    const next = save.nextLevel();
    const fresh = save.data.unlocked <= 1 && save.stars(1) === 0;
    const play = new Button(
      this,
      W / 2,
      590,
      fresh ? "PLAY" : "CONTINUE",
      () => go(this, "GameScene", { level: next }),
      { w: 460, h: 96, size: 34 },
    );
    if (!fresh)
      label(this, W / 2, 590 + 29, `LEVEL ${next}`, {
        size: 13,
        color: "#bfeaff",
        spacing: 3,
      }).setDepth(5);
    if (!fresh)
      play.list.forEach((o) => {
        if (o instanceof Phaser.GameObjects.Text) o.y -= 9;
      });
    new Button(
      this,
      W / 2,
      712,
      "LEVEL SELECT",
      () => go(this, "LevelSelectScene"),
      { w: 460, kind: "secondary", size: 26 },
    );
    new Button(
      this,
      W / 2,
      818,
      "HOW TO PLAY",
      () => go(this, "HowToPlayScene"),
      { w: 460, kind: "secondary", size: 26 },
    );
    new Button(this, W / 2, 924, "OPTIONS", () => go(this, "OptionsScene"), {
      w: 460,
      kind: "secondary",
      size: 26,
    });

    label(this, W / 2, 1056, "MOVE  ARROWS / MOUSE / TOUCH", {
      size: 15,
      color: UI.dim,
      spacing: 2,
    });
    label(this, W / 2, 1090, "FORCE  SPACE JUST BEFORE IMPACT", {
      size: 15,
      color: "#ffb21f",
      spacing: 2,
    });
    label(this, W / 2, H - 40, "VER.  1.01", {
      size: 12,
      color: "#56648f",
      spacing: 3,
    });
    this.input.keyboard!.on("keydown-ENTER", () =>
      go(this, "GameScene", { level: next }),
    );
  }

  update(_t: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.bg.update(dt);
    this.fx.update(dt);
    for (const f of this.floaters) {
      f.img.y += f.vy * dt;
      f.img.rotation += f.spin * dt;
      if (f.img.y > H + 60) {
        f.img.y = -60;
        f.img.x = Phaser.Math.Between(0, W);
      }
    }
    const b = this.ball;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < 20 || b.x > W - 20) {
      b.vx *= -1;
      b.x = Phaser.Math.Clamp(b.x, 20, W - 20);
    }
    if (b.y < 20 || b.y > H - 20) {
      b.vy *= -1;
      b.y = Phaser.Math.Clamp(b.y, 20, H - 20);
    }
    this.ballImg.setPosition(b.x, b.y);
    this.ballGlow.setPosition(b.x, b.y);
    this.fx.burst(b.x, b.y, {
      count: 1,
      color: [0xffffff, 0x22d3ff],
      life: [0.35, 0.6],
      size: [0.4, 0.7],
      speed: [0, 12],
    });
  }
}
