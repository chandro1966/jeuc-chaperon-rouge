import type { LeaderboardEntry } from './leaderboard';

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'defeat';

export type CameraMode = 'third' | 'first';

export type WolfArchetype = 'stalker' | 'ambusher' | 'sprinter';

export type WolfBehaviorState = 'patrol' | 'alert' | 'chase' | 'charge' | 'recover';

export interface GridCoord {
  col: number;
  row: number;
}

export interface WorldPos {
  x: number;
  z: number;
}

export interface LevelAtmosphere {
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  sunHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  hedgeTintHex: number;
  pineTintHex: number;
}

export interface LevelConfig {
  level: number;
  name: string;
  subtitle: string;
  gridSize: number; // Always odd: 9, 11, 13, 15, 17...
  appleCount: number;
  goldenApples: number;
  wolves: WolfArchetype[];
  wolfBaseSpeed: number;
  wolfSightRange: number; // in world meters
  loopRatio: number; // extra wall openings so maze has escape loops
  targetTimeSec: number;
  atmosphere: LevelAtmosphere;
}

export interface AppleEntity {
  id: number;
  col: number;
  row: number;
  x: number;
  z: number;
  isGolden: boolean;
  collected: boolean;
}

export interface WolfEntity {
  id: number;
  archetype: WolfArchetype;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  state: WolfBehaviorState;
  stateTimer: number;
  targetCol: number;
  targetRow: number;
  patrolDir: number;
  stridePhase: number;
  alertedOnce: boolean;
}

export interface GeneratedMaze {
  gridSize: number;
  cellSize: number;
  /** 1 = solid forest hedge wall, 0 = walkable woodland path */
  grid: number[][];
  spawn: GridCoord;
  spawnYaw: number;
  cottage: GridCoord;
  cottageFacingYaw: number;
  apples: AppleEntity[];
  wolfSpawns: Array<{ coord: GridCoord; archetype: WolfArchetype }>;
  pathLength: number;
}

export interface LevelClearBreakdown {
  levelCleared: number;
  levelName: string;
  clearTimeSec: number;
  applesCollected: number;
  totalApples: number;
  heartsRemaining: number;
  levelBonus: number;
  timeBonus: number;
  heartBonus: number;
  perfectBasketBonus: number;
  totalLevelPoints: number;
  cumulativeScore: number;
  bestScore: number;
  isNewBest: boolean;
}

export interface DefeatSnapshot {
  levelReached: number;
  levelName: string;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  applesCollected: number;
  totalApples: number;
  distanceToCottage: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  playerName: string;
  currentRunId: string;
  leaderboard: LeaderboardEntry[];
  level: number;
  levelName: string;
  score: number;
  bestScore: number;
  highestLevel: number;
  hearts: number;
  maxHearts: number;
  stamina: number; // 0..1
  applesCollected: number;
  totalApples: number;
  comboCount: number;
  wolfDanger: number; // 0..1 proximity/chase intensity
  wolfChasing: boolean;
  elapsedSec: number;
  speedBoostActive: boolean;
  muted: boolean;
  cameraMode: CameraMode;
  distanceToCottage: number;
  statusBanner: string | null;
  victory: LevelClearBreakdown | null;
  defeat: DefeatSnapshot | null;
}

export interface VirtualInputState {
  forward: boolean;
  backward: boolean;
  turnLeft: boolean;
  turnRight: boolean;
  sprint: boolean;
}
