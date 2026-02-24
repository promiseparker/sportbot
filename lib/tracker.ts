import type { TrackedBet, BetStatus, SportKey } from "./types";

const KEY = "sportbot_bets";

export function getBets(): TrackedBet[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as TrackedBet[]) : [];
  } catch {
    return [];
  }
}

export function addBet(
  data: Omit<TrackedBet, "id" | "status" | "profit" | "addedAt" | "settledAt">
): TrackedBet {
  const bet: TrackedBet = {
    ...data,
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    status: "pending",
    profit: null,
    addedAt: new Date().toISOString(),
    settledAt: null,
  };
  const bets = getBets();
  bets.unshift(bet);
  localStorage.setItem(KEY, JSON.stringify(bets));
  return bet;
}

export function settleBet(id: string, status: "won" | "lost" | "void"): void {
  const bets = getBets();
  const idx = bets.findIndex((b) => b.id === id);
  if (idx === -1) return;
  const bet = bets[idx];
  const profit =
    status === "won" ? Math.round(bet.stake * (bet.odds - 1) * 100) / 100
    : status === "lost" ? -bet.stake
    : 0; // void — stake returned
  bets[idx] = { ...bet, status, profit, settledAt: new Date().toISOString() };
  localStorage.setItem(KEY, JSON.stringify(bets));
}

export function deleteBet(id: string): void {
  const bets = getBets().filter((b) => b.id !== id);
  localStorage.setItem(KEY, JSON.stringify(bets));
}

export function clearSettled(): void {
  const bets = getBets().filter((b) => b.status === "pending");
  localStorage.setItem(KEY, JSON.stringify(bets));
}

// ─── Stats ────────────────────────────────────────────────────────────────────

export interface TrackerStats {
  total: number;
  pending: number;
  won: number;
  lost: number;
  void: number;
  totalStaked: number;
  totalProfit: number;
  roi: number;         // %
  winRate: number;     // % wins / (wins+losses)
}

export function calcStats(bets: TrackedBet[]): TrackerStats {
  const won = bets.filter((b) => b.status === "won").length;
  const lost = bets.filter((b) => b.status === "lost").length;
  const voidCount = bets.filter((b) => b.status === "void").length;
  const settled = bets.filter((b) => b.status !== "pending");
  const totalStaked = settled.reduce((s, b) => s + b.stake, 0);
  const totalProfit = settled.reduce((s, b) => s + (b.profit ?? 0), 0);

  return {
    total: bets.length,
    pending: bets.filter((b) => b.status === "pending").length,
    won,
    lost,
    void: voidCount,
    totalStaked: Math.round(totalStaked * 100) / 100,
    totalProfit: Math.round(totalProfit * 100) / 100,
    roi: totalStaked > 0 ? Math.round((totalProfit / totalStaked) * 1000) / 10 : 0,
    winRate: won + lost > 0 ? Math.round((won / (won + lost)) * 1000) / 10 : 0,
  };
}

export interface LeagueStat {
  sport: string;
  total: number;
  won: number;
  lost: number;
  totalStaked: number;
  totalProfit: number;
  roi: number;
  winRate: number;
}

export function calcLeagueStats(bets: TrackedBet[]): LeagueStat[] {
  const map = new Map<string, TrackedBet[]>();
  for (const b of bets) {
    const key = b.sport;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(b);
  }

  return Array.from(map.entries())
    .map(([sport, group]) => {
      const s = calcStats(group);
      return {
        sport,
        total: s.total,
        won: s.won,
        lost: s.lost,
        totalStaked: s.totalStaked,
        totalProfit: s.totalProfit,
        roi: s.roi,
        winRate: s.winRate,
      };
    })
    .sort((a, b) => b.totalProfit - a.totalProfit);
}

export function getPendingCount(): number {
  return getBets().filter((b) => b.status === "pending").length;
}

// Human-readable sport label (mirrors predict route)
export function sportDisplayName(key: SportKey | string): string {
  const labels: Record<string, string> = {
    soccer_epl: "Premier League",
    soccer_spain_la_liga: "La Liga",
    soccer_germany_bundesliga: "Bundesliga",
    soccer_italy_serie_a: "Serie A",
    soccer_france_ligue_one: "Ligue 1",
    soccer_uefa_champs_league: "Champions League",
    soccer_uefa_europa_league: "Europa League",
    soccer_efl_champ: "Championship",
    soccer_netherlands_eredivisie: "Eredivisie",
    soccer_portugal_primeira_liga: "Primeira Liga",
    soccer_turkey_super_league: "Süper Lig",
    soccer_belgium_first_div: "Pro League",
    soccer_scotland_premiership: "Scottish Prem",
    soccer_mexico_ligamx: "Liga MX",
    soccer_usa_mls: "MLS",
    soccer_brazil_campeonato: "Brasileirão",
    soccer_argentina_primera_division: "Liga Argentina",
    basketball_nba: "NBA",
    basketball_ncaab: "NCAA Basketball",
    americanfootball_nfl: "NFL",
    americanfootball_ncaaf: "College Football",
    icehockey_nhl: "NHL",
    baseball_mlb: "MLB",
  };
  return labels[key] ?? key;
}
