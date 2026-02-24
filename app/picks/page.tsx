"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import type { AccumulatorLeg, Accumulator } from "@/lib/accumulator";
import { getQualifyingLegs, buildBestAccumulator } from "@/lib/accumulator";
import { addBet, sportDisplayName } from "@/lib/tracker";
import { getCachedPrediction, setCachedPrediction } from "@/lib/prediction-cache";
import SportTabs from "@/components/SportTabs";
import type { Fixture, SportKey, Prediction } from "@/lib/types";

// ─── Constants ────────────────────────────────────────────────────────────────

const CONF_OPTIONS = [
  { label: "60%+", value: 60 },
  { label: "65%+", value: 65 },
  { label: "70%+", value: 70 },
];

const EDGE_OPTIONS = [
  { label: "5%+", value: 5 },
  { label: "7%+", value: 7 },
  { label: "10%+", value: 10 },
];

const TARGET_OPTIONS: { label: string; min: number; max: number }[] = [
  { label: "2 – 3", min: 2.0, max: 3.0 },
  { label: "3 – 4", min: 3.0, max: 4.0 },
  { label: "4 – 5", min: 4.0, max: 5.5 },
];

type DayTab = "today" | "tomorrow" | "all";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateShort(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function quarterKellyStake(avgConfidence: number, combinedOdds: number): number {
  const p = avgConfidence / 100;
  const b = combinedOdds - 1;
  const full = Math.max(0, (b * p - (1 - p)) / b);
  try {
    const br = parseFloat(localStorage.getItem("sportbot_bankroll") ?? "1000");
    return Math.round(full * 0.25 * (isNaN(br) ? 1000 : br) * 100) / 100;
  } catch {
    return Math.round(full * 0.25 * 1000 * 100) / 100;
  }
}

// ─── Fixture status helpers ───────────────────────────────────────────────────

function fixtureValueBetCount(fixtureId: string, minConf: number, minEdge: number): number {
  const cached = getCachedPrediction(fixtureId);
  if (!cached) return -1; // -1 = not predicted
  return (cached.prediction.valueBets ?? []).filter(
    (vb) => vb.aiConfidence >= minConf && vb.edge >= minEdge
  ).length;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function EdgeBadge({ edge }: { edge: number }) {
  const color =
    edge >= 10
      ? "text-green-400 bg-green-500/15"
      : "text-yellow-400 bg-yellow-500/15";
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${color}`}>
      +{edge}% edge
    </span>
  );
}

function FixtureRow({
  fixture,
  minConf,
  minEdge,
  isPredicting,
  onPredict,
}: {
  fixture: Fixture;
  minConf: number;
  minEdge: number;
  isPredicting: boolean;
  onPredict: (f: Fixture) => void;
}) {
  const valueBetCount = fixtureValueBetCount(fixture.id, minConf, minEdge);
  const isCached = valueBetCount !== -1;
  const hasValue = valueBetCount > 0;

  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-800 bg-gray-900 px-4 py-3 transition-colors hover:border-gray-700">
      {/* Time */}
      <div className="w-12 shrink-0 text-center">
        <p className="text-xs font-bold text-white">{formatTime(fixture.commenceTime)}</p>
      </div>

      <div className="h-8 w-px shrink-0 bg-gray-800" />

      {/* Teams */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">
          {fixture.homeTeam}
        </p>
        <p className="truncate text-sm text-gray-500">
          {fixture.awayTeam}
        </p>
      </div>

      {/* Status / action */}
      <div className="shrink-0">
        {isPredicting ? (
          <div className="flex items-center gap-1.5 text-xs text-gray-400">
            <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Analysing...
          </div>
        ) : hasValue ? (
          <span className="flex items-center gap-1 rounded-full bg-yellow-500/15 px-2.5 py-1 text-[10px] font-bold text-yellow-400">
            ⚡ {valueBetCount} value {valueBetCount === 1 ? "bet" : "bets"}
          </span>
        ) : isCached ? (
          <div className="flex flex-col items-end gap-1">
            <span className="text-[10px] text-gray-600">No value found</span>
            <button
              onClick={() => onPredict(fixture)}
              className="text-[10px] text-gray-700 hover:text-green-400 transition-colors"
            >
              Refresh ↺
            </button>
          </div>
        ) : (
          <button
            onClick={() => onPredict(fixture)}
            className="rounded-lg bg-green-500/20 px-3 py-1.5 text-xs font-semibold text-green-400 hover:bg-green-500/30 transition-colors"
          >
            ✦ Predict
          </button>
        )}
      </div>
    </div>
  );
}

function AccumulatorCard({
  accu,
  targetMin,
  targetMax,
}: {
  accu: Accumulator;
  targetMin: number;
  targetMax: number;
}) {
  const [stake, setStake] = useState("");
  const [tracked, setTracked] = useState(false);

  useEffect(() => {
    const s = quarterKellyStake(accu.avgConfidence, accu.combinedOdds);
    setStake(s > 0 ? s.toFixed(2) : "");
    setTracked(false);
  }, [accu]);

  const inRange =
    accu.combinedOdds >= targetMin && accu.combinedOdds <= targetMax;

  const handleTrack = () => {
    const s = parseFloat(stake);
    if (!s || s <= 0) return;
    const pickLabel = accu.legs
      .map((l) => `${l.pick} (${l.homeTeam} vs ${l.awayTeam})`)
      .join(" + ");
    addBet({
      homeTeam: accu.legs[0].homeTeam,
      awayTeam: accu.legs[0].awayTeam,
      commenceTime: accu.legs[0].commenceTime,
      sport: accu.legs[0].sport as never,
      market: `Accumulator (${accu.legs.length}x)`,
      pick: pickLabel,
      odds: accu.combinedOdds,
      stake: s,
      aiConfidence: accu.avgConfidence,
      edge: accu.avgEdge,
      ev: accu.legs.reduce((sum, l) => sum + l.ev, 0) / accu.legs.length,
    });
    setTracked(true);
    window.dispatchEvent(new Event("storage"));
  };

  return (
    <div className="rounded-xl border border-green-800/60 bg-green-950/15 p-5">
      <div className="mb-4 flex items-center gap-2">
        <span className="text-base">🎯</span>
        <h3 className="text-sm font-bold text-green-400">Recommended Accumulator</h3>
        <span className="rounded-full bg-green-500/15 px-2 py-0.5 text-xs font-bold text-green-400">
          {accu.legs.length} legs
        </span>
      </div>

      <div className="mb-4 space-y-2">
        {accu.legs.map((leg, i) => (
          <div
            key={leg.fixtureId}
            className="flex items-center gap-3 rounded-lg bg-gray-800/50 px-3 py-2.5"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-500/20 text-[10px] font-bold text-green-400">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-gray-500">
                {leg.homeTeam} vs {leg.awayTeam} — {leg.market}
              </p>
              <p className="text-sm font-semibold text-white">
                {leg.pick}
                <span className="ml-2 font-normal text-gray-400">
                  @ {leg.odds.toFixed(2)}
                </span>
              </p>
            </div>
            <EdgeBadge edge={leg.edge} />
          </div>
        ))}
      </div>

      <div className="mb-4 flex items-center gap-4 rounded-lg bg-gray-800/40 px-4 py-3">
        <div className="text-center">
          <p className={`text-2xl font-bold ${inRange ? "text-green-400" : "text-yellow-400"}`}>
            {accu.combinedOdds.toFixed(2)}
          </p>
          <p className="text-[10px] text-gray-600">Combined odds</p>
          {!inRange && (
            <p className="mt-0.5 text-[9px] text-yellow-600">Outside target range</p>
          )}
        </div>
        <div className="h-8 w-px bg-gray-700" />
        <div className="text-center">
          <p className="text-lg font-bold text-yellow-400">+{accu.avgEdge}%</p>
          <p className="text-[10px] text-gray-600">Avg edge</p>
        </div>
        <div className="h-8 w-px bg-gray-700" />
        <div className="text-center">
          <p className="text-lg font-bold text-white">{accu.avgConfidence}%</p>
          <p className="text-[10px] text-gray-600">Avg conf</p>
        </div>
      </div>

      {tracked ? (
        <p className="text-center text-sm font-semibold text-green-400">
          ✓ Added to tracker
        </p>
      ) : (
        <div className="flex items-center gap-2">
          <div className="relative">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-500">
              ₦
            </span>
            <input
              type="number"
              value={stake}
              onChange={(e) => setStake(e.target.value)}
              className="w-28 rounded-lg border border-gray-700 bg-gray-800 py-2 pl-6 pr-2 text-sm text-white outline-none focus:border-green-500"
              placeholder="Stake"
              min="0.01"
            />
          </div>
          <button
            onClick={handleTrack}
            className="flex-1 rounded-lg bg-green-500/20 py-2 text-sm font-semibold text-green-400 hover:bg-green-500/30 transition-colors"
          >
            📋 Track Accumulator
          </button>
        </div>
      )}
    </div>
  );
}

function LegCard({
  leg,
  index,
  selected,
  onToggle,
}: {
  leg: AccumulatorLeg;
  index: number;
  selected: boolean;
  onToggle: (id: string) => void;
}) {
  return (
    <div
      onClick={() => onToggle(leg.fixtureId)}
      className={`cursor-pointer rounded-xl border p-4 transition-colors ${
        selected
          ? "border-green-700 bg-green-950/20"
          : "border-gray-800 bg-gray-900 hover:border-gray-700"
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
            selected ? "border-green-500 bg-green-500" : "border-gray-600"
          }`}
        >
          {selected && (
            <svg
              className="h-2.5 w-2.5 text-gray-950"
              viewBox="0 0 12 10"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M1 5l3.5 3.5L11 1" />
            </svg>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] text-gray-600">
              {sportDisplayName(leg.sport)}
            </span>
            <span className="text-[10px] text-gray-700">
              {formatDateShort(leg.commenceTime)}
            </span>
          </div>
          <p className="text-sm font-semibold text-white">
            {leg.homeTeam}{" "}
            <span className="text-gray-600">vs</span> {leg.awayTeam}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-500">{leg.market}</span>
            <span className="text-xs font-semibold text-white">{leg.pick}</span>
            <span className="text-xs text-gray-400">@ {leg.odds.toFixed(2)}</span>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <EdgeBadge edge={leg.edge} />
          <p
            className={`mt-1 text-xs font-medium ${
              leg.aiConfidence >= 70
                ? "text-green-400"
                : leg.aiConfidence >= 60
                ? "text-yellow-400"
                : "text-red-400"
            }`}
          >
            {leg.aiConfidence}% conf
          </p>
        </div>
      </div>
      <div className="mt-2 flex justify-end">
        <span className="text-[9px] text-gray-700">Pick #{index + 1}</span>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PicksPage() {
  // Sport + fixture state
  const [activeSport, setActiveSport] = useState<SportKey>("soccer_epl");
  const [availableSports, setAvailableSports] = useState<string[] | null>(null);
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [loadingFixtures, setLoadingFixtures] = useState(false);
  const [fixturesError, setFixturesError] = useState<string | null>(null);
  const [isOffSeason, setIsOffSeason] = useState(false);
  const [dayTab, setDayTab] = useState<DayTab>("today");
  const [predictingId, setPredictingId] = useState<string | null>(null);

  // Threshold + accumulator state
  const [minConf, setMinConf] = useState(60);
  const [minEdge, setMinEdge] = useState(5);
  const [targetIdx, setTargetIdx] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [useCustomSelection, setUseCustomSelection] = useState(false);
  const [allLegs, setAllLegs] = useState<AccumulatorLeg[]>([]);
  // refreshKey increments after each new prediction to re-read cache
  const [refreshKey, setRefreshKey] = useState(0);

  // Fetch available sports once
  useEffect(() => {
    fetch("/api/sports")
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d)) setAvailableSports(d); })
      .catch(() => setAvailableSports([]));
  }, []);

  // Fetch fixtures when sport changes
  const fetchFixtures = useCallback(async (sport: SportKey) => {
    setLoadingFixtures(true);
    setFixturesError(null);
    setIsOffSeason(false);
    setFixtures([]);
    try {
      const res = await fetch(`/api/fixtures?sport=${sport}`);
      const data = await res.json();
      if (res.status === 404 && data.error === "OFF_SEASON") {
        setIsOffSeason(true);
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "Failed to load");
      setFixtures(data);
    } catch (err) {
      setFixturesError(err instanceof Error ? err.message : "Failed to load fixtures");
    } finally {
      setLoadingFixtures(false);
    }
  }, []);

  useEffect(() => {
    fetchFixtures(activeSport);
  }, [activeSport, fetchFixtures]);

  // Reload qualifying legs whenever thresholds change or a new prediction is cached
  useEffect(() => {
    setAllLegs(getQualifyingLegs(minConf, minEdge));
    setSelectedIds(new Set());
    setUseCustomSelection(false);
  }, [minConf, minEdge, refreshKey]);

  // Predict a single fixture and cache the result
  const handlePredictFixture = async (fixture: Fixture) => {
    setPredictingId(fixture.id);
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
      const data: Prediction = await res.json();
      if (res.ok) {
        setCachedPrediction(fixture, data);
        setRefreshKey((k) => k + 1); // triggers re-read of qualifying legs
      }
    } catch {
      // silently fail — button resets and user can retry
    } finally {
      setPredictingId(null);
    }
  };

  // Day filtering
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today.getTime() + 86400000);

  const filteredFixtures = useMemo(() => {
    return fixtures.filter((f) => {
      const d = new Date(f.commenceTime);
      if (dayTab === "today") return isSameDay(d, today);
      if (dayTab === "tomorrow") return isSameDay(d, tomorrow);
      return true;
    });
  }, [fixtures, dayTab, today, tomorrow]);

  const todayCount = useMemo(
    () => fixtures.filter((f) => isSameDay(new Date(f.commenceTime), today)).length,
    [fixtures, today]
  );
  const tomorrowCount = useMemo(
    () => fixtures.filter((f) => isSameDay(new Date(f.commenceTime), tomorrow)).length,
    [fixtures, tomorrow]
  );

  // Accumulator
  const target = TARGET_OPTIONS[targetIdx];

  const accumulatorLegs = useMemo<AccumulatorLeg[]>(() => {
    if (useCustomSelection && selectedIds.size >= 2) {
      return allLegs.filter((l) => selectedIds.has(l.fixtureId));
    }
    return allLegs;
  }, [allLegs, selectedIds, useCustomSelection]);

  const accumulator = useMemo<Accumulator | null>(
    () => buildBestAccumulator(accumulatorLegs, target.min, target.max),
    [accumulatorLegs, target]
  );

  const handleToggle = (id: string) => {
    setUseCustomSelection(true);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-white">
          ✦ Smart <span className="text-green-400">Picks</span>
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Browse today&apos;s fixtures, predict them, and the best value bets auto-build your accumulator
        </p>
      </div>

      {/* ── Section 1: Today's Fixtures ─────────────────────────────────── */}
      <section className="mb-8">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
          Upcoming Fixtures
        </h2>

        {/* Sport selector */}
        <div className="mb-4">
          <SportTabs
            active={activeSport}
            onChange={(s) => setActiveSport(s)}
            availableSports={availableSports}
          />
        </div>

        {/* Day tabs */}
        {!loadingFixtures && !isOffSeason && fixtures.length > 0 && (
          <div className="mb-3 flex gap-1 rounded-xl bg-gray-900 p-1">
            {(
              [
                { key: "today" as DayTab, label: "Today", count: todayCount },
                { key: "tomorrow" as DayTab, label: "Tomorrow", count: tomorrowCount },
                { key: "all" as DayTab, label: "All", count: fixtures.length },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                onClick={() => setDayTab(t.key)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium transition-colors ${
                  dayTab === t.key
                    ? "bg-green-500 text-gray-950"
                    : "text-gray-400 hover:bg-gray-800 hover:text-white"
                }`}
              >
                {t.label}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-xs ${
                    dayTab === t.key
                      ? "bg-green-600 text-white"
                      : "bg-gray-700 text-gray-500"
                  }`}
                >
                  {t.count}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Fixture list */}
        {loadingFixtures ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-xl bg-gray-800"
              />
            ))}
          </div>
        ) : isOffSeason ? (
          <div className="rounded-xl border border-gray-800 bg-gray-900 p-8 text-center">
            <p className="text-3xl">🏟️</p>
            <p className="mt-3 text-sm font-semibold text-white">Off Season</p>
            <p className="mt-1 text-xs text-gray-500">No fixtures for this league right now. Try another league.</p>
          </div>
        ) : fixturesError ? (
          <div className="rounded-xl border border-red-900 bg-red-950/30 p-4 text-center">
            <p className="text-sm text-red-400">{fixturesError}</p>
            <button
              onClick={() => fetchFixtures(activeSport)}
              className="mt-2 text-xs text-red-600 hover:text-red-400"
            >
              Try again
            </button>
          </div>
        ) : filteredFixtures.length === 0 ? (
          <div className="rounded-xl border border-gray-800 bg-gray-900 p-8 text-center">
            <p className="text-3xl">📅</p>
            <p className="mt-3 text-sm font-semibold text-white">
              No {dayTab === "today" ? "fixtures today" : dayTab === "tomorrow" ? "fixtures tomorrow" : "fixtures"}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {dayTab !== "all" ? "Try switching to All to see the full schedule." : "Check another league."}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredFixtures.map((fixture) => (
              <FixtureRow
                key={fixture.id}
                fixture={fixture}
                minConf={minConf}
                minEdge={minEdge}
                isPredicting={predictingId === fixture.id}
                onPredict={handlePredictFixture}
              />
            ))}
          </div>
        )}
      </section>

      {/* ── Section 2: Threshold controls ───────────────────────────────── */}
      <section className="mb-6">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
          Value Bet Filters
        </h2>
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-gray-800 bg-gray-900 p-4">
          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
              Min Confidence
            </p>
            <div className="flex gap-1">
              {CONF_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  onClick={() => setMinConf(o.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    minConf === o.value
                      ? "bg-green-500 text-gray-950"
                      : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <div className="h-8 w-px bg-gray-800" />
          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
              Min Edge
            </p>
            <div className="flex gap-1">
              {EDGE_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  onClick={() => setMinEdge(o.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    minEdge === o.value
                      ? "bg-yellow-500 text-gray-950"
                      : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Section 3: Accumulator + Qualifying Picks ───────────────────── */}
      {allLegs.length === 0 ? (
        <div className="rounded-xl border border-gray-800 bg-gray-900 p-12 text-center">
          <p className="text-4xl">🎯</p>
          <p className="mt-4 text-base font-semibold text-white">No qualifying picks yet</p>
          <p className="mt-2 text-sm text-gray-500 mx-auto max-w-xs">
            Click <span className="text-green-400">✦ Predict</span> on any fixture above to analyse it. Value bets that meet your filters appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Target odds */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
              Target accumulator odds
            </p>
            <div className="flex gap-2">
              {TARGET_OPTIONS.map((o, i) => (
                <button
                  key={o.label}
                  onClick={() => setTargetIdx(i)}
                  className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                    targetIdx === i
                      ? "border-green-700 bg-green-950/30 text-green-400"
                      : "border-gray-800 bg-gray-900 text-gray-400 hover:border-gray-700"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          {/* Accumulator card */}
          {accumulator ? (
            <AccumulatorCard
              accu={accumulator}
              targetMin={target.min}
              targetMax={target.max}
            />
          ) : (
            <div className="rounded-xl border border-gray-800 bg-gray-900 p-6 text-center text-sm text-gray-500">
              Need at least 2 qualifying picks to build an accumulator.
            </div>
          )}

          {/* All qualifying picks */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                All Qualifying Picks ({allLegs.length})
              </h2>
              {useCustomSelection && selectedIds.size > 0 && (
                <button
                  onClick={() => { setSelectedIds(new Set()); setUseCustomSelection(false); }}
                  className="text-xs text-gray-600 hover:text-white transition-colors"
                >
                  Reset selection
                </button>
              )}
            </div>
            <p className="mb-3 text-xs text-gray-600">
              Tap picks to manually choose which legs to include in the accumulator
            </p>
            <div className="space-y-2">
              {allLegs.map((leg, i) => (
                <LegCard
                  key={leg.fixtureId}
                  leg={leg}
                  index={i}
                  selected={selectedIds.has(leg.fixtureId)}
                  onToggle={handleToggle}
                />
              ))}
            </div>
          </div>

          <p className="text-center text-xs text-gray-700">
            Picks sourced from cached predictions · Expires after 48h
          </p>
        </div>
      )}
    </main>
  );
}
