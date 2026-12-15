// Sunspire Tactics — game state, input (mouse + keyboard), turn flow, animation and shot staging.
import { COLS, ROWS, TILE, OX, OY, W, H, CLASSES, MAPS, HERO_NAMES } from './data.js';
import { reachableTiles, previewAttack, planEnemy, inRange, unitAt, key } from './logic.js';
import { draw, tileCenter, BUTTONS } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);

// Seeded RNG when ?seed= is present (screenshot scenes), otherwise Math.random.
let seed = parseInt(params.get('seed') || '0', 10);
const rng = seed ? () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; } : Math.random;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const st = {
  screen: 'title', mapIndex: 0, map: MAPS[0], units: [], turn: 1, phase: 'player',
  selected: null, inspect: null, mode: 'move', reach: null, targets: [], healTargets: [],
  hover: null, cursor: null, preview: null, log: [], banner: '', bannerT: 0,
  floaters: [], particles: [], projectiles: [], busy: false, muted: false,
  movedTiles: 0, undoPos: null,
};

function makeUnit(cls, team, x, y, levelBonus = 0) {
  const c = CLASSES[cls];
  const { px, py } = tileCenter(x, y);
  return {
    cls, team, x, y, px, py, facing: team === 'player' ? 1 : -1,
    name: team === 'player' ? HERO_NAMES[cls] : c.label,
    maxHp: c.hp + levelBonus * 3, hp: c.hp + levelBonus * 3,
    acted: false, levelBonus,
  };
}

function setupBattle(mapIndex, levelBonus = 0) {
  st.mapIndex = mapIndex;
  st.map = MAPS[mapIndex];
  st.units = [
    ...st.map.party.map(([cls, x, y]) => makeUnit(cls, 'player', x, y, levelBonus)),
    ...st.map.foes.map(([cls, x, y]) => makeUnit(cls, 'enemy', x, y)),
  ];
  st.turn = 1;
  st.phase = 'player';
  st.selected = null; st.inspect = null; st.preview = null;
  st.mode = 'move'; st.reach = null; st.targets = []; st.healTargets = [];
  st.floaters = []; st.particles = []; st.projectiles = [];
  st.log = [`${st.map.name} — ${st.map.objective}.`];
  st.screen = 'play';
  showBanner('YOUR TURN');
}

function log(line) {
  st.log.push(line);
  if (st.log.length > 12) st.log.shift();
  statusEl.textContent = line;
}
function showBanner(text) { st.banner = text; st.bannerT = 1400; }
function floater(x, y, text, color = '#ffffff', size = 30) {
  st.floaters.push({ x, y, text, color, size, life: 1.15 });
}
function burst(px, py, color, n = 16, speed = 150) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = speed * (0.35 + rng() * 0.85);
    st.particles.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: 3 + rng() * 4, color, life: 0.9 });
  }
}

// ---------- movement & combat sequences ----------
async function animateMove(unit, path) {
  unit.animating = true;
  sfx.move();
  for (const step of path.slice(1)) {
    const from = { px: unit.px, py: unit.py };
    const to = tileCenter(step.x, step.y);
    unit.facing = to.px >= from.px ? 1 : -1;
    const t0 = performance.now(), dur = 125;
    while (performance.now() - t0 < dur) {
      const k = Math.min(1, (performance.now() - t0) / dur);
      unit.px = from.px + (to.px - from.px) * k;
      unit.py = from.py + (to.py - from.py) * k - Math.sin(k * Math.PI) * 7;
      await sleep(16);
    }
    unit.x = step.x; unit.y = step.y;
    unit.px = to.px; unit.py = to.py;
  }
  unit.animating = false;
}

async function projectile(from, to, color, r = 6, dur = 300) {
  const p = { x: from.px, y: from.py - 24, vx: 0, vy: 0, color, r };
  st.projectiles.push(p);
  const t0 = performance.now();
  while (performance.now() - t0 < dur) {
    const k = Math.min(1, (performance.now() - t0) / dur);
    const nx = from.px + (to.px - from.px) * k;
    const ny = (from.py - 24) + (to.py - 24 - (from.py - 24)) * k - Math.sin(k * Math.PI) * 46;
    p.vx = (nx - p.x) * 18; p.vy = (ny - p.y) * 18;
    p.x = nx; p.y = ny;
    await sleep(16);
  }
  st.projectiles = st.projectiles.filter((q) => q !== p);
}

function applyDamage(target, amount, sourceName) {
  target.hp = Math.max(0, target.hp - amount);
  floater(target.px, target.py - 58, `-${amount}`, target.team === 'player' ? '#fca5a5' : '#fde68a', 34);
  burst(target.px, target.py - 16, target.team === 'player' ? '#93c5fd' : '#fca5a5', 14);
  if (target.hp <= 0) {
    floater(target.px, target.py - 92, 'KO!', '#ffffff', 30);
    burst(target.px, target.py - 16, '#fbbf24', 26, 210);
    sfx.death();
    log(`${target.name} is defeated${sourceName ? ' by ' + sourceName : ''}!`);
  }
}

async function attackSequence(attacker, defender, movedTiles) {
  const p = previewAttack(st.map, attacker, defender, movedTiles);
  attacker.facing = defender.px >= attacker.px ? 1 : -1;
  const ranged = CLASSES[attacker.cls].range[1] > 1;
  const magic = attacker.cls === 'mage' || attacker.cls === 'hexer';
  if (magic) { sfx.boom(); await projectile(attacker, defender, '#e879f9', 10, 360); }
  else if (ranged) { sfx.shoot(); await projectile(attacker, defender, '#78350f', 4, 260); }
  else {
    sfx.swing();
    const dx = Math.sign(defender.px - attacker.px) * 22;
    attacker.px += dx; await sleep(130); attacker.px -= dx;
  }
  if (rng() * 100 >= p.hit) {
    floater(defender.px, defender.py - 58, 'MISS', '#e2e8f0', 28);
    log(`${attacker.name} attacks ${defender.name} — missed (${p.hit}% to hit, cover helped).`);
    sfx.miss();
  } else {
    sfx.hit();
    log(`${attacker.name} hits ${defender.name} for ${p.damage}${p.notes.length ? ' (' + p.notes.join(', ') + ')' : ''}.`);
    applyDamage(defender, p.damage, attacker.name);
    if (magic) { // splash to the defender's neighbours on the same team
      for (const u of st.units) {
        if (u !== defender && u.team === defender.team && u.hp > 0 &&
            Math.abs(u.x - defender.x) + Math.abs(u.y - defender.y) === 1) {
          floater(u.px, u.py - 58, 'splash', '#f0abfc', 20);
          applyDamage(u, 3, attacker.name);
        }
      }
      burst(defender.px, defender.py - 16, '#e879f9', 30, 240);
    }
  }
  await sleep(420);
  // Counter-attack if the defender survived and can reach back.
  if (defender.hp > 0 && attacker.hp > 0 && p.counter > 0 && inRange(st.map, defender, attacker)) {
    const cp = previewAttack(st.map, defender, attacker, 0);
    defender.facing = attacker.px >= defender.px ? 1 : -1;
    sfx.swing();
    if (rng() * 100 < cp.hit) {
      log(`${defender.name} counters ${attacker.name} for ${cp.damage}.`);
      applyDamage(attacker, cp.damage, defender.name);
    } else {
      floater(attacker.px, attacker.py - 58, 'MISS', '#e2e8f0', 24);
      log(`${defender.name}'s counter misses.`);
    }
    await sleep(420);
  }
}

async function healSequence(cleric, ally) {
  sfx.heal();
  await projectile(cleric, ally, '#4ade80', 7, 320);
  const amount = Math.min(9, ally.maxHp - ally.hp);
  ally.hp += amount;
  floater(ally.px, ally.py - 58, `+${amount}`, '#86efac', 34);
  burst(ally.px, ally.py - 20, '#86efac', 18, 110);
  log(`${cleric.name} heals ${ally.name} for ${amount} HP.`);
  await sleep(380);
}

function checkEnd() {
  const heroes = st.units.some((u) => u.team === 'player' && u.hp > 0);
  const foes = st.units.some((u) => u.team === 'enemy' && u.hp > 0);
  if (!foes) {
    st.screen = st.mapIndex === 0 ? 'victory' : 'campaign';
    st.selected = null; st.preview = null;
    sfx.win();
    log(st.screen === 'campaign' ? 'Campaign won — Sunspire is free!' : 'Battle won!');
    return true;
  }
  if (!heroes) {
    st.screen = 'defeat';
    st.selected = null; st.preview = null;
    sfx.lose();
    log('All heroes have fallen.');
    return true;
  }
  return false;
}

// ---------- player flow ----------
function selectUnit(unit) {
  st.selected = unit;
  st.inspect = null;
  st.mode = 'move';
  st.reach = reachableTiles(st.map, st.units, unit);
  st.targets = []; st.healTargets = []; st.preview = null;
  st.movedTiles = 0; st.undoPos = null;
  sfx.select();
}

function deselect() {
  st.selected = null; st.reach = null; st.targets = []; st.healTargets = [];
  st.preview = null; st.mode = 'move'; st.undoPos = null;
}

function finishUnit(unit) {
  unit.acted = true;
  deselect();
  if (!checkEnd() && st.units.filter((u) => u.team === 'player' && u.hp > 0).every((u) => u.acted)) {
    log('All heroes have acted — End Turn when ready.');
  }
}

function afterMove(unit) {
  st.targets = st.units.filter((u) => u.team === 'enemy' && u.hp > 0 && inRange(st.map, unit, u));
  st.healTargets = unit.cls === 'cleric'
    ? st.units.filter((u) => u.team === 'player' && u.hp > 0 && u.hp < u.maxHp &&
        Math.abs(u.x - unit.x) + Math.abs(u.y - unit.y) <= 2)
    : [];
  if (st.targets.length || st.healTargets.length) {
    st.mode = 'act';
    log(`${unit.name}: choose a ${st.targets.length ? 'red target' : 'green ally'}, or Wait.`);
  } else {
    finishUnit(unit);
  }
}

async function playerClickTile(x, y) {
  if (st.screen !== 'play' || st.phase !== 'player' || st.busy) return;
  const clicked = unitAt(st.units, x, y);
  if (st.selected && st.mode === 'act') {
    if (clicked && st.targets.includes(clicked)) {
      st.busy = true;
      const attacker = st.selected;
      deselect();
      await attackSequence(attacker, clicked, st.movedTiles);
      st.busy = false;
      finishUnit(attacker);
      return;
    }
    if (clicked && st.healTargets.includes(clicked)) {
      st.busy = true;
      const cleric = st.selected;
      deselect();
      await healSequence(cleric, clicked);
      st.busy = false;
      finishUnit(cleric);
      return;
    }
    return; // must Wait or Esc first — no accidental re-select mid-action
  }
  if (st.selected && st.mode === 'move') {
    const tile = st.reach && st.reach.get(key(x, y));
    if (tile && (x !== st.selected.x || y !== st.selected.y)) {
      st.busy = true;
      const unit = st.selected;
      st.undoPos = { x: unit.x, y: unit.y };
      st.movedTiles = tile.path.length - 1;
      st.reach = null; st.preview = null;
      await animateMove(unit, tile.path);
      st.busy = false;
      afterMove(unit);
      return;
    }
    if (clicked === st.selected) { // attack/heal without moving
      st.movedTiles = 0;
      st.undoPos = { x, y };
      afterMove(st.selected);
      return;
    }
  }
  if (clicked && clicked.team === 'player' && !clicked.acted) selectUnit(clicked);
  else if (clicked) { st.inspect = clicked; if (!st.selected) sfx.select(); }
  else deselect();
}

async function endTurn() {
  if (st.screen !== 'play' || st.phase !== 'player' || st.busy) return;
  deselect();
  st.phase = 'enemy';
  st.busy = true;
  showBanner('ENEMY TURN');
  sfx.turn();
  for (const u of st.units) if (u.team === 'enemy') u.acted = false;
  await sleep(750);
  for (const enemy of st.units.filter((u) => u.team === 'enemy' && u.hp > 0)) {
    if (st.screen !== 'play') break;
    if (st.map.rows[enemy.y][enemy.x] === '+') enemy.hp = Math.min(enemy.maxHp, enemy.hp + 3);
    const plan = planEnemy(st.map, st.units, enemy);
    if (plan && plan.path.length > 1) await animateMove(enemy, plan.path);
    if (plan && plan.target && plan.target.hp > 0 && inRange(st.map, enemy, plan.target)) {
      await attackSequence(enemy, plan.target, plan.moved);
    }
    enemy.acted = true;
    if (checkEnd()) { st.busy = false; return; }
    await sleep(180);
  }
  st.turn += 1;
  st.phase = 'player';
  for (const u of st.units) {
    if (u.team !== 'player') continue;
    u.acted = false;
    if (u.hp > 0 && st.map.rows[u.y][u.x] === '+') {
      const healed = Math.min(3, u.maxHp - u.hp);
      if (healed > 0) { u.hp += healed; floater(u.px, u.py - 58, `+${healed} fort`, '#86efac', 20); }
    }
  }
  showBanner('YOUR TURN');
  sfx.turn();
  log(`Turn ${st.turn} — your move, commander.`);
  st.busy = false;
}

// ---------- input ----------
function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.width = Math.round(W * scale * devicePixelRatio);
  canvas.height = Math.round(H * scale * devicePixelRatio);
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
  canvas.style.left = `${(innerWidth - W * scale) / 2}px`;
  canvas.style.top = `${(innerHeight - H * scale) / 2}px`;
  canvas.style.position = 'fixed';
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
}
addEventListener('resize', fitCanvas);
fitCanvas();

function toGame(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H };
}
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const tileAtPoint = (p) => {
  const x = Math.floor((p.x - OX) / TILE), y = Math.floor((p.y - OY) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
};

function updateHover(tile) {
  st.hover = tile;
  st.preview = null;
  if (!tile || st.screen !== 'play') return;
  const hovered = unitAt(st.units, tile.x, tile.y);
  if (st.selected && hovered && hovered.team === 'enemy' &&
      (st.mode === 'act' ? st.targets.includes(hovered) : inRange(st.map, st.selected, hovered))) {
    st.preview = {
      attacker: st.selected, defender: hovered,
      p: previewAttack(st.map, st.selected, hovered, st.mode === 'act' ? st.movedTiles : 0),
    };
  }
}

canvas.addEventListener('pointermove', (ev) => updateHover(tileAtPoint(toGame(ev))));
canvas.addEventListener('pointerdown', (ev) => {
  const p = toGame(ev);
  if (inRect(p, { ...BUTTONS.sound, y: 11 })) {
    st.muted = !st.muted; setMuted(st.muted);
    if (!st.muted) sfx.select();
    return;
  }
  if (inRect(p, { ...BUTTONS.restart, y: 11 })) {
    setupBattle(st.screen === 'campaign' || st.screen === 'title' ? 0 : st.mapIndex, st.mapIndex);
    return;
  }
  if (st.screen !== 'play') {
    if (inRect(p, BUTTONS.center)) {
      if (st.screen === 'title' || st.screen === 'campaign') setupBattle(0, 0);
      else if (st.screen === 'victory') setupBattle(1, 1);
      else setupBattle(st.mapIndex, st.mapIndex);
      sfx.turn();
    }
    return;
  }
  if (inRect(p, BUTTONS.endTurn)) { endTurn(); return; }
  if (inRect(p, BUTTONS.wait) && st.selected && st.mode === 'act') { finishUnit(st.selected); return; }
  const tile = tileAtPoint(p);
  if (tile) { st.cursor = tile; playerClickTile(tile.x, tile.y); }
});

addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (st.screen !== 'play') {
    if (k === 'enter' || k === ' ') canvas.dispatchEvent(new PointerEvent('pointerdown', {
      clientX: canvas.getBoundingClientRect().left + (BUTTONS.center.x + 10) / W * canvas.getBoundingClientRect().width,
      clientY: canvas.getBoundingClientRect().top + (BUTTONS.center.y + 10) / H * canvas.getBoundingClientRect().height,
    }));
    return;
  }
  if (!st.cursor) st.cursor = { x: 1, y: 3 };
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    st.cursor.x = Math.max(0, Math.min(COLS - 1, st.cursor.x + moves[k][0]));
    st.cursor.y = Math.max(0, Math.min(ROWS - 1, st.cursor.y + moves[k][1]));
    updateHover(st.cursor);
    ev.preventDefault();
  } else if (k === 'enter') playerClickTile(st.cursor.x, st.cursor.y);
  else if (k === ' ') { ev.preventDefault(); endTurn(); }
  else if (k === 'tab') {
    ev.preventDefault();
    const ready = st.units.filter((u) => u.team === 'player' && u.hp > 0 && !u.acted && u !== st.selected);
    if (ready.length && st.mode === 'move') { selectUnit(ready[0]); st.cursor = { x: ready[0].x, y: ready[0].y }; }
  } else if (k === 'escape') {
    if (st.selected && st.mode === 'act' && st.undoPos) {
      const u = st.selected;
      u.x = st.undoPos.x; u.y = st.undoPos.y;
      const c = tileCenter(u.x, u.y); u.px = c.px; u.py = c.py;
      selectUnit(u);
      log(`${u.name} steps back — move undone.`);
    } else deselect();
  }
});

// ---------- screenshot scenes (?shot=cover|title|clash|victory) ----------
// Each stages a real mid-game position through the same state the player sees.
const placedOnce = new Set();
function place(cls, x, y, hp) {
  const u = st.units.find((q) => q.cls === cls && !placedOnce.has(q)) || st.units.find((q) => q.cls === cls);
  placedOnce.add(u);
  u.x = x; u.y = y;
  const c = tileCenter(x, y); u.px = c.px; u.py = c.py;
  if (hp) u.hp = hp;
  return u;
}
function stageShot(name) {
  if (name === 'title') { setupBattle(0); st.screen = 'title'; st.bannerT = 0; return; }
  if (name === 'victory') {
    setupBattle(1, 1);
    place('knight', 6, 3, 24); place('lancer', 5, 1, 18); place('archer', 4, 2, 20);
    place('mage', 4, 5, 15); place('cleric', 5, 5, 19);
    for (const u of st.units) if (u.team === 'enemy') u.hp = 0;
    st.turn = 7; st.screen = 'campaign'; st.bannerT = 0;
    st.log = ['Warlord defeated by Bram!', 'Campaign won — Sunspire is free!'];
    return;
  }
  setupBattle(0);
  st.bannerT = 0;
  if (name === 'clash') {
    st.turn = 4;
    place('knight', 5, 3, 19).acted = true;
    place('lancer', 4, 1, 16);
    place('archer', 3, 2, 18).acted = true;
    const mage = place('mage', 4, 4, 17);
    place('cleric', 3, 5, 14);
    const brute = place('brute', 6, 4, 14);
    place('raider', 6, 3, 12); place('raider', 7, 5, 20);
    place('bowman', 8, 1, 17); place('hexer', 8, 5, 16); place('warlord', 8, 3, 34);
    selectUnit(mage);
    st.mode = 'act';
    st.targets = [brute];
    st.preview = { attacker: mage, defender: brute, p: previewAttack(st.map, mage, brute, 2) };
    st.hover = { x: 6, y: 4 };
    floater(brute.px, brute.py - 62, '-10', '#fde68a', 36);
    burst(brute.px, brute.py - 18, '#e879f9', 22, 200);
    st.log = ['Bram hits Brute for 6.', 'Wren shoots Raider for 8.', 'Odile: choose a red target, or Wait.'];
    return;
  }
  // cover: turn 3 at the ford, archer selected with move overlay + attack preview
  st.turn = 3;
  place('knight', 4, 3, 21);
  place('lancer', 3, 1, 16);
  const archer = place('archer', 2, 2, 18);
  place('mage', 2, 5, 17);
  place('cleric', 3, 5, 14);
  const brute = place('brute', 6, 3, 19);
  place('raider', 6, 2, 20); place('raider', 6, 4, 12);
  place('bowman', 8, 1, 17); place('hexer', 8, 5, 16); place('warlord', 8, 3, 34);
  selectUnit(archer);
  st.hover = { x: 4, y: 2 };
  st.preview = { attacker: archer, defender: brute, p: previewAttack(st.map, archer, brute, 0, 4, 2) };
  st.log = ['Sella charges Raider for 11 (Charge +3).', 'Brute hits Bram for 5.', 'Wren: click a BLUE tile to move.'];
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  if (st.bannerT > 0) st.bannerT -= dt;
  for (const f of st.floaters) { f.y -= dt * 0.045; f.life -= dt / 1000; }
  st.floaters = st.floaters.filter((f) => f.life > 0);
  for (const p of st.particles) {
    p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; p.vy += 320 * dt / 1000; p.life -= dt / 1000;
  }
  st.particles = st.particles.filter((p) => p.life > 0);
  draw(ctx, st, now);
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else { setupBattle(0); st.screen = 'title'; st.bannerT = 0; }
requestAnimationFrame(frame);
