# NOVA BREAKER

A neon brick breaker built with **Phaser 4** and **TypeScript** (Vite). Portrait layout, 20 levels,
two boss fights, power-ups, and a timing-based **Force** mechanic. All art and audio is generated in code,
so the only asset is the Conthrax font.

## Run it

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # production build in dist/
npm run build:single   # one self-contained dist-single/index.html (code + Phaser + font)
npm run check:levels   # proves every breakable brick in all 20 levels can be reached
```

Low-end device? Open the game with `?res=1` (or `?res=0.75`) to render fewer pixels. The default is `1.5`.

## Controls

| Action | Keyboard / mouse | Touch |
| --- | --- | --- |
| Move | Arrow keys, A / D, or the mouse | Drag |
| Launch | Space, Up, or click | Tap |
| **Force** | **Space (or click) just before the ball hits the paddle** | FORCE button |
| Pause | P or Esc | Pause button |

## The Force

Press the force button a moment *before* the ball touches the paddle. A well-timed hit climbs one phase:

1. **Force**: faster ball, lasts 10 s
2. **Overdrive**: faster still, lasts 10 s
3. **Inferno**: on fire, fastest, rips through bricks instead of bouncing, lasts 5 s no matter what

Phases 1 and 2 fall back to a normal ball if you don't force again. Steel still stops an inferno ball.
A missed press has a short cooldown, so mashing the button does not work.

## Bricks

Regular (1 HP) · Glass (2 HP, the glass breaks first) · Chained (3 HP, chain cracks at 2 HP and snaps at 1 HP) · Steel (unbreakable).

## Power-ups and power-downs

| Icon | Effect |
| --- | --- |
| Wide paddle | Wider paddle, 30 s |
| Multiball | Two extra balls until they fall out |
| Cannon | Missiles every second for 10 s (`CANNON_BARRELS` in `src/config.ts`: 2 = one per side, 1 = single) |
| Shield | Blocks the bottom once, then breaks |
| Shrink | Smaller paddle, 20 s |
| Speed up | Faster balls, 10 s |
| Reverse | Left/right swapped, 10 s |
| Powerless | Balls cannot damage bricks, 10 s |

## Bosses (levels 10 and 20)

Pong meets brick breaker: a boss guards the top edge and has 3 lives. Send the ball past it to hurt it.
It can only chase one ball at a time and has a limited speed and reaction time, so forced balls and
multiball overwhelm it. After the first boss the background changes to World 2.

## Project layout

```
src/
  config.ts          constants, palette, tuning (durations, force phases, layout)
  data/levels.ts     the 20 level layouts + boss definitions (speed / reaction / error)
  data/powerups.ts   power-up definitions
  game/              Paddle, Ball, Brick, PowerUp, Missile, Boss, Hud
  scenes/            Boot, Menu, LevelSelect, HowToPlay, Options, Game, Pause, LevelComplete, GameOver
  systems/           textures (procedural art), audio (Web Audio), fx (particles), save (localStorage)
  ui/widgets.ts      buttons, sliders, panels
scripts/check-levels.ts
```

Level format: 11 columns per row, `.` empty, `#` regular, `g` glass, `c` chain, `S` steel.
