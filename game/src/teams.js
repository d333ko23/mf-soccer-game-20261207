// The eight fictional clubs of STARSTRIKE FC. Ratings run 40..95 and feed
// straight into the AI: pace scales running speed, shooting scales shot
// power and placement, defence scales tackling and marking tightness.
// Every club also carries a named five-man squad (goalkeeper, defender, two
// midfielders, striker) whose names and shirt numbers appear in the live
// commentary, the goal banners, the player card and the full-time report.

import { makeRng } from './random.js';

export const CLUBS = [
  {
    id: 'nor', name: 'Northbridge Rovers', abbr: 'NOR',
    primary: '#1d4ed8', secondary: '#f8fafc', shorts: '#0f2a6b',
    keeper: '#facc15', keeperShorts: '#111827',
    badge: 'shield', motto: 'North winds, brave hearts',
    pace: 72, shooting: 70, defence: 74,
  },
  {
    id: 'kes', name: 'Kestrel Athletic', abbr: 'KES',
    primary: '#dc2626', secondary: '#fde68a', shorts: '#7f1d1d',
    keeper: '#22c55e', keeperShorts: '#052e16',
    badge: 'wing', motto: 'Strike from the sky',
    pace: 88, shooting: 76, defence: 62,
  },
  {
    id: 'har', name: 'Harbor City', abbr: 'HAR',
    primary: '#0891b2', secondary: '#e0f2fe', shorts: '#164e63',
    keeper: '#f97316', keeperShorts: '#431407',
    badge: 'wave', motto: 'The tide always returns',
    pace: 68, shooting: 72, defence: 78,
  },
  {
    id: 'cin', name: 'Cinderford United', abbr: 'CIN',
    primary: '#f59e0b', secondary: '#1f2937', shorts: '#111827',
    keeper: '#38bdf8', keeperShorts: '#0c2a3d',
    badge: 'flame', motto: 'Forged in fire',
    pace: 76, shooting: 82, defence: 66,
  },
  {
    id: 'val', name: 'Valoria FC', abbr: 'VAL',
    primary: '#7c3aed', secondary: '#ede9fe', shorts: '#3b1470',
    keeper: '#f472b6', keeperShorts: '#3b0a24',
    badge: 'star', motto: 'Grace under pressure',
    pace: 80, shooting: 84, defence: 72,
  },
  {
    id: 'ony', name: 'Onyx Panthers', abbr: 'ONY',
    primary: '#111827', secondary: '#f472b6', shorts: '#000000',
    keeper: '#a3e635', keeperShorts: '#1a2e05',
    badge: 'diamond', motto: 'Silent, then sudden',
    pace: 90, shooting: 78, defence: 70,
  },
  {
    id: 'sol', name: 'Solmere Town', abbr: 'SOL',
    primary: '#16a34a', secondary: '#fef9c3', shorts: '#14532d',
    keeper: '#fb7185', keeperShorts: '#3d0a14',
    badge: 'sun', motto: 'Grow toward the light',
    pace: 64, shooting: 66, defence: 82,
  },
  {
    id: 'iro', name: 'Ironpeak FC', abbr: 'IRO',
    primary: '#64748b', secondary: '#f97316', shorts: '#1e293b',
    keeper: '#facc15', keeperShorts: '#111827',
    badge: 'peak', motto: 'Unmoved, unbroken',
    pace: 70, shooting: 80, defence: 88,
  },
];

// Named squads, in role order GK, DF, MF, MF, FW. Position labels are the
// broadcast-style abbreviations shown on the player card; every player
// also carries an individual rating (shown as RTG on the player card and
// nudging his running speed a touch on the pitch).
export const SQUADS = [
  [
    { name: 'Tomas Hale', number: 1, pos: 'GK', rating: 78 },
    { name: 'Marcus Reid', number: 4, pos: 'CB', rating: 76 },
    { name: 'Elliot Vance', number: 8, pos: 'CM', rating: 75 },
    { name: 'Jonas Kade', number: 6, pos: 'AM', rating: 74 },
    { name: 'Rylan Cole', number: 9, pos: 'ST', rating: 77 },
  ],
  [
    { name: 'Felix Marr', number: 1, pos: 'GK', rating: 71 },
    { name: 'Owen Slade', number: 3, pos: 'CB', rating: 68 },
    { name: 'Kian Holt', number: 7, pos: 'CM', rating: 76 },
    { name: 'Dario Venn', number: 10, pos: 'AM', rating: 79 },
    { name: 'Leo Mercer', number: 11, pos: 'ST', rating: 82 },
  ],
  [
    { name: 'Bram Kessler', number: 1, pos: 'GK', rating: 79 },
    { name: 'Noah Lindqvist', number: 5, pos: 'CB', rating: 80 },
    { name: 'Emil Strand', number: 8, pos: 'CM', rating: 74 },
    { name: 'Hugo Marren', number: 6, pos: 'AM', rating: 72 },
    { name: 'Casper Lund', number: 9, pos: 'ST', rating: 73 },
  ],
  [
    { name: 'Silas Crowe', number: 1, pos: 'GK', rating: 72 },
    { name: 'Jude Harlan', number: 4, pos: 'CB', rating: 70 },
    { name: 'Owen Beckett', number: 8, pos: 'CM', rating: 77 },
    { name: 'Felix Rowan', number: 10, pos: 'AM', rating: 80 },
    { name: 'Dante Marsh', number: 9, pos: 'ST', rating: 84 },
  ],
  [
    { name: 'Adrian Soler', number: 1, pos: 'GK', rating: 76 },
    { name: 'Luca Ferran', number: 4, pos: 'CB', rating: 74 },
    { name: 'Enzo Vidal', number: 8, pos: 'CM', rating: 81 },
    { name: 'Marco Rivas', number: 10, pos: 'AM', rating: 85 },
    { name: 'Tiago Marin', number: 9, pos: 'ST', rating: 86 },
  ],
  [
    { name: 'Kofi Mensah', number: 1, pos: 'GK', rating: 74 },
    { name: 'Zane Okafor', number: 4, pos: 'CB', rating: 72 },
    { name: 'Malik Sarr', number: 8, pos: 'CM', rating: 79 },
    { name: 'Jaden Cross', number: 7, pos: 'AM', rating: 82 },
    { name: 'Tyrese Vale', number: 9, pos: 'ST', rating: 83 },
  ],
  [
    { name: 'Elias Thorn', number: 1, pos: 'GK', rating: 82 },
    { name: 'Rowan Ashby', number: 5, pos: 'CB', rating: 83 },
    { name: 'Finn Alder', number: 8, pos: 'CM', rating: 72 },
    { name: 'Theo Bramble', number: 6, pos: 'AM', rating: 70 },
    { name: 'Milo Hartley', number: 9, pos: 'ST', rating: 69 },
  ],
  [
    { name: 'Viktor Stahl', number: 1, pos: 'GK', rating: 85 },
    { name: 'Anton Berg', number: 4, pos: 'CB', rating: 87 },
    { name: 'Stefan Kohl', number: 8, pos: 'CM', rating: 76 },
    { name: 'Lars Vinter', number: 6, pos: 'AM', rating: 74 },
    { name: 'Karl Brenner', number: 9, pos: 'ST', rating: 81 },
  ],
];

export function playerInfo(clubIdx, roleIdx) {
  const squad = SQUADS[((clubIdx % SQUADS.length) + SQUADS.length) % SQUADS.length];
  return squad[((roleIdx % squad.length) + squad.length) % squad.length];
}

export function surname(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/);
  return parts.length ? parts[parts.length - 1] : '';
}

export function clubByIndex(i) {
  return CLUBS[((i % CLUBS.length) + CLUBS.length) % CLUBS.length];
}

// Overall strength, used to pick the cup champion and to seed ladder order.
export function clubOverall(club) {
  return Math.round((club.pace + club.shooting + club.defence) / 3);
}

// The strongest club other than the player's own — the cup's final boss.
export function championIndex(playerIdx) {
  let best = -1;
  let bestScore = -1;
  CLUBS.forEach((c, i) => {
    if (i === playerIdx) return;
    const s = clubOverall(c);
    if (s > bestScore) {
      bestScore = s;
      best = i;
    }
  });
  return best;
}

// ---------- League Season ----------
//
// A single round-robin over the eight clubs: seven matchdays, four
// fixtures each, every club meeting every other club exactly once. The
// player plays his own fixture on the pitch; the other three are
// simulated instantly from club ratings with the league's seeded RNG, so
// a season replays exactly from its seed. Three points for a win, one
// for a draw; the table sorts by points, goal difference, goals for,
// then club strength.

export const LEAGUE_MATCHDAYS = 7;

export function buildFixtures() {
  const order = CLUBS.map((_, i) => i);
  const rounds = [];
  for (let r = 0; r < LEAGUE_MATCHDAYS; r++) {
    const round = [];
    for (let i = 0; i < CLUBS.length / 2; i++) {
      round.push({ home: order[i], away: order[CLUBS.length - 1 - i] });
    }
    rounds.push(round);
    order.splice(1, 0, order.pop());
  }
  return rounds;
}

function poisson(rng, lambda) {
  const limit = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k += 1;
    p *= rng();
  } while (p > limit && k < 8);
  return Math.min(6, k - 1);
}

// Ratings-based score for a simulated fixture: attack (pace + shooting)
// against defence sets each side's expected goals, home sides get a
// small edge, and the seeded RNG turns expectation into a scoreline.
export function simLeagueScore(rng, homeIdx, awayIdx) {
  const home = CLUBS[homeIdx];
  const away = CLUBS[awayIdx];
  const attH = (home.pace + home.shooting) / 2;
  const attA = (away.pace + away.shooting) / 2;
  const xgH = Math.max(0.25, Math.min(3.6, 1.25 + (attH - away.defence) * 0.045 + 0.22));
  const xgA = Math.max(0.2, Math.min(3.4, 1.15 + (attA - home.defence) * 0.045));
  return [poisson(rng, xgH), poisson(rng, xgA)];
}

export function createLeague(playerIdx, seed) {
  const fixtures = buildFixtures();
  return {
    playerIdx,
    seed,
    rng: makeRng((seed ^ 0x51ab3) >>> 0),
    matchday: 0,
    fixtures,
    results: fixtures.map((round) => round.map(() => null)),
    finished: false,
    championIdx: -1,
  };
}

export function leagueFixtureFor(league, clubIdx, matchday) {
  const round = league.fixtures[matchday];
  if (!round) return null;
  const idx = round.findIndex((f) => f.home === clubIdx || f.away === clubIdx);
  return idx >= 0 ? { ...round[idx], index: idx } : null;
}

export function leagueTable(league) {
  const rows = CLUBS.map((club, idx) => ({
    idx, club, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0,
  }));
  league.fixtures.forEach((round, md) => {
    round.forEach((f, fi) => {
      const res = league.results[md][fi];
      if (!res) return;
      const home = rows[f.home];
      const away = rows[f.away];
      home.p += 1;
      away.p += 1;
      home.gf += res[0];
      home.ga += res[1];
      away.gf += res[1];
      away.ga += res[0];
      if (res[0] > res[1]) {
        home.w += 1; home.pts += 3; away.l += 1;
      } else if (res[0] < res[1]) {
        away.w += 1; away.pts += 3; home.l += 1;
      } else {
        home.d += 1; away.d += 1; home.pts += 1; away.pts += 1;
      }
    });
  });
  for (const row of rows) row.gd = row.gf - row.ga;
  rows.sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf
    || clubOverall(b.club) - clubOverall(a.club) || a.idx - b.idx);
  return rows;
}

// Record the player's played score (in fixture home-away orientation),
// simulate the rest of the matchday, and advance the season.
export function completeLeagueMatchday(league, playerScore) {
  const md = league.matchday;
  const mine = leagueFixtureFor(league, league.playerIdx, md);
  if (mine) league.results[md][mine.index] = [playerScore[0], playerScore[1]];
  league.fixtures[md].forEach((f, fi) => {
    if (!league.results[md][fi]) {
      league.results[md][fi] = simLeagueScore(league.rng, f.home, f.away);
    }
  });
  league.matchday += 1;
  if (league.matchday >= LEAGUE_MATCHDAYS) {
    league.finished = true;
    league.championIdx = leagueTable(league)[0].idx;
  }
  return league;
}
