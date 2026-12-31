# MDX content components (blog / courses / projects)

Decision (Ft, 2026-12-31): **MDX**, superseding the earlier Markdoc /
remark-directive evaluation. Quarto was rejected (separate toolchain, not
this Next.js stack).

## What is implemented

Restricted MDX over the existing stack — no new dependency:

- Parser: `src/lib/mdx.ts` (`parseMdxSegments`, `parseMdxProps`,
  `contentToPlainText`, `MDX_SNIPPETS`).
- Registry + renderer: `src/components/content/content-renderer.tsx`
  (`MDX_COMPONENTS`, `ContentRenderer`). Markdown segments render through
  the already-installed `react-markdown`; `<Video>` reuses the existing
  `src/components/embed-renderer.tsx` (extended, not duplicated).
- Used by: blog detail (+ behind-the-scenes), course chapters (manual and
  linked-blog), project description/blocks, admin blog/course previews
  (preview = real rendering, same registry).
- Admin editors (blog, course chapter) have an insert-component bar
  (`src/components/admin/mdx-insert-bar.tsx`): one-line scrollable row,
  inserts the snippet at the cursor.

Components (2026-12-31 unification): all 17 platform-registry names
(`@gokulsaraswat/mdx`) render here — `Callout`, `YouTube`, `Spotify`,
`Tweet`, `CodePen` (link card; CSP blocks its iframe), `Mermaid` (labelled
source card; no diagram engine on DB text), `Image`, `Table`, `Calendar`
(month grid, or single-event card from `date`/`title`/`description`),
`Chart`, `Quiz`, `Calculator` (safe recursive-descent evaluator, no eval),
`Accordion` (native details/summary), `Steps`, `Badge`, `Progress`,
`Timeline` — plus legacy aliases `Code`, `Video`, `DataTable` so existing
DB content keeps working. Both prop shapes are accepted: registry string
props (`data="Java:80,Spring:90"`, `options="a|b"`, `answer="b"`, line
children for Steps/Timeline) and the original JSON props. All responsive
(phone/tablet/laptop), solid cards, soft-green accent, icon + label.
Adopting the published package itself still needs `NODE_AUTH_TOKEN` to
update the lockfile; `src/lib/mdx.ts` mirrors the registry until then.

Author syntax is MDX with data-only props:

```mdx
<Callout type="tip" title="Note">Markdown **inside** works.</Callout>
<Chart type="bar" title="p95 latency" data="Before:120,After:45" />
<Quiz question="2+2?" options="3|4" answer="4" />
<Timeline title="Journey">
2026-01 — Started
2026-06 — Shipped
</Timeline>
<Calendar date="2027-01-15" title="Milestone" description="What happens" />
```

Props: strings, numbers, booleans, JSON arrays/objects in braces.
Admin insert snippets teach the registry string shapes above (same
content previews in InkForge); the renderer still accepts the legacy
JSON shapes on read (Chart `data` array + `unit`, Quiz `options`
array + numeric `answer` + `explanation`, Timeline `items`, Calendar
`year`/`month`/`events`) so existing DB content never breaks.
Children are markdown except `<Code>`, whose children are raw code.
Component tags inside fenced code blocks are examples, not UI.

## Safety (why not full MDX)

Bodies are strings in the database. Full MDX (`@mdx-js/mdx`,
`next-mdx-remote`) compiles content to JavaScript and executes it, so a
DB row could run arbitrary code in every visitor's browser. That is not
acceptable for CMS content, and no MDX package is in the lockfile —
adding one without a verified install (no `NODE_AUTH_TOKEN` locally)
would also risk the Vercel build.

This implementation never evaluates content: no expressions, no
imports/exports, unknown components render only their children as
markdown, raw HTML in markdown is not rendered by react-markdown, and
`<Video>` accepts `https://` URLs only. If full MDX is ever wanted, it
must be for trusted repo files only, never DB strings.

## RAG / chatbot

`contentToPlainText` strips component tags and markdown syntax while
keeping human-readable prop values and children, so embeddings and
reading-time see prose. `scripts/rag-ingest.mjs` and `POST /api/ingest`
apply the same stripping before embedding.

## Markdown Studio compatibility plan (.md + .mdx)

Markdown Studio deep work is paused; only its existing link is kept in
the portfolio. Compatibility contract for when it resumes:

1. One syntax everywhere: plain `.md` keeps working unchanged; `.mdx`
   files may use the component subset above with registry string props.
2. Studio editor: treat unknown JSX tags as opaque blocks (never
   execute), offer the same insert snippets (`MDX_SNIPPETS` is the
   shared source), preview with the same registry semantics.
3. Round-trip rule: Studio must not rewrite component tags or reorder
   props; export is the stored string verbatim.
4. Shared registry: platform package published (`@gokulsaraswat/mdx@0.1.0`);
   portfolio mirrors its 17 names + string-prop shapes locally until a
   `NODE_AUTH_TOKEN` install can add the dependency and lockfile entry.
5. Full-MDX expressions stay out of both editors unless content moves
   to trusted repo files with a build-time compile step.
