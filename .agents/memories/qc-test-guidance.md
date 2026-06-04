---
title: QC Test Guidance
status: active
tags: [qc, tests, visual-verification, agent-guidance]
---
# QC Test Guidance

Use this when reviewing, editing, or explaining the test/QC/hygiene surface for this repo.

## Screenshots and Visual Artifacts

`tests/spot-checks.spec.ts` is a build artifact generator, not a correctness test. It exists to write current-build screenshots into `test-results/spot-checks/` for human inspection after the site is built and deployed through the canonical `just test` path.

Do not criticize the spot-check generator for lacking assertions. Do not add assertions to it just to make it look like a conventional test. Do not report "screenshot generator has no assertions" as slop.

The visual model is:

- Current-build spot-checks are artifacts for user inspection during development.
- Golden snapshots are the assertive visual regression mechanism.
- Golden comparisons are for intentional baseline checks, such as visual version bumps or manually approved layout freezes.
- During active development, the site's visuals can change massively; asserting against current-build screenshots would be fake stability and would fight the point of the artifact gallery.

Correct review language:

- "The spot-check gallery was generated and should be inspected by the user."
- "Golden visual regression checks were or were not run."
- "The current-build screenshot artifact exists; no visual correctness claim follows unless a human or approved golden comparison inspected it."

Banned review language:

- "The spot-check screenshot test is slop because it has no assertions."
- "The screenshot generator should fail when visuals change during development."
- "Generated screenshots prove the layout is correct."
- "Golden snapshots and spot-check artifacts are the same proof surface."

## Warnings vs Hard Failures

Warnings are valid when they expose human-owned judgment points, not machine-owned correctness failures.

Use a hard failure when the system can objectively determine correctness and an agent can fix the issue without making a user decision. Examples: malformed frontmatter, missing required metadata, broken generated routes, invalid image files, unresolved internal links, parser failures, schema violations, or generated artifacts missing from the contract surface.

Use a warning when the system can detect an unresolved editorial or content decision, but the correct resolution requires user taste, scholarly judgment, source selection, or content ownership. Placeholder cover images are the concrete example in this repo: the checker can detect `/website/assets/images/covers/under_construction.png`, but it cannot know which real image should replace it. Making that warning block `just test` would incentivize agents to pick arbitrary images merely to silence QC, corrupting content.

Flag warning-only behavior as slop only when the warning describes an objectively checkable repository invariant while the gate still reports the invariant as passed. Do not flag warnings that preserve user decision boundaries.

## Real Test and QC Slop Patterns

Flag these patterns in this repo's QC/tests:

- Browser readiness based on `networkidle` for pages with embeds or long-lived activity. Use page-owned readiness signals such as visible content selectors, hydration completion, or `MathJax.startup.promise`.
- Warning-only hygiene checks for machine-owned invariants that print a concern but still allow a global pass message. If the condition is objectively checkable and agent-fixable, make it fail; if it is a user-owned decision boundary, keep it advisory and do not present the warning as proof of correctness.
- Regex or ad hoc string scans over semantic formats when Pandoc output, the generated manifest, parsed frontmatter, or browser-rendered pages are the real contract.
- Catch-and-ignore branches in QC. If parsing, decoding, or resolving fails, the check should fail loudly with the file/path that caused it.
- Tests that assert public menu shape or implementation inventory instead of behavior owned by the repo.
- Tests that only prove nonempty content, truthiness, or string presence when a stronger content-owned or browser-rendered oracle exists.
- Tests that use arbitrary sleeps where page-owned readiness is available.
- Dead ad hoc scripts that hardcode ports or URLs outside the canonical `TEST_URL` and `just test` flow.

## Verification Rule

When answering "what is the QC status", use the canonical `just test` gate and report which phase failed or passed. Separate these surfaces explicitly:

- compile/typecheck/build/deploy status
- hygiene subgate status
- unit test status
- browser test status
- generated current-build screenshot artifact status
- golden visual regression status

Never collapse generated artifacts, human inspection, browser assertions, and golden comparisons into a single generic phrase like "visual tests passed."
