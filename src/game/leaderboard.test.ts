import test from 'node:test';
import assert from 'node:assert/strict';
import {
  loadLeaderboard,
  loadSavedPlayerName,
  recordRunScore,
  sanitizePlayerName,
  savePlayerName,
  upsertLeaderboardEntry,
  validatePlayerName,
  type LeaderboardEntry,
  type StorageLike,
} from './leaderboard';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

test('validatePlayerName rejects blank names and trims/caps valid names', () => {
  const empty = validatePlayerName('   ');
  assert.equal(empty.valid, false);
  assert.ok(empty.error);

  const ok = validatePlayerName('  Camille   du Bois Enchanté  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.cleaned, 'Camille du Bois');
  assert.ok(ok.cleaned.length <= 16);
  assert.equal(sanitizePlayerName('  Léa  '), 'Léa');
});

test('upsertLeaderboardEntry sorts descending, updates same runId, and caps at Top 10', () => {
  let list: LeaderboardEntry[] = [];
  list = upsertLeaderboardEntry(list, {
    id: 'run-1',
    name: 'Alice',
    score: 1200,
    level: 1,
    apples: 6,
    dateIso: '2026-01-01T10:00:00Z',
  });
  list = upsertLeaderboardEntry(list, {
    id: 'run-2',
    name: 'Léo',
    score: 2500,
    level: 2,
    apples: 12,
    dateIso: '2026-01-01T10:05:00Z',
  });
  // Update run-1 after clearing level 2 -> should replace run-1 instead of duplicating
  list = upsertLeaderboardEntry(list, {
    id: 'run-1',
    name: 'Alice',
    score: 3200,
    level: 2,
    apples: 15,
    dateIso: '2026-01-01T10:10:00Z',
  });

  assert.equal(list.length, 2);
  assert.equal(list[0].name, 'Alice');
  assert.equal(list[0].score, 3200);
  assert.equal(list[1].name, 'Léo');

  // Add 10 more entries and verify Top 10 cap keeps the highest scores
  for (let i = 0; i < 10; i++) {
    list = upsertLeaderboardEntry(list, {
      id: `extra-${i}`,
      name: `Joueur ${i}`,
      score: 500 + i * 100,
      level: 1,
      apples: 4,
      dateIso: '2026-01-02T00:00:00Z',
    });
  }
  assert.equal(list.length, 10);
  assert.equal(list[0].score, 3200);
  assert.equal(list[9].score, 700);
});

test('leaderboard and player name persist cleanly across storage reloads', () => {
  const storage = createMemoryStorage();
  savePlayerName('Camille', storage);
  assert.equal(loadSavedPlayerName(storage), 'Camille');

  recordRunScore(
    {
      id: 'run-a',
      name: 'Camille',
      score: 1850,
      level: 2,
      apples: 11,
      dateIso: '2026-01-03T12:00:00Z',
    },
    storage,
  );

  const reloaded = loadLeaderboard(storage);
  assert.equal(reloaded.length, 1);
  assert.equal(reloaded[0].name, 'Camille');
  assert.equal(reloaded[0].score, 1850);
  assert.equal(reloaded[0].level, 2);
});
