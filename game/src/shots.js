// Deterministic screenshot scenes (?shot=cover|aim|house|score). Each one
// arranges a real game position through the same state the game itself uses,
// so screenshots are honest renders of the game's own code. The four scenes
// are four different moments of one match: the opening face-off, a mid-match
// draw being aimed, a sweeping sprint into the house, and the last stone
// of the final end with the score on the line.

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
  state.trail = [];
  state.particles = [];
  state.banner = null;

  if (name === 'cover') {
    // Opening face-off: End 1, fresh ice, Ember to throw the first stone
    // of the match with the whole sheet and the stands in frame.
    state.phase = 'aim';
    state.end = 1;
    state.endsTotal = 6;
    state.totals = [0, 0];
    state.endScores = [[], []];
    state.hammer = 1;
    state.currentTeam = 0;
    state.throwIndex = 0;
    state.stones = [];
    const delivered = placed(0, 0, 0, 0.3);
    delivered.delivered = false;
    state.stones.push(delivered);
    state.deliveredStone = delivered;
    state.aim = { angle: 0.004, speed: 6.35, curl: -1, broomY: 0.1 };
    state.camera = { cx: 10.8, scale: 36 };
    state.banner = {
      title: 'Ember vs Glacier',
      detail: 'End 1 of 6 · Glacier holds the hammer',
    };
    state.message = 'First stone of the night';
    state.plan = 'Draw to the button';
  } else if (name === 'aim') {
    // Mid-match: Ember aiming a draw around the centre guard, full sheet.
    state.phase = 'aim';
    state.end = 4;
    state.endsTotal = 6;
    state.totals = [5, 4];
    state.endScores = [[2, 0, 3], [0, 3, 1]];
    state.hammer = 1;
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
    // Sweeping sprint: Glacier's draw at full cry, brushes down, spray up,
    // brush trail shining behind it as it charges the house.
    state.phase = 'sliding';
    state.end = 5;
    state.endsTotal = 6;
    state.totals = [6, 6];
    state.endScores = [[2, 0, 3, 0], [0, 3, 1, 2]];
    state.hammer = 0;
    state.currentTeam = 1;
    state.throwIndex = 13;
    state.stones = houseStones();
    const delivered = placed(1, 18.6, -0.72, 1.1);
    delivered.vx = 3.1; delivered.vy = 0.26; delivered.moving = true;
    delivered.spin = 1; delivered.swept = true;
    state.stones.push(delivered);
    state.deliveredStone = delivered;
    state.sweeping = true;
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      state.trail.push({
        x: 11.8 + t * 6.7,
        y: -1.5 + Math.sin(t * 2.6) * 0.24 + t * 0.74,
        alpha: 0.2 + t * 0.8,
      });
    }
    for (let i = 0; i < 34; i++) {
      state.particles.push({
        x: 18.9 + (i % 8) * 0.1,
        y: -1.02 + (i % 6) * 0.14,
        vx: 0, vy: 0, size: 1.8 + (i % 3), alpha: 0.85, colour: '#ffffff',
      });
    }
    state.camera = { cx: 19.1, scale: 96 };
    state.message = 'Sweep! Sweep! Hard!';
    state.plan = 'Glacier draws around the guard';
  } else if (name === 'score') {
    // The decider: last stone of the final end, scores level, Ember lying
    // two with Glacier's hammer stone still to come — no, it has just
    // run the shot rock back and come up short. Ember takes the match.
    state.phase = 'endSummary';
    state.end = 6;
    state.endsTotal = 6;
    state.totals = [8, 6];
    state.endScores = [[2, 0, 3, 0, 1, 2], [0, 3, 1, 2, 0, 0]];
    state.hammer = 1;
    state.currentTeam = 0;
    state.throwIndex = 16;
    state.stones = houseStones();
    // Glacier's last stone ran the second shot out of the rings and rolled
    // through the back, leaving Ember counting two for the match.
    state.stones[1].x = 22.65;
    state.stones[1].y = -1.35;
    state.deliveredStone = null;
    state.camera = { cx: 19.6, scale: 98 };
    state.banner = {
      title: 'Ember wins 8 — 6',
      detail: 'Final end · Ember scores 2 with the match on the line',
    };
    state.message = 'Ember scores 2 — match to Ember';
    state.plan = 'Match complete';
  }
  return state;
}
