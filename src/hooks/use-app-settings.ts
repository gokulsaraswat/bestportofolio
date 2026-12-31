"use client";

import { useState, useEffect, useMemo } from "react";
import { SITE_SETTINGS, resolveStaleSamples } from "@/lib/settings-registry";

/**
 * Shared, fetch-once access to the public site settings.
 *
 * Previously each hook instance owned its own copy and only the caller that
 * *started* the request applied the result — any component that mounted while
 * the request was already in flight received the pending promise and then
 * silently kept the defaults forever. Settings are now broadcast to every
 * subscriber when they arrive.
 */

export type AppSettings = Record<string, unknown> & {
  [K in keyof typeof SITE_SETTINGS]?: (typeof SITE_SETTINGS)[K]["default"];
} & { name?: string; shortname?: string; email?: string; githubUrl?: string; linkedinUrl?: string; twitterUrl?: string; resumeUrl?: string; avatarUrl?: string; heroTypingLines?: string; chatBotEnabled?: boolean };

// Defaults come from the registry (single source of truth) so the
// client can never drift from the API/admin defaults again.
const DEFAULTS: AppSettings = Object.fromEntries(
  Object.entries(SITE_SETTINGS).map(([key, def]) => [key, def.default])
) as AppSettings;

let cachedSettings: AppSettings | null = null;
let inFlight: Promise<AppSettings> | null = null;
const subscribers = new Set<(s: AppSettings) => void>();

function loadSettings(): Promise<AppSettings> {
  if (cachedSettings) return Promise.resolve(cachedSettings);
  if (inFlight) return inFlight;

  inFlight = (async () => {
    let merged = DEFAULTS;
    let ok = false;
    try {
      const res = await fetch("/api/settings");
      if (res.ok) {
        merged = { ...DEFAULTS, ...resolveStaleSamples(await res.json()) };
        ok = true;
      }
    } catch {
      // Fall back to defaults — settings are presentational, never critical.
    }
    // Only a successful read is cached for the session: a transient
    // failure (offline blip, 500) must not pin registry defaults until
    // reload — the next mount retries.
    if (ok) cachedSettings = merged;
    inFlight = null;
    subscribers.forEach((notify) => notify(merged));
    return merged;
  })();

  return inFlight;
}

// Admin live preview: parent /admin posts unsaved settings into the
// preview iframe; merge public keys only, same-origin + embedded only,
// so a random opener can never restyle a visitor's page.
if (typeof window !== 'undefined' && window.parent !== window) {
  window.addEventListener('message', (e: MessageEvent) => {
    if (e.origin !== window.location.origin) return
    const data = e.data as { type?: string; settings?: Record<string, unknown> } | null
    if (!data || data.type !== 'portfolio-preview-settings' || !data.settings) return
    const clean: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(data.settings)) {
      const def = Object.hasOwn(SITE_SETTINGS, k)
        ? (SITE_SETTINGS as Record<string, { public: boolean }>)[k] : undefined
      if (def?.public || ['name','shortname','occupation','company','bio','tagline','avatarUrl','resumeUrl','githubUrl','linkedinUrl','twitterUrl','websiteUrl','youtube','spotify','codechef','leetcode','skills','certifications','carouselImages','codeReviewPhilosophy','agileExperience','heroTypingLines'].includes(k)) clean[k] = v
    }
    cachedSettings = { ...(cachedSettings ?? DEFAULTS), ...resolveStaleSamples(clean) }
    subscribers.forEach((notify) => notify(cachedSettings as AppSettings))
  })
}

export function useAppSettings(): AppSettings & { loading: boolean } {
  const [settings, setSettings] = useState<AppSettings>(cachedSettings ?? DEFAULTS);
  const [loading, setLoading] = useState(!cachedSettings);

  useEffect(() => {
    if (cachedSettings) {
      setSettings(cachedSettings);
      setLoading(false);
      return;
    }

    const notify = (s: AppSettings) => {
      setSettings(s);
      setLoading(false);
    };
    subscribers.add(notify);

    loadSettings().then(notify);

    return () => { subscribers.delete(notify); };
  }, []);

  // Stable identity: consumers memoise on the settings object (music
  // playlist, MDX toggles); a fresh spread every render defeated that
  // and re-sanitised the playlist on every music timeupdate.
  return useMemo(() => ({ ...settings, loading }), [settings, loading]);
}
