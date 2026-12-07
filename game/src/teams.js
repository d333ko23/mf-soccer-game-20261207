// The eight fictional clubs of STARSTRIKE FC. Ratings run 40..95 and feed
// straight into the AI: pace scales running speed, shooting scales shot
// power and placement, defence scales tackling and marking tightness.
// Every club also carries a named five-man squad (goalkeeper, defender, two
// midfielders, striker) whose names and shirt numbers appear in the live
// commentary, the goal banners, the player card and the full-time report.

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
// broadcast-style abbreviations shown on the player card.
export const SQUADS = [
  [
    { name: 'Tomas Hale', number: 1, pos: 'GK' },
    { name: 'Marcus Reid', number: 4, pos: 'CB' },
    { name: 'Elliot Vance', number: 8, pos: 'CM' },
    { name: 'Jonas Kade', number: 6, pos: 'AM' },
    { name: 'Rylan Cole', number: 9, pos: 'ST' },
  ],
  [
    { name: 'Felix Marr', number: 1, pos: 'GK' },
    { name: 'Owen Slade', number: 3, pos: 'CB' },
    { name: 'Kian Holt', number: 7, pos: 'CM' },
    { name: 'Dario Venn', number: 10, pos: 'AM' },
    { name: 'Leo Mercer', number: 11, pos: 'ST' },
  ],
  [
    { name: 'Bram Kessler', number: 1, pos: 'GK' },
    { name: 'Noah Lindqvist', number: 5, pos: 'CB' },
    { name: 'Emil Strand', number: 8, pos: 'CM' },
    { name: 'Hugo Marren', number: 6, pos: 'AM' },
    { name: 'Casper Lund', number: 9, pos: 'ST' },
  ],
  [
    { name: 'Silas Crowe', number: 1, pos: 'GK' },
    { name: 'Jude Harlan', number: 4, pos: 'CB' },
    { name: 'Owen Beckett', number: 8, pos: 'CM' },
    { name: 'Felix Rowan', number: 10, pos: 'AM' },
    { name: 'Dante Marsh', number: 9, pos: 'ST' },
  ],
  [
    { name: 'Adrian Soler', number: 1, pos: 'GK' },
    { name: 'Luca Ferran', number: 4, pos: 'CB' },
    { name: 'Enzo Vidal', number: 8, pos: 'CM' },
    { name: 'Marco Rivas', number: 10, pos: 'AM' },
    { name: 'Tiago Marin', number: 9, pos: 'ST' },
  ],
  [
    { name: 'Kofi Mensah', number: 1, pos: 'GK' },
    { name: 'Zane Okafor', number: 4, pos: 'CB' },
    { name: 'Malik Sarr', number: 8, pos: 'CM' },
    { name: 'Jaden Cross', number: 7, pos: 'AM' },
    { name: 'Tyrese Vale', number: 9, pos: 'ST' },
  ],
  [
    { name: 'Elias Thorn', number: 1, pos: 'GK' },
    { name: 'Rowan Ashby', number: 5, pos: 'CB' },
    { name: 'Finn Alder', number: 8, pos: 'CM' },
    { name: 'Theo Bramble', number: 6, pos: 'AM' },
    { name: 'Milo Hartley', number: 9, pos: 'ST' },
  ],
  [
    { name: 'Viktor Stahl', number: 1, pos: 'GK' },
    { name: 'Anton Berg', number: 4, pos: 'CB' },
    { name: 'Stefan Kohl', number: 8, pos: 'CM' },
    { name: 'Lars Vinter', number: 6, pos: 'AM' },
    { name: 'Karl Brenner', number: 9, pos: 'ST' },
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
