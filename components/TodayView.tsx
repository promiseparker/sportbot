"use client";

import { useState, useEffect } from "react";
import FixtureCard from "@/components/FixtureCard";
import type { Fixture, SportKey } from "@/lib/types";

interface LeagueGroup {
  sport: SportKey;
  label: string;
  category: string;
  fixtures: Fixture[];
}

const CATEGORY_META: Record<string, { label: string; icon: string }> = {
  soccer: { label: "Soccer", icon: "⚽" },
  basketball: { label: "Basketball", icon: "🏀" },
  football: { label: "American Football", icon: "🏈" },
  hockey: { label: "Ice Hockey", icon: "🏒" },
  baseball: { label: "Baseball", icon: "⚾" },
};

interface TodayViewProps {
  onPredict: (fixture: Fixture) => void;
  predictingId: string | null;
}

export default function TodayView({ onPredict, predictingId }: TodayViewProps) {
  const [leagues, setLeagues] = useState<LeagueGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch("/api/today")
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load today's matches");
        return r.json();
      })
      .then((data) => setLeagues(data))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const toggleCollapse = (sport: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(sport)) next.delete(sport);
      else next.add(sport);
      return next;
    });
  };

  const totalMatches = leagues.reduce((sum, l) => sum + l.fixtures.length, 0);

  const byCategory = leagues.reduce<Record<string, LeagueGroup[]>>((acc, l) => {
    if (!acc[l.category]) acc[l.category] = [];
    acc[l.category].push(l);
    return acc;
  }, {});

  const today = new Date();
  const dateStr = today.toLocaleDateString("en-GB", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  if (loading) {
    return (
      <div className="space-y-8">
        <div className="rounded-xl border border-gray-800 bg-gray-900/60 p-4 space-y-3">
          <div className="flex justify-between">
            <div className="h-4 w-48 rounded bg-gray-800 animate-pulse" />
            <div className="h-4 w-32 rounded bg-gray-800 animate-pulse" />
          </div>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-8 w-28 rounded-lg bg-gray-800 animate-pulse" />
            ))}
          </div>
        </div>
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <div className="h-6 w-32 rounded bg-gray-800 animate-pulse" />
            <div className="h-12 w-full rounded-lg bg-gray-900 animate-pulse" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, j) => (
                <div key={j} className="h-44 rounded-xl bg-gray-800 animate-pulse" />
              ))}
            </div>
          </div>
        ))}
        <p className="text-center text-sm text-gray-600 animate-pulse">
          Fetching all leagues... this may take a moment
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-900 bg-red-950/30 p-8 text-center">
        <p className="text-lg font-semibold text-red-400">Failed to load today&apos;s matches</p>
        <p className="mt-2 text-sm text-red-600">{error}</p>
      </div>
    );
  }

  if (leagues.length === 0) {
    return (
      <div className="rounded-xl border border-gray-800 bg-gray-900 p-12 text-center">
        <p className="text-5xl">📅</p>
        <p className="mt-4 text-lg font-semibold text-white">No matches today</p>
        <p className="mt-2 text-sm text-gray-500">
          There are no fixtures scheduled across any league today.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Summary bar */}
      <div className="rounded-xl border border-gray-800 bg-gray-900/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <p className="text-sm text-gray-400">{dateStr}</p>
          <p className="text-sm font-medium text-green-400">
            {totalMatches} match{totalMatches !== 1 ? "es" : ""} across{" "}
            {leagues.length} league{leagues.length !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {leagues.map((l) => (
            <button
              key={l.sport}
              onClick={() => {
                const el = document.getElementById(`league-${l.sport}`);
                el?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="flex items-center gap-1.5 rounded-lg bg-gray-800 px-3 py-1.5 text-xs font-medium text-gray-300 hover:bg-gray-700 hover:text-white transition-colors"
            >
              <span>{CATEGORY_META[l.category]?.icon}</span>
              <span>{l.label}</span>
              <span className="rounded-full bg-gray-700 px-1.5 py-0.5 text-[10px] text-gray-400">
                {l.fixtures.length}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Leagues grouped by sport category */}
      {Object.entries(byCategory).map(([category, catLeagues]) => {
        const meta = CATEGORY_META[category];
        const catTotal = catLeagues.reduce((s, l) => s + l.fixtures.length, 0);
        return (
          <div key={category}>
            {/* Category header */}
            <div className="flex items-center gap-2 mb-4 border-b border-gray-800 pb-2">
              <span className="text-xl">{meta?.icon}</span>
              <h2 className="text-base font-bold text-white tracking-wide uppercase">
                {meta?.label ?? category}
              </h2>
              <span className="text-xs text-gray-500">{catTotal} matches</span>
            </div>

            <div className="space-y-5">
              {catLeagues.map((league) => {
                const isCollapsed = collapsed.has(league.sport);
                return (
                  <div key={league.sport} id={`league-${league.sport}`}>
                    {/* League header */}
                    <button
                      onClick={() => toggleCollapse(league.sport)}
                      className="flex w-full items-center justify-between rounded-lg border border-gray-800 bg-gray-900 px-4 py-3 hover:border-gray-700 transition-colors mb-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-white">{league.label}</span>
                        <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-xs font-medium text-green-400">
                          {league.fixtures.length} match{league.fixtures.length !== 1 ? "es" : ""}
                        </span>
                      </div>
                      <span className="text-gray-600 text-xs">{isCollapsed ? "Show ▼" : "Hide ▲"}</span>
                    </button>

                    {!isCollapsed && (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {league.fixtures.map((fixture) => (
                          <FixtureCard
                            key={fixture.id}
                            fixture={fixture}
                            onPredict={onPredict}
                            isPredicting={predictingId === fixture.id}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
