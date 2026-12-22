import { CELL_H, CELL_W, COLS, GRID_TOP, PALETTE, type ColorName } from '../config';
import type { BossDef, BrickKind, LevelDef } from '../types';

/*
 * Level layouts. Each row is exactly 11 characters:
 *   .  empty        #  regular brick (1 HP)
 *   g  glass brick (2 HP)      c  chained brick (3 HP)
 *   S  steel brick (unbreakable)
 *
 * Steel is placed so that it never walls a breakable brick off for good. Run
 * `npm run check:levels` to prove every level can be cleared.
 */

export interface LevelExtras {
  kindColors?: Partial<Record<'regular' | 'glass' | 'chain', ColorName>>;
}
type Def = LevelDef & LevelExtras;

const SENTINEL: BossDef = { name: 'SENTINEL', variant: 1, speed: 260, reaction: 0.22, error: 36, width: 190, y: 176 };
const OVERLORD: BossDef = { name: 'OVERLORD', variant: 2, speed: 330, reaction: 0.15, error: 26, width: 214, y: 176 };

export const LEVELS: Def[] = [
  // ───────────────────────── WORLD 1 · NEON VOID ─────────────────────────
  {
    id: 1, name: 'PYRAMID', world: 1, mode: 'rows',
    colors: ['red', 'orange', 'amber', 'green', 'cyan', 'blue'],
    rows: [
      '.....#.....',
      '....###....',
      '...#####...',
      '..#######..',
      '.#########.',
      '###########'
    ]
  },
  {
    id: 2, name: 'DIAMOND', world: 1, mode: 'center',
    colors: ['magenta', 'violet', 'blue', 'cyan'],
    rows: [
      '.....#.....',
      '....###....',
      '...##g##...',
      '..##ggg##..',
      '.##ggggg##.',
      '..##ggg##..',
      '...##g##...',
      '....###....',
      '.....#.....'
    ]
  },
  {
    id: 3, name: 'HEARTBEAT', world: 1, mode: 'list',
    colors: ['pink', 'pink', 'red', 'red', 'red', 'red', 'magenta', 'magenta', 'magenta'],
    rows: [
      '..##...##..',
      '.#gg#.#gg#.',
      '#ggggggggg#',
      '#gggcccggg#',
      '.#gggcggg#.',
      '..#ggggg#..',
      '...#ggg#...',
      '....###....',
      '.....#.....'
    ]
  },
  {
    id: 4, name: 'INVADER', world: 1, mode: 'list',
    colors: ['green', 'green', 'lime', 'lime', 'lime', 'green', 'green', 'teal'],
    kindColors: { glass: 'cyan', chain: 'amber' },
    rows: [
      '..#.....#..',
      '...g...g...',
      '..#######..',
      '.##S###S##.',
      '###g###g###',
      '#.##ccc##.#',
      '#.#.....#.#',
      '...##.##...'
    ]
  },
  {
    id: 5, name: 'HOURGLASS', world: 1, mode: 'list',
    colors: ['magenta', 'violet', 'indigo', 'blue', 'cyan', 'amber', 'cyan', 'blue', 'indigo', 'violet', 'magenta'],
    rows: [
      'S#########S',
      '.#########.',
      '..ggggggg..',
      '...#####...',
      '....ggg....',
      '.....c.....',
      '....ggg....',
      '...#####...',
      '..ggggggg..',
      '.#########.',
      'S#########S'
    ]
  },
  {
    id: 6, name: 'ARROWHEAD', world: 1, mode: 'list',
    colors: ['amber', 'amber', 'amber', 'amber', 'orange', 'orange', 'red', 'red', 'red', 'red'],
    rows: [
      '....###....',
      '....#g#....',
      '....#S#....',
      '....#g#....',
      '###########',
      '.#########.',
      '..#######..',
      '...#####...',
      '....###....',
      '.....c.....'
    ]
  },
  {
    id: 7, name: 'SMILE', world: 1, mode: 'center',
    colors: ['amber', 'orange'],
    kindColors: { glass: 'orange' },
    rows: [
      '...ggggg...',
      '..#######..',
      '.#########.',
      '.##S###S##.',
      '.#########.',
      '.#.#####.#.',
      '.##.....##.',
      '..#######..',
      '...ggggg...'
    ]
  },
  {
    id: 8, name: 'CROWN', world: 1, mode: 'list',
    colors: ['amber', 'amber', 'amber', 'amber', 'red', 'amber', 'orange'],
    kindColors: { glass: 'red', chain: 'magenta' },
    rows: [
      '#....#....#',
      '##..###..##',
      '###.###.###',
      '###########',
      '#g#g#c#g#g#',
      '###########',
      'S#########S'
    ]
  },
  {
    id: 9, name: 'LIFTOFF', world: 1, mode: 'list',
    colors: ['red', 'red', 'silver', 'silver', 'silver', 'silver', 'silver', 'blue', 'blue', 'orange', 'amber'],
    kindColors: { glass: 'cyan', chain: 'orange' },
    rows: [
      '.....#.....',
      '....###....',
      '...#####...',
      '...#####...',
      '...##g##...',
      '...#####...',
      '..#######..',
      '.##.###.##.',
      'SS..###..SS',
      '....#.#....',
      '.....c.....'
    ]
  },
  {
    id: 10, name: 'SENTINEL', world: 1, mode: 'center', top: 500,
    colors: ['magenta', 'violet', 'cyan'],
    boss: SENTINEL,
    rows: [
      '#.........#',
      'g#.......#g',
      '.g#.....#g.',
      '..g#...#g..',
      '...#cSc#...',
      '..g#...#g..',
      '.g#.....#g.',
      'g#.......#g',
      '#.........#'
    ]
  },

  // ───────────────────────── WORLD 2 · CRIMSON CORE ─────────────────────────
  {
    id: 11, name: 'STRIPES', world: 2, mode: 'diag',
    colors: ['cyan', 'blue', 'violet', 'magenta'],
    rows: [
      '##...##...S',
      '#...##...##',
      '...gg...gg.',
      '..gg...gg..',
      '.gg...gg...',
      '##...##...S',
      '#...cc...##',
      '...##...##.'
    ]
  },
  {
    id: 12, name: 'CROSSROADS', world: 2, mode: 'center',
    colors: ['amber', 'lime', 'green', 'teal'],
    rows: [
      '....###....',
      '....ggg....',
      '....###....',
      '###S###S###',
      'gggggcggggg',
      '###S###S###',
      '....###....',
      '....ggg....',
      '....###....'
    ]
  },
  {
    id: 13, name: 'BUTTERFLY', world: 2, mode: 'center',
    colors: ['amber', 'orange', 'magenta', 'violet'],
    rows: [
      '.##..S..##.',
      '####.S.####',
      '#ggggSgggg#',
      '#ggggSgggg#',
      '.####S####.',
      '..###S###..',
      '.####S####.',
      '.##..S..##.',
      '.#...S...#.'
    ]
  },
  {
    id: 14, name: 'SUPERNOVA', world: 2, mode: 'center',
    colors: ['amber', 'orange'],
    kindColors: { glass: 'lime', chain: 'red' },
    rows: [
      '.....#.....',
      '....###....',
      '....###....',
      'S#########S',
      '.ggggggggg.',
      '..###c###..',
      '...ggggg...',
      '..###.###..',
      '.###...###.',
      '.##.....##.'
    ]
  },
  {
    id: 15, name: 'EVERGREEN', world: 2, mode: 'list',
    colors: ['amber', 'green', 'green', 'green', 'green', 'teal', 'green', 'green', 'green', 'green', 'brown'],
    kindColors: { glass: 'red', chain: 'blue' },
    rows: [
      '.....g.....',
      '....###....',
      '...#####...',
      '..#g#g#g#..',
      '...#####...',
      '..#######..',
      '.#g#####g#.',
      '..#######..',
      '.#########.',
      '#g##c#c##g#',
      '.SS.###.SS.'
    ]
  },
  {
    id: 16, name: 'SPIRAL', world: 2, mode: 'rows',
    colors: ['red', 'orange', 'amber', 'lime', 'green', 'cyan', 'blue', 'violet', 'magenta'],
    rows: [
      'S#########S',
      '..........#',
      '#########.#',
      '#.......#.#',
      '#.ggggg.#.#',
      '#.#.....#.#',
      '#.#######.#',
      '#.........#',
      'S#########S'
    ]
  },
  {
    id: 17, name: 'WILDCAT', world: 2, mode: 'center',
    colors: ['orange', 'amber'],
    kindColors: { glass: 'green', chain: 'pink' },
    rows: [
      '#.........#',
      '##.......##',
      '###.....###',
      '###########',
      '###g###g###',
      'S#########S',
      '.####c####.',
      '..#######..',
      '...#####...'
    ]
  },
  {
    id: 18, name: 'BONEYARD', world: 2, mode: 'list',
    colors: ['silver', 'silver', 'silver', 'silver', 'silver', 'silver', 'silver', 'amber', 'silver'],
    kindColors: { glass: 'cyan', chain: 'violet' },
    rows: [
      '..ggggggg..',
      '.#########.',
      '###########',
      '##..###..##',
      '##..###..##',
      '#####.#####',
      '.#ccccccc#.',
      '..#.#.#.#..',
      '..S.S.S.S..'
    ]
  },
  {
    id: 19, name: 'FORTRESS', world: 2, mode: 'checker',
    colors: ['blue', 'indigo'],
    kindColors: { glass: 'cyan', chain: 'amber' },
    rows: [
      '#.#.#.#.#.#',
      '###########',
      '#S#######S#',
      '#S#ggcgg#S#',
      '#S#ggcgg#S#',
      '#S#######S#',
      '###########',
      '####...####',
      '####...####'
    ]
  },
  {
    id: 20, name: 'OVERLORD', world: 2, mode: 'center', top: 500,
    colors: ['red', 'magenta', 'violet'],
    boss: OVERLORD,
    rows: [
      '.....S.....',
      '....#g#....',
      '...#g.g#...',
      '..#g...g#..',
      '.Sg..c..gS.',
      '..#g...g#..',
      '...#g.g#...',
      '....#g#....',
      '.....S.....'
    ]
  }
];

export const BOSS_LEVELS = [10, 20];

export function getLevel(id: number): Def {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, id - 1))];
}

export interface Cell {
  row: number;
  col: number;
  kind: BrickKind;
  color: ColorName;
}

const CH: Record<string, BrickKind> = { '#': 'regular', g: 'glass', c: 'chain', S: 'steel' };

export function cellColor(def: Def, row: number, col: number, kind: BrickKind): ColorName {
  if (kind !== 'steel' && def.kindColors?.[kind]) return def.kindColors[kind] as ColorName;
  const n = def.colors.length;
  const rows = def.rows.length;
  switch (def.mode) {
    case 'rows': return def.colors[row % n];
    case 'list': return def.colors[Math.min(row, n - 1)];
    case 'cols': return def.colors[Math.min(n - 1, Math.floor((col * n) / COLS))];
    case 'diag': return def.colors[Math.floor((row + col) / 2) % n];
    case 'checker': return def.colors[(row + col) % n];
    case 'center': {
      const cr = (rows - 1) / 2;
      const cc = (COLS - 1) / 2;
      const d = Math.hypot((col - cc) * CELL_W, (row - cr) * CELL_H);
      const maxD = Math.hypot(cc * CELL_W, cr * CELL_H) || 1;
      return def.colors[Math.min(n - 1, Math.floor((d / maxD) * n))];
    }
  }
}

export function parseLevel(def: Def): Cell[] {
  const cells: Cell[] = [];
  def.rows.forEach((line, row) => {
    for (let col = 0; col < line.length; col++) {
      const kind = CH[line[col]];
      if (!kind) continue;
      cells.push({ row, col, kind, color: cellColor(def, row, col, kind) });
    }
  });
  return cells;
}

export function levelTop(def: Def): number {
  return def.top ?? GRID_TOP;
}

/** Used by the menu to preview colours. */
export const swatch = (c: ColorName): number => PALETTE[c].base;
