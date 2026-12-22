// Global constants. The game is designed on a 720x1280 logical canvas (9:16, portrait)
// and rendered at RES x that size so it stays sharp on high-DPI screens.

export const W = 720;
export const H = 1280;
// Render resolution multiplier (camera zoom). 1.5 keeps text and art sharp on high-DPI screens.
// Low-end device? Open the game with ?res=1 (or 0.75) to render fewer pixels.
const resParam = typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('res')) : 0;
export const RES = resParam >= 0.4 && resParam <= 2.5 ? resParam : 1.5;
export const TS = 2; // texture supersampling for generated textures
export const FONT = 'Conthrax';

// Playfield layout
export const HUD_H = 108;
export const FIELD_TOP = HUD_H;
export const PADDLE_Y = 1160;
export const PADDLE_H = 24;
export const PADDLE_BASE_W = 150;
export const BALL_R = 10;
export const SHIELD_Y = 1238;
export const DEATH_Y = H + 40;

// Brick grid
export const COLS = 11;
export const CELL_W = 60;
export const CELL_H = 30;
export const GRID_LEFT = (W - COLS * CELL_W) / 2; // 30
export const GRID_TOP = 176;

// Rules
export const TOTAL_LEVELS = 20;
export const LIVES = 3;
export const BOSS_LIVES = 3;

// Power-up / power-down durations (seconds)
export const T_GROW = 30;
export const T_SHRINK = 20;
export const T_CANNON = 10;
export const T_SPEEDUP = 10;
export const T_REVERSE = 10;
export const T_POWERLESS = 10;
export const CANNON_INTERVAL = 1;
export const CANNON_BARRELS = 2; // missiles per volley (one per side of the paddle)

// Force mechanic
export const FORCE_ARM_WINDOW = 0.22; // seconds the paddle stays "armed" after pressing
export const FORCE_COOLDOWN = 0.38; // extra lock-out after a missed press (anti-spam)
export const PHASE_TIME = [0, 10, 10, 5];
export const PHASE_SPEED = [1, 1.25, 1.5, 1.85];

export type ColorName =
  | 'red' | 'orange' | 'amber' | 'lime' | 'green' | 'teal' | 'cyan'
  | 'blue' | 'indigo' | 'violet' | 'magenta' | 'pink' | 'silver' | 'brown';

export interface ColorDef { base: number; light: number; dark: number }

export const PALETTE: Record<ColorName, ColorDef> = {
  red:     { base: 0xff3b5c, light: 0xff9aae, dark: 0x9c0f2c },
  orange:  { base: 0xff8a2b, light: 0xffc78a, dark: 0xa84700 },
  amber:   { base: 0xffcc1f, light: 0xfff0a0, dark: 0xa87a00 },
  lime:    { base: 0xb6f01f, light: 0xe6ff9a, dark: 0x628c00 },
  green:   { base: 0x2bd96b, light: 0x9cf7bd, dark: 0x08823a },
  teal:    { base: 0x14d1b4, light: 0x84f2e0, dark: 0x007563 },
  cyan:    { base: 0x22d3ff, light: 0x9aeeff, dark: 0x0a7396 },
  blue:    { base: 0x3d7bff, light: 0xa3c0ff, dark: 0x1032a0 },
  indigo:  { base: 0x6a5cff, light: 0xb0a8ff, dark: 0x281c9c },
  violet:  { base: 0xa65bff, light: 0xd6adff, dark: 0x561c9e },
  magenta: { base: 0xf02bd0, light: 0xff94ee, dark: 0x860a74 },
  pink:    { base: 0xff5fa8, light: 0xffb0d4, dark: 0xa01758 },
  silver:  { base: 0xc7d0e0, light: 0xf6f9ff, dark: 0x768298 },
  brown:   { base: 0xb0703a, light: 0xdca673, dark: 0x66390f }
};
export const COLOR_NAMES = Object.keys(PALETTE) as ColorName[];

export const UI = {
  bg: 0x05060f,
  panel: 0x0b1030,
  cyan: 0x22d3ff,
  magenta: 0xf02bd0,
  amber: 0xffcc1f,
  green: 0x2bd96b,
  red: 0xff3b5c,
  white: 0xffffff,
  text: '#e8f1ff',
  dim: '#8fa0c8'
};

export const WORLD_NAMES = ['NEON VOID', 'CRIMSON CORE'];

export const css = (n: number): string => '#' + n.toString(16).padStart(6, '0');
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
