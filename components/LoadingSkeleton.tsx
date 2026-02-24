export default function LoadingSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="animate-pulse rounded-xl border border-gray-800 bg-gray-900 p-5"
        >
          {/* Date badge */}
          <div className="mb-4 h-5 w-28 rounded-full bg-gray-800" />

          {/* Teams */}
          <div className="mb-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="h-5 w-32 rounded bg-gray-800" />
              <div className="h-5 w-5 rounded-full bg-gray-800" />
            </div>
            <div className="h-px bg-gray-800" />
            <div className="flex items-center justify-between">
              <div className="h-5 w-28 rounded bg-gray-800" />
              <div className="h-5 w-5 rounded-full bg-gray-800" />
            </div>
          </div>

          {/* Odds */}
          <div className="mb-4 flex gap-2">
            <div className="h-9 flex-1 rounded-lg bg-gray-800" />
            <div className="h-9 flex-1 rounded-lg bg-gray-800" />
            <div className="h-9 flex-1 rounded-lg bg-gray-800" />
          </div>

          {/* Button */}
          <div className="h-10 w-full rounded-lg bg-gray-800" />
        </div>
      ))}
    </div>
  );
}
