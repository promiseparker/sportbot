"use client";

export type DayFilter = "all" | "today" | "tomorrow" | "this_week";

const FILTERS: { key: DayFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "today", label: "Today" },
  { key: "tomorrow", label: "Tomorrow" },
  { key: "this_week", label: "This Week" },
];

interface DayFilterProps {
  active: DayFilter;
  onChange: (filter: DayFilter) => void;
  counts: Record<DayFilter, number>;
}

export default function DayFilterBar({ active, onChange, counts }: DayFilterProps) {
  return (
    <div className="flex gap-2 flex-wrap">
      {FILTERS.map((f) => (
        <button
          key={f.key}
          onClick={() => onChange(f.key)}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all duration-200 ${
            active === f.key
              ? "bg-green-500 text-gray-950"
              : "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white"
          }`}
        >
          {f.label}
          <span
            className={`rounded-full px-1.5 py-0.5 text-xs font-bold ${
              active === f.key ? "bg-green-600 text-white" : "bg-gray-700 text-gray-400"
            }`}
          >
            {counts[f.key]}
          </span>
        </button>
      ))}
    </div>
  );
}
