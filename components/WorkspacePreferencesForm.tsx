"use client";

import { useEffect, useState } from "react";
import type { ViewType } from "@/components/ViewToggle";
import { DEFAULT_FILE_VIEW_KEY } from "@/lib/workspace-preferences";

export default function WorkspacePreferencesForm() {
  const [view, setView] = useState<ViewType>("grid");
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(DEFAULT_FILE_VIEW_KEY);
      if (saved === "grid" || saved === "list") setView(saved);
    } catch {
      setError("This browser does not allow workspace preferences to be read.");
    }
    setLoaded(true);
  }, []);

  const choose = (next: ViewType) => {
    try {
      window.localStorage.setItem(DEFAULT_FILE_VIEW_KEY, next);
      setView(next);
      setError("");
    } catch {
      setError("This browser does not allow workspace preferences to be saved.");
    }
  };

  return (
    <section className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold text-slate-900">Default file view</h2>
      <p className="mt-1 text-sm text-slate-600">
        Choose the layout used when opening file collections in this browser.
      </p>
      <div className="mt-5 inline-flex rounded-lg bg-slate-100 p-1" role="group" aria-label="Default file view">
        {(["grid", "list"] as const).map((option) => (
          <button
            key={option}
            type="button"
            disabled={!loaded}
            aria-pressed={view === option}
            onClick={() => choose(option)}
            className={`min-w-24 rounded-md px-4 py-2 text-sm font-medium capitalize ${
              view === option ? "bg-white text-teal-800 shadow-sm" : "text-slate-600"
            }`}
          >
            {option}
          </button>
        ))}
      </div>
      <p role="status" className="mt-3 text-xs text-slate-500">
        {loaded ? "Saved on this browser." : "Loading preference…"}
      </p>
      {error && <p role="alert" className="mt-2 text-sm text-error">{error}</p>}
    </section>
  );
}
