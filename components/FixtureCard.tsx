"use client";

import type { Fixture } from "@/lib/types";

interface FixtureCardProps {
  fixture: Fixture;
  onPredict: (fixture: Fixture) => void;
  isPredicting: boolean;
}

function fairImplied(oddsArr: (number | null)[]): (number | null)[] {
  const valid = oddsArr.filter((o): o is number => o !== null && o > 1);
  if (valid.length < 2) return oddsArr.map(() => null);
  const total = valid.reduce((s, o) => s + 1 / o, 0);
  return oddsArr.map((o) =>
    o !== null && o > 1 ? Math.round(((1 / o) / total) * 100) : null
  );
}

function OddsBadge({
  label,
  value,
  prob,
  bookmaker,
}: {
  label: string;
  value: number | null;
  prob?: number | null;
  bookmaker?: string | null;
}) {
  if (value === null) return null;
  return (
    <div className="flex flex-1 flex-col items-center rounded-lg bg-gray-800 px-2 py-1.5">
      <span className="text-xs text-gray-500">{label}</span>
      <span className="text-sm font-bold text-white">{value.toFixed(2)}</span>
      {prob != null && <span className="text-[10px] text-gray-600">{prob}%</span>}
      {bookmaker && (
        <span className="mt-0.5 truncate w-full text-center text-[9px] text-green-600" title={bookmaker}>
          {bookmaker.length > 9 ? bookmaker.slice(0, 9) + "…" : bookmaker}
        </span>
      )}
    </div>
  );
}

function MarketRow({
  label,
  leftLabel,
  leftOdds,
  rightLabel,
  rightOdds,
}: {
  label: string;
  leftLabel: string;
  leftOdds: number | null;
  rightLabel: string;
  rightOdds: number | null;
}) {
  if (leftOdds === null && rightOdds === null) return null;
  const [leftProb, rightProb] = fairImplied([leftOdds, rightOdds]);
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-[10px] font-medium uppercase tracking-wide text-gray-600">
        {label}
      </span>
      <div className="flex flex-1 gap-1.5">
        {leftOdds !== null && (
          <div className="flex flex-1 items-center justify-between rounded-md bg-gray-800/70 px-2 py-1">
            <span className="text-xs text-gray-400">{leftLabel}</span>
            <div className="text-right">
              <span className="text-xs font-bold text-white">{leftOdds.toFixed(2)}</span>
              {leftProb != null && <span className="ml-1 text-[10px] text-gray-600">{leftProb}%</span>}
            </div>
          </div>
        )}
        {rightOdds !== null && (
          <div className="flex flex-1 items-center justify-between rounded-md bg-gray-800/70 px-2 py-1">
            <span className="text-xs text-gray-400">{rightLabel}</span>
            <div className="text-right">
              <span className="text-xs font-bold text-white">{rightOdds.toFixed(2)}</span>
              {rightProb != null && <span className="ml-1 text-[10px] text-gray-600">{rightProb}%</span>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function FixtureCard({ fixture, onPredict, isPredicting }: FixtureCardProps) {
  const { homeTeam, awayTeam, commenceTime, odds, bestOdds, totals, spreads, sport } = fixture;

  const matchDate = new Date(commenceTime);
  const now = new Date();
  const isToday = matchDate.toDateString() === now.toDateString();
  const isTomorrow = matchDate.toDateString() === new Date(now.getTime() + 86400000).toDateString();

  const dateLabel = isToday
    ? `Today ${matchDate.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
    : isTomorrow
      ? `Tomorrow ${matchDate.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
      : matchDate.toLocaleDateString("en-GB", {
          weekday: "short", month: "short", day: "numeric",
          hour: "2-digit", minute: "2-digit",
        });

  const isSoccer = sport.startsWith("soccer");

  const h2hOdds = isSoccer ? [odds.home, odds.draw, odds.away] : [odds.home, odds.away];
  const h2hProbs = fairImplied(h2hOdds);
  const homeProb = h2hProbs[0];
  const drawProb = isSoccer ? h2hProbs[1] : null;
  const awayProb = isSoccer ? h2hProbs[2] : h2hProbs[1];

  const homeSpreadLabel = spreads ? `H ${spreads.homePoint > 0 ? "+" : ""}${spreads.homePoint}` : "Home";
  const awaySpreadLabel = spreads
    ? `A ${(-spreads.homePoint) > 0 ? "+" : ""}${-spreads.homePoint}`
    : "Away";

  return (
    <div className="group flex flex-col rounded-xl border border-gray-800 bg-gray-900 p-5 transition-colors hover:border-gray-700">
      {/* Date */}
      <div className="mb-4 flex items-center justify-between">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
          isToday ? "bg-green-500/10 text-green-400" : "bg-gray-800 text-gray-400"
        }`}>
          {dateLabel}
        </span>
      </div>

      {/* Teams */}
      <div className="mb-4 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-white leading-snug">{homeTeam}</span>
          <span className="shrink-0 text-xs font-medium text-gray-600 uppercase">Home</span>
        </div>
        <div className="my-2 flex items-center gap-2">
          <div className="h-px flex-1 bg-gray-800" />
          <span className="text-xs font-medium text-gray-600">vs</span>
          <div className="h-px flex-1 bg-gray-800" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-white leading-snug">{awayTeam}</span>
          <span className="shrink-0 text-xs font-medium text-gray-600 uppercase">Away</span>
        </div>
      </div>

      {/* Odds */}
      <div className="mb-4 space-y-2">
        {(odds.home !== null || odds.away !== null) && (
          <div>
            <p className="mb-1 flex items-center justify-between text-[10px] font-medium uppercase tracking-wide text-gray-600">
              <span>{isSoccer ? "1X2 — Best odds" : "Money Line — Best odds"}</span>
            </p>
            <div className="flex gap-2">
              <OddsBadge
                label="Home" value={odds.home} prob={homeProb}
                bookmaker={bestOdds?.home?.bookmaker}
              />
              {isSoccer && (
                <OddsBadge
                  label="Draw" value={odds.draw} prob={drawProb}
                  bookmaker={bestOdds?.draw?.bookmaker}
                />
              )}
              <OddsBadge
                label="Away" value={odds.away} prob={awayProb}
                bookmaker={bestOdds?.away?.bookmaker}
              />
            </div>
          </div>
        )}

        {totals && (
          <MarketRow
            label={`O/U ${totals.point}`}
            leftLabel={`Over ${totals.point}`}
            leftOdds={totals.over}
            rightLabel={`Under ${totals.point}`}
            rightOdds={totals.under}
          />
        )}

        {spreads && (
          <MarketRow
            label="Spread"
            leftLabel={homeSpreadLabel}
            leftOdds={spreads.home}
            rightLabel={awaySpreadLabel}
            rightOdds={spreads.away}
          />
        )}
      </div>

      {/* Predict Button */}
      <button
        onClick={() => onPredict(fixture)}
        disabled={isPredicting}
        className="mt-auto flex w-full items-center justify-center gap-2 rounded-lg bg-green-500 px-4 py-2.5 text-sm font-semibold text-gray-950 transition-all hover:bg-green-400 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPredicting ? (
          <>
            <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Analyzing...
          </>
        ) : (
          <><span>✦</span> Get AI Prediction</>
        )}
      </button>
    </div>
  );
}
