import test from 'node:test';
import assert from 'node:assert/strict';
import { getLevelConfig } from './levels';
import { computeBfsDistances, findShortestPath, generateLevelMaze, gridToWorld, worldToGrid } from './maze';

test('progressive levels scale maze size, wolf count, speed, and apples', () => {
  const lvl1 = getLevelConfig(1);
  const lvl3 = getLevelConfig(3);
  const lvl5 = getLevelConfig(5);

  assert.equal(lvl1.gridSize, 9);
  assert.equal(lvl3.gridSize, 13);
  assert.equal(lvl5.gridSize, 17);
  assert.ok(lvl3.wolves.length > lvl1.wolves.length);
  assert.ok(lvl5.wolfBaseSpeed > lvl1.wolfBaseSpeed);
  assert.ok(lvl5.appleCount > lvl1.appleCount);
  assert.ok(lvl3.wolves.includes('ambusher'));
  assert.ok(lvl3.wolves.includes('sprinter'));
});

test('generated maze always has solid perimeter, open path to cottage, and clear spawn heading', () => {
  for (let level = 1; level <= 5; level++) {
    const maze = generateLevelMaze(level);
    const s = maze.gridSize;

    // Outer perimeter must be solid hedges
    for (let i = 0; i < s; i++) {
      assert.equal(maze.grid[0][i], 1);
      assert.equal(maze.grid[s - 1][i], 1);
      assert.equal(maze.grid[i][0], 1);
      assert.equal(maze.grid[i][s - 1], 1);
    }

    // Spawn and cottage must be walkable
    assert.equal(maze.grid[maze.spawn.row][maze.spawn.col], 0);
    assert.equal(maze.grid[maze.cottage.row][maze.cottage.col], 0);

    // Guaranteed shortest path from spawn to Grandmother's house
    const path = findShortestPath(maze.grid, maze.spawn, maze.cottage);
    assert.ok(path.length >= 5, `Level ${level} path should exist and have meaningful length`);

    // Spawn yaw must face directly into an open walkable tile (never a wall)
    const forwardCol = maze.spawn.col + Math.round(-Math.sin(maze.spawnYaw));
    const forwardRow = maze.spawn.row + Math.round(-Math.cos(maze.spawnYaw));
    assert.equal(
      maze.grid[forwardRow][forwardCol],
      0,
      `Level ${level} spawn must face open corridor, not a wall`,
    );

    // Every apple is placed on a walkable cell
    assert.ok(maze.apples.length >= 6);
    for (const apple of maze.apples) {
      assert.equal(maze.grid[apple.row][apple.col], 0);
    }

    // Wolves spawn far enough from player so opening seconds are safe
    const dists = computeBfsDistances(maze.grid, maze.spawn);
    assert.ok(maze.wolfSpawns.length >= 1);
    for (const w of maze.wolfSpawns) {
      assert.equal(maze.grid[w.coord.row][w.coord.col], 0);
      assert.ok(
        dists[w.coord.row][w.coord.col] >= 5,
        `Level ${level} wolf spawned too close (${dists[w.coord.row][w.coord.col]})`,
      );
    }
  }
});

test('gridToWorld and worldToGrid round-trip accurately', () => {
  const pos = gridToWorld(3, 5, 11);
  const back = worldToGrid(pos.x, pos.z, 11);
  assert.deepEqual(back, { col: 3, row: 5 });
});
