// MIDNIGHT DERBY — team AI: support runs and formation shape for teammates, pressing and
// marking for defenders, a ball-carrying brain for Blue Rovers, and keepers who track the
// ball and dive at shots. Movement writes a target point; world physics moves the body.

import { BALL, GOAL, PITCH, PLAYER, angleBetween, clamp, distance } from './config.js';
import {
  attackDirFor, formationAnchor, getPlayer, goalXFor, ownGoalXFor,
  passBall, shootBall, tackleAttempt,
} from './world.js';

function moveToward(player, tx, ty, speedScale = 1) {
  player.targetX = tx;
  player.targetY = ty;
  player.speedScale = speedScale;
}

function slideAnchor(state, player) {
  // The whole shape slides toward the ball so the team stays connected.
  const anchor = formationAnchor(player, attackDirFor(state, player.team));
  const slideX = (state.ball.x - PITCH.cx) * 0.16;
  const slideY = (state.ball.y - PITCH.cy) * 0.10;
  return {
    x: clamp(anchor.x + slideX, PITCH.left + 24, PITCH.right - 24),
    y: clamp(anchor.y + slideY, PITCH.top + 24, PITCH.bottom - 24),
  };
}

function nearestOutfield(state, team, x, y, excludeId = null) {
  let best = null;
  let bestDist = Infinity;
  for (const player of state.players) {
    if (player.team !== team || player.slot === 0 || player.id === excludeId) continue;
    const dist = distance(player.x, player.y, x, y);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return best;
}

function supportRunTarget(state, player) {
  // One teammate runs into open grass ahead of the ball; the rest hold the shape.
  const dir = attackDirFor(state, player.team);
  const aheadX = clamp(state.ball.x + dir * 150, PITCH.left + 40, PITCH.right - 40);
  const laneY = player.slot === 2 ? PITCH.top + 110 : player.slot === 3 ? PITCH.bottom - 110 : PITCH.cy;
  return { x: aheadX, y: laneY + (state.ball.y - PITCH.cy) * 0.25 };
}

function updateOffBallTeammates(state, team, controlledId) {
  const owner = state.ball.owner ? getPlayer(state, state.ball.owner) : null;
  const weHaveBall = owner && owner.team === team;
  const runner = weHaveBall ? nearestOutfield(state, team, state.ball.x + attackDirFor(state, team) * 160, PITCH.cy, owner.id) : null;
  for (const player of state.players) {
    if (player.team !== team || player.slot === 0 || player.id === controlledId) continue;
    if (owner && player.id === owner.id) continue;
    if (weHaveBall) {
      if (runner && player.id === runner.id && player.slot >= 2) {
        const target = supportRunTarget(state, player);
        moveToward(player, target.x, target.y, 1.05);
      } else {
        const anchor = slideAnchor(state, player);
        moveToward(player, anchor.x, anchor.y, 0.8);
      }
    } else if (owner && owner.team !== team) {
      // Defending: the nearest presses the carrier, the next goalside man marks the pass.
      const presser = nearestOutfield(state, team, owner.x, owner.y);
      if (presser && player.id === presser.id && player.id !== controlledId) {
        moveToward(player, owner.x, owner.y, 1.02);
        player.aiTimer -= 1 / 60;
        if (player.aiTimer <= 0) {
          player.aiTimer = 0.5 + state.rng() * 0.5;
          const dist = distance(player.x, player.y, owner.x, owner.y);
          // AI tackles are timed, not automatic: a sprinting carrier is harder to rob.
          const chance = owner.sprinting ? 0.3 : 0.55;
          if (dist <= PLAYER.tackleRange + 4 && state.rng() < chance) tackleAttempt(state, player);
        }
      } else {
        const anchor = slideAnchor(state, player);
        const ownGoal = ownGoalXFor(state, team);
        moveToward(player, (anchor.x + ownGoal) / 2 + (anchor.x - ownGoal) * 0.18, anchor.y, 0.85);
      }
    } else {
      // Loose ball: the nearest chases, everyone else recovers shape.
      const chaser = nearestOutfield(state, team, state.ball.x, state.ball.y);
      if (chaser && player.id === chaser.id) moveToward(player, state.ball.x, state.ball.y, 1.05);
      else {
        const anchor = slideAnchor(state, player);
        moveToward(player, anchor.x, anchor.y, 0.8);
      }
    }
  }
}

function updateBlueBallCarrier(state, carrier, dt) {
  const goalX = goalXFor(state, 'blue');
  const dir = attackDirFor(state, 'blue');
  const distToGoal = Math.abs(goalX - carrier.x);
  const nearestRed = nearestOutfield(state, 'red', carrier.x, carrier.y);
  const pressure = nearestRed ? distance(nearestRed.x, nearestRed.y, carrier.x, carrier.y) : 999;

  carrier.aiTimer -= dt;
  // Shoot when the goal is in range and the lane is not crowded.
  if (distToGoal < 300 && Math.abs(carrier.y - PITCH.cy) < 190) {
    const aimY = PITCH.cy + (state.rng() - 0.5) * GOAL.mouthHalf * 1.5;
    const power = clamp(0.45 + (300 - distToGoal) / 420, 0.4, 0.95);
    shootBall(state, carrier, goalX, aimY, power);
    return 'shoot';
  }
  // Pass out of pressure, or switch the play when the lane ahead is blocked.
  if (carrier.aiTimer <= 0 && (pressure < 90 || state.rng() < 0.3)) {
    carrier.aiTimer = 0.9 + state.rng() * 0.8;
    const mate = state.players
      .filter((p) => p.team === 'blue' && p.slot !== 0 && p.id !== carrier.id)
      .sort((a, b) => (dir * b.x) - (dir * a.x))[0];
    if (mate && passBall(state, carrier, mate.x, mate.y)) return 'pass';
  }
  // Dribble: drive at goal, veering away from the nearest red shirt.
  let targetY = PITCH.cy + (carrier.y - PITCH.cy) * 0.4;
  if (nearestRed && pressure < 110) targetY += carrier.y < nearestRed.y ? -120 : 120;
  targetY = clamp(targetY, PITCH.top + 40, PITCH.bottom - 40);
  moveToward(carrier, goalX, targetY, pressure < 90 ? 1.12 : 0.95);
  carrier.sprinting = pressure < 80 && carrier.stamina > 30;
  return null;
}

export function keeperDive(state, keeper) {
  // A keeper throws himself at a shot crossing his zone; placement and power beat him.
  const ball = state.ball;
  if (ball.owner) return;
  const goalX = ownGoalXFor(state, keeper.team);
  const towardGoal = Math.sign(ball.vx) === Math.sign(goalX - ball.x) || Math.abs(ball.x - goalX) < 60;
  if (!towardGoal) return;
  const distToLine = Math.abs(ball.x - goalX);
  const speed = Math.hypot(ball.vx, ball.vy);
  if (distToLine > 150 || speed < 300) return;
  const predictedY = ball.y + ball.vy * (distToLine / Math.max(Math.abs(ball.vx), 60));
  if (Math.abs(predictedY - PITCH.cy) > GOAL.mouthHalf + 26) return;
  keeper.dive = 1;
  keeper.diveDir = predictedY >= keeper.y ? 1 : -1;
  const reach = 46 + keeper.stamina * 0.08;
  const placement = Math.abs(predictedY - keeper.y);
  const beatenByPower = speed > 760 && placement > 30;
  if (placement <= reach && !beatenByPower && ball.z < 0.85) {
    // Saved: parry the ball wide and loose.
    ball.vx = -ball.vx * 0.32;
    ball.vy = (predictedY >= keeper.y ? 1 : -1) * (140 + state.rng() * 120);
    ball.z = 0.12;
    ball.vz = 0.6;
    ball.lastTouch = keeper.team;
    keeper.x += Math.sign(goalX - keeper.x) * -6;
    keeper.y = clamp(keeper.y + keeper.diveDir * 26, PITCH.cy - GOAL.mouthHalf - 10, PITCH.cy + GOAL.mouthHalf + 10);
  }
}

function updateKeeper(state, keeper) {
  const goalX = ownGoalXFor(state, keeper.team);
  const dir = attackDirFor(state, keeper.team);
  const ballDist = Math.abs(state.ball.x - goalX);
  // Track the ball's height in the mouth, stepping out as it nears.
  const stepOut = clamp(46 - ballDist * 0.05, 12, 40);
  const targetX = goalX + dir * stepOut;
  const targetY = clamp(
    PITCH.cy + (state.ball.y - PITCH.cy) * 0.55,
    PITCH.cy - GOAL.mouthHalf - 6,
    PITCH.cy + GOAL.mouthHalf + 6,
  );
  moveToward(keeper, targetX, targetY, 1.15);
  keeperDive(state, keeper);
  if (state.ball.owner === keeper.id) {
    // Distribution: roll it out to the widest teammate.
    keeper.aiTimer -= 1 / 60;
    if (keeper.aiTimer <= 0) {
      keeper.aiTimer = 0.8;
      const mate = state.players
        .filter((p) => p.team === keeper.team && p.slot >= 2)
        .sort((a, b) => Math.abs(b.y - PITCH.cy) - Math.abs(a.y - PITCH.cy))[0];
      if (mate) passBall(state, keeper, mate.x, mate.y);
    }
  }
}

export function updateTeamAI(state, dt, controlledId) {
  const owner = state.ball.owner ? getPlayer(state, state.ball.owner) : null;
  updateOffBallTeammates(state, 'red', controlledId);
  updateOffBallTeammates(state, 'blue', null);
  if (owner && owner.team === 'blue' && owner.slot !== 0) updateBlueBallCarrier(state, owner, dt);
  updateKeeper(state, getPlayer(state, 'red-0'));
  updateKeeper(state, getPlayer(state, 'blue-0'));
  // A loose ball's intended receiver runs to meet it.
  if (!state.ball.owner && state.ball.receiver) {
    const receiver = getPlayer(state, state.ball.receiver);
    if (receiver && receiver.id !== controlledId) moveToward(receiver, state.ball.x, state.ball.y, 1.05);
  }
}

export function integratePlayers(state, dt, controlledId, controlledVelocity) {
  for (const player of state.players) {
    player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
    player.stumble = Math.max(0, player.stumble - dt);
    player.dive = Math.max(0, player.dive - dt * 2.2);

    let vx = 0;
    let vy = 0;
    if (player.id === controlledId && controlledVelocity) {
      vx = controlledVelocity.vx;
      vy = controlledVelocity.vy;
      player.sprinting = controlledVelocity.sprinting;
    } else {
      const dx = player.targetX - player.x;
      const dy = player.targetY - player.y;
      const dist = Math.hypot(dx, dy);
      const base = player.slot === 0 ? PLAYER.walkSpeed * 1.05 : PLAYER.walkSpeed * 0.94;
      const speed = base * (player.speedScale || 0.85);
      if (dist > 6) {
        vx = (dx / dist) * Math.min(speed, dist * 6);
        vy = (dy / dist) * Math.min(speed, dist * 6);
      }
      if (player.team === 'blue' && state.ball.owner !== player.id) player.sprinting = false;
    }
    if (player.stumble > 0) {
      vx *= 0.25;
      vy *= 0.25;
    }
    // Stamina: sprinting drains, anything else recovers; empty legs run slowly.
    if (player.sprinting && Math.hypot(vx, vy) > 40) {
      player.stamina = clamp(player.stamina - PLAYER.staminaDrainPerSecond * dt, 0, 100);
    } else {
      player.stamina = clamp(player.stamina + PLAYER.staminaRegenPerSecond * dt, 0, 100);
    }
    if (player.stamina <= 4) {
      vx *= PLAYER.exhaustedMultiplier;
      vy *= PLAYER.exhaustedMultiplier;
    }
    player.vx = vx;
    player.vy = vy;
    player.x = clamp(player.x + vx * dt, PITCH.left - 6, PITCH.right + 6);
    player.y = clamp(player.y + vy * dt, PITCH.top + 8, PITCH.bottom - 8);
    if (Math.hypot(vx, vy) > 24) player.facing = Math.atan2(vy, vx);
  }
  // Gentle separation so shirts do not stack into one blob.
  for (let i = 0; i < state.players.length; i += 1) {
    for (let j = i + 1; j < state.players.length; j += 1) {
      const a = state.players[i];
      const b = state.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = PLAYER.radius * 1.7;
      if (dist > 0 && dist < minDist) {
        const push = ((minDist - dist) / dist) * 0.5;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
}

export function aimAngleFor(player, aimX, aimY) {
  return angleBetween(player.x, player.y, aimX, aimY);
}

export { BALL };
