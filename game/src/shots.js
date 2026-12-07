// MIDNIGHT DERBY — deterministic screenshot staging. ?shot=cover|attack|goal|end&seed=1
// arranges a frozen, reproducible scene for each dossier screenshot: a mid-match attack
// in the final third, a rising shot with a diving keeper, a goal celebration, and the
// full-time panel.

import { GOAL, PITCH } from './config.js';
import { getPlayer, resetKickoff, spawnConfetti } from './world.js';

function place(state, id, x, y, facing = 0) {
  const player = getPlayer(state, id);
  player.x = x;
  player.y = y;
  player.facing = facing;
  player.targetX = x;
  player.targetY = y;
  return player;
}

function stageCover(state) {
  // Mid-match attack, not a kickoff: second half, 63:12 on the clock (84.27 real
  // seconds of 120 map to 63:12 of 90), Red leading 2-1 and breaking into the right
  // final third. resetKickoff runs while half is still 1 so Red attacks right; the
  // half flips afterwards for the scoreboard label. The frame is frozen, so no AI
  // ever moves these shirts.
  resetKickoff(state, 'red');
  state.phase = 'play';
  state.half = 2;
  state.clock = 84.27;
  state.scoreRed = 2;
  state.scoreBlue = 1;
  state.time = 11.7;
  state.banner = '';
  state.bannerTimer = 0;
  state.wind = { active: true, strength: 0.8, angle: -Math.PI / 2 + 0.35, timer: 5 };
  state.shotCharge = 0.6;
  state.charging = true;
  state.crowdExcitement = 0.5;
  state.stats.shotsRed = 6;
  state.stats.shotsBlue = 4;
  // Red shape pushed up in support; Blue shape dropped goal-side, two shirts
  // pressing the carrier, keeper set on his line.
  place(state, 'red-0', 152, 376, 0).stamina = 88;
  place(state, 'red-1', 368, 306, 0.25).stamina = 76;
  place(state, 'red-2', 648, 242, 0.15).stamina = 72;
  place(state, 'red-3', 724, 472, -0.2).stamina = 68;
  const taker = place(state, 'red-4', 902, 352, 0.06);
  taker.stamina = 70;
  place(state, 'blue-0', 1132, 370, Math.PI).stamina = 90;
  place(state, 'blue-1', 968, 312, Math.PI + 0.3).stamina = 74;
  place(state, 'blue-4', 852, 424, Math.PI - 0.35).stamina = 71;
  place(state, 'blue-2', 824, 228, Math.PI).stamina = 77;
  place(state, 'blue-3', 832, 522, Math.PI).stamina = 73;
  // Ball at the carrier's feet, big in frame, with a short dribble trail behind it.
  state.ball.owner = 'red-4';
  state.ball.receiver = null;
  state.ball.x = taker.x + 31;
  state.ball.y = taker.y + 7;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.trail = [
    { x: taker.x - 34, y: taker.y + 2, z: 0 },
    { x: taker.x - 12, y: taker.y + 4, z: 0 },
    { x: taker.x + 10, y: taker.y + 6, z: 0 },
  ];
  state.activeId = 'red-4';
  return { mouseX: 1160, mouseY: 336 };
}

function stageAttack(state) {
  resetKickoff(state, 'red');
  state.phase = 'play';
  state.clock = 38;
  state.scoreRed = 1;
  state.scoreBlue = 0;
  state.time = 5.1;
  state.banner = '';
  state.bannerTimer = 0;
  state.wind = { active: true, strength: 0.7, angle: Math.PI / 2 - 0.25, timer: 4 };
  state.shotCharge = 0.82;
  state.charging = true;
  state.crowdExcitement = 0.35;
  place(state, 'red-4', 872, 332, 0.05);
  place(state, 'red-3', 815, 452, -0.2);
  place(state, 'red-2', 700, 250, 0.2);
  place(state, 'red-1', 430, 380, 0);
  place(state, 'red-0', 150, 376, 0);
  place(state, 'blue-1', 958, 438, Math.PI);
  place(state, 'blue-2', 845, 215, Math.PI);
  place(state, 'blue-3', 760, 540, Math.PI);
  place(state, 'blue-4', 640, 376, Math.PI);
  const keeper = place(state, 'blue-0', 1138, 352, Math.PI);
  keeper.dive = 1;
  keeper.diveDir = -1;
  state.ball.owner = null;
  state.ball.receiver = null;
  state.ball.x = 986;
  state.ball.y = 344;
  state.ball.vx = 720;
  state.ball.vy = -30;
  state.ball.z = 0.68;
  state.ball.vz = 0.7;
  state.ball.trail = [
    { x: 878, y: 354, z: 0.06 },
    { x: 898, y: 352, z: 0.16 },
    { x: 918, y: 350, z: 0.27 },
    { x: 938, y: 348, z: 0.38 },
    { x: 956, y: 346, z: 0.5 },
    { x: 972, y: 345, z: 0.6 },
  ];
  state.stats.shotsRed = 4;
  state.activeId = 'red-4';
  return { mouseX: 1162, mouseY: 360 };
}

function stageGoal(state) {
  resetKickoff(state, 'red');
  state.phase = 'goal';
  state.clock = 47;
  state.scoreRed = 2;
  state.scoreBlue = 0;
  state.time = 7.4;
  state.banner = 'GOAL!';
  state.bannerTimer = 99;
  state.wind = { active: false, strength: 0, angle: 0, timer: 6 };
  state.shotCharge = 0;
  state.charging = false;
  state.crowdExcitement = 1;
  place(state, 'red-4', 1046, 298, 0.4);
  place(state, 'red-3', 960, 470, -0.3);
  place(state, 'red-2', 760, 240, 0.2);
  place(state, 'red-1', 470, 380, 0);
  place(state, 'red-0', 150, 376, 0);
  place(state, 'blue-0', 1136, 430, Math.PI);
  place(state, 'blue-1', 980, 380, Math.PI);
  place(state, 'blue-2', 830, 220, Math.PI);
  place(state, 'blue-3', 780, 530, Math.PI);
  place(state, 'blue-4', 660, 376, Math.PI);
  state.ball.owner = null;
  state.ball.x = PITCH.right + GOAL.depth - 10;
  state.ball.y = PITCH.cy - 12;
  state.ball.z = 0.08;
  state.ball.trail = [
    { x: 1080, y: 360, z: 0.3 },
    { x: 1120, y: 362, z: 0.18 },
    { x: 1155, y: 364, z: 0.1 },
  ];
  state.confetti = [];
  spawnConfetti(state, 'red');
  // Scatter the confetti through the air for the frozen frame.
  state.confetti.forEach((piece, index) => {
    piece.y = 55 + ((index * 41) % 400);
    piece.x = 100 + ((index * 57) % 1080);
  });
  state.activeId = 'red-4';
  return { mouseX: 1046, mouseY: 298 };
}

function stageEnd(state) {
  resetKickoff(state, 'red');
  state.phase = 'fulltime';
  state.half = 2;
  state.clock = 120;
  state.scoreRed = 2;
  state.scoreBlue = 1;
  state.time = 9.2;
  state.banner = '';
  state.bannerTimer = 0;
  state.wind = { active: true, strength: 0.5, angle: Math.PI / 2 + 0.4, timer: 3 };
  state.shotCharge = 0;
  state.charging = false;
  state.crowdExcitement = 0.55;
  state.stats.shotsRed = 7;
  state.stats.shotsBlue = 5;
  state.stats.possessionRed = 64;
  state.stats.possessionBlue = 56;
  state.ball.owner = null;
  state.ball.x = PITCH.cx;
  state.ball.y = PITCH.cy;
  state.activeId = 'red-4';
  return { mouseX: PITCH.cx, mouseY: PITCH.cy };
}

export function parseShotRequest() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 1);
  return { shot, seed: Number.isFinite(seed) ? seed : 1 };
}

export function stageShot(state, shot) {
  if (shot === 'attack') return stageAttack(state);
  if (shot === 'goal') return stageGoal(state);
  if (shot === 'end') return stageEnd(state);
  return stageCover(state);
}
