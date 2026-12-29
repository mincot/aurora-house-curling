// Stone physics: sliding, curling, sweeping and stone-on-stone collisions.
// Pure functions over plain stone objects, so the same code drives the game,
// the aim preview, the AI's shot search and the Node test suite.

import { PHYSICS, SHEET, STONE_RADIUS } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x, y,
    vx: 0, vy: 0,
    spin: 0,          // -1 in-turn, +1 out-turn, decays as the stone slows
    angle: 0,         // handle rotation, for rendering
    moving: false,
    live: true,       // still in play on the sheet
    delivered: false, // has been thrown this end
    swept: false,     // sweepers are on it right now
    touched: false,   // has made contact with another stone this shot
  };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function launchStone(stone, angle, speed, curl) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = curl;
  stone.moving = true;
  stone.delivered = true;
  stone.touched = false;
}

// One fixed physics step. `sweeping` says the brush is down in front of the
// delivered stone: less friction, less curl, so the stone runs longer and
// straighter — sweeping visibly bends the line back toward the broom.
export function stepStones(stones, dt, sweeping, events = []) {
  for (const stone of stones) {
    if (!stone.live || !stone.moving) continue;
    const speed = stoneSpeed(stone);
    if (speed <= PHYSICS.stopSpeed) {
      stone.vx = 0; stone.vy = 0; stone.moving = false;
      continue;
    }
    const swept = sweeping && stone.swept;
    const friction = swept ? PHYSICS.sweptFriction : PHYSICS.friction;
    // Curl grows as the stone slows: the classic late break toward the button.
    const curlScale = Math.min(1.6, 3.2 / Math.max(speed, 1.2));
    const curl = stone.spin * PHYSICS.curlAccel * curlScale *
      (swept ? PHYSICS.sweptCurlFactor : 1);
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;
    // Sideways acceleration, perpendicular to travel, in the turn's direction.
    stone.vx += (-uy * curl - ux * friction) * dt;
    stone.vy += (ux * curl - uy * friction) * dt;
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * (0.9 + speed * 0.22);
    stone.spin *= Math.max(0, 1 - 0.055 * dt);
    if (stoneSpeed(stone) <= PHYSICS.stopSpeed) {
      stone.vx = 0; stone.vy = 0; stone.moving = false;
    }
  }
  resolveCollisions(stones, events);
  removeOutOfPlay(stones, events);
  return events;
}

// Equal-mass elastic collisions with a whisper of energy loss. The struck
// stone takes the line of centres; the shooter deflects — raise, tap-back
// and runback geometry all fall out of this one rule.
export function resolveCollisions(stones, events = []) {
  const live = stones.filter((s) => s.live);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i];
      const b = live[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_RADIUS * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = (rel * (1 + PHYSICS.restitution)) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = stoneSpeed(a) > PHYSICS.stopSpeed;
      b.moving = stoneSpeed(b) > PHYSICS.stopSpeed;
      a.touched = true; b.touched = true;
      // A struck stone picks up a little of the shooter's turn.
      b.spin += a.spin * 0.25;
      a.spin *= 0.7;
      events.push({ type: 'clack', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: rel });
    }
  }
  return events;
}

// Stones that leave the sheet sideways or run through the back line are out.
export function removeOutOfPlay(stones, events = []) {
  for (const stone of stones) {
    if (!stone.live) continue;
    const sideOut = Math.abs(stone.y) - STONE_RADIUS > SHEET.halfWidth;
    const backOut = stone.x - STONE_RADIUS > SHEET.backLineX;
    if (sideOut || backOut) {
      stone.live = false;
      stone.moving = false;
      stone.vx = 0; stone.vy = 0;
      events.push({ type: 'out', stone });
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => s.live && s.moving);
}

// Simulate a hypothetical delivery on cloned stones; used by the aim preview
// and by the AI. Returns the resting stones plus the delivered stone's path.
export function simulateShot(stones, team, angle, speed, curl, sweepPlan = null) {
  const clones = stones.filter((s) => s.live).map((s) => ({ ...s, moving: false, vx: 0, vy: 0 }));
  const thrown = makeStone(team, SHEET.hackX, 0);
  launchStone(thrown, angle, speed, curl);
  thrown.swept = true;
  clones.push(thrown);
  const path = [{ x: thrown.x, y: thrown.y }];
  const dt = 1 / 120;
  for (let step = 0; step < 120 * 16 && anyMoving(clones); step++) {
    const sweeping = sweepPlan ? sweepPlan(thrown, step * dt) : false;
    stepStones(clones, dt, sweeping);
    if (step % 6 === 0) path.push({ x: thrown.x, y: thrown.y });
  }
  path.push({ x: thrown.x, y: thrown.y });
  return { stones: clones, thrown, path };
}

// Where an untouched stone of this weight stops, for the weight meter's
// honest labels: guard, draw, hack weight, takeout, peel.
export function restingDistance(speed) {
  return (speed * speed) / (2 * PHYSICS.friction);
}

export function shotName(speed) {
  const rest = restingDistance(speed);
  if (rest < SHEET.houseX - 2.8) return 'Guard weight';
  if (rest < SHEET.houseX - 1.4) return 'Draw weight';
  if (rest < SHEET.houseX + 1.6) return 'Button weight';
  if (rest < SHEET.houseX + 5.5) return 'Hack weight';
  if (rest < SHEET.houseX + 11) return 'Takeout weight';
  return 'Peel weight';
}
