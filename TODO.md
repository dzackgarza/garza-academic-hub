# Project Roadmap & TODO

## Completed Tasks
- [x] **Revert Incorrect Component Deletion**: Restored 41 erroneously deleted UI primitives under `src/components/ui/` and reinstalled all workspace dependencies.
- [x] **SPA Routing Eviction**:
  - Removed `react-router-dom` from `src/App.tsx` and `src/pages/CompiledPage.tsx` to use native pathname routing.
  - Purged dead compatibility files (`src/components/NavLink.tsx`, `src/pages/NotFound.tsx`).
  - Updated unit tests to mock `window.location` globally.
- [x] **Profile Card Spacing Bugfix**:
  - Added `items-start` to the main grid layout in `site-template.html` to align grid columns to the top and prevent vertical stretching of the LHS sidebar.
  - Restored `.academic-profile-card` and `.sidebar` class names to the `<aside>` wrapper to guarantee E2E test locator compatibility.
  - Added E2E spacing integration test (`tests/profile-spacing.spec.ts`) confirming no overlap and correct stacking.
- [x] **Visual Test Isolation**:
  - Excluded `screenshots.spec.ts` from default Playwright test runs by introducing `testIgnore` based on `process.env.RUN_VISUAL` in `playwright.config.ts`.
  - Added explicit, optional `test-visual` and `update-visual` recipes to the `justfile`.

## Active Tasks: DaisyUI Migration & Styling Minimization

### Custom Carousel Slop
- [ ] **Replace embla carousel with daisyUI native**: `src/components/ui/carousel.tsx` (224 lines) + `PaginatedScroller.tsx` (111 lines) + `CardScroller.tsx` (27 lines) collectively bypass daisyUI's built-in `carousel` component (pure CSS scroll-snap, no JS). The `embla-carousel-react` dependency can be dropped. Grid pagination (columns × rows into pages) and dot navigation are the only custom behavior needed — these can be expressed as Tailwind utilities wrapping the daisyUI `carousel`/`carousel-item` primitives.

### Phase 2 & 4: Replace Component Visual Classes
- [ ] **Badges Migration**:
  - Replace legacy `.meta-badge`, `.tag-badge`, `.category-badge` in `site-template.html` with DaisyUI `badge badge-sm badge-secondary` and `badge-outline`.
  - Replace tag/category pills inside `src/components/AppCard.tsx` and `src/components/FilterControls.tsx` with DaisyUI native badges.
- [ ] **Pager Migration**:
  - Refactor prev/next pagination links (`.pagination--pager` and `.post-nav`) in `site-template.html` and React page lists to use DaisyUI `<div class="join grid grid-cols-2">` and `<a class="join-item btn btn-outline btn-sm">`.
- [ ] **Related Grid Migration**:
  - Refactor `.grid__wrapper` and `.grid__item` in the template to standard Tailwind responsive grids (`grid grid-cols-2 md:grid-cols-4 gap-4`) and DaisyUI cards.

### Phase 5: Purge App-Owned CSS
- [ ] **academic-content.css Cleanup**:
  - Delete all custom layout and visual style declarations from `src/styles/academic-content.css` (lines 93–336), keeping only Pandoc prose overrides, figure/TikZ alignments, and custom callouts.
