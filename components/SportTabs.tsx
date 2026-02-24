"use client";

import { useState } from "react";
import type { SportKey, SportCategory, SportTab } from "@/lib/types";

const CATEGORIES: { key: SportCategory; label: string; icon: string }[] = [
  { key: "soccer", label: "Soccer", icon: "⚽" },
  { key: "basketball", label: "Basketball", icon: "🏀" },
  { key: "football", label: "Football", icon: "🏈" },
  { key: "hockey", label: "Hockey", icon: "🏒" },
  { key: "baseball", label: "Baseball", icon: "⚾" },
];

const LEAGUES: SportTab[] = [
  // Soccer
  { key: "soccer_epl", label: "Premier League", category: "soccer" },
  { key: "soccer_spain_la_liga", label: "La Liga", category: "soccer" },
  { key: "soccer_germany_bundesliga", label: "Bundesliga", category: "soccer" },
  { key: "soccer_italy_serie_a", label: "Serie A", category: "soccer" },
  { key: "soccer_france_ligue_one", label: "Ligue 1", category: "soccer" },
  { key: "soccer_uefa_champs_league", label: "Champions League", category: "soccer" },
  { key: "soccer_uefa_europa_league", label: "Europa League", category: "soccer" },
  { key: "soccer_efl_champ", label: "Championship", category: "soccer" },
  { key: "soccer_netherlands_eredivisie", label: "Eredivisie", category: "soccer" },
  { key: "soccer_portugal_primeira_liga", label: "Primeira Liga", category: "soccer" },
  { key: "soccer_turkey_super_league", label: "Süper Lig", category: "soccer" },
  { key: "soccer_belgium_first_div", label: "Pro League", category: "soccer" },
  { key: "soccer_scotland_premiership", label: "Scottish Prem", category: "soccer" },
  { key: "soccer_mexico_ligamx", label: "Liga MX", category: "soccer" },
  { key: "soccer_usa_mls", label: "MLS", category: "soccer" },
  { key: "soccer_brazil_campeonato", label: "Brasileirão", category: "soccer" },
  { key: "soccer_argentina_primera_division", label: "Liga Argentina", category: "soccer" },
  // Basketball
  { key: "basketball_nba", label: "NBA", category: "basketball" },
  { key: "basketball_ncaab", label: "NCAA", category: "basketball" },
  // Football
  { key: "americanfootball_nfl", label: "NFL", category: "football" },
  { key: "americanfootball_ncaaf", label: "College Football", category: "football" },
  // Hockey
  { key: "icehockey_nhl", label: "NHL", category: "hockey" },
  // Baseball
  { key: "baseball_mlb", label: "MLB", category: "baseball" },
];

interface SportTabsProps {
  active: SportKey;
  onChange: (sport: SportKey) => void;
  availableSports: string[] | null; // null = still loading
}

export default function SportTabs({ active, onChange, availableSports }: SportTabsProps) {
  const activeLeague = LEAGUES.find((l) => l.key === active);
  const [activeCategory, setActiveCategory] = useState<SportCategory>(
    activeLeague?.category ?? "soccer"
  );

  const leaguesInCategory = LEAGUES.filter((l) => l.category === activeCategory);

  const isAvailable = (key: SportKey) => {
    if (availableSports === null) return true; // still loading, show all
    return availableSports.includes(key);
  };

  const handleCategoryChange = (cat: SportCategory) => {
    setActiveCategory(cat);
    // Auto-select first available league in category, or first league if none available
    const available = LEAGUES.find((l) => l.category === cat && isAvailable(l.key));
    const first = available ?? LEAGUES.find((l) => l.category === cat);
    if (first) onChange(first.key);
  };

  return (
    <div className="space-y-2">
      {/* Sport category row */}
      <div className="flex gap-1 rounded-xl bg-gray-900 p-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            onClick={() => handleCategoryChange(cat.key)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
              activeCategory === cat.key
                ? "bg-green-500 text-gray-950 shadow-lg shadow-green-500/20"
                : "text-gray-400 hover:bg-gray-800 hover:text-white"
            }`}
          >
            <span className="text-base">{cat.icon}</span>
            <span className="hidden sm:inline">{cat.label}</span>
          </button>
        ))}
      </div>

      {/* League row */}
      <div className="overflow-x-auto">
        <div className="flex gap-1 rounded-xl bg-gray-900/60 p-1 min-w-max">
          {leaguesInCategory.map((league) => {
            const available = isAvailable(league.key);
            return (
              <button
                key={league.key}
                onClick={() => onChange(league.key)}
                title={!available ? "Off season — no fixtures available" : undefined}
                className={`relative rounded-lg px-3 py-2 text-xs font-medium transition-all duration-200 whitespace-nowrap ${
                  active === league.key
                    ? "bg-gray-700 text-white"
                    : available
                      ? "text-gray-500 hover:bg-gray-800 hover:text-gray-300"
                      : "text-gray-700 cursor-default"
                }`}
              >
                {league.label}
                {!available && availableSports !== null && (
                  <span className="ml-1.5 text-[10px] text-gray-700">●</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Off-season legend */}
      {availableSports !== null && leaguesInCategory.some((l) => !isAvailable(l.key)) && (
        <p className="text-xs text-gray-700 pl-1">
          ● Off season / no fixtures
        </p>
      )}
    </div>
  );
}
