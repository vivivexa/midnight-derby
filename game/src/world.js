// MIDNIGHT DERBY — match state, ball physics, weather, and the actions a player can take
// with the ball: pass, shoot, tackle. Out-of-bounds is simplified for flow (documented in
// the README): sidelines bounce softly with a "PLAY ON" flash so moves never stall, while
// balls behind a goal reset as a goal kick or a corner to the attacking side.

import {
  BALL, FORMATION, GOAL, MATCH, PITCH, PUDDLES, PLAYER, WIND,
  angleBetween, clamp, distance, formatMatchClock, makeSeededRng,
} from './config.js';

export function createPlayer(team, slot, attackDir) {
  const spot = FORMATION[slot];
  return {
    id: `${team}-${slot}`,
    team,
    slot,
    role: spot.role,
    number: spot.number,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: attackDir > 0 ? 0 : Math.PI,
    stamina: 100,
    tackleCooldown: 0,
    stumble: 0,
    dive: 0, // keeper dive animation amount 0..1
    diveDir: 0,
    aiTimer: Math.random() * 0.4,
    targetX: 0,
    targetY: 0,
    sprinting: false,
  };
}

export function formationAnchor(player, attackDir) {
  const spot = FORMATION[player.slot];
  const fx = attackDir > 0 ? spot.fx : 1 - spot.fx;
  return {
    x: PITCH.left + fx * PITCH.width,
    y: PITCH.top + spot.fy * PITCH.height,
  };
}

export function createMatchState(seed = 1) {
  const state = {
    rng: makeSeededRng(seed),
    time: 0,
    phase: 'title', // title | kickoff | play | goal | halftime | fulltime
    phaseTimer: 0,
    half: 1,
    clock: 0, // real seconds played, 0..120
    scoreRed: 0,
    scoreBlue: 0,
    players: [],
    ball: { x: PITCH.cx, y: PITCH.cy, vx: 0, vy: 0, z: 0, vz: 0, owner: null, receiver: null, lastTouch: null, trail: [] },
    activeId: 'red-4',
    shotCharge: 0,
    charging: false,
    banner: '',
    bannerTimer: 0,
    playOnTimer: 0,
    wind: { active: false, strength: 0, angle: 0, timer: 3.5 },
    stats: { shotsRed: 0, shotsBlue: 0, possessionRed: 0, possessionBlue: 0 },
    events: [],
    crowdExcitement: 0,
    confetti: [],
    autoSwitchTimer: 0,
    lastScorer: null,
  };
  for (const team of ['red', 'blue']) {
    for (let slot = 0; slot < 5; slot += 1) state.players.push(createPlayer(team, slot, team === 'red' ? 1 : -1));
  }
  resetKickoff(state, 'red');
  state.phase = 'title';
  return state;
}

export function attackDirFor(state, team) {
  const firstHalf = state.half === 1;
  if (team === 'red') return firstHalf ? 1 : -1;
  return firstHalf ? -1 : 1;
}

export function goalXFor(state, team) {
  // The goal a team attacks.
  return attackDirFor(state, team) > 0 ? PITCH.right : PITCH.left;
}

export function ownGoalXFor(state, team) {
  return attackDirFor(state, team) > 0 ? PITCH.left : PITCH.right;
}

export function getPlayer(state, id) {
  return state.players.find((p) => p.id === id);
}

export function activePlayer(state) {
  return getPlayer(state, state.activeId);
}

export function logEvent(state, text) {
  state.events.push(text);
  if (state.events.length > 12) state.events.shift();
}

export function setBanner(state, text, seconds = 1.6) {
  state.banner = text;
  state.bannerTimer = seconds;
}

export function resetKickoff(state, possessionTeam) {
  for (const player of state.players) {
    const anchor = formationAnchor(player, attackDirFor(state, player.team));
    player.x = anchor.x;
    player.y = anchor.y;
    player.vx = 0;
    player.vy = 0;
    player.stumble = 0;
    player.dive = 0;
    player.facing = attackDirFor(state, player.team) > 0 ? 0 : Math.PI;
  }
  const taker = getPlayer(state, `${possessionTeam}-4`);
  taker.x = PITCH.cx - attackDirFor(state, possessionTeam) * 16;
  taker.y = PITCH.cy;
  state.ball.x = PITCH.cx;
  state.ball.y = PITCH.cy;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.owner = taker.id;
  state.ball.receiver = null;
  state.ball.lastTouch = possessionTeam;
  state.ball.trail = [];
  state.shotCharge = 0;
  state.charging = false;
  if (possessionTeam === 'red') state.activeId = taker.id;
  state.phase = 'kickoff';
  state.phaseTimer = MATCH.kickoffSeconds;
}

export function startMatch(state) {
  state.half = 1;
  state.clock = 0;
  state.scoreRed = 0;
  state.scoreBlue = 0;
  state.stats = { shotsRed: 0, shotsBlue: 0, possessionRed: 0, possessionBlue: 0 };
  state.events = [];
  for (const player of state.players) player.stamina = 100;
  resetKickoff(state, 'red');
  setBanner(state, 'KICK OFF', 1.4);
  logEvent(state, 'kickoff');
}

// ---- weather ---------------------------------------------------------------

export function updateWindGust(state, dt) {
  const wind = state.wind;
  wind.timer -= dt;
  if (wind.timer <= 0) {
    if (wind.active) {
      wind.active = false;
      wind.strength = 0;
      wind.timer = WIND.calmMin + state.rng() * (WIND.calmMax - WIND.calmMin);
    } else {
      wind.active = true;
      wind.strength = 0.45 + state.rng() * 0.55;
      // Gusts blow mostly across the pitch so shots bend visibly up or down.
      const base = state.rng() < 0.5 ? -Math.PI / 2 : Math.PI / 2;
      wind.angle = base + (state.rng() - 0.5) * 0.9;
      wind.timer = WIND.gustMin + state.rng() * (WIND.gustMax - WIND.gustMin);
    }
  }
}

export function puddleAt(x, y) {
  for (const puddle of PUDDLES) {
    const nx = (x - puddle.x) / puddle.rx;
    const ny = (y - puddle.y) / puddle.ry;
    if (nx * nx + ny * ny <= 1) return puddle;
  }
  return null;
}

export function applyPuddleSkid(state, dt) {
  const ball = state.ball;
  if (ball.owner || ball.z > 0.25) return;
  const puddle = puddleAt(ball.x, ball.y);
  if (!puddle) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 30) return;
  // The skid bends the ball toward the puddle's long axis while friction drops away.
  const bend = puddle.bend * dt * 1.6;
  const cos = Math.cos(bend);
  const sin = Math.sin(bend);
  const vx = ball.vx * cos - ball.vy * sin;
  const vy = ball.vx * sin + ball.vy * cos;
  ball.vx = vx;
  ball.vy = vy;
}

// ---- ball actions ----------------------------------------------------------

export function passBall(state, passer, aimX, aimY) {
  const mates = state.players.filter((p) => p.team === passer.team && p.id !== passer.id && p.slot !== 0);
  const aimAngle = angleBetween(passer.x, passer.y, aimX, aimY);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const angle = angleBetween(passer.x, passer.y, mate.x, mate.y);
    let diff = Math.abs(angle - aimAngle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    const dist = distance(passer.x, passer.y, mate.x, mate.y);
    const score = Math.cos(diff) * 2 - dist / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return false;
  // Lead the receiver a little so a pass travels into the run.
  const lead = 0.35;
  const tx = best.x + best.vx * lead;
  const ty = best.y + best.vy * lead;
  const dist = distance(state.ball.x, state.ball.y, tx, ty);
  const speed = clamp(BALL.passSpeed + dist * 0.55, 380, 760);
  const angle = angleBetween(state.ball.x, state.ball.y, tx, ty);
  state.ball.vx = Math.cos(angle) * speed;
  state.ball.vy = Math.sin(angle) * speed;
  state.ball.z = 0.02;
  state.ball.vz = 0;
  state.ball.owner = null;
  state.ball.receiver = best.id;
  state.ball.lastTouch = passer.team;
  passer.facing = angle;
  return true;
}

export function shootBall(state, shooter, aimX, aimY, power) {
  const angle = angleBetween(state.ball.x, state.ball.y, aimX, aimY);
  const speed = BALL.shotMinSpeed + (BALL.shotMaxSpeed - BALL.shotMinSpeed) * power;
  state.ball.vx = Math.cos(angle) * speed;
  state.ball.vy = Math.sin(angle) * speed;
  // A struck shot rises: z lifts the ball, which also lets the wind bend it.
  state.ball.z = 0.05;
  state.ball.vz = 1.1 + power * 2.4;
  state.ball.owner = null;
  state.ball.receiver = null;
  state.ball.lastTouch = shooter.team;
  shooter.facing = angle;
  if (shooter.team === 'red') state.stats.shotsRed += 1;
  else state.stats.shotsBlue += 1;
  return true;
}

export function tackleAttempt(state, tackler) {
  if (tackler.tackleCooldown > 0 || tackler.stumble > 0) return 'cooldown';
  tackler.tackleCooldown = PLAYER.tackleCooldown;
  const owner = state.ball.owner ? getPlayer(state, state.ball.owner) : null;
  if (owner && owner.team !== tackler.team) {
    const dist = distance(tackler.x, tackler.y, owner.x, owner.y);
    const reach = owner.sprinting ? PLAYER.tackleRange - 6 : PLAYER.tackleRange;
    if (dist <= reach) {
      state.ball.owner = tackler.id;
      state.ball.receiver = null;
      state.ball.lastTouch = tackler.team;
      owner.stumble = 0.3;
      if (tackler.team === 'red') state.activeId = tackler.id;
      logEvent(state, `tackle:${tackler.team}`);
      return 'won';
    }
  }
  // A mistimed lunge leaves the tackler stumbling while play runs past.
  tackler.stumble = PLAYER.stumbleSeconds;
  const lunge = angleBetween(tackler.x, tackler.y, state.ball.x, state.ball.y);
  tackler.vx += Math.cos(lunge) * 120;
  tackler.vy += Math.sin(lunge) * 120;
  return 'missed';
}

// ---- physics ---------------------------------------------------------------

function bounceOffPost(state, postX, postY) {
  const ball = state.ball;
  const dist = distance(ball.x, ball.y, postX, postY);
  const minDist = BALL.radius + GOAL.postRadius;
  if (dist >= minDist || dist === 0) return;
  const nx = (ball.x - postX) / dist;
  const ny = (ball.y - postY) / dist;
  ball.x = postX + nx * minDist;
  ball.y = postY + ny * minDist;
  const dot = ball.vx * nx + ball.vy * ny;
  ball.vx -= 1.8 * dot * nx;
  ball.vy -= 1.8 * dot * ny;
  ball.vx *= 0.82;
  ball.vy *= 0.82;
}

export function scoreGoal(state, scoringTeam) {
  if (scoringTeam === 'red') state.scoreRed += 1;
  else state.scoreBlue += 1;
  state.lastScorer = scoringTeam;
  state.phase = 'goal';
  state.phaseTimer = MATCH.goalCelebrationSeconds;
  state.ball.owner = null;
  state.ball.receiver = null;
  state.ball.vx *= 0.15;
  state.ball.vy *= 0.15;
  state.crowdExcitement = 1;
  spawnConfetti(state, scoringTeam);
  setBanner(state, 'GOAL!', MATCH.goalCelebrationSeconds);
  logEvent(state, `goal:${scoringTeam}:${state.scoreRed}-${state.scoreBlue}`);
}


export function spawnConfetti(state, team) {
  const colors = team === 'red' ? ['#d7263d', '#ffd166', '#ffffff'] : ['#2456d6', '#bfe3ff', '#ffffff'];
  for (let i = 0; i < 150; i += 1) {
    state.confetti.push({
      x: 80 + state.rng() * (VIEW_SPAN),
      y: 60 + state.rng() * 80,
      vx: (state.rng() - 0.5) * 60,
      vy: 40 + state.rng() * 90,
      size: 4.5 + state.rng() * 5,
      color: colors[i % colors.length],
      life: 1.8 + state.rng() * 1.2,
      spin: state.rng() * Math.PI,
    });
  }
}
const VIEW_SPAN = 1120;

function resetBehindGoal(state, defendingTeam, lastTouchTeam) {
  // Simplified restarts that keep the match readable: a goal kick when the attackers put
  // it behind, a corner placed for the attackers when a defender touched it last.
  const goalX = ownGoalXFor(state, defendingTeam);
  const dir = attackDirFor(state, defendingTeam);
  if (lastTouchTeam === defendingTeam) {
    const cornerY = state.ball.y < PITCH.cy ? PITCH.top + 14 : PITCH.bottom - 14;
    const cornerX = goalX - dir * 14;
    const taker = state.players
      .filter((p) => p.team !== defendingTeam && p.slot !== 0)
      .sort((a, b) => distance(a.x, a.y, cornerX, cornerY) - distance(b.x, b.y, cornerX, cornerY))[0];
    taker.x = cornerX;
    taker.y = cornerY;
    state.ball.x = cornerX;
    state.ball.y = cornerY;
    state.ball.owner = taker.id;
    setBanner(state, 'CORNER', 1.1);
    logEvent(state, 'corner');
  } else {
    const keeper = getPlayer(state, `${defendingTeam}-0`);
    state.ball.x = goalX + dir * 52;
    state.ball.y = PITCH.cy;
    state.ball.owner = keeper.id;
    setBanner(state, 'GOAL KICK', 1.1);
    logEvent(state, 'goalkick');
  }
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.receiver = null;
}

export function stepBallPhysics(state, dt) {
  const ball = state.ball;
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 18) ball.trail.shift();

  if (ball.owner) {
    const owner = getPlayer(state, ball.owner);
    const ahead = PLAYER.radius + BALL.radius + 3;
    const dribbleSpeed = Math.hypot(owner.vx, owner.vy);
    const knock = owner.sprinting && dribbleSpeed > 200 ? 7 : 0;
    ball.x = owner.x + Math.cos(owner.facing) * (ahead + knock);
    ball.y = owner.y + Math.sin(owner.facing) * (ahead + knock);
    ball.z = 0;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    return;
  }

  // Wind bends a rising ball hard and only nudges one rolling on the wet grass.
  if (state.wind.active) {
    const accel = ball.z > 0.15 ? WIND.ballCurveAccel : WIND.groundDriftAccel;
    ball.vx += Math.cos(state.wind.angle) * accel * state.wind.strength * dt;
    ball.vy += Math.sin(state.wind.angle) * accel * state.wind.strength * dt;
  }

  applyPuddleSkid(state, dt);
  const inPuddle = puddleAt(ball.x, ball.y) && ball.z <= 0.25;
  const friction = inPuddle ? BALL.puddleFriction : BALL.groundFriction;
  const damp = Math.exp(-friction * dt * (ball.z > 0.15 ? 0.25 : 1));
  ball.vx *= damp;
  ball.vy *= damp;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 6.5 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      ball.vx *= 0.86;
      ball.vy *= 0.86;
    }
  }

  // Posts at both ends.
  for (const gx of [PITCH.left, PITCH.right]) {
    bounceOffPost(state, gx, PITCH.cy - GOAL.mouthHalf);
    bounceOffPost(state, gx, PITCH.cy + GOAL.mouthHalf);
  }

  const inMouth = Math.abs(ball.y - PITCH.cy) < GOAL.mouthHalf - 2;
  // Goals: crossing a line inside the mouth and under the bar (z below 0.9).
  if (ball.x <= PITCH.left - 4 && inMouth && ball.z < 0.9) {
    scoreGoal(state, attackDirFor(state, 'red') < 0 ? 'red' : 'blue');
    ball.x = PITCH.left - GOAL.depth + 12;
    return;
  }
  if (ball.x >= PITCH.right + 4 && inMouth && ball.z < 0.9) {
    scoreGoal(state, attackDirFor(state, 'red') > 0 ? 'red' : 'blue');
    ball.x = PITCH.right + GOAL.depth - 12;
    return;
  }
  // Over the bar or behind the goal outside the mouth: simplified restart.
  if (ball.x < PITCH.left - 10 || ball.x > PITCH.right + 10) {
    const defendingTeam = ball.x < PITCH.left ? (attackDirFor(state, 'red') > 0 ? 'red' : 'blue') : (attackDirFor(state, 'red') > 0 ? 'blue' : 'red');
    resetBehindGoal(state, defendingTeam, ball.lastTouch);
    return;
  }
  // Sidelines: a soft bounce keeps the move alive; the HUD flashes PLAY ON.
  if (ball.y < PITCH.top + BALL.radius) {
    ball.y = PITCH.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.55;
    state.playOnTimer = 0.9;
  }
  if (ball.y > PITCH.bottom - BALL.radius) {
    ball.y = PITCH.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
    state.playOnTimer = 0.9;
  }

  // Gathering a loose ball: the intended receiver first, then anyone close and in control.
  const speed = Math.hypot(ball.vx, ball.vy);
  const candidates = state.players
    .filter((p) => p.stumble <= 0)
    .sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
  for (const player of candidates) {
    const dist = distance(player.x, player.y, ball.x, ball.y);
    const isReceiver = ball.receiver === player.id;
    const reach = isReceiver ? BALL.pickupRadius + 8 : BALL.pickupRadius;
    if (dist > reach) break;
    if (ball.z > 0.55) break; // too high to gather
    if (speed > BALL.interceptSpeed && !isReceiver) {
      // A fast ball deflects off the nearest body instead of sticking.
      ball.vx *= -0.25;
      ball.vy *= -0.25;
      ball.lastTouch = player.team;
      break;
    }
    ball.owner = player.id;
    ball.receiver = null;
    ball.lastTouch = player.team;
    ball.z = 0;
    ball.vz = 0;
    if (player.team === 'red' && player.slot !== 0) state.activeId = player.id;
    break;
  }
}

// ---- match clock and phases -------------------------------------------------

export function advanceMatchClock(state, dt) {
  if (state.phase === 'play' || state.phase === 'goal') state.clock += dt;
  if (state.ball.owner) {
    const owner = getPlayer(state, state.ball.owner);
    if (owner.team === 'red') state.stats.possessionRed += dt;
    else state.stats.possessionBlue += dt;
  }
  if (state.half === 1 && state.clock >= MATCH.halfSeconds && state.phase === 'play') {
    state.phase = 'halftime';
    state.phaseTimer = MATCH.halftimeSeconds;
    setBanner(state, 'HALF TIME', MATCH.halftimeSeconds);
    logEvent(state, 'halftime');
    return 'halftime';
  }
  if (state.half === 2 && state.clock >= MATCH.halfSeconds * 2 && (state.phase === 'play' || state.phase === 'goal')) {
    state.phase = 'fulltime';
    state.phaseTimer = 0;
    setBanner(state, 'FULL TIME', 999);
    logEvent(state, `fulltime:${state.scoreRed}-${state.scoreBlue}`);
    return 'fulltime';
  }
  return null;
}

export function finishPhase(state) {
  if (state.phase === 'kickoff') {
    state.phase = 'play';
    logEvent(state, 'play');
    return 'kickoff-whistle';
  }
  if (state.phase === 'goal') {
    const conceding = state.lastScorer === 'red' ? 'blue' : 'red';
    resetKickoff(state, conceding);
    logEvent(state, 'kickoff-after-goal');
    return null;
  }
  if (state.phase === 'halftime') {
    state.half = 2;
    resetKickoff(state, 'blue');
    setBanner(state, 'SECOND HALF', 1.4);
    logEvent(state, 'second-half');
    return 'kickoff-whistle';
  }
  return null;
}

export function matchResultText(state) {
  if (state.scoreRed > state.scoreBlue) return 'RED CITY WIN';
  if (state.scoreBlue > state.scoreRed) return 'BLUE ROVERS WIN';
  return 'DRAW';
}

export function possessionPercent(state) {
  const total = state.stats.possessionRed + state.stats.possessionBlue;
  if (total <= 0) return 50;
  return Math.round((state.stats.possessionRed / total) * 100);
}

export function clockText(state) {
  return formatMatchClock(state.clock);
}
