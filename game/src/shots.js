// Deterministic screenshot scenes (?shot=cover|aim|house|score). Each one
// arranges a real game position through the same state the game itself uses,
// so screenshots are honest renders of the game's own code.

import { makeStone } from './physics.js';

function placed(team, x, y, angle = 0.6) {
  const stone = makeStone(team, x, y);
  stone.delivered = true;
  stone.angle = angle;
  return stone;
}

// A house full of stones from both teams, mid-end, with a guard up front.
export function houseStones() {
  return [
    placed(0, 20.72, 0.34, 0.4),    // Ember shot rock, biting the button
    placed(1, 21.42, -0.52, 2.1),   // Glacier second shot
    placed(0, 21.95, 0.78, 1.2),
    placed(1, 20.18, -1.05, 2.8),
    placed(0, 22.35, -0.28, 0.9),
    placed(1, 19.55, 0.92, 1.7),
    placed(0, 17.6, 0.18, 2.4),     // centre guard
    placed(1, 16.7, -0.85, 0.2),    // corner guard
  ];
}

export function applyShotScene(state, name) {
  state.mode = 'ai';
  state.end = 4;
  state.endsTotal = 6;
  state.totals = [5, 4];
  state.endScores = [[2, 0, 3], [0, 3, 1]];
  state.hammer = 1;
  state.trail = [];
  state.particles = [];
  state.banner = null;

  if (name === 'cover') {
    // Mid-delivery, sweepers on it, brush trail shining, house in close-up.
    state.phase = 'sliding';
    state.currentTeam = 1;
    state.throwIndex = 11;
    state.stones = houseStones();
    const delivered = placed(1, 19.05, -0.62, 1.1);
    delivered.vx = 2.6; delivered.vy = 0.22; delivered.moving = true;
    delivered.spin = 1; delivered.swept = true;
    state.stones.push(delivered);
    state.deliveredStone = delivered;
    state.sweeping = true;
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      state.trail.push({
        x: 13.4 + t * 5.6,
        y: -1.28 + Math.sin(t * 2.4) * 0.22 + t * 0.62,
        alpha: 0.25 + t * 0.75,
      });
    }
    for (let i = 0; i < 26; i++) {
      state.particles.push({
        x: 19.3 + (i % 7) * 0.09,
        y: -0.85 + (i % 5) * 0.13,
        vx: 0, vy: 0, size: 1.6 + (i % 3), alpha: 0.75, colour: '#ffffff',
      });
    }
    state.camera = { cx: 19.3, scale: 92 };
    state.message = 'Sweep! Sweep! Hard!';
    state.plan = 'Glacier draws around the guard';
  } else if (name === 'aim') {
    state.phase = 'aim';
    state.currentTeam = 0;
    state.throwIndex = 8;
    state.stones = houseStones();
    const delivered = placed(0, 0, 0, 0.3);
    delivered.delivered = false;
    state.stones.push(delivered);
    state.deliveredStone = delivered;
    state.aim = { angle: 0.01, speed: 6.2, curl: -1, broomY: 0.21 };
    state.camera = { cx: 10.8, scale: 36 };
    state.message = 'Aim wide, let it curl back';
    state.plan = 'Draw around the centre guard';
  } else if (name === 'house') {
    state.phase = 'aim';
    state.currentTeam = 1;
    state.throwIndex = 13;
    state.stones = houseStones();
    const delivered = placed(1, 0, 0, 2.2);
    delivered.delivered = false;
    state.stones.push(delivered);
    state.deliveredStone = delivered;
    state.aim = { angle: 0, speed: 8.4, curl: 1, broomY: 0 };
    state.camera = { cx: 19.6, scale: 98 };
    state.message = 'Ember lying 1 — Glacier to throw';
    state.plan = 'Takeout weight on the shot rock';
  } else if (name === 'score') {
    state.phase = 'endSummary';
    state.currentTeam = 0;
    state.throwIndex = 16;
    state.end = 4;
    state.totals = [7, 4];
    state.endScores = [[2, 0, 3, 2], [0, 3, 1, 0]];
    state.hammer = 1;
    state.stones = houseStones();
    // Glacier's second shot was run back out of the rings on the last stone,
    // leaving Ember counting two.
    state.stones[1].x = 22.65;
    state.stones[1].y = -1.35;
    state.deliveredStone = null;
    state.camera = { cx: 19.6, scale: 98 };
    state.banner = { title: 'Ember scores 2', detail: 'End 4 · Ember 7 — 4 Glacier · hammer to Glacier' };
    state.message = 'Ember scores 2';
    state.plan = 'End complete';
  }
  return state;
}
