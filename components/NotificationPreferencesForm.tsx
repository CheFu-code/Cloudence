"use client";

import { useState } from "react";
import {
  updateNotificationPreferences,
  type NotificationPreferences,
} from "@/lib/actions/library.actions";

export default function NotificationPreferencesForm({
  initialPreferences,
}: {
  initialPreferences: NotificationPreferences;
}) {
  const [preferences, setPreferences] = useState(initialPreferences);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const toggle = async (key: keyof NotificationPreferences) => {
    if (saving) return;
    const next = { ...preferences, [key]: !preferences[key] };
    setSaving(true);
    setError("");
    try {
      const saved = await updateNotificationPreferences(next);
      setPreferences(saved);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Notification preferences could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="w-full max-w-3xl space-y-4">
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        These preferences control Cloudence alerts on registered mobile
        devices. Browser push notifications are not currently supported.
      </div>
      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-5">
        <PreferenceToggle
          title="Storage quota"
          description="Alert when workspace storage reaches 80%."
          enabled={preferences.quotaAlertsEnabled}
          disabled={saving}
          onChange={() => toggle("quotaAlertsEnabled")}
        />
        <PreferenceToggle
          title="Collaborator activity"
          description="Alert when you are given or removed from a shared file."
          enabled={preferences.collaboratorActivityEnabled}
          disabled={saving}
          onChange={() => toggle("collaboratorActivityEnabled")}
        />
      </div>
      {saving && <p role="status" className="text-sm text-slate-500">Saving…</p>}
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
    </section>
  );
}

function PreferenceToggle({
  title,
  description,
  enabled,
  disabled,
  onChange,
}: {
  title: string;
  description: string;
  enabled: boolean;
  disabled: boolean;
  onChange: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-5 py-5">
      <div>
        <h2 className="font-semibold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={title}
        disabled={disabled}
        onClick={onChange}
        className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-60 ${
          enabled ? "bg-teal-700" : "bg-slate-300"
        }`}
      >
        <span
          className={`absolute top-1 size-5 rounded-full bg-white transition ${
            enabled ? "left-6" : "left-1"
          }`}
        />
      </button>
    </div>
  );
}
