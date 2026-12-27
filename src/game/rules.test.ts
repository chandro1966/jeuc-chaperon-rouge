import test from 'node:test';
import assert from 'node:assert/strict';
import { getLevelConfig } from './levels';
import { generateLevelMaze, gridToWorld } from './maze';
import {
  calculateApplePoints,
  calculateLevelClearBreakdown,
  createWolfEntities,
  hasLineOfSight,
  resolveGridMovement,
  updateWolves,
} from './rules';

test('apple scoring applies combo multiplier up to 3x and rewards golden apples', () => {
  assert.equal(calculateApplePoints(false, 1), 100);
  assert.equal(calculateApplePoints(false, 2), 200);
  assert.equal(calculateApplePoints(false, 3), 300);
  assert.equal(calculateApplePoints(false, 9), 300);
  assert.equal(calculateApplePoints(true, 1), 300);
  assert.equal(calculateApplePoints(true, 2), 600);
});

test('level clear breakdown awards level, speed, heart, and perfect basket bonuses', () => {
  const config = getLevelConfig(2);
  const breakdown = calculateLevelClearBreakdown({
    config,
    clearTimeSec: 30,
    applesCollected: 8,
    totalApples: 8,
    heartsRemaining: 3,
    scoreBeforeClear: 900,
    previousBestScore: 1500,
  });

  assert.equal(breakdown.levelBonus, 1000);
  assert.equal(breakdown.heartBonus, 450);
  assert.equal(breakdown.perfectBasketBonus, 500);
  assert.ok(breakdown.timeBonus > 0);
  assert.equal(breakdown.isNewBest, true);
  assert.equal(breakdown.cumulativeScore, 900 + breakdown.totalLevelPoints);
});

test('circle-vs-grid collision stops penetrating solid walls while allowing smooth sliding', () => {
  const grid = [
    [1, 1, 1],
    [1, 0, 1],
    [1, 0, 1],
  ];
  const center = gridToWorld(1, 1, 3, 4.0);

  // Attempt to push deep into the north wall (row 0) while moving slightly right
  const moved = resolveGridMovement(grid, center.x, center.z, 0.2, -3.5, 0.6, 4.0);
  // North face of cell (1,1) is center.z - 2.0, so player center must stay >= center.z - 2.0 + 0.6
  assert.ok(moved.z >= center.z - 1.41, `Player penetrated north wall: z=${moved.z}`);
});

test('line of sight detects walls between two cells', () => {
  const grid = [
    [1, 1, 1, 1, 1],
    [1, 0, 1, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1],
  ];
  const left = gridToWorld(1, 1, 5, 4.0);
  const right = gridToWorld(3, 1, 5, 4.0);
  const bottomLeft = gridToWorld(1, 2, 5, 4.0);
  const bottomRight = gridToWorld(3, 2, 5, 4.0);

  assert.equal(hasLineOfSight(grid, left.x, left.z, right.x, right.z, 4.0), false);
  assert.equal(hasLineOfSight(grid, bottomLeft.x, bottomLeft.z, bottomRight.x, bottomRight.z, 4.0), true);
});

test('wolf AI enters alert telegraph when spotting player and advances toward target', () => {
  const config = getLevelConfig(3);
  const maze = generateLevelMaze(config);
  const wolves = createWolfEntities(maze, config);
  assert.equal(wolves.length, 3);

  // Place player right beside wolf 0 so it spots player
  const wolf0 = wolves[0];
  const res = updateWolves(wolves, maze, config, { x: wolf0.x + 1.5, z: wolf0.z }, 0, 0.05);
  assert.equal(res.newlyAlerted, true);
  assert.equal(wolf0.state, 'alert');

  // After telegraph duration expires, stalker transitions to chase
  updateWolves(wolves, maze, config, { x: wolf0.x + 1.5, z: wolf0.z }, 0, 0.6);
  assert.equal(wolf0.state, 'chase');
});
