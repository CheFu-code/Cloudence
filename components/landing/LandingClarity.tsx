"use client";

import Script from "next/script";
import { useEffect, useState } from "react";

const consentKey = "cloudence.landing.analytics.v1";
type ClarityWindow = Window & { clarity?: (command: string, consent: { analytics_Storage: string; ad_Storage: string }) => void };
const projectId = "ztv6g3zrxh";

export function LandingClarity() {
  const [choice, setChoice] = useState<"allow" | "deny" | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Only an initial, query-free homepage document may start a recording.
    // The landing page uses native links when leaving it, ending that document.
    const entry = performance.getEntriesByType("navigation")[0];
    if (!entry || new URL(entry.name).pathname !== "/" ||
        window.location.pathname !== "/" || window.location.search ||
        (window.location.hash && !document.getElementById(window.location.hash.slice(1)))) return;
    try {
      const value = localStorage.getItem(consentKey);
      if (value === "allow" || value === "deny") setChoice(value);
      setReady(true);
    } catch {
      // Fail closed when the visitor's choice cannot be persisted.
    }
  }, []);

  function revoke() {
    (window as ClarityWindow).clarity?.("consentv2", { analytics_Storage: "denied", ad_Storage: "denied" });
  }

  function choose(next: "allow" | "deny") {
    try {
      localStorage.setItem(consentKey, next);
    } catch {
      if (choice === "allow") {
        revoke();
        window.location.replace("/?analytics=off");
      }
      return;
    }
    if (choice === "allow" && next === "deny") {
      revoke();
      window.location.reload();
      return;
    }
    setChoice(next);
  }

  if (!ready) return null;
  return (
    <li>
      <details data-homepage-privacy>
        <summary className="cursor-pointer list-none underline underline-offset-2 [&::-webkit-details-marker]:hidden">
          Privacy choices
        </summary>
        <section aria-label="Optional website analytics" className="mt-2 space-y-2 text-sm">
          <p>Microsoft Clarity measures clicks and records interactions on the public homepage only. Sign-in and workspace pages aren’t recorded.</p>
          <div className="flex flex-wrap gap-3">
            {choice !== "allow" && <button type="button" className="underline" onClick={() => choose("allow")}>Allow homepage analytics</button>}
            {choice !== "deny" && <button type="button" className="underline" onClick={() => choose("deny")}>{choice === "allow" ? "Turn off homepage analytics" : "No thanks"}</button>}
          </div>
        </section>
      </details>
      {choice === "allow" && (
        <Script id="cloudence-landing-clarity" strategy="afterInteractive">{`
          (function(c,l,a,r,i,t,y){
            c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
            c[a]("consentv2",{analytics_Storage:"granted",ad_Storage:"denied"});
            t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
            y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
          })(window,document,"clarity","script",${JSON.stringify(projectId)});
        `}</Script>
      )}
    </li>
  );
}
