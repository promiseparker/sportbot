"use client";

import { useState, useEffect, useCallback } from "react";
import type { TrackedBet, BetStatus } from "@/lib/types";
import {
  getBets, settleBet, deleteBet, clearSettled,
  calcStats, calcLeagueStats, sportDisplayName,
} from "@/lib/tracker";

type TabFilter = "all" | "pending" | "won" | "lost";

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({
  label, value, sub, positive,
}: { label: string; value: string; sub?: string; positive?: boolean | null }) {
  const valueColor =
    positive === true ? "text-green-400" :
    positive === false ? "text-red-400" :
    "text-white";
  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900 p-4">
      <p className="text-xs font-medium uppercase tracking-wider text-gray-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${valueColor}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-gray-600">{sub}</p>}
    </div>
  );
}

function StatusBadge({ status }: { status: BetStatus }) {
  const styles: Record<BetStatus, string> = {
    pending: "bg-gray-700 text-gray-300",
    won:     "bg-green-500/20 text-green-400",
    lost:    "bg-red-500/20 text-red-400",
    void:    "bg-gray-700/50 text-gray-500",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${styles[status]}`}>
      {status}
    </span>
  );
}

function BetCard({
  bet,
  onSettle,
  onDelete,
}: {
  bet: TrackedBet;
  onSettle: (id: string, s: "won" | "lost" | "void") => void;
  onDelete: (id: string) => void;
}) {
  const matchDate = new Date(bet.commenceTime);
  const profit = bet.profit;

  return (
    <div className={`rounded-xl border p-4 transition-colors ${
      bet.status === "won"  ? "border-green-900 bg-green-950/20" :
      bet.status === "lost" ? "border-red-900 bg-red-950/20" :
      bet.status === "void" ? "border-gray-800 bg-gray-900/40" :
      "border-gray-800 bg-gray-900"
    }`}>
      {/* Top row */}
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <StatusBadge status={bet.status} />
            <span className="text-xs text-gray-600">{sportDisplayName(bet.sport)}</span>
            <span className="text-xs text-gray-700">
              {matchDate.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
            </span>
          </div>
          <p className="mt-1.5 font-semibold text-white text-sm">
            {bet.homeTeam} <span className="text-gray-600">vs</span> {bet.awayTeam}
          </p>
        </div>
        {profit !== null && (
          <p className={`shrink-0 text-lg font-bold ${profit >= 0 ? "text-green-400" : "text-red-400"}`}>
            {profit >= 0 ? "+" : ""}₦{profit.toFixed(2)}
          </p>
        )}
      </div>

      {/* Bet details */}
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
        <span><span className="text-gray-600">Market:</span> {bet.market}</span>
        <span><span className="text-gray-600">Pick:</span> <span className="text-white font-medium">{bet.pick}</span></span>
        <span><span className="text-gray-600">Odds:</span> {bet.odds.toFixed(2)}</span>
        <span><span className="text-gray-600">Stake:</span> ₦{bet.stake.toFixed(2)}</span>
        <span><span className="text-gray-600">AI:</span> {bet.aiConfidence}% conf</span>
        <span className="text-yellow-500"><span className="text-gray-600">Edge:</span> +{bet.edge}%</span>
      </div>

      {/* Actions */}
      {bet.status === "pending" ? (
        <div className="flex gap-2">
          <button
            onClick={() => onSettle(bet.id, "won")}
            className="flex-1 rounded-lg bg-green-500/20 py-1.5 text-xs font-semibold text-green-400 hover:bg-green-500/30 transition-colors"
          >
            ✓ Won
          </button>
          <button
            onClick={() => onSettle(bet.id, "lost")}
            className="flex-1 rounded-lg bg-red-500/20 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/30 transition-colors"
          >
            ✗ Lost
          </button>
          <button
            onClick={() => onSettle(bet.id, "void")}
            className="rounded-lg bg-gray-800 px-3 py-1.5 text-xs font-semibold text-gray-500 hover:bg-gray-700 transition-colors"
          >
            Void
          </button>
          <button
            onClick={() => onDelete(bet.id)}
            className="rounded-lg bg-gray-800 px-2.5 py-1.5 text-gray-600 hover:text-red-400 hover:bg-gray-700 transition-colors"
            title="Delete"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      ) : (
        <div className="flex justify-end">
          <button
            onClick={() => onDelete(bet.id)}
            className="text-xs text-gray-700 hover:text-red-400 transition-colors"
          >
            Remove
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function TrackerPage() {
  const [bets, setBets] = useState<TrackedBet[]>([]);
  const [tab, setTab] = useState<TabFilter>("all");

  const reload = useCallback(() => setBets(getBets()), []);

  useEffect(() => { reload(); }, [reload]);

  const handleSettle = (id: string, status: "won" | "lost" | "void") => {
    settleBet(id, status);
    reload();
  };

  const handleDelete = (id: string) => {
    deleteBet(id);
    reload();
  };

  const handleClearSettled = () => {
    if (confirm("Remove all settled bets from history?")) {
      clearSettled();
      reload();
    }
  };

  const stats = calcStats(bets);
  const leagueStats = calcLeagueStats(bets);

  const filtered = bets.filter((b) => {
    if (tab === "pending") return b.status === "pending";
    if (tab === "won")     return b.status === "won";
    if (tab === "lost")    return b.status === "lost";
    return true;
  });

  const TABS: { key: TabFilter; label: string; count: number }[] = [
    { key: "all",     label: "All",     count: bets.length },
    { key: "pending", label: "Pending", count: stats.pending },
    { key: "won",     label: "Won",     count: stats.won },
    { key: "lost",    label: "Lost",    count: stats.lost },
  ];

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">
            📋 Bet <span className="text-green-400">Tracker</span>
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Track your bets, monitor P&amp;L, and analyse performance
          </p>
        </div>
        {bets.some((b) => b.status !== "pending") && (
          <button
            onClick={handleClearSettled}
            className="rounded-lg bg-gray-800 px-3 py-2 text-xs text-gray-500 hover:text-red-400 hover:bg-gray-700 transition-colors"
          >
            Clear settled
          </button>
        )}
      </div>

      {bets.length === 0 ? (
        /* Empty state */
        <div className="rounded-xl border border-gray-800 bg-gray-900 p-16 text-center">
          <p className="text-5xl">📊</p>
          <p className="mt-4 text-lg font-semibold text-white">No bets tracked yet</p>
          <p className="mt-2 text-sm text-gray-500">
            Get a prediction on any fixture and click <span className="text-green-400">Track this bet</span> to start logging.
          </p>
        </div>
      ) : (
        <>
          {/* Stats grid */}
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard
              label="Total P&L"
              value={`${stats.totalProfit >= 0 ? "+" : ""}₦${stats.totalProfit.toFixed(2)}`}
              sub={`${stats.won + stats.lost} settled bets`}
              positive={stats.totalProfit > 0 ? true : stats.totalProfit < 0 ? false : null}
            />
            <StatCard
              label="ROI"
              value={`${stats.roi >= 0 ? "+" : ""}${stats.roi}%`}
              sub={`₦${stats.totalStaked.toFixed(2)} staked`}
              positive={stats.roi > 0 ? true : stats.roi < 0 ? false : null}
            />
            <StatCard
              label="Win Rate"
              value={`${stats.winRate}%`}
              sub={`${stats.won}W / ${stats.lost}L`}
              positive={stats.winRate > 50 ? true : stats.winRate > 0 && stats.winRate < 50 ? false : null}
            />
            <StatCard
              label="Pending"
              value={String(stats.pending)}
              sub={`${stats.total} total bets`}
            />
          </div>

          {/* Tabs */}
          <div className="mb-4 flex gap-1 rounded-xl bg-gray-900 p-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium transition-colors ${
                  tab === t.key
                    ? "bg-green-500 text-gray-950"
                    : "text-gray-400 hover:bg-gray-800 hover:text-white"
                }`}
              >
                {t.label}
                <span className={`rounded-full px-1.5 py-0.5 text-xs ${
                  tab === t.key ? "bg-green-600 text-white" : "bg-gray-700 text-gray-500"
                }`}>
                  {t.count}
                </span>
              </button>
            ))}
          </div>

          {/* Bet list */}
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-gray-800 bg-gray-900 p-10 text-center text-sm text-gray-500">
              No {tab} bets.
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((bet) => (
                <BetCard key={bet.id} bet={bet} onSettle={handleSettle} onDelete={handleDelete} />
              ))}
            </div>
          )}

          {/* League stats table */}
          {leagueStats.length > 0 && (
            <div className="mt-8">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-gray-500">
                Performance by League
              </h2>
              <div className="overflow-x-auto rounded-xl border border-gray-800">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-800 bg-gray-900">
                      {["League", "Bets", "W/L", "Win Rate", "P&L", "ROI"].map((h) => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {leagueStats.map((ls, i) => (
                      <tr key={i} className="border-b border-gray-800/50 bg-gray-900 hover:bg-gray-800/30">
                        <td className="px-4 py-3 font-medium text-white">{sportDisplayName(ls.sport)}</td>
                        <td className="px-4 py-3 text-gray-400">{ls.total}</td>
                        <td className="px-4 py-3 text-gray-400">{ls.won}W / {ls.lost}L</td>
                        <td className="px-4 py-3">
                          <span className={ls.winRate > 50 ? "text-green-400" : ls.winRate > 0 ? "text-red-400" : "text-gray-500"}>
                            {ls.winRate > 0 ? `${ls.winRate}%` : "—"}
                          </span>
                        </td>
                        <td className={`px-4 py-3 font-semibold ${ls.totalProfit > 0 ? "text-green-400" : ls.totalProfit < 0 ? "text-red-400" : "text-gray-500"}`}>
                          {ls.totalProfit !== 0 ? `${ls.totalProfit > 0 ? "+" : ""}₦${ls.totalProfit.toFixed(2)}` : "—"}
                        </td>
                        <td className={`px-4 py-3 font-semibold ${ls.roi > 0 ? "text-green-400" : ls.roi < 0 ? "text-red-400" : "text-gray-500"}`}>
                          {ls.roi !== 0 ? `${ls.roi > 0 ? "+" : ""}${ls.roi}%` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}
