---
title: Papers Listing Boundary
status: active
tags: [papers, content-boundary, pandoc, react-islands, agent-guidance]
---

# Papers Listing Boundary

Use this when changing the Papers page, research-paper metadata, generic document cards,
or the Pandoc component contract for content listings.

## Source Of Truth

Research papers have a dedicated content source:

- `content/.meta/databases/papers.toml`

Generic talks, notes, and expository document cards use the generic item source:

- `content/.meta/databases/items.toml`

Do not put research papers back into the generic items collection.
Do not drive the Papers page through a generic `collection` filtered by paper category.

## Component Boundary

The Papers page should use a dedicated Pandoc component that hydrates a dedicated React
island:

```markdown
:::{.component type="papers" source="databases/papers.toml" filterable="true"}
:::
```

The component contract is:

- Pandoc/Lua emits `data-component="PapersListing"`.
- `src/compile.cjs` recognizes `papers` as an allowed component type.
- `src/components/ComponentMount.tsx` validates the payload with a strict schema.
- `src/components/PapersListing.tsx` owns filtering/search composition.
- `src/components/cards/PaperCard.tsx` owns paper-specific display.
- Generic document cards stay separate from paper-specific cards.

## Display Direction

Use the blog-like left-image research row for papers.
It should leave room for:

- title
- year
- authors
- publication status
- abstract
- arXiv and other links
- tags

The older generic paper card should be treated as a normal document card for talks,
notes, and expository documents, not as the research paper display.

## Testing

Tests should prove the real boundary:

- the generated Papers HTML contains `data-component="PapersListing"`
- the generated Papers HTML does not use `AcademicCollection`
- real paper content from `papers.toml` reaches the generated output
- the browser-rendered Papers page displays the paper row through the Nginx-served site
- malformed paper metadata fails compile through the real compiler path

Do not satisfy this boundary with source-code string tests alone.
Prefer compile output plus browser-rendered assertions against the canonical `just test`
pipeline.
