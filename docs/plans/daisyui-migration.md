# DaisyUI Migration Plan

## Why DaisyUI, Not Bootstrap

The site runs Tailwind 3.4.17 with shadcn/ui and a Pandoc template layer that emits static HTML with CSS classes. Bootstrap would require evicting the entire Tailwind stack (config, PostCSS, all utility classes, all component classes, the CSS variable theme system). DaisyUI is a Tailwind plugin — it adds component classes (`card`, `navbar`, `badge`, `btn`, `menu`, etc.) that compile through the existing Tailwind build. No stack eviction. No parallel CSS frameworks. The Pandoc template already emits class-based HTML; it just needs better class names.

## Inventory of What Gets Replaced

### Hand-rolled CSS (384 lines in `academic-content.css`)

These are all ownership-inverted — the site is hand-building what a framework should own.

| Current class | What it does | DaisyUI replacement | Lines |
|---|---|---|---|
| `.academic-site-shell` | Page wrapper | `min-h-screen bg-base-100` (DaisyUI base) | 3–5 |
| `.academic-site-nav` | Sticky nav bar | `navbar bg-base-100 sticky top-0 z-10` | 6–8 |
| `.academic-site-brand` | Nav brand link | `navbar-start` or `btn btn-ghost text-lg` | 9–11 |
| `.academic-site-nav-links` | Nav link group | `navbar-center`/`navbar-end` + `menu menu-horizontal` | 12–17 |
| `.academic-site-main` | 2-col grid (sidebar+content) | `grid md:grid-cols-[16rem_minmax(0,1fr)]` stays (or use `drawer` for mobile) | 18–20 |
| `.academic-profile-card` | Sidebar profile card | `card card-border bg-base-100` | 21–23 |
| Profile sticky behavior | `@media (min-width: 1024px) { sticky }` | `lg:sticky lg:top-20 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto` | 25–32 |
| `.academic-profile-avatar` | Avatar circle | `avatar placeholder` or `avatar online` | 33–35 |
| `.academic-site-footer` | Page footer | `footer footer-center` | 48–50 |
| `.academic-page-content h1–h4` | Prose headings | Handled by `@tailwindcss/typography` + DaisyUI `prose` | 51–64 |
| `.post-layout-grid` | Blog 2-col (content+TOC) | Same grid as `.academic-site-main`, stays | 99–130 |
| `.post-tags`, `.meta-badge`, `.tag-badge`, `.category-badge` | Tag/category pills | `badge badge-sm badge-secondary` / `badge badge-outline` | 139–248 |
| `.toc-card` | Table of contents sidebar | `card card-border bg-base-100` + `menu` for links | 158–177 |
| `.pagination--pager` | Prev/next links | `btn btn-outline btn-sm join-item` in `join` group | 268–294 |
| `.grid__wrapper` | Related posts grid | `grid grid-cols-2 md:grid-cols-4 gap-4` (Tailwind, already correct) | 321–339 |

Total: ~250 of 384 lines replaceable. Remaining ~134 lines are custom prose/Pandoc integration styles (`callout`, figure formatting, TikZ) that stay.

### Pandoc Template (`content/templates/site-template.html`)

Current template emits hand-rolled classes. These map 1:1:

```
academic-site-shell    → min-h-screen (DaisyUI theme handles bg/text)
academic-site-nav      → navbar bg-base-100 shadow-sm
academic-site-brand    → btn btn-ghost text-lg font-semibold no-underline
academic-site-nav-links → navbar-end menu menu-horizontal px-1
academic-profile-card  → card card-border bg-base-100 p-5
academic-profile-avatar → avatar placeholder (or avatar with img)
academic-site-footer    → footer footer-center p-4 text-base-content/60 text-sm
toc-card                → card card-border bg-base-100 p-5
academic-page-content   → prose max-w-none (Tailwind typography)
post-content            → prose prose-lg max-w-none (Tailwind typography)
meta-badge tag-badge    → badge badge-sm
meta-badge category-badge → badge badge-sm badge-primary badge-outline
```

### React Components (1,565 lines total)

| Component | Lines | What it does | DaisyUI replacement | Remaining React logic |
|---|---|---|---|---|
| `AppCard.tsx` | 255 | Card rendering for academic/blog/media items | `card card-border card-sm` with `card-body`, `card-title`, `card-actions` | Variant logic, icon mapping, link rendering, thumbnail extraction — stays as React island |
| `AcademicCard.tsx` | 18 | Thin wrapper around AppCard | Same | Delegates entirely |
| `CardGrid.tsx` | 17 | Grid layout wrapper | `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4` (Tailwind, but from grid-cols bugclass to properly responsive) | Column prop logic stays |
| `CardScroller.tsx` | 27 | Grid variant selector | Same as CardGrid | Column prop logic stays |
| `PaginatedScroller.tsx` | 111 | Pagination + grid rendering | `btn-group` / DaisyUI `join` for page buttons; grid stays | Page state, per-page logic, URL sync — stays as React island |
| `FilterControls.tsx` | 576 | Full filter UI (search, tabs, tags, chips) | `input input-bordered` for search, `tab` / `menu` for type selector, `badge` for chips, `btn btn-sm` for actions, `dropdown` for tag popover | All filter logic (search, state, URL sync) — stays as React island. Only the visual classes change. |
| `BlogListing.tsx` | 98 | Organizes filter + card grid | `section` + `section-heading` wrapper | Composition logic stays |
| `GalleryGrid.tsx` | 56 | Media gallery grid | `grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3` | Island hydration stays |
| `MediaGallery.tsx` | 137 | Gallery + lightbox | `card card-border card-compact` for thumbnails; `modal` for lightbox | Lightbox state, page logic — stays |
| `ComponentMount.tsx` | 179 | Island hydration engine | Unchanged | This is the runtime, not a visual component |
| `SectionHeading.tsx` | 20 | Section header | `text-2xl font-semibold mb-4` (stays Tailwind) | Minimal, stays as-is |

### shadcn/ui Components: Keep vs Delete

**Keep (13 currently imported, but some replaceable):**

| shadcn file | Used by | DaisyUI replaces? |
|---|---|---|
| `card.tsx` / `card-content.tsx` | AppCard | **Yes** → `card` / `card-body` |
| `badge.tsx` | FilterControls, AppCard | **Yes** → `badge` |
| `button.tsx` | FilterControls, MediaGallery | **Yes** → `btn` |
| `popover.tsx` | FilterControls tag filter | **No** — keep (interactive dropdown) |
| `scroll-area.tsx` | FilterControls tag list | **No** — keep (scrollable list) |
| `select.tsx` | FilterControls year/type selector | **Yes** → `select` |
| `dialog.tsx` | MediaGallery lightbox | **Yes** → `modal` (but modal needs JS, so keep for island) |
| `carousel.tsx` | PaginatedScroller | **Partial** — DaisyUI has `carousel` but React state stays |
| `sonner.tsx` / `toast.tsx` / `toaster.tsx` | Toast notifications | **No** — keep (interactive) |
| `tooltip.tsx` | App | **No** — keep (interactive) |

**Delete (35 unused shadcn files):**
accordion, alert, alert-dialog, aspect-ratio, avatar, breadcrumb, calendar, chart, checkbox, collapsible, command, context-menu, drawer, dropdown-menu, form, hover-card, input, input-otp, label, menubar, navigation-menu, pagination, progress, radio-group, resizable, separator, sheet, sidebar, skeleton, slider, switch, table, tabs, textarea, toggle, toggle-group, use-toast.ts

### Unused npm Dependencies to Remove

```
@radix-ui/react-accordion
@radix-ui/react-alert-dialog
@radix-ui/react-aspect-ratio
@radix-ui/react-avatar
@radix-ui/react-checkbox
@radix-ui/react-collapsible
@radix-ui/react-context-menu
@radix-ui/react-dialog          (keep if modal stays, check)
@radix-ui/react-dropdown-menu
@radix-ui/react-hover-card
@radix-ui/react-label
@radix-ui/react-menubar
@radix-ui/react-navigation-menu
@radix-ui/react-progress
@radix-ui/react-radio-group
@radix-ui/react-separator
@radix-ui/react-slider
@radix-ui/react-switch
@radix-ui/react-tabs
@radix-ui/react-toggle
@radix-ui/react-toggle-group
cmdk
date-fns
embla-carousel-react          (keep if carousel island stays)
input-otp
react-day-picker
react-hook-form
react-resizable-panels
recharts
vaul
```

## Migration Steps

### Phase 0: Prerequisites (no visual changes)

1. **Install DaisyUI v4 (Tailwind v3 compatible).**
   ```bash
   bun add -D daisyui@4
   ```
   Add to `tailwind.config.ts`:
   ```ts
   plugins: [
     require('daisyui'),
     require('tailwindcss-animate'),
     require('@tailwindcss/typography'),
   ],
   ```
   DaisyUI v4 (the one that works with Tailwind v3) uses the `plugins` array — same slot as the existing plugins. No config eviction.

2. **Set DaisyUI theme to match existing colors.** The existing `src/index.css` defines CSS variables (`--background`, `--primary`, etc.) using HSL values. DaisyUI uses its own theme variables (`--base-100`, `--primary`, etc.). Map:
   ```ts
   daisyui: {
     themes: [{
       academic: {
         'primary': '210 60% 35%',      // from --primary
         'primary-content': '0 0% 100%',  // from --primary-foreground
         'secondary': '210 20% 96%',
         'secondary-content': '210 11% 15%',
         'accent': '210 20% 93%',
         'accent-content': '210 11% 15%',
         'neutral': '210 11% 15%',
         'neutral-content': '210 20% 90%',
         'base-100': '0 0% 100%',
         'base-200': '210 20% 96%',
         'base-300': '210 15% 89%',
         'base-content': '210 11% 15%',
         'info': '210 60% 35%',
         'success': '142 70% 45%',
         'warning': '40 90% 50%',
         'error': '0 84% 60%',
         '--radius-box': '0.375rem',
       },
     }],
   },
   ```
   This preserves the current visual identity. No theme drift.

3. **Commit checkpoint.** No visual changes yet — just added dependency and theme config.

### Phase 1: Replace Pandoc template classes (static layer)

This is the highest-impact change because it fixes the mobile layout at the root, in the template layer that Pandoc controls.

**File:** `content/templates/site-template.html`

Replace:
```html
<nav class="academic-site-nav" aria-label="Main navigation">
  <a class="academic-site-brand" href="$site.base$/">$site.profile.name$</a>
  <div class="academic-site-nav-links">
```
With:
```html
<nav class="navbar bg-base-100 shadow-sm sticky top-0 z-10" aria-label="Main navigation">
  <div class="navbar-start">
    <a class="btn btn-ghost text-lg" href="$site.base$/">$site.profile.name$</a>
  </div>
  <div class="navbar-center hidden lg:flex">
```

Replace profile card:
```html
<aside class="academic-profile-card" aria-label="Profile">
```
With:
```html
<aside class="card card-border bg-base-100 lg:sticky lg:top-20 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto" aria-label="Profile">
```

Replace footer:
```html
<footer class="academic-site-footer">
```
With:
```html
<footer class="footer footer-center p-4 text-base-content/60 text-sm">
```

Replace `post-metadata` badges:
```html
<a href="$site.base$/blog?tag=$tags$" class="meta-badge tag-badge">#$tags$</a>
```
With:
```html
<a href="$site.base$/blog?tag=$tags$" class="badge badge-sm badge-secondary">#​$tags$</a>
```

**After template changes**, delete the corresponding `@apply` rules from `academic-content.css`. Any remaining rules (prose typography, callout, figure, tikz) stay.

**Commit.** Test: `just compile && just build && just sync-nginx`. Verify mobile layout breaks are now gone (navbar collapses, cards stack).

### Phase 2: Replace React island visual classes (interactive layer)

**AppCard.tsx:**
- Replace `Card`/`CardContent` imports from shadcn with DaisyUI `card`/`card-body` class composition
- Replace `<Card className={cn(baseCardClass, className)}>` with `<div className={cn("card card-border card-sm bg-base-100 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col h-full", className)}>`
- Replace `<CardContent className="p-4 flex flex-col gap-2.5...">` with `<div className="card-body p-4 flex flex-col gap-2.5...">`
- Replace tag badges with `<span className="badge badge-sm">#{tag}</span>`
- Replace category badges with `<span className="badge badge-sm badge-outline">{c}</span>`

**FilterControls.tsx:**
- Replace shadcn `Button` with `<button className="btn btn-sm btn-outline">`
- Replace shadcn `Badge` with `<span className="badge badge-sm">`
- Replace shadcn `Select` with DaisyUI `<select className="select select-bordered select-sm">` or keep Radix `Select` if the dropdown behavior is needed (interactive islands can keep Radix)
- Replace tab pills: `<div className="inline-flex items-center gap-1 rounded-md border bg-muted/40 p-1">` → `<div role="tablist" className="tabs tabs-boxed">` with `<button role="tab" className={cn("tab", isActive && "tab-active")}>`
- Keep `Popover` + `ScrollArea` from Radix for the tag filter dropdown (interactive popup that DaisyUI `dropdown` doesn't handle the same way)

**BlogListing.tsx:**
- Replace empty-state card: `<div className="rounded-xl border border-dashed p-12 text-center text-muted-foreground...">` → `<div className="card card-border card-dash bg-base-100 text-center...">`

**PaginationScroller.tsx:**
- Keep Embla carousel for now (it's an interactive component inside an island)
- Replace page number buttons with `<button className={cn("join-item btn btn-sm", isActive && "btn-active")}>`

**Commit after each component.** Test with `just test`.

### Phase 3: Delete unused shadcn components and npm deps

Delete the 35 unused shadcn files from `src/components/ui/`:
```
rm src/components/ui/{accordion,alert,alert-dialog,aspect-ratio,avatar,breadcrumb,calendar,chart,checkbox,collapsible,command,context-menu,drawer,dropdown-menu,form,hover-card,input,input-otp,label,menubar,navigation-menu,pagination,progress,radio-group,resizable,separator,sheet,sidebar,skeleton,slider,switch,table,tabs,textarea,toggle,toggle-group}.tsx
```

Also delete `src/hooks/use-toast.ts` and the unused `src/components/ui/use-toast.ts`.

Remove unused npm packages:
```bash
bun remove @radix-ui/react-{accordion,alert-dialog,aspect-ratio,avatar,checkbox,collapsible,context-menu,dropdown-menu,hover-card,label,menubar,navigation-menu,progress,radio-group,separator,slider,switch,tabs,toggle,toggle-group} cmdk date-fns input-otp react-day-picker react-hook-form react-resizable-panels recharts vaul
```

Keep: `@radix-ui/react-{dialog,popover,scroll-area,tooltip,slot}` (used by remaining interactive islands) and `embla-carousel-react` (used by PaginatedScroller).

**Commit.** Run `just test` — the suite should still pass since deleted components were never imported by active code.

### Phase 4: Replace remaining shadcn components that DaisyUI covers

After confirming everything works with the hybrid state, replace the remaining shadcn components that have DaisyUI equivalents:

- `card.tsx` → DaisyUI `card`/`card-body`/`card-title`/`card-actions` classes
- `badge.tsx` → DaisyUI `badge` classes
- `button.tsx` → DaisyUI `btn` classes
- `select.tsx` → DaisyUI `select` (or keep Radix for complex dropdowns)

Then delete those shadcn files too.

### Phase 5: Clean up `academic-content.css`

After all class replacements are done, the CSS file should be reduced to:

- Pandoc-specific prose overrides (figure centering, TikZ alignment)
- `callout` styling
- `post-date`, `post-nav-wrapper` if not converted
- Any site-identity overrides on DaisyUI defaults

Delete every `@apply` rule that has been replaced by a DaisyUI class in the template or components.

## What Stays Unchanged

- **Tailwind v3** — stays. DaisyUI is a plugin, not a replacement.
- **`@tailwindcss/typography`** — stays. Prose styling via `prose` class.
- **`tailwindcss-animate`** — stays for island animations.
- **Radix primitives for interactive islands** — `Popover`, `ScrollArea`, `Tooltip`, `Dialog` stay. These handle DOM behavior (portal, focus trap, scroll virtualization) that CSS-only components can't.
- **ComponentMount.tsx** — stays. Island hydration engine is app logic, not layout.
- **Compile pipeline** (`src/compile.cjs`) — stays. No changes to manifest, route generation, or island data.
- **Pandoc filters and templates** (other than class names) — stay.
- **Tests** — `just test` must pass after each phase. Visual regression tests may need baseline updates for the new framework classes.

## Dependencies After Migration

### Added
- `daisyui@4` (Tailwind plugin, ~30KB CSS purged)

### Removed
- 28+ unused `@radix-ui/*` packages
- `cmdk`, `date-fns`, `input-otp`, `react-day-picker`, `react-hook-form`, `react-resizable-panels`, `recharts`, `vaul`
- 35 unused `src/components/ui/*.tsx` files
- `class-variance-authority` (only used by shadcn components being deleted)
- ~250 lines of `academic-content.css` hand-rolled layout

### Kept
- All currently used Radix primitives (`dialog`, `popover`, `scroll-area`, `tooltip`, `slot`)
- `embla-carousel-react` (interactive carousel island)
- `lucide-react` (icons)
- `zod`, `smol-toml` (data validation, TOML parsing)
- `tailwind-merge`, `clsx` (class composition utilities)
- `@tanstack/react-query` (if actually used — check)
- `sonner` (toast notifications)