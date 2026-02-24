import type { Fixture, Odds, BestOdds, TotalLine, SpreadLine, SportKey } from "./types";

const BASE_URL = "https://api.the-odds-api.com/v4";

interface OddsApiOutcome {
  name: string;
  price: number;
  point?: number;
}

interface OddsApiMarket {
  key: string;
  outcomes: OddsApiOutcome[];
}

interface OddsApiBookmaker {
  title: string;   // e.g. "Bet365", "William Hill"
  markets: OddsApiMarket[];
}

interface OddsApiEvent {
  id: string;
  home_team: string;
  away_team: string;
  commence_time: string;
  bookmakers: OddsApiBookmaker[];
}

interface OddsApiSport {
  key: string;
  active: boolean;
}

/** Best odds for each H2H outcome across ALL bookmakers (highest price wins). */
function extractBestOdds(
  bookmakers: OddsApiBookmaker[],
  homeTeam: string,
  awayTeam: string
): { odds: Odds; bestOdds: BestOdds } {
  let bestHome: { odds: number; bm: string } | null = null;
  let bestDraw: { odds: number; bm: string } | null = null;
  let bestAway: { odds: number; bm: string } | null = null;

  for (const bm of bookmakers ?? []) {
    const market = bm.markets.find((m) => m.key === "h2h");
    if (!market) continue;

    for (const o of market.outcomes) {
      if (o.name === homeTeam) {
        if (!bestHome || o.price > bestHome.odds) bestHome = { odds: o.price, bm: bm.title };
      } else if (o.name === awayTeam) {
        if (!bestAway || o.price > bestAway.odds) bestAway = { odds: o.price, bm: bm.title };
      } else {
        // draw outcome
        if (!bestDraw || o.price > bestDraw.odds) bestDraw = { odds: o.price, bm: bm.title };
      }
    }
  }

  return {
    odds: {
      home: bestHome?.odds ?? null,
      draw: bestDraw?.odds ?? null,
      away: bestAway?.odds ?? null,
    },
    bestOdds: {
      home: bestHome ? { odds: bestHome.odds, bookmaker: bestHome.bm } : null,
      draw: bestDraw ? { odds: bestDraw.odds, bookmaker: bestDraw.bm } : null,
      away: bestAway ? { odds: bestAway.odds, bookmaker: bestAway.bm } : null,
    },
  };
}

/** Pick the first bookmaker that has h2h (used for totals/spreads fallback). */
function firstBookmaker(bookmakers: OddsApiBookmaker[]): OddsApiBookmaker | null {
  return bookmakers?.find((b) => b.markets.some((m) => m.key === "h2h")) ?? bookmakers?.[0] ?? null;
}

function extractTotals(bm: OddsApiBookmaker | null): TotalLine | null {
  if (!bm) return null;
  const market = bm.markets.find((m) => m.key === "totals");
  if (!market) return null;
  const over = market.outcomes.find((o) => o.name === "Over");
  const under = market.outcomes.find((o) => o.name === "Under");
  if (!over && !under) return null;
  return {
    point: over?.point ?? under?.point ?? 0,
    over: over?.price ?? null,
    under: under?.price ?? null,
  };
}

function extractSpreads(bm: OddsApiBookmaker | null, homeTeam: string): SpreadLine | null {
  if (!bm) return null;
  const market = bm.markets.find((m) => m.key === "spreads");
  if (!market) return null;
  const homeOut = market.outcomes.find((o) => o.name === homeTeam);
  const awayOut = market.outcomes.find((o) => o.name !== homeTeam);
  if (!homeOut && !awayOut) return null;
  return {
    homePoint: homeOut?.point ?? 0,
    home: homeOut?.price ?? null,
    away: awayOut?.price ?? null,
  };
}

export async function fetchAvailableSportKeys(): Promise<string[]> {
  const apiKey = process.env.ODDS_API_KEY;
  if (!apiKey) throw new Error("ODDS_API_KEY is not configured");

  const url = new URL(`${BASE_URL}/sports`);
  url.searchParams.set("apiKey", apiKey);

  const response = await fetch(url.toString(), { next: { revalidate: 3600 } });
  if (!response.ok) throw new Error(`Odds API error ${response.status}`);

  const sports: OddsApiSport[] = await response.json();
  return sports.filter((s) => s.active).map((s) => s.key);
}

export async function fetchFixtures(sport: SportKey): Promise<Fixture[]> {
  const apiKey = process.env.ODDS_API_KEY;
  if (!apiKey) throw new Error("ODDS_API_KEY is not configured");

  const url = new URL(`${BASE_URL}/sports/${sport}/odds`);
  url.searchParams.set("apiKey", apiKey);
  url.searchParams.set("regions", "uk,us");
  url.searchParams.set("markets", "h2h,totals,spreads");
  url.searchParams.set("dateFormat", "iso");
  url.searchParams.set("oddsFormat", "decimal");

  const response = await fetch(url.toString(), { next: { revalidate: 300 } });

  if (!response.ok) {
    const json = await response.json().catch(() => null);
    if (response.status === 404 && json?.error_code === "UNKNOWN_SPORT") {
      throw new Error("OFF_SEASON");
    }
    throw new Error(`Odds API error ${response.status}: ${JSON.stringify(json)}`);
  }

  const events: OddsApiEvent[] = await response.json();

  return events.map((event) => {
    const { odds, bestOdds } = extractBestOdds(event.bookmakers, event.home_team, event.away_team);
    const bm = firstBookmaker(event.bookmakers);
    return {
      id: event.id,
      homeTeam: event.home_team,
      awayTeam: event.away_team,
      commenceTime: event.commence_time,
      sport,
      odds,
      bestOdds,
      totals: extractTotals(bm),
      spreads: extractSpreads(bm, event.home_team),
    };
  });
}
