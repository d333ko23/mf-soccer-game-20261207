// Starstrike FC — shared constants: pitch geometry, match rules, timing.
// The pitch is drawn in a 1280x720 logical space and letterboxed to the canvas.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

// Pitch rectangle inside the view (stadium stands sit outside it).
export const PITCH = { x: 110, y: 96, width: 1060, height: 520 };
export const GOAL = { depth: 26, halfWidth: 74 }; // goal mouth half-height in pitch space
export const CENTER = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };

export const BALL = { radius: 9, friction: 0.55, maxSpeed: 980, restSpeed: 6 };
export const PLAYER = { radius: 13, speed: 252, sprintSpeed: 352, kickRange: 30, tackleRange: 34 };
export const KEEPER = { speed: 300, reach: 26, diveSpeed: 560 };

export const MATCH = {
  lengths: [60, 120, 180], // seconds of real time; the clock shows match minutes scaled to 90
  kickoffPause: 1.1,
  goalPause: 2.6,
  outPause: 0.9,
};

export const DIFFICULTY = [
  { id: 'rookie', name: 'Rookie', cpuSpeed: 0.82, cpuShot: 0.55, cpuReact: 0.42, keeper: 0.62 },
  { id: 'pro', name: 'Pro', cpuSpeed: 0.97, cpuShot: 0.78, cpuReact: 0.26, keeper: 0.8 },
  { id: 'legend', name: 'Legend', cpuSpeed: 1.1, cpuShot: 0.95, cpuReact: 0.15, keeper: 0.95 },
];

// Formation slots for a 5-a-side team defending the left goal (x mirrored for right).
// role: GK keeper, DF defender, MF midfielder, FW forward. fx/fy are pitch fractions.
export const FORMATION = [
  { role: 'GK', fx: 0.035, fy: 0.5 },
  { role: 'DF', fx: 0.22, fy: 0.28 },
  { role: 'DF', fx: 0.22, fy: 0.72 },
  { role: 'MF', fx: 0.4, fy: 0.5 },
  { role: 'FW', fx: 0.47, fy: 0.5 },
];

export const PENALTY = { rounds: 5, aimTime: 6 };
export const FREEKICK = { rounds: 10, wallSize: 3 };
