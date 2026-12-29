// Aurora House Curling Club — match flow and the frame loop.
// Ember (you) against Glacier (the AI skip), two-player hot-seat, or
// practice ice. Eight stones each an end, hammer throws last, blank ends
// keep the hammer, tied matches go to an extra end.

import { DIFFICULTIES, PHYSICS, SHEET, STONES_PER_TEAM, TEAMS } from './config.js';
import { anyMoving, launchStone, makeStone, shotName, simulateShot, stepStones, stoneSpeed } from './physics.js';
import { deliveryOrder, enforceFreeGuardZone, lyingCount, nextHammer, scoreEnd, settleDeliveredStone, snapshotStones } from './rules.js';
import { chooseShot, readTheHouse } from './ai.js';
import { drawGame } from './render.js';
import { attachInput, clampAim } from './input.js';
import { RinkAudio } from './audio.js';
import { applyShotScene } from './shots.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const audio = new RinkAudio();

const state = {
  phase: 'title',
  mode: 'ai',
  difficulty: DIFFICULTIES.pro,
  end: 1,
  endsTotal: 6,
  totals: [0, 0],
  endScores: [[], []],
  hammer: 0,
  order: deliveryOrder(0),
  throwIndex: 0,
  currentTeam: 0,
  stones: [],
  deliveredStone: null,
  aim: { angle: 0, speed: 6.35, curl: 1, broomY: 0 },
  previewPath: null,
  previewDirty: true,
  sweeping: false,
  sweepHeld: false,
  aiSweep: false,
  trail: [],
  particles: [],
  banner: null,
  message: '',
  plan: '',
  camera: { cx: 19.3, scale: 92 },
  paused: false,
  frozen: false,
  settleAt: 0,
  aiAt: 0,
  beforeShot: [],
  practiceTeam: 0,
};

function isHumanTurn() {
  if (state.mode === 'practice' || state.mode === '2p') return true;
  return state.currentTeam === 0;
}

function stonesThrown(team) {
  return state.order.slice(0, state.throwIndex).filter((t) => t === team).length;
}

function startMatch() {
  state.mode = document.getElementById('mode-select').value;
  state.difficulty = DIFFICULTIES[document.getElementById('difficulty-select').value];
  state.endsTotal = Number(document.getElementById('ends-select').value);
  state.totals = [0, 0];
  state.endScores = [[], []];
  state.end = 1;
  state.hammer = 0;
  state.banner = null;
  document.getElementById('title-overlay').hidden = true;
  audio.ensureStarted();
  if (state.mode === 'practice') startPractice();
  else startEnd();
}

function startPractice() {
  state.stones = [];
  state.trail = [];
  state.practiceTeam = 0;
  state.message = 'Practice ice — C clears the sheet';
  setupPracticeThrow();
}

function setupPracticeThrow() {
  state.currentTeam = state.practiceTeam;
  state.deliveredStone = makeStone(state.currentTeam, SHEET.hackX, 0);
  state.stones.push(state.deliveredStone);
  resetAim();
  state.phase = 'aim';
  state.plan = `${TEAMS[state.currentTeam].name} practice stone`;
}

function startEnd() {
  state.stones = [];
  state.trail = [];
  state.particles = [];
  state.order = deliveryOrder(state.hammer);
  state.throwIndex = 0;
  setupThrow();
}

function resetAim() {
  state.aim = { angle: 0, speed: 6.35, curl: state.currentTeam === 0 ? 1 : -1, broomY: 0 };
  state.previewDirty = true;
}

function setupThrow() {
  state.currentTeam = state.order[state.throwIndex];
  state.deliveredStone = makeStone(state.currentTeam, SHEET.hackX, 0);
  state.stones.push(state.deliveredStone);
  resetAim();
  state.phase = 'aim';
  state.sweeping = false;
  const stonesLeft = STONES_PER_TEAM - stonesThrown(state.currentTeam);
  const suggestion = readTheHouse(state.stones, state.currentTeam, stonesLeft, state.hammer);
  state.plan = isHumanTurn()
    ? `Skip's call: ${suggestion}`
    : `${TEAMS[state.currentTeam].name} skip is reading the house…`;
  state.message = state.throwIndex === 15
    ? 'Last stone of the end — the hammer'
    : `${TEAMS[state.currentTeam].name} to throw, stone ${stonesThrown(state.currentTeam) + 1} of 8`;
  if (!isHumanTurn()) state.aiAt = performance.now() + state.difficulty.thinkMs;
}

function deliver() {
  if ((state.phase !== 'aim' && state.phase !== 'aiAim') || !state.deliveredStone) return;
  state.beforeShot = snapshotStones(state.stones);
  launchStone(state.deliveredStone, state.aim.angle, state.aim.speed, state.aim.curl);
  state.deliveredStone.swept = true;
  state.phase = 'sliding';
  state.trail = [];
  audio.ensureStarted();
  audio.release();
  state.message = `${shotName(state.aim.speed)} — ${state.aim.curl > 0 ? 'out-turn' : 'in-turn'}`;
}

function aiTakeShot(now) {
  const stonesLeft = STONES_PER_TEAM - stonesThrown(state.currentTeam);
  const choice = chooseShot(state.stones, state.currentTeam, {
    stonesLeft,
    hammerTeam: state.hammer,
    difficulty: state.difficulty,
  });
  state.aim = { angle: choice.angle, speed: choice.speed, curl: choice.curl, broomY: 0 };
  clampAim(state.aim);
  state.aiSweep = choice.sweep;
  state.plan = `${TEAMS[state.currentTeam].name} skip calls: ${choice.plan}`;
  state.previewDirty = true;
  state.aiAt = now + 650;
  state.phase = 'aiAim';
}

function settleShot(now) {
  const delivered = state.deliveredStone;
  const notes = [];
  const hogNote = settleDeliveredStone(delivered);
  if (hogNote) notes.push(hogNote);
  const guardNote = enforceFreeGuardZone(
    state.stones, state.beforeShot, delivered, state.throwIndex + 1);
  if (guardNote) notes.push(guardNote);
  const lying = lyingCount(state.stones);
  if (lying.team !== null) {
    notes.push(`${TEAMS[lying.team].name} lying ${lying.points}`);
  } else {
    notes.push('nothing counting yet');
  }
  state.message = notes.join(' · ');
  state.sweeping = false;
  audio.updateSlide(0, false);
  state.phase = 'settle';
  state.settleAt = now + 1500;
}

function finishEnd(now) {
  const result = scoreEnd(state.stones);
  state.endScores[0].push(result.team === 0 ? result.points : 0);
  state.endScores[1].push(result.team === 1 ? result.points : 0);
  if (result.team !== null) state.totals[result.team] += result.points;
  const next = nextHammer(state.hammer, result.team);
  state.banner = result.team === null
    ? { title: 'Blank end', detail: `${TEAMS[state.hammer].name} keeps the hammer` }
    : {
        title: `${TEAMS[result.team].name} scores ${result.points}`,
        detail: `End ${state.end} · Ember ${state.totals[0]} — ${state.totals[1]} Glacier · hammer to ${TEAMS[next].name}`,
      };
  state.hammer = next;
  audio.chime(result.points);
  state.phase = 'endSummary';
  state.settleAt = now + 3400;
}

function advanceAfterEnd() {
  state.banner = null;
  if (state.end >= state.endsTotal) {
    if (state.totals[0] === state.totals[1]) {
      state.endsTotal += 1;
      state.end += 1;
      state.message = 'Tied — an extra end decides it';
      startEnd();
      return;
    }
    const winner = state.totals[0] > state.totals[1] ? 0 : 1;
    state.phase = 'matchEnd';
    state.banner = {
      title: `${TEAMS[winner].name} wins ${state.totals[winner]} — ${state.totals[1 - winner]}`,
      detail: 'Good curling. New match whenever you are ready.',
    };
    state.plan = 'Match complete';
    return;
  }
  state.end += 1;
  startEnd();
}

function advanceAfterShot(now) {
  if (state.mode === 'practice') {
    state.practiceTeam = 1 - state.practiceTeam;
    if (state.stones.filter((s) => s.live).length >= 16) {
      state.stones = [];
      state.message = 'Sheet cleared — fresh practice stones';
    }
    setupPracticeThrow();
    return;
  }
  state.throwIndex += 1;
  if (state.throwIndex >= 16) finishEnd(now);
  else setupThrow();
}

function updateSliding(dt) {
  const delivered = state.deliveredStone;
  const humanSweep = state.sweepHeld || input.isDown('s');
  state.sweeping = delivered && delivered.live && delivered.moving && (
    isHumanTurn()
      ? humanSweep && delivered.x > SHEET.hogLineX - 1
      : state.aiSweep && delivered.x > 13 && delivered.x < 20.6 &&
        stoneSpeed(delivered) < 2.6
  );
  const events = [];
  const steps = Math.max(1, Math.round(dt / (1 / 240)));
  const subDt = (dt * PHYSICS.timeScale) / steps;
  for (let i = 0; i < steps; i++) stepStones(state.stones, subDt, state.sweeping, events);
  for (const event of events) {
    if (event.type === 'clack') {
      audio.clack(event.strength);
      spawnSpray(event.x, event.y, 10, '#ffffff');
    }
  }
  if (state.sweeping && delivered.live) {
    state.trail.push({ x: delivered.x + 0.35, y: delivered.y, alpha: 1 });
    if (state.trail.length > 220) state.trail.shift();
    spawnSpray(delivered.x + 0.4, delivered.y, 2, '#dff4ff');
    state.message = 'Sweep! Sweep! Hard!';
  }
  const fastest = Math.max(0, ...state.stones.filter((s) => s.live).map(stoneSpeed));
  audio.updateSlide(fastest, state.sweeping);
}

function spawnSpray(x, y, count, colour) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y,
      vx: (Math.random() - 0.2) * 1.4,
      vy: (Math.random() - 0.5) * 1.6,
      size: 1.2 + Math.random() * 2.2,
      alpha: 0.9,
      colour,
    });
  }
}

function updateParticles(dt) {
  for (const particle of state.particles) {
    particle.x += (particle.vx || 0) * dt;
    particle.y += (particle.vy || 0) * dt;
    particle.alpha -= dt * 1.6;
  }
  state.particles = state.particles.filter((p) => p.alpha > 0);
  for (const point of state.trail) point.alpha = Math.max(0.32, point.alpha - dt * 0.05);
}

function cameraTarget() {
  if (state.phase === 'title' || state.phase === 'endSummary' || state.phase === 'matchEnd') {
    return { cx: 19.4, scale: 94 };
  }
  if (state.phase === 'sliding' && state.deliveredStone) {
    const x = state.deliveredStone.x;
    const t = Math.max(0, Math.min(1, (x - 5) / 11));
    const smooth = t * t * (3 - 2 * t);
    return {
      cx: Math.max(10.8, Math.min(19.4, x + 1.6)),
      scale: 36 + smooth * 58,
    };
  }
  if (state.phase === 'settle') return { cx: 19.4, scale: 94 };
  return { cx: 10.8, scale: 36 };
}

function updateCamera(dt) {
  const target = cameraTarget();
  const blend = 1 - Math.exp(-dt * 2.6);
  state.camera.cx += (target.cx - state.camera.cx) * blend;
  state.camera.scale += (target.scale - state.camera.scale) * blend;
}

function refreshPreview() {
  if (!state.previewDirty || !state.deliveredStone) return;
  const others = state.stones.filter((s) => s !== state.deliveredStone);
  const { path } = simulateShot(
    others, state.currentTeam, state.aim.angle, state.aim.speed, state.aim.curl);
  state.previewPath = path;
  state.previewDirty = false;
}

// ---- HUD (side panel) ----

const el = (id) => document.getElementById(id);
let scoreboardSignature = '';

function updateHud() {
  const head = el('scoreboard-head');
  const body = el('scoreboard-body');
  const signature = JSON.stringify([state.endScores, state.totals, state.endsTotal, state.end]);
  if (signature !== scoreboardSignature) {
    scoreboardSignature = signature;
    let headHtml = '<th>Team</th>';
    for (let i = 1; i <= state.endsTotal; i++) headHtml += `<th>${i}</th>`;
    headHtml += '<th>Total</th>';
    head.innerHTML = headHtml;
    body.innerHTML = TEAMS.map((team, t) => {
      let row = `<td class="team-${team.id}">${team.name}</td>`;
      for (let i = 0; i < state.endsTotal; i++) {
        const value = state.endScores[t][i];
        row += `<td>${value === undefined ? '·' : value}</td>`;
      }
      row += `<td class="total">${state.totals[t]}</td>`;
      return `<tr>${row}</tr>`;
    }).join('');
  }
  el('hammer-line').textContent = state.mode === 'practice'
    ? 'Practice ice'
    : `🔨 Hammer: ${TEAMS[state.hammer].name} · End ${state.end} of ${state.endsTotal}`;
  const remaining = TEAMS.map((team, t) => {
    const thrown = state.mode === 'practice' ? 0 : stonesThrown(t) +
      (state.currentTeam === t && state.phase !== 'aim' && state.throwIndex < 16 ? 1 : 0);
    let dots = `<span class="team-${team.id}">${team.name} </span>`;
    for (let i = 0; i < STONES_PER_TEAM; i++) {
      dots += `<span class="${i < thrown ? 'spent' : ''} team-${team.id}">●</span>`;
    }
    return dots;
  });
  el('stones-remaining').innerHTML = remaining.join('<br>');
  el('turn-heading').textContent = state.phase === 'title'
    ? 'Tonight\'s match'
    : state.phase === 'endSummary'
      ? `End ${state.end} complete`
      : state.phase === 'matchEnd'
        ? 'Match complete'
        : `${TEAMS[state.currentTeam].name} to throw`;
  el('turn-heading').className = `team-${TEAMS[state.currentTeam].id}`;
  el('plan-line').textContent = state.plan || '';
  el('message-line').textContent = state.paused ? 'Paused — P to resume' : state.message;
  const weightT = (state.aim.speed - 3.4) / (10.2 - 3.4);
  el('weight-marker').style.left = `${weightT * 100}%`;
  el('weight-fill').style.width = `${weightT * 100}%`;
  el('weight-readout').textContent =
    `${shotName(state.aim.speed)} · ${state.aim.speed.toFixed(2)} m/s`;
  el('curl-arrow').textContent = state.aim.curl > 0 ? '↪' : '↩';
  el('curl-left-button').classList.toggle('active', state.aim.curl < 0);
  el('curl-right-button').classList.toggle('active', state.aim.curl > 0);
  el('deliver-button').disabled = !(state.phase === 'aim' && isHumanTurn());
  el('sweep-button').classList.toggle('sweeping', state.sweeping);
}

// ---- Input wiring ----

const input = attachInput(canvas, {
  onAimPointer(x, y) {
    if (state.phase !== 'aim' || !isHumanTurn()) return;
    state.aim.angle = (0.5 - y) * 0.13;
    clampAim(state.aim);
    state.previewDirty = true;
  },
  onPointerDown() {
    audio.ensureStarted();
    if (state.phase === 'sliding') state.sweepHeld = true;
  },
  onPointerUp() { state.sweepHeld = false; },
  onWeightWheel(deltaY) {
    if (state.phase !== 'aim' || !isHumanTurn()) return;
    state.aim.speed -= deltaY * 0.0022;
    clampAim(state.aim);
    state.previewDirty = true;
  },
  onKeyDown(key) {
    audio.ensureStarted();
    if (key === 'h') toggleHelp();
    if (key === 'm') toggleSound();
    if (key === 'p') state.paused = !state.paused;
    if (key === 'q' && state.phase === 'aim') { state.aim.curl = -1; state.previewDirty = true; }
    if (key === 'e' && state.phase === 'aim') { state.aim.curl = 1; state.previewDirty = true; }
    if (key === ' ' || key === 'enter') {
      if (state.phase === 'title') startMatch();
      else if (state.phase === 'aim' && isHumanTurn()) deliver();
      else if (state.phase === 'matchEnd') showTitle();
    }
    if (key === 'c' && state.mode === 'practice' && state.phase === 'aim') {
      state.stones = state.stones.filter((s) => s === state.deliveredStone);
      state.trail = [];
      state.message = 'Sheet cleared';
    }
  },
  onKeyUp() {},
});

function toggleHelp() {
  const help = el('help-overlay');
  help.hidden = !help.hidden;
}

function toggleSound() {
  audio.ensureStarted();
  const muted = audio.toggleMute();
  el('sound-button').textContent = muted ? 'Sound off' : 'Sound on';
}

function showTitle() {
  state.phase = 'title';
  state.banner = null;
  el('title-overlay').hidden = false;
}

el('start-button').addEventListener('click', startMatch);
el('new-match-button').addEventListener('click', showTitle);
el('help-button').addEventListener('click', toggleHelp);
el('help-close-button').addEventListener('click', toggleHelp);
el('sound-button').addEventListener('click', toggleSound);
el('deliver-button').addEventListener('click', () => { if (isHumanTurn()) deliver(); });
el('curl-left-button').addEventListener('click', () => {
  state.aim.curl = -1; state.previewDirty = true;
});
el('curl-right-button').addEventListener('click', () => {
  state.aim.curl = 1; state.previewDirty = true;
});
const sweepButton = el('sweep-button');
sweepButton.addEventListener('pointerdown', () => { state.sweepHeld = true; });
sweepButton.addEventListener('pointerup', () => { state.sweepHeld = false; });
sweepButton.addEventListener('pointerleave', () => { state.sweepHeld = false; });

// Title scene: a dressed house behind the menu, so the club feels alive.
function dressTitleScene() {
  state.stones = [];
  const spots = [
    [0, 20.72, 0.34], [1, 21.42, -0.52], [0, 21.95, 0.78],
    [1, 20.18, -1.05], [0, 17.6, 0.18], [1, 16.7, -0.85],
  ];
  for (const [team, x, y] of spots) {
    const stone = makeStone(team, x, y);
    stone.delivered = true;
    stone.angle = x;
    state.stones.push(stone);
  }
  state.totals = [0, 0];
  state.plan = 'Ember vs Glacier, tonight at Aurora House';
  state.message = 'Choose your match and take the ice';
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  el('title-overlay').hidden = true;
  applyShotScene(state, shot);
  state.frozen = params.get('live') !== '1';
  refreshPreview();
} else {
  dressTitleScene();
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!state.paused && !state.frozen) {
    if (state.phase === 'aim' && isHumanTurn()) {
      if (input.pollAim(state.aim, dt)) state.previewDirty = true;
    }
    if (state.phase === 'aim' && !isHumanTurn() && now >= state.aiAt) aiTakeShot(now);
    if (state.phase === 'aiAim' && now >= state.aiAt) deliver();
    if (state.phase === 'sliding') {
      updateSliding(dt);
      if (!anyMoving(state.stones)) settleShot(now);
    }
    if (state.phase === 'settle' && now >= state.settleAt) advanceAfterShot(now);
    if (state.phase === 'endSummary' && now >= state.settleAt) advanceAfterEnd();
    updateParticles(dt);
    updateCamera(dt);
    refreshPreview();
  }
  drawGame(ctx, state, now);
  updateHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
