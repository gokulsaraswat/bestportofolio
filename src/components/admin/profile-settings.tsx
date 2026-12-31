"use client";

/**
 * Admin Settings — every control here maps to a key in
 * src/lib/settings-registry.ts and has a real consumer on the public
 * site or API (docs/SETTINGS.md). Config-driven rows (Toggle/Text/
 * Select/Number) replace the old hand-written per-field JSX.
 * Music playlist UI is the music slice's MusicSettings component;
 * chat behaviour lives in AI Chat Bot (rag-settings).
 */

import { useState, useEffect } from "react";
import {
  Save, RotateCcw, Loader2, User, Palette, Layout, Type, Zap, Globe,
  MousePointer2, Music, Smartphone, Share2, Blocks, Database, RefreshCw,
  AlertCircle, CheckCircle2, Monitor, Moon, Sun, ClipboardCopy, Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useTheme } from "next-themes";
import { MusicSettings } from "./music-settings";
import { editorPlaylist, sanitizeMusicPlaylist, type MusicTrack } from "@/lib/music";
import { SITE_SETTINGS, SITE_COPY_FIELDS } from "@/lib/settings-registry";
import { SitePreview } from "./site-preview";
import { MDX_COMPONENT_NAMES } from "@/lib/mdx";

type Value = string | boolean | number;
interface Settings {
  [key: string]: Value | MusicTrack[];
  musicPlaylist: MusicTrack[];
  musicDefaultVolume: number;
}

const PROFILE_DEFAULTS: Record<string, Value> = {
  name: "Gokul Saraswat", shortname: "", occupation: "", company: "",
  email: "", phone: "", location: "", bio: "", tagline: "",
  avatarUrl: "", resumeUrl: "", githubUrl: "", linkedinUrl: "",
  twitterUrl: "", websiteUrl: "", youtube: "", spotify: "",
  codechef: "", leetcode: "", skills: "", certifications: "",
  carouselImages: "", codeReviewPhilosophy: "", agileExperience: "",
  heroTypingLines: '["Backend SDE","Java / Spring Boot"]',
  chatBotEnabled: false,
};

const DEFAULT_SETTINGS: Settings = {
  ...(Object.fromEntries(
    Object.entries(SITE_SETTINGS)
      .filter(([key]) => key !== "musicPlaylist")
      .map(([key, def]) => [key, def.default])
  ) as Record<string, Value>),
  ...PROFILE_DEFAULTS,
  enableMusic: true,
  musicPlaylist: editorPlaylist(undefined),
  musicDefaultVolume: 0.3,
};

const TABS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "hero", label: "Hero", icon: Type },
  { id: "sections", label: "Sections", icon: Layout },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "features", label: "Features", icon: Zap },
  { id: "experiments", label: "Experiments", icon: MousePointer2 },
  { id: "music", label: "Music", icon: Music },
  { id: "seo", label: "SEO", icon: Globe },
  { id: "pwa", label: "PWA", icon: Smartphone },
  { id: "social", label: "Social", icon: Share2 },
  { id: "mdx", label: "MDX", icon: Blocks },
  { id: "backup", label: "Backup", icon: Database },
  { id: "footer", label: "Footer", icon: Layout },
  { id: "copy", label: "Site copy", icon: Type },
];

function safeParseStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((i) => typeof i === "string");
  if (typeof value === "string") {
    const t = value.trim();
    if (!t) return [];
    try {
      const p = JSON.parse(t);
      if (Array.isArray(p)) return p.filter((i: unknown) => typeof i === "string");
      if (typeof p === "string") return [p];
      return [];
    } catch { return [t]; }
  }
  return [];
}

interface Ctx {
  settings: Settings;
  us: (key: string, value: Value) => void;
}

function Toggle({ ctx, k, label, desc }: { ctx: Ctx; k: string; label: string; desc?: string }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 rounded-lg p-3 hover:bg-gray-50 dark:hover:bg-gray-800/50">
      <div>
        <div className="text-sm font-medium text-gray-900 dark:text-white">{label}</div>
        {desc && <div className="text-[11px] text-gray-500 dark:text-gray-400">{desc}</div>}
      </div>
      <Switch
        checked={ctx.settings[k] === true}
        onCheckedChange={(v) => ctx.us(k, v)}
        aria-label={label}
      />
    </div>
  );
}

function Text({
  ctx, k, label, type = "text", wide, placeholder, rows,
}: {
  ctx: Ctx; k: string; label: string; type?: string; wide?: boolean;
  placeholder?: string; rows?: number;
}) {
  const value = typeof ctx.settings[k] === "string" ? (ctx.settings[k] as string) : "";
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <Label htmlFor={`set-${k}`}>{label}</Label>
      {rows ? (
        <Textarea
          id={`set-${k}`} value={value} rows={rows} placeholder={placeholder}
          onChange={(e) => ctx.us(k, e.target.value)} className="mt-1"
        />
      ) : (
        <Input
          id={`set-${k}`} type={type} value={value} placeholder={placeholder}
          onChange={(e) => ctx.us(k, e.target.value)} className="mt-1"
        />
      )}
    </div>
  );
}

function Select({
  ctx, k, label, options,
}: {
  ctx: Ctx; k: string; label: string; options: readonly string[];
}) {
  return (
    <div>
      <Label htmlFor={`set-${k}`}>{label}</Label>
      <select
        id={`set-${k}`}
        value={String(ctx.settings[k] ?? options[0])}
        onChange={(e) => ctx.us(k, e.target.value)}
        className="mt-1 flex h-11 w-full rounded-md border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 sm:h-9"
      >
        {options.map((option) => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
    </div>
  );
}

function Num({
  ctx, k, label, min, max, step = 1,
}: {
  ctx: Ctx; k: string; label: string; min: number; max: number; step?: number;
}) {
  return (
    <div>
      <Label htmlFor={`set-${k}`}>{label}</Label>
      <Input
        id={`set-${k}`} type="number" min={min} max={max} step={step}
        value={typeof ctx.settings[k] === "number" ? (ctx.settings[k] as number) : ""}
        onChange={(e) => ctx.us(k, Number(e.target.value))}
        className="mt-1"
      />
    </div>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 mt-6 text-sm font-semibold text-gray-900 first:mt-0 dark:text-white">{children}</h3>;
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-gray-500 dark:text-gray-400">{children}</p>;
}

export function ProfileSettings() {
  const { theme, setTheme } = useTheme();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [originalSettings, setOriginalSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [activeTab, setActiveTab] = useState("profile");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [copyFilter, setCopyFilter] = useState("");
  const [typingLines, setTypingLines] = useState<string[]>(["Backend SDE", "Java / Spring Boot"]);

  const showMessage = (type: "success" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/settings");
        if (!cancelled && res.ok) {
          const data = await res.json();
          const merged: Settings = { ...DEFAULT_SETTINGS, ...data };
          merged.musicPlaylist = editorPlaylist(data);
          merged.musicDefaultVolume =
            typeof data.musicDefaultVolume === "number" ? data.musicDefaultVolume : 0.3;
          if (data.enableMusic === undefined) merged.enableMusic = true;
          // One chat switch: chatBotEnabled is the truth, enableRag mirrors it.
          merged.chatBotEnabled = data.chatBotEnabled === true;
          const pl = safeParseStringArray(merged.heroTypingLines);
          if (!cancelled) {
            setTypingLines(pl.length > 0 ? pl : ["Backend SDE", "Java / Spring Boot"]);
            setSettings(merged);
            setOriginalSettings(merged);
          }
        }
      } catch { /* defaults stay */ } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const us = (key: string, value: Value) =>
    setSettings((p) => ({ ...p, [key]: value }));
  const ctx: Ctx = { settings, us };
  const hasChanges =
    JSON.stringify(settings) !== JSON.stringify(originalSettings) ||
    JSON.stringify(typingLines) !==
      JSON.stringify(safeParseStringArray(originalSettings.heroTypingLines));

  const handleSave = async () => {
    setSaving(true);
    try {
      const cleanedPlaylist = sanitizeMusicPlaylist(settings.musicPlaylist) ?? [];
      const payload = {
        ...settings,
        heroTypingLines: JSON.stringify(typingLines.filter((l) => l.trim())),
        musicPlaylist: cleanedPlaylist,
      };
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error();
      const next = { ...settings, musicPlaylist: cleanedPlaylist };
      setSettings(next);
      setOriginalSettings(next);
      showMessage("success", "Settings saved — live on the public site.");
    } catch {
      showMessage("error", "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setSettings(originalSettings);
    setTypingLines(safeParseStringArray(originalSettings.heroTypingLines));
  };

  const handleSocialSync = async () => {
    setSyncing(true);
    try {
      // Sync reads saved settings, so save first if there are edits.
      if (hasChanges) await handleSave();
      const res = await fetch("/api/social-sync", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Sync failed");
      const parts = [
        data.github ? `GitHub ${data.github.publicRepos} repos / ${data.github.followers} followers` : "",
        data.youtube ? `YouTube ${data.youtube.videos} videos` : "",
        ...(data.errors ?? []),
      ].filter(Boolean);
      showMessage("success", `Social sync done: ${parts.join(" · ")}`);
      setSettings((p) => ({ ...p, socialSyncedAt: data.syncedAt ?? p.socialSyncedAt }));
      setOriginalSettings((p) => ({ ...p, socialSyncedAt: data.syncedAt ?? p.socialSyncedAt }));
    } catch (error) {
      showMessage("error", error instanceof Error ? error.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const disabledMdx = new Set(
    typeof settings.mdxDisabledComponents === "string"
      ? settings.mdxDisabledComponents.split(",").map((n) => n.trim()).filter(Boolean)
      : []
  );
  const toggleMdx = (name: string, enabled: boolean) => {
    const next = new Set(disabledMdx);
    if (enabled) next.delete(name); else next.add(name);
    us("mdxDisabledComponents", [...next].join(","));
  };

  const changedKeys = Object.keys(settings).filter(
    (k) => JSON.stringify(settings[k]) !== JSON.stringify(originalSettings[k]),
  );
  const copySettingsJson = async () => {
    // Private fields never leave in a copy-paste export.
    const safe = Object.fromEntries(
      Object.entries(settings).filter(([k]) => !["phone", "contactEmail", "chatSystemPromptExtra"].includes(k)),
    );
    try {
      await navigator.clipboard.writeText(JSON.stringify(safe, null, 2));
      showMessage("success", "Settings JSON copied (phone, contact email and chat prompt excluded).");
    } catch {
      showMessage("error", "Copy failed — clipboard unavailable in this browser.");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="mr-3 h-6 w-6 animate-spin text-gray-400" />
        <span className="text-gray-400">Loading...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[13px] text-gray-500 dark:text-gray-400">
            Live on the public site after Save. Preview shows unsaved edits.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {changedKeys.length > 0 && (
            <span role="status" className="text-xs text-gray-500 dark:text-gray-400">
              {changedKeys.length} unsaved change{changedKeys.length === 1 ? "" : "s"}
            </span>
          )}
          <Button variant="outline" size="sm" onClick={() => setPreviewOpen((v) => !v)} aria-expanded={previewOpen}>
            <Eye className="mr-1 h-3.5 w-3.5" />{previewOpen ? "Hide preview" : "Preview"}
          </Button>
          <Button variant="outline" size="sm" onClick={copySettingsJson}>
            <ClipboardCopy className="mr-1 h-3.5 w-3.5" />Copy JSON
          </Button>
          {hasChanges && (
            <Button variant="outline" size="sm" onClick={handleReset}>
              <RotateCcw className="mr-1 h-3.5 w-3.5" />Undo
            </Button>
          )}
          <Button size="sm" onClick={handleSave} disabled={saving || !hasChanges}>
            {saving ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1 h-3.5 w-3.5" />}
            Save
          </Button>
        </div>
      </div>

      {message && (
        <div className={`flex items-center gap-2 rounded-xl border p-3 ${message.type === "success" ? "border-green-200 bg-green-50 text-green-700 dark:border-green-800/30 dark:bg-green-900/10 dark:text-green-400" : "border-red-200 bg-red-50 text-red-700 dark:border-red-800/30 dark:bg-red-900/10 dark:text-red-400"}`}>
          {message.type === "success"
            ? <CheckCircle2 className="h-4 w-4 shrink-0" />
            : <AlertCircle className="h-4 w-4 shrink-0" />}
          <span className="text-sm">{message.text}</span>
        </div>
      )}

      {previewOpen && (
        <div className="flex h-[min(72dvh,640px)] flex-col overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700">
          <SitePreview
            settings={Object.fromEntries(Object.entries(settings).filter(([k]) => !["phone", "contactEmail", "chatSystemPromptExtra", "resumeData"].includes(k)))}
            onClose={() => setPreviewOpen(false)}
          />
        </div>
      )}

      <div className="scrollbar-hide flex gap-1 overflow-x-auto border-b border-gray-200 pb-1 dark:border-gray-700" role="tablist" aria-label="Settings sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id} aria-label={tab.label} title={tab.label}
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 text-[13px] font-medium transition-colors ${activeTab === tab.id ? "border-primary text-primary" : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"}`}
          >
            <tab.icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-900 sm:p-4">
        {activeTab === "profile" && (
          <div className="space-y-4">
            <Heading>Profile information</Heading>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Text ctx={ctx} k="name" label="Full Name" />
              <Text ctx={ctx} k="shortname" label="Short Name" />
              <Text ctx={ctx} k="title" label="Title / Role (hero + SEO)" />
              <Text ctx={ctx} k="occupation" label="Occupation (About)" />
              <Text ctx={ctx} k="company" label="Company (About)" />
              <Text ctx={ctx} k="tagline" label="Tagline (About)" />
              <Text ctx={ctx} k="description" label="Hero / SEO Description" wide rows={3} />
              <Text ctx={ctx} k="bio" label="Bio (About)" wide rows={4} />
              <Text ctx={ctx} k="aboutSummary" label="About Summary Line 1" wide rows={2} />
              <Text ctx={ctx} k="aboutSummary2" label="About Summary Line 2" wide rows={2} />
              <Toggle ctx={ctx} k="showAboutExperience" label="About experience timeline" />
              <Text ctx={ctx} k="email" label="Email" type="email" />
              <Text ctx={ctx} k="phone" label="Phone" />
              <Text ctx={ctx} k="location" label="Location" />
              <Text ctx={ctx} k="avatarUrl" label="Avatar URL" />
              <Text ctx={ctx} k="resumeUrl" label="Resume link (Drive / hosted PDF / /api/resume)" />
              <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800">
                  Upload resume PDF (≤650 KB)
                  <input type="file" accept="application/pdf" className="sr-only" aria-label="Upload resume PDF"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ""
                      if (!file) return
                      if (file.size > 650_000) { showMessage("error", "Resume PDF is over 650 KB — compress it or paste a Drive link instead."); return }
                      const reader = new FileReader()
                      reader.onload = () => {
                        if (typeof reader.result === "string") {
                          us("resumeData", reader.result)
                          us("resumeUrl", "/api/resume")
                          showMessage("success", "Resume ready — press Save to publish it.")
                        }
                      }
                      reader.readAsDataURL(file)
                    }} />
                </label>
                <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => {
                  void import("@/lib/resume-latex").then(({ buildResumeLatex }) => {
                    const tex = buildResumeLatex(settings as Record<string, string>)
                    const url = URL.createObjectURL(new Blob([tex], { type: "text/x-tex" }))
                    const a = document.createElement("a")
                    a.href = url; a.download = "resume.tex"; a.click()
                    URL.revokeObjectURL(url)
                    showMessage("success", "LaTeX resume downloaded — compile on Overleaf, then upload the PDF or link Drive.")
                  })
                }}>Download LaTeX resume (.tex)</Button>
              </div>
            </div>
            <Toggle ctx={ctx} k="showPhone" label="Show phone on Contact" desc="Off hides the number everywhere public" />
            <Heading>Social links</Heading>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Text ctx={ctx} k="githubUrl" label="GitHub" />
              <Text ctx={ctx} k="linkedinUrl" label="LinkedIn" />
              <Text ctx={ctx} k="twitterUrl" label="Twitter / X" />
              <Text ctx={ctx} k="websiteUrl" label="Website" />
              <Text ctx={ctx} k="youtube" label="YouTube" />
              <Text ctx={ctx} k="spotify" label="Spotify profile" />
              <Text ctx={ctx} k="spotifyEmbedUrl" label="Spotify embed (playlist/track URL in music player)" />
              <Text ctx={ctx} k="codechef" label="CodeChef" />
              <Text ctx={ctx} k="leetcode" label="LeetCode" />
            </div>
            <Heading>Structured profile (JSON)</Heading>
            <Note>Skills drive the home Stack matrix. Certifications/carousel are stored profile data used by About/profile consumers.</Note>
            <div className="grid grid-cols-1 gap-4">
              <Text ctx={ctx} k="skills" label="Skills JSON" rows={3} placeholder='[{"category":"Backend","skills":["Java","Spring Boot"]}]' />
              <Text ctx={ctx} k="certifications" label="Certifications JSON [{name,url,image}] — image = hover preview, click full" rows={2} />
              <Text ctx={ctx} k="carouselImages" label="Carousel Images JSON" rows={2} />
              <Text ctx={ctx} k="codeReviewPhilosophy" label="Code Review Philosophy" rows={2} />
              <Text ctx={ctx} k="agileExperience" label="Agile Experience" rows={2} />
            </div>
          </div>
        )}

        {activeTab === "hero" && (
          <div className="space-y-4">
            <Heading>Hero section</Heading>
            <Toggle ctx={ctx} k="showHero" label="Show hero" />
            <Toggle ctx={ctx} k="showResumeButton" label="Show resume button" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Text ctx={ctx} k="heroGreeting" label="Greeting" />
              <Text ctx={ctx} k="heroCtaText" label="Contact CTA Text (home close)" />
              <Text ctx={ctx} k="heroCtaUrl" label="Contact CTA URL" />
            </div>
            <Heading>Hero background (photo / video / GIF)</Heading>
            <Note>
              Pick ONE: none (clean), photo, video, GIF, both (video over photo)
              or 3D (animated placeholder until a real scene lands). Photo and GIF
              can be uploaded (≤650 KB, stored with settings) or pasted as a URL;
              video is URL-only. Overlay keeps hero text readable over media.
            </Note>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select ctx={ctx} k="heroBackgroundType" label="Background Type" options={["none", "photo", "video", "gif", "both", "3d"]} />
              <Select ctx={ctx} k="heroBackgroundPosition" label="Background Position" options={["center", "top", "bottom", "left", "right"]} />
              <Num ctx={ctx} k="heroBackgroundOverlay" label="Overlay Strength (0-0.9)" min={0} max={0.9} step={0.05} />
              <Text ctx={ctx} k="heroBackgroundVideoUrl" label="Video URL (https)" placeholder="https://.../hero.mp4" />
            </div>
            <div>
              <Label htmlFor="set-heroBackgroundPhotoUrl">Photo URL or upload</Label>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <Input
                  id="set-heroBackgroundPhotoUrl"
                  value={typeof settings.heroBackgroundPhotoUrl === "string" && !settings.heroBackgroundPhotoUrl.startsWith("data:") ? settings.heroBackgroundPhotoUrl : ""}
                  placeholder={typeof settings.heroBackgroundPhotoUrl === "string" && settings.heroBackgroundPhotoUrl.startsWith("data:") ? "Uploaded photo saved — paste a URL to replace" : "https://.../photo.jpg"}
                  onChange={(e) => us("heroBackgroundPhotoUrl", e.target.value)}
                  className="min-w-56 flex-1"
                />
                <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border px-3 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800">
                  Upload photo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
                    className="sr-only"
                    aria-label="Upload hero background photo"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ""
                      if (!file) return
                      if (file.size > 650_000) {
                        showMessage("error", "Photo is over 650 KB — compress it or paste a hosted URL instead.")
                        return
                      }
                      const reader = new FileReader()
                      reader.onload = () => {
                        if (typeof reader.result === "string") {
                          us("heroBackgroundPhotoUrl", reader.result)
                          if (settings.heroBackgroundType === "none") us("heroBackgroundType", "photo")
                          showMessage("success", "Photo ready — press Save to publish it.")
                        }
                      }
                      reader.readAsDataURL(file)
                    }}
                  />
                </label>
                {typeof settings.heroBackgroundPhotoUrl === "string" && settings.heroBackgroundPhotoUrl && (
                  <Button type="button" variant="outline" size="sm" onClick={() => us("heroBackgroundPhotoUrl", "")}>
                    Clear photo
                  </Button>
                )}
              </div>
              {typeof settings.heroBackgroundPhotoUrl === "string" && settings.heroBackgroundPhotoUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- admin preview of the chosen hero photo
                <img
                  src={settings.heroBackgroundPhotoUrl}
                  alt="Hero background preview"
                  className="mt-2 h-28 w-full rounded-lg border object-cover"
                />
              )}
            </div>
            <div>
              <Label htmlFor="set-heroBackgroundGifUrl">GIF URL or upload</Label>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <Input
                  id="set-heroBackgroundGifUrl"
                  value={typeof settings.heroBackgroundGifUrl === "string" && !settings.heroBackgroundGifUrl.startsWith("data:") ? settings.heroBackgroundGifUrl : ""}
                  placeholder={typeof settings.heroBackgroundGifUrl === "string" && settings.heroBackgroundGifUrl.startsWith("data:") ? "Uploaded GIF saved — paste a URL to replace" : "https://.../hero.gif"}
                  onChange={(e) => us("heroBackgroundGifUrl", e.target.value)}
                  className="min-w-56 flex-1"
                />
                <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border px-3 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800">
                  Upload GIF
                  <input type="file" accept="image/gif" className="sr-only" aria-label="Upload hero background GIF"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ""
                      if (!file) return
                      if (file.size > 650_000) { showMessage("error", "GIF is over 650 KB — compress it or paste a hosted URL instead."); return }
                      const reader = new FileReader()
                      reader.onload = () => {
                        if (typeof reader.result === "string") {
                          us("heroBackgroundGifUrl", reader.result)
                          us("heroBackgroundType", "gif")
                          showMessage("success", "GIF ready — press Save to publish it.")
                        }
                      }
                      reader.readAsDataURL(file)
                    }} />
                </label>
                {typeof settings.heroBackgroundGifUrl === "string" && settings.heroBackgroundGifUrl && (
                  <Button type="button" variant="outline" size="sm" onClick={() => us("heroBackgroundGifUrl", "")}>Clear GIF</Button>
                )}
              </div>
              {typeof settings.heroBackgroundGifUrl === "string" && settings.heroBackgroundGifUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- admin preview of the chosen hero GIF
                <img src={settings.heroBackgroundGifUrl} alt="Hero GIF preview" className="mt-2 h-28 w-full rounded-lg border object-cover" />
              )}
            </div>
            <Heading>Navbar name &amp; showcase</Heading>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select ctx={ctx} k="navNameStyle" label="Navbar Name (auto = full on home, GS elsewhere)" options={["auto", "full", "initials"]} />
              <Select ctx={ctx} k="showcaseLayout" label="Home Showcase Layout" options={["rails", "grid"]} />
            </div>
            <Toggle ctx={ctx} k="showSnippetsRail" label="Snippets rail on home" desc="Horizontal code/designs showcase" />
            <Toggle ctx={ctx} k="enableStackMarquee" label="Animated stack logo strip" desc="Home Stack + About; pauses on hover/touch, reduced-motion safe" />
            <Select ctx={ctx} k="stackMarqueeSpeed" label="Stack Strip Speed" options={["slow", "normal", "fast"]} />
          </div>
        )}

        {activeTab === "sections" && (
          <div className="space-y-2">
            <Heading>Home sections — hide / edit</Heading>
            <Note>Drag to reorder home sections (phone, tablet, laptop — same order everywhere).</Note>
            <div className="space-y-1.5">
              {(() => {
                const labels: Record<string, string> = { hero: 'Hero', proof: 'Proof strip', projects: 'Projects', stack: 'Stack', writing: 'Writing & courses', snippets: 'Snippets', apps: 'Also building', videos: 'Latest videos', contact: 'Contact close' }
                const order = String(settings.homeSectionOrder ?? 'hero,proof,projects,stack,writing,snippets,apps,videos,contact').split(',').map((k) => k.trim()).filter((k) => k in labels)
                for (const k of Object.keys(labels)) if (!order.includes(k)) order.push(k)
                return order.map((key, i) => (
                  <div key={key} draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', key)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      const dragged = e.dataTransfer.getData('text/plain')
                      if (!dragged || dragged === key) return
                      const next = order.filter((k) => k !== dragged)
                      next.splice(i, 0, dragged)
                      us('homeSectionOrder', next.join(','))
                    }}
                    className="flex min-h-11 cursor-grab items-center gap-3 rounded-full border px-4 text-sm font-medium active:cursor-grabbing">
                    <span aria-hidden="true" className="text-muted-foreground">⠿</span>
                    <span className="flex-1">{labels[key]}</span>
                    <button type="button" aria-label={`Move ${labels[key]} up`} disabled={i === 0}
                      className="grid h-11 w-11 place-items-center rounded-full disabled:opacity-30"
                      onClick={() => { const next = [...order]; [next[i - 1], next[i]] = [next[i], next[i - 1]]; us('homeSectionOrder', next.join(',')) }}>↑</button>
                    <button type="button" aria-label={`Move ${labels[key]} down`} disabled={i === order.length - 1}
                      className="grid h-11 w-11 place-items-center rounded-full disabled:opacity-30"
                      onClick={() => { const next = [...order]; [next[i + 1], next[i]] = [next[i], next[i + 1]]; us('homeSectionOrder', next.join(',')) }}>↓</button>
                  </div>
                ))
              })()}
            </div>
            <Heading>Error / offline full-screen</Heading>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Text ctx={ctx} k="errorMediaUrl" label="Error media (video / GIF / SVG / image URL)" placeholder="https://…/oops.mp4" />
              <Text ctx={ctx} k="offlineMediaUrl" label="Offline media (video / GIF / SVG / image URL)" placeholder="https://…/offline.gif" />
              <Text ctx={ctx} k="errorHeading" label="Error heading" placeholder="Something went wrong" />
              <Text ctx={ctx} k="offlineHeading" label="Offline heading" placeholder="You're offline" />
            </div>
            <Toggle ctx={ctx} k="enablePageTransition" label="Smooth page transitions" />
            <Toggle ctx={ctx} k="showProof" label="Proof counts strip" />
            <Toggle ctx={ctx} k="showStack" label="Stack section" />
            <Toggle ctx={ctx} k="showWriting" label="Writing & courses section" />
            <Toggle ctx={ctx} k="showApps" label="Also building (apps) section" />
            <Toggle ctx={ctx} k="showHomeContact" label="Home contact close" />
            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
              <Text ctx={ctx} k="projectsHeading" label="Projects Heading" />
              <Text ctx={ctx} k="projectsSubheading" label="Projects Subheading" />
              <Text ctx={ctx} k="stackHeading" label="Stack Heading" />
              <Text ctx={ctx} k="writingHeading" label="Writing Heading" />
              <Text ctx={ctx} k="appsHeading" label="Apps Heading" />
              <Num ctx={ctx} k="homeProjectCount" label="Home Projects Shown" min={1} max={12} />
              <Num ctx={ctx} k="homeBlogCount" label="Home Posts Shown" min={0} max={12} />
              <Text ctx={ctx} k="homeContactHeading" label="Home Contact Heading" wide />
              <Text ctx={ctx} k="homeContactText" label="Home Contact Text" wide />
            </div>
            <Heading>App cards</Heading>
            <Toggle ctx={ctx} k="showGate" label="GATE 2027 CS + DA card" />
            <Toggle ctx={ctx} k="showGspace" label="GSpace card" />
            <Toggle ctx={ctx} k="showMarkdownStudio" label="InkForge (Markdown Studio) card" />
            <Text ctx={ctx} k="markdownStudioName" label="Markdown Studio Public Name" />
            <Toggle ctx={ctx} k="showGmobilize" label="G Mobilize card" />
            <Text ctx={ctx} k="gmobilizeUrl" label="G Mobilize URL" wide />
            <Text ctx={ctx} k="gateUrl" label="GATE URL (live Space; default = portfolio demo)" wide />
            <Text ctx={ctx} k="gateVideoUrl" label="GATE Preview Video URL (click logo plays)" wide />
            <Text ctx={ctx} k="gspaceVideoUrl" label="GSpace Preview Video URL (click logo plays)" wide />
            <Text ctx={ctx} k="inkforgeVideoUrl" label="InkForge Preview Video URL" wide />
            <Text ctx={ctx} k="gmobilizeVideoUrl" label="G Mobilize Preview Video URL" wide />
            <Toggle ctx={ctx} k="showStackCategories" label="Stack category labels + grouped matrix" desc="Off = logo marquee only" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Text ctx={ctx} k="gspaceUrl" label="GSpace URL" />
              <Text ctx={ctx} k="markdownStudioUrl" label="Markdown Studio URL" />
            </div>
          </div>
        )}

        {activeTab === "appearance" && (
          <div className="space-y-4">
            <Heading>Theme</Heading>
            <div className="flex items-center justify-between rounded-lg bg-gray-50 p-3 dark:bg-gray-800/50">
              <div className="text-sm font-medium text-gray-900 dark:text-white">Preview (this device)</div>
              <div className="flex items-center gap-1.5">
                {[
                  { value: "light", icon: Sun, label: "Light" },
                  { value: "dark", icon: Moon, label: "Dark" },
                  { value: "system", icon: Monitor, label: "System" },
                ].map(({ value, icon: Icon, label }) => (
                  <button key={value} onClick={() => setTheme(value)} aria-label={`${label} preview`}
                    aria-pressed={theme === value}
                    className={`min-h-11 min-w-11 rounded-lg p-2 ${theme === value ? "bg-white shadow-sm dark:bg-gray-800" : "hover:bg-gray-100 dark:hover:bg-gray-800"}`}>
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select ctx={ctx} k="defaultTheme" label="Default Theme (new visitors, system mostly)" options={["system", "dark", "light"]} />
              <Select ctx={ctx} k="projectOrder" label="Project Order" options={["office-first", "personal-first", "featured", "newest"]} />
              <Toggle ctx={ctx} k="heroReveal" label="Landing reveal animation" desc="Photo/video/GIF slides away revealing name + work" />
              <Select ctx={ctx} k="fontFamily" label="Font Family" options={["geist", "inter", "system", "serif", "mono"]} />
              <Select ctx={ctx} k="layoutStyle" label="Layout Width" options={["modern", "compact", "wide"]} />
              <div>
                <Label htmlFor="set-primaryColor">Primary Color</Label>
                <div className="mt-1 flex items-center gap-2">
                  <input id="set-primaryColor" type="color" value={String(settings.primaryColor)}
                    onChange={(e) => us("primaryColor", e.target.value)}
                    className="h-11 w-11 cursor-pointer rounded-lg border-0" />
                  <Input value={String(settings.primaryColor)} className="flex-1 font-mono text-sm"
                    aria-label="Primary color hex"
                    onChange={(e) => us("primaryColor", e.target.value)} />
                </div>
              </div>
              <div>
                <Label htmlFor="set-accentColor">Accent Color</Label>
                <div className="mt-1 flex items-center gap-2">
                  <input id="set-accentColor" type="color" value={String(settings.accentColor)}
                    onChange={(e) => us("accentColor", e.target.value)}
                    className="h-11 w-11 cursor-pointer rounded-lg border-0" />
                  <Input value={String(settings.accentColor)} className="flex-1 font-mono text-sm"
                    aria-label="Accent color hex"
                    onChange={(e) => us("accentColor", e.target.value)} />
                </div>
              </div>
            </div>
            <Toggle ctx={ctx} k="allowThemeToggle" label="Theme toggle in navbar" />
            <Toggle ctx={ctx} k="enableAnimations" label="Animations" desc="Transitions and hover effects site-wide" />
            <Toggle ctx={ctx} k="enableParticles" label="Particles" desc="Soft particle background (desktop, motion-safe)" />
            <Toggle ctx={ctx} k="roundedCorners" label="Rounded corners" desc="Off = square cards and buttons" />
          </div>
        )}

        {activeTab === "features" && (
          <div className="space-y-2">
            <Heading>Sections (nav + page + API)</Heading>
            <Note>Turning a section off hides it from nav/footer/home, 404s its pages, and stops its public API. Admin managers keep working.</Note>
            <Toggle ctx={ctx} k="enableBlog" label="Blog" />
            <Toggle ctx={ctx} k="enableProjects" label="Projects" />
            <Toggle ctx={ctx} k="enableCourses" label="Courses" />
            <Toggle ctx={ctx} k="enableSnippets" label="Snippets" />
            <Toggle ctx={ctx} k="enableAbout" label="About" />
            <Toggle ctx={ctx} k="enableContact" label="Contact" desc="Page + form API" />
            <Toggle ctx={ctx} k="enableComments" label="Comments" desc="UI + posting API" />
            <Toggle ctx={ctx} k="chatBotEnabled" label="AI Chat" desc="Widget + chat API. Behaviour/data: AI Chat Bot section" />
            <Heading>Chrome & widgets</Heading>
            <Toggle ctx={ctx} k="showSearch" label="Global search" />
            <Toggle ctx={ctx} k="showNotifications" label="Notification bell" desc="Default off; minimal dot when on" />
            <Toggle ctx={ctx} k="enableLanguages" label="Language picker" desc="EN/HI/ES/ZH/JA + Indian languages; India IP defaults Hindi" />
            <Toggle ctx={ctx} k="showVisitorSettingsButton" label="Visitor display-settings gear" />
            <Toggle ctx={ctx} k="showBackToTop" label="Back to top" />
            <Toggle ctx={ctx} k="enableKeyboardShortcuts" label="Keyboard shortcuts overlay" />
            <Toggle ctx={ctx} k="showBottomNav" label="Phone bottom nav" />
            <Heading>Announcement & maintenance</Heading>
            <Toggle ctx={ctx} k="showAnnouncement" label="Announcement bar" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Text ctx={ctx} k="announcementText" label="Announcement Text" wide />
              <Text ctx={ctx} k="announcementUrl" label="Announcement URL (optional)" wide />
            </div>
            <Toggle ctx={ctx} k="maintenanceMode" label="Maintenance mode" desc="Visitors see the message below; /admin stays open" />
            <Text ctx={ctx} k="maintenanceMessage" label="Maintenance Message" wide />
            <Heading>Stats & contact email</Heading>
            <Toggle ctx={ctx} k="showAdminLink" label="Sign-in link in footer" desc="Off (default) keeps the footer clean" />
            <Toggle ctx={ctx} k="showAdminLogin" label="Discreet admin login" desc="Tiny synonym link: phone More menu + footer, laptop top bar" />
            <Text ctx={ctx} k="adminLoginLabel" label="Admin Login Label (synonym)" />
            <Toggle ctx={ctx} k="showVisitorCount" label="Visitor counter" desc="Counts sessions, shown in footer" />
            <Toggle ctx={ctx} k="showGithubStats" label="GitHub stats" desc="From Social sync cache, shown in footer" />
            <Toggle ctx={ctx} k="showContactEmail" label="Show contact email" desc="Uses the address below instead of profile email" />
            <Text ctx={ctx} k="contactEmail" label="Contact Email" type="email" wide />
            <Heading>Content display</Heading>
            <Toggle ctx={ctx} k="showShareButtons" label="Share buttons" />
            <Toggle ctx={ctx} k="showRelatedContent" label="Related content" />
            <Toggle ctx={ctx} k="showToc" label="Table of contents" />
            <Toggle ctx={ctx} k="showBreadcrumbs" label="Breadcrumbs" />
            <Toggle ctx={ctx} k="showReadingProgress" label="Reading progress bar" />
            <Toggle ctx={ctx} k="showViewCounter" label="View counter" />
            <Heading>Reading list &amp; listen</Heading>
            <Toggle ctx={ctx} k="enableReadingList" label="Save for later" desc="Bookmark posts/projects/courses on the visitor's device (/saved)" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Text ctx={ctx} k="readingListTitle" label="Reading List Title" />
              <Num ctx={ctx} k="readingListMax" label="Max Saved Items (per device)" min={5} max={200} />
            </div>
            <Toggle ctx={ctx} k="enableListen" label="Listen to posts" desc="On-device text-to-speech on blog posts" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Text ctx={ctx} k="listenLabel" label="Listen Button Label" />
              <Num ctx={ctx} k="listenDefaultRate" label="Default Listen Speed (0.5-2)" min={0.5} max={2} step={0.05} />
            </div>
            <Heading>Saved export &amp; continue exploring</Heading>
            <Toggle ctx={ctx} k="enableSavedExport" label="Export saved list" desc="Download / copy the reading list as Markdown from /saved" />
            <Text ctx={ctx} k="savedExportLabel" label="Export Button Label" />
            <Toggle ctx={ctx} k="enableSavedSort" label="Sort & filter saved list" desc="Newest/oldest/title + kind chips on /saved; choice stays on the visitor's device" />
            <Toggle ctx={ctx} k="enablePrintView" label="Print / save as PDF" desc="Button on blog + project pages; print layout drops nav/widgets and prints dark-on-white" />
            <Text ctx={ctx} k="printLabel" label="Print Button Label" />
            <Toggle ctx={ctx} k="enableRecentlyViewed" label="Continue exploring" desc="Per-device recently opened posts/projects/courses on /saved; off stops recording" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Text ctx={ctx} k="recentlyViewedTitle" label="Continue Exploring Title" />
              <Num ctx={ctx} k="recentlyViewedMax" label="Max Recent Items (per device)" min={1} max={12} />
            </div>
            <Heading>List filters, pagination &amp; sample content</Heading>
            <Toggle ctx={ctx} k="showListFilters" label="One-line filter rows" desc="Search + dropdowns on blog/projects/courses/snippets" />
            <Toggle ctx={ctx} k="enablePagination" label="Pagination" desc="Off shows every item on one page" />
            <Num ctx={ctx} k="listPageSize" label="Items Per Page (3-48)" min={3} max={48} />
            <Toggle ctx={ctx} k="showSampleContent" label="Sample content" desc="Static placeholder posts/projects/courses/snippets (labelled, never in the DB) so layouts can be judged; off hides them everywhere" />
            <Text ctx={ctx} k="sampleContentLabel" label="Sample Badge Label" />
            <Heading>Contact page</Heading>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Text ctx={ctx} k="contactHeading" label="Contact Heading" />
              <Text ctx={ctx} k="contactIntro" label="Contact Intro" wide />
              <Text ctx={ctx} k="contactAvailability" label="Availability Line" wide />
              <Text ctx={ctx} k="contactResponseTime" label="Response Time Line" />
            </div>
            <Toggle ctx={ctx} k="showContactAvailability" label="Show availability" />
            <Toggle ctx={ctx} k="showContactResponseTime" label="Show response time" />
            <Toggle ctx={ctx} k="showContactForm" label="Show contact form" />
            <Toggle ctx={ctx} k="showContactSocials" label="Show social links" />
            <Toggle ctx={ctx} k="showContactResume" label="Show resume download" desc="Uses the Profile resume URL" />
            <Toggle ctx={ctx} k="showContactLocation" label="Show location" />
          </div>
        )}

        {activeTab === "experiments" && (
          <div className="space-y-2">
            <Heading>Experimental</Heading>
            <Toggle ctx={ctx} k="enableCustomCursor" label="Custom cursor" desc="Dot + ring following the mouse (desktop only)" />
            {settings.enableCustomCursor === true && (
              <Toggle ctx={ctx} k="cursorMagneticSnap" label="Magnetic snap" desc="Ring snaps to interactive elements" />
            )}
            <Toggle ctx={ctx} k="enableAutoEmbeds" label="Auto-embed" desc="YouTube/Spotify/X players in content; off = plain links" />
          </div>
        )}

        {activeTab === "music" && (
          <MusicSettings
            enableMusic={settings.enableMusic !== false}
            onEnableMusicChange={(v) => us("enableMusic", v)}
            playlist={settings.musicPlaylist}
            onPlaylistChange={(musicPlaylist) =>
              setSettings((p) => ({ ...p, musicPlaylist }))}
            defaultVolume={settings.musicDefaultVolume}
            onDefaultVolumeChange={(musicDefaultVolume) =>
              setSettings((p) => ({ ...p, musicDefaultVolume }))}
            defaultShuffle={settings.musicDefaultShuffle === true}
            onDefaultShuffleChange={(v) => us("musicDefaultShuffle", v)}
            defaultRepeat={typeof settings.musicDefaultRepeat === "string" ? settings.musicDefaultRepeat : "all"}
            onDefaultRepeatChange={(v) => us("musicDefaultRepeat", v)}
            expandSeconds={settings.musicExpandSeconds === "15" || settings.musicExpandSeconds === "20" ? settings.musicExpandSeconds : "10"}
            onExpandSecondsChange={(v) => us("musicExpandSeconds", v)}
          />
        )}

        {activeTab === "seo" && (
          <div className="space-y-4">
            <Heading>SEO & discovery</Heading>
            <Note>All live: metadata, canonical, OG/Twitter cards, favicon, robots.txt, sitemap, RSS, llms.txt. Site URL must be https or the live origin is used.</Note>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Text ctx={ctx} k="siteUrl" label="Site URL (canonical origin)" wide placeholder="https://bestportofolio.vercel.app" />
              <Text ctx={ctx} k="ogImage" label="OG Image URL" wide />
              <Text ctx={ctx} k="favicon" label="Favicon URL" />
              <Text ctx={ctx} k="twitterHandle" label="Twitter Handle" />
              <Text ctx={ctx} k="seoKeywords" label="Keywords (comma separated)" wide />
            </div>
            <Toggle ctx={ctx} k="robotsIndex" label="Allow search indexing" desc="Off = noindex + robots disallow + empty sitemap" />
            <Toggle ctx={ctx} k="enableRss" label="RSS feed (/feed.xml)" />
            <Toggle ctx={ctx} k="enableJsonFeed" label="JSON Feed (/feed.json)" desc="For feed readers that prefer JSON over XML" />
            <Toggle ctx={ctx} k="enableHealthEndpoint" label="Health endpoint (/api/health)" desc="Public status + feature flags for uptime checks; no private data" />
            <Toggle ctx={ctx} k="enableLlmsTxt" label="llms.txt" />
            <div className="flex flex-wrap gap-2 pt-1">
              {[['RSS feed', '/feed.xml'], ['JSON feed', '/feed.json'], ['Sitemap', '/sitemap.xml'], ['robots.txt', '/robots.txt'], ['llms.txt', '/llms.txt']].map(([label, href]) => (
                <a key={href} href={href} target="_blank" rel="noreferrer"
                  className="inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-transform hover:scale-[1.03] active:scale-95">
                  {label}
                </a>
              ))}
            </div>
          </div>
        )}

        {activeTab === "pwa" && (
          <div className="space-y-4">
            <Heading>Progressive Web App</Heading>
            <Toggle ctx={ctx} k="enablePwa" label="PWA / offline" desc="Off unregisters the service worker for visitors" />
            <Toggle ctx={ctx} k="enablePwaInstallPrompt" label="Install prompt" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Text ctx={ctx} k="pwaName" label="App Name (manifest)" wide />
              <Text ctx={ctx} k="pwaShortName" label="Short Name (home screen)" />
              <Num ctx={ctx} k="pwaInstallDelaySec" label="iOS Install Hint Delay (sec)" min={0} max={300} />
              <Text ctx={ctx} k="pwaDescription" label="App Description" wide rows={2} />
              <Text ctx={ctx} k="pwaThemeColor" label="Theme Color (#hex)" />
              <Text ctx={ctx} k="pwaBackgroundColor" label="Background Color (#hex)" />
            </div>
          </div>
        )}

        {activeTab === "social" && (
          <div className="space-y-4">
            <Heading>Social sync</Heading>
            <Note>
              GitHub (public API) and YouTube (channel RSS) sync into the site cache.
              X/LinkedIn have no public read API without a token, so they stay link-only
              (Profile tab) — no fake toggle.
            </Note>
            <Toggle ctx={ctx} k="socialSyncEnabled" label="Enable social sync" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Text ctx={ctx} k="githubUsername" label="GitHub Username" />
              <Text ctx={ctx} k="youtubeChannelId" label="YouTube Channel ID" />
            </div>
            <Toggle ctx={ctx} k="showLatestVideos" label="Latest videos on home" desc="From the synced YouTube cache" />
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="button" variant="outline" onClick={handleSocialSync}
                disabled={syncing || settings.socialSyncEnabled !== true}>
                {syncing
                  ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  : <RefreshCw className="mr-1.5 h-4 w-4" />}
                Sync now
              </Button>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {typeof settings.socialSyncedAt === "string" && settings.socialSyncedAt
                  ? `Last synced ${new Date(settings.socialSyncedAt).toLocaleString()}`
                  : "Never synced"}
              </span>
            </div>
            <Heading>Analytics</Heading>
            <Note>Visitors, speed and search — one tap each. Vercel Web Analytics + Speed Insights live in the Vercel dashboard; enable there once.</Note>
            <div className="flex flex-wrap gap-2">
              {[
                ['Vercel Analytics', 'https://vercel.com/gokul-saraswats-projects/bestportofolio/analytics'],
                ['Speed Insights', 'https://vercel.com/gokul-saraswats-projects/bestportofolio/speed-insights'],
                ['GitHub traffic', 'https://github.com/gokulsaraswat/bestportofolio/graphs/traffic'],
                ['YouTube Studio', 'https://studio.youtube.com/'],
                ['Search Console', 'https://search.google.com/search-console'],
              ].map(([label, href]) => (
                <a key={label} href={href} target="_blank" rel="noreferrer"
                  className="inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-transform hover:scale-[1.03] active:scale-95">
                  {label}
                </a>
              ))}
            </div>
          </div>
        )}

        {activeTab === "mdx" && (
          <div className="space-y-2">
            <Heading>MDX components</Heading>
            <Note>Off = the component renders as plain markdown on the site and leaves the editor insert bar. Existing content is untouched.</Note>
            {MDX_COMPONENT_NAMES.map((name) => (
              <div key={name} className="flex min-h-11 items-center justify-between gap-3 rounded-lg p-3 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                <span className="font-mono text-sm text-gray-900 dark:text-white">&lt;{name} /&gt;</span>
                <Switch
                  checked={!disabledMdx.has(name)}
                  onCheckedChange={(v) => toggleMdx(name, v)}
                  aria-label={`${name} component`}
                />
              </div>
            ))}
          </div>
        )}

        {activeTab === "copy" && (
          <div className="space-y-3">
            <Heading>Site copy A–Z</Heading>
            <Note>Every public heading, label, order and toggle. Defaults are the current site copy; edits preview live above, Save makes them permanent.</Note>
            <Input type="search" value={copyFilter} onChange={(e) => setCopyFilter(e.target.value)}
              placeholder="Filter copy fields (e.g. nav, about, footer)" aria-label="Filter copy fields"
              className="h-10 rounded-full" />
            {[...new Set(SITE_COPY_FIELDS.map((f) => f.group))].map((group) => {
              const fields = SITE_COPY_FIELDS.filter((f) => f.group === group &&
                (!copyFilter.trim() || `${f.group} ${f.label} ${f.key}`.toLowerCase().includes(copyFilter.trim().toLowerCase())));
              if (fields.length === 0) return null;
              return (
                <div key={group}>
                  <Heading>{group}</Heading>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {fields.map((f) => {
                      const def = (SITE_SETTINGS as Record<string, { type: string }>)[f.key];
                      return def?.type === "boolean" ? (
                        <Toggle key={f.key} ctx={ctx} k={f.key} label={f.label} />
                      ) : (
                        <Text key={f.key} ctx={ctx} k={f.key} label={f.label}
                          rows={f.rows > 0 ? f.rows : undefined} wide={f.rows > 0} />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === "backup" && (
          <div className="space-y-2">
            <Heading>Backup defaults</Heading>
            <Note>Used by Backup export when no entities are picked there. Export/restore itself lives in the Backup section.</Note>
            <Toggle ctx={ctx} k="backupIncludeUsers" label="Include admin users by default" desc="Usernames/roles only, never password hashes" />
            <Toggle ctx={ctx} k="backupIncludeMessages" label="Include contact messages by default" />
          </div>
        )}

        {activeTab === "footer" && (
          <div className="space-y-4">
            <Heading>Footer</Heading>
            <Text ctx={ctx} k="footerRole" label="Footer Role (e.g. Developer)" />
            <Text ctx={ctx} k="footerText" label="Footer Text" wide rows={2} />
            <Text ctx={ctx} k="copyrightName" label="Copyright / Site Name" wide />
          </div>
        )}
      </div>

      {hasChanges && (
        <div className="fixed inset-x-0 bottom-[calc(52px+env(safe-area-inset-bottom))] z-40 border-t border-gray-200 bg-white p-2.5 dark:border-gray-700 dark:bg-gray-900 md:bottom-0 md:pb-[max(0.625rem,env(safe-area-inset-bottom))] lg:hidden">
          <Button onClick={handleSave} disabled={saving} className="h-10 w-full">
            {saving
              ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              : <Save className="mr-1.5 h-4 w-4" />}
            Save settings
          </Button>
        </div>
      )}
    </div>
  );
}
