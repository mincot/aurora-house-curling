// Rendering: the whole rink on one canvas — aurora-lit club hall, pebbled
// ice, the house, granite stones with coloured handles, sweepers and their
// brush trail, the aim guide and the on-ice score banner. The camera glides
// from the full sheet at delivery to a house close-up as the stone arrives.

import { SHEET, STONE_RADIUS, TEAMS } from './config.js';
import { shotName } from './physics.js';
import { lyingCount } from './rules.js';

export const SHEET_VIEW = { x: 18, y: 64, width: 924, height: 552 };

export function worldToScreen(camera, x, y) {
  return {
    x: SHEET_VIEW.x + SHEET_VIEW.width / 2 + (x - camera.cx) * camera.scale,
    y: SHEET_VIEW.y + SHEET_VIEW.height / 2 - y * camera.scale,
  };
}

// Deterministic pseudo-random from an integer seed, for ice pebble and
// granite speckle that must not shimmer between frames.
function seeded(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function drawGame(ctx, state, timeMs) {
  drawHall(ctx, timeMs);
  ctx.save();
  roundRect(ctx, SHEET_VIEW.x, SHEET_VIEW.y, SHEET_VIEW.width, SHEET_VIEW.height, 18);
  ctx.clip();
  drawIce(ctx, state);
  drawBrushTrail(ctx, state);
  if (state.phase === 'aim' || state.phase === 'aiAim') drawAimGuide(ctx, state);
  for (const stone of state.stones) {
    if (stone.live) drawStone(ctx, state, stone);
  }
  if (state.phase === 'aim') drawThrower(ctx, state);
  if (state.phase === 'sliding' && state.sweeping) drawSweepers(ctx, state, timeMs);
  drawParticles(ctx, state);
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,210,240,0.35)';
  ctx.lineWidth = 2;
  roundRect(ctx, SHEET_VIEW.x, SHEET_VIEW.y, SHEET_VIEW.width, SHEET_VIEW.height, 18);
  ctx.stroke();
  drawScoreBanner(ctx, state);
  drawMiniSheet(ctx, state);
  if (state.banner) drawCentreBanner(ctx, state);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The club hall around the sheet: deep northern night, aurora ribbons, and
// the faint neighbouring sheets every curling club has.
function drawHall(ctx, timeMs) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#0a1626');
  grad.addColorStop(0.55, '#0e2138');
  grad.addColorStop(1, '#081120');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 960, 720);
  const ribbons = [
    ['rgba(64,224,170,0.20)', 26, 0.9],
    ['rgba(84,160,255,0.16)', 52, 1.3],
    ['rgba(176,110,255,0.12)', 80, 1.7],
  ];
  for (const [colour, baseY, speed] of ribbons) {
    ctx.beginPath();
    for (let x = 0; x <= 960; x += 24) {
      const y = baseY + Math.sin(x / 190 + timeMs / 2600 * speed) * 13 +
        Math.sin(x / 67 + timeMs / 1700 * speed) * 4;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = colour;
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(220,240,255,0.85)';
  for (let i = 0; i < 90; i++) {
    const x = seeded(i * 3 + 1) * 960;
    const y = seeded(i * 7 + 2) * 120;
    ctx.globalAlpha = 0.25 + seeded(i) * 0.6;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
}

function drawIce(ctx, state) {
  const cam = state.camera;
  const topLeft = worldToScreen(cam, cam.cx - 30, SHEET.halfWidth + 2.4);
  const bottomRight = worldToScreen(cam, cam.cx + 30, -SHEET.halfWidth - 2.4);
  const ice = ctx.createLinearGradient(0, topLeft.y, 0, bottomRight.y);
  ice.addColorStop(0, '#dceef8');
  ice.addColorStop(0.5, '#f2f9fd');
  ice.addColorStop(1, '#d4e8f4');
  ctx.fillStyle = '#b9d2e4';
  ctx.fillRect(SHEET_VIEW.x, SHEET_VIEW.y, SHEET_VIEW.width, SHEET_VIEW.height);
  // Neighbouring sheets, ghosted above and below.
  for (const offset of [-1, 1]) {
    const cy = SHEET_VIEW.y + SHEET_VIEW.height / 2 + offset * (SHEET.halfWidth * 2 + 1.1) * cam.scale;
    ctx.fillStyle = 'rgba(226,240,250,0.55)';
    ctx.fillRect(SHEET_VIEW.x, cy - SHEET.halfWidth * cam.scale,
      SHEET_VIEW.width, SHEET.halfWidth * 2 * cam.scale);
    const house = worldToScreen(cam, SHEET.houseX, 0);
    if (house.x > SHEET_VIEW.x && house.x < SHEET_VIEW.x + SHEET_VIEW.width &&
        cy > SHEET_VIEW.y && cy < SHEET_VIEW.y + SHEET_VIEW.height) {
      ctx.beginPath();
      ctx.arc(house.x, cy, SHEET.houseRadius * cam.scale, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(120,170,215,0.35)';
      ctx.fill();
    }
  }
  ctx.fillStyle = ice;
  ctx.fillRect(SHEET_VIEW.x, topLeft.y + 2.4 * cam.scale * 0, SHEET_VIEW.width,
    (SHEET.halfWidth * 2) * cam.scale);
  const sheetTop = worldToScreen(cam, 0, SHEET.halfWidth).y;
  const sheetBottom = worldToScreen(cam, 0, -SHEET.halfWidth).y;
  ctx.fillStyle = ice;
  ctx.fillRect(SHEET_VIEW.x, sheetTop, SHEET_VIEW.width, sheetBottom - sheetTop);

  drawAuroraReflection(ctx, state, sheetTop, sheetBottom);
  drawPebble(ctx, state, sheetTop, sheetBottom);
  drawSheetLines(ctx, state);
  drawHouse(ctx, state);
  drawBoards(ctx, state, sheetTop, sheetBottom);
  drawStands(ctx, sheetTop, sheetBottom);
}

// Aurora light reflected in the ice: broad green-violet ribbons running
// the length of the sheet under floodlight pools, so the rink itself
// carries the Aurora House name, not just the sky above it.
function drawAuroraReflection(ctx, state, sheetTop, sheetBottom) {
  const cam = state.camera;
  ctx.save();
  ctx.beginPath();
  ctx.rect(SHEET_VIEW.x, sheetTop, SHEET_VIEW.width, sheetBottom - sheetTop);
  ctx.clip();
  const ribbons = [
    ['rgba(64,224,170,0.20)', 0.22, 0.16],
    ['rgba(84,160,255,0.17)', 0.52, 0.22],
    ['rgba(176,110,255,0.15)', 0.8, 0.15],
  ];
  for (const [colour, frac, widthFrac] of ribbons) {
    const cy = sheetTop + (sheetBottom - sheetTop) * frac;
    const half = (sheetBottom - sheetTop) * widthFrac;
    const grad = ctx.createLinearGradient(0, cy - half, 0, cy + half);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, colour);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    for (let x = SHEET_VIEW.x; x <= SHEET_VIEW.x + SHEET_VIEW.width; x += 32) {
      const wx = cam.cx + (x - SHEET_VIEW.x - SHEET_VIEW.width / 2) / cam.scale;
      const y = cy + Math.sin(wx / 3.1 + frac * 9) * half * 0.55;
      if (x === SHEET_VIEW.x) ctx.moveTo(x, y - half); else ctx.lineTo(x, y - half);
    }
    for (let x = SHEET_VIEW.x + SHEET_VIEW.width; x >= SHEET_VIEW.x; x -= 32) {
      const wx = cam.cx + (x - SHEET_VIEW.x - SHEET_VIEW.width / 2) / cam.scale;
      const y = cy + Math.sin(wx / 3.1 + frac * 9) * half * 0.55;
      ctx.lineTo(x, y + half);
    }
    ctx.closePath();
    ctx.fill();
  }
  // Floodlight pools: warm night-game light falling on the house end.
  for (const wx of [2, 10.5, SHEET.houseX]) {
    const p = worldToScreen(cam, wx, 0);
    if (p.x < SHEET_VIEW.x - 220 || p.x > SHEET_VIEW.x + SHEET_VIEW.width + 220) continue;
    const pool = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, cam.scale * 4.6);
    pool.addColorStop(0, 'rgba(255,236,190,0.20)');
    pool.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(p.x - cam.scale * 4.6, sheetTop, cam.scale * 9.2, sheetBottom - sheetTop);
  }
  ctx.restore();
}

// Spectators as a grandstand silhouette: dark heads and shoulders in
// tiered rows, picked out by warm stand lights, when the camera is wide.
function drawStands(ctx, sheetTop, sheetBottom) {
  const bands = [
    { from: SHEET_VIEW.y + 58, to: sheetTop - 34 },
    { from: sheetBottom + 34, to: SHEET_VIEW.y + SHEET_VIEW.height - 8 },
  ];
  for (const band of bands) {
    if (band.to - band.from < 42) continue;
    const grad = ctx.createLinearGradient(0, band.from, 0, band.to);
    grad.addColorStop(0, '#0a1c30');
    grad.addColorStop(1, '#122c49');
    ctx.fillStyle = grad;
    ctx.fillRect(SHEET_VIEW.x, band.from, SHEET_VIEW.width, band.to - band.from);
    // Stand lights along the fascia.
    for (let x = SHEET_VIEW.x + 30; x < SHEET_VIEW.x + SHEET_VIEW.width - 10; x += 86) {
      const glow = ctx.createRadialGradient(x, band.from + 7, 1, x, band.from + 7, 26);
      glow.addColorStop(0, 'rgba(255,217,138,0.85)');
      glow.addColorStop(1, 'rgba(255,217,138,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, band.from + 7, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe9b8';
      ctx.beginPath();
      ctx.arc(x, band.from + 7, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    const rows = 3;
    for (let row = 0; row < rows; row++) {
      const y = band.from + 30 + row * ((band.to - band.from - 34) / (rows - 1 || 1));
      const shade = ['#1d3d5c', '#17324e', '#10263e'][row];
      for (let x = SHEET_VIEW.x + 20 + row * 13; x < SHEET_VIEW.x + SHEET_VIEW.width - 12; x += 34) {
        const n = Math.round(x * 3 + y * 7);
        if (seeded(n) < 0.22) continue;
        const jx = x + (seeded(n + 1) - 0.5) * 8;
        // Shoulders, then head — one dark silhouette, rim-lit from above.
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.ellipse(jx, y + 7, 10.5, 7.5, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(jx, y - 2, 5.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,217,138,0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(jx, y - 2, 5.6, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        if (seeded(n + 3) > 0.82) {
          ctx.fillStyle = seeded(n + 4) > 0.5 ? 'rgba(255,138,112,0.8)' : 'rgba(99,179,236,0.8)';
          ctx.fillRect(jx - 6, y + 2.5, 12, 3);
        }
      }
    }
  }
}

function drawPebble(ctx, state, sheetTop, sheetBottom) {
  const cam = state.camera;
  ctx.fillStyle = 'rgba(140,180,210,0.35)';
  const step = Math.max(7, cam.scale * 0.24);
  const startX = SHEET_VIEW.x - ((cam.cx * cam.scale) % step);
  for (let x = startX; x < SHEET_VIEW.x + SHEET_VIEW.width; x += step) {
    for (let y = sheetTop + 4; y < sheetBottom; y += step) {
      const n = Math.round((x + cam.cx * cam.scale) * 3) * 131 + Math.round(y) * 17;
      const jx = (seeded(n) - 0.5) * step * 0.7;
      const jy = (seeded(n + 5) - 0.5) * step * 0.7;
      ctx.beginPath();
      ctx.arc(x + jx, y + jy, Math.max(0.8, cam.scale * 0.016), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Faint skate arcs from the warm-up.
  ctx.strokeStyle = 'rgba(150,190,220,0.28)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 7; i++) {
    const c = worldToScreen(cam, 4 + seeded(i * 11) * 18, (seeded(i * 13) - 0.5) * 4);
    ctx.beginPath();
    ctx.arc(c.x, c.y, (1.2 + seeded(i * 17) * 2.4) * cam.scale,
      seeded(i) * 3, seeded(i) * 3 + 1.1);
    ctx.stroke();
  }
}

function verticalLine(ctx, state, worldX, colour, width, dash = []) {
  const cam = state.camera;
  const top = worldToScreen(cam, worldX, SHEET.halfWidth);
  const bottom = worldToScreen(cam, worldX, -SHEET.halfWidth);
  if (top.x < SHEET_VIEW.x - 4 || top.x > SHEET_VIEW.x + SHEET_VIEW.width + 4) return;
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(bottom.x, bottom.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawSheetLines(ctx, state) {
  const cam = state.camera;
  // Side lines and centre line.
  for (const y of [SHEET.halfWidth, -SHEET.halfWidth]) {
    const a = worldToScreen(cam, cam.cx - 30, y);
    const b = worldToScreen(cam, cam.cx + 30, y);
    ctx.strokeStyle = '#2c5f8a';
    ctx.lineWidth = Math.max(2, cam.scale * 0.05);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  const ca = worldToScreen(cam, cam.cx - 30, 0);
  const cb = worldToScreen(cam, cam.cx + 30, 0);
  ctx.strokeStyle = 'rgba(44,95,138,0.45)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([9, 8]);
  ctx.beginPath(); ctx.moveTo(ca.x, ca.y); ctx.lineTo(cb.x, cb.y); ctx.stroke();
  ctx.setLineDash([]);
  verticalLine(ctx, state, SHEET.hogLineX, '#d23b2e', Math.max(3, cam.scale * 0.09));
  verticalLine(ctx, state, SHEET.houseX, 'rgba(44,95,138,0.7)', 2);
  verticalLine(ctx, state, SHEET.backLineX, '#2c5f8a', Math.max(2.5, cam.scale * 0.07));
  verticalLine(ctx, state, SHEET.hackX - 0.4, 'rgba(44,95,138,0.5)', 2);
  // The hack: two rubber footholds.
  for (const dy of [-0.32, 0.32]) {
    const p = worldToScreen(cam, SHEET.hackX - 0.55, dy);
    ctx.fillStyle = '#33414f';
    roundRect(ctx, p.x - cam.scale * 0.16, p.y - cam.scale * 0.09,
      cam.scale * 0.32, cam.scale * 0.18, 3);
    ctx.fill();
  }
  labelLine(ctx, state, SHEET.hogLineX, 'HOG LINE');
  labelLine(ctx, state, SHEET.backLineX, 'BACK LINE');
}

function labelLine(ctx, state, worldX, text) {
  const p = worldToScreen(state.camera, worldX, SHEET.halfWidth);
  if (p.x < SHEET_VIEW.x + 30 || p.x > SHEET_VIEW.x + SHEET_VIEW.width - 30) return;
  ctx.fillStyle = 'rgba(30,70,105,0.75)';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, p.x, p.y - 6);
}

function drawHouse(ctx, state) {
  const cam = state.camera;
  const centre = worldToScreen(cam, SHEET.houseX, 0);
  const rings = [
    [SHEET.ringRadii[0], '#1f6fb8'],
    [SHEET.ringRadii[1], '#f4fafd'],
    [SHEET.ringRadii[2], '#d23b2e'],
    [SHEET.ringRadii[3], '#f4fafd'],
  ];
  for (const [radius, colour] of rings) {
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, radius * cam.scale, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, Math.max(2.5, cam.scale * 0.035), 0, Math.PI * 2);
  ctx.fillStyle = '#173a56';
  ctx.fill();
  if (cam.scale > 55) {
    ctx.fillStyle = 'rgba(23,58,86,0.8)';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE HOUSE', centre.x, centre.y - SHEET.houseRadius * cam.scale - 10);
  }
}

function drawBoards(ctx, state, sheetTop, sheetBottom) {
  const sponsors = ['AURORA HOUSE', 'PEBBLE & PINE', 'NORTHLIGHT TEA', 'GRANITE & SONS'];
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < 4; i++) {
    const x = SHEET_VIEW.x + 130 + i * 235 - ((state.camera.cx - 10.8) * state.camera.scale * 0.35 % 235);
    for (const y of [sheetTop - 16, sheetBottom + 24]) {
      if (y < SHEET_VIEW.y + 62 || y > SHEET_VIEW.y + SHEET_VIEW.height - 6) continue;
      ctx.fillStyle = 'rgba(16,42,68,0.82)';
      roundRect(ctx, x - 92, y - 13, 184, 20, 5);
      ctx.fill();
      ctx.fillStyle = '#bfe0f5';
      ctx.fillText(sponsors[i], x, y + 2);
    }
  }
}

// The glossy swept path: where the brushes have polished the pebble flat.
function drawBrushTrail(ctx, state) {
  const trail = state.trail;
  if (trail.length < 2) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = worldToScreen(state.camera, trail[i - 1].x, trail[i - 1].y);
    const b = worldToScreen(state.camera, trail[i].x, trail[i].y);
    ctx.strokeStyle = `rgba(120,215,245,${0.34 * trail[i].alpha})`;
    ctx.lineWidth = Math.max(5, state.camera.scale * 0.34);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * trail[i].alpha})`;
    ctx.lineWidth = Math.max(2, state.camera.scale * 0.13);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function drawAimGuide(ctx, state) {
  const path = state.previewPath;
  if (!path || path.length < 2) return;
  const team = TEAMS[state.currentTeam];
  ctx.fillStyle = team.colour;
  for (let i = 2; i < path.length; i += 2) {
    const p = worldToScreen(state.camera, path[i].x, path[i].y);
    const fade = 1 - i / path.length;
    ctx.globalAlpha = 0.25 + fade * 0.65;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const rest = path[path.length - 1];
  const rp = worldToScreen(state.camera, rest.x, rest.y);
  ctx.strokeStyle = team.colour;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(rp.x, rp.y, STONE_RADIUS * state.camera.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Broom target: where the skip holds the brush.
  const broom = worldToScreen(state.camera, SHEET.houseX, state.aim.broomY);
  ctx.strokeStyle = '#173a56';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(broom.x, broom.y - 16);
  ctx.lineTo(broom.x, broom.y + 10);
  ctx.stroke();
  ctx.fillStyle = team.colour;
  roundRect(ctx, broom.x - 13, broom.y + 8, 26, 8, 3);
  ctx.fill();
}

export function drawStone(ctx, state, stone) {
  const cam = state.camera;
  const p = worldToScreen(cam, stone.x, stone.y);
  const r = Math.max(7, STONE_RADIUS * cam.scale);
  if (p.x < SHEET_VIEW.x - r || p.x > SHEET_VIEW.x + SHEET_VIEW.width + r) return;
  const team = TEAMS[stone.team];
  // Shadow, then the granite body with its running band.
  ctx.beginPath();
  ctx.ellipse(p.x + r * 0.14, p.y + r * 0.2, r * 0.96, r * 0.9, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,50,80,0.28)';
  ctx.fill();
  const granite = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.15, p.x, p.y, r);
  granite.addColorStop(0, '#9fb2c0');
  granite.addColorStop(0.62, '#5d7182');
  granite.addColorStop(1, '#33424f');
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = granite;
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,30,45,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  for (let i = 0; i < 14; i++) {
    const a = seeded(stone.id * 31 + i) * Math.PI * 2;
    const d = seeded(stone.id * 47 + i) * r * 0.78;
    ctx.fillStyle = i % 3 ? 'rgba(230,240,248,0.5)' : 'rgba(20,34,48,0.5)';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, Math.max(0.7, r * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
  // Coloured top plate and the handle, turned by the stone's rotation.
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.58, 0, Math.PI * 2);
  ctx.fillStyle = team.colour;
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  const hx = Math.cos(stone.angle) * r * 0.34;
  const hy = Math.sin(stone.angle) * r * 0.34;
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = Math.max(3, r * 0.2);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x - hx, p.y - hy);
  ctx.lineTo(p.x + hx, p.y + hy);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = team.light;
  ctx.fill();
  if (stone === state.deliveredStone && state.phase === 'sliding') {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 5 + Math.sin(performance.now() / 160) * 1.6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawFigure(ctx, x, y, scale, colour, lean = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.beginPath();
  ctx.ellipse(0, scale * 0.34, scale * 0.34, scale * 0.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -scale * 0.22, scale * 0.27, 0, Math.PI * 2);
  ctx.fillStyle = '#f0c8a8';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -scale * 0.3, scale * 0.28, Math.PI, Math.PI * 2);
  ctx.fillStyle = '#20384f';
  ctx.fill();
  ctx.restore();
}

function drawThrower(ctx, state) {
  const cam = state.camera;
  const stone = state.deliveredStone;
  if (!stone) return;
  const p = worldToScreen(cam, stone.x - 0.55, stone.y + 0.12);
  drawFigure(ctx, p.x, p.y, Math.max(16, cam.scale * 0.5), TEAMS[state.currentTeam].colour, 0.5);
}

function drawSweepers(ctx, state, timeMs) {
  const cam = state.camera;
  const stone = state.deliveredStone;
  if (!stone || !stone.live) return;
  const team = TEAMS[stone.team];
  // Speed streaks streaming off the stone while the brushes work.
  const sp = worldToScreen(cam, stone.x, stone.y);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const dy = (i - 2) * cam.scale * 0.17;
    const len = cam.scale * (0.9 + seeded(i * 7 + 3) * 0.9);
    ctx.lineWidth = 2.4 - Math.abs(i - 2) * 0.4;
    ctx.beginPath();
    ctx.moveTo(sp.x - cam.scale * 0.3, sp.y + dy);
    ctx.lineTo(sp.x - cam.scale * 0.3 - len, sp.y + dy * 1.25);
    ctx.stroke();
  }
  for (const side of [-1, 1]) {
    const p = worldToScreen(cam, stone.x + 0.48, stone.y + side * 0.62);
    const bob = Math.sin(timeMs / 60 + side) * 4.5;
    drawFigure(ctx, p.x, p.y + bob * 0.45, Math.max(21, cam.scale * 0.66), team.colour, side * 0.42);
    // The brush, scrubbing hard side to side in front of the stone.
    const brush = worldToScreen(cam, stone.x + 0.42, stone.y + side * 0.22);
    const scrub = Math.sin(timeMs / 38 + side * 2) * cam.scale * 0.17;
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(brush.x, brush.y + scrub);
    ctx.stroke();
    ctx.fillStyle = team.dark;
    roundRect(ctx, brush.x - 6, brush.y + scrub - cam.scale * 0.24, 13, cam.scale * 0.48, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    roundRect(ctx, brush.x - 6, brush.y + scrub - cam.scale * 0.24, 13, 4, 2);
    ctx.fill();
  }
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    const p = worldToScreen(state.camera, particle.x, particle.y);
    ctx.globalAlpha = Math.max(0, particle.alpha);
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// End, hammer and score, always on the ice where the judge can read them.
function drawScoreBanner(ctx, state) {
  const lying = lyingCount(state.stones);
  ctx.fillStyle = 'rgba(8,24,42,0.88)';
  roundRect(ctx, SHEET_VIEW.x + 10, SHEET_VIEW.y + 10, 606, 42, 10);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  const endText = state.mode === 'practice' ? 'PRACTICE ICE' :
    `END ${state.end} OF ${state.endsTotal}`;
  ctx.fillText(endText, SHEET_VIEW.x + 26, SHEET_VIEW.y + 37);
  ctx.fillStyle = TEAMS[0].light;
  ctx.fillText(`${TEAMS[0].name.toUpperCase()} ${state.totals[0]}`, SHEET_VIEW.x + 196, SHEET_VIEW.y + 37);
  ctx.fillStyle = '#9fc6e2';
  ctx.fillText('—', SHEET_VIEW.x + 322, SHEET_VIEW.y + 37);
  ctx.fillStyle = TEAMS[1].light;
  ctx.fillText(`${state.totals[1]} ${TEAMS[1].name.toUpperCase()}`, SHEET_VIEW.x + 344, SHEET_VIEW.y + 37);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd98a';
  const hammerText = state.mode === 'practice' ? '' :
    `HAMMER: ${TEAMS[state.hammer].name.toUpperCase()}`;
  ctx.fillText(hammerText, SHEET_VIEW.x + 448, SHEET_VIEW.y + 37);
  if (lying.team !== null && state.phase !== 'title') {
    ctx.fillStyle = 'rgba(8,24,42,0.95)';
    roundRect(ctx, SHEET_VIEW.x + 10, SHEET_VIEW.y + 58, 250, 30, 8);
    ctx.fill();
    ctx.fillStyle = TEAMS[lying.team].light;
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[lying.team].name} lying ${lying.points}`,
      SHEET_VIEW.x + 24, SHEET_VIEW.y + 78);
  }
  if (state.phase === 'aim') {
    ctx.fillStyle = 'rgba(8,24,42,0.82)';
    roundRect(ctx, SHEET_VIEW.x + SHEET_VIEW.width - 262, SHEET_VIEW.y + 10, 252, 42, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(shotName(state.aim.speed).toUpperCase(),
      SHEET_VIEW.x + SHEET_VIEW.width - 26, SHEET_VIEW.y + 37);
    ctx.textAlign = 'left';
  }
}

// A whole-sheet strip under the main view, so position is never lost when
// the camera is in close on the house.
function drawMiniSheet(ctx, state) {
  const x = SHEET_VIEW.x;
  const y = SHEET_VIEW.y + SHEET_VIEW.height + 14;
  const w = SHEET_VIEW.width;
  const h = 44;
  ctx.fillStyle = 'rgba(220,238,250,0.92)';
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  const mapX = (wx) => x + ((wx + 2.5) / 27) * w;
  const mapY = (wy) => y + h / 2 - (wy / (SHEET.halfWidth * 2)) * (h - 8);
  ctx.strokeStyle = '#d23b2e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(mapX(SHEET.hogLineX), y + 4); ctx.lineTo(mapX(SHEET.hogLineX), y + h - 4); ctx.stroke();
  for (const [radius, colour] of [[1.83, '#1f6fb8'], [1.22, '#ffffff'], [0.61, '#d23b2e']]) {
    ctx.beginPath();
    ctx.arc(mapX(SHEET.houseX), mapY(0), radius * 11, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  }
  for (const stone of state.stones) {
    if (!stone.live) continue;
    ctx.beginPath();
    ctx.arc(mapX(stone.x), mapY(stone.y), 4.6, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[stone.team].colour;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.fillStyle = '#173a56';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HACK', mapX(0) - 12, y + h - 5);
  ctx.fillText('HOUSE', mapX(SHEET.houseX) - 52, y + h - 5);
}

function drawCentreBanner(ctx, state) {
  const { title, detail } = state.banner;
  ctx.fillStyle = 'rgba(6,20,38,0.78)';
  roundRect(ctx, 250, 268, 460, detail ? 118 : 84, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,205,245,0.5)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 250, 268, 460, detail ? 118 : 84, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(title, 480, 322);
  if (detail) {
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillStyle = '#bfe0f5';
    ctx.fillText(detail, 480, 354);
  }
  ctx.textAlign = 'left';
}
