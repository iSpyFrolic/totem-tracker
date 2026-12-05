// Totem rules engine: pure game logic with no DOM, shared by the app and the tests.
// Format rules: https://abielinski.com/totem/ (Adam Bielinski).

export const PALETTE = [
  { name: 'Ember', hex: '#d9472f' },
  { name: 'Tide', hex: '#2f78dc' },
  { name: 'Moss', hex: '#3f9e48' },
  { name: 'Sun', hex: '#d9a21b' },
  { name: 'Dusk', hex: '#8d57dc' },
  { name: 'Reef', hex: '#16a59b' },
  { name: 'Rose', hex: '#d64d8f' },
  { name: 'Bone', hex: '#a3a8af' },
];

export const FORMATS = {
  commander: { label: 'Commander', life: 40, cmd: true },
  classic: { label: 'Classic', life: 20, cmd: false },
};

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;
export const POISON_LETHAL = 10;
export const CMD_LETHAL = 21;

export function defaultSetup(n = 4) {
  return {
    format: 'commander', life: 40, cmd: true, poison: 'totem', halfRule: false,
    players: Array.from({ length: n }, (_, i) => ({ ...blankPlayer(i), color: PALETTE[i % PALETTE.length].hex })),
  };
}

export function blankPlayer(i, used = []) {
  const free = PALETTE.find(c => !used.includes(c.hex)) || PALETTE[i % PALETTE.length];
  return { name: `Player ${i + 1}`, color: free.hex, partner: false, cmdr: ['', ''] };
}

// Seat order is clockwise. Totem k is shared by seat k and seat k+1 (wrapping).
export function newGame(setup, now = Date.now()) {
  const n = setup.players.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw new Error(`Totem needs ${MIN_PLAYERS} to ${MAX_PLAYERS} players`);
  const cmd = !!setup.cmd;
  const players = setup.players.map((p, i) => ({
    id: 'p' + i,
    name: String(p.name || '').trim() || `Player ${i + 1}`,
    color: p.color || PALETTE[i % PALETTE.length].hex,
    partner: cmd && !!p.partner,
    cmdr: [String(p.cmdr?.[0] || '').trim(), String(p.cmdr?.[1] || '').trim()],
    tax: [0, 0],
    poison: 0,
    out: null,
  }));
  const totems = players.map((p, i) => ({
    id: 't' + i, a: p.id, b: players[(i + 1) % n].id,
    life: setup.life, poison: 0, cmd: {}, fallen: null, face: 'auto',
  }));
  return {
    v: 1,
    rules: { format: setup.format, life: setup.life, cmd, poison: setup.poison === 'player' ? 'player' : 'totem', halfRule: !!setup.halfRule },
    players, totems,
    turn: { active: null, start: null, round: 1, count: 0 },
    monarch: null, initiative: null, day: null,
    over: null, started: now, log: [],
  };
}

export function setupFrom(s) {
  return {
    format: s.rules.format, life: s.rules.life, cmd: s.rules.cmd, poison: s.rules.poison, halfRule: s.rules.halfRule,
    players: s.players.map(p => ({ name: p.name, color: p.color, partner: p.partner, cmdr: [...p.cmdr] })),
  };
}

export const player = (s, id) => s.players.find(p => p.id === id);
export const totem = (s, id) => s.totems.find(t => t.id === id);
export const alive = s => s.players.filter(p => !p.out);
export const totemsOf = (s, pid) => s.totems.filter(t => t.a === pid || t.b === pid);
export const members = (s, t) => [player(s, t.a), player(s, t.b)];
export const liveMembers = (s, t) => members(s, t).filter(p => p && !p.out);
export const isLive = (s, t) => !t.fallen && liveMembers(s, t).length > 0;
export const partnerOn = (t, pid) => (t.a === pid ? t.b : t.a);
export const belowHalf = (s, t) => s.rules.halfRule && t.life < s.rules.life / 2;

export function commanders(s) {
  if (!s.rules.cmd) return [];
  return s.players.flatMap(p => (p.partner ? [0, 1] : [0]).map(i => ({ key: `${p.id}:${i}`, pid: p.id, i, label: cmdLabel(s, `${p.id}:${i}`) })));
}

export function cmdLabel(s, key) {
  const [pid, i] = String(key).split(':');
  const p = player(s, pid);
  if (!p) return 'a commander';
  const nm = p.cmdr[+i];
  if (nm) return `${nm} (${p.name})`;
  return p.partner ? `${p.name}'s ${+i ? 'second' : 'first'} commander` : `${p.name}'s commander`;
}

export function maxCmd(t) {
  let key = null, val = 0;
  for (const [k, v] of Object.entries(t.cmd)) if (v > val) { val = v; key = k; }
  return { key, val };
}

// Why a totem has fallen, or null. A totem falls at 0 or less life, 10 poison
// counters, or 21 combat damage from a single commander.
export function lethalCause(s, t) {
  if (t.life <= 0) return 'life';
  if (s.rules.poison === 'totem' && t.poison >= POISON_LETHAL) return 'poison';
  if (s.rules.cmd && maxCmd(t).val >= CMD_LETHAL) return 'commander';
  return null;
}

// State-based check: every fallen totem takes both of its players out together.
// Losses are simultaneous, so lethal totems are found before anyone is removed.
export function resolveLosses(s, now = Date.now()) {
  const events = [];
  const hits = s.totems.filter(t => isLive(s, t) && lethalCause(s, t))
    .map(t => ({ t, cause: lethalCause(s, t), lost: liveMembers(s, t) }));
  for (const { t, cause, lost } of hits) {
    t.fallen = { cause, at: now, by: cause === 'commander' ? maxCmd(t).key : null };
    for (const p of lost) if (!p.out) p.out = { why: 'totem', totem: t.id, cause, at: now };
    events.push({ kind: 'totem', totem: t.id, cause, by: t.fallen.by, players: lost.map(p => p.id) });
  }
  if (s.rules.poison === 'player') {
    for (const p of alive(s)) if (p.poison >= POISON_LETHAL) {
      p.out = { why: 'poison', at: now };
      events.push({ kind: 'player', cause: 'poison', players: [p.id] });
    }
  }
  if (events.length) checkOver(s, now);
  return events;
}

// Losing another way (empty library, concession) is not shared: totems stay in play.
export function eliminate(s, pid, why = 'other', now = Date.now()) {
  const p = player(s, pid);
  if (!p || p.out) return;
  p.out = { why, at: now };
  checkOver(s, now);
}

export function revive(s, pid) {
  const p = player(s, pid);
  if (!p) return;
  p.out = null;
  for (const t of totemsOf(s, pid)) if (t.fallen && !lethalCause(s, t)) t.fallen = null;
  if (s.over && alive(s).length > 1) s.over = null;
}

export function checkOver(s, now = Date.now()) {
  if (s.over) return s.over;
  const live = alive(s);
  if (live.length <= 1) s.over = { winner: live[0]?.id ?? null, at: now };
  return s.over;
}

// Attackers attack a pair of opponents: any live totem the attacker is not part of.
export function attackTargets(s, attackerId) {
  return s.totems.filter(t => isLive(s, t) && t.a !== attackerId && t.b !== attackerId);
}

// Non-combat life change: the affected player picks either of their totems, but not
// one they share with the source's controller (unless they are that controller).
export function lifeChoices(s, affectedId, sourceId) {
  const list = totemsOf(s, affectedId).filter(t => !t.fallen)
    .map(t => ({ t, ok: affectedId === sourceId || (t.a !== sourceId && t.b !== sourceId) }));
  if (!list.some(c => c.ok)) list.forEach(c => { c.ok = true; });
  return list;
}

export function applyCombat(s, { totem: tid, to, amount, cmdKey, infect, lifelinkTotem }) {
  const t = totem(s, tid);
  if (!t || !(amount > 0)) return;
  if (infect) {
    if (s.rules.poison === 'player') { const p = player(s, to); if (p) p.poison += amount; }
    else t.poison += amount;
  } else t.life -= amount;
  if (cmdKey && s.rules.cmd) t.cmd[cmdKey] = (t.cmd[cmdKey] || 0) + amount;
  if (lifelinkTotem) { const g = totem(s, lifelinkTotem); if (g) g.life += amount; }
}

// kind: lose | gain | pay | set | poison. picks: [{ pid, totem, measure }].
// "Set" measures the difference on one totem and may apply it to the other; all
// differences are worked out before any are applied, as one simultaneous effect.
export function applyLife(s, { kind, amount, picks }) {
  const diffs = picks.map(p => {
    if (kind === 'set') return amount - totem(s, p.measure || p.totem).life;
    return kind === 'gain' ? amount : -amount;
  });
  picks.forEach((p, i) => {
    if (kind === 'poison') {
      if (s.rules.poison === 'player') player(s, p.pid).poison += amount;
      else totem(s, p.totem).poison += amount;
      return;
    }
    totem(s, p.totem).life += diffs[i];
  });
  return diffs;
}

export function addCmd(t, key, amount, adjustLife = true) {
  const cur = t.cmd[key] || 0;
  const next = Math.max(0, cur + amount);
  const d = next - cur;
  if (next) t.cmd[key] = next; else delete t.cmd[key];
  if (adjustLife) t.life -= d;
  return d;
}

export function setFirst(s, pid) {
  s.turn = { active: pid, start: pid, round: 1, count: 1 };
}

// Pass the turn clockwise to the next player still in the game.
export function nextTurn(s) {
  const n = s.players.length;
  if (!alive(s).length) return;
  let i = s.players.findIndex(p => p.id === s.turn.active);
  if (i < 0) { setFirst(s, alive(s)[0].id); return; }
  const start = s.players.findIndex(p => p.id === s.turn.start);
  let j = i, wrapped = false;
  for (let k = 0; k < n; k++) {
    j = (j + 1) % n;
    if (j === start) wrapped = true;
    if (!s.players[j].out) break;
  }
  s.turn.active = s.players[j].id;
  if (wrapped) s.turn.round++;
  s.turn.count++;
}

/* ---------- table layout ----------
   Panels sit around the screen edge in seat order, clockwise from bottom-left, so
   seat k sits on the screen edge where panel k-1 meets panel k, as in the
   format's diagram: players on the edges, totems in the corners. */

const DIR = { right: 0, bottom: 90, left: 180, top: 270 };
export const norm = d => { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; };
export const seatRot = side => norm(DIR[side] - 90);

export function layout(n, W, H) {
  const cells = [];
  if (H > W && n >= 5) {
    const L = Math.ceil(n / 2), Rn = n - L, w = W / 2;
    for (let i = L - 1; i >= 0; i--) cells.push({ x: 0, y: (i * H) / L, w, h: H / L });
    for (let j = 0; j < Rn; j++) cells.push({ x: w, y: (j * H) / Rn, w, h: H / Rn });
  } else {
    const T = Math.floor(n / 2), B = n - T, h = H / 2;
    cells.push({ x: 0, y: h, w: W / B, h });
    for (let i = 0; i < T; i++) cells.push({ x: (i * W) / T, y: 0, w: W / T, h });
    for (let j = B - 1; j >= 1; j--) cells.push({ x: (j * W) / B, y: h, w: W / B, h });
  }
  const seats = cells.map((c, k) => seatPoint(cells[(k - 1 + n) % n], c, W, H));
  const rots = cells.map((c, k) => facing(seats[k], seats[(k + 1) % n], c, W, H));
  return { W, H, cells, seats, rots };
}

function seatPoint(A, B, W, H) {
  const e = 0.5, pts = [];
  const vert = x => { const y1 = Math.max(A.y, B.y), y2 = Math.min(A.y + A.h, B.y + B.h); if (y2 - y1 > e) pts.push([x, y1], [x, y2]); };
  const horz = y => { const x1 = Math.max(A.x, B.x), x2 = Math.min(A.x + A.w, B.x + B.w); if (x2 - x1 > e) pts.push([x1, y], [x2, y]); };
  if (Math.abs(A.x + A.w - B.x) < e) vert(B.x); else if (Math.abs(B.x + B.w - A.x) < e) vert(A.x);
  if (Math.abs(A.y + A.h - B.y) < e) horz(B.y); else if (Math.abs(B.y + B.h - A.y) < e) horz(A.y);
  for (const [x, y] of pts) {
    const side = y > H - e ? 'bottom' : y < e ? 'top' : x < e ? 'left' : x > W - e ? 'right' : null;
    if (side) return { x, y, side };
  }
  return { x: W / 2, y: H, side: 'bottom' };
}

// A totem faces outward, between the two players who share it.
function facing(sa, sb, c, W, H) {
  const u = d => [Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)];
  const [ax, ay] = u(DIR[sa.side]), [bx, by] = u(DIR[sb.side]);
  let vx = ax + bx, vy = ay + by;
  if (Math.hypot(vx, vy) < 0.3) {
    vx = c.x + c.w / 2 - W / 2; vy = c.y + c.h / 2 - H / 2;
    if (Math.hypot(vx, vy) < 1) { vx = 0; vy = 1; }
  }
  return norm(Math.round((Math.atan2(vy, vx) * 180) / Math.PI) - 90);
}

export function panelRot(g, k, face, upright) {
  if (upright || face === 'up') return 0;
  if (face === 'a') return seatRot(g.seats[k].side);
  if (face === 'b') return seatRot(g.seats[(k + 1) % g.seats.length].side);
  return g.rots[k];
}
