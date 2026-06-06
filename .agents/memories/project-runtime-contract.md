---
title: Project Runtime Contract
status: active
tags: [architecture, commands, verification, agent-guidance]
---

# Project Runtime Contract

Use this when orienting to the repo, choosing commands, or reporting verification.

## Architecture

This is a Pandoc-driven static academic website, not a React SPA.
Every URL is a literal generated HTML file served by Nginx.
The React bundle loads on pages to inject compiled HTML and hydrate declared islands.

Canonical flow:

```text
content/ -> Pandoc -> .generated/ -> Vite -> .output/ -> /var/www/html/website/
```

`src/` is a generic shell plus explicit interactive islands.
It must not own content lists, page-specific metadata, navigation content, profile data,
or blog chrome.

## Commands

Use the top-level `justfile`.
Do not bypass it with package-manager scripts for builds, tests, or browser proof.

Canonical commands:

- `just test`: full proof loop.
- `just build`: alias for the full proof loop.
- `just preview <content-file>`: compile one content file through the Pandoc preview path.

The full proof loop performs:

- MathJax macro generation
- TypeScript typecheck
- Pandoc compile
- repository hygiene checks
- Vite build
- deployment to `/var/www/html/website/`
- Vitest
- Playwright against `http://localhost/website`
- current-build screenshot artifact generation under `test-results/spot-checks/`

## Verification

Report phase-specific status.
Do not collapse compile, hygiene, unit tests, browser tests, generated screenshots,
and golden visual regressions into one generic pass/fail statement.

For browser readiness, use page-owned signals.
Do not use `networkidle` on pages with embeds or long-lived external activity.

For visual changes, inspect live Nginx-served pages or current-build screenshots.
Generated spot-check screenshots are artifacts for human inspection, not proof that
layout is correct.

## Content Rules

Content lives under `content/`.
Markdown content should stay standard and clean; raw block-level HTML is prohibited.
Structured content data lives in `content/.meta/databases/`.

For research papers, use `content/.meta/databases/papers.toml`.
For generic talks, notes, and expository cards, use `content/.meta/databases/items.toml`.

## Stale Guidance To Reject

Ignore older guidance that describes this repo as:

- a dynamic React SPA
- a `src/content/blog/posts` compiler
- a Bun-script-driven proof loop
- a `scratch/verify_all_pages.js` screenshot workflow

Those descriptions came from stale Serena memories and do not match the current repo.
