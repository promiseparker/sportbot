import { NextRequest, NextResponse } from "next/server";
import { fetchFixtures } from "@/lib/odds-api";
import type { SportKey } from "@/lib/types";

const VALID_SPORTS: SportKey[] = [
  "soccer_epl",
  "soccer_spain_la_liga",
  "soccer_germany_bundesliga",
  "soccer_italy_serie_a",
  "soccer_france_ligue_one",
  "soccer_uefa_champs_league",
  "soccer_uefa_europa_league",
  "soccer_efl_champ",
  "soccer_netherlands_eredivisie",
  "soccer_portugal_primeira_liga",
  "soccer_turkey_super_league",
  "soccer_belgium_first_div",
  "soccer_scotland_premiership",
  "soccer_mexico_ligamx",
  "soccer_usa_mls",
  "soccer_brazil_campeonato",
  "soccer_argentina_primera_division",
  "basketball_nba",
  "basketball_ncaab",
  "americanfootball_nfl",
  "americanfootball_ncaaf",
  "icehockey_nhl",
  "baseball_mlb",
];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const sport = searchParams.get("sport") as SportKey | null;

  if (!sport || !VALID_SPORTS.includes(sport)) {
    return NextResponse.json(
      { error: `Invalid sport key: ${sport}` },
      { status: 400 }
    );
  }

  try {
    const fixtures = await fetchFixtures(sport);
    return NextResponse.json(fixtures);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message === "OFF_SEASON") {
      return NextResponse.json({ error: "OFF_SEASON" }, { status: 404 });
    }
    const status = message.includes("not configured") ? 503 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
