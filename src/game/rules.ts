import { CELL_SIZE, PLAYER_RADIUS } from './levels';
import { findShortestPath, gridToWorld, worldToGrid } from './maze';
import type {
  GeneratedMaze,
  GridCoord,
  LevelClearBreakdown,
  LevelConfig,
  WolfArchetype,
  WolfEntity,
  WorldPos,
} from './types';

export const APPLE_BASE_POINTS = 100;
export const GOLDEN_APPLE_POINTS = 300;
export const COMBO_WINDOW_SEC = 4.5;
export const MAX_COMBO_MULTIPLIER = 3;

export function calculateApplePoints(isGolden: boolean, comboCount: number): number {
  const base = isGolden ? GOLDEN_APPLE_POINTS : APPLE_BASE_POINTS;
  const multiplier = Math.min(MAX_COMBO_MULTIPLIER, Math.max(1, comboCount));
  return base * multiplier;
}

export function calculateLevelClearBreakdown(params: {
  config: LevelConfig;
  clearTimeSec: number;
  applesCollected: number;
  totalApples: number;
  heartsRemaining: number;
  scoreBeforeClear: number;
  previousBestScore: number;
}): LevelClearBreakdown {
  const levelBonus = 500 * params.config.level;
  const secondsSaved = Math.max(0, Math.round(params.config.targetTimeSec - params.clearTimeSec));
  const timeBonus = secondsSaved * 15;
  const heartBonus = Math.max(0, params.heartsRemaining) * 150;
  const perfectBasketBonus =
    params.totalApples > 0 && params.applesCollected >= params.totalApples ? 500 : 0;

  const totalLevelPoints = levelBonus + timeBonus + heartBonus + perfectBasketBonus;
  const cumulativeScore = params.scoreBeforeClear + totalLevelPoints;
  const isNewBest = cumulativeScore > params.previousBestScore;
  const bestScore = Math.max(cumulativeScore, params.previousBestScore);

  return {
    levelCleared: params.config.level,
    levelName: params.config.name,
    clearTimeSec: Math.round(params.clearTimeSec),
    applesCollected: params.applesCollected,
    totalApples: params.totalApples,
    heartsRemaining: params.heartsRemaining,
    levelBonus,
    timeBonus,
    heartBonus,
    perfectBasketBonus,
    totalLevelPoints,
    cumulativeScore,
    bestScore,
    isNewBest,
  };
}

export function isWallCell(grid: number[][], col: number, row: number): boolean {
  if (row < 0 || row >= grid.length || col < 0 || col >= grid.length) return true;
  return grid[row][col] === 1;
}

/**
 * Circle vs tile-grid collision resolution with smooth axis sliding.
 * Prevents snagging on hedge corners and tunneling at high speeds.
 */
export function resolveGridMovement(
  grid: number[][],
  curX: number,
  curZ: number,
  deltaX: number,
  deltaZ: number,
  radius = PLAYER_RADIUS,
  cellSize = CELL_SIZE,
): WorldPos {
  const gridSize = grid.length;
  const halfGrid = (gridSize - 1) / 2;
  const halfCell = cellSize / 2;

  let nextX = curX + deltaX;
  let nextZ = curZ + deltaZ;

  // Iterative push-out against neighboring solid cells (2 passes handle corners cleanly)
  for (let pass = 0; pass < 2; pass++) {
    const centerCol = Math.round(nextX / cellSize + halfGrid);
    const centerRow = Math.round(nextZ / cellSize + halfGrid);

    for (let r = centerRow - 1; r <= centerRow + 1; r++) {
      for (let c = centerCol - 1; c <= centerCol + 1; c++) {
        if (!isWallCell(grid, c, r)) continue;

        const cellCenterX = (c - halfGrid) * cellSize;
        const cellCenterZ = (r - halfGrid) * cellSize;
        const minX = cellCenterX - halfCell;
        const maxX = cellCenterX + halfCell;
        const minZ = cellCenterZ - halfCell;
        const maxZ = cellCenterZ + halfCell;

        const closestX = Math.max(minX, Math.min(nextX, maxX));
        const closestZ = Math.max(minZ, Math.min(nextZ, maxZ));
        const dx = nextX - closestX;
        const dz = nextZ - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = radius - dist;
            nextX += (dx / dist) * push;
            nextZ += (dz / dist) * push;
          } else {
            // Center is inside wall cell; push out along shortest axis
            const overlapLeft = Math.abs(nextX - minX);
            const overlapRight = Math.abs(maxX - nextX);
            const overlapTop = Math.abs(nextZ - minZ);
            const overlapBottom = Math.abs(maxZ - nextZ);
            const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
            if (minOverlap === overlapLeft) nextX = minX - radius;
            else if (minOverlap === overlapRight) nextX = maxX + radius;
            else if (minOverlap === overlapTop) nextZ = minZ - radius;
            else nextZ = maxZ + radius;
          }
        }
      }
    }
  }

  return { x: nextX, z: nextZ };
}

/**
 * Checks whether a clear line of sight exists between two world points in the maze.
 */
export function hasLineOfSight(
  grid: number[][],
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cellSize = CELL_SIZE,
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) return true;

  const steps = Math.ceil(dist / (cellSize * 0.25));
  const gridSize = grid.length;

  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = ax + dx * t;
    const pz = az + dz * t;
    const cell = worldToGrid(px, pz, gridSize, cellSize);
    if (isWallCell(grid, cell.col, cell.row)) {
      return false;
    }
  }
  return true;
}

export function createWolfEntities(maze: GeneratedMaze, config: LevelConfig): WolfEntity[] {
  return maze.wolfSpawns.map((spawn, idx) => {
    const world = gridToWorld(spawn.coord.col, spawn.coord.row, maze.gridSize, maze.cellSize);
    const speedFactor =
      spawn.archetype === 'sprinter' ? 1.18 : spawn.archetype === 'ambusher' ? 0.94 : 1.0;

    return {
      id: idx,
      archetype: spawn.archetype,
      x: world.x,
      z: world.z,
      yaw: 0,
      speed: config.wolfBaseSpeed * speedFactor,
      state: 'patrol',
      stateTimer: 0,
      targetCol: spawn.coord.col,
      targetRow: spawn.coord.row,
      patrolDir: idx % 4,
      stridePhase: idx * 1.7,
      alertedOnce: false,
    };
  });
}

const PATROL_DELTAS: ReadonlyArray<{ dc: number; dr: number }> = [
  { dc: 0, dr: -1 },
  { dc: 1, dr: 0 },
  { dc: 0, dr: 1 },
  { dc: -1, dr: 0 },
];

function pickNextPatrolCell(grid: number[][], cur: GridCoord, preferDir: number): { coord: GridCoord; dir: number } {
  // Try straight, left, right, then reverse
  const order = [preferDir, (preferDir + 1) % 4, (preferDir + 3) % 4, (preferDir + 2) % 4];
  for (const dir of order) {
    const d = PATROL_DELTAS[dir];
    const nc = cur.col + d.dc;
    const nr = cur.row + d.dr;
    if (!isWallCell(grid, nc, nr)) {
      return { coord: { col: nc, row: nr }, dir };
    }
  }
  return { coord: cur, dir: preferDir };
}

function getAmbushTarget(
  grid: number[][],
  playerCell: GridCoord,
  playerYaw: number,
): GridCoord {
  // Predict 2 cells ahead of player's facing direction if walkable
  const forwardX = -Math.sin(playerYaw);
  const forwardZ = -Math.cos(playerYaw);
  const dc = Math.abs(forwardX) > Math.abs(forwardZ) ? Math.sign(forwardX) : 0;
  const dr = Math.abs(forwardZ) >= Math.abs(forwardX) ? Math.sign(forwardZ) : 0;

  for (let steps = 3; steps >= 1; steps--) {
    const tc = playerCell.col + dc * steps;
    const tr = playerCell.row + dr * steps;
    if (!isWallCell(grid, tc, tr)) {
      return { col: tc, row: tr };
    }
  }
  return playerCell;
}

export interface WolfTickResult {
  newlyAlerted: boolean;
  minDistanceToPlayer: number;
  anyChasing: boolean;
}

/**
 * Advances all wolves with 3 genuinely distinct AI policies:
 * - stalker: patrols corridors; upon line-of-sight enters brief howl telegraph ('alert' 0.45s) then BFS chases
 * - ambusher: intercepts intersections ahead of Red Riding Hood's heading; crouches ('alert' 0.4s) when close
 * - sprinter: patrols steadily; on spotting player winds up ('alert' 0.55s) then bursts down straightaways ('charge') before brief 'recover'
 */
export function updateWolves(
  wolves: WolfEntity[],
  maze: GeneratedMaze,
  config: LevelConfig,
  playerPos: WorldPos,
  playerYaw: number,
  dt: number,
): WolfTickResult {
  const playerCell = worldToGrid(playerPos.x, playerPos.z, maze.gridSize, maze.cellSize);
  let newlyAlerted = false;
  let minDistanceToPlayer = Infinity;
  let anyChasing = false;

  for (const wolf of wolves) {
    const distToPlayer = Math.hypot(playerPos.x - wolf.x, playerPos.z - wolf.z);
    if (distToPlayer < minDistanceToPlayer) minDistanceToPlayer = distToPlayer;

    const sightRange =
      wolf.archetype === 'sprinter' ? config.wolfSightRange * 1.15 : config.wolfSightRange;
    const canSeePlayer =
      distToPlayer <= sightRange &&
      hasLineOfSight(maze.grid, wolf.x, wolf.z, playerPos.x, playerPos.z, maze.cellSize);

    const wolfCell = worldToGrid(wolf.x, wolf.z, maze.gridSize, maze.cellSize);

    // State machine transitions
    if (wolf.state === 'patrol') {
      if (canSeePlayer || distToPlayer < maze.cellSize * 1.65) {
        wolf.state = 'alert';
        wolf.stateTimer = wolf.archetype === 'sprinter' ? 0.55 : 0.42;
        newlyAlerted = true;
      }
    } else if (wolf.state === 'alert') {
      // Windup telegraph: face player and growl/crouch before lunging
      wolf.yaw = Math.atan2(playerPos.x - wolf.x, playerPos.z - wolf.z);
      wolf.stateTimer -= dt;
      if (wolf.stateTimer <= 0) {
        if (wolf.archetype === 'sprinter') {
          wolf.state = 'charge';
          wolf.stateTimer = 2.1;
        } else {
          wolf.state = 'chase';
          wolf.stateTimer = wolf.archetype === 'ambusher' ? 5.5 : 4.5;
        }
      }
      anyChasing = true;
      continue;
    } else if (wolf.state === 'charge') {
      wolf.stateTimer -= dt;
      anyChasing = true;
      if (wolf.stateTimer <= 0) {
        wolf.state = 'recover';
        wolf.stateTimer = 0.85;
      }
    } else if (wolf.state === 'recover') {
      wolf.stateTimer -= dt;
      if (wolf.stateTimer <= 0) {
        wolf.state = canSeePlayer ? 'chase' : 'patrol';
        wolf.stateTimer = 3.0;
      }
      continue;
    } else if (wolf.state === 'chase') {
      if (canSeePlayer) {
        wolf.stateTimer = wolf.archetype === 'ambusher' ? 5.0 : 4.2;
      } else {
        wolf.stateTimer -= dt;
        if (wolf.stateTimer <= 0) {
          wolf.state = 'patrol';
        }
      }
      anyChasing = true;
    }

    // Choose target waypoint cell
    const targetWorld = gridToWorld(wolf.targetCol, wolf.targetRow, maze.gridSize, maze.cellSize);
    const distToWaypoint = Math.hypot(targetWorld.x - wolf.x, targetWorld.z - wolf.z);

    if (distToWaypoint < 0.25 || isWallCell(maze.grid, wolf.targetCol, wolf.targetRow)) {
      if (wolf.state === 'chase' || wolf.state === 'charge') {
        const goalCell =
          wolf.archetype === 'ambusher' && distToPlayer > maze.cellSize * 1.8
            ? getAmbushTarget(maze.grid, playerCell, playerYaw)
            : playerCell;
        const path = findShortestPath(maze.grid, wolfCell, goalCell);
        if (path.length >= 2) {
          wolf.targetCol = path[1].col;
          wolf.targetRow = path[1].row;
        } else {
          const next = pickNextPatrolCell(maze.grid, wolfCell, wolf.patrolDir);
          wolf.targetCol = next.coord.col;
          wolf.targetRow = next.coord.row;
          wolf.patrolDir = next.dir;
        }
      } else {
        const next = pickNextPatrolCell(maze.grid, wolfCell, wolf.patrolDir);
        wolf.targetCol = next.coord.col;
        wolf.targetRow = next.coord.row;
        wolf.patrolDir = next.dir;
      }
    }

    // Move smoothly toward waypoint
    const wp = gridToWorld(wolf.targetCol, wolf.targetRow, maze.gridSize, maze.cellSize);
    const dx = wp.x - wolf.x;
    const dz = wp.z - wolf.z;
    const len = Math.hypot(dx, dz);

    let activeSpeed = wolf.speed;
    if (wolf.state === 'patrol') activeSpeed *= 0.72;
    else if (wolf.state === 'charge') activeSpeed *= 1.38;
    else if (wolf.state === 'chase') activeSpeed *= 1.06;

    if (len > 0.01) {
      const step = Math.min(len, activeSpeed * dt);
      const vx = (dx / len) * step;
      const vz = (dz / len) * step;
      const resolved = resolveGridMovement(maze.grid, wolf.x, wolf.z, vx, vz, 0.55, maze.cellSize);
      wolf.x = resolved.x;
      wolf.z = resolved.z;
      wolf.yaw = Math.atan2(dx, dz);
      wolf.stridePhase += step * 2.4;
    }
  }

  return {
    newlyAlerted,
    minDistanceToPlayer,
    anyChasing,
  };
}

export function getWolfArchetypeLabel(archetype: WolfArchetype): string {
  if (archetype === 'ambusher') return 'Loup Guetteur';
  if (archetype === 'sprinter') return 'Loup Rapide';
  return 'Loup Rôdeur';
}

const STORAGE_KEY_BEST_SCORE = 'chaperon_rouge_3d_best_score';
const STORAGE_KEY_HIGHEST_LEVEL = 'chaperon_rouge_3d_highest_level';

export function loadPersistedProgress(): { bestScore: number; highestLevel: number } {
  try {
    const rawScore = window.localStorage.getItem(STORAGE_KEY_BEST_SCORE);
    const rawLevel = window.localStorage.getItem(STORAGE_KEY_HIGHEST_LEVEL);
    const bestScore = rawScore ? Math.max(0, parseInt(rawScore, 10) || 0) : 0;
    const highestLevel = rawLevel ? Math.max(1, parseInt(rawLevel, 10) || 1) : 1;
    return { bestScore, highestLevel };
  } catch {
    return { bestScore: 0, highestLevel: 1 };
  }
}

export function savePersistedProgress(bestScore: number, highestLevel: number): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_BEST_SCORE, String(Math.max(0, Math.round(bestScore))));
    window.localStorage.setItem(STORAGE_KEY_HIGHEST_LEVEL, String(Math.max(1, Math.round(highestLevel))));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
