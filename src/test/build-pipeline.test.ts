import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { JSDOM } from 'jsdom';
import { spawnSync } from 'node:child_process';

const repoRoot = path.resolve(__dirname, '../..');
const scriptsDir = path.join(repoRoot, 'src');
const papersPath = path.join(repoRoot, 'content/.meta/databases/papers.toml');

describe('align-math filter invariant', () => {
  it('all display math in generated HTML is wrapped in align*', () => {
    const blogDir = path.join(repoRoot, '.generated/blog');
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
      path.join(repoRoot, '.generated/papers.html'),
      'utf8',
    );

    expect(papersHtml).toContain('data-component="PapersListing"');
    expect(papersHtml).toContain('Compact moduli of Enriques surfaces');
    expect(papersHtml).toContain('2312.03638');
    expect(papersHtml).not.toContain('data-component="AcademicCollection"');
  });

  it('fails compilation when required paper data is missing', () => {
    const original = fs.readFileSync(papersPath, 'utf8');
    const missingAbstract = original.replace(
      /^abstract = ".*"$/m,
      '# abstract intentionally removed by validation test',
    );

    fs.writeFileSync(papersPath, missingAbstract, 'utf8');
    try {
      const result = spawnSync('node', ['src/compile.cjs'], {
        cwd: repoRoot,
        encoding: 'utf8',
      });

      expect(result.status).toBe(1);
    } finally {
      fs.writeFileSync(papersPath, original, 'utf8');
    }
  });
});
