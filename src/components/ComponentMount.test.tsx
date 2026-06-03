import { describe, expect, it } from 'vitest';
import { mountComponents } from '@/components/ComponentMount';

describe('component island mounting contract', () => {
  it('rejects unknown component names instead of ignoring them', () => {
    const container = document.createElement('div');
    container.innerHTML = '<div data-component="MissingIsland" data-json="{}"></div>';

    expect(() => mountComponents(container)).toThrow();
  });

  it('rejects missing island JSON payloads instead of ignoring them', () => {
    const container = document.createElement('div');
    container.innerHTML = '<div data-component="BlogListing"></div>';

    expect(() => mountComponents(container)).toThrow();
  });
});
