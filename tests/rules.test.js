import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../rules.js';

const game = (n = 4, extra = {}) => R.newGame({ ...R.defaultSetup(n), ...extra }, 0);

test('neighbours share totems around the ring', () => {
  const s = game(4);
  assert.deepEqual(s.totems.map(t => [t.a, t.b]), [['p0', 'p1'], ['p1', 'p2'], ['p2', 'p3'], ['p3', 'p0']]);
  assert.equal(R.totemsOf(s, 'p0').length, 2);
  assert.ok(s.totems.every(t => t.life === 40));
  assert.equal(new Set(s.players.map(p => p.color)).size, 4, 'default players get distinct colours');
});

test('3 players: each attacker can only hit the pair opposite them', () => {
  const s = game(3);
  assert.deepEqual(R.attackTargets(s, 'p0').map(t => t.id), ['t1']);
  assert.deepEqual(R.attackTargets(s, 'p1').map(t => t.id), ['t2']);
});

test('4 players: two opposing pairs to attack', () => {
  const s = game(4);
  assert.deepEqual(R.attackTargets(s, 'p0').map(t => t.id), ['t1', 't2']);
});

test('burn cannot land on the totem shared with the source controller', () => {
  const s = game(3);
  const c = R.lifeChoices(s, 'p1', 'p0');
  assert.deepEqual(c.map(x => [x.t.id, x.ok]), [['t0', false], ['t1', true]]);
  const self = R.lifeChoices(s, 'p0', 'p0');
  assert.ok(self.every(x => x.ok));
});

test('a totem at 0 takes both players out; last player standing wins', () => {
  const s = game(3);
  s.totems[1].life = 0;
  const ev = R.resolveLosses(s, 5);
  assert.equal(ev.length, 1);
  assert.deepEqual(ev[0].players.sort(), ['p1', 'p2']);
  assert.equal(s.over.winner, 'p0');
});

test('4 players: game continues after one pair falls', () => {
  const s = game(4);
  s.totems[0].life = -3;
  R.resolveLosses(s);
  assert.equal(R.alive(s).length, 2);
  assert.equal(s.over, null);
  assert.deepEqual(R.attackTargets(s, 'p2').map(t => t.id), ['t3']);
});

test('simultaneous falls can end in a draw', () => {
  const s = game(4);
  s.totems[0].life = 0; s.totems[2].life = 0;
  R.resolveLosses(s);
  assert.equal(R.alive(s).length, 0);
  assert.equal(s.over.winner, null);
});

test('10 poison or 21 from one commander fells a totem', () => {
  const s = game(4);
  s.totems[1].poison = 10;
  R.addCmd(s.totems[3], 'p1:0', 21);
  assert.equal(s.totems[3].life, 19);
  const ev = R.resolveLosses(s);
  assert.deepEqual(ev.map(e => e.cause).sort(), ['commander', 'poison']);
});

test('poison per player (optional rule) only removes that player', () => {
  const s = game(4, { poison: 'player' });
  s.players[2].poison = 10;
  s.totems[1].poison = 99;
  const ev = R.resolveLosses(s);
  assert.deepEqual(ev.map(e => e.players), [['p2']]);
});

test('decking out leaves the totems in play', () => {
  const s = game(3);
  R.eliminate(s, 'p0', 'decked');
  assert.ok(s.totems.every(t => !t.fallen));
  assert.equal(R.liveMembers(s, s.totems[0]).length, 1);
  assert.deepEqual(R.attackTargets(s, 'p1').map(t => t.id), ['t2']);
});

test('set life measures on one totem and applies to the other', () => {
  const s = game(3);
  s.totems[0].life = 30;
  R.applyLife(s, { kind: 'set', amount: 10, picks: [{ pid: 'p1', measure: 't0', totem: 't1' }] });
  assert.equal(s.totems[1].life, 20);
  assert.equal(s.totems[0].life, 30);
});

test('combat with commander, infect and lifelink', () => {
  const s = game(4);
  R.applyCombat(s, { totem: 't1', amount: 5, cmdKey: 'p0:0', lifelinkTotem: 't0' });
  assert.equal(s.totems[1].life, 35);
  assert.equal(s.totems[1].cmd['p0:0'], 5);
  assert.equal(s.totems[0].life, 45);
  R.applyCombat(s, { totem: 't2', amount: 3, infect: true });
  assert.equal(s.totems[2].poison, 3);
  assert.equal(s.totems[2].life, 40);
});

test('turns pass clockwise, skip eliminated players, count rounds', () => {
  const s = game(4);
  R.setFirst(s, 'p2');
  R.nextTurn(s); assert.equal(s.turn.active, 'p3');
  R.eliminate(s, 'p0');
  R.nextTurn(s); assert.equal(s.turn.active, 'p1');
  R.nextTurn(s); assert.equal(s.turn.active, 'p2');
  assert.equal(s.turn.round, 2);
});

test('layout: 4 players put totems in the corners and seats on the edges', () => {
  const g = R.layout(4, 1000, 800);
  assert.deepEqual(g.seats.map(s => s.side), ['bottom', 'left', 'top', 'right']);
  assert.deepEqual(g.rots, [45, 135, -135, -45]);
});

test('layout: 3 players, the far totem faces the top edge', () => {
  const g = R.layout(3, 1000, 800);
  assert.deepEqual(g.seats.map(s => s.side), ['bottom', 'left', 'right']);
  assert.equal(g.rots[1], 180);
});

test('layout: every seat sits on a screen edge for 3 to 8 players, both orientations', () => {
  for (const [W, H] of [[1180, 820], [390, 844]]) for (let n = 3; n <= 8; n++) {
    const g = R.layout(n, W, H);
    assert.equal(g.cells.length, n);
    assert.ok(g.seats.every(s => s.side), `${n}@${W}x${H}`);
    const area = g.cells.reduce((a, c) => a + c.w * c.h, 0);
    assert.ok(Math.abs(area - W * H) < 1, 'cells tile the screen');
  }
});
