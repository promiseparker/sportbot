"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import SportTabs from "@/components/SportTabs";
import FixtureCard from "@/components/FixtureCard";
import PredictionModal from "@/components/PredictionModal";
import LoadingSkeleton from "@/components/LoadingSkeleton";
import DayFilterBar, { type DayFilter } from "@/components/DayFilter";
import TodayView from "@/components/TodayView";
import type { Fixture, Prediction, SportKey } from "@/lib/types";
import {
  getCachedPrediction,
  setCachedPrediction,
} from "@/lib/prediction-cache";

type ViewMode = "league" | "today";

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function applyDayFilter(fixtures: Fixture[], filter: DayFilter): Fixture[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today.getTime() + 86400000);
  const weekEnd = new Date(today.getTime() + 7 * 86400000);

  switch (filter) {
    case "today":
      return fixtures.filter((f) => isSameDay(new Date(f.commenceTime), today));
    case "tomorrow":
      return fixtures.filter((f) => isSameDay(new Date(f.commenceTime), tomorrow));
    case "this_week":
      return fixtures.filter((f) => {
        const d = new Date(f.commenceTime);
        return d >= today && d < weekEnd;
      });
    default:
      return fixtures;
  }
}

export default function HomePage() {
  const [viewMode, setViewMode] = useState<ViewMode>("today");
  const [activeSport, setActiveSport] = useState<SportKey>("soccer_epl");
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [loadingFixtures, setLoadingFixtures] = useState(true);
  const [fixturesError, setFixturesError] = useState<string | null>(null);
  const [isOffSeason, setIsOffSeason] = useState(false);
  const [dayFilter, setDayFilter] = useState<DayFilter>("all");
  const [availableSports, setAvailableSports] = useState<string[] | null>(null);

  // Prediction modal state
  const [selectedFixture, setSelectedFixture] = useState<Fixture | null>(null);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [loadingPrediction, setLoadingPrediction] = useState(false);
  const [predictionError, setPredictionError] = useState<string | null>(null);
  const [predictingId, setPredictingId] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | undefined>(undefined);

  // Fetch which sports are currently active
  useEffect(() => {
    fetch("/api/sports")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setAvailableSports(data);
      })
      .catch(() => setAvailableSports([]));
  }, []);

  const fetchFixtures = useCallback(async (sport: SportKey) => {
    setLoadingFixtures(true);
    setFixturesError(null);
    setIsOffSeason(false);
    setFixtures([]);
    setDayFilter("all");

    try {
      const res = await fetch(`/api/fixtures?sport=${sport}`);
      const data = await res.json();

      if (res.status === 404 && data.error === "OFF_SEASON") {
        setIsOffSeason(true);
        return;
      }

      if (!res.ok) {
        throw new Error(data.error ?? "Failed to load fixtures");
      }

      setFixtures(data);
    } catch (err) {
      setFixturesError(
        err instanceof Error ? err.message : "Failed to load fixtures"
      );
    } finally {
      setLoadingFixtures(false);
    }
  }, []);

  useEffect(() => {
    fetchFixtures(activeSport);
  }, [activeSport, fetchFixtures]);

  const filteredFixtures = useMemo(
    () => applyDayFilter(fixtures, dayFilter),
    [fixtures, dayFilter]
  );

  const filterCounts = useMemo<Record<DayFilter, number>>(
    () => ({
      all: fixtures.length,
      today: applyDayFilter(fixtures, "today").length,
      tomorrow: applyDayFilter(fixtures, "tomorrow").length,
      this_week: applyDayFilter(fixtures, "this_week").length,
    }),
    [fixtures]
  );

  const fetchAndCachePrediction = async (fixture: Fixture) => {
    setLoadingPrediction(true);
    setPredictionError(null);
    setPredictingId(fixture.id);
    setFromCache(false);
    setCachedAt(undefined);

    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          homeTeam: fixture.homeTeam,
          awayTeam: fixture.awayTeam,
          sport: fixture.sport,
          odds: fixture.odds,
          totals: fixture.totals,
          spreads: fixture.spreads,
          commenceTime: fixture.commenceTime,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? "Prediction failed");
      }

      setCachedPrediction(fixture, data);
      setPrediction(data);
    } catch (err) {
      setPredictionError(
        err instanceof Error ? err.message : "Failed to get prediction"
      );
    } finally {
      setLoadingPrediction(false);
      setPredictingId(null);
    }
  };

  const handlePredict = async (fixture: Fixture) => {
    setSelectedFixture(fixture);
    setPrediction(null);
    setPredictionError(null);

    // Check cache first
    const cached = getCachedPrediction(fixture.id);
    if (cached) {
      setPrediction(cached.prediction);
      setFromCache(true);
      setCachedAt(cached.cachedAt);
      setLoadingPrediction(false);
      setPredictingId(null);
      return;
    }

    await fetchAndCachePrediction(fixture);
  };

  const handleRefresh = async () => {
    if (!selectedFixture) return;
    setPrediction(null);
    await fetchAndCachePrediction(selectedFixture);
  };

  const handleCloseModal = () => {
    setSelectedFixture(null);
    setPrediction(null);
    setPredictionError(null);
    setLoadingPrediction(false);
    setFromCache(false);
    setCachedAt(undefined);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">
            Live Fixtures{" "}
            <span className="text-green-400">&amp; Predictions</span>
          </h1>
          <p className="mt-2 text-gray-500">
            {viewMode === "today"
              ? "All leagues — today's matches at a glance"
              : "Select a league to view upcoming fixtures and get AI-powered predictions"}
          </p>
        </div>

        {/* View Mode Toggle */}
        <div className="flex shrink-0 rounded-xl bg-gray-900 p-1">
          <button
            onClick={() => setViewMode("today")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 ${
              viewMode === "today"
                ? "bg-green-500 text-gray-950 shadow-lg shadow-green-500/20"
                : "text-gray-400 hover:bg-gray-800 hover:text-white"
            }`}
          >
            <span>📅</span>
            <span>Today</span>
          </button>
          <button
            onClick={() => setViewMode("league")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 ${
              viewMode === "league"
                ? "bg-green-500 text-gray-950 shadow-lg shadow-green-500/20"
                : "text-gray-400 hover:bg-gray-800 hover:text-white"
            }`}
          >
            <span>🏆</span>
            <span>By League</span>
          </button>
        </div>
      </div>

      {/* Today View */}
      {viewMode === "today" ? (
        <TodayView onPredict={handlePredict} predictingId={predictingId} />
      ) : (
        <>
          {/* Sport Tabs */}
          <div className="mb-4">
            <SportTabs
              active={activeSport}
              onChange={setActiveSport}
              availableSports={availableSports}
            />
          </div>

          {/* Day Filter */}
          {!loadingFixtures && !fixturesError && !isOffSeason && fixtures.length > 0 && (
            <div className="mb-6">
              <DayFilterBar
                active={dayFilter}
                onChange={setDayFilter}
                counts={filterCounts}
              />
            </div>
          )}

          {/* Fixtures Grid */}
          {loadingFixtures ? (
            <LoadingSkeleton />
          ) : isOffSeason ? (
            <div className="rounded-xl border border-gray-800 bg-gray-900 p-12 text-center">
              <p className="text-5xl">🏟️</p>
              <p className="mt-4 text-lg font-semibold text-white">Off Season</p>
              <p className="mt-2 text-sm text-gray-500">
                This league has no upcoming fixtures right now. Try another league.
              </p>
            </div>
          ) : fixturesError ? (
            <div className="rounded-xl border border-red-900 bg-red-950/30 p-8 text-center">
              <p className="text-lg font-semibold text-red-400">
                Failed to load fixtures
              </p>
              <p className="mt-2 text-sm text-red-600">{fixturesError}</p>
              <button
                onClick={() => fetchFixtures(activeSport)}
                className="mt-4 rounded-lg bg-red-900/50 px-4 py-2 text-sm font-medium text-red-300 hover:bg-red-900"
              >
                Try again
              </button>
            </div>
          ) : filteredFixtures.length === 0 ? (
            <div className="rounded-xl border border-gray-800 bg-gray-900 p-12 text-center">
              <p className="text-5xl">📅</p>
              <p className="mt-4 text-lg font-semibold text-white">No fixtures found</p>
              <p className="mt-2 text-sm text-gray-500">
                {dayFilter === "all"
                  ? "There are no upcoming fixtures for this league right now."
                  : `No fixtures scheduled for ${dayFilter === "today" ? "today" : dayFilter === "tomorrow" ? "tomorrow" : "this week"}.`}
              </p>
              {dayFilter !== "all" && (
                <button
                  onClick={() => setDayFilter("all")}
                  className="mt-4 rounded-lg bg-gray-800 px-4 py-2 text-sm font-medium text-gray-300 hover:bg-gray-700"
                >
                  Show all fixtures
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="mb-4 text-sm text-gray-500">
                {filteredFixtures.length} fixture{filteredFixtures.length !== 1 ? "s" : ""}
                {dayFilter !== "all" && (
                  <span className="ml-1 text-gray-600">
                    (filtered from {fixtures.length} total)
                  </span>
                )}
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredFixtures.map((fixture) => (
                  <FixtureCard
                    key={fixture.id}
                    fixture={fixture}
                    onPredict={handlePredict}
                    isPredicting={predictingId === fixture.id}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}

      {/* Prediction Modal */}
      {selectedFixture && (
        <PredictionModal
          fixture={selectedFixture}
          prediction={prediction}
          loading={loadingPrediction}
          error={predictionError}
          onClose={handleCloseModal}
          fromCache={fromCache}
          cachedAt={cachedAt}
          onRefresh={handleRefresh}
        />
      )}
    </main>
  );
}
