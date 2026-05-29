#!/usr/bin/env node
'use strict';

/**
 * assemble-pages.cjs
 *
 * For each page route in site-manifest.json, places the correct HTML file into
 * the assembled output directory:
 *
 *   - Pages whose compiled Pandoc HTML contains `data-component=` placeholders
 *     need the React shell (`dist/index.html`) so that the React bundle loads,
 *     CompiledPage injects the compiled content, and islands hydrate.
 *
 *   - Pages with no `data-component` elements are fully static: their Pandoc
 *     HTML is copied directly (no React bundle involved).
 *
 * Home page special case: `content/pages/home.md` compiles to `home.html` but
 * Nginx serves the site root via `index.html`, so the output file is renamed.
 *
 * Usage: node scripts/assemble-pages.cjs <output-dir>
 */

const fs = require('fs');
const path = require('path');

const outputDir = process.argv[2];
if (!outputDir) {
  console.error('Usage: node scripts/assemble-pages.cjs <output-dir>');
  process.exit(1);
}

const repoRoot = process.cwd();
const manifestPath = path.join(repoRoot, '.generated', 'site-manifest.json');
const distShellPath = path.join(repoRoot, 'dist', 'index.html');
const pandocPagesDir = path.join(repoRoot, '.generated', 'pages');

if (!fs.existsSync(manifestPath)) {
  console.error(`[assemble-pages] Missing manifest: ${manifestPath}`);
  process.exit(1);
}
if (!fs.existsSync(distShellPath)) {
  console.error(`[assemble-pages] Missing React shell: ${distShellPath}`);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const distShell = fs.readFileSync(distShellPath);

for (const route of manifest.routes) {
  if (route.type !== 'page') continue;

  // Nginx needs `index.html` at the webroot; home compiles to `home.html`.
  const outSlug = route.path === '/' ? 'index' : route.path.slice(1);
  const pandocSlug = route.path === '/' ? 'home' : route.path.slice(1);

  const destPath = path.join(outputDir, `${outSlug}.html`);
  const pandocSource = path.join(pandocPagesDir, `${pandocSlug}.html`);

  if (!fs.existsSync(pandocSource)) {
    console.error(`[assemble-pages] Missing Pandoc output for route "${route.path}": ${pandocSource}`);
    process.exit(1);
  }

  const pandocContent = fs.readFileSync(pandocSource, 'utf8');
  const islandCount = (pandocContent.match(/data-component=/g) || []).length;
  const needsShell = islandCount > 0;

  if (needsShell) {
    fs.writeFileSync(destPath, distShell);
  } else {
    fs.writeFileSync(destPath, pandocContent);
  }

  const strategy = needsShell ? `react-shell (${islandCount} island(s))` : 'pandoc-direct';
  console.log(`  [assemble] ${route.path.padEnd(16)} → ${outSlug}.html  [${strategy}]`);
}
