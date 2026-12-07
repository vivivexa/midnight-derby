// MIDNIGHT DERBY — game loop and match flow. Reads input, drives the controlled player,
// runs team AI and ball physics, walks the match through kickoff, two halves, goal
// celebrations and full time, and exposes test hooks for the screenshot/playtest driver.

import { GOAL, PITCH, PLAYER, clamp } from './config.js';
import {
  activePlayer, advanceMatchClock, clockText, createMatchState, finishPhase,
  getPlayer, goalXFor, matchResultText, passBall, possessionPercent, scoreGoal,
  shootBall, startMatch, stepBallPhysics, tackleAttempt, updateWindGust,
} from './world.js';
import { integratePlayers, updateTeamAI } from './ai.js';
import { consumeFrameInput, createInput, movementVector, wasPressed } from './input.js';
import { createAudio } from './audio.js';
import { drawScene } from './render.js';
import { parseShotRequest, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const { shot, seed } = parseShotRequest();
const state = createMatchState(seed);
const input = createInput(canvas);
const audio = createAudio();
let shotView = { mouseX: 880, mouseY: 300 };
let spaceWasHeld = false;

if (shot) {
  shotView = stageShot(state, shot);
}

function controlledVelocity(control) {
  const me = activePlayer(state);
  const speed = PLAYER.walkSpeed * (control.sprint && me.stamina > 4 ? PLAYER.sprintMultiplier : 1);
  return {
    vx: control.moveX * speed,
    vy: control.moveY * speed,
    sprinting: control.sprint && (control.moveX !== 0 || control.moveY !== 0),
  };
}

function switchToNearestRed(stateRef) {
  const sorted = stateRef.players
    .filter((p) => p.team === 'red' && p.slot !== 0)
    .sort((a, b) => Math.hypot(a.x - stateRef.ball.x, a.y - stateRef.ball.y) - Math.hypot(b.x - stateRef.ball.x, b.y - stateRef.ball.y));
  const currentIndex = sorted.findIndex((p) => p.id === stateRef.activeId);
  const next = sorted[(currentIndex + 1) % sorted.length] || sorted[0];
  if (next) stateRef.activeId = next.id;
}

function autoSwitchWhenDefending(stateRef, dt) {
  const owner = stateRef.ball.owner ? getPlayer(stateRef, stateRef.ball.owner) : null;
  if (owner && owner.team === 'red') {
    if (owner.slot !== 0) stateRef.activeId = owner.id;
    return;
  }
  stateRef.autoSwitchTimer -= dt;
  if (stateRef.autoSwitchTimer > 0) return;
  stateRef.autoSwitchTimer = 0.35;
  const me = activePlayer(stateRef);
  const nearest = stateRef.players
    .filter((p) => p.team === 'red' && p.slot !== 0)
    .sort((a, b) => Math.hypot(a.x - stateRef.ball.x, a.y - stateRef.ball.y) - Math.hypot(b.x - stateRef.ball.x, b.y - stateRef.ball.y))[0];
  if (nearest && me) {
    const myDist = Math.hypot(me.x - stateRef.ball.x, me.y - stateRef.ball.y);
    const nearDist = Math.hypot(nearest.x - stateRef.ball.x, nearest.y - stateRef.ball.y);
    if (nearDist < myDist - 26) stateRef.activeId = nearest.id;
  }
}

function applyPlayerControl(stateRef, control, dt) {
  const me = activePlayer(stateRef);
  if (!me) return;
  const owner = stateRef.ball.owner ? getPlayer(stateRef, stateRef.ball.owner) : null;
  const iOwnBall = owner && owner.id === me.id;
  if (iOwnBall) me.facing = Math.atan2(control.aimY - me.y, control.aimX - me.x);

  if (control.switchPressed) switchToNearestRed(stateRef);

  if (iOwnBall && control.passPressed) {
    if (passBall(stateRef, me, control.aimX, control.aimY)) audio.passKick();
  }

  // Charged shot: hold Space or the right mouse button, release to strike.
  if (iOwnBall && control.chargeHeld) {
    stateRef.charging = true;
    stateRef.shotCharge = clamp(stateRef.shotCharge + dt / 0.85, 0, 1);
  }
  if (stateRef.charging && control.chargeReleased) {
    const power = Math.max(stateRef.shotCharge, 0.18);
    shootBall(stateRef, me, control.aimX, control.aimY, power);
    audio.shotKick(power);
    stateRef.charging = false;
    stateRef.shotCharge = 0;
  }
  if (!iOwnBall) {
    stateRef.charging = false;
    stateRef.shotCharge = 0;
  }

  if (!iOwnBall && control.tacklePressed) {
    const result = tackleAttempt(stateRef, me);
    if (result !== 'cooldown') audio.tackle();
  }
}

function updateConfetti(stateRef, dt) {
  for (const piece of stateRef.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += 26 * dt;
    piece.life -= dt;
  }
  stateRef.confetti = stateRef.confetti.filter((piece) => piece.life > 0 && piece.y < 720);
}

export function stepSimulation(stateRef, dt, control) {
  stateRef.time += dt;
  stateRef.bannerTimer = Math.max(0, stateRef.bannerTimer - dt);
  stateRef.playOnTimer = Math.max(0, stateRef.playOnTimer - dt);
  updateConfetti(stateRef, dt);
  const baseExcitement = stateRef.phase === 'goal' ? 1 : 0.12;
  stateRef.crowdExcitement += (baseExcitement - stateRef.crowdExcitement) * Math.min(1, dt * 1.6);

  if (stateRef.phase === 'kickoff' || stateRef.phase === 'goal' || stateRef.phase === 'halftime') {
    stateRef.phaseTimer -= dt;
    if (stateRef.phase === 'goal') advanceMatchClock(stateRef, dt);
    if (stateRef.phaseTimer <= 0) {
      const transition = finishPhase(stateRef);
      if (transition === 'kickoff-whistle') audio.kickoffWhistle();
    }
    return;
  }
  if (stateRef.phase !== 'play') return;

  updateWindGust(stateRef, dt);
  if (control) applyPlayerControl(stateRef, control, dt);
  autoSwitchWhenDefending(stateRef, dt);
  updateTeamAI(stateRef, dt, stateRef.activeId);
  integratePlayers(stateRef, dt, stateRef.activeId, control ? controlledVelocity(control) : { vx: 0, vy: 0, sprinting: false });
  const phaseBefore = stateRef.phase;
  stepBallPhysics(stateRef, dt);
  if (stateRef.phase === 'goal' && phaseBefore === 'play') audio.goal();
  const clockEvent = advanceMatchClock(stateRef, dt);
  if (clockEvent === 'halftime') audio.halftimeWhistle();
  if (clockEvent === 'fulltime') audio.fulltimeWhistle();
}

function readControl() {
  const move = movementVector(input);
  const spaceHeld = input.keys.has(' ');
  const chargeHeld = input.rightDown || spaceHeld;
  const chargeReleased = input.rightReleased || (spaceWasHeld && !spaceHeld);
  spaceWasHeld = spaceHeld;
  const owner = state.ball.owner ? getPlayer(state, state.ball.owner) : null;
  const iOwnBall = owner && owner.id === state.activeId;
  return {
    moveX: move.x,
    moveY: move.y,
    sprint: input.keys.has('shift'),
    aimX: input.mouseX,
    aimY: input.mouseY,
    passPressed: input.leftClicked && iOwnBall,
    tacklePressed: wasPressed(input, 'e') || wasPressed(input, 'f') || (input.leftClicked && !iOwnBall),
    switchPressed: wasPressed(input, 'q'),
    chargeHeld,
    chargeReleased,
  };
}

function handleMenuInput() {
  if (input.anyGesture) audio.unlock();
  if (state.phase === 'title' && (input.leftClicked || wasPressed(input, 'enter'))) {
    startMatch(state);
    audio.kickoffWhistle();
  }
  if (state.phase === 'fulltime' && (wasPressed(input, 'r') || input.leftClicked)) {
    startMatch(state);
    audio.kickoffWhistle();
  }
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min((now - lastTimestamp) / 1000, 0.033);
  lastTimestamp = now;
  if (shot) {
    drawScene(ctx, state, shotView);
    window.__ready = true;
    requestAnimationFrame(frame);
    return;
  }
  handleMenuInput();
  if (state.phase === 'play' || state.phase === 'kickoff' || state.phase === 'goal' || state.phase === 'halftime') {
    stepSimulation(state, dt, readControl());
  } else {
    state.time += dt;
    state.crowdExcitement += (0.12 - state.crowdExcitement) * Math.min(1, dt * 1.6);
  }
  drawScene(ctx, state, { mouseX: input.mouseX, mouseY: input.mouseY });
  consumeFrameInput(input);
  window.__ready = true;
  requestAnimationFrame(frame);
}

window.__gameState = function gameState() {
  const me = activePlayer(state);
  const owner = state.ball.owner ? getPlayer(state, state.ball.owner) : null;
  return {
    phase: state.phase,
    half: state.half,
    clock: Math.round(state.clock * 10) / 10,
    clockText: clockText(state),
    scoreRed: state.scoreRed,
    scoreBlue: state.scoreBlue,
    activeId: state.activeId,
    stamina: me ? Math.round(me.stamina) : 0,
    activeX: me ? Math.round(me.x) : 0,
    activeY: me ? Math.round(me.y) : 0,
    wind: { active: state.wind.active, strength: Math.round(state.wind.strength * 100) / 100 },
    ball: {
      x: Math.round(state.ball.x),
      y: Math.round(state.ball.y),
      z: Math.round(state.ball.z * 100) / 100,
      owner: state.ball.owner,
      ownerTeam: owner ? owner.team : null,
      speed: Math.round(Math.hypot(state.ball.vx, state.ball.vy)),
    },
    shotsRed: state.stats.shotsRed,
    shotsBlue: state.stats.shotsBlue,
    possessionRed: possessionPercent(state),
    result: state.phase === 'fulltime' ? matchResultText(state) : '',
    events: [...state.events],
  };
};

window.__test = {
  fastForward(seconds) {
    const steps = Math.min(Math.floor(seconds * 60), 60 * 240);
    for (let i = 0; i < steps; i += 1) stepSimulation(state, 1 / 60, null);
    return window.__gameState();
  },
  setScore(red, blue) {
    state.scoreRed = red;
    state.scoreBlue = blue;
    return window.__gameState();
  },
  forceGoal(side) {
    if (state.phase !== 'play') return window.__gameState();
    const gx = goalXFor(state, side);
    state.ball.x = gx + (gx === PITCH.right ? GOAL.depth - 10 : -GOAL.depth + 10);
    state.ball.y = PITCH.cy;
    state.ball.z = 0;
    scoreGoal(state, side);
    return window.__gameState();
  },
  givePossession(side) {
    const holder = getPlayer(state, `${side}-4`);
    state.ball.owner = holder.id;
    state.ball.receiver = null;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.z = 0;
    state.ball.x = holder.x + 20;
    state.ball.y = holder.y;
    if (side === 'red') state.activeId = holder.id;
    return window.__gameState();
  },
};

requestAnimationFrame(frame);
