import * as R from './rules.js';
import { VERSION } from './version.js';

/* ---------- icons ---------- */
const P = {
  drop: '<path class="f" d="M12 3.5c3.2 4.4 6 7.4 6 10.6a6 6 0 0 1-12 0c0-3.2 2.8-6.2 6-10.6z"/>',
  sword: '<path d="M20 4 9.5 14.5M20 4h-4.5M20 4v4.5M6.5 11.5l6 6M8.5 15.5 4 20"/>',
  swords: '<path d="M4 4l9.5 9.5M20 4l-9.5 9.5M6 15l3 3M18 15l-3 3M4 20l3.5-3.5M20 20l-3.5-3.5"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/>',
  crown: '<path d="M3.5 8.5 7.5 13 12 6l4.5 7 4-4.5-1.5 10h-14z"/>',
  castle: '<path d="M4 20V10h2.5V7.5h3V10h5V7.5h3V10H20v10zM10 20v-4.5a2 2 0 0 1 4 0V20"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  moon: '<path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle class="f" cx="9" cy="9" r="1.3"/><circle class="f" cx="15" cy="15" r="1.3"/><circle class="f" cx="15" cy="9" r="1.3"/><circle class="f" cx="9" cy="15" r="1.3"/>',
  undo: '<path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  rotate: '<path d="M20 12a8 8 0 1 1-2.4-5.7L20 8.5M20 3.5v5h-5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  book: '<path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3zM5 16.5a3 3 0 0 1 3-3h11"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  next: '<path d="M5 12h13M13 6l6 6-6 6"/>',
  dots: '<circle class="f" cx="6" cy="12" r="1.7"/><circle class="f" cx="12" cy="12" r="1.7"/><circle class="f" cx="18" cy="12" r="1.7"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  shuffle: '<path d="M4 7h3.5c4 0 5 10 9 10H20M4 17h3.5c1.6 0 2.7-1.6 3.6-3.6M14 9.5c.8-1.4 1.8-2.5 3-2.5H20M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  install: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
};
const ic = (k, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;

/* ---------- state ---------- */
const KEY = 'totem-tracker:v1';
const PREFS0 = { layout: 'table', haptics: true, wake: true, hint: true };
let S = null, prefs = { ...PREFS0 }, undo = [], burst = null, geo = null, endShown = null;
const pending = new Map(), deltas = new Map(), holds = new Map();
const els = { panels: [], seats: [], hub: null };
const END = { w: 112, h: 38, gap: 8 }; // End turn button size (px) for the board layout
const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const signed = d => (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d);
const pl = id => R.player(S, id);
const tn = t => `${pl(t.a).name} · ${pl(t.b).name}`;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const stage = $('#stage');
const rnd = n => (crypto.getRandomValues(new Uint32Array(1))[0] % n) + 1;
const snap90 = r => ((Math.round(r / 90) * 90) % 360 + 360) % 360;

function save() { clearTimeout(persist.t); try { localStorage.setItem(KEY, JSON.stringify({ S, prefs, undo: undo.slice(-40) })); } catch { /* storage off */ } }
function persist() { clearTimeout(persist.t); persist.t = setTimeout(save, 200); }
function restore() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } }

/* ---------- actions, undo, log ---------- */
function pushUndo() { undo.push(JSON.stringify(S)); if (undo.length > 200) undo.shift(); }
function log(text) { const e = { at: Date.now(), text }; S.log.unshift(e); if (S.log.length > 400) S.log.length = 400; return e; }

// text may be a function, read after fn runs (so it can name the new state).
function act(text, fn) {
  endBurst(); pushUndo(); fn();
  const t = typeof text === 'function' ? text() : text;
  if (t) log(t);
  settle();
}
const passTurn = () => {
  act(() => `Round ${S.turn.round}: ${pl(S.turn.active).name}’s turn`, () => R.nextTurn(S));
  toast(`${pl(S.turn.active).name}’s turn`, { label: 'Undo', fn: doUndo }, 3500);
};

// Rapid taps on one counter merge into one history line and one undo step.
function bump(key, init, apply) {
  const now = Date.now();
  if (!burst || burst.key !== key || now - burst.last > 2600) {
    endBurst(); pushUndo();
    burst = { key, ctx: init(), entry: log('') };
  }
  burst.last = now;
  const r = apply(burst.ctx);
  burst.entry.text = r.text; burst.zero = r.zero;
  persist();
}
function endBurst() {
  if (!burst) return;
  if (burst.zero) { const i = S.log.indexOf(burst.entry); if (i >= 0) S.log.splice(i, 1); undo.pop(); }
  burst = null;
}

function settle() {
  const ev = R.resolveLosses(S);
  if (ev.length) { endBurst(); ev.forEach(e => log(lossText(e))); announce(ev); }
  persist(); update(); sheet?.refresh(); maybeEnd();
}
function arm(tid) {
  clearTimeout(pending.get(tid));
  pending.set(tid, setTimeout(() => { pending.delete(tid); settle(); }, 1400));
}

function doUndo() {
  endBurst();
  const snapS = undo.pop();
  if (!snapS) { toast('Nothing to undo'); return; }
  pending.forEach(clearTimeout); pending.clear();
  const before = S.players.length;
  S = JSON.parse(snapS);
  if (!S.over) endShown = null; else endShown = S.over.at;
  persist();
  if (S.players.length !== before) closeSheet();
  build(); sheet?.refresh();
  toast('Undone');
}

function lossText(e) {
  const names = e.players.map(id => pl(id).name).join(' and ');
  if (e.kind === 'player') return `${names} is out: 10 poison counters`;
  const t = R.totem(S, e.totem);
  const why = e.cause === 'life' ? 'hit 0 life' : e.cause === 'poison' ? 'took 10 poison' : `took 21 from ${R.cmdLabel(S, e.by)}`;
  return `${names || 'Nobody'} ${e.players.length > 1 ? 'are' : 'is'} out: the ${tn(t)} totem ${why}`;
}
function announce(ev) {
  toast(lossText(ev[0]) + (ev.length > 1 ? ` (+${ev.length - 1} more)` : ''), { label: 'Undo', fn: doUndo });
  buzz(40);
}

/* ---------- board ---------- */
function mix(hex, k) {
  const a = parseInt(hex.slice(1), 16), g = [0x10, 0x0e, 0x0c];
  const c = [a >> 16 & 255, a >> 8 & 255, a & 255].map((v, i) => Math.round(g[i] + (v - g[i]) * k));
  return `rgb(${c.join(',')})`;
}
const upright = () => prefs.layout === 'upright';
function seatRotOf(pid) {
  const k = S.players.findIndex(p => p.id === pid);
  if (upright() || !geo || k < 0) return 0;
  return snap90(R.seatRot(geo.seats[k].side));
}
const hubRot = () => (S.turn.active ? seatRotOf(S.turn.active) : 0);

function segDist(px, py, s) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L = dx * dx + dy * dy || 1;
  const u = Math.max(0, Math.min(1, ((px - s.x1) * dx + (py - s.y1) * dy) / L));
  return Math.hypot(px - (s.x1 + u * dx), py - (s.y1 + u * dy));
}
function fitDisc(c, hub, tags) {
  const cap = Math.min(c.w, c.h) * 0.92, mx = c.x + c.w / 2, my = c.y + c.h / 2;
  let best = null;
  for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
    const x = c.x + c.w * (0.3 + (0.4 * i) / 6), y = c.y + c.h * (0.3 + (0.4 * j) / 6);
    let r = Math.min(cap / 2, x - c.x - 5, c.x + c.w - x - 5, y - c.y - 5, c.y + c.h - y - 5);
    r = Math.min(r, Math.hypot(x - hub.x, y - hub.y) - hub.r - 8);
    for (const t of tags) r = Math.min(r, segDist(x, y, t) - t.th / 2 - 6);
    const score = r - 0.04 * Math.hypot(x - mx, y - my);
    if (!best || score > best.score) best = { D: Math.max(90, 2 * r), x, y, score };
  }
  return best;
}

function build() {
  holds.forEach(h => clearTimeout(h.timer)); holds.clear();
  const W = stage.clientWidth, H = stage.clientHeight;
  if (!W || !H || !S) return;
  const n = S.players.length, up = upright();
  geo = R.layout(n, W, H);
  const tags = geo.seats.map((s, k) => {
    const p = S.players[k], A = geo.cells[(k - 1 + n) % n], B = geo.cells[k];
    const horizSide = s.side === 'top' || s.side === 'bottom';
    const span = horizSide ? Math.min(A.w, B.w) : Math.min(A.h, B.h);
    const r = up ? 0 : R.seatRot(s.side);
    const maxW = Math.max(96, Math.min(200, span * 0.92));
    const w = Math.min(maxW, 46 + p.name.length * 9 + 22 * badges(p).count);
    const th = 38;
    const along = horizSide || up; // tag text runs along the screen's x axis
    const inset = (up && !horizSide ? w / 2 : th / 2) + 6;
    const nx = s.side === 'left' ? 1 : s.side === 'right' ? -1 : 0, ny = s.side === 'top' ? 1 : s.side === 'bottom' ? -1 : 0;
    const cx = s.x + nx * inset, cy = s.y + ny * inset;
    const seg = along ? { x1: cx - w / 2, y1: cy, x2: cx + w / 2, y2: cy } : { x1: cx, y1: cy - w / 2, x2: cx, y2: cy + w / 2 };
    // Room for the End turn button, which sits beside the tag along the screen edge, on the
    // player's right (dir 1) or left (dir -1). Upright tags on a side edge are horizontal, so
    // there it goes below or above them. Every seat keeps this room so the stones don't move
    // when the turn passes.
    const below = up && !horizSide, a = (r * Math.PI) / 180;
    const ux = below ? 0 : Math.cos(a), uy = below ? 1 : Math.sin(a);
    // The button's footprint for a width ew, on side dir.
    const endAt = (dir, ew) => {
      const off = below ? th / 2 + END.gap + END.h / 2 : w / 2 + END.gap + ew / 2;
      const ex = cx + dir * ux * off, ey = cy + dir * uy * off, bx = (Math.cos(a) * ew) / 2, by = (Math.sin(a) * ew) / 2;
      return { x1: ex - bx, y1: ey - by, x2: ex + bx, y2: ey + by, th: END.h };
    };
    return { p, r, cx, cy, maxW, th, ux, uy, below, endAt, dir: 1, ...seg };
  });
  const rate = (hb, obst) => {
    const ds = geo.cells.map(c => fitDisc(c, hb, obst));
    return { ds, min: Math.min(...ds.map(d => d.D)), score: 3 * Math.min(...ds.map(d => d.D)) + ds.reduce((s, d) => s + d.D, 0) / n };
  };
  // The hub goes where panels meet: the centre, or the grid junction that leaves the stones most
  // room. For each spot, each End turn button flips to the tag's other side if that helps.
  const cands = [{ x: W / 2, y: H / 2 }];
  for (const c of geo.cells) for (const [x, y] of [[c.x + c.w, c.y + c.h], [c.x, c.y + c.h], [c.x + c.w, c.y]]) {
    if (x > 1 && x < W - 1 && y > 1 && y < H - 1 && !cands.some(q => Math.abs(q.x - x) < 1 && Math.abs(q.y - y) < 1)) cands.push({ x, y });
  }
  // Screen box of a tag or button footprint (a segment with thickness th).
  const box = s => {
    const flat = Math.abs(s.x2 - s.x1) >= Math.abs(s.y2 - s.y1), h = s.th / 2;
    return flat ? [Math.min(s.x1, s.x2), s.y1 - h, Math.max(s.x1, s.x2), s.y1 + h] : [s.x1 - h, Math.min(s.y1, s.y2), s.x1 + h, Math.max(s.y1, s.y2)];
  };
  const hit = (a, b, m) => a[0] < b[2] + m && b[0] < a[2] + m && a[1] < b[3] + m && b[1] < a[3] + m;
  const tagBoxes = tags.map(box);
  // A button spot must stay on screen and clear of every other seat tag.
  const fits = (k, e) => { const b = box(e); return b[0] >= 2 && b[1] >= 2 && b[2] <= W - 2 && b[3] <= H - 2 && tagBoxes.every((tb, j) => j === k || !hit(b, tb, 4)); };
  const search = (ew, force) => {
    const ok = tags.map((t, k) => ({ 1: force || fits(k, t.endAt(1, ew)), '-1': force || fits(k, t.endAt(-1, ew)) }));
    if (ok.some(o => !o[1] && !o[-1])) return null;
    const obstOf = () => [...tags, ...tags.map(t => t.endAt(t.dir, ew))];
    let best = null;
    for (const q of cands) {
      const hb = { ...q, r: 36 };
      tags.forEach((t, k) => { t.dir = ok[k][1] ? 1 : -1; });
      let cur = rate(hb, obstOf());
      for (let pass = 0; pass < 2; pass++) tags.forEach((t, k) => {
        if (!ok[k][-t.dir]) return;
        t.dir = -t.dir;
        const s = rate(hb, obstOf());
        if (s.score > cur.score + 0.5) cur = s; else t.dir = -t.dir;
      });
      const score = cur.score - 0.05 * Math.hypot(q.x - W / 2, q.y - H / 2);
      if (!best || score > best.score) best = { hub: hb, ds: cur.ds, min: cur.min, score, dirs: tags.map(t => t.dir), ew };
    }
    return best;
  };
  // Use the labelled button unless it would shrink the stones; then use the round arrow-only one.
  let fit = search(END.w);
  const small = search(END.h) || search(END.h, true);
  if (!fit || fit.min < 0.96 * small.min) fit = small;
  tags.forEach((t, k) => { t.dir = fit.dirs[k]; });
  const hub = fit.hub;
  stage.textContent = '';
  els.panels = S.totems.map((t, k) => {
    const c = geo.cells[k], d = fit.ds[k], rot = R.panelRot(geo, k, t.face, up);
    const A = pl(t.a), B = pl(t.b);
    const el = document.createElement('div');
    el.className = 'tp';
    el.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;background:linear-gradient(${rot + 90}deg,${mix(B.color, 0.4)},${mix(A.color, 0.4)})`;
    el.innerHTML = `<div class="disc" style="left:${d.x - c.x - d.D / 2}px;top:${d.y - c.y - d.D / 2}px;width:${d.D}px;height:${d.D}px;--d:${d.D}px;transform:rotate(${rot}deg);--ca:${A.color};--cb:${B.color}">
      <div class="face"><span class="pm m" aria-hidden="true">−</span><span class="pm p" aria-hidden="true">+</span>
      <div class="nm"><span class="n" data-p="${B.id}" style="--c:${B.color}"><i></i><b>${esc(B.name)}</b></span><span class="n" data-p="${A.id}" style="--c:${A.color}"><i></i><b>${esc(A.name)}</b></span></div>
      <div class="dl" aria-hidden="true"></div><div class="lf" role="status" aria-label="${esc(tn(t))} totem life"></div><div class="st"></div><div class="ch"></div></div></div>`;
    el._t = t.id; el._rot = rot;
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onCancel);
    el.addEventListener('lostpointercapture', onCancel);
    el.addEventListener('click', e => { if (e.target.closest('.cp')) openTotem(el._t); });
    stage.append(el);
    return el;
  });
  els.seats = tags.map(tg => {
    const b = document.createElement('button');
    b.className = 'seat';
    b.style.cssText = `left:${tg.cx}px;top:${tg.cy}px;--r:${tg.r}deg;--c:${tg.p.color};max-width:${tg.maxW}px`;
    b.innerHTML = `<i class="dot"></i><span class="sn">${esc(tg.p.name)}</span><span class="bd"></span>`;
    b._p = tg.p.id;
    b.addEventListener('click', () => openPlayer(b._p));
    stage.append(b);
    return b;
  });
  els.tags = tags;
  const et = document.createElement('button');
  et.className = fit.ew < END.w ? 'endturn round' : 'endturn';
  et.hidden = true;
  et.innerHTML = `<span>End turn</span>${ic('next')}`;
  et.addEventListener('click', () => { if (S.turn.active && !S.over) { dismissCoach(); passTurn(); } });
  stage.append(et);
  els.end = et;
  const h = document.createElement('button');
  h.className = 'hub';
  h.setAttribute('aria-label', 'Menu: attacks, life changes, dice, new game, rules');
  h.style.cssText = `left:${hub.x}px;top:${hub.y}px`;
  h.addEventListener('click', () => { dismissCoach(); openMenu(); });
  stage.append(h);
  els.hub = h;
  els.key = boardKey();
  if (prefs.hint) {
    const c = document.createElement('div');
    c.className = 'coach';
    c.style.cssText = `left:${hub.x}px;top:${hub.y + 48}px`;
    c.innerHTML = 'Tap the left of a stone for −1, the right for +1. Hold for 10.<br>The gold button by a player’s name ends their turn. The centre stone has attacks, dice, setup and rules. <b>Got it</b>';
    c.addEventListener('click', dismissCoach);
    stage.append(c);
  }
  update();
}
// The End turn button follows the active player's seat tag.
function placeEnd() {
  const et = els.end;
  if (!et) return;
  const k = S.turn.active && !S.over ? S.players.findIndex(p => p.id === S.turn.active) : -1;
  const tg = els.tags?.[k], b = els.seats[k];
  if (!tg || !b) { et.hidden = true; return; }
  et.hidden = false;
  et.setAttribute('aria-label', `End ${S.players[k].name}’s turn`);
  const W = stage.clientWidth, H = stage.clientHeight, ew = et.offsetWidth || END.w, eh = et.offsetHeight || END.h;
  const off = tg.below ? tg.th / 2 + END.gap + eh / 2 : (b.offsetWidth || 120) / 2 + END.gap + ew / 2;
  const side = Math.round(tg.r / 90) % 2 !== 0; // turned 90°: its width runs down the screen
  const hx = (side ? eh : ew) / 2 + 4, hy = (side ? ew : eh) / 2 + 4;
  const x = Math.min(W - hx, Math.max(hx, tg.cx + tg.dir * tg.ux * off)), y = Math.min(H - hy, Math.max(hy, tg.cy + tg.dir * tg.uy * off));
  et.style.cssText = `left:${x}px;top:${y}px;--r:${tg.r}deg;--c:${S.players[k].color}`;
}
function dismissCoach() { if (!prefs.hint) return; prefs.hint = false; persist(); $('.coach')?.remove(); }

function badges(p) {
  let h = '', count = 0;
  if (S.monarch === p.id) { h += ic('crown'); count++; }
  if (S.initiative === p.id) { h += ic('castle'); count++; }
  const tax = (p.tax[0] + p.tax[1]) * 2;
  if (S.rules.cmd && tax) { h += `<span>+${tax}</span>`; count++; }
  if (S.rules.poison === 'player' && p.poison) { h += `${ic('drop')}<span>${p.poison}</span>`; count++; }
  return { h, count };
}

// Seating, names, colours, facing or layout changed (new game, undo, rename): rebuild the board.
const boardKey = () => `${prefs.layout}|${S.players.map(p => p.id + p.name + p.color).join(',')}|${S.totems.map(t => t.id + t.a + t.b + t.face).join(',')}`;

function update() {
  if (!S || !els.panels.length) return;
  if (els.key !== boardKey()) { build(); return; }
  S.totems.forEach((t, k) => updateTotem(t, els.panels[k]));
  els.seats.forEach(b => {
    const p = pl(b._p);
    if (!p) return;
    b.classList.toggle('on', S.turn.active === p.id && !p.out);
    b.classList.toggle('out', !!p.out);
    const bd = badges(p).h;
    const q = b.querySelector('.bd');
    if (q._h !== bd) { q.innerHTML = bd; q._h = bd; }
    b.setAttribute('aria-label', `${p.name}${p.out ? ', out' : ''}${S.turn.active === p.id ? ', their turn' : ''}. Open player`);
  });
  const ring = ringSVG(S.players.map(p => ({ color: p.color, out: !!p.out })), S.totems.map(t => !!t.fallen), 52);
  const extra = (S.turn.active ? `<span class="rd">R${S.turn.round}</span>` : '') + (S.day ? `<span class="dn">${ic(S.day === 'day' ? 'sun' : 'moon')}</span>` : '') + (updateReady ? '<span class="up"></span>' : '');
  const hh = ring + extra;
  if (els.hub._h !== hh) {
    els.hub.innerHTML = hh; els.hub._h = hh;
    els.hub.setAttribute('aria-label', `Menu: attacks, life changes, dice, new game, rules${updateReady ? '. New version ready' : ''}`);
  }
  placeEnd();
}

function updateTotem(t, el = els.panels[S.totems.indexOf(t)]) {
  if (!el || el._t !== t.id || !pl(t.a) || !pl(t.b)) return;
  const live = R.isLive(S, t), lm = R.liveMembers(S, t);
  const cause = live ? R.lethalCause(S, t) : null;
  el.classList.toggle('fallen', !!t.fallen);
  el.classList.toggle('dormant', !t.fallen && !live);
  el.classList.toggle('danger', !!cause);
  const lf = el.querySelector('.lf');
  lf.textContent = t.life;
  lf.classList.toggle('w3', Math.abs(t.life) >= 100);
  el.querySelectorAll('.n').forEach(n => {
    const p = pl(n.dataset.p);
    if (!p) return;
    n.classList.toggle('on', S.turn.active === p.id && !p.out);
    n.classList.toggle('out', !!p.out);
  });
  const st = t.fallen ? `Fallen · ${t.fallen.cause === 'life' ? '0 life' : t.fallen.cause === 'poison' ? '10 poison' : '21 commander'}` : !live ? 'Out of play' : lm.length === 1 ? `${lm[0].name} only` : '';
  const sEl = el.querySelector('.st');
  if (sEl.textContent !== st) sEl.textContent = st;
  let h = '';
  if (S.rules.poison === 'totem' && t.poison) h += `<button class="cp ps" aria-label="Poison ${t.poison}">${ic('drop')}${t.poison}</button>`;
  const m = R.maxCmd(t);
  if (S.rules.cmd && m.val) h += `<button class="cp cm" aria-label="Most commander damage ${m.val}">${ic('sword')}${m.val}</button>`;
  if (R.belowHalf(S, t)) h += '<span class="cp hf" aria-label="Below half">½</span>';
  h += `<button class="cp more" aria-label="${esc(tn(t))} totem: poison, commander damage, facing">${ic('dots')}</button>`;
  const ch = el.querySelector('.ch');
  if (ch._h !== h) { ch.innerHTML = h; ch._h = h; }
}

function ringSVG(seats, fallen, size, labels = false) {
  const n = seats.length, c = size / 2, R0 = size * (labels ? 0.34 : 0.36);
  const v = k => { const a = ((90 + ((k + 0.5) * 360) / n) * Math.PI) / 180; return [c + R0 * Math.cos(a), c + R0 * Math.sin(a)]; };
  let s = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">`;
  seats.forEach((p, k) => {
    const [x1, y1] = v(k - 1), [x2, y2] = v(k);
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${p.out ? '#4a443e' : p.color}" stroke-width="${size * 0.09}" stroke-linecap="round"/>`;
    if (labels) {
      const a = ((90 + (k * 360) / n) * Math.PI) / 180, lx = c + (R0 + size * 0.1) * Math.cos(a), ly = c + (R0 + size * 0.1) * Math.sin(a);
      s += `<text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle">${k + 1}</text>`;
    }
  });
  seats.forEach((_, k) => { const [x, y] = v(k); s += `<circle cx="${x}" cy="${y}" r="${size * 0.075}" fill="${fallen[k] ? '#1a1714' : '#2c2722'}" stroke="${fallen[k] ? '#5a534c' : '#f3eee6'}" stroke-width="${size * 0.03}"/>`; });
  return s + '</svg>';
}

/* ---------- tapping the stones ---------- */
function onDown(e) {
  const el = e.currentTarget, t = R.totem(S, el._t);
  if (e.target.closest('.cp') || !t || !R.isLive(S, t) || (e.button ?? 0) > 0) return;
  e.preventDefault(); wake(); dismissCoach();
  const r = el.firstElementChild.getBoundingClientRect(), a = (el._rot * Math.PI) / 180;
  const lx = (e.clientX - (r.left + r.width / 2)) * Math.cos(a) + (e.clientY - (r.top + r.height / 2)) * Math.sin(a);
  const sign = lx < 0 ? -1 : 1, tid = t.id;
  try { el.setPointerCapture(e.pointerId); } catch { /* fine */ }
  const h = { sign, fired: false };
  h.timer = setTimeout(function rep() { h.fired = true; change(tid, 10 * sign, el); h.timer = setTimeout(rep, 450); }, 480);
  holds.set(e.pointerId, h);
}
function onUp(e) {
  const h = holds.get(e.pointerId);
  if (!h) return;
  clearTimeout(h.timer); holds.delete(e.pointerId);
  if (!h.fired) change(e.currentTarget._t, h.sign, e.currentTarget);
}
function onCancel(e) { const h = holds.get(e.pointerId); if (h) { clearTimeout(h.timer); holds.delete(e.pointerId); } }

function change(tid, d, el) {
  const t = R.totem(S, tid);
  if (!t || !R.isLive(S, t)) return;
  bump('life:' + tid, () => ({ from: t.life }), c => {
    t.life += d;
    return { text: `${tn(t)}: ${signed(t.life - c.from)} life (${c.from} → ${t.life})`, zero: t.life === c.from };
  });
  showDelta(tid, d, el); buzz(); arm(tid); updateTotem(t); sheet?.refresh();
}
function showDelta(tid, d, el = els.panels[S.totems.findIndex(t => t.id === tid)]) {
  if (!el) return;
  const disc = el.querySelector('.disc'), dl = el.querySelector('.dl');
  const cur = (deltas.get(tid)?.v || 0) + d;
  clearTimeout(deltas.get(tid)?.timer);
  dl.textContent = signed(cur);
  dl.className = 'dl on ' + (cur < 0 ? 'neg' : 'pos');
  deltas.set(tid, { v: cur, timer: setTimeout(() => { dl.classList.remove('on'); deltas.delete(tid); }, 2400) });
  disc.classList.remove('hm', 'hp'); void disc.offsetWidth;
  disc.classList.add(d < 0 ? 'hm' : 'hp');
  clearTimeout(disc._f); disc._f = setTimeout(() => disc.classList.remove('hm', 'hp'), 160);
}
function buzz(ms = 8) { if (prefs.haptics && navigator.vibrate) try { navigator.vibrate(ms); } catch { /* ignore */ } }

/* ---------- sheets ---------- */
let sheet = null;
function openSheet({ title, rot = 0, wide = false, body }) {
  closeSheet();
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="sw"><section class="sheet${wide ? ' wide' : ''}" role="dialog" aria-modal="true"><header><h2></h2><button class="ib" data-rot aria-label="Turn this panel 90 degrees">${ic('rotate')}</button><button class="ib" data-x aria-label="Close">${ic('close')}</button></header><div class="sb"></div></section></div>`;
  document.body.append(ov);
  const s = { ov, rot, b: ov.querySelector('.sb'), h: ov.querySelector('h2') };
  s.title = t => { s.h.textContent = t; ov.querySelector('section').setAttribute('aria-label', t); };
  s.refresh = () => body(s.b, s);
  s.place = () => {
    const sw = ov.firstChild, side = s.rot % 180 !== 0;
    sw.style.width = (side ? innerHeight : innerWidth) + 'px';
    sw.style.height = (side ? innerWidth : innerHeight) + 'px';
    sw.style.transform = `translate(-50%,-50%) rotate(${s.rot}deg)`;
  };
  ov.addEventListener('click', e => { if (e.target === ov || e.target === ov.firstChild) closeSheet(); });
  ov.querySelector('[data-x]').onclick = closeSheet;
  ov.querySelector('[data-rot]').onclick = () => { s.rot = (s.rot + 90) % 360; s.place(); };
  s.title(title);
  sheet = s; s.place(); s.refresh();
  ov.querySelector('[data-x]').focus({ preventScroll: true });
  return s;
}
function closeSheet() { if (!sheet) return; sheet.ov.remove(); sheet = null; }

const chip = (g, v, html, on, color) => `<button class="chip${on ? ' on' : ''}" data-g="${g}" data-v="${esc(v)}" aria-pressed="${!!on}"${color ? ` style="--c:${color}"` : ''}>${color ? '<i></i>' : ''}${html}</button>`;
const field = (label, inner, note = '') => `<div class="fd"><div class="fl">${label}</div><div class="fc">${inner}</div>${note ? `<p class="note">${note}</p>` : ''}</div>`;
const stepper = (name, val, label = 'amount') => `<div class="step"><button class="sbtn" data-a="dec" data-v="${name}" aria-label="Lower ${label}">−</button><output>${val}</output><button class="sbtn" data-a="inc" data-v="${name}" aria-label="Raise ${label}">+</button></div>`;
const toggle = (v, label, on) => `<button class="tg" role="switch" aria-checked="${!!on}" data-a="tog" data-v="${v}"><span class="kn"></span><span>${label}</span></button>`;
const pchip = (g, p, on) => chip(g, p.id, esc(p.name), on, p.color);
const tchip = (g, t, on, dis = false) => chip(g, t.id, `${esc(tn(t))} <b>${t.life}</b>`, on).replace('<button', `<button${dis ? ' disabled' : ''}`);
const defaultActor = () => (S.turn.active && !pl(S.turn.active).out ? S.turn.active : R.alive(S)[0]?.id);
function tapAction(el, handlers) {
  el.onclick = e => {
    const b = e.target.closest('button');
    if (!b || b.disabled || !el.contains(b)) return;
    const { a, g, v } = b.dataset;
    if (g && handlers.pick) handlers.pick(g, v, b);
    else if (a && handlers[a]) handlers[a](v, b);
  };
}

/* ---------- menu ---------- */
function openMenu() {
  openSheet({
    title: 'Totem', rot: hubRot(), body(el, sh) {
      const act0 = S.turn.active && pl(S.turn.active);
      const tile = (a, i, t, s) => `<button class="tile" data-a="${a}">${ic(i)}<span><b>${t}</b><small>${s}</small></span></button>`;
      const last = S.log.find(e => e.text);
      el.innerHTML = `${updateBar()}${act0 ? `<div class="turnbar" style="--c:${act0.color}"><div><small>Round ${S.turn.round}</small><b>${esc(act0.name)}’s turn${act0.out ? ' (out)' : ''}</b></div><button class="btn pri" data-a="next">End turn ${ic('next')}</button></div>` : `<button class="btn wide" data-a="first">${ic('dice')} Pick who goes first</button>`}
        <div class="tiles">
          ${tile('attack', 'swords', 'Attack', 'Combat damage to a pair')}
          ${tile('life', 'heart', 'Life &amp; damage', 'Burn, drain, gain, pay')}
          ${tile('dice', 'dice', 'Dice', 'd4 to d20, coin, first player')}
          ${tile('history', 'clock', 'History', `${S.log.length} entr${S.log.length === 1 ? 'y' : 'ies'}`)}
          ${tile('setup', 'plus', 'New game', 'Players, seats, format')}
          ${tile('rules', 'book', 'Rules', 'Totem at a glance')}
          ${tile('day', S.day === 'night' ? 'moon' : 'sun', S.day ? (S.day === 'day' ? 'Day' : 'Night') : 'Day / night', S.day ? 'Tap to flip, or clear' : 'Not in play')}
          ${tile('settings', 'sliders', 'Settings', 'Layout, screen, install')}
        </div>
        <button class="btn wide ghost" data-a="undo" ${undo.length ? '' : 'disabled'}>${ic('undo')} <span class="ell">Undo${last && undo.length ? ': ' + esc(last.text) : ''}</span></button>`;
      tapAction(el, {
        next: () => { closeSheet(); passTurn(); },
        first: () => { closeSheet(); spin(); },
        upd: () => { closeSheet(); applyUpdate(); },
        attack: () => openAttack(), life: () => openLife(), dice: () => openDice(), history: () => openHistory(),
        setup: () => openSetup(), rules: () => openRules(), settings: () => openSettings(),
        day: () => { const nx = S.day === null ? 'day' : S.day === 'day' ? 'night' : null; act(nx ? `It became ${nx}` : 'Day and night cleared', () => { S.day = nx; }); },
        undo: () => { doUndo(); sh.refresh(); },
      });
    },
  });
}

/* ---------- attack helper ---------- */
function openAttack() {
  const f = { att: defaultActor(), tot: null, to: null, amt: 1, src: '', infect: false, ll: false, llT: null };
  openSheet({
    title: 'Attack', rot: seatRotOf(f.att), body(el, sh) {
      const live = R.alive(S);
      if (!pl(f.att) || pl(f.att).out) f.att = live[0]?.id;
      const A = pl(f.att);
      if (!A) { el.innerHTML = '<p class="note">Nobody is left to attack.</p>'; return; }
      const targets = R.attackTargets(S, f.att);
      if (!targets.some(t => t.id === f.tot)) f.tot = targets.length === 1 ? targets[0].id : null;
      const T = f.tot && R.totem(S, f.tot), defs = T ? R.liveMembers(S, T) : [];
      if (!defs.some(p => p.id === f.to)) f.to = defs.length === 1 ? defs[0].id : null;
      const cmds = S.rules.cmd ? (A.partner ? [0, 1] : [0]).map(i => ({ key: `${A.id}:${i}`, label: A.cmdr[i] || (A.partner ? `Commander ${i + 1}` : 'Commander') })) : [];
      const mine = R.totemsOf(S, f.att).filter(t => !t.fallen);
      if (f.ll && !mine.some(t => t.id === f.llT)) f.llT = mine.length === 1 ? mine[0].id : null;
      const needTo = f.infect && S.rules.poison === 'player';
      const ok = T && f.amt > 0 && (!needTo || f.to) && (!f.ll || f.llT);
      let pv = 'Choose the pair you are attacking.';
      if (T) {
        if (!f.infect) pv = `${tn(T)} totem: ${T.life} → ${T.life - f.amt} life`;
        else if (S.rules.poison === 'player') pv = f.to ? `${pl(f.to).name}: ${pl(f.to).poison} → ${pl(f.to).poison + f.amt} poison` : 'Choose who takes the poison.';
        else pv = `${tn(T)} totem: ${T.poison} → ${T.poison + f.amt} poison`;
        if (f.src) { const cur = T.cmd[f.src] || 0; pv += `. Commander damage ${cur} → ${cur + f.amt} of 21`; }
      }
      el.innerHTML = `${field('Attacker', live.map(p => pchip('att', p, f.att === p.id)).join(''))}
        ${field('Attacking the pair', targets.length ? targets.map(t => tchip('tot', t, f.tot === t.id)).join('') : '<span class="note">No pair to attack.</span>', 'You attack two opponents as a team. They block as a team, declaring blocks in turn order.')}
        ${T ? field('Combat damage goes to', defs.map(p => pchip('to', p, f.to === p.id)).join(''), 'You name the player, for triggers that care about combat damage to a player.') : ''}
        ${field(f.infect ? 'Poison counters' : 'Damage', stepper('amt', f.amt, 'damage') + `<div class="quick">${[2, 3, 4, 5, 6, 7, 8, 10].map(v => `<button class="q" data-a="set" data-v="${v}">${v}</button>`).join('')}</div>`)}
        ${cmds.length ? field('Dealt by', chip('src', '', 'Another creature', !f.src) + cmds.map(c => chip('src', c.key, esc(c.label), f.src === c.key)).join('')) : ''}
        <div class="tgs">${toggle('infect', 'Infect: poison counters instead of life loss', f.infect)}${toggle('ll', 'Lifelink: the attacker gains that much life', f.ll)}</div>
        ${f.ll ? field('Lifelink goes on', mine.map(t => tchip('llT', t, f.llT === t.id)).join('')) : ''}
        <p class="pv">${esc(pv)}</p>
        <div class="row"><button class="btn" data-a="go" data-v="more" ${ok ? '' : 'disabled'}>Apply, add another</button><button class="btn pri" data-a="go" ${ok ? '' : 'disabled'}>Apply</button></div>`;
      tapAction(el, {
        pick: (g, v) => { f[g] = v; if (g === 'att') { f.tot = f.to = null; f.src = ''; sh.rot = seatRotOf(v); sh.place(); } sh.refresh(); },
        inc: () => { f.amt++; sh.refresh(); }, dec: () => { f.amt = Math.max(1, f.amt - 1); sh.refresh(); },
        set: v => { f.amt = +v; sh.refresh(); }, tog: v => { f[v] = !f[v]; sh.refresh(); },
        go: v => {
          const T2 = R.totem(S, f.tot);
          const text = `${A.name} attacks ${tn(T2)}: ${f.amt} ${f.infect ? 'poison' : 'damage'}${f.to ? ' to ' + pl(f.to).name : ''}${f.src ? ' from ' + R.cmdLabel(S, f.src) : ''}${f.ll ? `, lifelink +${f.amt} on ${tn(R.totem(S, f.llT))}` : ''}`;
          const payload = { totem: f.tot, to: f.to, amount: f.amt, cmdKey: f.src || null, infect: f.infect, lifelinkTotem: f.ll ? f.llT : null };
          if (v !== 'more') closeSheet(); else { f.amt = 1; f.to = null; }
          act(text, () => R.applyCombat(S, payload));
          if (!payload.infect) showDelta(payload.totem, -payload.amount);
          if (payload.lifelinkTotem) showDelta(payload.lifelinkTotem, payload.amount);
          if (v === 'more' && sheet) sheet.refresh();
        },
      });
    },
  });
}

/* ---------- life & damage helper ---------- */
const KINDS = { lose: 'Damage or life loss', gain: 'Life gain', pay: 'Pay life', set: 'Set life total', poison: 'Poison counters' };
function openLife() {
  const f = { kind: 'lose', src: defaultActor(), aff: [], amt: 1, pick: {}, meas: {} };
  openSheet({
    title: 'Life & damage', rot: seatRotOf(f.src), body(el, sh) {
      const live = R.alive(S);
      if (!pl(f.src) || pl(f.src).out) f.src = live[0]?.id;
      if (f.kind === 'pay') f.aff = [f.src];
      f.aff = f.aff.filter(id => pl(id) && !pl(id).out);
      const needT = !(f.kind === 'poison' && S.rules.poison === 'player');
      const rows = f.aff.map(pid => {
        const p = pl(pid), ch = R.lifeChoices(S, pid, f.src), valid = ch.filter(c => c.ok);
        if (!valid.some(c => c.t.id === f.pick[pid])) f.pick[pid] = valid.length === 1 ? valid[0].t.id : null;
        if (f.kind === 'set' && !ch.some(c => c.t.id === f.meas[pid])) f.meas[pid] = f.pick[pid] || ch[0]?.t.id;
        if (!needT) return `<div class="who"><span class="wn" style="--c:${p.color}"><i></i>${esc(p.name)}</span><span class="note">${p.poison} → ${p.poison + f.amt} poison</span></div>`;
        const blocked = ch.find(c => !c.ok);
        const picked = f.pick[pid] && R.totem(S, f.pick[pid]);
        const warn = f.kind === 'pay' && picked && R.belowHalf(S, picked) ? `<p class="note warn">This totem is below half. Optional rule: ${esc(pl(R.partnerOn(picked, pid)).name)} must agree.</p>` : '';
        return `<div class="who"><span class="wn" style="--c:${p.color}"><i></i>${esc(p.name)}</span>
          ${f.kind === 'set' ? `<div class="sub">Measure on</div><div class="opts">${ch.map(c => tchip('meas:' + pid, c.t, f.meas[pid] === c.t.id)).join('')}</div><div class="sub">Apply to</div>` : ''}
          <div class="opts">${ch.map(c => tchip('pick:' + pid, c.t, f.pick[pid] === c.t.id, !c.ok)).join('')}</div>
          ${blocked && pid !== f.src ? `<p class="note">Not ${esc(tn(blocked.t))}: it is shared with ${esc(pl(f.src).name)}, who controls the source.</p>` : ''}${warn}</div>`;
      }).join('');
      const ready = f.aff.length && (!needT || f.aff.every(pid => f.pick[pid])) && (f.amt > 0 || f.kind === 'set');
      const amtLabel = { lose: 'Amount', gain: 'Life gained', pay: 'Life paid', set: 'New life total', poison: 'Counters' }[f.kind];
      el.innerHTML = `${field('Effect', Object.entries(KINDS).map(([k, l]) => chip('kind', k, l, f.kind === k)).join(''))}
        ${field(f.kind === 'pay' ? 'Who pays' : 'Source controlled by', live.map(p => pchip('src', p, f.src === p.id)).join(''))}
        ${f.kind === 'pay' ? '' : field('Who it affects', live.map(p => chip('aff', p.id, esc(p.name), f.aff.includes(p.id), p.color)).join('') + `<button class="q wide" data-a="each" data-v="opp">Each opponent</button><button class="q wide" data-a="each" data-v="all">Each player</button>`)}
        ${field(amtLabel, stepper('amt', f.amt) + (f.kind === 'set' ? '' : `<div class="quick">${[2, 3, 4, 5, 6, 8, 10].map(v => `<button class="q" data-a="set" data-v="${v}">${v}</button>`).join('')}</div>`))}
        ${rows ? `<div class="fd"><div class="fl">${needT ? 'Which totem' : 'Result'}</div>${rows}</div>` : ''}
        <p class="note">${needT ? 'Each player picks one of their totems, never one they share with the source’s controller. One instance can’t be split between totems.' : ''}</p>
        <div class="row"><button class="btn pri" data-a="go" ${ready ? '' : 'disabled'}>Apply</button></div>`;
      tapAction(el, {
        pick: (g, v) => {
          if (g === 'kind') { f.kind = v; if (v === 'set') f.amt = Math.max(1, Math.round(S.rules.life / 2)); else if (f.amt > 99) f.amt = 1; }
          else if (g === 'src') { f.src = v; sh.rot = seatRotOf(v); sh.place(); }
          else if (g === 'aff') f.aff = f.aff.includes(v) ? f.aff.filter(x => x !== v) : [...f.aff, v];
          else if (g.startsWith('pick:')) f.pick[g.slice(5)] = v;
          else if (g.startsWith('meas:')) f.meas[g.slice(5)] = v;
          sh.refresh();
        },
        each: v => { f.aff = R.alive(S).map(p => p.id).filter(id => v === 'all' || id !== f.src); sh.refresh(); },
        inc: () => { f.amt++; sh.refresh(); }, dec: () => { f.amt = Math.max(f.kind === 'set' ? -99 : 1, f.amt - 1); sh.refresh(); },
        set: v => { f.amt = +v; sh.refresh(); },
        go: () => {
          const picks = f.aff.map(pid => ({ pid, totem: f.pick[pid], measure: f.meas[pid] }));
          const src = pl(f.src).name;
          const part = p => `${pl(p.pid).name}${needT ? ` on ${tn(R.totem(S, p.totem))}` : ''}`;
          const text = f.kind === 'pay' ? `${src} pays ${f.amt} life from ${tn(R.totem(S, picks[0].totem))}`
            : f.kind === 'set' ? `${src}’s effect sets life to ${f.amt}: ${picks.map(part).join(', ')}`
              : `${src}’s effect: ${f.kind === 'gain' ? '+' : f.kind === 'poison' ? '' : '−'}${f.amt}${f.kind === 'poison' ? ' poison' : ''} to ${picks.map(part).join(', ')}`;
          closeSheet();
          let diffs = [];
          act(text, () => { diffs = R.applyLife(S, { kind: f.kind, amount: f.amt, picks }); });
          if (needT && f.kind !== 'poison') picks.forEach((p, i) => showDelta(p.totem, diffs[i]));
        },
      });
    },
  });
}

/* ---------- one totem ---------- */
function openTotem(tid) {
  const k = S.totems.findIndex(t => t.id === tid);
  const f = { adj: true };
  openSheet({
    title: tn(S.totems[k]), rot: snap90(els.panels[k]?._rot || 0), body(el, sh) {
      const t = R.totem(S, tid);
      if (!t) { closeSheet(); return; }
      const A = pl(t.a), B = pl(t.b), live = R.isLive(S, t), dis = live ? '' : 'disabled';
      sh.title(tn(t));
      const status = t.fallen ? `<p class="note warn">This totem has fallen. Undo from the menu if that was a mistake.</p>` : !live ? '<p class="note">Both players are out; this totem is no longer in play.</p>'
        : R.liveMembers(S, t).length === 1 ? `<p class="note">${esc(R.liveMembers(S, t)[0].name)} is the only player still on this totem.</p>` : `<p class="note">Shared by ${esc(A.name)} and ${esc(B.name)}.${S.rules.halfRule ? ` Half of the starting life is ${S.rules.life / 2}.` : ''}</p>`;
      const cmds = R.commanders(S).sort((x, y) => ((x.pid === t.a || x.pid === t.b) - (y.pid === t.a || y.pid === t.b)));
      el.innerHTML = `${status}
        <div class="big"><button class="sbtn" data-a="life" data-v="-5" ${dis}>−5</button><button class="sbtn" data-a="life" data-v="-1" ${dis}>−1</button><output>${t.life}</output><button class="sbtn" data-a="life" data-v="1" ${dis}>+1</button><button class="sbtn" data-a="life" data-v="5" ${dis}>+5</button></div>
        ${S.rules.poison === 'totem' ? `<div class="line"><span>${ic('drop')} Poison <small>${t.poison} of 10</small></span><div class="step"><button class="sbtn" data-a="poi" data-v="-1" ${dis} aria-label="Remove poison">−</button><output>${t.poison}</output><button class="sbtn" data-a="poi" data-v="1" ${dis} aria-label="Add poison">+</button></div></div>` : ''}
        ${cmds.length ? `<div class="fd"><div class="fl">Commander damage, 21 from one commander fells the totem</div>${toggle('adj', 'Also take it off the totem’s life', f.adj)}
          ${cmds.map(c => { const v = t.cmd[c.key] || 0, own = c.pid === t.a || c.pid === t.b; return `<div class="line${own ? ' own' : ''}"><span style="--c:${pl(c.pid).color}"><i class="sw2"></i>${esc(c.label)} <small>${v} of 21${own ? ' · own' : ''}</small></span><div class="step"><button class="sbtn" data-a="cmd" data-v="${c.key}|-1" ${dis} aria-label="Remove commander damage">−</button><output>${v}</output><button class="sbtn" data-a="cmd" data-v="${c.key}|1" ${dis} aria-label="Add commander damage">+</button></div></div>`; }).join('')}</div>` : ''}
        ${field('Stone faces', chip('face', 'auto', 'Between both', t.face === 'auto') + chip('face', 'a', esc(A.name), t.face === 'a') + chip('face', 'b', esc(B.name), t.face === 'b') + chip('face', 'up', 'Upright', t.face === 'up'))}`;
      tapAction(el, {
        life: v => { change(tid, +v); },
        poi: v => {
          bump('poi:' + tid, () => ({ from: t.poison }), c => { t.poison = Math.max(0, t.poison + +v); return { text: `${tn(t)}: poison ${c.from} → ${t.poison}`, zero: t.poison === c.from }; });
          arm(tid); updateTotem(t); sh.refresh();
        },
        cmd: v => {
          const [key, d] = v.split('|'), before = t.life;
          bump(`cmd:${tid}:${key}:${f.adj}`, () => ({ from: t.cmd[key] || 0, life: t.life }), c => {
            R.addCmd(t, key, +d, f.adj);
            const now = t.cmd[key] || 0;
            return { text: `${tn(t)}: ${R.cmdLabel(S, key)} damage ${c.from} → ${now}${f.adj ? ` (life ${c.life} → ${t.life})` : ''}`, zero: now === c.from };
          });
          if (t.life !== before) showDelta(tid, t.life - before);
          arm(tid); updateTotem(t); sh.refresh();
        },
        tog: () => { f.adj = !f.adj; sh.refresh(); },
        pick: (g, v) => { t.face = v; persist(); build(); sh.rot = snap90(els.panels[k]._rot); sh.place(); sh.refresh(); },
      });
    },
  });
}

/* ---------- one player ---------- */
function openPlayer(pid) {
  openSheet({
    title: pl(pid).name, rot: seatRotOf(pid), body(el, sh) {
      const p = pl(pid);
      if (!p) { closeSheet(); return; }
      const tr = S.turn.active;
      const turn = p.out ? '' : tr === pid ? `<button class="btn pri wide" data-a="next">End ${esc(p.name)}’s turn ${ic('next')}</button>` : `<button class="btn wide" data-a="mine">${tr ? `Make it ${esc(p.name)}’s turn` : `${esc(p.name)} goes first`}</button>`;
      const used = S.players.filter(x => x.id !== pid).map(x => x.color);
      const taxes = S.rules.cmd ? (p.partner ? [0, 1] : [0]).map(i => `<div class="line"><span>${esc(p.cmdr[i] || (p.partner ? `Commander ${i + 1}` : 'Commander'))} <small>cast ${p.tax[i]}× · tax +${p.tax[i] * 2}</small></span><div class="step"><button class="sbtn" data-a="tax" data-v="${i}|-1" aria-label="Remove a cast">−</button><output>${p.tax[i]}</output><button class="sbtn" data-a="tax" data-v="${i}|1" aria-label="Add a cast">+</button></div></div>`).join('') : '';
      el.innerHTML = `${p.out ? `<p class="note warn">${esc(p.name)} is out${p.out.why === 'totem' ? ': their totem fell' : p.out.why === 'poison' ? ': 10 poison' : p.out.why === 'decked' ? ': drew from an empty library' : p.out.why === 'conceded' ? ': conceded' : ''}.</p>` : ''}
        ${turn}
        <div class="fd"><label class="fl" for="pl-name">Name</label><input id="pl-name" class="in" value="${esc(p.name)}" maxlength="16" autocomplete="off" enterkeyhint="done"></div>
        ${field('Colour', R.PALETTE.map(c => `<button class="swb${p.color === c.hex ? ' on' : ''}" data-g="color" data-v="${c.hex}" style="--c:${c.hex}" aria-label="${c.name}${used.includes(c.hex) ? ', also used' : ''}" aria-pressed="${p.color === c.hex}"></button>`).join(''))}
        ${S.rules.cmd ? `<div class="fd"><div class="fl">Commander tax</div>${taxes}</div>` : ''}
        ${S.rules.poison === 'player' ? `<div class="line"><span>${ic('drop')} Poison <small>${p.poison} of 10</small></span><div class="step"><button class="sbtn" data-a="poi" data-v="-1" aria-label="Remove poison">−</button><output>${p.poison}</output><button class="sbtn" data-a="poi" data-v="1" aria-label="Add poison">+</button></div></div>` : ''}
        <div class="tgs">${toggle('monarch', `${ic('crown')} The monarch`, S.monarch === pid)}${toggle('initiative', `${ic('castle')} Has the initiative`, S.initiative === pid)}</div>
        ${field('Totems', R.totemsOf(S, pid).map(t => `<button class="chip" data-a="totem" data-v="${t.id}">${esc(tn(t))} <b>${t.life}</b>${t.fallen ? ' · fallen' : ''}</button>`).join(''))}
        ${p.out ? '<button class="btn wide" data-a="revive">Bring back into the game</button>' : field('Out of the game', '<button class="q wide" data-a="out" data-v="decked">Drew from empty library</button><button class="q wide" data-a="out" data-v="conceded">Conceded</button><button class="q wide" data-a="out" data-v="other">Other loss</button>', 'Losing this way is not shared. Their totems stay, each now held by one player.')}`;
      const inp = $('#pl-name', el);
      inp.onchange = () => { const v = inp.value.trim(); if (v && v !== p.name) { p.name = v; persist(); build(); sh.title(v); } };
      tapAction(el, {
        next: () => { closeSheet(); passTurn(); },
        mine: () => { act(`${p.name}’s turn`, () => { if (S.turn.active) S.turn.active = pid; else R.setFirst(S, pid); }); },
        pick: (g, v) => { if (g === 'color') { p.color = v; persist(); build(); sh.refresh(); } },
        tax: v => {
          const [i, d] = v.split('|').map(Number);
          bump(`tax:${pid}:${i}`, () => ({ from: p.tax[i] }), c => { p.tax[i] = Math.max(0, p.tax[i] + d); return { text: `${p.name}: commander cast ${p.tax[i]}× (tax +${p.tax[i] * 2})`, zero: p.tax[i] === c.from }; });
          update(); sh.refresh();
        },
        poi: v => {
          bump(`ppoi:${pid}`, () => ({ from: p.poison }), c => { p.poison = Math.max(0, p.poison + +v); return { text: `${p.name}: poison ${c.from} → ${p.poison}`, zero: p.poison === c.from }; });
          clearTimeout(pending.get(pid)); pending.set(pid, setTimeout(() => { pending.delete(pid); settle(); }, 1400));
          update(); sh.refresh();
        },
        tog: v => { const on = S[v] === pid; act(on ? `${p.name} is no longer ${v === 'monarch' ? 'the monarch' : 'holding the initiative'}` : `${p.name} ${v === 'monarch' ? 'becomes the monarch' : 'takes the initiative'}`, () => { S[v] = on ? null : pid; }); },
        totem: v => openTotem(v),
        out: v => act(`${p.name} is out (${v === 'decked' ? 'empty library' : v === 'conceded' ? 'conceded' : 'other loss'})`, () => R.eliminate(S, pid, v)),
        revive: () => act(`${p.name} is back in the game`, () => R.revive(S, pid)),
      });
    },
  });
}

/* ---------- dice, first player ---------- */
function openDice() {
  let res = null;
  openSheet({
    title: 'Dice', rot: hubRot(), body(el) {
      el.innerHTML = `<div class="roll">${res ? `<small>${esc(res.label)}</small><b>${esc(res.v)}</b>` : '<small>Roll a die or flip a coin</small><b>–</b>'}</div>
        <div class="dice">${[4, 6, 8, 10, 12, 20].map(n => `<button class="btn" data-a="d" data-v="${n}">d${n}</button>`).join('')}<button class="btn" data-a="coin">Coin</button></div>
        <button class="btn pri wide" data-a="first">${ic('dice')} Random first player</button>`;
      tapAction(el, {
        d: v => { res = { label: `d${v}`, v: rnd(+v) }; log(`Rolled a d${v}: ${res.v}`); persist(); sheet.refresh(); buzz(15); },
        coin: () => { res = { label: 'Coin flip', v: rnd(2) === 1 ? 'Heads' : 'Tails' }; log(`Flipped a coin: ${res.v}`); persist(); sheet.refresh(); buzz(15); },
        first: () => { closeSheet(); spin(); },
      });
    },
  });
}
function spin() {
  const live = S.players.filter(p => !p.out);
  if (!live.length) return;
  const win = live[rnd(live.length) - 1];
  const choose = () => {
    els.seats.forEach(b => b.classList.remove('pick'));
    act(`${win.name} goes first`, () => R.setFirst(S, win.id));
    toast(`${win.name} goes first`); buzz(30);
  };
  if (reduced.matches || live.length === 1) { choose(); return; }
  const total = live.length * 3 + live.indexOf(win);
  let step = 0;
  const tick = () => {
    const p = live[step % live.length];
    els.seats.forEach(b => b.classList.toggle('pick', b._p === p.id));
    if (step++ >= total) { setTimeout(choose, 500); return; }
    setTimeout(tick, 60 + 260 * (step / total) ** 2);
  };
  tick();
}

/* ---------- history ---------- */
function openHistory() {
  openSheet({
    title: 'History', rot: hubRot(), body(el, sh) {
      const fmt = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' });
      const items = S.log.filter(e => e.text);
      el.innerHTML = `<button class="btn wide" data-a="undo" ${undo.length ? '' : 'disabled'}>${ic('undo')} Undo the last change</button>
        ${items.length ? `<ol class="log">${items.map(e => `<li><time>${fmt.format(e.at)}</time><span>${esc(e.text)}</span></li>`).join('')}</ol>` : '<p class="note">Nothing has happened yet. Life changes, attacks and turns will be listed here.</p>'}`;
      tapAction(el, { undo: () => { doUndo(); sh.refresh(); } });
    },
  });
}

/* ---------- new game ---------- */
function openSetup() {
  const d = R.setupFrom(S);
  d.random = true;
  openSheet({
    title: 'New game', wide: true, body(el, sh) {
      const n = d.players.length;
      el.innerHTML = `<div class="setup"><figure class="ring">${ringSVG(d.players.map(p => ({ color: p.color })), d.players.map(() => false), 168, true)}<figcaption>${n} players, ${n} totems. Each edge is a player, each stone a shared life total.</figcaption></figure>
        <div>${field('Players', stepper('n', n, 'players'))}
        ${field('Format', chip('fmt', 'commander', 'Commander · 40', d.format === 'commander') + chip('fmt', 'classic', 'Classic · 20', d.format === 'classic') + chip('fmt', 'custom', 'Custom', d.format === 'custom'))}
        ${d.format === 'custom' ? field('Starting life on each totem', stepper('life', d.life, 'starting life')) + toggle('cmd', 'Track commander damage (21)', d.cmd) : ''}</div></div>
        <div class="fd"><div class="fl">Seats, clockwise from the bottom edge</div><p class="note">Neighbours share a totem: seat 1 with 2, 2 with 3, and the last seat with seat 1.</p>
        <ol class="seats">${d.players.map((p, i) => `<li><span class="sn2">${i + 1}</span>
          <button class="swb on" data-a="color" data-v="${i}" style="--c:${p.color}" aria-label="Change colour for seat ${i + 1}"></button>
          <input class="in c3" id="su-n${i}" data-i="${i}" data-f="name" value="${esc(p.name)}" maxlength="16" autocomplete="off" enterkeyhint="next" aria-label="Seat ${i + 1} name">
          <span class="mv"><button class="ib" data-a="up" data-v="${i}" aria-label="Move seat ${i + 1} up" ${i ? '' : 'disabled'}>${ic('up')}</button><button class="ib" data-a="down" data-v="${i}" aria-label="Move seat ${i + 1} down" ${i < n - 1 ? '' : 'disabled'}>${ic('down')}</button></span>
          ${d.cmd ? `<input class="in c3" id="su-c${i}" data-i="${i}" data-f="c0" value="${esc(p.cmdr[0])}" maxlength="28" placeholder="Commander" aria-label="Seat ${i + 1} commander"><button class="q c4${p.partner ? ' on' : ''}" data-a="partner" data-v="${i}" aria-pressed="${p.partner}">Partner</button>` : ''}
          ${d.cmd && p.partner ? `<input class="in c3" id="su-d${i}" data-i="${i}" data-f="c1" value="${esc(p.cmdr[1])}" maxlength="28" placeholder="Partner" aria-label="Seat ${i + 1} partner commander">` : ''}</li>`).join('')}</ol>
        <button class="btn" data-a="shuffle">${ic('shuffle')} Shuffle seats</button></div>
        <div class="fd"><div class="fl">Optional rules being tested</div><div class="tgs">
        ${toggle('poison', 'Poison counters go on players, not totems', d.poison === 'player')}
        ${toggle('half', 'Paying life from a totem below half needs the partner’s OK', d.halfRule)}
        ${toggle('random', 'Pick a random first player when the game starts', d.random)}</div></div>
        <div class="row"><button class="btn pri" data-a="start">Start game</button></div>`;
      el.oninput = e => {
        const i = e.target.dataset.i, k = e.target.dataset.f;
        if (i == null) return;
        if (k === 'name') d.players[i].name = e.target.value;
        else d.players[i].cmdr[k === 'c0' ? 0 : 1] = e.target.value;
      };
      const swap = (i, j) => { [d.players[i], d.players[j]] = [d.players[j], d.players[i]]; sh.refresh(); };
      tapAction(el, {
        inc: v => {
          if (v === 'n' && d.players.length < R.MAX_PLAYERS) d.players.push(R.blankPlayer(d.players.length, d.players.map(p => p.color)));
          if (v === 'life') d.life += 5;
          sh.refresh();
        },
        dec: v => {
          if (v === 'n' && d.players.length > R.MIN_PLAYERS) d.players.pop();
          if (v === 'life') d.life = Math.max(5, d.life - 5);
          sh.refresh();
        },
        pick: (g, v) => { if (g === 'fmt') { d.format = v; if (R.FORMATS[v]) { d.life = R.FORMATS[v].life; d.cmd = R.FORMATS[v].cmd; } } sh.refresh(); },
        tog: v => { if (v === 'cmd') d.cmd = !d.cmd; if (v === 'poison') d.poison = d.poison === 'player' ? 'totem' : 'player'; if (v === 'half') d.halfRule = !d.halfRule; if (v === 'random') d.random = !d.random; sh.refresh(); },
        color: v => {
          const p = d.players[+v], used = d.players.map(x => x.color);
          const start = R.PALETTE.findIndex(c => c.hex === p.color);
          for (let s = 1; s <= R.PALETTE.length; s++) { const c = R.PALETTE[(start + s) % R.PALETTE.length]; if (!used.includes(c.hex) || s === R.PALETTE.length) { p.color = c.hex; break; } }
          sh.refresh();
        },
        partner: v => { d.players[+v].partner = !d.players[+v].partner; sh.refresh(); },
        up: v => swap(+v, +v - 1), down: v => swap(+v, +v + 1),
        shuffle: () => { for (let i = d.players.length - 1; i > 0; i--) { const j = rnd(i + 1) - 1; [d.players[i], d.players[j]] = [d.players[j], d.players[i]]; } sh.refresh(); },
        start: () => {
          closeSheet();
          endShown = null;
          act(`New game: ${d.players.length} players, ${d.life} life per totem${d.cmd ? ', commander damage on' : ''}`, () => { S = R.newGame(d); });
          build();
          if (d.random) setTimeout(spin, 350);
        },
      });
    },
  });
}

/* ---------- rules ---------- */
function openRules() {
  openSheet({
    title: 'Totem rules', rot: hubRot(), body(el) {
      el.innerHTML = `<div class="rules">
        <p class="lead">Neighbours share their life. Each shared life total is a <b>totem</b>, and every player belongs to two of them.</p>
        <h3>Totems</h3><ul>
        <li>With 3 players there are 3 totems, with 4 there are 4, always one between each pair of neighbours.</li>
        <li>A totem starts at the format’s life total: 40 in Commander, usually 20 otherwise.</li>
        <li>A totem falls at 0 or less life, 10 poison counters, or 21 combat damage from one commander. Both of its players lose, and nothing can prevent it.</li>
        <li>Totems are not players, permanents, cards or emblems, and can’t be targeted. Everyone is still everyone’s opponent.</li></ul>
        <h3>Combat</h3><ul>
        <li>You attack a pair of opponents as if they were a team. They block as a team, declaring blocks in turn order.</li>
        <li>Damage comes off their shared totem. As damage is dealt, you name which defending player took it, for triggers. For “defending player” effects such as annihilator, choose as the ability resolves.</li></ul>
        <h3>Other life changes</h3><ul>
        <li>When you gain or lose life, put it on either of your totems, but not one you share with the source’s controller. If the source is yours, pick either.</li>
        <li>One instance can’t be split between totems. Paying life works the same way, the whole cost from one totem.</li>
        <li>When an effect asks for your life total, you choose which totem counts, and may measure on one and change the other.</li>
        <li>“Whenever you gain or lose life” triggers watch players, not totems.</li></ul>
        <h3>Rulings</h3><ul>
        <li>Set-life effects (Magister Sphinx): pick a totem to measure, work out the change, then apply it like any gain or loss.</li>
        <li>Attack taxes (Propaganda): as in Two-Headed Giant you attack the team, so if either defender has the tax, you pay it.</li>
        <li>Damage doublers for opponents (Gisela) also double damage to your neighbour, even on a totem you share.</li>
        <li>Platinum Emperion: as it enters, choose which of your totems can’t change.</li>
        <li>Losing another way (empty library, conceding) is not shared. Your totems stay, each now held by one player.</li>
        <li>With 4 or more players, the game goes on after a pair falls. Last player standing wins.</li></ul>
        <h3>Optional rules being tested</h3><ul>
        <li>Paying life from a totem below half its starting life needs the other player’s OK.</li>
        <li>Poison counters go on players instead of totems.</li>
        <li>You can only concede at sorcery speed.</li></ul>
        <h3>Using this tracker</h3><ul>
        <li>Tap the left half of a stone for −1 and the right half for +1. Hold for steps of 10.</li>
        <li>The dots on a stone open poison, commander damage and which way it faces.</li>
        <li>Tap a name on the edge for that player’s turn, commander tax, monarch, initiative, or to mark them out.</li>
        <li>The centre stone has attacks and life changes that apply the totem rules for you, plus dice, history and undo.</li></ul>
        <p class="src">Format and rules by Adam Bielinski. Full text: <a href="https://abielinski.com/totem/" target="_blank" rel="noopener">abielinski.com/totem</a>. This tracker is unofficial fan content and is not affiliated with Wizards of the Coast.</p></div>`;
    },
  });
}

/* ---------- settings, screen, install ---------- */
let wakeLock = null, wakeState = 'off', installEvt = null;
const standalone = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
async function wake() {
  if (!prefs.wake) { try { await wakeLock?.release(); } catch { /* ignore */ } wakeLock = null; wakeState = 'off'; return; }
  if (wakeLock && !wakeLock.released) return;
  if (!('wakeLock' in navigator)) { wakeState = 'unsupported'; return; }
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeState = 'on';
    wakeLock.addEventListener('release', () => { wakeState = 'off'; });
  } catch { wakeState = 'blocked'; }
}
function openSettings() {
  openSheet({
    title: 'Settings', rot: hubRot(), body(el, sh) {
      const fsOk = document.fullscreenEnabled || document.webkitFullscreenEnabled;
      const wakeNote = { on: 'The screen is being kept awake.', off: 'Tap the board once to keep the screen awake.', unsupported: 'This browser can’t keep the screen awake. Turn up Auto-Lock in your device settings.', blocked: 'The browser blocked keeping the screen awake here. Opening the installed app usually fixes this.' }[prefs.wake ? wakeState : 'off'];
      const install = standalone() ? '<p class="note">Running as an installed app.</p>'
        : installEvt ? `<button class="btn wide" data-a="install">${ic('install')} Install Totem Tracker</button>`
          : isIOS ? '<p class="note">On iPhone or iPad: open this page in Safari, tap Share, then Add to Home Screen. It opens full screen and works offline.</p>'
            : '<p class="note">On Android: open the browser menu and choose Install app or Add to Home screen.</p>';
      el.innerHTML = `${field('Board layout', chip('layout', 'table', 'Around the table', !upright()) + chip('layout', 'upright', 'Upright for one viewer', upright()), 'Around the table turns each stone toward the two players who share it.')}
        <div class="tgs">${toggle('wake', 'Keep the screen awake', prefs.wake)}${toggle('haptics', 'Vibrate on taps (Android)', prefs.haptics)}</div>
        <p class="note">${wakeNote}</p>
        ${fsOk ? `<button class="btn wide" data-a="fs">${ic('expand')} ${document.fullscreenElement || document.webkitFullscreenElement ? 'Leave full screen' : 'Full screen'}</button>` : ''}
        <div class="fd"><div class="fl">Install</div>${install}</div>
        <div class="fd"><div class="fl">Version</div>${updateBar()}<div class="vrow"><span>Totem Tracker ${esc(VERSION)}</span>${canUpdate ? '<button class="btn sm" data-a="chk">Check for updates</button>' : ''}</div></div>
        <div class="fd"><div class="fl">Data</div><button class="btn wide danger" data-a="wipe">Erase this device’s saved game</button><p class="note">The game saves on this device after every change, so a refresh or a closed tab loses nothing.</p></div>`;
      tapAction(el, {
        pick: (g, v) => { prefs.layout = v; persist(); build(); sh.rot = hubRot(); sh.place(); sh.refresh(); },
        tog: async v => { prefs[v] = !prefs[v]; persist(); if (v === 'wake') await wake(); sh.refresh(); },
        fs: async () => {
          try {
            if (document.fullscreenElement || document.webkitFullscreenElement) await (document.exitFullscreen?.() ?? document.webkitExitFullscreen?.());
            else await (document.documentElement.requestFullscreen?.() ?? document.documentElement.webkitRequestFullscreen?.());
          } catch { toast('Full screen isn’t allowed here'); }
          setTimeout(() => sh.refresh(), 300);
        },
        install: async () => { try { installEvt.prompt(); await installEvt.userChoice; } catch { /* dismissed */ } installEvt = null; sh.refresh(); },
        chk: () => checkUpdate(true),
        upd: () => { closeSheet(); applyUpdate(); },
        wipe: (v, b) => {
          if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to erase'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Erase this device’s saved game'; } }, 3000); return; }
          try { localStorage.removeItem(KEY); } catch { /* ignore */ }
          undo = []; burst = null; S = R.newGame(R.defaultSetup()); endShown = null; prefs = { ...PREFS0, hint: false }; persist(); closeSheet(); build(); toast('Saved game erased');
        },
      });
    },
  });
}

/* ---------- end of game ---------- */
function maybeEnd() { if (S.over && S.over.at !== endShown) { endShown = S.over.at; setTimeout(showEnd, 600); } }
function showEnd() {
  if (!S.over) return;
  const w = S.over.winner && pl(S.over.winner);
  openSheet({
    title: 'Game over', rot: w ? seatRotOf(w.id) : 0, body(el) {
      const mins = Math.max(1, Math.round((S.over.at - S.started) / 60000));
      const fell = S.totems.filter(t => t.fallen).length;
      el.innerHTML = `<div class="win" style="--c:${w ? w.color : 'var(--mute)'}"><span>${w ? 'Last one standing' : 'Everyone fell at once'}</span><b>${w ? esc(w.name) + ' wins' : 'Draw'}</b></div>
        <p class="note center">${mins} minute${mins === 1 ? '' : 's'}${S.turn.active ? `, round ${S.turn.round}` : ''}, ${fell} of ${S.totems.length} totems fell.</p>
        <div class="row"><button class="btn" data-a="look">See the board</button><button class="btn" data-a="undo">${ic('undo')} Undo</button><button class="btn" data-a="setup">New game</button><button class="btn pri" data-a="again">Rematch</button></div>`;
      tapAction(el, {
        look: closeSheet, undo: () => { closeSheet(); doUndo(); }, setup: openSetup,
        again: () => { const d = R.setupFrom(S); closeSheet(); endShown = null; act('Rematch', () => { S = R.newGame(d); }); build(); setTimeout(spin, 350); },
      });
    },
  });
}

/* ---------- toast ---------- */
function toast(msg, action, ms) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button class="btn sm">${esc(action.label)}</button>` : ''}`;
  t.classList.add('on');
  if (action) t.querySelector('button').onclick = () => { t.classList.remove('on'); action.fn(); };
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('on'), ms || (action ? 7000 : 2200));
}

/* ---------- updates ---------- */
// Installed copies ask the live site for version.js now and then. When it differs from the
// version this page booted with, they offer a reload. Turn and life data survive it.
const canUpdate = (() => { try { return 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !window.claude; } catch { return false; } })();
let updateReady = null, updateTold = null, lastCheck = 0;
async function checkUpdate(manual) {
  if (!canUpdate) return;
  lastCheck = Date.now();
  let live = null;
  try {
    const r = await fetch('version.js', { cache: 'no-store' });
    live = r.ok ? (await r.text()).match(/VERSION\s*=\s*['"]([^'"]+)['"]/)?.[1] : null;
  } catch { /* offline */ }
  if (!live) { if (manual) toast('Couldn’t reach the site. Check the connection.'); return; }
  if (live === VERSION) { if (manual) toast(`You have the latest version (${VERSION})`); return; }
  updateReady = live;
  update(); sheet?.refresh();
  if (updateTold !== live || manual) { updateTold = live; toast(`New version ${live} is ready`, { label: 'Update', fn: applyUpdate }, 12000); }
}
async function applyUpdate() {
  // Finish anything in flight, save now, refresh the offline copy, then reload into the new version.
  if (pending.size) { pending.forEach(clearTimeout); pending.clear(); settle(); }
  endBurst(); save();
  toast('Updating…');
  const files = ['index.html', 'app.js', 'rules.js', 'version.js', 'app.css', 'manifest.webmanifest'];
  await Promise.race([Promise.allSettled(files.map(f => fetch(f, { cache: 'no-cache' }))), new Promise(r => setTimeout(r, 5000))]);
  location.reload();
}
const updateBar = () => (updateReady ? `<div class="upbar"><span>New version ${esc(updateReady)} is ready</span><button class="btn pri sm" data-a="upd">Update</button></div>` : '');

/* ---------- boot ---------- */
function start(data) {
  const saved = data && data.S ? data : restore();
  prefs = { ...PREFS0, ...(saved?.prefs || {}) };
  S = saved?.S?.v === 1 ? saved.S : R.newGame(R.defaultSetup());
  undo = Array.isArray(saved?.undo) ? saved.undo : [];
  endShown = S.over?.at ?? null;
  build();
  new ResizeObserver(() => { clearTimeout(start.r); start.r = setTimeout(() => { build(); sheet?.place(); }, 80); }).observe(stage);
  addEventListener('resize', () => sheet?.place());
  window.claude?.hot?.snapshot?.(() => ({ S, prefs, undo: undo.slice(-20) }));
  document.fonts?.ready.then(() => update()); // seat tags change width once the fonts arrive
  if (canUpdate) {
    setTimeout(checkUpdate, 8000);
    setInterval(() => { if (document.visibilityState === 'visible') checkUpdate(); }, 30 * 60000);
    addEventListener('online', () => checkUpdate());
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { wake(); if (canUpdate && Date.now() - lastCheck > 5 * 60000) checkUpdate(); }
  else { holds.forEach(h => clearTimeout(h.timer)); holds.clear(); save(); }
});
document.addEventListener('pointerdown', () => { if (prefs.wake && wakeState !== 'on') wake(); }, { passive: true });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.target.closest('input')) { e.preventDefault(); doUndo(); } });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
try {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
} catch { /* sandboxed frames refuse service workers */ }

const hot = window.claude?.hot;
if (hot?.ready) hot.ready(start); else start(hot?.data ?? null);
