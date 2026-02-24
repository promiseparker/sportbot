export type SportKey =
  | "soccer_epl"
  | "soccer_spain_la_liga"
  | "soccer_germany_bundesliga"
  | "soccer_italy_serie_a"
  | "soccer_france_ligue_one"
  | "soccer_uefa_champs_league"
  | "soccer_uefa_europa_league"
  | "soccer_efl_champ"
  | "soccer_netherlands_eredivisie"
  | "soccer_portugal_primeira_liga"
  | "soccer_turkey_super_league"
  | "soccer_belgium_first_div"
  | "soccer_scotland_premiership"
  | "soccer_mexico_ligamx"
  | "soccer_usa_mls"
  | "soccer_brazil_campeonato"
  | "soccer_argentina_primera_division"
  | "basketball_nba"
  | "basketball_ncaab"
  | "americanfootball_nfl"
  | "americanfootball_ncaaf"
  | "icehockey_nhl"
  | "baseball_mlb";

export type SportCategory = "soccer" | "basketball" | "football" | "hockey" | "baseball";

export interface SportTab {
  key: SportKey;
  label: string;
  category: SportCategory;
}

export interface Odds {
  home: number | null;
  draw: number | null;
  away: number | null;
}

export interface TotalLine {
  point: number;
  over: number | null;
  under: number | null;
}

export interface SpreadLine {
  homePoint: number;
  home: number | null;
  away: number | null;
}

// Best odds entry — which bookmaker offers the highest price
export interface BestOddsEntry {
  odds: number;
  bookmaker: string;
}

export interface BestOdds {
  home: BestOddsEntry | null;
  draw: BestOddsEntry | null;
  away: BestOddsEntry | null;
}

export interface Fixture {
  id: string;
  homeTeam: string;
  awayTeam: string;
  commenceTime: string;
  sport: SportKey;
  odds: Odds;           // best available price per outcome (for calculations)
  bestOdds: BestOdds;   // with bookmaker attribution (for display)
  totals: TotalLine | null;
  spreads: SpreadLine | null;
}

export interface AdditionalPrediction {
  market: string;
  pick: string;
  confidence: number;
}

export interface ValueBet {
  market: string;
  pick: string;
  odds: number;
  aiConfidence: number;
  impliedProbability: number;
  edge: number;
  ev: number;
}

// ─── Team Form ────────────────────────────────────────────────────────────────

export interface TeamResult {
  opponent: string;
  isHome: boolean;
  goalsFor: number;
  goalsAgainst: number;
  result: "W" | "D" | "L";
  date: string;
}

export interface TeamForm {
  teamName: string;
  last5: TeamResult[];
  recentForm: string;
  wins: number;
  draws: number;
  losses: number;
  goalsScored: number;
  goalsConceded: number;
}

// ─── Prediction ───────────────────────────────────────────────────────────────

export interface Prediction {
  outcome: "Home Win" | "Draw" | "Away Win";
  confidence: number;
  reasoning: string;
  keyFactors: string[];
  additionalPredictions: AdditionalPrediction[];
  valueBets: ValueBet[];
  homeForm: TeamForm | null;
  awayForm: TeamForm | null;
  suggestedBet: string;
  disclaimer: string;
}

export interface PredictRequest {
  homeTeam: string;
  awayTeam: string;
  sport: SportKey;
  odds: Odds;
  totals: TotalLine | null;
  spreads: SpreadLine | null;
  commenceTime: string;
}

// ─── Bet Tracker ──────────────────────────────────────────────────────────────

export type BetStatus = "pending" | "won" | "lost" | "void";

export interface TrackedBet {
  id: string;
  homeTeam: string;
  awayTeam: string;
  commenceTime: string;
  sport: SportKey;
  market: string;
  pick: string;
  odds: number;
  stake: number;
  aiConfidence: number;
  edge: number;
  ev: number;
  status: BetStatus;
  profit: number | null;    // set when settled: +amount for win, -stake for loss, 0 for void
  addedAt: string;
  settledAt: string | null;
}
