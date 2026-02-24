"use client";

import { useState, useEffect, useCallback } from "react";
import type { CachedPrediction } from "@/lib/prediction-cache";
import {
  getAllCachedPredictions,
  deleteCachedPrediction,
  clearAllCache,
  timeAgo,
} from "@/lib/prediction-cache";
import { sportDisplayName } from "@/lib/tracker";
import PredictionModal from "@/components/PredictionModal";
import type { Fixture } from "@/lib/types";

function OutcomeBadge({ outcome }: { outcome: string }) {
  const styles =
    outcome === "Home Win"
      ? "bg-green-500/20 text-green-400"
      : outcome === "Away Win"
      ? "bg-blue-500/20 text-blue-400"
      : "bg-yellow-500/20 text-yellow-400";
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles}`}>
      {outcome}
    </span>
  );
}

function ConfidencePip({ confidence }: { confidence: number }) {
  const color =
    confidence >= 70
      ? "text-green-400"
      : confidence >= 50
      ? "text-yellow-400"
      : "text-red-400";
  return <span className={`text-sm font-bold ${color}`}>{confidence}%</span>;
}

export default function HistoryPage() {
  const [history, setHistory] = useState<CachedPrediction[]>([]);
  const [viewing, setViewing] = useState<CachedPrediction | null>(null);

  const reload = useCallback(() => setHistory(getAllCachedPredictions()), []);

  useEffect(() => {
    reload();
  }, [reload]);

  const handleDelete = (fixtureId: string) => {
    deleteCachedPrediction(fixtureId);
    reload();
  };

  const handleClearAll = () => {
    if (confirm("Clear all prediction history? This cannot be undone.")) {
      clearAllCache();
      reload();
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">
            🕐 Prediction <span className="text-green-400">History</span>
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Cached predictions — click any fixture to view it instantly, no credits used
          </p>
        </div>
        {history.length > 0 && (
          <button
            onClick={handleClearAll}
            className="rounded-lg bg-gray-800 px-3 py-2 text-xs text-gray-500 hover:text-red-400 hover:bg-gray-700 transition-colors"
          >
            Clear all
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="rounded-xl border border-gray-800 bg-gray-900 p-16 text-center">
          <p className="text-5xl">🕐</p>
          <p className="mt-4 text-lg font-semibold text-white">No prediction history yet</p>
          <p className="mt-2 text-sm text-gray-500">
            Get predictions on fixtures — they&apos;ll be saved here so you can review them any time without using credits.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-gray-500">
            {history.length} cached prediction{history.length !== 1 ? "s" : ""}{" "}
            <span className="text-gray-700">(stored for 48h)</span>
          </p>

          {history.map((entry) => {
            const matchDate = new Date(entry.fixture.commenceTime);
            const valueBetCount = entry.prediction.valueBets?.length ?? 0;

            return (
              <div
                key={entry.fixtureId}
                className="group rounded-xl border border-gray-800 bg-gray-900 p-4 transition-colors hover:border-gray-700"
              >
                <div className="flex items-start gap-3">
                  {/* Main info */}
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-gray-600">
                        {sportDisplayName(entry.fixture.sport)}
                      </span>
                      <span className="text-xs text-gray-700">
                        {matchDate.toLocaleDateString("en-GB", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                      <span className="ml-auto text-[10px] text-gray-700">
                        Predicted {timeAgo(entry.cachedAt)}
                      </span>
                    </div>

                    <p className="font-semibold text-white">
                      {entry.fixture.homeTeam}{" "}
                      <span className="text-gray-600">vs</span>{" "}
                      {entry.fixture.awayTeam}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <OutcomeBadge outcome={entry.prediction.outcome} />
                      <ConfidencePip confidence={entry.prediction.confidence} />
                      {valueBetCount > 0 && (
                        <span className="rounded-full bg-yellow-500/15 px-2 py-0.5 text-[10px] font-bold text-yellow-400">
                          ⚡ {valueBetCount} value bet{valueBetCount > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => setViewing(entry)}
                      className="rounded-lg bg-green-500/15 px-3 py-1.5 text-xs font-semibold text-green-400 hover:bg-green-500/25 transition-colors"
                    >
                      View
                    </button>
                    <button
                      onClick={() => handleDelete(entry.fixtureId)}
                      className="rounded-lg p-1.5 text-gray-700 hover:text-red-400 hover:bg-gray-800 transition-colors"
                      title="Remove from history"
                    >
                      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal for viewing a cached prediction */}
      {viewing && (
        <PredictionModal
          fixture={viewing.fixture as Fixture}
          prediction={viewing.prediction}
          loading={false}
          error={null}
          onClose={() => setViewing(null)}
          fromCache
          cachedAt={viewing.cachedAt}
        />
      )}
    </main>
  );
}
