"use client";

export function SharedAccessEmptyState({
  query,
}: {
  query: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white px-4 py-3">
      <p className="text-sm text-slate-600">
        {query
          ? "No shared files match your search."
          : "You haven’t shared any files yet."}
      </p>
      
    </div>
  );
}
