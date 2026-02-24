"use client";

import { useEffect, useState } from "react";
import type { Fixture, Prediction, ValueBet, TeamForm } from "@/lib/types";
import KellyCalculator from "./KellyCalculator";
import { addBet } from "@/lib/tracker";
import { timeAgo } from "@/lib/prediction-cache";

/** Quarter-Kelly stake in ₦ given bankroll stored in localStorage */
function quarterKellyStake(aiConfidence: number, odds: number): number {
  const p = aiConfidence / 100;
  const b = odds - 1;
  const fullKelly = Math.max(0, (b * p - (1 - p)) / b);
  const fraction = fullKelly * 0.25;
  try {
    const bankroll = parseFloat(localStorage.getItem("sportbot_bankroll") ?? "1000");
    return Math.round(fraction * (isNaN(bankroll) ? 1000 : bankroll) * 100) / 100;
  } catch {
    return Math.round(fraction * 1000 * 100) / 100;
  }
}

interface PredictionModalProps {
  fixture: Fixture;
  prediction: Prediction | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  fromCache?: boolean;
  cachedAt?: string;
  onRefresh?: () => void;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function ConfidenceBar({ confidence }: { confidence: number }) {
  const color =
    confidence >= 70 ? "bg-green-500" : confidence >= 50 ? "bg-yellow-500" : "bg-red-500";
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm">
        <span className="text-gray-400">Confidence</span>
        <span className="font-bold text-white">{confidence}%</span>
      </div>
      <div className="h-2 rounded-full bg-gray-800">
        <div className={`h-2 rounded-full ${color} transition-all duration-700`} style={{ width: `${confidence}%` }} />
      </div>
    </div>
  );
}

function confidenceColor(c: number) {
  return c >= 70 ? "text-green-400" : c >= 50 ? "text-yellow-400" : "text-red-400";
}

function ResultPill({ result }: { result: "W" | "D" | "L" }) {
  const styles =
    result === "W" ? "bg-green-500/20 text-green-400" :
    result === "L" ? "bg-red-500/20 text-red-400" :
    "bg-yellow-500/20 text-yellow-400";
  return (
    <span className={`inline-flex h-6 w-6 items-center justify-center rounded text-xs font-bold ${styles}`}>
      {result}
    </span>
  );
}

function TeamFormSection({ homeForm, awayForm }: { homeForm: TeamForm | null; awayForm: TeamForm | null }) {
  if (!homeForm && !awayForm) return null;

  const FormCard = ({ form }: { form: TeamForm }) => (
    <div className="rounded-lg bg-gray-800/50 p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-semibold text-white truncate pr-2">{form.teamName}</p>
        <div className="flex gap-1">
          {form.last5.map((r, i) => <ResultPill key={i} result={r.result} />)}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1 text-center">
        <div>
          <p className="text-sm font-bold text-white">{form.wins}W {form.draws}D {form.losses}L</p>
          <p className="text-[10px] text-gray-600">Last {form.last5.length} games</p>
        </div>
        <div>
          <p className="text-sm font-bold text-green-400">{form.goalsScored}</p>
          <p className="text-[10px] text-gray-600">Goals scored</p>
        </div>
        <div>
          <p className="text-sm font-bold text-red-400">{form.goalsConceded}</p>
          <p className="text-[10px] text-gray-600">Goals conceded</p>
        </div>
      </div>
      {/* Last 5 results detail */}
      <div className="mt-2 space-y-0.5">
        {form.last5.map((r, i) => (
          <div key={i} className="flex items-center justify-between text-[10px] text-gray-600">
            <span>{r.isHome ? "vs" : "@"} {r.opponent}</span>
            <span className={
              r.result === "W" ? "text-green-500" :
              r.result === "L" ? "text-red-500" : "text-yellow-500"
            }>
              {r.goalsFor}–{r.goalsAgainst}
            </span>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500 flex items-center gap-2">
        📊 Recent Form
      </h3>
      <div className="grid grid-cols-2 gap-2">
        {homeForm && <FormCard form={homeForm} />}
        {awayForm && <FormCard form={awayForm} />}
      </div>
    </div>
  );
}

function ValueBetsSection({
  valueBets,
  fixture,
}: {
  valueBets: ValueBet[];
  fixture: Fixture;
}) {
  const [tracked, setTracked] = useState<Record<number, boolean>>({});
  const [stakeInputs, setStakeInputs] = useState<Record<number, string>>({});

  if (!valueBets.length) return null;

  const handleTrack = (vb: ValueBet, i: number) => {
    const stakeStr = stakeInputs[i];
    const stake = stakeStr ? parseFloat(stakeStr) : quarterKellyStake(vb.aiConfidence, vb.odds);
    if (!stake || stake <= 0) return;
    addBet({
      homeTeam: fixture.homeTeam,
      awayTeam: fixture.awayTeam,
      commenceTime: fixture.commenceTime,
      sport: fixture.sport,
      market: vb.market,
      pick: vb.pick,
      odds: vb.odds,
      stake,
      aiConfidence: vb.aiConfidence,
      edge: vb.edge,
      ev: vb.ev,
    });
    setTracked((t) => ({ ...t, [i]: true }));
    // Dispatch storage event so navbar badge updates
    window.dispatchEvent(new Event("storage"));
  };

  return (
    <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="text-base">⚡</span>
        <h3 className="text-sm font-bold text-yellow-400">
          Value {valueBets.length === 1 ? "Bet" : "Bets"} Detected
        </h3>
        <span className="ml-auto rounded-full bg-yellow-500/20 px-2 py-0.5 text-xs font-bold text-yellow-400">
          {valueBets.length}
        </span>
      </div>
      <div className="space-y-2">
        {valueBets.map((vb, i) => {
          const defaultStake = quarterKellyStake(vb.aiConfidence, vb.odds);
          return (
            <div key={i} className="rounded-lg bg-gray-800/60 p-3">
              <div className="mb-1.5 flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs text-gray-500">{vb.market}</span>
                  <p className="font-semibold text-white">
                    {vb.pick}{" "}
                    <span className="font-normal text-gray-400">@ {vb.odds.toFixed(2)}</span>
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className={`text-sm font-bold ${vb.edge >= 10 ? "text-green-400" : "text-yellow-400"}`}>
                    +{vb.edge}% edge
                  </p>
                  <p className={`text-xs font-medium ${vb.ev > 0 ? "text-green-500" : "text-red-500"}`}>
                    EV: {vb.ev > 0 ? "+" : ""}{(vb.ev * 100).toFixed(1)}%
                  </p>
                </div>
              </div>
              <div className="mt-2 space-y-1">
                <div className="flex justify-between text-[10px] text-gray-600">
                  <span>Bookmaker implied: {vb.impliedProbability}%</span>
                  <span>AI estimate: {vb.aiConfidence}%</span>
                </div>
                <div className="relative h-1.5 overflow-hidden rounded-full bg-gray-700">
                  <div className="absolute left-0 top-0 h-full rounded-full bg-gray-500" style={{ width: `${vb.impliedProbability}%` }} />
                  <div className="absolute left-0 top-0 h-full rounded-full bg-yellow-400 opacity-70" style={{ width: `${vb.aiConfidence}%` }} />
                </div>
              </div>

              {/* Track this bet */}
              <div className="mt-3 flex items-center gap-2">
                {tracked[i] ? (
                  <p className="text-xs font-semibold text-green-400">✓ Added to tracker</p>
                ) : (
                  <>
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-gray-500">₦</span>
                      <input
                        type="number"
                        value={stakeInputs[i] ?? defaultStake.toFixed(2)}
                        onChange={(e) => setStakeInputs((s) => ({ ...s, [i]: e.target.value }))}
                        className="w-24 rounded-lg border border-gray-700 bg-gray-800 py-1.5 pl-5 pr-2 text-xs text-white outline-none focus:border-yellow-500"
                        min="0.01"
                        step="0.01"
                      />
                    </div>
                    <button
                      onClick={() => handleTrack(vb, i)}
                      className="flex items-center gap-1 rounded-lg bg-yellow-500/20 px-3 py-1.5 text-xs font-semibold text-yellow-400 hover:bg-yellow-500/30 transition-colors"
                    >
                      📋 Track this bet
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Modal ────────────────────────────────────────────────────────────────────

export default function PredictionModal({
  fixture, prediction, loading, error, onClose,
  fromCache, cachedAt, onRefresh,
}: PredictionModalProps) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  const outcomeColor =
    prediction?.outcome === "Home Win" ? "text-green-400" :
    prediction?.outcome === "Away Win" ? "text-blue-400" : "text-yellow-400";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-lg rounded-2xl border border-gray-800 bg-gray-900 shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-gray-800 bg-gray-900 p-6">
          <div className="min-w-0 flex-1 pr-4">
            <div className="mb-1 flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium uppercase tracking-wider text-green-400">AI Prediction</span>
              {fromCache && cachedAt && (
                <span className="flex items-center gap-1 rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-400">
                  ⚡ Cached · {timeAgo(cachedAt)}
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-white">
              {fixture.homeTeam}
              <span className="mx-2 text-gray-500">vs</span>
              {fixture.awayTeam}
            </h2>
            <div className="mt-0.5 flex items-center gap-3 flex-wrap">
              <p className="text-sm text-gray-500">
                {new Date(fixture.commenceTime).toLocaleString("en-GB", {
                  weekday: "short", month: "short", day: "numeric",
                  hour: "2-digit", minute: "2-digit",
                })}
              </p>
              {fromCache && onRefresh && !loading && (
                <button
                  onClick={onRefresh}
                  className="flex items-center gap-1 text-xs text-gray-600 hover:text-white transition-colors"
                  title="Fetch a fresh prediction (uses 1 credit)"
                >
                  <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Refresh
                </button>
              )}
            </div>
          </div>
          <button onClick={onClose} className="shrink-0 rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-800 hover:text-white">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {loading && (
            <div className="flex flex-col items-center gap-4 py-8">
              <svg className="h-10 w-10 animate-spin text-green-500" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              <div className="text-center">
                <p className="font-medium text-white">Claude is analysing the match...</p>
                <p className="mt-1 text-sm text-gray-500">Fetching team form &amp; calculating value bets</p>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-900 bg-red-950/50 p-4">
              <p className="text-sm font-medium text-red-400">{error}</p>
            </div>
          )}

          {prediction && !loading && (
            <div className="space-y-5">

              {/* 1. Value Bets */}
              {prediction.valueBets?.length > 0 && (
                <ValueBetsSection valueBets={prediction.valueBets} fixture={fixture} />
              )}

              {/* 2. Kelly Calculator */}
              {prediction.valueBets?.length > 0 && (
                <KellyCalculator valueBets={prediction.valueBets} />
              )}

              {/* 3. Team Form */}
              <TeamFormSection homeForm={prediction.homeForm} awayForm={prediction.awayForm} />

              {/* 4. Match Result */}
              <div className="rounded-xl bg-gray-800/50 p-4 text-center">
                <p className="mb-1 text-xs uppercase tracking-wider text-gray-500">Match Result</p>
                <p className={`text-2xl font-bold ${outcomeColor}`}>{prediction.outcome}</p>
              </div>

              {/* 5. Confidence */}
              <ConfidenceBar confidence={prediction.confidence} />

              {/* 6. Analysis */}
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Analysis</h3>
                <p className="text-sm leading-relaxed text-gray-300">{prediction.reasoning}</p>
              </div>

              {/* 7. Key Factors */}
              {prediction.keyFactors?.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Key Factors</h3>
                  <ul className="space-y-1.5">
                    {prediction.keyFactors.map((factor, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
                        <span className="mt-0.5 text-green-500">✓</span>
                        {factor}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 8. More Markets */}
              {prediction.additionalPredictions?.length > 0 && (
                <div>
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500">More Markets</h3>
                  <div className="space-y-2">
                    {prediction.additionalPredictions.map((ap, i) => (
                      <div key={i} className="flex items-center justify-between rounded-lg bg-gray-800/60 px-4 py-3">
                        <div>
                          <p className="text-xs text-gray-500 mb-0.5">{ap.market}</p>
                          <p className="text-sm font-semibold text-white">{ap.pick}</p>
                        </div>
                        <span className={`text-sm font-bold ${confidenceColor(ap.confidence)}`}>
                          {ap.confidence}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 9. Suggested Bet */}
              {prediction.suggestedBet && (
                <div className="rounded-xl border border-green-900 bg-green-950/30 p-4">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-green-500">Suggested Bet</p>
                  <p className="text-sm font-medium text-green-300">{prediction.suggestedBet}</p>
                </div>
              )}

              <p className="text-center text-xs text-gray-600">{prediction.disclaimer}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
