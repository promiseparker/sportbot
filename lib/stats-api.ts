/**
 * TheSportsDB integration — free tier, no API key required.
 * Used to fetch real team form (last 5 results) to enrich AI predictions.
 */

import type { TeamResult, TeamForm } from "./types";

const BASE = "https://www.thesportsdb.com/api/v1/json/3";

interface SportsDBTeam {
  idTeam: string;
  strTeam: string;
}

interface SportsDBEvent {
  strHomeTeam: string;
  strAwayTeam: string;
  intHomeScore: string | null;
  intAwayScore: string | null;
  dateEvent: string;
}

/** Search TheSportsDB for a team name and return its internal ID. Cached 7 days. */
async function resolveTeamId(teamName: string): Promise<string | null> {
  try {
    const res = await fetch(
      `${BASE}/searchteams.php?t=${encodeURIComponent(teamName)}`,
      { next: { revalidate: 604800 } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const teams: SportsDBTeam[] | null = data.teams;
    return teams?.[0]?.idTeam ?? null;
  } catch {
    return null;
  }
}

/** Fetch the last 5 completed events for a TheSportsDB team ID. Cached 1 hour. */
async function fetchLast5(teamId: string): Promise<SportsDBEvent[]> {
  try {
    const res = await fetch(
      `${BASE}/eventslast5.php?id=${teamId}`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return data.results ?? [];
  } catch {
    return [];
  }
}

function parseEvent(event: SportsDBEvent, teamName: string): TeamResult | null {
  const home = parseInt(event.intHomeScore ?? "");
  const away = parseInt(event.intAwayScore ?? "");
  if (isNaN(home) || isNaN(away)) return null;

  // Match the team name loosely (handles "Man City" vs "Manchester City" etc.)
  const normalise = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const teamNorm = normalise(teamName);
  const homeNorm = normalise(event.strHomeTeam);
  const awayNorm = normalise(event.strAwayTeam);

  const isHome =
    homeNorm.includes(teamNorm) ||
    teamNorm.includes(homeNorm) ||
    homeNorm === teamNorm;

  const goalsFor = isHome ? home : away;
  const goalsAgainst = isHome ? away : home;
  const opponent = isHome ? event.strAwayTeam : event.strHomeTeam;

  const result: "W" | "D" | "L" =
    goalsFor > goalsAgainst ? "W" : goalsFor < goalsAgainst ? "L" : "D";

  return { opponent, isHome, goalsFor, goalsAgainst, result, date: event.dateEvent };
}

/**
 * Fetch the last 5 results for a team by name.
 * Returns null if the team can't be found or stats are unavailable.
 */
export async function fetchTeamForm(teamName: string): Promise<TeamForm | null> {
  const teamId = await resolveTeamId(teamName);
  if (!teamId) return null;

  const events = await fetchLast5(teamId);
  const results = events
    .map((e) => parseEvent(e, teamName))
    .filter((r): r is TeamResult => r !== null)
    .slice(0, 5);

  if (results.length === 0) return null;

  const wins = results.filter((r) => r.result === "W").length;
  const draws = results.filter((r) => r.result === "D").length;
  const losses = results.filter((r) => r.result === "L").length;
  const goalsScored = results.reduce((s, r) => s + r.goalsFor, 0);
  const goalsConceded = results.reduce((s, r) => s + r.goalsAgainst, 0);
  const recentForm = results.map((r) => r.result).join(" ");

  return {
    teamName,
    last5: results,
    recentForm,
    wins,
    draws,
    losses,
    goalsScored,
    goalsConceded,
  };
}
