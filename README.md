# garza-academic-hub

Pandoc-driven static academic website.
Content lives under `content/`, compiled to HTML via Pandoc filters and templates, built
with Vite, served via Nginx.

## Proof Loop

One command compiles, builds, validates, and tests the entire pipeline: generate macros, typecheck, compile, build the static site, run the full unit suite, start a local static server, run Playwright E2E browser tests, and emit the per-route screenshot dump.

```bash
just test
```

This is the canonical quality gate.
Run it before every push.
It produces fresh static artifacts and runs browser tests against the exact output served by the local static server — no stale state.
Full-page screenshots are written to `test-results/spot-checks/`.

## Workflow

```bash
just test            # full proof loop + screenshot dump
just preview <file>  # compile one markdown file to stdout
just build           # alias for just test (test already deploys)
```

## Architecture

`content/` → Pandoc (Lua filters + templates + defaults files) → `.generated/` → Vite
build → `dist/` → `.output/` (final static output).
Run `just deploy` to sync `.output/` to the Nginx static root.

The app (`src/`) is a generic React shell.
It owns no content, headings, routes, navigation, profile data, or blog chrome.
See `GOALS.md` for the tiered architecture.
