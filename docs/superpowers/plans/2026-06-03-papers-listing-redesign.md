# Papers Listing Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current generic paper card usage with a dedicated papers data source and blog-like left-image paper listing that includes title, year, authors, abstract, arXiv and other links, tags, and publication status.

**Architecture:** Keep `collection` and the current generic card path for talks, notes, and expository documents. Add a separate `papers` component whose source is `content/databases/papers.toml`, whose Pandoc filter output hydrates a `PapersListing` React island, and whose React schema is distinct from the generic `AcademicCollection` payload. The old `PaperCard.tsx` becomes a generic `DocumentCard.tsx`; the new paper card owns only paper-specific display fields.

**Tech Stack:** Pandoc fenced div components, shared Lua component filter, TOML content databases, Zod runtime validation, React islands, Tailwind CSS 4, daisyUI 5 card/badge/button classes, Vitest, Playwright, `just test`.

---

## File Structure

- Create `content/databases/papers.toml`: one source of truth for research papers.
- Modify `content/pages/papers.md`: replace the generic `collection` component with a dedicated `papers` component.
- Modify `/home/dzack/.pandoc/filters/components.lua`: add `render_papers` and route `type="papers"` to `data-component="PapersListing"`.
- Modify `src/compile.cjs`: accept the new `papers` component type during AST validation.
- Create `src/components/PapersListing.tsx`: filter/search wrapper for paper rows.
- Create `src/components/cards/DocumentCard.tsx`: renamed generic card formerly called `PaperCard`.
- Replace `src/components/cards/PaperCard.tsx`: new paper-specific left-image card with abstract room.
- Modify `src/components/ContentGallery.tsx`: render `DocumentCard` for generic collections.
- Modify `src/components/ComponentMount.tsx`: add `PapersListing` payload schema and registry entry.
- Modify `content/CONTENT-GUIDE.md` and `docs/CONTENT-GUIDE.md`: document the separate paper source and the generic document-card source.
- Add or modify tests under `src/test/` and `tests/`: prove the real component declaration and rendered page boundary.

## Task 1: Add a Real Failing Test for the Dedicated Papers Component

**Files:**
- Modify: `src/test/build-pipeline.test.ts`
- Test: `src/test/build-pipeline.test.ts`

- [ ] **Step 1: Read the existing build-pipeline tests**

Run:

```bash
sed -n '1,260p' src/test/build-pipeline.test.ts
```

Expected: identify where component validation and compiled page output are currently asserted.

- [ ] **Step 2: Checkpoint the current test file**

Run:

```bash
git add src/test/build-pipeline.test.ts
```

Expected: no output.

- [ ] **Step 3: Add a failing test for the papers component**

Add this test near the existing component validation tests:

```ts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

it('renders the papers page through the dedicated PapersListing island', () => {
  const papersHtml = readFileSync(join(process.cwd(), '.generated/pages/papers.html'), 'utf8');

  expect(papersHtml).toContain('data-component="PapersListing"');
  expect(papersHtml).toContain('Compact moduli of Enriques surfaces');
  expect(papersHtml).toContain('2312.03638');
  expect(papersHtml).not.toContain('data-component="AcademicCollection"');
});
```

If the file already imports `readFileSync` or `join`, reuse the existing imports and add only missing names.

- [ ] **Step 4: Run the focused test and confirm it is red**

Run:

```bash
just _build-site
npx vitest --run --pool=threads src/test/build-pipeline.test.ts
```

Expected: FAIL because `.generated/pages/papers.html` still contains `AcademicCollection`, or because `PapersListing` is not emitted.

- [ ] **Step 5: Verify diff**

Run:

```bash
git diff -- src/test/build-pipeline.test.ts
```

Expected: only the new test and required imports changed.

## Task 2: Split Paper Data Out of the Generic Items Database

**Files:**
- Create: `content/databases/papers.toml`
- Modify: `content/databases/items.toml`
- Modify: `content/pages/papers.md`

- [ ] **Step 1: Read the current paper entry and page declaration**

Run:

```bash
/bin/yq --front-matter=extract '.' content/pages/papers.md
sed -n '1,60p' content/databases/items.toml
```

Expected: `content/pages/papers.md` uses `type="collection" source="databases/items.toml"` and `items.toml` contains the current paper entry.

- [ ] **Step 2: Checkpoint current content files**

Run:

```bash
git add content/pages/papers.md content/databases/items.toml
```

Expected: no output.

- [ ] **Step 3: Create `content/databases/papers.toml`**

Create the file with this exact shape:

```toml
[[papers]]
id = "compact-moduli-enriques-degree-2"
image = "/website/assets/images/covers/moduli_spaces.png"
title = "Compact moduli of Enriques surfaces with a numerical polarization of degree 2"
year = 2023
authors = ["Valery Alexeev", "Phil Engel", "D. Zack Garza", "Luca Schaffler"]
status = "Preprint"
abstract = "Constructs compact moduli spaces for Enriques surfaces with a numerical polarization of degree 2, in joint work with Valery Alexeev, Phil Engel, and Luca Schaffler."
tags = ["Algebraic Geometry", "Moduli Spaces", "Enriques Surfaces"]
arxiv = "2312.03638"

[[papers.links]]
label = "arXiv"
href = "https://arxiv.org/abs/2312.03638"

[[papers.links]]
label = "Slides"
href = "#"
```

- [ ] **Step 4: Remove the paper entry from `items.toml`**

Delete only the first `[[items]]` block whose title is `Compact moduli of Enriques surfaces with a numerical polarization of degree 2`.

Do not delete the `[[types]]` declaration yet if other generic filters still use the paper category; after removal, run the search in Step 7 to decide whether `paper` type remains referenced.

- [ ] **Step 5: Point `content/pages/papers.md` to the new component**

Replace:

```markdown
::: {.component type="collection" source="databases/items.toml" layout="grid" filter="category=paper" columns="2"}
:::
```

With:

```markdown
::: {.component type="papers" source="databases/papers.toml" filterable="true"}
:::
```

- [ ] **Step 6: Verify TOML parses**

Run:

```bash
node --input-type=module -e "import fs from 'node:fs'; import * as TOML from 'smol-toml'; for (const file of ['content/databases/items.toml','content/databases/papers.toml']) TOML.parse(fs.readFileSync(file,'utf8'));"
```

Expected: no output.

- [ ] **Step 7: Verify the old generic paper filter is gone from content pages**

Run:

```bash
npx -y @probelabs/probe search 'filter="category=paper" type="collection" papers.toml' content -o plain --max-results 20
```

Expected: `content/pages/papers.md` references `papers.toml`; no page references `filter="category=paper"`.

- [ ] **Step 8: Verify diff**

Run:

```bash
git diff -- content/pages/papers.md content/databases/items.toml content/databases/papers.toml
```

Expected: paper data moved to `papers.toml`, old mixed item entry deleted, page declaration changed.

## Task 3: Add the Pandoc Component Contract

**Files:**
- Modify: `/home/dzack/.pandoc/filters/components.lua`
- Modify: `src/compile.cjs`

- [ ] **Step 1: Read the existing collection renderer**

Run:

```bash
sed -n '1,120p' /home/dzack/.pandoc/filters/components.lua
sed -n '296,330p' src/compile.cjs
```

Expected: identify `render_collection`, `componentTypes`, and `Div(el)` routing.

- [ ] **Step 2: Checkpoint current files**

Run:

```bash
git add src/compile.cjs
```

Expected: no output. The shared `/home/dzack/.pandoc/filters/components.lua` is outside this repo; after reading it, edit it with the same checkpoint discipline available in that checkout if it is a git repo.

- [ ] **Step 3: Add `papers` to `src/compile.cjs` component validation**

Add `'papers'` to `componentTypes`:

```cjs
const componentTypes = new Set([
  'collection',
  'papers',
  'link-group',
  'gallery-grid',
  'blog-listing',
  'media-gallery',
  'timeline',
  'collapse',
  'teaching-timeline',
  'tweet',
]);
```

- [ ] **Step 4: Add `render_papers` to the Lua filter**

Insert after `render_collection`:

```lua
local function render_papers(el)
  local database = decode_json(database_path(el.attributes.source))
  local papers = database.papers or {}
  local filterable = el.attributes.filterable == "true"

  local data = {
    papers = papers,
    filterable = filterable,
  }

  local json = pandoc.json.encode(data)

  return pandoc.Div(
    { pandoc.RawBlock("html", "<!-- papers listing placeholder -->") },
    pandoc.Attr("", {}, {
      ["data-component"] = "PapersListing",
      ["data-json"] = json,
    })
  )
end
```

- [ ] **Step 5: Route `type="papers"` in `Div(el)`**

Add this branch immediately after the `collection` branch:

```lua
  elseif component_type == "papers" then
    return render_papers(el)
```

- [ ] **Step 6: Run the focused compile check**

Run:

```bash
BASE_URL="/website" node src/compile.cjs
```

Expected: compilation reaches React schema failure later or succeeds after later tasks; it must not fail with `unknown component type: papers`.

- [ ] **Step 7: Verify diffs**

Run:

```bash
git diff -- src/compile.cjs
git diff -- /home/dzack/.pandoc/filters/components.lua
```

Expected: only component type registration and `PapersListing` emission changed.

## Task 4: Rename the Old Paper Card to a Generic Document Card

**Files:**
- Create: `src/components/cards/DocumentCard.tsx`
- Modify: `src/components/cards/PaperCard.tsx`
- Modify: `src/components/ContentGallery.tsx`

- [ ] **Step 1: Read current generic card and collection component**

Run:

```bash
sed -n '1,220p' src/components/cards/PaperCard.tsx
sed -n '1,180p' src/components/ContentGallery.tsx
```

Expected: `PaperCard.tsx` is the generic image/title/description/tags/links card used by `ContentGallery`.

- [ ] **Step 2: Checkpoint current files**

Run:

```bash
git add src/components/cards/PaperCard.tsx src/components/ContentGallery.tsx
```

Expected: no output.

- [ ] **Step 3: Create `DocumentCard.tsx` from the old implementation**

Create:

```tsx
import { ExternalLink } from 'lucide-react';
import Tag from '@/components/Tag';

export interface DocumentCardProps {
  title: string;
  description: string;
  image: string;
  tags: string[];
  links: { label: string; href: string }[];
}

const DocumentCard = ({ title, description, image, tags, links }: DocumentCardProps) => (
  <div className="card bg-base-100 w-64 shadow-sm">
    <figure>
      <img src={image} alt={title} loading="lazy" />
    </figure>
    <div className="card-body">
      <h2 className="card-title">{title}</h2>
      <p>{description}</p>
      <div className="card-actions justify-start">
        {tags.map((tag) => (
          <Tag key={tag} label={tag} />
        ))}
      </div>
      <div className="card-actions justify-end">
        {links.map((link) => (
          <a
            key={link.label}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="link link-hover inline-flex items-center gap-1"
          >
            <ExternalLink className="w-3 h-3 shrink-0" />
            {link.label}
          </a>
        ))}
      </div>
    </div>
  </div>
);

export default DocumentCard;
```

- [ ] **Step 4: Update `ContentGallery.tsx` to use `DocumentCard`**

Replace the import and JSX usages:

```tsx
import DocumentCard from '@/components/cards/DocumentCard';
```

Render:

```tsx
<DocumentCard
  key={i}
  title={item.title}
  description={item.description}
  image={item.image}
  tags={item.tags}
  links={item.links}
/>
```

- [ ] **Step 5: Verify old generic collection still typechecks**

Run:

```bash
npx tsc --noEmit
```

Expected: FAIL until the new `PaperCard.tsx` replacement is added in Task 5, or PASS if imports are already consistent.

- [ ] **Step 6: Verify diff**

Run:

```bash
git diff -- src/components/cards/DocumentCard.tsx src/components/ContentGallery.tsx
```

Expected: generic collection cards now use `DocumentCard`.

## Task 5: Build the New Paper-Specific Card and Listing

**Files:**
- Modify: `src/components/cards/PaperCard.tsx`
- Create: `src/components/PapersListing.tsx`

- [ ] **Step 1: Checkpoint new card/listing files**

Run:

```bash
git add src/components/cards/PaperCard.tsx
```

Expected: no output.

- [ ] **Step 2: Replace `PaperCard.tsx` with the paper-specific row card**

Replace the file with:

```tsx
import { ExternalLink, FileText } from 'lucide-react';
import Tag from '@/components/Tag';

export interface PaperLink {
  label: string;
  href: string;
}

export interface Paper {
  id: string;
  title: string;
  year: number;
  authors: string[];
  status: string;
  abstract: string;
  image: string;
  tags: string[];
  arxiv?: string;
  links: PaperLink[];
}

interface PaperCardProps {
  paper: Paper;
}

const PaperCard = ({ paper }: PaperCardProps) => (
  <article className="card lg:card-side bg-base-100 shadow-sm hover:bg-base-200 transition-colors">
    <figure className="lg:w-36 shrink-0 bg-base-200">
      <img
        src={paper.image}
        alt={paper.title}
        loading="lazy"
        className="h-full w-full object-cover"
      />
    </figure>
    <div className="card-body gap-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>{paper.year}</span>
        <span className="badge badge-sm badge-outline badge-primary">{paper.status}</span>
      </div>
      <h2 className="card-title text-lg leading-snug">{paper.title}</h2>
      <p className="text-sm text-base-content/70">{paper.authors.join(', ')}</p>
      <p className="text-sm leading-relaxed text-base-content/80">{paper.abstract}</p>
      <div className="card-actions justify-start">
        {paper.arxiv && (
          <a
            href={`https://arxiv.org/abs/${paper.arxiv}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-sm"
          >
            <FileText className="h-3.5 w-3.5" />
            arXiv:{paper.arxiv}
          </a>
        )}
        {paper.links.map((link) => (
          <a
            key={`${paper.id}-${link.label}`}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline btn-sm"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {link.label}
          </a>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {paper.tags.map((tag) => (
          <Tag key={`${paper.id}-${tag}`} label={tag} />
        ))}
      </div>
    </div>
  </article>
);

export default PaperCard;
```

- [ ] **Step 3: Create `PapersListing.tsx`**

Create:

```tsx
import FilterControls from '@/components/FilterControls';
import PaperCard, { type Paper } from '@/components/cards/PaperCard';

export type { Paper };

interface PapersListingProps {
  papers: Paper[];
  filterable?: boolean;
}

const PapersListing = ({ papers, filterable = true }: PapersListingProps) => {
  const items = papers.map((paper) => ({
    ...paper,
    type: paper.status,
    date: `${paper.year}-01-01`,
    description: paper.abstract,
  }));

  return (
    <FilterControls
      items={items}
      filterable={filterable}
      searchable={true}
      typeLabel="Status"
      typeLayout="select"
      enableYearFilter={true}
    >
      {(filtered, filterKey) => {
        if (filtered.length === 0) {
          return (
            <p key={filterKey} className="text-sm text-muted-foreground">
              No papers match the current filters.
            </p>
          );
        }

        return (
          <div key={filterKey} className="not-prose grid grid-cols-1 gap-4 animate-fade-in">
            {filtered.map((paper) => (
              <PaperCard key={paper.id} paper={paper} />
            ))}
          </div>
        );
      }}
    </FilterControls>
  );
};

export default PapersListing;
```

- [ ] **Step 4: Run typecheck**

Run:

```bash
npx tsc --noEmit
```

Expected: FAIL until registry schema is added in Task 6, or PASS if all imports are complete.

- [ ] **Step 5: Verify diff**

Run:

```bash
git diff -- src/components/cards/PaperCard.tsx src/components/PapersListing.tsx
```

Expected: paper card is a left-image row with abstract, and `PapersListing` wraps it with real filters.

## Task 6: Wire the Papers Island Registry With Zod Validation

**Files:**
- Modify: `src/components/ComponentMount.tsx`

- [ ] **Step 1: Read current registry schemas**

Run:

```bash
sed -n '1,150p' src/components/ComponentMount.tsx
```

Expected: locate existing imports, schemas, and registry.

- [ ] **Step 2: Checkpoint current registry**

Run:

```bash
git add src/components/ComponentMount.tsx
```

Expected: no output.

- [ ] **Step 3: Import the new listing and type**

Add:

```tsx
import PapersListing, { type Paper } from '@/components/PapersListing';
```

- [ ] **Step 4: Add schemas**

Add after `collectionItemSchema`:

```tsx
const paperSchema = z.object({
  id: z.string(),
  title: z.string(),
  year: z.number(),
  authors: z.array(z.string()),
  status: z.string(),
  abstract: z.string(),
  image: z.string(),
  tags: z.array(z.string()),
  arxiv: z.string().optional(),
  links: z.array(z.object({ label: z.string(), href: z.string() })),
});
```

Add after `academicCollectionSchema`:

```tsx
const papersListingSchema = z.object({
  papers: z.array(paperSchema),
  filterable: z.boolean().optional(),
});
```

- [ ] **Step 5: Register `PapersListing`**

Add this registry branch after `AcademicCollection`:

```tsx
  PapersListing: (data: unknown) => {
    const props = papersListingSchema.parse(data);
    return (
      <PapersListing
        papers={props.papers as Paper[]}
        filterable={props.filterable}
      />
    );
  },
```

- [ ] **Step 6: Run typecheck**

Run:

```bash
npx tsc --noEmit
```

Expected: PASS.

- [ ] **Step 7: Verify diff**

Run:

```bash
git diff -- src/components/ComponentMount.tsx
```

Expected: only `PapersListing` import, schema, and registry entry changed.

## Task 7: Update Content Documentation Without Restating Dynamic Metadata

**Files:**
- Modify: `content/CONTENT-GUIDE.md`
- Modify: `docs/CONTENT-GUIDE.md`

- [ ] **Step 1: Read the current content guide sections**

Run:

```bash
sed -n '70,160p' content/CONTENT-GUIDE.md
```

Expected: locate `collection` and `Items (Papers, Talks, Notes)` wording.

- [ ] **Step 2: Checkpoint docs**

Run:

```bash
git add content/CONTENT-GUIDE.md docs/CONTENT-GUIDE.md
```

Expected: no output.

- [ ] **Step 3: Update quick reference**

Change the relevant rows to:

```markdown
| Add a paper | `content/databases/papers.toml` (add a `[[papers]]` block) |
| Add a talk, note, or expository document card | `content/databases/items.toml` (add an `[[items]]` block) |
```

- [ ] **Step 4: Update component type table**

Use:

```markdown
| `papers` | `papers.toml` | Research paper listing with title, year, authors, abstract, status, links, and tags |
| `collection` | `items.toml` | Generic document cards for talks, notes, and expository writing |
```

- [ ] **Step 5: Add a Papers section**

Add:

```markdown
## Papers

Research papers live in `content/databases/papers.toml`.
The Papers page uses:

```markdown
:::{.component type="papers" source="databases/papers.toml" filterable="true"}
:::
```

Each paper is a `[[papers]]` block with required fields:

| Field | Type |
| --- | --- |
| `id` | string |
| `title` | string |
| `year` | number |
| `authors` | string[] |
| `status` | string |
| `abstract` | string |
| `image` | URL/path |
| `tags` | string[] |
| `links` | array of `{ label, href }` |

Optional field:

| Field | Type |
| --- | --- |
| `arxiv` | string arXiv identifier |
```

- [ ] **Step 6: Rename the Items section heading and text**

Change `## Items (Papers, Talks, Notes)` to:

```markdown
## Generic Document Items (Talks, Notes, Expository)
```

Remove wording that says all academic papers live in `items.toml`.

- [ ] **Step 7: Mirror the doc update**

Run:

```bash
cp content/CONTENT-GUIDE.md docs/CONTENT-GUIDE.md
```

Expected: docs copy matches the content-owned guide.

- [ ] **Step 8: Run markdown formatter**

Run:

```bash
just ~/.pandoc/justfile format-markdown content/CONTENT-GUIDE.md docs/CONTENT-GUIDE.md
```

Expected: files format successfully.

- [ ] **Step 9: Verify semantic diff**

Run:

```bash
git diff -- content/CONTENT-GUIDE.md docs/CONTENT-GUIDE.md
```

Expected: papers are documented as separate; generic document cards remain documented.

## Task 8: Prove the Real Rendered Boundary

**Files:**
- Test: `src/test/build-pipeline.test.ts`
- Test: `tests/spot-checks.spec.ts`
- Generated: `test-results/spot-checks/papers-*.png`

- [ ] **Step 1: Run the canonical proof loop**

Run:

```bash
just test
```

Expected: PASS. This proves typecheck, compile, Vite build, Nginx sync, unit tests, browser tests, and spot-check screenshot generation.

- [ ] **Step 2: Inspect generated papers HTML**

Run:

```bash
npx -y @probelabs/probe search 'PapersListing AcademicCollection Compact moduli 2312.03638 abstract' .generated/pages/papers.html -o plain --max-results 20
```

Expected: `PapersListing` and paper content present; `AcademicCollection` absent.

- [ ] **Step 3: Inspect browser-rendered current screenshots**

Run:

```bash
tree test-results/spot-checks
```

Open and inspect the current papers screenshots under `test-results/spot-checks/`.

Expected: papers page shows option A style: left image, title, year, authors, status, abstract, arXiv/other links, and tags.

- [ ] **Step 4: Verify no raw block HTML was injected into Markdown**

Run:

```bash
node --input-type=module <<'EOF'
import fs from 'node:fs';
import path from 'node:path';
const files = ['content/pages/papers.md'];
const rawBlockHtml = /<(div|ul|li|section|article|header|footer|nav|aside|span|p|img|a)\b/i;
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  if (rawBlockHtml.test(text)) throw new Error(`${file}: raw block HTML found`);
}
EOF
```

Expected: no output.

- [ ] **Step 5: Verify no hardcoded local paths were added**

Run:

```bash
node --input-type=module <<'EOF'
import fs from 'node:fs';
const files = [
  'src/components/PapersListing.tsx',
  'src/components/cards/PaperCard.tsx',
  'src/components/cards/DocumentCard.tsx',
  'src/components/ComponentMount.tsx',
  'src/components/ContentGallery.tsx',
  'src/compile.cjs',
];
for (const file of files) {
  if (fs.readFileSync(file, 'utf8').includes('/home/dzack')) {
    throw new Error(`${file}: hardcoded local path`);
  }
}
EOF
```

Expected: no output.

- [ ] **Step 6: Verify final diff scope**

Run:

```bash
git diff --stat
git diff -- .gitignore content/pages/papers.md content/databases/items.toml content/databases/papers.toml src/compile.cjs src/components/ContentGallery.tsx src/components/ComponentMount.tsx src/components/PapersListing.tsx src/components/cards/PaperCard.tsx src/components/cards/DocumentCard.tsx content/CONTENT-GUIDE.md docs/CONTENT-GUIDE.md
```

Expected: only files in this plan changed, plus the required shared Lua filter diff outside the repo.

## Self-Review

- Spec coverage: option A is implemented by the new `PaperCard`; abstract room is the dedicated abstract paragraph; separate data source is `papers.toml`; old card becomes `DocumentCard`.
- Placeholder scan: no placeholder tasks are left; every edit step names exact files and concrete code.
- Type consistency: `Paper`, `PaperLink`, `PapersListing`, `papersListingSchema`, and `data-component="PapersListing"` use the same names across tasks.
- Scope check: this is one subsystem: paper listing/data separation. It does not complete unrelated DaisyUI cleanup.
