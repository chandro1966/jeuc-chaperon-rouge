export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  level: number;
  apples: number;
  dateIso: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const MAX_LEADERBOARD_ENTRIES = 10;
export const MAX_PLAYER_NAME_LENGTH = 16;

const STORAGE_KEY_LEADERBOARD = 'chaperon_rouge_3d_leaderboard_v1';
const STORAGE_KEY_PLAYER_NAME = 'chaperon_rouge_3d_player_name_v1';

export function sanitizePlayerName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_PLAYER_NAME_LENGTH).trim();
}

export function validatePlayerName(raw: string): { valid: boolean; cleaned: string; error?: string } {
  const cleaned = sanitizePlayerName(raw);
  if (cleaned.length === 0) {
    return {
      valid: false,
      cleaned: '',
      error: 'Veuillez entrer un nom de joueur.',
    };
  }
  return { valid: true, cleaned };
}

export function sortLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.level !== a.level) return b.level - a.level;
    return b.dateIso.localeCompare(a.dateIso);
  });
}

/**
 * Inserts or updates an entry by `id` (so continuing from Level 1 -> Level 2 -> Level 3
 * updates the same run instead of duplicating rows), sorts descending by score, and caps at Top 10.
 */
export function upsertLeaderboardEntry(
  entries: LeaderboardEntry[],
  candidate: LeaderboardEntry,
  maxEntries = MAX_LEADERBOARD_ENTRIES,
): LeaderboardEntry[] {
  const cleanedName = sanitizePlayerName(candidate.name);
  if (!cleanedName) return sortLeaderboard(entries).slice(0, maxEntries);

  const normalized: LeaderboardEntry = {
    ...candidate,
    name: cleanedName,
    score: Math.max(0, Math.round(candidate.score)),
    level: Math.max(1, Math.round(candidate.level)),
    apples: Math.max(0, Math.round(candidate.apples)),
  };

  const existingIdx = entries.findIndex((e) => e.id === normalized.id);
  const next = [...entries];
  if (existingIdx >= 0) {
    next[existingIdx] = normalized;
  } else {
    next.push(normalized);
  }

  return sortLeaderboard(next).slice(0, maxEntries);
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadSavedPlayerName(storage: StorageLike | null = getDefaultStorage()): string {
  if (!storage) return '';
  try {
    return sanitizePlayerName(storage.getItem(STORAGE_KEY_PLAYER_NAME) ?? '');
  } catch {
    return '';
  }
}

export function savePlayerName(name: string, storage: StorageLike | null = getDefaultStorage()): string {
  const cleaned = sanitizePlayerName(name);
  if (!storage) return cleaned;
  try {
    storage.setItem(STORAGE_KEY_PLAYER_NAME, cleaned);
  } catch {
    // Ignore storage errors
  }
  return cleaned;
}

export function loadLeaderboard(storage: StorageLike | null = getDefaultStorage()): LeaderboardEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEY_LEADERBOARD);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: LeaderboardEntry[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.score === 'number' &&
        Number.isFinite(item.score)
      ) {
        const cleaned = sanitizePlayerName(item.name);
        if (!cleaned) continue;
        valid.push({
          id: item.id,
          name: cleaned,
          score: Math.max(0, Math.round(item.score)),
          level: typeof item.level === 'number' && item.level >= 1 ? Math.round(item.level) : 1,
          apples: typeof item.apples === 'number' && item.apples >= 0 ? Math.round(item.apples) : 0,
          dateIso: typeof item.dateIso === 'string' ? item.dateIso : new Date().toISOString(),
        });
      }
    }
    return sortLeaderboard(valid).slice(0, MAX_LEADERBOARD_ENTRIES);
  } catch {
    return [];
  }
}

export function saveLeaderboard(
  entries: LeaderboardEntry[],
  storage: StorageLike | null = getDefaultStorage(),
): LeaderboardEntry[] {
  const sorted = sortLeaderboard(entries).slice(0, MAX_LEADERBOARD_ENTRIES);
  if (!storage) return sorted;
  try {
    storage.setItem(STORAGE_KEY_LEADERBOARD, JSON.stringify(sorted));
  } catch {
    // Ignore storage quota errors
  }
  return sorted;
}

export function recordRunScore(
  entry: Omit<LeaderboardEntry, 'dateIso'> & { dateIso?: string },
  storage: StorageLike | null = getDefaultStorage(),
): LeaderboardEntry[] {
  const current = loadLeaderboard(storage);
  const updated = upsertLeaderboardEntry(current, {
    ...entry,
    dateIso: entry.dateIso ?? new Date().toISOString(),
  });
  return saveLeaderboard(updated, storage);
}
