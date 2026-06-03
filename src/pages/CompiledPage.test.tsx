import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import CompiledPage from './CompiledPage';

describe('CompiledPage', () => {
  it('renders real compiled content for the current manifest route', () => {
    vi.stubGlobal('location', { pathname: '/' });
    render(<CompiledPage />);
    expect(screen.getByText(/KSBA and semitoroidal compactifications/i)).toBeInTheDocument();
    expect(screen.queryByText(/loading content/i)).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
