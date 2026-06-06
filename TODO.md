# TODO

## High Priority

- **`src/compile.cjs:320-323` (`readPandocDocumentAsync`)**: Replace with an actual pandoc JS library dependency. This function is a bespoke attempt at what a pandoc library already provides (subprocess management, JSON output parsing, error handling). The hand-rolled wrapper owns none of the edge cases a real library would handle.

- **`src/compile.cjs:827-833` (error catch block)**: The catch block treats all pandoc errors identically — deletes the source file and returns null. This conflates infrastructure failures (pandoc not available, process crash) with content-routing decisions (this file isn't a page) and silently destroys content in every case. Pandoc availability is a startup invariant — doctor/setup should verify it, not the per-file compile loop. The per-file path should only decide "is this a page or not" based on parse outcome, not on infrastructure state.
