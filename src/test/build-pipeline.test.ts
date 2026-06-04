import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { JSDOM } from 'jsdom';
import { spawnSync } from 'node:child_process';

const repoRoot = path.resolve(__dirname, '../..');
const compileScript = path.join(repoRoot, 'src/compile.cjs');
const generatedDir = path.join(repoRoot, '.generated');

describe('align-math filter invariant', () => {
  it('all display math in generated HTML is wrapped in align*', () => {
    const blogDir = path.join(generatedDir, 'blog');
    if (!fs.existsSync(blogDir)) {
      throw new Error(
        `Expected .generated/blog/ to exist. Run \`just build\` before running unit tests standalone.`,
      );
    }
    const files = fs.readdirSync(blogDir).filter((f) => f.endsWith('.html'));

    for (const file of files) {
      const html = fs.readFileSync(path.join(blogDir, file), 'utf8');
      const dom = new JSDOM(html);
      const doc = dom.window.document;

      const mathSpans = doc.querySelectorAll('span.math.display');
      const displayMathCount = mathSpans.length;

      const alignWrappedCount = Array.from(mathSpans).filter((span) => {
        const text = span.textContent?.trimStart() ?? '';
        return (
          text.startsWith('\\begin{align*') || text.startsWith('\\[\\begin{align*')
        );
      }).length;

      expect(
        alignWrappedCount,
        `${file}: expected all ${displayMathCount} display math blocks to start with \\begin{align*}, found ${alignWrappedCount}`,
      ).toBe(displayMathCount);
    }
  });
});

describe('papers listing compile contract', () => {
  it('renders the papers page through the dedicated PapersListing island', () => {
    const papersHtml = fs.readFileSync(
      path.join(generatedDir, 'papers', 'index.html'),
      'utf8',
    );

    expect(papersHtml).toContain('data-component="PapersListing"');
    expect(papersHtml).toContain('Compact moduli of Enriques surfaces');
    expect(papersHtml).toContain('2312.03638');
    expect(papersHtml).not.toContain('data-component="AcademicCollection"');
  });

  it('fails compilation when required paper data is missing', () => {
    const tempDir = path.join(repoRoot, 'test-results/temp-papers-validation');

    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }

    // Copy only the databases directory — compiler runs validateAllDatabases()
    // before any blog processing, so this minimal fixture is sufficient to prove
    // that a missing required field causes a hard exit(1).
    const srcDatabases = path.join(repoRoot, 'content/.meta/databases');
    const tempDatabases = path.join(tempDir, '.meta/databases');
    fs.cpSync(srcDatabases, tempDatabases, { recursive: true });

    // Remove the required `abstract` field from papers.toml
    const tempPapersPath = path.join(tempDatabases, 'papers.toml');
    const original = fs.readFileSync(tempPapersPath, 'utf8');
    const missingAbstract = original.replace(
      /^abstract = ".*"$/m,
      '# abstract intentionally removed by validation test',
    );
    fs.writeFileSync(tempPapersPath, missingAbstract, 'utf8');

    try {
      const result = spawnSync('node', [compileScript], {
        cwd: repoRoot,
        env: {
          ...process.env,
          CONTENT_DIR: tempDir,
          GENERATED_DIR: path.join(tempDir, 'generated'),
        },
        encoding: 'utf8',
        timeout: 10000,
      });

      expect(result.status).toBe(1);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
