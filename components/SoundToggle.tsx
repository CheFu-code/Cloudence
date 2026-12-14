"use client";

import { useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { getServerSoundsEnabled, getSoundsEnabled, setSoundsEnabled, subscribeSounds } from "@/lib/interaction-sounds";

export function SoundToggle() {
  const enabled = useSyncExternalStore(subscribeSounds, getSoundsEnabled, getServerSoundsEnabled);
  const Icon = enabled ? Volume2 : VolumeX;
  return <button type="button" data-ui-sound="none" aria-label="Sound effects" aria-pressed={enabled}
    title={enabled ? "Turn sound effects off" : "Turn sound effects on"} onClick={() => setSoundsEnabled(!enabled)}
    className="flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-teal-50 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
    <Icon className="size-4" aria-hidden="true" />
  </button>;
}
