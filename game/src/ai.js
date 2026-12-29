// The opposing skip. It reads the house, names a plan — draw, guard,
// freeze, raise or takeout — then searches angle, weight and turn by
// simulating each candidate on the real physics and keeping the best.
// Difficulty is execution error added to the chosen shot, never a dumber plan.

import { SHEET, SHOT } from './config.js';
import { simulateShot } from './physics.js';
import { distanceToButton, inHouse, lyingCount } from './rules.js';

// Value of a resting position for `team`: counting stones are gold, shot
// rock is silver, guards in front of your counters are worth keeping, and
// leaving the opponent lying several is heavily punished.
export function evaluatePosition(stones, team) {
  const lying = lyingCount(stones);
  let value = 0;
  if (lying.team === team) value += 3.2 + lying.points * 2.4;
  else if (lying.team !== null) value -= 3.2 + lying.points * 2.4;
  for (const stone of stones) {
    if (!stone.live) continue;
    const dist = distanceToButton(stone);
    if (inHouse(stone)) {
      value += (stone.team === team ? 1 : -1) * Math.max(0, 1.5 - dist * 0.55);
    } else if (stone.x > SHEET.hogLineX && stone.x < SHEET.houseX - 1.2 &&
               Math.abs(stone.y) < 1.1) {
      // A centre guard protects whatever sits behind it.
      const protects = stones.some((s) => s.live && s.team === stone.team &&
        inHouse(s) && Math.abs(s.y - stone.y) < 0.8);
      value += (stone.team === team ? 1 : -1) * (protects ? 0.85 : 0.3);
    }
  }
  return value;
}

export function readTheHouse(stones, team, stonesLeft, hammerTeam) {
  const lying = lyingCount(stones);
  const opponentShot = stones
    .filter((s) => s.live && s.team !== team && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  const lastStone = stonesLeft === 1;
  if (lastStone && hammerTeam === team && lying.team !== team) {
    return opponentShot ? 'takeout for the point' : 'draw for the point';
  }
  if (lying.team !== null && lying.team !== team && lying.points >= 2) {
    return 'takeout to cut them down';
  }
  if (lying.team === team && stonesLeft > 2) return 'guard the shot rock';
  if (opponentShot && distanceToButton(opponentShot) < 0.75 && stonesLeft <= 3) {
    return 'freeze to their shot rock';
  }
  if (opponentShot && stonesLeft <= 2) return 'takeout';
  return 'draw to the button';
}

// Search a grid of deliveries around the sensible weights for the plan, then
// refine once around the winner. Every candidate runs the true physics,
// collisions included, so raises and runbacks are found, not scripted.
export function chooseShot(stones, team, context, random = Math.random) {
  const { stonesLeft, hammerTeam, difficulty } = context;
  const plan = readTheHouse(stones, team, stonesLeft, hammerTeam);
  const weights = plan.includes('takeout') || plan.includes('cut')
    ? [7.4, 8.0, 8.6, 9.3]
    : plan.includes('guard')
      ? [5.2, 5.6, 6.0]
      : [5.9, 6.2, 6.45, 6.7, 7.0];
  let best = null;
  const tryShot = (angle, speed, curl) => {
    if (speed < SHOT.minSpeed || speed > SHOT.maxSpeed) return;
    if (Math.abs(angle) > SHOT.maxAimAngle) return;
    const { stones: result } = simulateShot(stones, team, angle, speed, curl);
    const value = evaluatePosition(result, team);
    if (!best || value > best.value) best = { angle, speed, curl, value };
  };
  for (const speed of weights) {
    for (let a = -8; a <= 8; a++) {
      tryShot(a * 0.0075, speed, 1);
      tryShot(a * 0.0075, speed, -1);
    }
  }
  // Refine around the winner at half-steps.
  const coarse = { ...best };
  for (const da of [-0.0038, 0, 0.0038]) {
    for (const ds of [-0.14, 0, 0.14]) {
      tryShot(coarse.angle + da, coarse.speed + ds, coarse.curl);
    }
  }
  // Execution error: a club skip misses by more than a championship skip.
  const gauss = () => (random() + random() + random() - 1.5) / 1.5;
  return {
    plan,
    angle: best.angle + gauss() * difficulty.angleNoise,
    speed: best.speed + gauss() * difficulty.speedNoise,
    curl: best.curl,
    sweep: plan.includes('draw') || plan.includes('freeze'),
  };
}
