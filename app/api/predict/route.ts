import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import type {
  PredictRequest, Prediction, ValueBet, AdditionalPrediction,
  TotalLine, SpreadLine, Odds, TeamForm,
} from "@/lib/types";
import { fetchTeamForm } from "@/lib/stats-api";

const client = new Anthropic();

// ─── Value Bet Calculation ────────────────────────────────────────────────────

function fairProbs(oddsArr: (number | null)[]): (number | null)[] {
  const valid = oddsArr.filter((o): o is number => o !== null && o > 1);
  if (valid.length < 2) return oddsArr.map(() => null);
  const totalImplied = valid.reduce((s, o) => s + 1 / o, 0);
  return oddsArr.map((o) =>
    o !== null && o > 1 ? ((1 / o) / totalImplied) * 100 : null
  );
}

function calcEV(confidencePct: number, odds: number): number {
  const p = confidencePct / 100;
  return p * (odds - 1) - (1 - p);
}

function buildValueBets(
  outcome: string,
  h2hConfidence: number,
  odds: Odds,
  additionalPredictions: AdditionalPrediction[],
  totals: TotalLine | null,
  spreads: SpreadLine | null,
  isSoccer: boolean
): ValueBet[] {
  const valueBets: ValueBet[] = [];

  const h2hOddsArr = isSoccer ? [odds.home, odds.draw, odds.away] : [odds.home, odds.away];
  const h2hFair = fairProbs(h2hOddsArr);
  const outcomeOdds = outcome === "Home Win" ? odds.home : outcome === "Away Win" ? odds.away : odds.draw;
  const outcomeFairIdx = outcome === "Home Win" ? 0 : outcome === "Away Win" ? (isSoccer ? 2 : 1) : 1;
  const outcomeFair = h2hFair[outcomeFairIdx];

  if (outcomeOdds && outcomeFair !== null) {
    const edge = h2hConfidence - outcomeFair;
    const ev = calcEV(h2hConfidence, outcomeOdds);
    if (h2hConfidence >= 55 && edge >= 5 && ev > 0.05) {
      valueBets.push({
        market: "Match Result",
        pick: outcome,
        odds: outcomeOdds,
        aiConfidence: h2hConfidence,
        impliedProbability: Math.round(outcomeFair * 10) / 10,
        edge: Math.round(edge * 10) / 10,
        ev: Math.round(ev * 1000) / 1000,
      });
    }
  }

  if (totals) {
    const [overFair, underFair] = fairProbs([totals.over, totals.under]);
    const totalPred = additionalPredictions.find((p) =>
      p.market.toLowerCase().includes("over") ||
      p.market.toLowerCase().includes("under") ||
      p.market.toLowerCase().includes("total") ||
      p.market.toLowerCase().includes("goal")
    );
    if (totalPred) {
      const isOver = totalPred.pick.toLowerCase().includes("over");
      const pickOdds = isOver ? totals.over : totals.under;
      const pickFair = isOver ? overFair : underFair;
      if (pickOdds && pickFair !== null) {
        const edge = totalPred.confidence - pickFair;
        const ev = calcEV(totalPred.confidence, pickOdds);
        if (totalPred.confidence >= 55 && edge >= 5 && ev > 0.05) {
          valueBets.push({
            market: `Over/Under ${totals.point}`,
            pick: totalPred.pick,
            odds: pickOdds,
            aiConfidence: totalPred.confidence,
            impliedProbability: Math.round(pickFair * 10) / 10,
            edge: Math.round(edge * 10) / 10,
            ev: Math.round(ev * 1000) / 1000,
          });
        }
      }
    }
  }

  if (spreads) {
    const [homeFair, awayFair] = fairProbs([spreads.home, spreads.away]);
    const spreadPred = additionalPredictions.find((p) =>
      p.market.toLowerCase().includes("spread") ||
      p.market.toLowerCase().includes("handicap") ||
      p.market.toLowerCase().includes("puck") ||
      p.market.toLowerCase().includes("run line")
    );
    if (spreadPred) {
      const isHome = spreadPred.pick.toLowerCase().includes("home");
      const pickOdds = isHome ? spreads.home : spreads.away;
      const pickFair = isHome ? homeFair : awayFair;
      if (pickOdds && pickFair !== null) {
        const edge = spreadPred.confidence - pickFair;
        const ev = calcEV(spreadPred.confidence, pickOdds);
        if (spreadPred.confidence >= 55 && edge >= 5 && ev > 0.05) {
          valueBets.push({
            market: `Spread (${spreads.homePoint > 0 ? "+" : ""}${spreads.homePoint})`,
            pick: spreadPred.pick,
            odds: pickOdds,
            aiConfidence: spreadPred.confidence,
            impliedProbability: Math.round(pickFair * 10) / 10,
            edge: Math.round(edge * 10) / 10,
            ev: Math.round(ev * 1000) / 1000,
          });
        }
      }
    }
  }

  return valueBets.sort((a, b) => b.edge - a.edge);
}

// ─── Stats Formatting ─────────────────────────────────────────────────────────

function formatFormSection(homeForm: TeamForm | null, awayForm: TeamForm | null): string {
  if (!homeForm && !awayForm) return "";

  const lines: string[] = ["\nRECENT TEAM FORM (last 5 results):"];

  const formatTeam = (form: TeamForm) => {
    const avg = form.last5.length
      ? `${(form.goalsScored / form.last5.length).toFixed(1)} scored, ${(form.goalsConceded / form.last5.length).toFixed(1)} conceded per game`
      : "";
    const resultsStr = form.last5
      .map((r) => `  ${r.result} ${r.isHome ? "vs" : "@"} ${r.opponent} (${r.goalsFor}-${r.goalsAgainst})`)
      .join("\n");
    return `${form.teamName}: ${form.recentForm} (${form.wins}W ${form.draws}D ${form.losses}L | ${avg})\n${resultsStr}`;
  };

  if (homeForm) lines.push(formatTeam(homeForm));
  if (awayForm) lines.push(formatTeam(awayForm));

  return lines.join("\n");
}

// ─── Prompt Helpers ───────────────────────────────────────────────────────────

function sportLabel(sport: string): string {
  const labels: Record<string, string> = {
    soccer_epl: "English Premier League (Soccer)",
    soccer_spain_la_liga: "Spanish La Liga (Soccer)",
    soccer_germany_bundesliga: "German Bundesliga (Soccer)",
    soccer_italy_serie_a: "Italian Serie A (Soccer)",
    soccer_france_ligue_one: "French Ligue 1 (Soccer)",
    soccer_uefa_champs_league: "UEFA Champions League (Soccer)",
    soccer_uefa_europa_league: "UEFA Europa League (Soccer)",
    soccer_efl_champ: "English Championship (Soccer)",
    soccer_netherlands_eredivisie: "Dutch Eredivisie (Soccer)",
    soccer_portugal_primeira_liga: "Portuguese Primeira Liga (Soccer)",
    soccer_turkey_super_league: "Turkish Süper Lig (Soccer)",
    soccer_belgium_first_div: "Belgian Pro League (Soccer)",
    soccer_scotland_premiership: "Scottish Premiership (Soccer)",
    soccer_mexico_ligamx: "Mexican Liga MX (Soccer)",
    soccer_usa_mls: "MLS (Soccer)",
    soccer_brazil_campeonato: "Brazilian Série A (Soccer)",
    soccer_argentina_primera_division: "Argentine Primera División (Soccer)",
    basketball_nba: "NBA Basketball",
    basketball_ncaab: "NCAA College Basketball",
    americanfootball_nfl: "NFL American Football",
    americanfootball_ncaaf: "NCAA College Football",
    icehockey_nhl: "NHL Ice Hockey",
    baseball_mlb: "MLB Baseball",
  };
  return labels[sport] ?? sport;
}

function formatOddsSection(odds: Odds, totals: TotalLine | null, spreads: SpreadLine | null, sport: string): string {
  const isSoccer = sport.startsWith("soccer");
  const lines: string[] = [];

  const h2h: string[] = [];
  if (odds.home) h2h.push(`Home ${odds.home}`);
  if (odds.draw && isSoccer) h2h.push(`Draw ${odds.draw}`);
  if (odds.away) h2h.push(`Away ${odds.away}`);
  if (h2h.length) lines.push(`Match Result (1X2): ${h2h.join(" | ")}`);

  if (totals) {
    const t: string[] = [];
    if (totals.over) t.push(`Over ${totals.point} @ ${totals.over}`);
    if (totals.under) t.push(`Under ${totals.point} @ ${totals.under}`);
    if (t.length) lines.push(`Over/Under: ${t.join(" | ")}`);
  }

  if (spreads) {
    const s: string[] = [];
    if (spreads.home) s.push(`Home ${spreads.homePoint > 0 ? "+" : ""}${spreads.homePoint} @ ${spreads.home}`);
    const awayPoint = -spreads.homePoint;
    if (spreads.away) s.push(`Away ${awayPoint > 0 ? "+" : ""}${awayPoint} @ ${spreads.away}`);
    if (s.length) lines.push(`Spread/Handicap: ${s.join(" | ")}`);
  }

  return lines.join("\n") || "Not available";
}

function additionalMarketsPrompt(sport: string, totals: TotalLine | null, spreads: SpreadLine | null): string {
  const isSoccer = sport.startsWith("soccer");
  const markets: string[] = [];

  if (isSoccer) {
    markets.push(`1. Both Teams to Score (BTTS): predict "Yes" or "No" with confidence`);
    markets.push(`2. Over/Under ${totals ? totals.point : "2.5"} Goals: predict "Over ${totals ? totals.point : "2.5"}" or "Under ${totals ? totals.point : "2.5"}" with confidence`);
    markets.push(`3. First Half Result: predict "Home Win", "Draw", or "Away Win" with confidence`);
  } else if (sport === "basketball_nba" || sport === "basketball_ncaab") {
    markets.push(`1. Point Spread (Home ${spreads ? (spreads.homePoint > 0 ? "+" : "") + spreads.homePoint : "spread"}): predict "Home" or "Away" covers with confidence`);
    markets.push(`2. Total Points Over/Under ${totals ? totals.point : "total"}: predict "Over" or "Under" with confidence`);
    markets.push(`3. First Half Winner: predict "Home" or "Away" with confidence`);
  } else if (sport === "americanfootball_nfl" || sport === "americanfootball_ncaaf") {
    markets.push(`1. Point Spread (Home ${spreads ? (spreads.homePoint > 0 ? "+" : "") + spreads.homePoint : "spread"}): predict "Home" or "Away" covers with confidence`);
    markets.push(`2. Total Points Over/Under ${totals ? totals.point : "total"}: predict "Over" or "Under" with confidence`);
    markets.push(`3. First Half Winner: predict "Home" or "Away" with confidence`);
  } else if (sport === "icehockey_nhl") {
    markets.push(`1. Puck Line (Home ${spreads ? (spreads.homePoint > 0 ? "+" : "") + spreads.homePoint : "-1.5"}): predict "Home" or "Away" covers with confidence`);
    markets.push(`2. Total Goals Over/Under ${totals ? totals.point : "5.5"}: predict "Over" or "Under" with confidence`);
    markets.push(`3. First Period Winner: predict "Home", "Draw", or "Away" with confidence`);
  } else if (sport === "baseball_mlb") {
    markets.push(`1. Run Line (Home ${spreads ? (spreads.homePoint > 0 ? "+" : "") + spreads.homePoint : "-1.5"}): predict "Home" or "Away" covers with confidence`);
    markets.push(`2. Total Runs Over/Under ${totals ? totals.point : "8.5"}: predict "Over" or "Under" with confidence`);
    markets.push(`3. First 5 Innings Result: predict "Home Win" or "Away Win" with confidence`);
  }

  return markets.length
    ? `Also predict these additional markets:\n${markets.join("\n")}`
    : `Also predict 3 relevant additional betting markets.`;
}

// ─── Route Handler ────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY is not configured" }, { status: 503 });
  }

  let body: PredictRequest;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { homeTeam, awayTeam, sport, odds, totals, spreads, commenceTime } = body;

  if (!homeTeam || !awayTeam || !sport || !commenceTime) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  // Fetch real team form in parallel — gracefully ignored if unavailable
  const [homeForm, awayForm] = await Promise.all([
    fetchTeamForm(homeTeam).catch(() => null),
    fetchTeamForm(awayTeam).catch(() => null),
  ]);

  const formattedDate = new Date(commenceTime).toLocaleString("en-GB", {
    weekday: "long", year: "numeric", month: "long",
    day: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short",
  });

  const formSection = formatFormSection(homeForm, awayForm);

  const prompt = `You are an expert sports analyst and betting advisor. Analyze this upcoming match using the real team form data provided and give a detailed prediction across all available markets.

Sport: ${sportLabel(sport)}
Match: ${homeTeam} vs ${awayTeam}
Date: ${formattedDate}

Available Odds:
${formatOddsSection(odds, totals, spreads, sport)}
${formSection}

${additionalMarketsPrompt(sport, totals, spreads)}

Use the recent form data to inform your reasoning — look at winning streaks, goals scored/conceded, home/away performance, and momentum. The odds also contain market intelligence about each team's probability of winning.

Respond with valid JSON only (no markdown, no code blocks):
{
  "outcome": "Home Win | Draw | Away Win",
  "confidence": <integer 0-100>,
  "reasoning": "<2-3 sentence analysis that references the team form>",
  "keyFactors": ["<factor 1>", "<factor 2>", "<factor 3>"],
  "additionalPredictions": [
    { "market": "<market name>", "pick": "<prediction>", "confidence": <integer 0-100> },
    { "market": "<market name>", "pick": "<prediction>", "confidence": <integer 0-100> },
    { "market": "<market name>", "pick": "<prediction>", "confidence": <integer 0-100> }
  ],
  "suggestedBet": "<your single best bet recommendation>",
  "disclaimer": "For entertainment only. Please gamble responsibly."
}`;

  try {
    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    });

    const textContent = message.content.find((c) => c.type === "text");
    if (!textContent || textContent.type !== "text") {
      throw new Error("No text response from Claude");
    }

    let raw: Omit<Prediction, "valueBets" | "homeForm" | "awayForm">;
    try {
      raw = JSON.parse(textContent.text);
    } catch {
      const jsonMatch = textContent.text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("Could not parse prediction response as JSON");
      raw = JSON.parse(jsonMatch[0]);
    }

    const valueBets = buildValueBets(
      raw.outcome,
      raw.confidence,
      odds,
      raw.additionalPredictions ?? [],
      totals ?? null,
      spreads ?? null,
      sport.startsWith("soccer")
    );

    const prediction: Prediction = { ...raw, valueBets, homeForm, awayForm };
    return NextResponse.json(prediction);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: `Prediction failed: ${message}` }, { status: 500 });
  }
}
