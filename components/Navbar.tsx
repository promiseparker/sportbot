"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getPendingCount } from "@/lib/tracker";
import { getAllCachedPredictions } from "@/lib/prediction-cache";

export default function Navbar() {
  const pathname = usePathname();
  const [pendingCount, setPendingCount] = useState(0);
  const [historyCount, setHistoryCount] = useState(0);

  useEffect(() => {
    const update = () => {
      setPendingCount(getPendingCount());
      setHistoryCount(getAllCachedPredictions().length);
    };
    update();
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);

  useEffect(() => {
    setPendingCount(getPendingCount());
    setHistoryCount(getAllCachedPredictions().length);
  }, [pathname]);

  return (
    <nav className="border-b border-gray-800 bg-gray-950">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-green-500">
              <span className="text-lg font-bold text-gray-950">S</span>
            </div>
            <div>
              <span className="text-xl font-bold text-white">SportBot</span>
              <span className="ml-2 text-xs font-medium text-green-400 uppercase tracking-wider">
                AI Predictions
              </span>
            </div>
          </Link>

          {/* Nav links */}
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                pathname === "/"
                  ? "bg-gray-800 text-white"
                  : "text-gray-400 hover:bg-gray-800 hover:text-white"
              }`}
            >
              Fixtures
            </Link>

            <Link
              href="/picks"
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                pathname === "/picks"
                  ? "bg-gray-800 text-white"
                  : "text-gray-400 hover:bg-gray-800 hover:text-white"
              }`}
            >
              ✦ Picks
            </Link>

            <Link
              href="/history"
              className={`relative flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                pathname === "/history"
                  ? "bg-gray-800 text-white"
                  : "text-gray-400 hover:bg-gray-800 hover:text-white"
              }`}
            >
              🕐 History
              {historyCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-500 px-1 text-[10px] font-bold text-white">
                  {historyCount}
                </span>
              )}
            </Link>

            <Link
              href="/tracker"
              className={`relative flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                pathname === "/tracker"
                  ? "bg-gray-800 text-white"
                  : "text-gray-400 hover:bg-gray-800 hover:text-white"
              }`}
            >
              📋 Tracker
              {pendingCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-green-500 px-1 text-[10px] font-bold text-gray-950">
                  {pendingCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
}
