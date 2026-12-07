// STARSTRIKE FC — shared constants for the pitch, physics and match options.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// Pitch rectangle inside the canvas. Broadcast HUD columns flank it, the
// scoreboard sits above it and the commentary ticker below it, so the pitch
// is framed by stadium stands and advertising boards on every side.
export const PITCH = { x: 212, y: 124, w: 856, h: 464 };
export const GOAL_MOUTH = 132; // height of each goal opening, px
export const GOAL_DEPTH = 30; // how far the net box extends past the line
// The pitch represents a 40 m five-a-side court; shot readouts convert
// px/sec through this scale so speeds read like real broadcast numbers.
export const PITCH_LENGTH_M = 40;
export const CROSSBAR_Z = 34; // ball height above which a shot sails over

export const BALL_R = 9;
export const PLAYER_R = 14;

// Ball motion: velocity is px/sec, damping is applied per second.
export const BALL_DAMPING = 0.55; // fraction of speed kept after one second
export const BALL_GRAVITY = 520; // px/sec^2 pulling a lofted ball down
export const SHOT_SPEED_MIN = 340;
export const SHOT_SPEED_MAX = 900;
export const PASS_SPEED = 430;

// Player motion.
export const BASE_SPEED = 196; // px/sec for an outfield player at pace 50
export const SPRINT_MULT = 1.42;
export const KEEPER_SPEED = 235;
export const DIVE_SPEED = 560;
export const KEEPER_REACH = 40; // px of goal-line coverage when set
export const DIVE_REACH = 52; // px of coverage at full stretch

export const TACKLE_RANGE = 30;
export const PICKUP_RANGE = 24;
export const SHOOT_RANGE_AI = 300; // AI shoots when this close to goal

export const GOAL_CELEBRATION_SEC = 2.4;
export const HALF_TIME_SEC = 2.6;

export const DIFFICULTIES = [
  { id: 'amateur', name: 'Amateur', aiSpeed: 0.8, keeperErr: 52, press: 0.45, tackle: 0.34, blurb: 'A gentle kickabout' },
  { id: 'pro', name: 'Pro', aiSpeed: 0.96, keeperErr: 34, press: 0.7, tackle: 0.48, blurb: 'A proper contest' },
  { id: 'legend', name: 'Legend', aiSpeed: 1.1, keeperErr: 20, press: 0.92, tackle: 0.6, blurb: 'Relentless and sharp' },
];

export const MATCH_LENGTHS = [
  { id: 'sprint', name: 'Sprint', seconds: 60, blurb: '90 minutes in 1 real minute' },
  { id: 'standard', name: 'Standard', seconds: 120, blurb: '90 minutes in 2 real minutes' },
  { id: 'marathon', name: 'Marathon', seconds: 180, blurb: '90 minutes in 3 real minutes' },
];

export const CUP_RUNGS = ['Quarter-final', 'Semi-final', 'Final', 'Championship match'];

export function pitchCenterX() {
  return PITCH.x + PITCH.w / 2;
}

export function pitchCenterY() {
  return PITCH.y + PITCH.h / 2;
}

export function goalMouthTop() {
  return pitchCenterY() - GOAL_MOUTH / 2;
}

export function goalMouthBottom() {
  return pitchCenterY() + GOAL_MOUTH / 2;
}

// x coordinate of the goal line a team attacks (team 0 attacks right).
export function attackGoalX(team) {
  return team === 0 ? PITCH.x + PITCH.w : PITCH.x;
}

export function defendGoalX(team) {
  return team === 0 ? PITCH.x : PITCH.x + PITCH.w;
}
