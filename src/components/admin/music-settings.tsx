"use client";

/**
 * Admin playlist manager (Settings → Music). Edits the musicPlaylist
 * array stored in the siteSettings blob via PUT /api/settings; the
 * server re-sanitises everything (src/lib/music.ts), so this UI only
 * needs friendly validation. Tracks are links (https or /path) or
 * small uploads (data:audio, capped — visitors stream them from
 * /api/music/<id>, never from the settings payload).
 */

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown, ArrowUp, Music, Pause, Play, Plus, Trash2, Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  BUILTIN_TRACKS, MAX_TRACKS, MAX_UPLOAD_BYTES, isDataAudioUrl,
  isPlayableUrl, type MusicTrack,
} from "@/lib/music";

interface Props {
  enableMusic: boolean;
  onEnableMusicChange: (value: boolean) => void;
  playlist: MusicTrack[];
  onPlaylistChange: (playlist: MusicTrack[]) => void;
  defaultVolume: number;
  onDefaultVolumeChange: (value: number) => void;
  defaultShuffle: boolean;
  onDefaultShuffleChange: (value: boolean) => void;
  defaultRepeat: string;
  onDefaultRepeatChange: (value: string) => void;
  expandSeconds: string;
  onExpandSecondsChange: (value: string) => void;
}

function newTrack(partial: Partial<MusicTrack> = {}): MusicTrack {
  return {
    id: `track-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    title: "",
    artist: "",
    url: "",
    enabled: true,
    ...partial,
  };
}

export function MusicSettings({
  enableMusic, onEnableMusicChange, playlist, onPlaylistChange,
  defaultVolume, onDefaultVolumeChange,
  defaultShuffle, onDefaultShuffleChange, defaultRepeat, onDefaultRepeatChange,
  expandSeconds, onExpandSecondsChange,
}: Props) {
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { audioRef.current?.pause(); }, []);

  const update = (id: string, patch: Partial<MusicTrack>) =>
    onPlaylistChange(playlist.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= playlist.length) return;
    const next = [...playlist];
    [next[index], next[target]] = [next[target], next[index]];
    onPlaylistChange(next);
  };

  const remove = (id: string) => {
    if (previewId === id) { audioRef.current?.pause(); setPreviewId(null); }
    onPlaylistChange(playlist.filter((t) => t.id !== id));
  };

  const preview = (track: MusicTrack) => {
    if (previewId === track.id) {
      audioRef.current?.pause();
      setPreviewId(null);
      return;
    }
    if (!isPlayableUrl(track.url)) return;
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.addEventListener("ended", () => setPreviewId(null));
      audioRef.current.addEventListener("error", () => setPreviewId(null));
    }
    audioRef.current.src = track.url;
    audioRef.current.volume = defaultVolume;
    void audioRef.current.play().catch(() => setPreviewId(null));
    setPreviewId(track.id);
  };

  const onUpload = (file: File | undefined) => {
    setUploadError(null);
    if (!file) return;
    if (!file.type.startsWith("audio/")) {
      setUploadError("Choose an audio file (mp3, wav, ogg, m4a…).");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(
        `“${file.name}” is ${(file.size / 1_000_000).toFixed(1)} MB — uploads are capped at ${(MAX_UPLOAD_BYTES / 1_000_000).toFixed(1)} MB. Host bigger files and paste the https link instead.`,
      );
      return;
    }
    if (playlist.length >= MAX_TRACKS) {
      setUploadError(`Playlist is full (${MAX_TRACKS} tracks).`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === "string" ? reader.result : "";
      if (!isDataAudioUrl(url)) {
        setUploadError("Could not read that audio file.");
        return;
      }
      onPlaylistChange([
        ...playlist,
        newTrack({ title: file.name.replace(/\.[^.]+$/, ""), url }),
      ]);
    };
    reader.onerror = () => setUploadError("Could not read that audio file.");
    reader.readAsDataURL(file);
  };

  const missingBuiltins = BUILTIN_TRACKS.filter(
    (b) => !playlist.some((t) => t.url === b.url),
  );
  const enabledCount = playlist.filter((t) => t.enabled && isPlayableUrl(t.url)).length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400">
            <Music className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-gray-900 dark:text-white">Background Music</div>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Playlist player on every public page. Arrival shows only the play orb and tries to play (browsers may block autoplay — then it honestly shows Play); tapping the orb opens the horizontal mini player, its background opens the full player above, and it auto-collapses after the seconds below.
            </p>
          </div>
        </div>
        <Switch
          checked={enableMusic}
          onCheckedChange={onEnableMusicChange}
          aria-label="Enable background music"
        />
      </div>

      <div>
        <Label htmlFor="music-default-volume">
          Default volume for new visitors ({Math.round(defaultVolume * 100)}%)
        </Label>
        <input
          id="music-default-volume"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={defaultVolume}
          onChange={(e) => onDefaultVolumeChange(Number(e.target.value))}
          className="mt-1 h-11 w-full accent-emerald-600 sm:h-8"
        />
        <p className="text-[10px] text-gray-400">
          Visitors keep their own volume/mute/track/position on their device after first use.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-9">
          <Switch
            checked={defaultShuffle}
            onCheckedChange={onDefaultShuffleChange}
            aria-label="Shuffle by default for new visitors"
          />
          Shuffle by default
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-9">
          Player stays expanded
          <select
            value={expandSeconds}
            onChange={(e) => onExpandSecondsChange(e.target.value)}
            aria-label="Seconds the music player stays expanded"
            className="h-11 rounded-md border bg-transparent px-2 text-base sm:h-9 sm:text-sm"
          >
            <option value="10">10 seconds</option>
            <option value="15">15 seconds</option>
            <option value="20">20 seconds</option>
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-9">
          Repeat by default
          <select
            value={defaultRepeat}
            onChange={(e) => onDefaultRepeatChange(e.target.value)}
            aria-label="Repeat by default for new visitors"
            className="h-11 rounded-md border bg-transparent px-2 text-base sm:h-9 sm:text-sm"
          >
            <option value="all">All tracks</option>
            <option value="one">One track</option>
            <option value="off">Off</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-9"
          disabled={playlist.length >= MAX_TRACKS}
          onClick={() => onPlaylistChange([...playlist, newTrack()])}
        >
          <Plus className="mr-1 h-3.5 w-3.5" />Add track by link
        </Button>
        <Button
          type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-9"
          disabled={playlist.length >= MAX_TRACKS}
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="mr-1 h-3.5 w-3.5" />Upload audio (≤{(MAX_UPLOAD_BYTES / 1_000_000).toFixed(1)} MB)
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="audio/*"
          className="hidden"
          aria-label="Upload audio track"
          onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = ""; }}
        />
        {missingBuiltins.map((b) => (
          <Button
            key={b.id} type="button" variant="ghost" size="sm" className="min-h-11 sm:min-h-9"
            disabled={playlist.length >= MAX_TRACKS}
            onClick={() => onPlaylistChange([...playlist, { ...b }])}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />{b.title} (built-in)
          </Button>
        ))}
      </div>
      {uploadError && <p className="text-xs text-red-600 dark:text-red-400" role="alert">{uploadError}</p>}

      {playlist.length === 0 ? (
        <p className="rounded-lg bg-gray-50 p-3 text-xs text-gray-500 dark:bg-gray-800/50 dark:text-gray-400">
          No tracks — the player stays hidden even when music is enabled. Add a track by link,
          upload a small audio file, or add a built-in track.
        </p>
      ) : (
        <ol className="space-y-3" aria-label="Music playlist">
          {playlist.map((track, index) => {
            const uploaded = isDataAudioUrl(track.url);
            const urlValid = isPlayableUrl(track.url);
            return (
              <li
                key={track.id}
                className={`rounded-xl border border-gray-200 p-3 dark:border-gray-700 ${track.enabled ? "" : "opacity-60"}`}
              >
                <div className="flex items-center gap-1">
                  <span className="w-6 shrink-0 text-right text-xs tabular-nums text-gray-400">{index + 1}.</span>
                  <Button
                    type="button" variant="ghost" size="icon"
                    className="h-11 w-11 shrink-0 sm:h-9 sm:w-9"
                    aria-label={previewId === track.id ? `Stop preview of ${track.title || "track"}` : `Preview ${track.title || "track"}`}
                    disabled={!urlValid}
                    onClick={() => preview(track)}
                  >
                    {previewId === track.id ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </Button>
                  <div className="min-w-0 flex-1">
                    <Input
                      value={track.title}
                      onChange={(e) => update(track.id, { title: e.target.value })}
                      placeholder="Track title"
                      aria-label={`Title of track ${index + 1}`}
                    />
                  </div>
                  <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0 sm:h-9 sm:w-9"
                    aria-label={`Move ${track.title || "track"} up`} disabled={index === 0}
                    onClick={() => move(index, -1)}>
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0 sm:h-9 sm:w-9"
                    aria-label={`Move ${track.title || "track"} down`} disabled={index === playlist.length - 1}
                    onClick={() => move(index, 1)}>
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon"
                    className="h-11 w-11 shrink-0 text-gray-400 hover:text-red-500 sm:h-9 sm:w-9"
                    aria-label={`Remove ${track.title || "track"}`}
                    onClick={() => remove(track.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2 pl-7 sm:grid-cols-2">
                  <Input
                    value={track.artist}
                    onChange={(e) => update(track.id, { artist: e.target.value })}
                    placeholder="Artist (optional)"
                    aria-label={`Artist of track ${index + 1}`}
                  />
                  {uploaded ? (
                    <p className="flex min-h-11 items-center text-xs text-gray-500 dark:text-gray-400 sm:min-h-9">
                      Uploaded audio file — streamed to visitors from this site.
                    </p>
                  ) : (
                    <Input
                      value={track.url}
                      onChange={(e) => update(track.id, { url: e.target.value.trim() })}
                      placeholder="https://…/track.mp3 or /background-music.mp3"
                      aria-label={`Audio URL of track ${index + 1}`}
                      aria-invalid={track.url !== "" && !urlValid}
                    />
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between pl-7">
                  <span className="text-[11px] text-gray-500 dark:text-gray-400">
                    {track.url !== "" && !urlValid
                      ? "Use an https:// direct audio link or a /path on this site."
                      : track.enabled ? "Shown in the player" : "Hidden from visitors"}
                  </span>
                  <Switch
                    checked={track.enabled}
                    onCheckedChange={(v) => update(track.id, { enabled: v })}
                    aria-label={`Enable ${track.title || "track"}`}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <p className="text-[11px] text-gray-400">
        {enabledCount} of {playlist.length} track{playlist.length === 1 ? "" : "s"} will play for visitors.
        Order here is play order; visitors can shuffle/repeat and their choice is remembered on their device.
        Remember to Save — changes apply site-wide after saving.
      </p>
    </div>
  );
}
