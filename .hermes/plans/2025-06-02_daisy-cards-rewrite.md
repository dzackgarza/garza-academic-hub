# Plan: Ground-Up daisyUI Card System Rewrite

## Goal

Replace the entire bespoke card/gallery system with pure daisyUI `card` components and daisyUI galleries. Delete all owned card layout CSS, unused shadcn card primitives, and wrapper components that exist only to pass through props.

## Current State

- `AppCard.tsx` — 271 lines of bespoke card construction using raw Tailwind (`card-body p-4 flex flex-col gap-2.5 ...`), reimplements daisyUI's own card parts
- `AcademicCard.tsx` — pointless 18-line passthrough to `AppCard`
- `YouTubeCard.tsx` — 13-line passthrough to `AppCard`
- `src/components/ui/card.tsx` — shadcn card primitives, unused by any component
- `CardGrid.tsx` — grid wrapper around AcademicCard
- `CardScroller.tsx` — scroller wrapper around AcademicCard
- `AcademicCollection.tsx` — orchestrates FilterControls + CardGrid/CardScroller
- `GalleryGrid.tsx` — separate grid for image/video cards with hardcoded grid classes

## Target Architecture

A single card file per content type, each using daisyUI `card` semantics directly:

```
src/components/cards/
  BlogCard.tsx       — card with title, excerpt, categories, tags, read time
  PaperCard.tsx      — card with title, subtitle, description, icon, links, tags
  MediaCard.tsx      — card for image/video thumbnails (replaces both image+video variants)
```

A single `ContentGallery` component that takes a list of items, renders them in a grid or scroller, filtered through `FilterControls`:

```
src/components/
  ContentGallery.tsx — daisy gallery populated with cards, filterable
```

## What Gets Deleted

1. `src/components/AppCard.tsx` — replace with content-type-specific daisyUI cards
2. `src/components/AcademicCard.tsx` — replace with PaperCard
3. `src/components/YouTubeCard.tsx` — replace with MediaCard
4. `src/components/CardGrid.tsx` — daisy galleries handle layout
5. `src/components/CardScroller.tsx` — daisy carousel handles pagination
6. `src/components/GalleryGrid.tsx` — ContentGallery handles this
7. `src/components/AcademicCollection.tsx` — ContentGallery handles this
8. `src/components/ui/card.tsx` — dead shadcn code

## What Stays

- `FilterControls.tsx` — unchanged, already generic
- `PaginatedScroller.tsx` — unchanged, generic pagination engine
- `BlogListing.tsx` — updated to use BlogCard directly
- `MediaGallery.tsx` — updated to use MediaCard directly

## Step-by-Step

1. **Write `PaperCard.tsx`** — daisyUI card with `card`, `card-body`, `card-title`, icon slot, description, tags, links footer. Replaces AcademicCard.

2. **Write `BlogCard.tsx`** — daisyUI card with title (as link), excerpt, categories, read time, tags. Replaces AppCard blog variant.

3. **Write `MediaCard.tsx`** — daisyUI card with `image-full` modifier, overlay caption, play button for videos. Replaces both AppCard image/video variants.

4. **Update `BlogListing.tsx`** to import `BlogCard` directly.

5. **Update `MediaGallery.tsx`** to import `MediaCard` directly.

6. **Delete** `AppCard.tsx`, `AcademicCard.tsx`, `YouTubeCard.tsx`, `CardGrid.tsx`, `CardScroller.tsx`, `GalleryGrid.tsx`, `AcademicCollection.tsx`, `src/components/ui/card.tsx`.

7. **Update all imports** in remaining files, tests, and the ComponentMount island registry.

8. **Verify** with `just test` (build + unit + Playwright + spot-checks).

## Files Changed

- New: `src/components/cards/PaperCard.tsx`
- New: `src/components/cards/BlogCard.tsx`
- New: `src/components/cards/MediaCard.tsx`
- Modified: `src/components/BlogListing.tsx`
- Modified: `src/components/MediaGallery.tsx`
- Modified: `src/components/ComponentMount.tsx` (island registry import updates)
- Deleted: `src/components/AppCard.tsx`, `AcademicCard.tsx`, `YouTubeCard.tsx`, `CardGrid.tsx`, `CardScroller.tsx`, `GalleryGrid.tsx`, `AcademicCollection.tsx`, `src/components/ui/card.tsx`
- Modified: `src/components/AcademicCollection.test.tsx` → rewrite or delete (tests CardGrid)
- Modified: `src/components/PaginatedScroller.test.tsx` → update if imports change

## Risks

- `ConfigMount.tsx` island registry maps `data-component` names to React components. These names appear in Pandoc-generated HTML. Must coordinate with the Lua filter that generates `data-component` attributes if any names change.
- `CardGrid` and `CardScroller` are imported by `AcademicCollection` and `GalleryGrid` — those all get deleted, so no cascading import issues.
- Test files test the components being deleted — tests must be rewritten or deleted.

## Validation

`just test` runs: tsc → compile → vite build → deploy to Nginx → vitest unit tests → Playwright browser tests → spot-check screenshots.
