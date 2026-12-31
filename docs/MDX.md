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

Components: `Callout`, `Chart` (bar/line, dependency-free SVG + sr-only
data table), `Code`, `Video`, `DataTable`, `Quiz` (interactive),
`Timeline`, `Calendar` (month grid + event list). All are responsive
(phone/tablet/laptop), solid cards, soft-green accent, icon + label.

Author syntax is MDX with data-only props:

```mdx
<Callout type="tip" title="Note">Markdown **inside** works.</Callout>
<Chart type="bar" title="p95 latency" unit="ms" data={[{"label":"Before","value":120},{"label":"After","value":45}]} />
<Quiz question="2+2?" options={["3","4"]} answer={1} explanation="Basic addition." />
```

Props: strings, numbers, booleans, JSON arrays/objects in braces.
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
   files may use the component subset above with JSON-literal props.
2. Studio editor: treat unknown JSX tags as opaque blocks (never
   execute), offer the same insert snippets (`MDX_SNIPPETS` is the
   shared source), preview with the same registry semantics.
3. Round-trip rule: Studio must not rewrite component tags or reorder
   props; export is the stored string verbatim.
4. Shared registry later: move `MDX_COMPONENTS` + snippets into the
   platform package when it publishes one; portfolio and Studio then
   import the same registry (preview = real page in both).
5. Full-MDX expressions stay out of both editors unless content moves
   to trusted repo files with a build-time compile step.
