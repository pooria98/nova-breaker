// Validates the 20 level layouts:
//  - every row is 11 columns and uses legal symbols
//  - every breakable brick can eventually be reached (steel never walls one off for good)
//  - every shape is unique
//  - flags risky steel placement (long steel runs hugging a side wall)
import { LEVELS } from '../src/data/levels';

const COLS = 11;
let errors = 0;
let warns = 0;
const shapes = new Map<string, number>();

for (const lv of LEVELS) {
  const rows = lv.rows;
  const R = rows.length;
  const fail = (m: string) => { errors++; console.log(`  ✗ L${lv.id} ${m}`); };
  const warn = (m: string) => { warns++; console.log(`  ! L${lv.id} ${m}`); };

  rows.forEach((r, i) => {
    if (r.length !== COLS) fail(`row ${i} has ${r.length} columns: "${r}"`);
    if (/[^.#gcS]/.test(r)) fail(`row ${i} has illegal symbols: "${r}"`);
  });

  const at = (r: number, c: number) => rows[r]?.[c] ?? '.';
  const breakable = (r: number, c: number) => '#gc'.includes(at(r, c));
  const steel = (r: number, c: number) => at(r, c) === 'S';

  // Fixpoint: a cell becomes "open" if empty and connected to the outside (top/bottom are open,
  // side walls are closed). A breakable brick is removable if it touches an open cell.
  const open: boolean[][] = Array.from({ length: R }, () => Array(COLS).fill(false));
  const removed: boolean[][] = Array.from({ length: R }, () => Array(COLS).fill(false));
  const isFree = (r: number, c: number) => !steel(r, c) && (at(r, c) === '.' || removed[r]?.[c]);
  let changed = true;
  while (changed) {
    changed = false;
    // flood the open space
    const stack: [number, number][] = [];
    const seen: boolean[][] = Array.from({ length: R }, () => Array(COLS).fill(false));
    for (let c = 0; c < COLS; c++) {
      if (isFree(0, c)) stack.push([0, c]);
      if (isFree(R - 1, c)) stack.push([R - 1, c]);
    }
    while (stack.length) {
      const [r, c] = stack.pop()!;
      if (seen[r][c]) continue;
      seen[r][c] = true;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= R || nc < 0 || nc >= COLS) continue;
        if (!seen[nr][nc] && isFree(nr, nc)) stack.push([nr, nc]);
      }
    }
    for (let r = 0; r < R; r++) for (let c = 0; c < COLS; c++) open[r][c] = seen[r][c];
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!breakable(r, c) || removed[r][c]) continue;
        const exposedTop = r === 0;
        const exposedBottom = r === R - 1;
        const touches = exposedTop || exposedBottom ||
          [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => {
            const nr = r + dr, nc = c + dc;
            return nr >= 0 && nr < R && nc >= 0 && nc < COLS && open[nr][nc];
          });
        if (touches) { removed[r][c] = true; changed = true; }
      }
    }
  }
  let total = 0, stuck = 0;
  for (let r = 0; r < R; r++) for (let c = 0; c < COLS; c++) if (breakable(r, c)) {
    total++;
    if (!removed[r][c]) { stuck++; fail(`brick at row ${r}, col ${c} can never be reached`); }
  }
  if (!lv.boss && total === 0) fail('no breakable bricks');

  // Risky steel: 3+ steel stacked in the outer columns
  for (const col of [0, COLS - 1]) {
    let run = 0;
    for (let r = 0; r < R; r++) { run = steel(r, col) ? run + 1 : 0; if (run >= 3) { warn(`steel run of 3+ against the side wall (col ${col})`); break; } }
  }

  const hp = rows.join('').split('').reduce((a, ch) => a + (ch === '#' ? 1 : ch === 'g' ? 2 : ch === 'c' ? 3 : 0), 0);
  const steelN = rows.join('').split('').filter((c) => c === 'S').length;
  const sig = rows.join('/');
  if (shapes.has(sig)) fail(`identical to level ${shapes.get(sig)}`);
  shapes.set(sig, lv.id);

  console.log(`\nL${String(lv.id).padStart(2)} ${lv.name.padEnd(11)} world ${lv.world}${lv.boss ? '  [BOSS ' + lv.boss.name + ']' : ''}  bricks:${total}  HP:${hp}  steel:${steelN}  ${stuck ? '✗' : '✓ clearable'}`);
  console.log(rows.map((r) => '   ' + r.replace(/\./g, '·')).join('\n'));
}

console.log(`\n${errors} error(s), ${warns} warning(s)`);
process.exit(errors ? 1 : 0);
