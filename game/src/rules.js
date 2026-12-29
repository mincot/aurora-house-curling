// Curling rules: who throws, what counts, who scores, who holds the hammer.
// Kept apart from rendering so every rule can be unit-tested in Node.

import { SHEET, STONE_RADIUS, STONES_PER_TEAM } from './config.js';

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.houseX, stone.y);
}

export function inHouse(stone) {
  return stone.live && distanceToButton(stone) - STONE_RADIUS <= SHEET.houseRadius;
}

// In the free guard zone: between hog line and tee line, outside the house.
export function inFreeGuardZone(stone) {
  return stone.live &&
    stone.x > SHEET.hogLineX &&
    stone.x < SHEET.houseX &&
    !inHouse(stone);
}

// Only the team with the closest stone scores, one point per stone of theirs
// closer to the button than the opponents' best. No stones in the house is a
// blank end.
export function scoreEnd(stones) {
  const counting = stones
    .filter(inHouse)
    .map((s) => ({ team: s.team, dist: distanceToButton(s) }))
    .sort((a, b) => a.dist - b.dist);
  if (counting.length === 0) return { team: null, points: 0, shotStone: null };
  const winner = counting[0].team;
  const bestOther = counting.find((c) => c.team !== winner);
  const limit = bestOther ? bestOther.dist : Infinity;
  const points = counting.filter((c) => c.team === winner && c.dist < limit).length;
  return { team: winner, points, shotStone: counting[0] };
}

// Who is lying shot right now, and how many they are counting — the live
// "lying 2" readout curlers actually play to.
export function lyingCount(stones) {
  const { team, points } = scoreEnd(stones);
  return { team, points };
}

// After a delivered stone comes to rest: a stone that never crossed the hog
// line (and touched nothing) is removed. Returns a note for the banner.
export function settleDeliveredStone(stone) {
  if (!stone.live) return 'through the house and out';
  if (!stone.touched && stone.x + STONE_RADIUS < SHEET.hogLineX) {
    stone.live = false;
    return 'short of the hog line — removed';
  }
  return null;
}

// Free guard zone: before the fifth stone of the end, an opponent's guard in
// the zone may not be removed from play. If it is, the guard is replaced and
// the delivered stone is taken off. `before` is a snapshot of {id,x,y,live}.
export function enforceFreeGuardZone(stones, before, delivered, stoneNumber) {
  if (stoneNumber >= 5) return null;
  for (const snap of before) {
    if (!snap.live || snap.team === delivered.team) continue;
    const now = stones.find((s) => s.id === snap.id);
    if (!now) continue;
    const wasGuard = snap.x > SHEET.hogLineX && snap.x < SHEET.houseX &&
      Math.hypot(snap.x - SHEET.houseX, snap.y) - STONE_RADIUS > SHEET.houseRadius;
    if (wasGuard && !now.live) {
      now.live = true;
      now.x = snap.x; now.y = snap.y;
      now.vx = 0; now.vy = 0; now.moving = false;
      delivered.live = false;
      delivered.moving = false;
      return 'free guard zone — guard replaced, shooter removed';
    }
  }
  return null;
}

export function snapshotStones(stones) {
  return stones.map((s) => ({ id: s.id, team: s.team, x: s.x, y: s.y, live: s.live }));
}

// Delivery order for an end: the team without the hammer throws first, then
// they alternate, so the hammer team throws the last stone.
export function deliveryOrder(hammerTeam) {
  const order = [];
  const first = 1 - hammerTeam;
  for (let i = 0; i < STONES_PER_TEAM; i++) order.push(first, hammerTeam);
  return order;
}

// Hammer for the next end: the team that did not score takes it; a blank end
// keeps the hammer where it was.
export function nextHammer(hammerTeam, scoredTeam) {
  if (scoredTeam === null) return hammerTeam;
  return 1 - scoredTeam;
}

export function matchWinner(totals, endsPlayed, endsTotal) {
  if (endsPlayed < endsTotal) return null;
  if (totals[0] === totals[1]) return null; // tied: an extra end decides it
  return totals[0] > totals[1] ? 0 : 1;
}
