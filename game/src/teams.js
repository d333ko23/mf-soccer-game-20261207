// The eight fictional Starstrike clubs. Each has kit colours, a badge shape drawn in
// code, and three ratings (pace, shooting, defence) that bend match physics slightly.
// Tournament opponents are ordered by strength: climb from Ember Athletic to the
// reigning champions, Aurora Real.

export const TEAMS = [
  { id: 'ember', name: 'Ember Athletic', short: 'EMB', city: 'Ashford', primary: '#e4572e', secondary: '#ffd23f', pace: 62, shot: 60, defence: 58, badge: 'flame', motto: 'Spark first, ask later' },
  { id: 'harbor', name: 'Harbor United', short: 'HAR', city: 'Portside', primary: '#1f6fb2', secondary: '#eaf6ff', pace: 64, shot: 63, defence: 66, badge: 'wave', motto: 'Hold the tide line' },
  { id: 'pine', name: 'Pinecrest Rovers', short: 'PIN', city: 'Pinecrest', primary: '#2e7d4f', secondary: '#f4e9c8', pace: 68, shot: 64, defence: 65, badge: 'pine', motto: 'Rooted, then ruthless' },
  { id: 'comet', name: 'Comet City', short: 'COM', city: 'Nova Bay', primary: '#6c3fd4', secondary: '#7ef0e0', pace: 78, shot: 70, defence: 63, badge: 'comet', motto: 'Too fast to mark' },
  { id: 'iron', name: 'Ironworks FC', short: 'IRO', city: 'Foundry', primary: '#3a4152', secondary: '#ff7847', pace: 66, shot: 74, defence: 76, badge: 'gear', motto: 'Forged under pressure' },
  { id: 'solar', name: 'Solaris SC', short: 'SOL', city: 'Solana', primary: '#f2a007', secondary: '#7a2e0e', pace: 74, shot: 79, defence: 70, badge: 'sun', motto: 'We play at high noon' },
  { id: 'velvet', name: 'Velvet Wanderers', short: 'VEL', city: 'Loomfield', primary: '#8e2455', secondary: '#ffd7e8', pace: 76, shot: 81, defence: 75, badge: 'rose', motto: 'Silk with studs' },
  { id: 'aurora', name: 'Aurora Real', short: 'AUR', city: 'Northlight', primary: '#0e2a47', secondary: '#5df2b8', pace: 84, shot: 88, defence: 86, badge: 'aurora', motto: 'Champions of the long night' },
];

export const PLAYER_NAMES = {
  ember: ['Rook', 'Ash', 'Bram', 'Flint', 'Coal'],
  harbor: ['Marin', 'Dune', 'Salty', 'Pier', 'Gull'],
  pine: ['Fern', 'Bark', 'Moss', 'Thorn', 'Vale'],
  comet: ['Vega', 'Orbit', 'Streak', 'Nova', 'Dash'],
  iron: ['Anvil', 'Forge', 'Bolt', 'Rivet', 'Slag'],
  solar: ['Sol', 'Ray', 'Flare', 'Dawn', 'Heat'],
  velvet: ['Silk', 'Plush', 'Vine', 'Rose', 'Satin'],
  aurora: ['Boreal', 'Frost', 'Halo', 'Polar', 'Lumen'],
};

export function teamById(id) {
  return TEAMS.find((team) => team.id === id) || TEAMS[0];
}

/** Overall rating 0..100, shown as stars on the select screen. */
export function overall(team) {
  return Math.round((team.pace + team.shot + team.defence) / 3);
}

/** Tournament ladder: four rungs of rising strength, never the player's own club. */
export function cupLadder(homeId) {
  const sorted = TEAMS.filter((team) => team.id !== homeId).sort((a, b) => overall(a) - overall(b));
  return [sorted[1], sorted[3], sorted[5], sorted[6]].map((team) => team.id);
}

export const LADDER = cupLadder('ember');
