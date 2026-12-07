// MIDNIGHT DERBY — shared constants: pitch geometry, formations, kits, weather zones.
// Everything is drawn on a 1280x720 logical canvas; the pitch sits between two crowd stands.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const PITCH = {
  left: 110,
  right: 1170,
  top: 140,
  bottom: 612,
};
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;
PITCH.cx = (PITCH.left + PITCH.right) / 2;
PITCH.cy = (PITCH.top + PITCH.bottom) / 2;

export const GOAL = {
  mouthHalf: 56, // half the goal mouth height in pixels
  depth: 26, // net depth drawn outside each goal line
  postRadius: 5,
};

export const MATCH = {
  halfSeconds: 60, // two real minutes total, shown on the clock as 90 match minutes
  goalCelebrationSeconds: 2.2,
  halftimeSeconds: 2.6,
  kickoffSeconds: 1.0,
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 196,
  sprintMultiplier: 1.55,
  exhaustedMultiplier: 0.55,
  staminaDrainPerSecond: 24,
  staminaRegenPerSecond: 13,
  tackleRange: 36,
  tackleCooldown: 0.85,
  stumbleSeconds: 0.45,
};

export const BALL = {
  radius: 9,
  groundFriction: 1.15, // exponential decay per second on wet grass
  puddleFriction: 0.22, // standing water: the ball skids instead of gripping
  passSpeed: 430,
  shotMinSpeed: 400,
  shotMaxSpeed: 940,
  pickupRadius: 20,
  interceptSpeed: 520, // faster than this and a loose ball cannot be gathered cleanly
};

export const KITS = {
  red: { shirt: '#d7263d', trim: '#ffd166', shorts: '#7a1020', skin: '#f2c29b', name: 'RED', fullName: 'RED CITY' },
  blue: { shirt: '#2456d6', trim: '#bfe3ff', shorts: '#12275e', skin: '#c98d5f', name: 'BLU', fullName: 'BLUE ROVERS' },
  keeperRed: { shirt: '#f4b41a', trim: '#20242e', shorts: '#20242e' },
  keeperBlue: { shirt: '#0f766e', trim: '#ffd166', shorts: '#20242e' },
};

// Formation anchors as fractions of pitch width/height for a team attacking right (+1).
// Roles: 0 keeper, 1 defender, 2 midfielder, 3 winger, 4 forward.
export const FORMATION = [
  { role: 'GK', fx: 0.035, fy: 0.50, number: 1 },
  { role: 'DF', fx: 0.20, fy: 0.50, number: 4 },
  { role: 'MF', fx: 0.36, fy: 0.30, number: 8 },
  { role: 'WG', fx: 0.38, fy: 0.70, number: 7 },
  { role: 'FW', fx: 0.47, fy: 0.50, number: 9 },
];

// Standing-water zones: the ball skids far and bends a little inside them.
export const PUDDLES = [
  { x: 400, y: 300, rx: 86, ry: 34, bend: 0.55 },
  { x: 690, y: 470, rx: 104, ry: 40, bend: -0.5 },
  { x: 905, y: 265, rx: 76, ry: 30, bend: 0.45 },
  { x: 545, y: 540, rx: 70, ry: 26, bend: -0.6 },
];

export const WIND = {
  calmMin: 5,
  calmMax: 9,
  gustMin: 4,
  gustMax: 6,
  ballCurveAccel: 150, // px/s^2 applied to a rising ball at full gust strength
  groundDriftAccel: 26,
};

// Small deterministic RNG (mulberry32) so screenshot staging is reproducible.
export function makeSeededRng(seed) {
  let a = (seed >>> 0) || 1;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function angleBetween(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

// Match clock text: 120 real seconds are shown as a 90-minute match.
export function formatMatchClock(realSeconds) {
  const matchMinutes = (realSeconds / (MATCH.halfSeconds * 2)) * 90;
  const whole = Math.floor(matchMinutes);
  const secs = Math.floor((matchMinutes - whole) * 60);
  return `${String(whole).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
