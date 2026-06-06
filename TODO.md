# TODO

All previously identified items are resolved in this session:

1. Replaced bespoke `readPandocDocumentAsync` with `pandoc-ts` library (`0288dd43`)
2. Added `which pandoc` startup invariant, refactored classification logic to never delete non-pages, removed redundant try/catch blocks, removed content-hygiene from compiler (`7ef03da2`)
3. Fixed 10 react-hooks/rules-of-hooks violations in `FilterControls.tsx` by hoisting hooks above the early return (`08552b43`)
