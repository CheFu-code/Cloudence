export function WorkspaceSkeleton() {
  return (
    <div className="w-full" role="status" aria-label="Loading workspace">
      <div className="mb-5 h-7 w-36 rounded-lg bg-slate-200/70" />
      <div className="mb-5 h-14 rounded-xl border border-slate-200 bg-white/50" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, index) => (
          <div
            key={index}
            className="h-40 rounded-xl border border-slate-200/60 bg-white/70 p-3"
          >
            <div className="mb-4 h-3 w-12 rounded bg-slate-100" />
            <div className="h-10 rounded-lg bg-slate-100" />
            <div className="mt-4 h-2 w-2/3 rounded bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
