import type { LevelConfig, WolfArchetype } from './types';

export const CELL_SIZE = 4.2;
export const PLAYER_RADIUS = 0.62;
export const PLAYER_BASE_SPEED = 5.8;
export const PLAYER_SPRINT_MULTIPLIER = 1.48;
export const PLAYER_BOOST_MULTIPLIER = 1.32;
export const PLAYER_TURN_SPEED = 2.55; // rad/s
export const MAX_HEARTS = 3;

interface ChapterTheme {
  name: string;
  subtitle: string;
  atmosphere: LevelConfig['atmosphere'];
}

const CHAPTER_THEMES: ChapterTheme[] = [
  {
    name: "L'Orée du Bois",
    subtitle: 'Soleil couchant sur les haies moussues',
    atmosphere: {
      skyHex: 0x35536b,
      fogHex: 0x2c4658,
      fogDensity: 0.022,
      sunHex: 0xffd79a,
      sunIntensity: 1.85,
      hemiSkyHex: 0x89b4d9,
      hemiGroundHex: 0x2d3f22,
      hemiIntensity: 0.85,
      hedgeTintHex: 0xffffff,
      pineTintHex: 0x2f6b3a,
    },
  },
  {
    name: 'Le Sentier Brumeux',
    subtitle: "Feuillages d'automne et brume dorée",
    atmosphere: {
      skyHex: 0x4c4057,
      fogHex: 0x40374a,
      fogDensity: 0.026,
      sunHex: 0xffb978,
      sunIntensity: 1.75,
      hemiSkyHex: 0xc29e88,
      hemiGroundHex: 0x3a2e1c,
      hemiIntensity: 0.82,
      hedgeTintHex: 0xead7a8,
      pineTintHex: 0x4c6b2e,
    },
  },
  {
    name: 'La Clairière Sombre',
    subtitle: 'Crépuscule bleu sous les grands pins',
    atmosphere: {
      skyHex: 0x20324a,
      fogHex: 0x1c2c40,
      fogDensity: 0.029,
      sunHex: 0xc9dcff,
      sunIntensity: 1.55,
      hemiSkyHex: 0x6f94c7,
      hemiGroundHex: 0x1b2b22,
      hemiIntensity: 0.8,
      hedgeTintHex: 0xb8d4c8,
      pineTintHex: 0x214f3d,
    },
  },
  {
    name: 'Le Bois des Ombres',
    subtitle: 'Pleine lune sur les sentiers sinueux',
    atmosphere: {
      skyHex: 0x1a2238,
      fogHex: 0x182034,
      fogDensity: 0.032,
      sunHex: 0xb5ccff,
      sunIntensity: 1.45,
      hemiSkyHex: 0x677eb8,
      hemiGroundHex: 0x1b2329,
      hemiIntensity: 0.78,
      hedgeTintHex: 0xa4b8c8,
      pineTintHex: 0x1e3f3b,
    },
  },
  {
    name: 'La Forêt Maudite',
    subtitle: 'Lune rouge et meute aux aguets',
    atmosphere: {
      skyHex: 0x2d1b2b,
      fogHex: 0x281826,
      fogDensity: 0.034,
      sunHex: 0xffa894,
      sunIntensity: 1.5,
      hemiSkyHex: 0x996d8a,
      hemiGroundHex: 0x281d1c,
      hemiIntensity: 0.8,
      hedgeTintHex: 0xd4b0b0,
      pineTintHex: 0x2b4532,
    },
  },
];

export function getLevelConfig(level: number): LevelConfig {
  const safeLevel = Math.max(1, Math.floor(level));
  const themeIndex = (safeLevel - 1) % CHAPTER_THEMES.length;
  const theme = CHAPTER_THEMES[themeIndex];

  // Odd grid sizes: 9 -> 11 -> 13 -> 15 -> 17 (capped at 19 for crisp pacing)
  const gridSize = Math.min(19, 7 + safeLevel * 2);

  // Progressive wolf pack with distinct archetypes
  const wolves: WolfArchetype[] = ['stalker'];
  if (safeLevel >= 2) wolves.push('ambusher');
  if (safeLevel >= 3) wolves.push('sprinter');
  if (safeLevel >= 4) wolves.push('stalker');
  if (safeLevel >= 5) wolves.push('ambusher');
  if (safeLevel >= 6) wolves.push('sprinter');

  const appleCount = Math.min(20, 4 + safeLevel * 2);
  const goldenApples = safeLevel >= 2 ? Math.min(3, Math.floor(safeLevel / 2)) : 1;
  const wolfBaseSpeed = Math.min(5.2, 3.05 + (safeLevel - 1) * 0.34);
  const wolfSightRange = Math.min(18, 10.5 + (safeLevel - 1) * 1.15);
  const loopRatio = Math.min(0.26, 0.14 + (safeLevel - 1) * 0.02);
  const targetTimeSec = 42 + safeLevel * 14;

  return {
    level: safeLevel,
    name: safeLevel <= CHAPTER_THEMES.length ? theme.name : `${theme.name} ${safeLevel}`,
    subtitle: theme.subtitle,
    gridSize,
    appleCount,
    goldenApples,
    wolves,
    wolfBaseSpeed,
    wolfSightRange,
    loopRatio,
    targetTimeSec,
    atmosphere: theme.atmosphere,
  };
}
