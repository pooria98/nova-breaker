import type { ColorName } from './config';

export type BrickKind = 'regular' | 'glass' | 'chain' | 'steel';
export type ColorMode = 'rows' | 'cols' | 'diag' | 'center' | 'checker' | 'list';

export type PowerUpType =
  | 'grow' | 'multiball' | 'cannon' | 'shield'
  | 'shrink' | 'speedup' | 'reverse' | 'powerless';

export interface BossDef {
  name: string;
  variant: 1 | 2;
  speed: number; // px/s
  reaction: number; // seconds before the boss reacts to a new threat
  error: number; // +- px aiming error
  width: number;
  y: number;
}

export interface LevelDef {
  id: number;
  name: string;
  world: 1 | 2;
  /** 11 columns per row: . empty  # regular  g glass  c chain  S steel */
  rows: string[];
  colors: ColorName[];
  mode: ColorMode;
  top?: number;
  boss?: BossDef;
}

export interface SaveData {
  unlocked: number;
  stars: Record<string, number>;
  best: Record<string, number>;
  settings: { music: number; sfx: number; shake: boolean };
}
