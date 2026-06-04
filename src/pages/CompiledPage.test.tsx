import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { CompiledPageContent } from './CompiledPage';

describe('CompiledPage', () => {
  it('renders real compiled content for the current manifest route', async () => {
    vi.stubGlobal('location', { pathname: '/' });
    
    const mockManifest = {
      routes: [
        {
          path: '/',
          source: 'content/index.md',
          output: '.generated/index.html',
          type: 'page' as const,
          title: 'Home',
          template: 'page',
          sitemap: true,
          islands: [],
        },
      ],
    };
    
    const mockHtmlModules = {
      '../../.generated/index.html': () => Promise.resolve('<div>Mock Home Page Content</div>'),
    };

    render(
      <CompiledPageContent
        manifest={mockManifest}
        htmlModules={mockHtmlModules}
      />
    );
    
    await waitFor(() => {
      expect(screen.getByText(/Mock Home Page Content/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/loading content/i)).not.toBeInTheDocument();
    
    vi.unstubAllGlobals();
  });
});
