import { TOTAL_LEVELS } from '../config';
import type { SaveData } from '../types';

const KEY = 'novabreaker.save.v1';

const DEFAULTS = (): SaveData => ({
  unlocked: 1,
  stars: {},
  best: {},
  settings: { music: 0.6, sfx: 0.8, shake: true }
});

let cache: SaveData | null = null;

function load(): SaveData {
  if (cache) return cache;
  const d = DEFAULTS();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SaveData>;
      d.unlocked = Math.max(1, Math.min(TOTAL_LEVELS, Number(p.unlocked) || 1));
      d.stars = p.stars ?? {};
      d.best = p.best ?? {};
      d.settings = { ...d.settings, ...(p.settings ?? {}) };
    }
  } catch {
    /* storage unavailable (private mode, sandboxed frame): run in memory */
  }
  cache = d;
  return d;
}

function persist(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* ignore */
  }
}

export const save = {
  get data(): SaveData {
    return load();
  },
  get settings() {
    return load().settings;
  },
  isUnlocked(level: number): boolean {
    return level <= load().unlocked;
  },
  stars(level: number): number {
    return load().stars[level] ?? 0;
  },
  best(level: number): number {
    return load().best[level] ?? 0;
  },
  /** Highest level the player has not yet beaten (for the PLAY button). */
  nextLevel(): number {
    return Math.min(TOTAL_LEVELS, load().unlocked);
  },
  bossOneBeaten(): boolean {
    return load().unlocked > 10 || (load().stars[10] ?? 0) > 0;
  },
  complete(level: number, stars: number, score: number): { newBest: boolean } {
    const d = load();
    d.stars[level] = Math.max(d.stars[level] ?? 0, stars);
    const newBest = score > (d.best[level] ?? 0);
    if (newBest) d.best[level] = score;
    d.unlocked = Math.max(d.unlocked, Math.min(TOTAL_LEVELS, level + 1));
    persist();
    return { newBest };
  },
  unlockAll(): void {
    load().unlocked = TOTAL_LEVELS;
    persist();
  },
  reset(): void {
    const s = load().settings;
    cache = { ...DEFAULTS(), settings: s };
    persist();
  },
  setSetting<K extends keyof SaveData['settings']>(k: K, v: SaveData['settings'][K]): void {
    load().settings[k] = v;
    persist();
  }
};
