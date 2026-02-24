import { NextResponse } from "next/server";
import { fetchFixtures } from "@/lib/odds-api";
import type { SportKey } from "@/lib/types";

const ALL_SPORTS: { key: SportKey; label: string; category: string }[] = [
  { key: "soccer_epl", label: "Premier League", category: "soccer" },
  { key: "soccer_spain_la_liga", label: "La Liga", category: "soccer" },
  { key: "soccer_germany_bundesliga", label: "Bundesliga", category: "soccer" },
  { key: "soccer_italy_serie_a", label: "Serie A", category: "soccer" },
  { key: "soccer_france_ligue_one", label: "Ligue 1", category: "soccer" },
  { key: "soccer_uefa_champs_league", label: "Champions League", category: "soccer" },
  { key: "soccer_uefa_europa_league", label: "Europa League", category: "soccer" },
  { key: "soccer_efl_champ", label: "Championship", category: "soccer" },
  { key: "soccer_netherlands_eredivisie", label: "Eredivisie", category: "soccer" },
  { key: "soccer_portugal_primeira_liga", label: "Primeira Liga", category: "soccer" },
  { key: "soccer_turkey_super_league", label: "Süper Lig", category: "soccer" },
  { key: "soccer_belgium_first_div", label: "Pro League", category: "soccer" },
  { key: "soccer_scotland_premiership", label: "Scottish Prem", category: "soccer" },
  { key: "soccer_mexico_ligamx", label: "Liga MX", category: "soccer" },
  { key: "soccer_usa_mls", label: "MLS", category: "soccer" },
  { key: "soccer_brazil_campeonato", label: "Brasileirão", category: "soccer" },
  { key: "soccer_argentina_primera_division", label: "Liga Argentina", category: "soccer" },
  { key: "basketball_nba", label: "NBA", category: "basketball" },
  { key: "basketball_ncaab", label: "NCAA Basketball", category: "basketball" },
  { key: "americanfootball_nfl", label: "NFL", category: "football" },
  { key: "americanfootball_ncaaf", label: "College Football", category: "football" },
  { key: "icehockey_nhl", label: "NHL", category: "hockey" },
  { key: "baseball_mlb", label: "MLB", category: "baseball" },
];

function isToday(dateStr: string): boolean {
  const date = new Date(dateStr);
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

export const revalidate = 300;

export async function GET() {
  const results = await Promise.allSettled(
    ALL_SPORTS.map(async ({ key, label, category }) => {
      const fixtures = await fetchFixtures(key);
      return {
        sport: key,
        label,
        category,
        fixtures: fixtures.filter((f) => isToday(f.commenceTime)),
      };
    })
  );

  const leaguesWithFixtures = results
    .filter(
      (
        r
      ): r is PromiseFulfilledResult<{
        sport: SportKey;
        label: string;
        category: string;
        fixtures: ReturnType<typeof fetchFixtures> extends Promise<infer T> ? T : never;
      }> => r.status === "fulfilled"
    )
    .map((r) => r.value)
    .filter((l) => l.fixtures.length > 0);

  return NextResponse.json(leaguesWithFixtures);
}
