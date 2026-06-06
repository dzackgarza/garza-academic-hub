default:
    @just --list

# Canonical paths from site-config.json
BASE_PATH := shell('node -p "require(\"./site-config.json\").basePath"')
OUTPUT_DIR := shell('node -p "require(\"./site-config.json\").outputDir"')
DEPLOY_DIR := shell('node -p "require(\"./site-config.json\").deployDir"')
# Assembly goes into a basePath subdirectory so on-disk structure matches URL paths
ASSEMBLY_DIR := OUTPUT_DIR + BASE_PATH
export PANDOC_DIR := env_var_or_default('PANDOC_DIR', '/home/dzack/.pandoc')

# ─── Content Preview ───────────────────────────────────────────────────────────
# Compile a single page or blog post to HTML and print to stdout.
# Usage:
#   just preview content/pages/gallery.md
#   just preview content/blog/undergrad-resources.md

preview file:
    @node src/compile.cjs --preview "{{file}}"

# ─── Build ─────────────────────────────────────────────────────────────────────

# Generate MathJax macros from canonical source
[private]
_generate-macros:
    python3 ~/.pandoc/bin/generate-mathjax-config.py --json /tmp/mathjax-macros.json
    @echo "window.MathJax = window.MathJax || {}; window.MathJax.tex = window.MathJax.tex || {}; window.MathJax.tex.macros = " > content/assets/mathjax-macros.js
    cat /tmp/mathjax-macros.json >> content/assets/mathjax-macros.js
    echo ";" >> content/assets/mathjax-macros.js
    @echo "Generated mathjax-macros.js"

# Generate build artifact
[private]
_build-site: _generate-macros
    #!/usr/bin/env bash
    set -euo pipefail
    npx tsc --noEmit
    node src/compile.cjs
    npx vite build
    if [ -e "{{OUTPUT_DIR}}" ]; then
        gio trash "{{OUTPUT_DIR}}"
    fi
    mkdir -p "{{ASSEMBLY_DIR}}"
    rsync -a dist/ "{{ASSEMBLY_DIR}}/"
    rsync -a --exclude="pandoc-data" .generated/ "{{ASSEMBLY_DIR}}/"
    node scripts/assemble-pages.cjs "{{ASSEMBLY_DIR}}"

# ─── Quality Gate ──────────────────────────────────────────────────────────────

# Artifact Directory Validators
[private]
_validate-artifact:
    node scripts/check-hygiene.mjs

# Unit Tests (Vitest)
[private]
_unit-tests:
    npx vitest --run --pool=threads

# Served Correctness Browser Tests (Playwright runs local static server)
[private]
_browser-tests:
    npx playwright test

# Served Spot-Check Screenshots Generator (Artifact Only)
[private]
_spot-check-generation:
    RUN_SPOT_CHECKS=true npx playwright test

# Deploy the generated site to local Nginx
# rsync INTO the basePath since the web server already provides the prefix
deploy: _build-site
    rsync -av --delete "{{ASSEMBLY_DIR}}/" "{{DEPLOY_DIR}}/"

[private]
_global-qc:
    @just -f ~/ai/quality-control/justfile-bun -d . test

[private]
_global-qc-ci:
    @just -f ~/ai/quality-control/justfile-bun -d . test-ci

# Single canonical gate: build, run directory validations, unit tests, served browser tests, and generate spot-check images.
test: _global-qc _build-site _validate-artifact _unit-tests _browser-tests _spot-check-generation

# CI gate: run global CI checks and local test pipeline.
test-ci: _global-qc-ci _build-site _validate-artifact _unit-tests _browser-tests _spot-check-generation

# Run golden visual regression tests (compares against committed baselines)
[private]
_test-goldens:
    @echo "Running Golden Visual Regression Tests..."
    RUN_VISUAL=true npx playwright test

# Update golden snapshots explicitly (only run when visual layout changes are manually approved)
[private]
_rebaseline-goldens:
    @echo "Updating Golden Visual Regression Snapshots..."
    RUN_VISUAL=true npx playwright test --update-snapshots --timeout=20000

build: test
    @:

[private]
_check-hygiene:
    node scripts/check-hygiene.mjs


