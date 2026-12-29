// Node test suite for the physics, rules and AI: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { SHEET } from '../game/src/config.js';
import { launchStone, makeStone, restingDistance, shotName, simulateShot, stepStones } from '../game/src/physics.js';
import { deliveryOrder, enforceFreeGuardZone, lyingCount, nextHammer, scoreEnd, settleDeliveredStone, snapshotStones } from '../game/src/rules.js';
import { chooseShot, evaluatePosition } from '../game/src/ai.js';
import { DIFFICULTIES } from '../game/src/config.js';

function placed(team, x, y) {
  const stone = makeStone(team, x, y);
  stone.delivered = true;
  return stone;
}

test('a draw-weight stone stops at the button', () => {
  const { thrown } = simulateShot([], 0, 0, 6.35, 0);
  assert.ok(Math.abs(thrown.x - SHEET.houseX) < 1.2, `stopped at ${thrown.x}`);
  assert.ok(thrown.live);
});

test('curl bends the stone sideways, more as it slows', () => {
  const straight = simulateShot([], 0, 0, 6.35, 0).thrown;
  const curled = simulateShot([], 0, 0, 6.35, 1).thrown;
  assert.ok(Math.abs(straight.y) < 0.01);
  assert.ok(curled.y > 0.45, `curled only ${curled.y}`);
});

test('sweeping makes the stone run longer and straighter', () => {
  const plain = simulateShot([], 0, 0, 6.0, 1).thrown;
  const swept = simulateShot([], 0, 0, 6.0, 1, () => true).thrown;
  assert.ok(swept.x > plain.x + 1.5, `${swept.x} vs ${plain.x}`);
  assert.ok(Math.abs(swept.y) < Math.abs(plain.y));
});

test('a takeout removes the shot rock and the shooter stays', () => {
  const target = placed(1, SHEET.houseX, 0);
  const { stones, thrown } = simulateShot([target], 0, 0, 8.6, 0);
  const struck = stones.find((s) => s.id === target.id);
  assert.equal(struck.live, false);
  assert.ok(thrown.live);
});

test('a raise promotes the guard into the house', () => {
  const guard = placed(0, 18.6, 0);
  const { stones } = simulateShot([guard], 0, 0, 7.6, 0);
  const raised = stones.find((s) => s.id === guard.id);
  assert.ok(raised.x > 19.6, `guard only reached ${raised.x}`);
});

test('weight labels match resting distance', () => {
  assert.equal(shotName(5.4), 'Guard weight');
  assert.equal(shotName(6.35), 'Button weight');
  assert.equal(shotName(9.6), 'Peel weight');
  assert.ok(restingDistance(6.35) > 20 && restingDistance(6.35) < 23);
});

test('only the closest team scores, counting stones inside the best opponent', () => {
  const stones = [
    placed(0, 20.8, 0.2), placed(0, 21.5, -0.6), placed(0, 22.4, 0.9),
    placed(1, 21.9, 0.4), placed(1, 19.8, -1.2),
  ];
  const result = scoreEnd(stones);
  assert.equal(result.team, 0);
  assert.equal(result.points, 2);
  assert.deepEqual(lyingCount(stones), { team: 0, points: 2 });
});

test('a blank end scores nothing and keeps the hammer', () => {
  const stones = [placed(0, 17.5, 0), placed(1, 16.8, 1)];
  assert.deepEqual(scoreEnd(stones), { team: null, points: 0, shotStone: null });
  assert.equal(nextHammer(1, null), 1);
  assert.equal(nextHammer(1, 1), 0);
  assert.equal(nextHammer(1, 0), 1);
});

test('delivery order alternates and the hammer throws last', () => {
  const order = deliveryOrder(1);
  assert.equal(order.length, 16);
  assert.equal(order[0], 0);
  assert.equal(order[15], 1);
  assert.equal(order.filter((t) => t === 0).length, 8);
});

test('a stone short of the hog line is removed', () => {
  const stone = placed(0, 5.4, 0);
  const note = settleDeliveredStone(stone);
  assert.ok(note.includes('hog line'));
  assert.equal(stone.live, false);
  const touched = placed(0, 5.4, 0);
  touched.touched = true;
  assert.equal(settleDeliveredStone(touched), null);
  assert.equal(touched.live, true);
});

test('the free guard zone protects early guards', () => {
  const guard = placed(1, 17.4, 0.1);
  const shooter = placed(0, 17.4, 0.1);
  const stones = [guard, shooter];
  const before = snapshotStones(stones);
  guard.live = false; // knocked out by the delivery
  const note = enforceFreeGuardZone(stones, before, shooter, 3);
  assert.ok(note.includes('free guard zone'));
  assert.equal(guard.live, true);
  assert.equal(shooter.live, false);
  // From the fifth stone the same removal stands.
  guard.live = false;
  shooter.live = true;
  assert.equal(enforceFreeGuardZone(stones, before, shooter, 5), null);
  assert.equal(guard.live, false);
});

test('stones leaving the sheet are out of play', () => {
  const stone = makeStone(0, 20, 2.4);
  launchStone(stone, 0.25, 7, 0);
  for (let i = 0; i < 2400 && stone.moving; i++) stepStones([stone], 1 / 240, false);
  assert.equal(stone.live, false);
});

test('a guard moved but not removed stays in play under the free guard zone', () => {
  const guard = placed(1, 17.4, 0.1);
  const shooter = placed(0, 18.2, 0.1);
  const stones = [guard, shooter];
  const before = snapshotStones(stones);
  guard.x = 18.9; // tapped back, still live and still in the zone
  assert.equal(enforceFreeGuardZone(stones, before, shooter, 2), null);
  assert.equal(guard.live, true);
  assert.equal(shooter.live, true);
});

test('a stone exactly biting the house counts, one just outside does not', () => {
  const biting = placed(0, SHEET.houseX - SHEET.houseRadius - 0.1, 0);
  const outside = placed(1, SHEET.houseX - SHEET.houseRadius - 0.35, 0);
  const result = scoreEnd([biting, outside]);
  assert.equal(result.team, 0);
  assert.equal(result.points, 1);
});

test('the AI draws to an empty house and takes out a lying stone', () => {
  const draw = chooseShot([], 1, {
    stonesLeft: 8, hammerTeam: 1, difficulty: DIFFICULTIES.skip,
  }, () => 0.5);
  const drawn = simulateShot([], 1, draw.angle, draw.speed, draw.curl).thrown;
  assert.ok(Math.hypot(drawn.x - SHEET.houseX, drawn.y) < 1.5,
    `AI draw stopped at ${drawn.x}, ${drawn.y}`);

  const lying = [placed(0, SHEET.houseX, 0), placed(0, 21.6, 0.7)];
  const choice = chooseShot(lying, 1, {
    stonesLeft: 1, hammerTeam: 1, difficulty: DIFFICULTIES.skip,
  }, () => 0.5);
  const { stones } = simulateShot(lying, 1, choice.angle, choice.speed, choice.curl);
  assert.ok(evaluatePosition(stones, 1) > evaluatePosition(lying, 1),
    `plan ${choice.plan} did not improve the position`);
});
