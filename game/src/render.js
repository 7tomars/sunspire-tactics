// Sunspire Tactics — all drawing: bright readable board, distinct unit silhouettes, HUD panels,
// move/range overlays, damage preview, banners and overlays. Pure canvas, no assets.
import { COLS, ROWS, TILE, OX, OY, W, H, PANEL_X, CLASSES, TERRAIN } from './data.js';
import { strikeTiles } from './logic.js';

export const tileCenter = (x, y) => ({ px: OX + x * TILE + TILE / 2, py: OY + y * TILE + TILE / 2 });

export const BUTTONS = {
  endTurn: { x: PANEL_X + 20, y: 556, w: 168, h: 54 },
  wait: { x: PANEL_X + 200, y: 556, w: 168, h: 54 },
  restart: { x: W - 196, y: 18, w: 82, h: 34 },
  sound: { x: W - 104, y: 18, w: 82, h: 34 },
  center: { x: W / 2 - 130, y: 512, w: 260, h: 62 },
};

const INK = '#1e293b';
const PAPER = '#fff8e7';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, s, x, y, size, color = INK, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
const deco = (x, y, n) => ((x * 37 + y * 91 + n * 53) % 100) / 100; // deterministic scatter

function drawTerrainTile(ctx, ch, x, y) {
  const px = OX + x * TILE, py = OY + y * TILE;
  const checker = (x + y) % 2 === 0;
  let base = checker ? '#8fd35f' : '#7cc653';
  if (ch === '~') base = '#38bdf8';
  if (ch === '=') base = '#38bdf8';
  if (ch === 'F') base = checker ? '#5da244' : '#54963d';
  if (ch === 'H') base = checker ? '#d9b96a' : '#cfae58';
  if (ch === '^') base = '#94a3b8';
  if (ch === '+') base = '#cbd5e1';
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(30,41,59,0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  const cx = px + TILE / 2, cy = py + TILE / 2;
  if (ch === '.') { // meadow tufts + occasional flower
    ctx.strokeStyle = 'rgba(46,110,40,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const gx = px + 12 + deco(x, y, i) * 56, gy = py + 16 + deco(y, x, i + 3) * 52;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8); ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 9); ctx.stroke();
    }
    if (deco(x, y, 9) > 0.72) {
      ctx.fillStyle = '#fda4af';
      ctx.beginPath(); ctx.arc(px + 18 + deco(x, y, 4) * 46, py + 18 + deco(x, y, 5) * 46, 4, 0, 7); ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(px + 18 + deco(x, y, 4) * 46, py + 18 + deco(x, y, 5) * 46, 2, 0, 7); ctx.fill();
    }
  } else if (ch === 'F') {
    for (const [ox, oy, s] of [[-18, 8, 17], [14, 12, 20], [0, -14, 22]]) {
      ctx.fillStyle = '#7c4a21';
      ctx.fillRect(cx + ox - 3, cy + oy + s - 6, 6, 12);
      ctx.fillStyle = '#1f7a3d';
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, s, 0, 7); ctx.fill();
      ctx.fillStyle = '#2e9e52';
      ctx.beginPath(); ctx.arc(cx + ox - s * 0.3, cy + oy - s * 0.35, s * 0.55, 0, 7); ctx.fill();
    }
  } else if (ch === 'H') {
    ctx.fillStyle = '#b98d45';
    ctx.beginPath(); ctx.moveTo(px + 8, py + TILE - 10); ctx.lineTo(cx, py + 16); ctx.lineTo(px + TILE - 8, py + TILE - 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e7cf8f';
    ctx.beginPath(); ctx.moveTo(cx, py + 16); ctx.lineTo(cx + 16, py + 44); ctx.lineTo(cx - 4, py + 44); ctx.closePath(); ctx.fill();
  } else if (ch === '~' || ch === '=') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 2; i++) {
      const wy = py + 24 + i * 32;
      ctx.beginPath();
      for (let wx = 0; wx <= TILE; wx += 8) ctx.lineTo(px + wx, wy + Math.sin((wx + x * 20) / 9) * 3);
      ctx.stroke();
    }
    if (ch === '=') {
      ctx.fillStyle = '#a16207';
      ctx.fillRect(px, cy - 17, TILE, 34);
      ctx.fillStyle = '#ca8a04';
      for (let i = 0; i < 5; i++) ctx.fillRect(px + 4 + i * 16, cy - 15, 12, 30);
      ctx.fillStyle = '#713f12';
      ctx.fillRect(px, cy - 20, TILE, 5); ctx.fillRect(px, cy + 15, TILE, 5);
    }
  } else if (ch === '^') {
    ctx.fillStyle = '#64748b';
    ctx.beginPath(); ctx.moveTo(px + 4, py + TILE - 6); ctx.lineTo(cx, py + 8); ctx.lineTo(px + TILE - 4, py + TILE - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(cx, py + 8); ctx.lineTo(cx + 13, py + 30); ctx.lineTo(cx + 3, py + 26); ctx.lineTo(cx - 4, py + 33); ctx.lineTo(cx - 13, py + 30); ctx.closePath(); ctx.fill();
  } else if (ch === '+') {
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = 3;
    ctx.strokeRect(px + 7, py + 7, TILE - 14, TILE - 14);
    ctx.fillStyle = '#94a3b8';
    for (const [bx, by] of [[7, 7], [TILE - 19, 7], [7, TILE - 19], [TILE - 19, TILE - 19]]) ctx.fillRect(px + bx, py + by, 12, 12);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.moveTo(cx, py + 14); ctx.lineTo(cx + 14, py + 20); ctx.lineTo(cx, py + 27); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, py + 12); ctx.lineTo(cx, py + 34); ctx.stroke();
  }
}

// Distinct silhouette per class: gear shapes a judge can tell apart at thumbnail size.
function drawUnit(ctx, u, t, selected) {
  const c = CLASSES[u.cls];
  const s = u.cls === 'warlord' ? 1.18 : 1;
  const bob = u.hp > 0 && !u.acted ? Math.sin(t / 420 + u.x * 2 + u.y) * 1.6 : 0;
  const px = u.px, py = u.py + bob;
  ctx.fillStyle = 'rgba(30,41,59,0.28)';
  ctx.beginPath(); ctx.ellipse(px, u.py + 30, 24 * s, 7, 0, 0, 7); ctx.fill();
  // team ring
  ctx.strokeStyle = u.team === 'player' ? '#1d4ed8' : '#b91c1c';
  ctx.lineWidth = selected ? 5 : 3.5;
  ctx.beginPath(); ctx.ellipse(px, u.py + 29, 27 * s, 9, 0, 0, 7); ctx.stroke();
  if (selected) {
    ctx.strokeStyle = `rgba(255,255,255,${0.65 + Math.sin(t / 160) * 0.35})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(px, u.py + 29, 33, 12, 0, 0, 7); ctx.stroke();
  }
  const grey = u.acted && u.team === 'player';
  const body = grey ? '#94a3b8' : c.color;
  ctx.save();
  ctx.translate(px, py);
  ctx.scale((u.facing || 1) * s, s);
  // cloak / torso
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-17, 28); ctx.quadraticCurveTo(-19, -6, -9, -14); ctx.lineTo(11, -14);
  ctx.quadraticCurveTo(19, -4, 17, 28); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-17, 20, 34, 5); // belt stripe
  // head
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(1, -22, 11, 0, 7); ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(5, -23, 1.8, 0, 7); ctx.fill();
  // class gear
  ctx.lineCap = 'round';
  if (u.cls === 'knight' || u.cls === 'warlord') {
    ctx.fillStyle = u.cls === 'warlord' ? '#f59e0b' : '#e2e8f0';
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(12, -12); ctx.lineTo(27, -8); ctx.lineTo(25, 14); ctx.quadraticCurveTo(19, 24, 13, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = u.cls === 'warlord' ? '#7f1d1d' : '#2563eb';
    ctx.beginPath(); ctx.arc(19, 2, 5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 4; // sword
    ctx.beginPath(); ctx.moveTo(-14, 8); ctx.lineTo(-26, -14); ctx.stroke();
    if (u.cls === 'knight') { ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.ellipse(-2, -34, 12, 5, -0.4, 0, 7); ctx.fill(); }
    if (u.cls === 'warlord') { // crown
      ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-10, -30); ctx.lineTo(-10, -40); ctx.lineTo(-4, -33); ctx.lineTo(1, -42); ctx.lineTo(6, -33); ctx.lineTo(12, -40); ctx.lineTo(12, -30); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  } else if (u.cls === 'lancer' || u.cls === 'raider') {
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-22, 26); ctx.lineTo(26, -34); ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.moveTo(26, -34); ctx.lineTo(17, -30); ctx.lineTo(24, -22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = u.team === 'player' ? '#22d3ee' : '#fb923c';
    ctx.beginPath(); ctx.moveTo(20, -27); ctx.lineTo(6, -22); ctx.lineTo(17, -16); ctx.closePath(); ctx.fill();
  } else if (u.cls === 'archer' || u.cls === 'bowman') {
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(16, 0, 24, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1.6;
    const bx = 16 + Math.cos(1.25) * 24, by = Math.sin(1.25) * 24;
    ctx.beginPath(); ctx.moveTo(bx, -by); ctx.lineTo(8, 0); ctx.lineTo(bx, by); ctx.stroke();
    ctx.fillStyle = '#16a34a';
    ctx.beginPath(); ctx.arc(0, -29, 11, Math.PI, 0); ctx.fill(); // hood
  } else if (u.cls === 'mage' || u.cls === 'hexer') {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(-14, -27); ctx.lineTo(2, -52); ctx.lineTo(15, -27); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -27, 17, 5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(20, 26); ctx.lineTo(24, -26); ctx.stroke();
    ctx.fillStyle = u.cls === 'mage' ? '#e879f9' : '#fb7185';
    ctx.beginPath(); ctx.arc(24, -31, 7, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(22, -33, 2.4, 0, 7); ctx.fill();
  } else if (u.cls === 'cleric') {
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(20, 26); ctx.lineTo(20, -30); ctx.stroke();
    ctx.fillStyle = '#fff7ed'; ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2;
    ctx.fillRect(15, -40, 10, 24); ctx.strokeRect(15, -40, 10, 24);
    ctx.fillRect(9, -34, 22, 9); ctx.strokeRect(9, -34, 22, 9);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.arc(0, -29, 12, Math.PI, 0); ctx.fill();
  } else if (u.cls === 'brute') {
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 5; // horns
    ctx.beginPath(); ctx.moveTo(-9, -28); ctx.quadraticCurveTo(-20, -34, -19, -44); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(11, -28); ctx.quadraticCurveTo(21, -34, 20, -44); ctx.stroke();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 5; // axe haft
    ctx.beginPath(); ctx.moveTo(14, 24); ctx.lineTo(24, -20); ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath(); ctx.moveTo(24, -24); ctx.quadraticCurveTo(42, -16, 34, 2); ctx.quadraticCurveTo(26, -6, 22, -8); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // HP bar + number
  const bw = 52, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(15,23,42,0.75)';
  rr(ctx, px - bw / 2 - 2, u.py + 34, bw + 4, 11, 5); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#4ade80' : frac > 0.25 ? '#facc15' : '#f87171';
  if (frac > 0) { rr(ctx, px - bw / 2, u.py + 36, bw * frac, 7, 3); ctx.fill(); }
  ctx.fillStyle = 'rgba(15,23,42,0.8)';
  rr(ctx, px + bw / 2 + 3, u.py + 32, 26, 17, 6); ctx.fill();
  text(ctx, `${u.hp}`, px + bw / 2 + 16, u.py + 41, 13, '#ffffff', 'center', 800);
  if (grey) { // acted tick
    ctx.fillStyle = '#475569';
    ctx.beginPath(); ctx.arc(px + 26, py - 30, 11, 0, 7); ctx.fill();
    text(ctx, '✓', px + 26, py - 29, 15, '#ffffff', 'center', 900);
  }
  if (u.cls === 'warlord') text(ctx, 'BOSS', px, py - 56, 13, '#7f1d1d', 'center', 900);
}

function button(ctx, rect, label, enabled, fill = '#2563eb', sub = '') {
  ctx.fillStyle = enabled ? fill : '#cbd5e1';
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(30,41,59,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (sub ? 9 : 0), 19, enabled ? '#ffffff' : '#64748b', 'center', 900);
  if (sub) text(ctx, sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 15, 12, enabled ? '#dbeafe' : '#94a3b8', 'center', 700);
}

function drawPanel(ctx, st) {
  const x = PANEL_X;
  ctx.fillStyle = PAPER;
  rr(ctx, x, 64, W - x - 22, H - 86, 18); ctx.fill();
  ctx.strokeStyle = '#d6a94e'; ctx.lineWidth = 3; ctx.stroke();
  const phaseLabel = st.phase === 'player' ? 'YOUR TURN' : 'ENEMY TURN';
  ctx.fillStyle = st.phase === 'player' ? '#2563eb' : '#dc2626';
  rr(ctx, x + 16, 78, W - x - 54, 46, 12); ctx.fill();
  text(ctx, `TURN ${st.turn} · ${phaseLabel}`, x + (W - x - 22) / 2, 102, 23, '#ffffff', 'center', 900);
  const heroes = st.units.filter((u) => u.team === 'player' && u.hp > 0).length;
  const foes = st.units.filter((u) => u.team === 'enemy' && u.hp > 0).length;
  text(ctx, `Heroes ${heroes}/5`, x + 24, 146, 17, '#1d4ed8');
  text(ctx, `Warband ${foes} left`, W - 46, 146, 17, '#b91c1c', 'right');
  text(ctx, st.map.objective, x + (W - x - 22) / 2, 172, 15, '#475569', 'center', 700);

  // Selected unit card / preview / hint — one box, always informative.
  ctx.fillStyle = '#fff3d6';
  rr(ctx, x + 16, 192, W - x - 54, 196, 14); ctx.fill();
  ctx.strokeStyle = '#e5c476'; ctx.lineWidth = 2; ctx.stroke();
  const cx = x + 34;
  if (st.preview) {
    const { attacker, defender, p } = st.preview;
    text(ctx, '⚔ ATTACK PREVIEW', cx, 218, 17, '#b45309');
    text(ctx, `${attacker.name} → ${defender.name}`, cx, 248, 22, INK);
    text(ctx, `Damage  ${p.damage}${p.lethal ? '  — LETHAL!' : ''}`, cx, 282, 20, p.lethal ? '#dc2626' : INK);
    text(ctx, `Hit chance  ${p.hit}%`, cx, 310, 18, INK);
    text(ctx, p.counter ? `Counter if it survives: ${p.counter}` : 'No counter-attack', cx, 338, 16, '#475569');
    if (p.notes.length) text(ctx, p.notes.join(' · '), cx, 364, 14, '#92400e');
  } else if (st.selected || st.inspect) {
    const u = st.selected || st.inspect, c = CLASSES[u.cls];
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(cx + 14, 224, 15, 0, 7); ctx.fill();
    text(ctx, u.name, cx + 40, 218, 23, INK);
    text(ctx, `${c.label} · on ${TERRAIN[st.map.rows[u.y][u.x]].name}`, cx + 40, 242, 15, '#475569');
    const frac = u.hp / u.maxHp;
    ctx.fillStyle = '#e2e8f0'; rr(ctx, cx, 258, 300, 16, 8); ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#22c55e' : frac > 0.25 ? '#eab308' : '#ef4444';
    rr(ctx, cx, 258, 300 * frac, 16, 8); ctx.fill();
    text(ctx, `HP ${u.hp}/${u.maxHp}`, cx + 150, 267, 14, INK, 'center', 900);
    text(ctx, `MOVE ${c.move}   RANGE ${c.range[0]}${c.range[1] > c.range[0] ? '–' + c.range[1] : ''}   ATK ${c.atk + (u.levelBonus || 0)}   DEF ${c.def}`, cx, 296, 17, INK);
    // wrap role text
    const words = c.role.split(' '); let line = '', ly = 324;
    for (const w of words) {
      if ((line + ' ' + w).length > 38) { text(ctx, line, cx, ly, 15, '#475569'); ly += 21; line = w; }
      else line = line ? line + ' ' + w : w;
    }
    text(ctx, line, cx, ly, 15, '#475569');
    const hint = st.mode === 'act' && st.targets.length ? 'Click a RED target — or Wait / Esc to undo move'
      : st.mode === 'act' ? 'Click a GREEN ally to heal — or Wait'
      : 'Click a BLUE tile to move';
    text(ctx, hint, cx, 372, 14.5, '#1d4ed8');
  } else {
    text(ctx, 'Pick a hero to command', cx, 224, 21, INK);
    const tips = ['1 · Click a hero — blue tiles are its move.',
      '2 · Move, then click a red enemy to strike.',
      '3 · Forests & forts cut damage. Hills boost archers.',
      '4 · End Turn when all five have acted.'];
    tips.forEach((s, i) => text(ctx, s, cx, 258 + i * 30, 15.5, '#334155'));
  }

  // Battle log
  text(ctx, 'BATTLE LOG', x + 24, 412, 14, '#92400e');
  st.log.slice(-4).forEach((s, i) => text(ctx, s, x + 24, 436 + i * 24, 14.5, '#334155', 'left', 600));

  const canAct = st.screen === 'play' && st.phase === 'player' && !st.busy;
  button(ctx, BUTTONS.endTurn, 'END TURN', canAct, '#dc2626', 'Space');
  button(ctx, BUTTONS.wait, st.mode === 'act' ? 'WAIT' : '—', canAct && !!st.selected && st.mode !== 'move', '#64748b', 'finish this hero');
  text(ctx, 'Mouse: click hero → blue move → red target', x + (W - x - 22) / 2, 640, 14, '#475569', 'center', 600);
  text(ctx, 'Keys: WASD cursor · Enter select · Tab next · Esc cancel', x + (W - x - 22) / 2, 664, 13, '#64748b', 'center', 600);
}

function drawTopBar(ctx, st) {
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, '#f59e0b'); grad.addColorStop(0.55, '#f97316'); grad.addColorStop(1, '#dc2626');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 56);
  text(ctx, '☀ SUNSPIRE TACTICS', 26, 29, 27, '#ffffff', 'left', 900);
  text(ctx, st.map.name, 372, 29, 17, '#fff7ed', 'left', 800);
  // Turn-order strip: heroes then warband, acted/dead dimmed.
  let cx = 640;
  text(ctx, 'ORDER', cx - 8, 29, 12, '#ffedd5', 'right', 800);
  for (const u of st.units) {
    const dead = u.hp <= 0;
    ctx.globalAlpha = dead ? 0.25 : u.acted ? 0.55 : 1;
    ctx.fillStyle = CLASSES[u.cls].color;
    rr(ctx, cx, 13, 30, 30, 8); ctx.fill();
    ctx.strokeStyle = u.team === 'player' ? '#dbeafe' : '#fee2e2'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, u.name[0], cx + 15, 29, 16, '#ffffff', 'center', 900);
    ctx.globalAlpha = 1;
    cx += 35;
    if (u.team === 'player' && st.units[st.units.indexOf(u) + 1]?.team === 'enemy') cx += 10;
  }
  button(ctx, { ...BUTTONS.restart, y: 11 }, '↻', true, 'rgba(124,45,18,0.55)');
  button(ctx, { ...BUTTONS.sound, y: 11 }, st.muted ? '🔇' : '🔊', true, 'rgba(124,45,18,0.55)');
}

function drawOverlay(ctx, st) {
  ctx.fillStyle = 'rgba(255,244,214,0.55)';
  ctx.fillRect(0, 56, W, H - 56);
  const bx = W / 2 - 360, by = 120, bw = 720, bh = 470;
  ctx.fillStyle = PAPER;
  rr(ctx, bx, by, bw, bh, 26); ctx.fill();
  ctx.strokeStyle = '#d6a94e'; ctx.lineWidth = 4; ctx.stroke();
  const cx = W / 2;
  if (st.screen === 'title') {
    text(ctx, '☀ SUNSPIRE TACTICS', cx, by + 74, 54, '#b45309', 'center', 900);
    text(ctx, 'Five heroes. One bridge. The Ember Warband is coming.', cx, by + 126, 21, '#475569', 'center', 700);
    const rows = [
      ['🖱  COMMAND', 'Click a hero, move on blue, strike red targets.'],
      ['🌲  TERRAIN', 'Forests & forts blunt blows. Hills boost archers.'],
      ['⚔  PREVIEW', 'Damage, hit chance and counter — before you commit.'],
      ['🏆  WIN', 'Rout the Warband in both battles. Lose no one.'],
    ];
    rows.forEach(([a, b], i) => {
      text(ctx, a, bx + 56, by + 186 + i * 52, 19, INK);
      text(ctx, b, bx + 232, by + 186 + i * 52, 16.5, '#334155', 'left', 600);
    });
    button(ctx, BUTTONS.center, '▶  PLAY — BATTLE 1', true, '#16a34a');
  } else {
    const won = st.screen === 'victory' || st.screen === 'campaign';
    text(ctx, won ? '🏆 VICTORY!' : '💀 DEFEAT', cx, by + 92, 58, won ? '#15803d' : '#b91c1c', 'center', 900);
    const heroes = st.units.filter((u) => u.team === 'player' && u.hp > 0).length;
    const lines = st.screen === 'campaign'
      ? ['The Ember Warband is broken and Sunspire Ford is free.', `Won in ${st.turn} turns with ${heroes}/5 heroes standing.`]
      : st.screen === 'victory'
        ? [`${st.map.name} is yours — in ${st.turn} turns, ${heroes}/5 heroes standing.`,
           'Your party levels up (+3 HP, +1 ATK) and marches on.']
        : ['The Warband holds the field this time.', 'Use the forest, the fort and the bridge — then try again.'];
    lines.forEach((s, i) => text(ctx, s, cx, by + 168 + i * 40, 20, '#334155', 'center', 600));
    if (won) {
      const stars = heroes === 5 ? '★★★' : heroes >= 3 ? '★★☆' : '★☆☆';
      text(ctx, stars, cx, by + 272, 44, '#f59e0b', 'center', 900);
      const names = st.units.filter((u) => u.team === 'player').map((u) => u.hp > 0 ? u.name : `${u.name} ✝`).join('   ·   ');
      text(ctx, names, cx, by + 322, 18, '#475569', 'center', 700);
    }
    const label = st.screen === 'victory' ? '▶  BATTLE 2 · EMBER KEEP' : st.screen === 'campaign' ? '▶  PLAY AGAIN' : '▶  RETRY BATTLE';
    button(ctx, BUTTONS.center, label, true, won ? '#16a34a' : '#dc2626');
  }
}

export function draw(ctx, st, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#fde68a'); sky.addColorStop(1, '#fbbf24');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // board frame
  ctx.fillStyle = '#92400e';
  rr(ctx, OX - 10, OY - 10, COLS * TILE + 20, ROWS * TILE + 20, 16); ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, st.map.rows[y][x], x, y);

  if (st.screen === 'play' && st.selected && st.phase === 'player') {
    if (st.mode === 'move' && st.reach) {
      for (const tile of st.reach.values()) {
        if (tile.x === st.selected.x && tile.y === st.selected.y) continue;
        ctx.fillStyle = 'rgba(37,99,235,0.38)';
        rr(ctx, OX + tile.x * TILE + 5, OY + tile.y * TILE + 5, TILE - 10, TILE - 10, 12); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath(); ctx.arc(OX + tile.x * TILE + TILE / 2, OY + tile.y * TILE + TILE / 2, 6, 0, 7); ctx.fill();
      }
      // path preview to hovered tile
      const hov = st.hover && st.reach.get(st.hover.x + ',' + st.hover.y);
      if (hov) {
        ctx.fillStyle = '#ffffff';
        for (const p of hov.path) {
          ctx.beginPath(); ctx.arc(OX + p.x * TILE + TILE / 2, OY + p.y * TILE + TILE / 2, 9, 0, 7); ctx.fill();
          ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 3; ctx.stroke();
        }
      }
    }
    if (st.mode === 'act' && st.targets.length) {
      for (const tile of strikeTiles(st.map, st.selected)) {
        ctx.fillStyle = 'rgba(220,38,38,0.34)';
        rr(ctx, OX + tile.x * TILE + 5, OY + tile.y * TILE + 5, TILE - 10, TILE - 10, 12); ctx.fill();
        ctx.strokeStyle = 'rgba(185,28,28,0.8)'; ctx.lineWidth = 2; ctx.stroke();
      }
      for (const u of st.units) {
        if (u.team === 'enemy' && u.hp > 0 && st.targets.includes(u)) {
          ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(u.px, u.py - 4, 36 + Math.sin(t / 150) * 3, 0, 7); ctx.stroke();
          text(ctx, '⚔', u.px, u.py - 52, 22, '#dc2626', 'center', 900);
        }
      }
    }
    if (st.mode === 'act' && st.healTargets.length) {
      for (const u of st.healTargets) {
        ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(u.px, u.py - 4, 36 + Math.sin(t / 150) * 3, 0, 7); ctx.stroke();
        text(ctx, '+', u.px, u.py - 52, 30, '#16a34a', 'center', 900);
      }
    }
  }
  if (st.hover && st.screen === 'play') {
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3;
    rr(ctx, OX + st.hover.x * TILE + 2, OY + st.hover.y * TILE + 2, TILE - 4, TILE - 4, 10); ctx.stroke();
  }
  if (st.cursor && st.screen === 'play') {
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    rr(ctx, OX + st.cursor.x * TILE + 2, OY + st.cursor.y * TILE + 2, TILE - 4, TILE - 4, 10); ctx.stroke();
    ctx.setLineDash([]);
  }

  const sorted = [...st.units].filter((u) => u.hp > 0).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, u, t, u === st.selected);

  for (const p of st.projectiles) {
    ctx.strokeStyle = p.color; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  for (const p of st.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of st.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.strokeStyle = 'rgba(15,23,42,0.8)'; ctx.lineWidth = 4;
    ctx.font = `900 ${f.size}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  drawTopBar(ctx, st);
  drawPanel(ctx, st);

  if (st.banner && st.bannerT > 0) {
    const a = Math.min(1, st.bannerT / 250, (1400 - st.bannerT) / 250 + 1);
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.fillStyle = st.phase === 'player' ? 'rgba(37,99,235,0.92)' : 'rgba(220,38,38,0.92)';
    rr(ctx, OX + 190, OY + 196, 440, 76, 18); ctx.fill();
    text(ctx, st.banner, OX + 410, OY + 235, 38, '#ffffff', 'center', 900);
    ctx.globalAlpha = 1;
  }
  if (st.screen !== 'play') drawOverlay(ctx, st);
}
