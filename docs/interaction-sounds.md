# Lightweight interaction sounds

The authenticated workspace mounts `WorkspaceSounds`, a listener-only client component. Existing UI animations remain in their current components. Sound runs alongside the interaction, without awaiting audio or adding animation/render loops.

- `lib/interaction-sounds.ts` owns one lazily created Web Audio context, a quiet master gain and short sine-tone envelopes. No downloaded samples, new dependencies, audio workers or decoding are needed.
- Cues last approximately 35–140 ms. A 90 ms cooldown and a four-voice cap prevent rapid selections and simultaneous notifications from building up audio.
- Menus cue on pointer/key down to match Radix's animation timing. Selection, navigation, stars/pins, view switches and completed/error toasts use distinct cues. Hovering, typing and passive page entrances remain silent.
- No sound starts before a user gesture. Audio suspends after 1.5 seconds idle, closes when the tab is hidden or the workspace unmounts, and releases oscillator/gain nodes when notes end. Async toast cues become silent after 60 seconds without interaction.
- Desktop: use the speaker button in the header. Mobile: open navigation and use Sound effects. The device preference persists in localStorage and follows changes from other tabs. Reduced-motion users start muted unless they explicitly enable sound. Unavailable audio devices/blocked storage do not interrupt file actions.

For an additional animated action, use `data-ui-sound="press|select|deselect|open|close|star|unstar|navigate"` on its interactive element; use `none` to exclude it. Avoid assigning sounds to hover or per-frame animation callbacks. Toaster feedback is already handled centrally by `use-toast`.

Verification: `node --test tests/interaction-sounds.test.cjs` covers lazy initialization, saved mute, reduced-motion override, bounded overlapping audio, hidden/stale interaction suppression, device failure and menu event timing/cleanup. These tests do not measure real-device audio latency or subjective loudness.
