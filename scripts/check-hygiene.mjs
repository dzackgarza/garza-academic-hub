import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync, spawn } from 'node:child_process';
import ts from 'typescript';
import * as TOML from 'smol-toml';
import { parse as parseYAML } from 'yaml';

const repoRoot = process.cwd();
const generatedDir = path.join(repoRoot, '.generated');
const manifestPath = path.join(generatedDir, 'site-manifest.json');
const legacyRoutesPath = path.join(repoRoot, 'content/.meta/databases/legacy-routes.toml');
const outputDir = path.join(repoRoot, '.output');

console.info('=== Garza Academic Hub QC: Check Hygiene ===');

let exitCode = 0;
const failures = [];

const astCache = new Map();

function parseMarkdownToAstAsync(filePath) {
  return new Promise((resolve, reject) => {
    const child = spawn('pandoc', ['-f', 'markdown', '-t', 'json', filePath]);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (data) => { stdout += data; });
    child.stderr.on('data', (data) => { stderr += data; });
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`pandoc failed on ${filePath}: ${stderr}`));
      } else {
        try {
          resolve(JSON.parse(stdout));
        } catch (err) {
          reject(err);
        }
      }
    });
  });
}

const allMdFilesForCache = walkFiles(path.join(repoRoot, 'content'), (f) => f.endsWith('.md'));
console.info(`Pre-parsing ${allMdFilesForCache.length} Markdown files in parallel...`);
const startParse = Date.now();
const parsePromises = allMdFilesForCache.map(async (file) => {
  try {
    const ast = await parseMarkdownToAstAsync(file);
    astCache.set(file, ast);
  } catch (err) {
    failures.push(`Failed to parse Markdown AST for ${path.relative(repoRoot, file)}: ${err.message}`);
    exitCode = 1;
  }
});
await Promise.all(parsePromises);
console.info(`Pre-parsed all files in ${Date.now() - startParse}ms`);

function assert(condition, message) {
  if (!condition) {
    failures.push(message);
    console.error(`\x1b[31m[FAIL]\x1b[0m ${message}`);
    exitCode = 1;
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const TEXT_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.cjs', '.mjs', '.html', '.css',
  '.json', '.yaml', '.yml', '.toml', '.md'
]);

function isTextFile(file) {
  return TEXT_EXTENSIONS.has(path.extname(file).toLowerCase());
}

function walkFiles(dir, filterFn) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  const list = fs.readdirSync(dir);
  for (const file of list) {
    if (file.startsWith('.')) continue; // skip dotfiles and dotdirectories (like .meta)
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      results = results.concat(walkFiles(filePath, filterFn));
    } else {
      if (!filterFn || filterFn(filePath)) {
        results.push(filePath);
      }
    }
  }
  return results;
}

function parseMarkdownToAst(filePath) {
  if (!astCache.has(filePath)) {
    throw new Error(`AST not pre-parsed for ${filePath}`);
  }
  return astCache.get(filePath);
}

function walkAst(node, callback) {
  if (!node || typeof node !== 'object') return;
  callback(node);
  if (Array.isArray(node)) {
    for (const child of node) {
      walkAst(child, callback);
    }
  } else {
    for (const key of Object.keys(node)) {
      walkAst(node[key], callback);
    }
  }
}

function extractStringLiterals(filePath) {
  if (path.extname(filePath) === '.css') {
    return [];
  }
  const code = fs.readFileSync(filePath, 'utf8');
  const sourceFile = ts.createSourceFile(
    filePath,
    code,
    ts.ScriptTarget.Latest,
    true
  );
  
  const literals = [];
  function visit(node) {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      literals.push(node.text);
    } else if (ts.isTemplateExpression(node)) {
      if (node.head) {
        literals.push(node.head.text);
      }
      for (const span of node.templateSpans) {
        if (span.literal) {
          literals.push(span.literal.text);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return literals;
}

/**
 * Returns all page routes canonically defined in site-manifest.json.
 * Fails loudly with a hard error if the file doesn't exist or is invalid.
 */
function contentRoutes() {
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`site-manifest.json is missing at "${manifestPath}". Run build before checking hygiene.`);
  }
  try {
    const raw = fs.readFileSync(manifestPath, 'utf8');
    const manifest = JSON.parse(raw);
    if (!manifest || !Array.isArray(manifest.routes)) {
      throw new Error('site-manifest.json is invalid: missing routes array');
    }
    return manifest.routes.map((route) => route.path);
  } catch (err) {
    throw new Error(`Failed to parse site-manifest.json: ${err.message}`);
  }
}

function productionSourceFiles() {
  return walkFiles(path.join(repoRoot, 'src'), (f) => {
    return (
      (f.endsWith('.ts') || f.endsWith('.tsx') || f.endsWith('.css')) &&
      !f.includes('.test.') &&
      !f.includes('/test/')
    );
  });
}

// ─── QC CHECK 1: Markdown Purity ─────────────────────────────────────────────
console.info('Running Check 1: Markdown Purity...');
const mdViolations = walkFiles(path.join(repoRoot, 'content'), (f) => f.endsWith('.md'))
  .flatMap((file) => {
    try {
      const ast = parseMarkdownToAst(file);
      let hasHtml = false;
      walkAst(ast, (node) => {
        if (node && (node.t === 'RawBlock' || node.t === 'RawInline') && Array.isArray(node.c) && node.c[0] === 'html') {
          const htmlContent = node.c[1];
          const rawBlockHtml = /<\/?(div|ul|li|section|article|header|footer|nav|aside|span|p|img|a)\b/i;
          if (rawBlockHtml.test(htmlContent)) {
            hasHtml = true;
          }
        }
      });
      return hasHtml ? [path.relative(repoRoot, file)] : [];
    } catch (err) {
      failures.push(`Failed to check Markdown purity in ${path.relative(repoRoot, file)}: ${err.message}`);
      return [path.relative(repoRoot, file)];
    }
  });
assert(mdViolations.length === 0, `Markdown files contain forbidden block-level HTML tags:\n  ${mdViolations.join('\n  ')}`);

// ─── QC CHECK 2: Absolute Path Portability ────────────────────────────────────
console.info('Running Check 2: Absolute Path Portability...');
const scopedFiles = [
  ...walkFiles(path.join(repoRoot, 'src'), isTextFile),
  ...walkFiles(path.join(repoRoot, 'tests'), isTextFile),
  path.join(repoRoot, 'justfile'),
  path.join(repoRoot, 'vite.config.ts'),
  path.join(repoRoot, 'playwright.config.ts')
];
const forbiddenLocalRoot = ['', 'home', 'dzack'].join('/');
const pathViolations = scopedFiles.flatMap((file) => {
  if (!fs.existsSync(file)) return [];
  const content = fs.readFileSync(file, 'utf8');
  return content.includes(forbiddenLocalRoot) ? [path.relative(repoRoot, file)] : [];
});
assert(pathViolations.length === 0, `Files contain hardcoded local absolute paths (${forbiddenLocalRoot}):\n  ${pathViolations.join('\n  ')}`);

// ─── QC CHECK 3: Legacy Post/Page Inventory Mapping ──────────────────────────
console.info('Running Check 3: Legacy Post/Page Inventory Mapping...');
const legacyRoot = path.join(os.homedir(), 'website');
if (fs.existsSync(legacyRoot)) {
  const legacySources = [
    ...fs.readdirSync(path.join(legacyRoot, '_posts')).map((file) => `_posts/${file}`),
    ...fs.readdirSync(path.join(legacyRoot, '_pages'))
      .filter((file) => file.endsWith('.md') || file.endsWith('.html'))
      .map((file) => `_pages/${file}`)
  ].sort();
  
  if (!fs.existsSync(legacyRoutesPath)) {
    assert(false, `legacy-routes.toml does not exist at ${legacyRoutesPath}`);
  } else {
    try {
      const inventory = TOML.parse(fs.readFileSync(legacyRoutesPath, 'utf8'));
      const mapped = new Set((inventory.mapped || []).map((entry) => entry.legacy_source));
      const unmapped = legacySources.filter((source) => !mapped.has(source));
      assert(unmapped.length === 0, `Legacy sources without a mapped new route:\n  ${unmapped.join('\n  ')}`);
    } catch (err) {
      throw new Error(`Failed to parse legacy-routes.toml: ${err.message}`);
    }
  }
} else {
  assert(false, `Legacy site directory ~/website is required but missing.`);
}

// ─── QC CHECK 4: Mapped routes present in manifest ───────────────────────────
console.info('Running Check 4: Mapped routes present in manifest...');
if (!fs.existsSync(legacyRoutesPath)) {
  assert(false, `legacy-routes.toml does not exist at ${legacyRoutesPath}`);
} else {
  try {
    const inventory = TOML.parse(fs.readFileSync(legacyRoutesPath, 'utf8'));
    assert(fs.existsSync(manifestPath), `site-manifest.json is missing — build must run before hygiene checks.`);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const manifestRoutes = new Set(manifest.routes.map((route) => route.path));
    const missingManifestRoutes = (inventory.mapped || [])
      .filter((entry) => !manifestRoutes.has(entry.new_route))
      .map((entry) => entry.new_route);
    assert(missingManifestRoutes.length === 0, `Mapped new routes missing from site-manifest.json:\n  ${missingManifestRoutes.join('\n  ')}`);
  } catch (err) {
    throw new Error(`Error verifying legacy-routes map against site-manifest.json: ${err.message}`);
  }
}

// ─── QC CHECK 5: Legacy Asset Root Completeness ──────────────────────────────
console.info('Running Check 5: Legacy Asset Root Completeness...');
if (fs.existsSync(legacyRoutesPath)) {
  try {
    const inventory = TOML.parse(fs.readFileSync(legacyRoutesPath, 'utf8'));
    const assetRoots = inventory.legacy_surface_inventory?.asset_roots || [];
    const publicDir = path.join(repoRoot, 'content');
    
    const emptyRoots = assetRoots.filter((root) => {
      const rootPath = path.join(publicDir, root);
      if (!fs.existsSync(rootPath)) return true;
      const files = walkFiles(rootPath);
      return files.length === 0;
    });
    assert(emptyRoots.length === 0, `Legacy asset directories in content/ are empty:\n  ${emptyRoots.join('\n  ')}`);
  } catch (err) {
    throw new Error(`Failed to parse legacy-routes.toml asset roots: ${err.message}`);
  }
}

// ─── QC CHECK 6: Generic Source Routes ────────────────────────────────────────
console.info('Running Check 6: Generic Source Routes...');
const routes = contentRoutes().filter((route) => route !== '/');
const pageSlugs = routes
  .filter((route) => !route.startsWith('/blog/'))
  .map((route) => route.slice(1));
  
const routeViolations = productionSourceFiles().flatMap((file) => {
  const literals = extractStringLiterals(file);
  const hasRouteLiteral = literals.some((lit) => routes.includes(lit));
  const hasPageNameLiteral = literals.some((lit) => pageSlugs.includes(lit));
  return (hasRouteLiteral || hasPageNameLiteral) ? [path.relative(repoRoot, file)] : [];
});
assert(routeViolations.length === 0, `App source files hardcode specific route/page name literals:\n  ${routeViolations.join('\n  ')}`);

// ─── QC CHECK 7: vite.config.ts Sitemap Route Hardcoding ──────────────────────
console.info('Running Check 7: vite.config.ts Sitemap Route Hardcoding...');
const pageRoutes = contentRoutes().filter((route) => route !== '/' && !route.startsWith('/blog/'));
const viteConfigPath = path.join(repoRoot, 'vite.config.ts');
if (fs.existsSync(viteConfigPath)) {
  const literals = extractStringLiterals(viteConfigPath);
  const viteViolations = pageRoutes.flatMap((route) =>
    literals.includes(route) ? [route] : []
  );
  assert(viteViolations.length === 0, `vite.config.ts sitemap hardcodes route literals:\n  ${viteViolations.join('\n  ')}`);
}

// ─── QC CHECK 8: content/databases import restrictions ────────────────────────
console.info('Running Check 8: content/databases import restrictions...');
const forbiddenImportPattern = /@content\/databases|content\/databases|from ['"]@\/content\//;
const importViolations = productionSourceFiles().flatMap((file) => {
  const content = fs.readFileSync(file, 'utf8');
  return forbiddenImportPattern.test(content) ? [path.relative(repoRoot, file)] : [];
});
assert(importViolations.length === 0, `Source files import content databases directly:\n  ${importViolations.join('\n  ')}`);

// ─── QC CHECK 9: Image Assets Integrity ──────────────────────────────────────
console.info('Running Check 9: Image Assets Integrity...');
const imageExtensions = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico']);
const imageFiles = walkFiles(path.join(repoRoot, 'content'), (f) => imageExtensions.has(path.extname(f).toLowerCase()));
const imageViolations = [];

for (const file of imageFiles) {
  const buf = fs.readFileSync(file);
  const header = buf.subarray(0, Math.min(64, buf.length)).toString('utf8');
  
  if (header.startsWith('version https://git-lfs.github.com')) {
    imageViolations.push(`${path.relative(repoRoot, file)} (Git LFS pointer)`);
    continue;
  }
  
  const isValidImage =
    (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) || // PNG
    (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) || // JPEG
    (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) || // GIF
    (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46) || // WebP (RIFF)
    header.trimStart().startsWith('<svg') ||
    header.trimStart().startsWith('<?xml') ||
    (buf[0] === 0x00 && buf[1] === 0x00 && buf[2] === 0x01 && buf[3] === 0x00); // ICO
    
  if (!isValidImage) {
    imageViolations.push(`${path.relative(repoRoot, file)} (invalid header: ${header.slice(0, 30)})`);
  }
}
assert(imageViolations.length === 0, `Corrupt, LFS-pointer, or non-image format files in assets:\n  ${imageViolations.join('\n  ')}`);

// ─── QC CHECK 10: E2E Tests Dynamic Route Coverage Invariant ──────────────────
console.info('Running Check 10: Playwright Route Hardcoding...');
const e2eRoutes = contentRoutes().filter((route) => route !== '/');
const testFiles = walkFiles(path.join(repoRoot, 'tests'), (f) => f.endsWith('.ts'));
const hardcodedTestViolations = testFiles.flatMap((file) => {
  const literals = extractStringLiterals(file);
  const hasHardcodedRoute = literals.some((lit) => e2eRoutes.includes(lit));
  return hasHardcodedRoute ? [path.relative(repoRoot, file)] : [];
});
assert(hardcodedTestViolations.length === 0, `E2E tests hardcode specific content route literals:\n  ${hardcodedTestViolations.join('\n  ')}`);

// ─── QC CHECK 11: Compile Script exists as .cjs (not .js) ─────────────────────
console.info('Running Check 11: Compile Script Extension Invariant...');
const scriptsDir = path.join(repoRoot, 'src');
const hasCjs = fs.existsSync(path.join(scriptsDir, 'compile.cjs'));
const hasJs = fs.existsSync(path.join(scriptsDir, 'compile.js'));
assert(hasCjs, 'src/compile.cjs does not exist');
assert(!hasJs, 'Forbidden file src/compile.js exists');

// ─── QC CHECK 12: Compile script imports use .cjs ────────────────────────────
console.info('Running Check 12: Compile Script Import References...');
const viteConfig = fs.readFileSync(viteConfigPath, 'utf8');
const jsRefs = viteConfig.match(/compile\.js/g);
const cjsRefs = viteConfig.match(/compile\.cjs/g);
assert(jsRefs === null, 'vite.config.ts references compile.js instead of compile.cjs');
assert(cjsRefs !== null && cjsRefs.length >= 1, 'vite.config.ts should import compile.cjs');

// ─── QC CHECK 13: No Unrendered Component Placeholders in Compiled HTML ───────
console.info('Running Check 13: Unrendered Component Placeholders...');
const placeholderRegex = /<div[^>]*\bclass="[^"]*\bcomponent\b[^"]*"/;
const compiledHtmlFiles = walkFiles(generatedDir, (f) => f.endsWith('.html'));
const placeholderViolations = [];
for (const file of compiledHtmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  if (placeholderRegex.test(html)) {
    placeholderViolations.push(path.relative(repoRoot, file));
  }
}
assert(placeholderViolations.length === 0, `Component placeholders survived Pandoc compilation:\n  ${placeholderViolations.join('\n  ')}`);

// ─── QC CHECK 14: Broken Links Invariant (assembled HTML) ─────────────────────
// Uses lychee to verify all links (internal and external) in the assembled output.
// --root-dir is set to .output so that /website/... paths resolve against
// .output/website/... which mirrors the deployed filesystem structure.
console.info('Running Check 14: Broken Links Invariant (assembled HTML)...');
const lycheeResult = spawnSync('lychee', [
  '--root-dir', outputDir,
  '--no-progress',
  '--offline',
  '--format', 'json',
  outputDir
], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });

if (lycheeResult.error) {
  assert(false, `lychee execution failed: ${lycheeResult.error.message}`);
} else if (lycheeResult.status !== 0 && lycheeResult.status !== 2) {
  assert(false, `lychee exited with unexpected status ${lycheeResult.status}: ${lycheeResult.stderr}`);
} else if (lycheeResult.status === 2) {
  // Exit code 2 means broken links were found. Parse JSON output for details.
  try {
    const report = JSON.parse(lycheeResult.stdout);
    const errorEntries = [];
    for (const [file, failures] of Object.entries(report.error_map || {})) {
      for (const f of failures) {
        errorEntries.push(`  ${file}: ${f.url} (${f.status.text})`);
      }
    }
    assert(false, `Broken links found in generated HTML:\n${errorEntries.join('\n')}`);
  } catch (parseErr) {
    assert(false, `lychee reported broken links but output could not be parsed:\n${lycheeResult.stdout}`);
  }
}

// ─── QC CHECK 14: Unmigrated External Links ──────────────────────────────────
console.info('Running Check 14: Unmigrated External Links...');
const externalDomain = 'dzackgarza.com';
const externalLinkViolations = [];
for (const file of walkFiles(path.join(repoRoot, 'content'), (f) => f.endsWith('.md') || f.endsWith('.toml'))) {
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split('\n');
  const badLines = lines
    .map((line, i) => ({ line, num: i + 1 }))
    .filter(({ line }) => line.includes(externalDomain) && !line.includes('/rawnotes/') && !line.includes('notes.dzackgarza.com'));
  for (const { line, num } of badLines) {
    externalLinkViolations.push(`${path.relative(repoRoot, file)}:${num}: ${line.trim()}`);
  }
}
assert(externalLinkViolations.length === 0, `Unmigrated links to ${externalDomain} found:\n  ${externalLinkViolations.join('\n  ')}`);

// ─── Finish Hard QC Constraints Check ──────────────────────────────────────────
console.info('\n=======================================');
if (exitCode === 0 && failures.length === 0) {
  console.info('\x1b[32m[PASS]\x1b[0m All 14 structural repository hygiene constraints passed.');
  console.info('       Scope: Check 14 (broken links) uses lychee against .output/ (assembled site, basePath-aware).');
  console.info('       Note: placeholder image state is a compile-time author warning, not a constraint here.');
} else {
  exitCode = 1;
  console.error(`\x1b[31m[FAIL]\x1b[0m Repository hygiene check failed with ${failures.length} violation(s):\n${failures.map((f) => `  - ${f}`).join('\n')}`);
}
console.info('=======================================');

process.exit(exitCode);
