// Sunspire Tactics — rules: movement (Dijkstra over terrain costs), combat maths, enemy AI planning.
import { COLS, ROWS, TERRAIN, CLASSES } from './data.js';

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const terrainAt = (map, x, y) => TERRAIN[map.rows[y][x]];
export const unitAt = (units, x, y) => units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;

/** Effective attack range; archers/bowmen on a hill reach one tile further. */
export function rangeOf(map, unit, x = unit.x, y = unit.y) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const hillBonus = (unit.cls === 'archer' || unit.cls === 'bowman') && map.rows[y][x] === 'H' ? 1 : 0;
  return [lo, hi + hillBonus];
}

export function inRange(map, unit, target, x = unit.x, y = unit.y) {
  const [lo, hi] = rangeOf(map, unit, x, y);
  const d = Math.abs(x - target.x) + Math.abs(y - target.y);
  return d >= lo && d <= hi;
}

/**
 * Every tile `unit` can end its move on, with the cheapest path to it.
 * Allies may be passed through but not stopped on; enemies block entirely.
 */
export function reachableTiles(map, units, unit) {
  const budget = CLASSES[unit.cls].move;
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    const curEntry = best.get(key(cur.x, cur.y));
    if (!curEntry || cur.cost > curEntry.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const step = terrainAt(map, x, y).cost;
      if (!isFinite(step)) continue;
      const blocker = unitAt(units, x, y);
      if (blocker && blocker.team !== unit.team) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const old = best.get(key(x, y));
      if (old && old.cost <= cost) continue;
      best.set(key(x, y), { x, y, cost, path: [...curEntry.path, { x, y }] });
      frontier.push({ x, y, cost });
    }
  }
  // Cannot stop on an occupied tile (except its own start).
  for (const [k, tile] of best) {
    const occupant = unitAt(units, tile.x, tile.y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

/** Tiles `unit` could strike from (x, y) — for the red range overlay. */
export function strikeTiles(map, unit, x = unit.x, y = unit.y) {
  const [lo, hi] = rangeOf(map, unit, x, y);
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    const d = Math.abs(tx - x) + Math.abs(ty - y);
    if (d >= lo && d <= hi) tiles.push({ x: tx, y: ty });
  }
  return tiles;
}

/**
 * Full damage preview for attacker -> defender, exactly what the HUD shows and combat uses.
 * movedTiles feeds the lancer/raider charge bonus.
 */
export function previewAttack(map, attacker, defender, movedTiles = 0, fromX = attacker.x, fromY = attacker.y) {
  const a = CLASSES[attacker.cls];
  const d = CLASSES[defender.cls];
  const ground = terrainAt(map, defender.x, defender.y);
  let atk = a.atk + (attacker.levelBonus || 0);
  const notes = [];
  if ((attacker.cls === 'lancer' || attacker.cls === 'raider') && movedTiles >= 3) { atk += 3; notes.push('Charge +3'); }
  if ((attacker.cls === 'archer' || attacker.cls === 'bowman') && map.rows[fromY][fromX] === 'H') { atk += 2; notes.push('High ground +2'); }
  if (ground.def) notes.push(`${ground.name} +${ground.def} def`);
  const damage = Math.max(1, atk - d.def - ground.def);
  const hit = Math.max(45, Math.min(100, a.hit - ground.dodge));
  const counter = inRange(map, defender, attacker) && defender.hp > damage
    ? Math.max(1, d.atk - a.def - terrainAt(map, fromX, fromY).def)
    : 0;
  return { damage, hit, counter, notes, lethal: damage >= defender.hp };
}

/**
 * Enemy AI: pick the move+attack with the best expected value (kills first, then damage,
 * then safe ground); if nothing is in reach, advance on the nearest hero.
 * Returns { path, target|null }.
 */
export function planEnemy(map, units, enemy) {
  const heroes = units.filter((u) => u.team === 'player' && u.hp > 0);
  const tiles = reachableTiles(map, units, enemy);
  let best = null;
  for (const tile of tiles.values()) {
    const moved = tile.path.length - 1;
    for (const hero of heroes) {
      if (!inRange(map, enemy, hero, tile.x, tile.y)) continue;
      const p = previewAttack(map, enemy, hero, moved, tile.x, tile.y);
      let score = (p.damage * p.hit) / 100 + (p.lethal ? 60 : 0) + terrainAt(map, tile.x, tile.y).def * 1.5;
      score -= p.counter * 0.55;                       // don't trade badly
      score += (hero.maxHp - hero.hp) * 0.12;          // finish the wounded
      if (hero.cls === 'cleric' || hero.cls === 'mage') score += 3;
      if (!best || score > best.score) best = { score, path: tile.path, target: hero, moved };
    }
  }
  if (best) return best;
  // No attack available: close the distance, preferring defensive ground, boss holds back a little.
  let advance = null;
  for (const tile of tiles.values()) {
    const nearest = Math.min(...heroes.map((h) => Math.abs(h.x - tile.x) + Math.abs(h.y - tile.y)));
    const score = -nearest * 4 + terrainAt(map, tile.x, tile.y).def * 2 - tile.cost * 0.1;
    if (!advance || score > advance.score) advance = { score, path: tile.path, target: null, moved: tile.path.length - 1 };
  }
  return advance;
}
