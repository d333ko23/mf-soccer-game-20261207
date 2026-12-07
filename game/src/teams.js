// The eight fictional clubs of STARSTRIKE FC. Ratings run 40..95 and feed
// straight into the AI: pace scales running speed, shooting scales shot
// power and placement, defence scales tackling and marking tightness.

export const CLUBS = [
  {
    id: 'nor', name: 'Northbridge Rovers', abbr: 'NOR',
    primary: '#1d4ed8', secondary: '#f8fafc', shorts: '#0f2a6b',
    badge: 'shield', motto: 'North winds, brave hearts',
    pace: 72, shooting: 70, defence: 74,
  },
  {
    id: 'kes', name: 'Kestrel Athletic', abbr: 'KES',
    primary: '#dc2626', secondary: '#fde68a', shorts: '#7f1d1d',
    badge: 'wing', motto: 'Strike from the sky',
    pace: 88, shooting: 76, defence: 62,
  },
  {
    id: 'har', name: 'Harbor City', abbr: 'HAR',
    primary: '#0891b2', secondary: '#e0f2fe', shorts: '#164e63',
    badge: 'wave', motto: 'The tide always returns',
    pace: 68, shooting: 72, defence: 78,
  },
  {
    id: 'cin', name: 'Cinderford United', abbr: 'CIN',
    primary: '#f59e0b', secondary: '#1f2937', shorts: '#111827',
    badge: 'flame', motto: 'Forged in fire',
    pace: 76, shooting: 82, defence: 66,
  },
  {
    id: 'val', name: 'Valoria FC', abbr: 'VAL',
    primary: '#7c3aed', secondary: '#ede9fe', shorts: '#3b1470',
    badge: 'star', motto: 'Grace under pressure',
    pace: 80, shooting: 84, defence: 72,
  },
  {
    id: 'ony', name: 'Onyx Panthers', abbr: 'ONY',
    primary: '#111827', secondary: '#f472b6', shorts: '#000000',
    badge: 'diamond', motto: 'Silent, then sudden',
    pace: 90, shooting: 78, defence: 70,
  },
  {
    id: 'sol', name: 'Solmere Town', abbr: 'SOL',
    primary: '#16a34a', secondary: '#fef9c3', shorts: '#14532d',
    badge: 'sun', motto: 'Grow toward the light',
    pace: 64, shooting: 66, defence: 82,
  },
  {
    id: 'iro', name: 'Ironpeak FC', abbr: 'IRO',
    primary: '#64748b', secondary: '#f97316', shorts: '#1e293b',
    badge: 'peak', motto: 'Unmoved, unbroken',
    pace: 70, shooting: 80, defence: 88,
  },
];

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
