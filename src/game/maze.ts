import { CELL_SIZE, getLevelConfig } from './levels';
import type { AppleEntity, GeneratedMaze, GridCoord, LevelConfig, WorldPos } from './types';

/** Deterministic PRNG (Mulberry32) so tests and levels are reproducible */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gridToWorld(col: number, row: number, gridSize: number, cellSize = CELL_SIZE): WorldPos {
  const half = (gridSize - 1) / 2;
  return {
    x: (col - half) * cellSize,
    z: (row - half) * cellSize,
  };
}

export function worldToGrid(x: number, z: number, gridSize: number, cellSize = CELL_SIZE): GridCoord {
  const half = (gridSize - 1) / 2;
  return {
    col: Math.round(x / cellSize + half),
    row: Math.round(z / cellSize + half),
  };
}

const CARDINAL_DIRS: ReadonlyArray<{ dc: number; dr: number; yaw: number }> = [
  { dc: 0, dr: -1, yaw: 0 }, // North (-Z)
  { dc: 1, dr: 0, yaw: -Math.PI / 2 }, // East (+X)
  { dc: 0, dr: 1, yaw: Math.PI }, // South (+Z)
  { dc: -1, dr: 0, yaw: Math.PI / 2 }, // West (-X)
];

export function computeBfsDistances(grid: number[][], start: GridCoord): number[][] {
  const size = grid.length;
  const dist: number[][] = Array.from({ length: size }, () => Array(size).fill(-1));
  if (grid[start.row]?.[start.col] !== 0) return dist;

  const queue: GridCoord[] = [start];
  dist[start.row][start.col] = 0;

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const nextDist = dist[cur.row][cur.col] + 1;
    for (const dir of CARDINAL_DIRS) {
      const nc = cur.col + dir.dc;
      const nr = cur.row + dir.dr;
      if (nr > 0 && nr < size - 1 && nc > 0 && nc < size - 1 && grid[nr][nc] === 0 && dist[nr][nc] === -1) {
        dist[nr][nc] = nextDist;
        queue.push({ col: nc, row: nr });
      }
    }
  }
  return dist;
}

export function findShortestPath(grid: number[][], start: GridCoord, goal: GridCoord): GridCoord[] {
  const size = grid.length;
  const visited: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const parent: Array<Array<GridCoord | null>> = Array.from({ length: size }, () => Array(size).fill(null));
  const queue: GridCoord[] = [start];
  visited[start.row][start.col] = true;

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.col === goal.col && cur.row === goal.row) {
      const path: GridCoord[] = [];
      let node: GridCoord | null = cur;
      while (node) {
        path.push(node);
        node = parent[node.row][node.col];
      }
      path.reverse();
      return path;
    }

    for (const dir of CARDINAL_DIRS) {
      const nc = cur.col + dir.dc;
      const nr = cur.row + dir.dr;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size && grid[nr][nc] === 0 && !visited[nr][nc]) {
        visited[nr][nc] = true;
        parent[nr][nc] = cur;
        queue.push({ col: nc, row: nr });
      }
    }
  }
  return [];
}

/**
 * Generates a braided forest maze with:
 * - Guaranteed open path from spawn to Grandmother's cottage
 * - Player spawn facing directly down a clear open corridor
 * - Wolves placed at a safe initial BFS distance from player
 * - Red and golden apples distributed across corridors
 */
export function generateLevelMaze(levelOrConfig: number | LevelConfig, seedOffset = 0): GeneratedMaze {
  const config = typeof levelOrConfig === 'number' ? getLevelConfig(levelOrConfig) : levelOrConfig;
  const size = config.gridSize;
  const rng = createSeededRng(config.level * 7919 + 1337 + seedOffset * 101);

  // 1 = wall, 0 = path
  const grid: number[][] = Array.from({ length: size }, () => Array(size).fill(1));

  const spawn: GridCoord = { col: 1, row: size - 2 };
  grid[spawn.row][spawn.col] = 0;

  // Randomized recursive backtracker (iterative stack)
  const stack: GridCoord[] = [spawn];
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const neighbors: Array<{ nc: number; nr: number; wc: number; wr: number }> = [];

    for (const dir of CARDINAL_DIRS) {
      const nc = cur.col + dir.dc * 2;
      const nr = cur.row + dir.dr * 2;
      if (nr > 0 && nr < size - 1 && nc > 0 && nc < size - 1 && grid[nr][nc] === 1) {
        neighbors.push({
          nc,
          nr,
          wc: cur.col + dir.dc,
          wr: cur.row + dir.dr,
        });
      }
    }

    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }

    const pick = neighbors[Math.floor(rng() * neighbors.length)];
    grid[pick.wr][pick.wc] = 0;
    grid[pick.nr][pick.nc] = 0;
    stack.push({ col: pick.nc, row: pick.nr });
  }

  // Braid the maze by removing selected interior walls to form tactical loops
  // so the player can loop around wolves instead of getting trapped in pure dead ends.
  const candidateWalls: GridCoord[] = [];
  for (let r = 1; r < size - 1; r++) {
    for (let c = 1; c < size - 1; c++) {
      if (grid[r][c] !== 1) continue;
      const horizontalPassage = grid[r][c - 1] === 0 && grid[r][c + 1] === 0 && grid[r - 1][c] === 1 && grid[r + 1][c] === 1;
      const verticalPassage = grid[r - 1][c] === 0 && grid[r + 1][c] === 0 && grid[r][c - 1] === 1 && grid[r][c + 1] === 1;
      if (horizontalPassage || verticalPassage) {
        candidateWalls.push({ col: c, row: r });
      }
    }
  }

  // Shuffle candidates
  for (let i = candidateWalls.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidateWalls[i];
    candidateWalls[i] = candidateWalls[j];
    candidateWalls[j] = tmp;
  }

  const wallsToOpen = Math.max(2, Math.floor(candidateWalls.length * config.loopRatio));
  for (let i = 0; i < Math.min(wallsToOpen, candidateWalls.length); i++) {
    const w = candidateWalls[i];
    grid[w.row][w.col] = 0;
  }

  // Compute BFS distances from spawn
  const dists = computeBfsDistances(grid, spawn);

  // Place Grandmother's cottage at the farthest reachable tile (prefer upper-right quadrant)
  let cottage: GridCoord = { col: size - 2, row: 1 };
  let bestScore = -1;
  for (let r = 1; r < size - 1; r++) {
    for (let c = 1; c < size - 1; c++) {
      const d = dists[r][c];
      if (d <= 0) continue;
      // Slight preference for odd-odd intersections so cottage has clear entry space
      const cornerBonus = c >= size - 3 && r <= 2 ? 2.5 : 0;
      const score = d + cornerBonus;
      if (score > bestScore) {
        bestScore = score;
        cottage = { col: c, row: r };
      }
    }
  }

  const shortestPath = findShortestPath(grid, spawn, cottage);
  const pathLength = Math.max(1, shortestPath.length - 1);

  // Pick spawn yaw pointing strictly down the longest immediate open corridor
  // (preferring the first step along the shortest path toward Grandma's house)
  let spawnYaw = 0;
  if (shortestPath.length >= 2) {
    const step = shortestPath[1];
    const dc = step.col - spawn.col;
    const dr = step.row - spawn.row;
    const matched = CARDINAL_DIRS.find((d) => d.dc === dc && d.dr === dr);
    if (matched) spawnYaw = matched.yaw;
  } else {
    for (const dir of CARDINAL_DIRS) {
      if (grid[spawn.row + dir.dr]?.[spawn.col + dir.dc] === 0) {
        spawnYaw = dir.yaw;
        break;
      }
    }
  }

  // Cottage faces the open corridor entering it
  let cottageFacingYaw = Math.PI;
  for (const dir of CARDINAL_DIRS) {
    if (grid[cottage.row + dir.dr]?.[cottage.col + dir.dc] === 0) {
      cottageFacingYaw = Math.atan2(dir.dc, dir.dr);
      break;
    }
  }

  // Collect all walkable cells excluding spawn and cottage
  const walkable: Array<GridCoord & { dist: number }> = [];
  for (let r = 1; r < size - 1; r++) {
    for (let c = 1; c < size - 1; c++) {
      if (grid[r][c] !== 0) continue;
      if (c === spawn.col && r === spawn.row) continue;
      if (c === cottage.col && r === cottage.row) continue;
      if (dists[r][c] > 0) {
        walkable.push({ col: c, row: r, dist: dists[r][c] });
      }
    }
  }

  // Place apples: first guarantee 1 apple right down the initial corridor (2-3 tiles ahead)
  // as an immediate visual breadcrumb and reward!
  const usedAppleCells = new Set<string>();
  const apples: AppleEntity[] = [];

  if (shortestPath.length > 3) {
    const breadcrumb = shortestPath[2];
    const pos = gridToWorld(breadcrumb.col, breadcrumb.row, size, CELL_SIZE);
    apples.push({
      id: 0,
      col: breadcrumb.col,
      row: breadcrumb.row,
      x: pos.x,
      z: pos.z,
      isGolden: false,
      collected: false,
    });
    usedAppleCells.add(`${breadcrumb.col},${breadcrumb.row}`);
  }

  const shuffledWalkable = [...walkable];
  for (let i = shuffledWalkable.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = shuffledWalkable[i];
    shuffledWalkable[i] = shuffledWalkable[j];
    shuffledWalkable[j] = tmp;
  }

  const totalApplesTarget = Math.min(config.appleCount, walkable.length);
  for (const cell of shuffledWalkable) {
    if (apples.length >= totalApplesTarget) break;
    const key = `${cell.col},${cell.row}`;
    if (usedAppleCells.has(key)) continue;
    // Keep slight spacing between apples when possible
    const tooClose = apples.some(
      (a) => Math.abs(a.col - cell.col) + Math.abs(a.row - cell.row) < 2,
    );
    if (tooClose && apples.length < walkable.length * 0.35) continue;

    const pos = gridToWorld(cell.col, cell.row, size, CELL_SIZE);
    apples.push({
      id: apples.length,
      col: cell.col,
      row: cell.row,
      x: pos.x,
      z: pos.z,
      isGolden: false,
      collected: false,
    });
    usedAppleCells.add(key);
  }

  // Fill any remaining apple slots if spacing skipped some
  for (const cell of shuffledWalkable) {
    if (apples.length >= totalApplesTarget) break;
    const key = `${cell.col},${cell.row}`;
    if (usedAppleCells.has(key)) continue;
    const pos = gridToWorld(cell.col, cell.row, size, CELL_SIZE);
    apples.push({
      id: apples.length,
      col: cell.col,
      row: cell.row,
      x: pos.x,
      z: pos.z,
      isGolden: false,
      collected: false,
    });
    usedAppleCells.add(key);
  }

  // Promote farthest non-breadcrumb apples to Golden Apples
  const nonFirstApples = apples
    .slice(1)
    .sort((a, b) => dists[b.row][b.col] - dists[a.row][a.col]);
  for (let i = 0; i < Math.min(config.goldenApples, nonFirstApples.length); i++) {
    nonFirstApples[i].isGolden = true;
  }

  // Place wolves safely far from player spawn (BFS distance >= 6, or >= half pathLength)
  const minSafeDist = Math.max(5, Math.min(8, Math.floor(pathLength * 0.45)));
  const wolfCandidates = walkable
    .filter((c) => c.dist >= minSafeDist)
    .sort((a, b) => b.dist - a.dist);

  const wolfSpawns: GeneratedMaze['wolfSpawns'] = [];
  const usedWolfCells = new Set<string>();

  for (let i = 0; i < config.wolves.length; i++) {
    const archetype = config.wolves[i];
    // Spread wolves out from each other as well as from spawn
    let chosen: GridCoord | null = null;
    for (const cand of wolfCandidates) {
      const key = `${cand.col},${cand.row}`;
      if (usedWolfCells.has(key)) continue;
      const farFromOthers = wolfSpawns.every(
        (w) => Math.abs(w.coord.col - cand.col) + Math.abs(w.coord.row - cand.row) >= 4,
      );
      if (farFromOthers) {
        chosen = { col: cand.col, row: cand.row };
        usedWolfCells.add(key);
        break;
      }
    }
    if (!chosen && wolfCandidates.length > 0) {
      const fallback = wolfCandidates[i % wolfCandidates.length];
      chosen = { col: fallback.col, row: fallback.row };
    }
    if (chosen) {
      wolfSpawns.push({ coord: chosen, archetype });
    }
  }

  return {
    gridSize: size,
    cellSize: CELL_SIZE,
    grid,
    spawn,
    spawnYaw,
    cottage,
    cottageFacingYaw,
    apples,
    wolfSpawns,
    pathLength,
  };
}
