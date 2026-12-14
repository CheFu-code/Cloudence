"use client";

import { useEffect } from "react";
import { connectInteractionSounds } from "@/lib/interaction-sound-events";

export function WorkspaceSounds() {
  useEffect(connectInteractionSounds, []);
  return null;
}
