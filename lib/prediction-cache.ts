import type { Fixture, Prediction } from "./types";

const CACHE_KEY = "sportbot_predictions";
const CACHE_TTL_MS = 48 * 60 * 60 * 1000; // 48 hours

export interface CachedPrediction {
  fixtureId: string;
  fixture: Fixture;
  prediction: Prediction;
  cachedAt: string; // ISO string
}

function readCache(): Record<string, CachedPrediction> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeCache(data: Record<string, CachedPrediction>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // Storage full — remove expired entries and retry
    const now = Date.now();
    for (const key of Object.keys(data)) {
      if (now - new Date(data[key].cachedAt).getTime() > CACHE_TTL_MS) {
        delete data[key];
      }
    }
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch {}
  }
}

export function getCachedPrediction(fixtureId: string): CachedPrediction | null {
  const cache = readCache();
  const entry = cache[fixtureId];
  if (!entry) return null;
  // Expire entries older than TTL
  if (Date.now() - new Date(entry.cachedAt).getTime() > CACHE_TTL_MS) {
    delete cache[fixtureId];
    writeCache(cache);
    return null;
  }
  return entry;
}

export function setCachedPrediction(fixture: Fixture, prediction: Prediction) {
  const cache = readCache();
  cache[fixture.id] = {
    fixtureId: fixture.id,
    fixture,
    prediction,
    cachedAt: new Date().toISOString(),
  };
  writeCache(cache);
}

export function getAllCachedPredictions(): CachedPrediction[] {
  const cache = readCache();
  const now = Date.now();
  return Object.values(cache)
    .filter((e) => now - new Date(e.cachedAt).getTime() <= CACHE_TTL_MS)
    .sort(
      (a, b) =>
        new Date(b.cachedAt).getTime() - new Date(a.cachedAt).getTime()
    );
}

export function deleteCachedPrediction(fixtureId: string) {
  const cache = readCache();
  delete cache[fixtureId];
  writeCache(cache);
}

export function clearAllCache() {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {}
}

export function timeAgo(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
