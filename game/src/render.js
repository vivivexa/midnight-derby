// MIDNIGHT DERBY — all drawing: the rain-soaked floodlit pitch, both crowd stands,
// players in readable kits, the rising ball, HUD (scoreboard, clock, stamina, shot meter,
// wind arrow), banners, title card, and the full-time result panel.

import {
  BALL, GOAL, KITS, PITCH, PUDDLES, PLAYER, VIEW_H, VIEW_W,
  clamp, makeSeededRng,
} from './config.js';
import { activePlayer, clockText, getPlayer, matchResultText, possessionPercent } from './world.js';

const crowdRng = makeSeededRng(77);
const CROWD_COLORS = ['#e8e3d8', '#c94f4f', '#4f6fc9', '#e0b34f', '#7fb069', '#b8b8d0', '#d98cb3', '#5bc0de'];
function buildCrowdStand(yTop, rows) {
  const dots = [];
  for (let row = 0; row < rows; row += 1) {
    for (let x = 26; x < VIEW_W - 20; x += 13) {
      dots.push({
        x: x + crowdRng() * 6,
        y: yTop + row * 11 + crowdRng() * 4,
        row,
        color: CROWD_COLORS[Math.floor(crowdRng() * CROWD_COLORS.length)],
        phase: crowdRng() * Math.PI * 2,
        flash: crowdRng(),
      });
    }
  }
  return dots;
}
const CROWD_TOP = buildCrowdStand(62, 6);
const CROWD_BOTTOM = buildCrowdStand(630, 5);

const rainRng = makeSeededRng(31);
const RAIN_DROPS = Array.from({ length: 170 }, () => ({
  x: rainRng() * VIEW_W,
  y: rainRng() * VIEW_H,
  speed: 520 + rainRng() * 320,
  length: 9 + rainRng() * 8,
}));

function drawNightSky(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  gradient.addColorStop(0, '#0a1226');
  gradient.addColorStop(0.5, '#0d1830');
  gradient.addColorStop(1, '#08101f');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawCrowdStand(ctx, dots, state, yTop, height) {
  ctx.fillStyle = '#131c33';
  ctx.fillRect(0, yTop - 6, VIEW_W, height);
  ctx.fillStyle = '#1a2745';
  ctx.fillRect(0, yTop - 6, VIEW_W, 4);
  const excitement = state.crowdExcitement;
  for (const dot of dots) {
    // A travelling wave rolls along the stand: jump height follows x and row, so
    // the whole terrace visibly surges instead of dots bouncing at random.
    const jump = excitement > 0.05
      ? Math.abs(Math.sin(state.time * 7 - dot.x * 0.018 + dot.row * 0.55 + dot.phase * 0.15)) * (4 + 9 * excitement)
      : Math.sin(state.time * 1.6 + dot.phase) * 0.8;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, 3.1 + excitement * 0.5, 0, Math.PI * 2);
    ctx.fill();
    // Camera flashes pop through the stand after a goal.
    if (excitement > 0.4 && Math.sin(state.time * 13 + dot.flash * 40) > 0.93) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - jump - 4, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawAdBoards(ctx) {
  const boards = ['MIDNIGHT DERBY', 'RAIN CITY FC', 'FLOODLIGHT', 'WET BOOTS CO', 'NIGHT LEAGUE'];
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < boards.length; i += 1) {
    const x = 120 + i * 212;
    ctx.fillStyle = i % 2 ? '#10203f' : '#7a1020';
    ctx.fillRect(x, PITCH.top - 17, 200, 15);
    ctx.fillStyle = '#e8eefc';
    ctx.fillText(boards[i], x + 100, PITCH.top - 5);
    ctx.fillStyle = i % 2 ? '#7a1020' : '#10203f';
    ctx.fillRect(x, PITCH.bottom + 2, 200, 15);
    ctx.fillStyle = '#e8eefc';
    ctx.fillText(boards[i], x + 100, PITCH.bottom + 14);
  }
}

function drawPitch(ctx, state) {
  // Mowing stripes in deep wet greens.
  const stripes = 12;
  const stripeW = PITCH.width / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 ? '#1c6b34' : '#175c2c';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.height);
  }
  // Apron around the lines.
  ctx.strokeStyle = 'rgba(10,40,20,0.9)';
  ctx.lineWidth = 10;
  ctx.strokeRect(PITCH.left - 8, PITCH.top - 8, PITCH.width + 16, PITCH.height + 16);

  // Standing water: pale-blue tint, a lighter core, a bright rim, and floodlight
  // sparkles so the skid zones read as water at a glance.
  const SPARKLES = [[-0.5, -0.2], [0.1, 0.25], [0.55, -0.3], [-0.15, -0.45], [0.35, 0.4], [-0.65, 0.3]];
  PUDDLES.forEach((puddle, puddleIndex) => {
    ctx.fillStyle = 'rgba(110,180,255,0.30)';
    ctx.beginPath();
    ctx.ellipse(puddle.x, puddle.y, puddle.rx, puddle.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(175,222,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(puddle.x, puddle.y, puddle.rx * 0.62, puddle.ry * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,230,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(puddle.x, puddle.y, puddle.rx, puddle.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(230,245,255,0.4)';
    ctx.lineWidth = 1.4;
    const shimmer = (state.time * 14) % 26;
    ctx.beginPath();
    ctx.ellipse(puddle.x, puddle.y, puddle.rx * 0.55, puddle.ry * 0.55, 0, shimmer / 10, shimmer / 10 + 2.2);
    ctx.stroke();
    SPARKLES.forEach(([ox, oy], sparkleIndex) => {
      const sx = puddle.x + ox * puddle.rx;
      const sy = puddle.y + oy * puddle.ry;
      const alpha = 0.35 + 0.5 * Math.abs(Math.sin(state.time * 3 + sparkleIndex * 1.7 + puddleIndex * 2.3));
      ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx - 3.4, sy);
      ctx.lineTo(sx + 3.4, sy);
      ctx.moveTo(sx, sy - 3.4);
      ctx.lineTo(sx, sy + 3.4);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.3, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  // Line markings.
  ctx.strokeStyle = 'rgba(245,250,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, PITCH.top);
  ctx.lineTo(PITCH.cx, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(245,250,255,0.92)';
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [-1, 1]) {
    const gx = side < 0 ? PITCH.left : PITCH.right;
    const boxX = side < 0 ? gx : gx - 112;
    ctx.strokeRect(boxX, PITCH.cy - 118, 112, 236);
    const sixX = side < 0 ? gx : gx - 46;
    ctx.strokeRect(sixX, PITCH.cy - 64, 46, 128);
    ctx.beginPath();
    ctx.arc(gx - side * 76, PITCH.cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const corners = [
    [PITCH.left, PITCH.top, 0, Math.PI / 2],
    [PITCH.right, PITCH.top, Math.PI / 2, Math.PI],
    [PITCH.left, PITCH.bottom, -Math.PI / 2, 0],
    [PITCH.right, PITCH.bottom, Math.PI, Math.PI * 1.5],
  ];
  for (const [cx, cy, start, end] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 13, start, end);
    ctx.stroke();
  }
}

function drawGoal(ctx, gx, side) {
  const top = PITCH.cy - GOAL.mouthHalf;
  const bottom = PITCH.cy + GOAL.mouthHalf;
  const netX = side < 0 ? gx - GOAL.depth : gx;
  ctx.fillStyle = 'rgba(220,235,255,0.16)';
  ctx.fillRect(netX, top, GOAL.depth, GOAL.mouthHalf * 2);
  ctx.strokeStyle = 'rgba(230,242,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(netX + (GOAL.depth / 4) * i, top);
    ctx.lineTo(netX + (GOAL.depth / 4) * i, bottom);
    ctx.stroke();
  }
  for (let i = 1; i < 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(netX, top + (GOAL.mouthHalf * 2 / 6) * i);
    ctx.lineTo(netX + GOAL.depth, top + (GOAL.mouthHalf * 2 / 6) * i);
    ctx.stroke();
  }
  ctx.strokeStyle = '#f5f9ff';
  ctx.lineWidth = 3.4;
  ctx.strokeRect(netX, top, GOAL.depth, GOAL.mouthHalf * 2);
  ctx.fillStyle = '#ffffff';
  for (const py of [top, bottom]) {
    ctx.beginPath();
    ctx.arc(gx, py, GOAL.postRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFloodlightCones(ctx) {
  const lamps = [
    { x: 70, y: 46, tx: 360, ty: 300 },
    { x: 1210, y: 46, tx: 920, ty: 300 },
    { x: 70, y: 674, tx: 360, ty: 450 },
    { x: 1210, y: 674, tx: 920, ty: 450 },
  ];
  for (const lamp of lamps) {
    const gradient = ctx.createRadialGradient(lamp.tx, lamp.ty, 10, lamp.tx, lamp.ty, 330);
    gradient.addColorStop(0, 'rgba(255,244,190,0.15)');
    gradient.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(lamp.x, lamp.y);
    ctx.lineTo(lamp.tx - 150, lamp.ty - 120);
    ctx.lineTo(lamp.tx + 150, lamp.ty + 120);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff6cf';
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,246,207,0.35)';
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, 11, 0, Math.PI * 2);
    ctx.fill();
  }
}

function kitFor(player) {
  if (player.slot === 0) return player.team === 'red' ? KITS.keeperRed : KITS.keeperBlue;
  return KITS[player.team];
}

function drawPlayer(ctx, state, player) {
  const kit = kitFor(player);
  // Rendered 12% larger than the physics radius so shirts and numbers stay
  // readable when the cover is shrunk to a thumbnail; collisions are unchanged.
  const R = PLAYER.radius * 1.12;
  const diveOffset = player.dive > 0 ? player.diveDir * 20 * player.dive : 0;
  const x = player.x;
  const y = player.y + diveOffset * 0.4;
  // Wet reflection and contact shadow under the floodlights.
  ctx.fillStyle = 'rgba(6,20,12,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + R + 4, R * 0.95, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190,220,255,0.13)';
  ctx.beginPath();
  ctx.ellipse(x, y + R + 9, R * 0.8, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  if (state.activeId === player.id && state.phase === 'play') {
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(x, y, R + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: shirt circle, trim sash, shorts arc, head dot, shirt number. A diving
  // keeper stretches toward the ball in his own kit colours, white gloves first.
  if (player.dive > 0.25) {
    const sideSign = x > PITCH.cx ? -1 : 1;
    const diveAngle = Math.atan2(player.diveDir * 0.75, sideSign);
    const bodyY = y + player.diveDir * 10;
    ctx.save();
    ctx.translate(x, bodyY);
    ctx.rotate(diveAngle);
    // Stretched torso in the keeper kit.
    ctx.fillStyle = kit.shirt;
    ctx.beginPath();
    ctx.ellipse(0, 0, R + 12, R - 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = kit.trim;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    // Dark shorts at the trailing end, head near the gloves.
    ctx.fillStyle = kit.shorts;
    ctx.beginPath();
    ctx.ellipse(-R - 4, 0, 8, R - 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = KITS[player.team].skin;
    ctx.beginPath();
    ctx.arc(R * 0.3, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    // Arms reaching for the shot, then two big white gloves with dark outlines.
    ctx.strokeStyle = kit.shirt;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(R * 0.6, -4);
    ctx.lineTo(R + 11, -6);
    ctx.moveTo(R * 0.6, 4);
    ctx.lineTo(R + 11, 6);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(R + 13, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#20242e';
    ctx.lineWidth = 1.6;
    for (const gloveY of [-6, 6]) {
      ctx.beginPath();
      ctx.arc(R + 13, gloveY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(10,14,22,0.45)';
    ctx.lineWidth = 2.5;
    ctx.strokeText(String(player.number), x, bodyY + 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(player.number), x, bodyY + 4);
  } else {
    ctx.fillStyle = kit.shirt;
    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = kit.trim;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y, R - 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = kit.trim;
    ctx.fillRect(x - R + 3, y - 1.6, R * 2 - 6, 3);
    ctx.fillStyle = kit.shorts;
    ctx.beginPath();
    ctx.arc(x, y, R - 3, Math.PI * 0.25, Math.PI * 0.75);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = KITS[player.team].skin;
    ctx.beginPath();
    ctx.arc(x, y - 3, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(10,14,22,0.45)';
    ctx.lineWidth = 2.5;
    ctx.strokeText(String(player.number), x, y + 9.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(player.number), x, y + 9.5);
    // A set keeper shows his gloves in front of the shirt.
    if (player.slot === 0) {
      const fx = Math.cos(player.facing);
      const fy = Math.sin(player.facing);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#20242e';
      ctx.lineWidth = 1.3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(x + fx * (R + 1) - fy * side * 6, y + fy * (R + 1) + fx * side * 6, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
  // Facing tick.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(player.facing) * (R - 2), y + Math.sin(player.facing) * (R - 2));
  ctx.lineTo(x + Math.cos(player.facing) * (R + 4), y + Math.sin(player.facing) * (R + 4));
  ctx.stroke();
  if (player.stumble > 0) {
    ctx.fillStyle = 'rgba(255,214,10,0.9)';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('!', x + 10, y - 10);
  }
  // Stamina sliver under the controlled player.
  if (state.activeId === player.id && state.phase === 'play') {
    ctx.fillStyle = 'rgba(8,14,26,0.75)';
    ctx.fillRect(x - 18, y + R + 8, 36, 5);
    ctx.fillStyle = player.stamina > 30 ? '#7fe07f' : '#ff5d5d';
    ctx.fillRect(x - 17, y + R + 9, 34 * (player.stamina / 100), 3);
  }
}

function drawBall(ctx, state) {
  const ball = state.ball;
  // Rendered 20% larger than the physics radius, with a white glow ring, so the
  // ball stays readable when the cover is shrunk to a thumbnail.
  const radius = (BALL.radius + ball.z * 11) * 1.2;
  const drawY = ball.y - ball.z * 20;
  // Trail reads at speed: bigger, denser, brighter dots.
  ball.trail.forEach((point, index) => {
    const alpha = 0.06 + (index / ball.trail.length) * 0.55;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y - point.z * 20, 6.5 + point.z * 8, 0, Math.PI * 2);
    ctx.fill();
  });
  // Ground shadow separates from the ball as the shot rises.
  ctx.fillStyle = 'rgba(5,18,10,0.45)';
  ctx.beginPath();
  ctx.ellipse(ball.x + ball.z * 14, ball.y + 7, radius * (1 - ball.z * 0.25) + 2, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Floodlight glow so the ball pops off the wet grass.
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius + 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#14181f';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Pentagon patches, rotating with travel, dark enough to read at thumbnail size.
  const spin = state.time * 3 + ball.x * 0.02;
  ctx.fillStyle = '#14181f';
  for (let i = 0; i < 5; i += 1) {
    const angle = spin + (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(angle) * radius * 0.55, drawY + Math.sin(angle) * radius * 0.55, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(ball.x - radius * 0.32, drawY - radius * 0.32, radius * 0.12, 0, Math.PI * 2);
  ctx.fill();
}

function drawRain(ctx, state) {
  const slant = state.wind.active ? Math.cos(state.wind.angle) * 0.55 * state.wind.strength : 0.12;
  ctx.strokeStyle = 'rgba(190,220,255,0.4)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (const drop of RAIN_DROPS) {
    const y = (drop.y + state.time * drop.speed) % VIEW_H;
    const x = (drop.x + state.time * drop.speed * slant * 0.4) % VIEW_W;
    ctx.moveTo(x, y);
    ctx.lineTo(x + drop.length * slant, y + drop.length);
  }
  ctx.stroke();
}

function drawConfetti(ctx, state) {
  for (const piece of state.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.spin + state.time * 4);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size * 0.6, -piece.size * 0.3, piece.size * 1.2, piece.size * 0.6);
    ctx.restore();
  }
}

function drawAimArrow(ctx, state, view) {
  const owner = state.ball.owner ? getPlayer(state, state.ball.owner) : null;
  const me = activePlayer(state);
  if (!me || state.phase !== 'play') return;
  if (owner && owner.id === me.id) {
    // Dashed aim line runs from the ball itself to the target, arrowhead last.
    const angle = Math.atan2(view.mouseY - state.ball.y, view.mouseX - state.ball.x);
    ctx.strokeStyle = 'rgba(255,214,10,0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(state.ball.x, state.ball.y);
    ctx.lineTo(view.mouseX, view.mouseY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,214,10,0.95)';
    ctx.beginPath();
    ctx.moveTo(view.mouseX + Math.cos(angle) * 10, view.mouseY + Math.sin(angle) * 10);
    ctx.lineTo(view.mouseX + Math.cos(angle + 2.5) * 9, view.mouseY + Math.sin(angle + 2.5) * 9);
    ctx.lineTo(view.mouseX + Math.cos(angle - 2.5) * 9, view.mouseY + Math.sin(angle - 2.5) * 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,10,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(view.mouseX, view.mouseY, 6, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function panel(ctx, x, y, w, h, radius = 10) {
  ctx.fillStyle = 'rgba(7,13,28,0.88)';
  ctx.strokeStyle = 'rgba(160,195,255,0.4)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

function drawHud(ctx, state) {
  // Scoreboard with clock, top centre. The half label sits under the score in
  // the middle, clear of both team names.
  panel(ctx, 435, 5, 410, 55);
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(clockText(state), 640, 20);
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.fillStyle = '#ff6b81';
  ctx.fillText('RED', 508, 43);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${state.scoreRed} - ${state.scoreBlue}`, 640, 43);
  ctx.fillStyle = '#7fb2ff';
  ctx.fillText('BLU', 772, 43);
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillStyle = '#c9d8f5';
  ctx.fillText(state.half === 1 ? '1ST HALF' : '2ND HALF', 640, 54);

  ctx.textAlign = 'left';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#e8eefc';
  ctx.fillText('MIDNIGHT DERBY', 16, 24);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#9db4dd';
  ctx.fillText('5v5 - rain - floodlights', 16, 40);

  // Wind indicator: arrow plus strength bars.
  panel(ctx, 1036, 6, 228, 48);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#c9d8f5';
  ctx.fillText(state.wind.active ? 'WIND GUST' : 'WIND CALM', 1050, 24);
  const cx = 1070;
  const cy = 40;
  const angle = state.wind.active ? state.wind.angle : -0.3;
  const len = state.wind.active ? 7 + state.wind.strength * 5 : 6;
  ctx.strokeStyle = state.wind.active ? '#ffd60a' : '#5f759e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(angle) * len, cy - Math.sin(angle) * len);
  ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
  ctx.stroke();
  ctx.fillStyle = ctx.strokeStyle;
  ctx.beginPath();
  ctx.arc(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len, 3.6, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i += 1) {
    const filled = state.wind.active && state.wind.strength * 4 > i;
    ctx.fillStyle = filled ? '#ffd60a' : '#33456b';
    ctx.fillRect(1112 + i * 34, 34, 28, 8);
  }

  // Stamina of the controlled player, bottom left.
  const me = activePlayer(state);
  panel(ctx, 14, VIEW_H - 34, 250, 26);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = '#c9d8f5';
  ctx.fillText(`STAMINA #${me ? me.number : 9}`, 24, VIEW_H - 17);
  ctx.fillStyle = '#26355a';
  ctx.fillRect(118, VIEW_H - 26, 134, 9);
  ctx.fillStyle = me && me.stamina > 30 ? '#7fe07f' : '#ff5d5d';
  ctx.fillRect(118, VIEW_H - 26, 134 * ((me ? me.stamina : 100) / 100), 9);

  // Shot meter while charging (and staged on the cover shot).
  if (state.charging || state.shotCharge > 0) {
    panel(ctx, 520, VIEW_H - 40, 240, 30);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = '#c9d8f5';
    ctx.fillText('SHOT', 532, VIEW_H - 20);
    ctx.fillStyle = '#26355a';
    ctx.fillRect(572, VIEW_H - 30, 176, 10);
    const power = clamp(state.shotCharge, 0, 1);
    ctx.fillStyle = power < 0.55 ? '#7fe07f' : power < 0.8 ? '#ffd60a' : '#ff5d5d';
    ctx.fillRect(572, VIEW_H - 30, 176 * power, 10);
  }

  if (state.playOnTimer > 0) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = '#ffd60a';
    ctx.fillText('PLAY ON', VIEW_W / 2, PITCH.top - 24);
  }

  // Controls strip.
  ctx.textAlign = 'right';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#9db4dd';
  ctx.fillText('WASD move - mouse aim - click pass - hold Space/right shoot - Shift sprint - E tackle - Q switch', VIEW_W - 14, VIEW_H - 14);

  // GOAL! keeps the big centre banner; every other event (kickoff, corner,
  // half time) is a small pill under the scoreboard so play stays uncovered.
  if (state.bannerTimer > 0 && state.banner) {
    ctx.textAlign = 'center';
    if (state.banner === 'GOAL!') {
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(7,13,28,0.55)';
      const w = ctx.measureText(state.banner).width + 70;
      ctx.beginPath();
      ctx.roundRect(VIEW_W / 2 - w / 2, PITCH.cy - 128, w, 84, 14);
      ctx.fill();
      ctx.fillStyle = '#ffd60a';
      ctx.fillText(state.banner, VIEW_W / 2, PITCH.cy - 64);
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${KITS.red.name} ${state.scoreRed} - ${state.scoreBlue} ${KITS.blue.name}`, VIEW_W / 2, PITCH.cy - 36);
    } else {
      ctx.font = 'bold 15px system-ui, sans-serif';
      const w = ctx.measureText(state.banner).width + 40;
      panel(ctx, VIEW_W / 2 - w / 2, 66, w, 26, 13);
      ctx.fillStyle = '#ffd60a';
      ctx.fillText(state.banner, VIEW_W / 2, 84);
    }
  }
}

function drawTitleCard(ctx) {
  panel(ctx, 330, 150, 620, 400, 16);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('MIDNIGHT DERBY', VIEW_W / 2, 230);
  ctx.fillStyle = '#e8eefc';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('a 5v5 soccer game under the floodlights', VIEW_W / 2, 262);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#c9d8f5';
  const lines = [
    'WASD / arrows - move        Mouse - aim passes and shots',
    'Click - pass to the teammate you aim at',
    'Hold Space or right mouse - charge a rising shot, release to strike',
    'Shift - sprint (watch stamina)     E / F / click - tackle',
    'Q - switch player. Two 60-second halves. Beat Blue Rovers.',
    'Standing water skids the ball. Gusts bend rising shots - check the wind arrow.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 306 + i * 27));
  ctx.fillStyle = '#7fe07f';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('Click or press Enter to kick off', VIEW_W / 2, 510);
}

function drawFulltimePanel(ctx, state) {
  panel(ctx, 370, 180, 540, 330, 16);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW_W / 2, 248);
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(matchResultText(state), VIEW_W / 2, 292);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(`${state.scoreRed} - ${state.scoreBlue}`, VIEW_W / 2, 358);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#c9d8f5';
  ctx.fillText(`Shots  RED ${state.stats.shotsRed} - ${state.stats.shotsBlue} BLU`, VIEW_W / 2, 402);
  ctx.fillText(`Possession  RED ${possessionPercent(state)}% - ${100 - possessionPercent(state)}% BLU`, VIEW_W / 2, 430);
  ctx.fillStyle = '#7fe07f';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Press R or click for a rematch', VIEW_W / 2, 478);
}

export function drawScene(ctx, state, view) {
  drawNightSky(ctx);
  drawCrowdStand(ctx, CROWD_TOP, state, 56, 76);
  drawCrowdStand(ctx, CROWD_BOTTOM, state, 624, 62);
  drawPitch(ctx, state);
  drawAdBoards(ctx);
  drawGoal(ctx, PITCH.left, -1);
  drawGoal(ctx, PITCH.right, 1);
  drawFloodlightCones(ctx);
  drawAimArrow(ctx, state, view);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, state, player);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  drawRain(ctx, state);
  drawHud(ctx, state);
  if (state.phase === 'title') drawTitleCard(ctx);
  if (state.phase === 'fulltime') drawFulltimePanel(ctx, state);
}
