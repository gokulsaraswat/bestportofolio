"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTheme } from "next-themes";
import { safeHref } from "@/lib/safe-url";
import {
  Light as SyntaxHighlighter,
} from "react-syntax-highlighter";
import js from "react-syntax-highlighter/dist/esm/languages/hljs/javascript";
import ts from "react-syntax-highlighter/dist/esm/languages/hljs/typescript";
import python from "react-syntax-highlighter/dist/esm/languages/hljs/python";
import java from "react-syntax-highlighter/dist/esm/languages/hljs/java";
import cpp from "react-syntax-highlighter/dist/esm/languages/hljs/cpp";
import csharp from "react-syntax-highlighter/dist/esm/languages/hljs/csharp";
import go from "react-syntax-highlighter/dist/esm/languages/hljs/go";
import rust from "react-syntax-highlighter/dist/esm/languages/hljs/rust";
import ruby from "react-syntax-highlighter/dist/esm/languages/hljs/ruby";
import php from "react-syntax-highlighter/dist/esm/languages/hljs/php";
import swift from "react-syntax-highlighter/dist/esm/languages/hljs/swift";
import kotlin from "react-syntax-highlighter/dist/esm/languages/hljs/kotlin";
import sql from "react-syntax-highlighter/dist/esm/languages/hljs/sql";
import xml from "react-syntax-highlighter/dist/esm/languages/hljs/xml";
import yaml from "react-syntax-highlighter/dist/esm/languages/hljs/yaml";
import json from "react-syntax-highlighter/dist/esm/languages/hljs/json";
import markdown from "react-syntax-highlighter/dist/esm/languages/hljs/markdown";
import bash from "react-syntax-highlighter/dist/esm/languages/hljs/bash";
import css from "react-syntax-highlighter/dist/esm/languages/hljs/css";
import scss from "react-syntax-highlighter/dist/esm/languages/hljs/scss";
import dart from "react-syntax-highlighter/dist/esm/languages/hljs/dart";
import scala from "react-syntax-highlighter/dist/esm/languages/hljs/scala";
import r from "react-syntax-highlighter/dist/esm/languages/hljs/r";
import lua from "react-syntax-highlighter/dist/esm/languages/hljs/lua";
import {
  atomOneDark, atomOneLight, dracula, monokaiSublime, nightOwl, nord,
  solarizedDark, solarizedLight, github, vs2015, shadesOfPurple, tomorrowNight,
} from "react-syntax-highlighter/dist/esm/styles/hljs";

// Code themes (Ft: many, user picks; basic default follows site theme).
const CODE_THEMES = [
  { id: "auto", label: "Auto", style: null },
  { id: "atom-dark", label: "Atom Dark", style: atomOneDark },
  { id: "dracula", label: "Dracula", style: dracula },
  { id: "monokai", label: "Monokai", style: monokaiSublime },
  { id: "night-owl", label: "Night Owl", style: nightOwl },
  { id: "nord", label: "Nord", style: nord },
  { id: "solarized-dark", label: "Solarized Dark", style: solarizedDark },
  { id: "shades-purple", label: "Shades of Purple", style: shadesOfPurple },
  { id: "tomorrow-night", label: "Tomorrow Night", style: tomorrowNight },
  { id: "vs2015", label: "VS 2015", style: vs2015 },
  { id: "github", label: "GitHub Light", style: github },
  { id: "atom-light", label: "Atom Light", style: atomOneLight },
  { id: "solarized-light", label: "Solarized Light", style: solarizedLight },
] as const;
import {
  Search, Copy, Check, Share2, GitCompare, ExternalLink, Terminal, Play,
  Code2, GitBranch, FileText, Database, Server, Sparkles, Filter,
  ArrowRight,
} from "lucide-react";
import { EmbedList } from "@/components/embed-renderer";
import { Navbar, Footer } from "@/components/site/navbar";
import { FilterBar, FilterSearch, FilterSelect, MultiFilter, FilterMeta, Pagination, usePageParam } from "@/components/site/list-controls";
import { SampleBadge } from "@/components/site/cards";
import { useAppSettings } from "@/hooks/use-app-settings";
import { paginate } from "@/lib/pagination";
import { mergeSample, SAMPLE_SNIPPETS } from "@/lib/sample-content";

// Register languages
SyntaxHighlighter.registerLanguage("javascript", js);
SyntaxHighlighter.registerLanguage("typescript", ts);
SyntaxHighlighter.registerLanguage("python", python);
SyntaxHighlighter.registerLanguage("java", java);
SyntaxHighlighter.registerLanguage("cpp", cpp);
SyntaxHighlighter.registerLanguage("c", cpp);
SyntaxHighlighter.registerLanguage("csharp", csharp);
SyntaxHighlighter.registerLanguage("c++", cpp);
SyntaxHighlighter.registerLanguage("go", go);
SyntaxHighlighter.registerLanguage("rust", rust);
SyntaxHighlighter.registerLanguage("ruby", ruby);
SyntaxHighlighter.registerLanguage("php", php);
SyntaxHighlighter.registerLanguage("swift", swift);
SyntaxHighlighter.registerLanguage("kotlin", kotlin);
SyntaxHighlighter.registerLanguage("sql", sql);
SyntaxHighlighter.registerLanguage("html", xml);
SyntaxHighlighter.registerLanguage("xml", xml);
SyntaxHighlighter.registerLanguage("yaml", yaml);
SyntaxHighlighter.registerLanguage("json", json);
SyntaxHighlighter.registerLanguage("markdown", markdown);
SyntaxHighlighter.registerLanguage("bash", bash);
SyntaxHighlighter.registerLanguage("shell", bash);
SyntaxHighlighter.registerLanguage("css", css);
SyntaxHighlighter.registerLanguage("scss", scss);
SyntaxHighlighter.registerLanguage("dart", dart);
SyntaxHighlighter.registerLanguage("scala", scala);
SyntaxHighlighter.registerLanguage("r", r);
SyntaxHighlighter.registerLanguage("lua", lua);

// ─── Types ───────────────────────────────────────────────────────
interface SnippetTab {
  name: string;
  language: string;
  content: string;
}

interface CodeSnippet {
  id: string;
  title: string;
  slug: string;
  description: string;
  type: string;
  language: string;
  tags: string;
  category: string;
  content: string;
  tabs: string;
  comment: string;
  demoType: string;
  demoUrl: string;
  demoOutput: string;
  published: boolean;
  includeInRag: boolean;
  createdAt: string;
  updatedAt: string;
  embeds: string;
  isSample?: boolean;
}

// ─── Constants ───────────────────────────────────────────────────
const SNIPPET_TYPES = ["code", "hld", "lld", "api-design", "db-design"];

const TYPE_COLORS: Record<string, string> = {
  code: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  hld: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  lld: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400",
  "api-design": "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  "db-design": "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
};

const TYPE_ICONS: Record<string, React.ReactNode> = {
  code: <Code2 className="w-3 h-3" />,
  hld: <GitBranch className="w-3 h-3" />,
  lld: <FileText className="w-3 h-3" />,
  "api-design": <Server className="w-3 h-3" />,
  "db-design": <Database className="w-3 h-3" />,
};

const LANG_COLORS: Record<string, string> = {
  javascript: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  typescript: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  python: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  java: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  "c++": "bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-400",
  "c#": "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  go: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-400",
  rust: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  ruby: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  php: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400",
  sql: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  html: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  css: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  shell: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  bash: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  json: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300",
  yaml: "bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-400",
  dockerfile: "bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-400",
  graphql: "bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-400",
  markdown: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300",
  dart: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-400",
  swift: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  kotlin: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  scala: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  r: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  lua: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  perl: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400",
  haskell: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  xml: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
};

const MAX_TAG_FILTERS = 4;

const langMap: Record<string, string> = {
  "c#": "csharp",
  "c++": "cpp",
  shell: "bash",
  dockerfile: "dockerfile",
};

function getHljsLang(lang: string): string {
  return langMap[lang.toLowerCase()] || lang.toLowerCase() || "plaintext";
}

function getTypeColor(type: string): string {
  return TYPE_COLORS[type] || "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400";
}

function getTypeIcon(type: string) {
  return (Object.hasOwn(TYPE_ICONS, type) ? TYPE_ICONS[type] : undefined) || <Sparkles className="w-3 h-3" />;
}

function getLangColor(lang: string): string {
  return LANG_COLORS[lang.toLowerCase()] || "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400";
}

// ─── Component ───────────────────────────────────────────────────
export default function SnippetsPage() {
  const { resolvedTheme } = useTheme();
  const settings = useAppSettings();
  const str = (key: string, fallback: string) => typeof settings[key] === 'string' && (settings[key] as string).trim() ? (settings[key] as string) : fallback
  const [page, setPage, resetPage] = usePageParam();
  const [snippets, setSnippets] = useState<CodeSnippet[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [tagFilters, setTagFilters] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<Set<string>>(new Set());
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState(0);
  const [copied, setCopied] = useState(false);
  const [focusedIdx, setFocusedIdx] = useState(-1);
  const [codeTheme, setCodeTheme] = useState<string>(() => {
    try { return localStorage.getItem("snippet-code-theme") || "auto"; } catch { return "auto"; }
  });
  const pickCodeTheme = (id: string) => {
    setCodeTheme(id);
    try { localStorage.setItem("snippet-code-theme", id); } catch { /* private mode */ }
  };
  const codeStyle = CODE_THEMES.find((th) => th.id === codeTheme)?.style
    ?? (resolvedTheme === "dark" ? atomOneDark : atomOneLight);

  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const searchRef = useRef<HTMLInputElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  // ─── Fetch ────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        setLoading(true);
        setLoadError(false);
        const params = new URLSearchParams({ published: "true", limit: "200" });
        const res = await fetch(`/api/snippets?${params}`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.snippets || [];
        if (cancelled) return;
        setSnippets(list);
      } catch {
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const allSnippets = useMemo(
    () => mergeSample(snippets || [], SAMPLE_SNIPPETS, settings.showSampleContent !== false) as CodeSnippet[],
    [snippets, settings.showSampleContent],
  );
  const allCategories = useMemo(
    () => [...new Set(allSnippets.map((s) => (s.category || "").trim()).filter(Boolean))].sort(),
    [allSnippets],
  );
  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    allSnippets.forEach((s) =>
      (s.tags || "").split(",").forEach((tag) => {
        const trimmed = tag.trim().toLowerCase();
        if (trimmed) tagSet.add(trimmed);
      }),
    );
    return [...tagSet].sort();
  }, [allSnippets]);

  // ─── Filtered list ──────────────────────────────────────
  const filtered = allSnippets.filter((s) => {
    if (typeFilter !== "all" && s.type !== typeFilter) return false;
    if (categoryFilter && (s.category || "").trim() !== categoryFilter) return false;
    if (tagFilters.length > 0) {
      const snippetTags = s.tags.split(",").map((t) => t.trim().toLowerCase());
      if (!tagFilters.every((tf) => snippetTags.includes(tf))) return false;
    }
    if (search) {
      const q = search.toLowerCase();
      return (
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.language.toLowerCase().includes(q) ||
        s.tags.toLowerCase().includes(q) ||
        s.type.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const pageSize = typeof settings.listPageSize === "number" ? settings.listPageSize : 9;
  const paged = settings.enablePagination === false
    ? { items: filtered, page: 1, totalPages: 1 }
    : paginate(filtered, page, pageSize);

  // ─── Scroll to detail on open ─────────────────────────
  useEffect(() => {
    if (detailId && detailRef.current) {
      detailRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [detailId]);

  // ─── Keyboard navigation (j/k/Enter//) ──────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
      if ((e.target as HTMLElement).isContentEditable) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key.toLowerCase();

      if (key === "/" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }

      if (key === "j" || key === "arrowdown") {
        e.preventDefault();
        setFocusedIdx((prev) => Math.max(0, Math.min(prev + 1, paged.items.length - 1)));
      } else if (key === "k" || key === "arrowup") {
        e.preventDefault();
        setFocusedIdx((prev) => Math.max(prev - 1, 0));
      } else if (key === "enter" && focusedIdx >= 0 && focusedIdx < paged.items.length) {
        e.preventDefault();
        setDetailId(paged.items[focusedIdx].id);
        setDetailTab(0);
      } else if (key === "escape") {
        if (detailId) {
          setDetailId(null);
          setDetailTab(0);
        } else if (compareIds.size > 0) {
          setCompareIds(new Set());
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [focusedIdx, paged.items, detailId, compareIds]);

  // Scroll focused card into view
  useEffect(() => {
    if (focusedIdx >= 0 && cardRefs.current[focusedIdx]) {
      cardRefs.current[focusedIdx]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [focusedIdx]);

  // ─── Actions ─────────────────────────────────────────────
  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < 3) next.add(id);
      return next;
    });
  };

  const addTagFilter = (tag: string) => {
    resetPage();
    const t = tag.toLowerCase();
    if (tagFilters.includes(t)) {
      setTagFilters(tagFilters.filter((x) => x !== t));
    } else if (tagFilters.length < MAX_TAG_FILTERS) {
      setTagFilters([...tagFilters, t]);
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard denied: do not claim success */ }
  };

  const shareSnippet = async (s: CodeSnippet) => {
    const url = `${window.location.origin}/snippets?view=${s.slug}`;
    if (navigator.share) {
      try { await navigator.share({ title: s.title, url }); return; } catch { /* fall through to copy */ }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard denied: do not claim success */ }
  };
  const shareLinks = (s: CodeSnippet) => {
    const url = encodeURIComponent(`${window.location.origin}/snippets?view=${s.slug}`);
    const text = encodeURIComponent(s.title);
    return [
      { label: "X", href: `https://twitter.com/intent/tweet?url=${url}&text=${text}` },
      { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${url}` },
      { label: "WhatsApp", href: `https://wa.me/?text=${text}%20${url}` },
      { label: "Telegram", href: `https://t.me/share/url?url=${url}&text=${text}` },
    ];
  };

  const lineCount = (text: string) => (text || "").split("\n").length;

  const compareSnippets = allSnippets.filter((s) => compareIds.has(s.id));
  const detailSnippet = allSnippets.find((s) => s.id === detailId);

  const similarSnippets = detailSnippet
    ? allSnippets
        .filter((s) => s.id !== detailSnippet.id)
        .filter((s) => {
          const dTags = detailSnippet.tags.split(",").map((t) => t.trim().toLowerCase());
          const sTags = s.tags.split(",").map((t) => t.trim().toLowerCase());
          return dTags.some((t) => sTags.includes(t)) || s.type === detailSnippet.type || s.language === detailSnippet.language;
        })
        .slice(0, 4)
    : [];

  // ─── Render ───────────────────────────────────────────────
  return (
    <div className="flex flex-col min-h-screen bg-background relative">
      <Navbar />
      
      {/* FIXED LAYOUT BREAKING: 
        Added `pt-24` (or similar depending on navbar height) to the main element so it avoids overlapping under the fixed navbar.
      */}
      <main id="main-content" className="flex-1 w-full mx-auto max-w-6xl px-4 pt-20 pb-8 sm:px-6 lg:px-8"> 
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-2 flex flex-wrap items-baseline gap-x-3">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">{str('snippetsPageHeading', 'Snippets')}</h1>
          <p className="text-sm text-muted-foreground">{str('snippetsPageSubheading', 'Code, HLD, LLD & API designs')}</p>
        </motion.div>

        {settings.showListFilters !== false && (
          <FilterBar label="Filter snippets">
            <FilterSearch
              inputRef={searchRef}
              value={search}
              onChange={(v) => { setSearch(v); setFocusedIdx(-1); resetPage(); }}
              placeholder={str('snippetsSearchPlaceholder', 'Search')}
              label="Search snippets"
            />
            <FilterSelect
              label="Filter by type"
              value={typeFilter}
              onChange={(v) => { setTypeFilter(v); resetPage(); }}
              options={[
                { value: "all", label: "All types" },
                ...SNIPPET_TYPES.map((type) => ({ value: type, label: type })),
              ]}
            />
            {allCategories.length > 0 && (
              <FilterSelect
                label="Filter by category"
                value={categoryFilter}
                onChange={(v) => { setCategoryFilter(v); resetPage(); }}
                options={[
                  { value: "", label: "All categories" },
                  ...allCategories.map((cat) => ({ value: cat, label: cat })),
                ]}
              />
            )}
            <MultiFilter
              label="Tags"
              options={allTags}
              selected={tagFilters}
              onToggle={addTagFilter}
              onClear={() => { setTagFilters([]); resetPage(); }}
              max={MAX_TAG_FILTERS}
            />
            <FilterMeta
              count={filtered.length}
              noun="snippet"
              onClear={search || typeFilter !== "all" || categoryFilter || tagFilters.length > 0
                ? () => { setSearch(""); setTypeFilter("all"); setCategoryFilter(""); setTagFilters([]); resetPage(); }
                : undefined}
            />
          </FilterBar>
        )}

        {/* Compare bar */}
        {compareIds.size > 0 && (
          <div className="flex items-center gap-3 mb-4 border-y border-primary/30 py-3">
            <GitCompare className="w-4 h-4 text-primary shrink-0" />
            <span className="text-sm text-foreground">
              Comparing {compareIds.size}/3 snippets
            </span>
            <button
              onClick={() => setCompareIds(new Set())}
              className="ml-auto text-xs text-primary hover:underline"
            >
              Clear
            </button>
          </div>
        )}

        {/* ─── Loading ─────────────────────────────────────── */}
        {loading && (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <div className="w-6 h-6 border-2 border-border border-t-primary rounded-full animate-spin" />
            <span className="ml-3 text-sm">Loading snippets...</span>
          </div>
        )}

        {/* ─── Empty ───────────────────────────────────────── */}
        {!loading && loadError && settings.showSampleContent === false && (
          <div className="border-y border-dashed border-border px-4 py-16 text-center" role="alert">
            <p className="text-muted-foreground">Couldn&apos;t load snippets right now.</p>
            <button onClick={() => setReloadKey((k) => k + 1)} className="mt-2 inline-flex min-h-11 items-center px-4 text-sm font-medium text-primary hover:underline">{str('retryLabel', 'Retry')}</button>
          </div>
        )}

        {!loading && !loadError && allSnippets.length === 0 && (
          <div className="text-center py-10 text-muted-foreground">
            <Code2 className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-lg font-medium">{str('snippetsEmptyText', 'No snippets yet')}</p>
            <p className="text-sm mt-1">{str('snippetsEmptySubtext', 'Check back later for code, designs, and more.')}</p>
          </div>
        )}

        {/* ─── No Results ─────────────────────────────────── */}
        {!loading && allSnippets.length > 0 && filtered.length === 0 && (
          <div className="text-center py-10 text-muted-foreground">
            <Search className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-lg font-medium">No results match your filters</p>
            <button onClick={() => { setSearch(""); setTypeFilter("all");  setCategoryFilter(""); setTagFilters([]); }} className="mt-1 inline-flex min-h-11 items-center text-sm text-primary hover:underline">
              Clear all filters
            </button>
          </div>
        )}

        {/* ─── Snippet Cards Grid ─────────────────────────── */}
        {!loading && filtered.length > 0 && !detailId && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3">
            {paged.items.map((s, idx) => {
              const isCompared = compareIds.has(s.id);
              const isFocused = focusedIdx === idx;

              return (
                <motion.div
                  key={s.id}
                  ref={(el) => { cardRefs.current[idx] = el; }}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.03 }}
                  onClick={() => { setDetailId(s.id); setDetailTab(0); }}
                  className={`group relative cursor-pointer border-b p-4 transition-colors ${
                    isCompared
                      ? "border-primary/60 bg-primary/5"
                      : isFocused
                      ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                      : "border-border/60 hover:border-primary/40 bg-transparent"
                  }`}
                >
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="font-semibold text-foreground text-sm leading-tight line-clamp-2">{s.title}</h3>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleCompare(s.id); }}
                        className={`grid h-11 w-11 place-items-center rounded-full transition-colors ${isCompared ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"}`}
                        title={isCompared ? "Remove from compare" : "Compare (max 3)"}
                      >
                        <GitCompare className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Badges */}
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium ${getTypeColor(s.type)}`}>
                      {getTypeIcon(s.type)} {s.type}
                    </span>
                    {s.language && (
                      <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${getLangColor(s.language)}`}>
                        {s.language}
                      </span>
                    )}
                    {s.isSample && <SampleBadge />}
                  </div>

                  {/* Description */}
                  {s.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{s.description}</p>
                  )}

                  {/* Tags */}
                  {s.tags && (
                    <div className="flex flex-wrap gap-1 mb-2">
                      {s.tags.split(",").filter(Boolean).slice(0, 3).map((t) => (
                        <button
                          key={t}
                          onClick={(e) => { e.stopPropagation(); addTagFilter(t.trim()); }}
                          className="px-1.5 py-0.5 rounded text-[10px] bg-muted text-muted-foreground hover:bg-accent transition-colors"
                        >
                          #{t.trim()}
                        </button>
                      ))}
                      {s.tags.split(",").filter(Boolean).length > 3 && (
                        <span className="text-[10px] text-muted-foreground">+{s.tags.split(",").length - 3}</span>
                      )}
                    </div>
                  )}

                  {/* Footer */}
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>{lineCount(s.content)} lines</span>
                    <span>{new Date(s.updatedAt).toLocaleDateString()}</span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {!loading && filtered.length > 0 && !detailId && (
          <Pagination page={paged.page} totalPages={paged.totalPages} onPage={setPage} />
        )}

        {/* ═══════════════════════════════════════════════════════
            COMPARE VIEW
            ═══════════════════════════════════════════════════════ */}
        <AnimatePresence>
          {compareIds.size >= 2 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-6 space-y-3"
            >
              <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <GitCompare className="w-5 h-5" /> Comparison
              </h2>
              <div className={`grid gap-3 ${compareIds.size === 2 ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1 lg:grid-cols-3"}`}>
                {compareSnippets.map((s) => (
                  <div key={s.id} className="overflow-hidden border-y border-border">
                    <div className="flex items-center justify-between px-1 py-2 border-b border-border">
                      <span className="text-sm font-medium text-foreground truncate">{s.title}</span>
                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${getTypeColor(s.type)}`}>{s.type}</span>
                        {s.language && (
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${getLangColor(s.language)}`}>{s.language}</span>
                        )}
                      </div>
                    </div>
                    <div className="max-h-[min(500px,70dvh)] overflow-auto overscroll-contain">
                      <SyntaxHighlighter
                        language={getHljsLang(s.language)}
                        style={codeStyle}
                        customStyle={{
                          margin: 0,
                          padding: "1rem",
                          fontSize: "0.8125rem",
                          lineHeight: "1.6",
                        }}
                        showLineNumbers
                      >
                        {s.content || "// empty"}
                      </SyntaxHighlighter>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ═══════════════════════════════════════════════════════
            FIXED DETAIL VIEW (MODAL)
            ═══════════════════════════════════════════════════════ */}
        <AnimatePresence>
          {detailSnippet && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur-sm sm:px-6" onClick={() => { setDetailId(null); setDetailTab(0); }}>
              <motion.div
                ref={detailRef}
                role="dialog" aria-modal="true" aria-label={detailSnippet.title}
                onClick={e => e.stopPropagation()}
                drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.6}
                onDragEnd={(_, info) => { if (Math.abs(info.offset.x) > 90) { setDetailId(null); setDetailTab(0); } }}
                initial={{ opacity: 0, x: 60 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 80 }}
                transition={{ type: "spring", stiffness: 320, damping: 30 }}
                className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-card text-card-foreground shadow-2xl"
              >
                {/* Header */}
                <div className="px-4 sm:px-6 py-3 shrink-0 bg-background">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg sm:text-xl font-bold text-foreground">{detailSnippet.title}</h2>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${getTypeColor(detailSnippet.type)}`}>
                          {getTypeIcon(detailSnippet.type)} {detailSnippet.type}
                        </span>
                        {detailSnippet.language && (
                          <span className={`px-2 py-0.5 rounded text-xs font-medium ${getLangColor(detailSnippet.language)}`}>
                            {detailSnippet.language}
                          </span>
                        )}
                      </div>
                      {detailSnippet.description && (
                        <p className="text-sm text-muted-foreground mt-1">{detailSnippet.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => copyToClipboard(detailSnippet.content)}
                        className="grid h-11 w-11 place-items-center rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                        title="Copy code"
                      >
                        {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => shareSnippet(detailSnippet)}
                        className="grid h-11 w-11 place-items-center rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                        title="Share"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Tags */}
                  <div className="filter-row mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {(detailSnippet.tags || "").split(",").filter(Boolean).map((t) => (
                      <button key={t} onClick={() => { setDetailId(null); addTagFilter(t.trim()); }}
                        className="min-h-11 shrink-0 rounded-full bg-gradient-to-r from-primary/20 to-primary/5 px-3 text-xs font-semibold text-primary transition-transform hover:scale-105 active:scale-95 sm:min-h-8">
                        #{t.trim()}
                      </button>
                    ))}
                    <span className="mx-1 h-4 w-px shrink-0 bg-border" aria-hidden="true" />
                    {shareLinks(detailSnippet).map(l => (
                      <a key={l.label} href={l.href} target="_blank" rel="noreferrer"
                        className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-muted/70 px-3 text-xs font-medium transition-transform hover:scale-105 sm:min-h-8">
                        {l.label}
                      </a>
                    ))}
                    <button onClick={() => shareSnippet(detailSnippet)}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-muted/70 px-3 text-xs font-medium transition-transform hover:scale-105 sm:min-h-8">
                      <Share2 className="h-3.5 w-3.5" /> Copy link
                    </button>
                  </div>

                  <div className="filter-row mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label="Code theme">
                    <span className="shrink-0 text-[11px] font-medium text-muted-foreground">Theme</span>
                    {CODE_THEMES.map((th) => (
                      <button key={th.id} type="button" aria-pressed={codeTheme === th.id} onClick={() => pickCodeTheme(th.id)}
                        className={`min-h-11 shrink-0 rounded-full px-3 text-[11px] font-medium transition-all hover:scale-105 active:scale-95 sm:min-h-8 ${codeTheme === th.id ? "bg-primary text-primary-foreground" : "bg-muted/70"}`}>
                        {th.label}
                      </button>
                    ))}
                  </div>

                  {/* Tabs */}
                  {(() => {
                    let parsedTabs: SnippetTab[] = [];
                    try { parsedTabs = JSON.parse(detailSnippet.tabs || "[]"); } catch { parsedTabs = []; }
                    const allTabs = [
                      { name: "Main", language: detailSnippet.language || "text", content: detailSnippet.content },
                      ...parsedTabs,
                    ];
                    if (detailSnippet.demoType) {
                      allTabs.push({ name: "Demo", language: "", content: "" });
                    }

                    return (
                      <div className="flex items-center gap-1 mt-3 overflow-x-auto pb-1">
                        {allTabs.map((tab, i) => (
                          <button
                            key={i}
                            onClick={() => setDetailTab(i)}
                            className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                              detailTab === i
                                ? "bg-primary text-primary-foreground"
                                : "text-muted-foreground hover:bg-accent"
                            }`}
                          >
                            {tab.name}
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                {/* Body — wider for big screens */}
                <div className="p-4 sm:p-6 overflow-y-auto flex-1">
                  {(() => {
                    let parsedTabs: SnippetTab[] = [];
                    try { parsedTabs = JSON.parse(detailSnippet.tabs || "[]"); } catch { parsedTabs = []; }
                    const allTabs = [
                      { name: "Main", language: detailSnippet.language || "text", content: detailSnippet.content },
                      ...parsedTabs,
                    ];
                    if (detailSnippet.demoType) {
                      allTabs.push({ name: "Demo", language: "", content: "" });
                    }

                    const activeTab = allTabs[detailTab] || allTabs[0];

                    // Demo tab
                    if (activeTab.name === "Demo") {
                      return (
                        <div className="space-y-3">
                          {detailSnippet.demoType === "link" && safeHref(detailSnippet.demoUrl) && (
                            <a
                              href={safeHref(detailSnippet.demoUrl)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                            >
                              <ExternalLink className="w-4 h-4" /> Open Demo
                            </a>
                          )}
                          {detailSnippet.demoType === "output" && detailSnippet.demoOutput && (
                            <div className="rounded-xl bg-muted p-4 overflow-auto max-h-[400px]">
                              <div className="flex items-center gap-2 mb-3 text-muted-foreground text-xs">
                                <Terminal className="w-3.5 h-3.5" /> Output
                              </div>
                              <pre className="text-sm text-green-400 font-mono whitespace-pre-wrap">{detailSnippet.demoOutput}</pre>
                            </div>
                          )}
                          {detailSnippet.demoType === "image" && (
                            <div className="rounded-xl bg-muted p-4 text-center text-sm text-muted-foreground">
                              Demo image configured
                            </div>
                          )}
                        </div>
                      );
                    }

                    // Code tab — wider on big screens
                    return (
                      <div className="overflow-hidden border-y border-border">
                        <div className="flex items-center justify-between px-4 py-2 bg-muted/50 border-b border-border">
                          <span className="text-xs text-muted-foreground">{activeTab.name} {activeTab.language && `· ${activeTab.language}`}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-muted-foreground">{lineCount(activeTab.content)} lines</span>
                            <button
                              onClick={() => copyToClipboard(activeTab.content)}
                              className="text-muted-foreground hover:text-foreground"
                            >
                              {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                        {/* Full-width code block */}
                        <div className="overflow-auto max-h-[60vh]">
                          <SyntaxHighlighter
                            language={getHljsLang(activeTab.language)}
                            style={codeStyle}
                            customStyle={{
                              margin: 0,
                              padding: "1rem",
                              fontSize: "0.8125rem",
                              lineHeight: "1.6",
                            }}
                            showLineNumbers
                          >
                            {activeTab.content || "// empty"}
                          </SyntaxHighlighter>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Comment */}
                  {detailSnippet.comment && (
                    <div className="mt-4 border-t border-border pt-4">
                      <div className="text-xs font-medium text-muted-foreground mb-1">Notes</div>
                      <p className="text-sm text-foreground whitespace-pre-wrap">{detailSnippet.comment}</p>
                    </div>
                  )}

                  {/* Embeds */}
                  {detailSnippet.embeds && (
                    <div className="mt-4">
                      <EmbedList urls={detailSnippet.embeds} />
                    </div>
                  )}

                  {/* Similar Snippets */}
                  {similarSnippets.length > 0 && (
                    <div className="mt-6">
                      <h3 className="text-sm font-semibold text-foreground mb-3">Similar Snippets</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                        {similarSnippets.map((s) => (
                          <button
                            key={s.id}
                            onClick={() => { setDetailId(s.id); setDetailTab(0); }}
                            className="text-left border-b border-border py-3 hover:border-primary/40 transition-colors"
                          >
                            <div className="text-sm font-medium text-foreground truncate">{s.title}</div>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${getTypeColor(s.type)}`}>{s.type}</span>
                              {s.language && (
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${getLangColor(s.language)}`}>{s.language}</span>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Keyboard hint */}
        <div className="pointer-events-none fixed bottom-4 left-1/2 z-40 hidden -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-full glass px-3 py-1.5 text-[10px] text-muted-foreground backdrop-blur lg:flex">
          <span><kbd className="px-1 py-0.5 rounded bg-muted font-mono">/</kbd> search</span>
          <span><kbd className="px-1 py-0.5 rounded bg-muted font-mono">j</kbd><kbd className="px-1 py-0.5 rounded bg-muted font-mono">k</kbd> nav</span>
          <span><kbd className="px-1 py-0.5 rounded bg-muted font-mono">Enter</kbd> open</span>
          <span><kbd className="px-1 py-0.5 rounded bg-muted font-mono">Esc</kbd> close</span>
        </div>
      </main>

      <Footer />
    </div>
  );
}