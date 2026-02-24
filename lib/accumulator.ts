import { getAllCachedPredictions } from "./prediction-cache";

export interface AccumulatorLeg {
  fixtureId: string;
  homeTeam: string;
  awayTeam: string;
  commenceTime: string;
  sport: string;
  market: string;
  pick: string;
  odds: number;
  aiConfidence: number;
  edge: number;
  ev: number;
}

export interface Accumulator {
  legs: AccumulatorLeg[];
  combinedOdds: number;
  avgEdge: number;
  avgConfidence: number;
}

const MIN_ODDS = 1.25;
const MAX_ODDS = 2.9;

/**
 * Extract qualifying legs from all cached predictions.
 * One leg per fixture (the best value bet for that fixture).
 * Filters out fixtures that have already started.
 */
export function getQualifyingLegs(
  minConfidence: number,
  minEdge: number
): AccumulatorLeg[] {
  const cached = getAllCachedPredictions();
  const now = Date.now();
  const legsByFixture = new Map<string, AccumulatorLeg>();

  for (const entry of cached) {
    // Skip fixtures that have already started
    if (new Date(entry.fixture.commenceTime).getTime() <= now) continue;

    const valueBets = entry.prediction.valueBets ?? [];
    for (const vb of valueBets) {
      if (
        vb.aiConfidence >= minConfidence &&
        vb.edge >= minEdge &&
        vb.odds >= MIN_ODDS &&
        vb.odds <= MAX_ODDS
      ) {
        const existing = legsByFixture.get(entry.fixtureId);
        // Keep the highest-edge bet per fixture
        if (!existing || vb.edge > existing.edge) {
          legsByFixture.set(entry.fixtureId, {
            fixtureId: entry.fixtureId,
            homeTeam: entry.fixture.homeTeam,
            awayTeam: entry.fixture.awayTeam,
            commenceTime: entry.fixture.commenceTime,
            sport: entry.fixture.sport,
            market: vb.market,
            pick: vb.pick,
            odds: vb.odds,
            aiConfidence: vb.aiConfidence,
            edge: vb.edge,
            ev: vb.ev,
          });
        }
      }
    }
  }

  return Array.from(legsByFixture.values()).sort(
    (a, b) => b.edge - a.edge || b.aiConfidence - a.aiConfidence
  );
}

/**
 * Build the best accumulator whose combined odds fall in [targetMin, targetMax].
 * Tries 2-leg combos first, then 3-leg, then 4-leg.
 * If nothing hits the range, returns the best 2-leg combo anyway.
 */
export function buildBestAccumulator(
  legs: AccumulatorLeg[],
  targetMin: number,
  targetMax: number
): Accumulator | null {
  if (legs.length < 2) return null;

  let best: Accumulator | null = null;

  for (let size = 2; size <= Math.min(4, legs.length); size++) {
    const combos = combinations(legs, size);
    for (const combo of combos) {
      const combinedOdds = combo.reduce((p, l) => p * l.odds, 1);
      if (combinedOdds >= targetMin && combinedOdds <= targetMax) {
        const avgEdge = combo.reduce((s, l) => s + l.edge, 0) / combo.length;
        if (!best || avgEdge > best.avgEdge) {
          best = makeAccumulator(combo, combinedOdds, avgEdge);
        }
      }
    }
    if (best) break; // prefer smallest valid combo
  }

  // Fallback: best 2-leg combo regardless of odds range
  if (!best) {
    const combo = legs.slice(0, 2);
    const combinedOdds = combo.reduce((p, l) => p * l.odds, 1);
    const avgEdge = combo.reduce((s, l) => s + l.edge, 0) / combo.length;
    best = makeAccumulator(combo, combinedOdds, avgEdge);
  }

  return best;
}

function makeAccumulator(
  combo: AccumulatorLeg[],
  combinedOdds: number,
  avgEdge: number
): Accumulator {
  return {
    legs: combo,
    combinedOdds: Math.round(combinedOdds * 100) / 100,
    avgEdge: Math.round(avgEdge * 10) / 10,
    avgConfidence:
      Math.round(
        (combo.reduce((s, l) => s + l.aiConfidence, 0) / combo.length) * 10
      ) / 10,
  };
}

function combinations<T>(arr: T[], size: number): T[][] {
  if (size === 1) return arr.map((x) => [x]);
  const result: T[][] = [];
  for (let i = 0; i <= arr.length - size; i++) {
    for (const rest of combinations(arr.slice(i + 1), size - 1)) {
      result.push([arr[i], ...rest]);
    }
  }
  return result;
}
