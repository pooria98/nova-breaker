import type { PowerUpType } from '../types';

export interface PowerUpDef {
  type: PowerUpType;
  good: boolean;
  name: string;
  short: string;
  desc: string;
  color: number;
  /** relative drop weight */
  weight: number;
}

export const POWERUPS: Record<PowerUpType, PowerUpDef> = {
  grow:      { type: 'grow',      good: true,  name: 'WIDE PADDLE',  short: 'WIDE',    desc: 'Wider paddle for 30 seconds',                       color: 0x2bd96b, weight: 10 },
  multiball: { type: 'multiball', good: true,  name: 'MULTIBALL',    short: 'MULTI',   desc: 'Adds two more balls until they fall out',           color: 0x22d3ff, weight: 9 },
  cannon:    { type: 'cannon',    good: true,  name: 'CANNON',       short: 'CANNON',  desc: 'Fires missiles every second for 10 seconds',        color: 0xff8a2b, weight: 8 },
  shield:    { type: 'shield',    good: true,  name: 'SHIELD',       short: 'SHIELD',  desc: 'Blocks the bottom once, then breaks',               color: 0x4d8dff, weight: 7 },
  shrink:    { type: 'shrink',    good: false, name: 'SHRINK',       short: 'SHRINK',  desc: 'Smaller paddle for 20 seconds',                     color: 0xff3b5c, weight: 7 },
  speedup:   { type: 'speedup',   good: false, name: 'SPEED UP',     short: 'FAST',    desc: 'Balls move much faster for 10 seconds',             color: 0xf02bd0, weight: 6 },
  reverse:   { type: 'reverse',   good: false, name: 'REVERSE',      short: 'REVERSE', desc: 'Left and right are swapped for 10 seconds',         color: 0xa65bff, weight: 6 },
  powerless: { type: 'powerless', good: false, name: 'POWERLESS',    short: 'WEAK',    desc: 'Balls cannot damage bricks for 10 seconds',         color: 0xb7c0d6, weight: 6 }
};

export const GOOD_TYPES: PowerUpType[] = ['grow', 'multiball', 'cannon', 'shield'];
export const BAD_TYPES: PowerUpType[] = ['shrink', 'speedup', 'reverse', 'powerless'];
export const ALL_TYPES: PowerUpType[] = [...GOOD_TYPES, ...BAD_TYPES];

export const PHASE_INFO = [
  { name: 'NORMAL',    color: 0x9fe8ff },
  { name: 'FORCE',     color: 0x4d8dff },
  { name: 'OVERDRIVE', color: 0xffb21f },
  { name: 'INFERNO',   color: 0xff4d1f }
];
