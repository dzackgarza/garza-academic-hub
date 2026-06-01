import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '../..');

function publicRecipeNames() {
  const result = spawnSync('just', ['--list'], {
    cwd: repoRoot,
    encoding: 'utf8',
  });

  expect(result.status, result.stderr).toBe(0);

  return result.stdout
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('Available recipes:'))
    .map((line) => line.split(/\s{2,}/)[0])
    .sort();
}

describe('justfile public interface', () => {
  it('exposes only the canonical repo entry points', () => {
    expect(publicRecipeNames()).toEqual(['build', 'default', 'preview file', 'test']);
  });
});
