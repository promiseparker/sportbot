"use client";

import { useState, useEffect } from "react";
import type { ValueBet } from "@/lib/types";

interface KellyCalculatorProps {
  valueBets: ValueBet[];
}

/** Kelly fraction: f* = (b·p − q) / b   where b = odds−1, p = AI prob, q = 1−p */
function kellyFraction(aiConfidence: number, odds: number): number {
  const p = aiConfidence / 100;
  const b = odds - 1;
  const f = (b * p - (1 - p)) / b;
  return Math.max(0, f);
}

function stakeAmount(fraction: number, bankroll: number): string {
  const amount = fraction * bankroll;
  return amount < 1 ? `₦${amount.toFixed(2)}` : `₦${Math.round(amount)}`;
}

const KELLY_LEVELS = [
  { label: "Full Kelly", multiplier: 1, risk: "Aggressive", color: "text-red-400", bg: "bg-red-500/10 border-red-800" },
  { label: "Half Kelly", multiplier: 0.5, risk: "Moderate", color: "text-yellow-400", bg: "bg-yellow-500/10 border-yellow-800" },
  { label: "Quarter Kelly", multiplier: 0.25, risk: "Conservative", color: "text-green-400", bg: "bg-green-500/10 border-green-800", recommended: true },
];

export default function KellyCalculator({ valueBets }: KellyCalculatorProps) {
  const [bankroll, setBankroll] = useState(1000);
  const [inputVal, setInputVal] = useState("1000");
  const [open, setOpen] = useState(true);

  // Persist bankroll across sessions
  useEffect(() => {
    const saved = localStorage.getItem("sportbot_bankroll");
    if (saved) {
      const n = parseFloat(saved);
      if (!isNaN(n) && n > 0) { setBankroll(n); setInputVal(saved); }
    }
  }, []);

  const handleBankrollChange = (val: string) => {
    setInputVal(val);
    const n = parseFloat(val);
    if (!isNaN(n) && n > 0) {
      setBankroll(n);
      localStorage.setItem("sportbot_bankroll", String(n));
    }
  };

  if (!valueBets.length) return null;

  return (
    <div className="rounded-xl border border-blue-500/30 bg-blue-500/5">
      {/* Header — toggleable */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between p-4"
      >
        <div className="flex items-center gap-2">
          <span className="text-base">🏦</span>
          <h3 className="text-sm font-bold text-blue-400">Kelly Stake Calculator</h3>
          <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-xs font-bold text-blue-400">
            {valueBets.length} bet{valueBets.length > 1 ? "s" : ""}
          </span>
        </div>
        <svg
          className={`h-4 w-4 text-gray-500 transition-transform ${open ? "rotate-180" : ""}`}
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="border-t border-blue-500/20 p-4 space-y-4">
          {/* Bankroll input */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-gray-400">
              Your Bankroll
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">₦</span>
                <input
                  type="number"
                  value={inputVal}
                  onChange={(e) => handleBankrollChange(e.target.value)}
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 py-2 pl-7 pr-3 text-sm text-white outline-none focus:border-blue-500"
                  placeholder="1000"
                  min="1"
                />
              </div>
              <p className="text-xs text-gray-600">Saved automatically</p>
            </div>
          </div>

          {/* Stakes per value bet */}
          <div className="space-y-3">
            {valueBets.map((vb, i) => {
              const fullKelly = kellyFraction(vb.aiConfidence, vb.odds);

              return (
                <div key={i} className="rounded-lg bg-gray-800/50 p-3">
                  <div className="mb-2">
                    <p className="text-xs text-gray-500">{vb.market}</p>
                    <p className="text-sm font-semibold text-white">
                      {vb.pick}{" "}
                      <span className="font-normal text-gray-400">@ {vb.odds.toFixed(2)}</span>
                      <span className="ml-2 text-xs font-bold text-yellow-400">+{vb.edge}% edge</span>
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {KELLY_LEVELS.map((level) => {
                      const fraction = fullKelly * level.multiplier;
                      const pct = (fraction * 100).toFixed(1);
                      const amount = stakeAmount(fraction, bankroll);
                      return (
                        <div
                          key={level.label}
                          className={`relative rounded-lg border p-2 text-center ${level.bg}`}
                        >
                          {level.recommended && (
                            <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-green-600 px-1.5 py-0.5 text-[9px] font-bold text-white whitespace-nowrap">
                              ✓ Recommended
                            </span>
                          )}
                          <p className={`text-xs font-medium ${level.color}`}>{level.label}</p>
                          <p className="text-base font-bold text-white mt-0.5">{amount}</p>
                          <p className="text-[10px] text-gray-500">{pct}% of bankroll</p>
                          <p className="text-[10px] text-gray-600">{level.risk}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Explanation */}
          <div className="rounded-lg bg-gray-800/30 p-3 text-xs text-gray-600 space-y-1">
            <p><span className="text-gray-500 font-medium">Kelly Criterion</span> calculates the mathematically optimal stake to maximise long-term growth.</p>
            <p>Quarter Kelly is recommended — it reduces variance and protects your bankroll from swings while still capturing most of the edge.</p>
            <p className="text-gray-700">Formula: f* = (odds × p − (1−p)) ÷ (odds−1) where p = AI confidence</p>
          </div>
        </div>
      )}
    </div>
  );
}
