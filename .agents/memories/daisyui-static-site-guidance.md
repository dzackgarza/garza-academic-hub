---
title: DaisyUI Static Site Guidance
status: active
tags: [daisyui, frontend, pandoc, architecture, agent-guidance]
---

# DaisyUI Static Site Guidance

Use this when changing site chrome, cards, galleries, navigation, badges, pagination,
or bespoke CSS in this repo.

## Boundary

This site is Pandoc-first and Tailwind-based.
DaisyUI is the preferred component vocabulary because it composes with the existing
Tailwind pipeline and Pandoc template classes.
Do not propose Bootstrap or another parallel CSS framework unless comparative research
has been explicitly requested.

Pandoc templates should emit the static site chrome:

- navbar
- footer
- profile/sidebar card
- post metadata badges
- table of contents card
- pagination links
- repeated static layout wrappers

React islands should own runtime interactivity only:

- filtering
- search state
- lightboxes
- explicit hydrated listings
- carousel or pagination state when truly interactive

## Migration Rules

When replacing bespoke layout with DaisyUI, remove the old implementation as if it never
existed.
Do not preserve shadcn wrappers, compatibility adapters, or duplicate card paths once
the DaisyUI path is the canonical implementation.

Use DaisyUI classes directly for visual primitives:

- `card`, `card-body`, `card-title`, `card-actions`
- `badge`, `badge-sm`, `badge-outline`
- `btn`, `btn-sm`, `btn-outline`, `btn-primary`
- `navbar`, `menu`, `footer`, `join`, `tabs`

Keep Radix or other mature dependencies when they own real interaction behavior such as
portals, focus management, scroll areas, tooltips, popovers, or dialogs.
Do not replace robust interactive behavior with CSS-only components just to reduce a
dependency count.

## CSS Policy

`src/styles/academic-content.css` should not own framework-level layout.
Keep only Pandoc/prose integration that DaisyUI and Tailwind typography do not own:

- mathematical content alignment
- TikZ/figure alignment
- callouts
- narrow prose overrides tied to generated Pandoc HTML

If a rule styles normal cards, badges, buttons, nav, pagination, grids, or generic
spacing, prefer moving it into template/component DaisyUI classes and delete the CSS.

## Verification

Use `just test` as the canonical proof loop.
For visual changes, inspect current-build screenshots under `test-results/spot-checks/`
or the live Nginx-served pages.
Golden snapshots are a separate visual regression surface for approved layout baselines.

Do not claim a visual migration is correct from typecheck, build, or unit tests alone.
