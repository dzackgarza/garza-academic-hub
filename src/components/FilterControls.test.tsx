import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import FilterControls from '@/components/FilterControls';

// This file deliberately does NOT import AcademicCard — FilterControls
// should not be coupled to a specific card component's icon type.

describe('FilterControls', () => {
  // -----------------------------------------------------------------------
  // Type contract: TypeDef.icon should accept any string, not just the
  // AcademicCardProps icon union ("paper" | "talk" | "notes").
  // This test asserts that a non-standard icon string compiles and renders.
  // -----------------------------------------------------------------------

  it('renders with a TypeDef using a non-standard icon string', () => {
    const items = [{ type: 'a' }];
    const customTypes = [{ key: 'a', label: 'Custom', icon: 'custom-icon' }];

    render(
      <FilterControls items={items} types={customTypes} filterable>
        {() => <div>rendered</div>}
      </FilterControls>,
    );

    expect(screen.getByText('Custom')).toBeInTheDocument();
  });

  describe('when filterable=false', () => {
    it('passes all items through unchanged with key "all-"', () => {
      const items = [
        { type: 'a', tags: ['x'] },
        { type: 'b', tags: ['y'] },
      ];

      const renderFn = vi.fn((filtered: typeof items, filterKey: string) => (
        <div>{filtered.length} items</div>
      ));

      render(
        <FilterControls items={items} filterable={false}>
          {renderFn}
        </FilterControls>,
      );

      expect(renderFn).toHaveBeenCalledWith(items, expect.any(String), expect.any(Object));
      const callArgs = renderFn.mock.calls[0];
      expect(callArgs[1]).toBe('all-');
      expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    });

    it('renders children even with empty items', () => {
      const renderFn = vi.fn(() => <div>empty</div>);

      render(
        <FilterControls items={[]} filterable={false}>
          {renderFn}
        </FilterControls>,
      );

      expect(screen.getByText('empty')).toBeInTheDocument();
    });
  });

  describe('when filterable=true', () => {
    it('renders filter tabs', () => {
      const items = [
        { type: 'a', tags: ['x'] },
        { type: 'b', tags: ['y'] },
      ];

      render(
        <FilterControls items={items} filterable>
          {() => <div>content</div>}
        </FilterControls>,
      );

      expect(screen.getByRole('tablist')).toBeInTheDocument();
    });
  });

  describe('state isolation', () => {
    it('supports filtering by secondary categories in the categories array', () => {
      const items = [
        { type: 'Advice', categories: ['Advice', 'Resources'], tags: ['math'] },
      ];
      
      let capturedFiltered: typeof items = [];
      
      render(
        <FilterControls items={items} filterable defaultType="Resources">
          {(filtered) => {
            capturedFiltered = filtered;
            return <div>{filtered.length} items</div>;
          }}
        </FilterControls>,
      );

      // Should correctly find the item since 'Resources' is in its categories array
      expect(capturedFiltered).toHaveLength(1);
      expect(capturedFiltered[0].type).toBe('Advice');
    });

    it('does not populate the tags field with the category when category changes', () => {
      const items = [
        { type: 'Advice', tags: ['math'] },
        { type: 'Research', tags: ['physics'] },
      ];
      
      let capturedFilterKey = '';
      
      render(
        <FilterControls items={items} filterable typeLayout="tabs" typeLabel="Category">
          {(filtered, filterKey) => {
            capturedFilterKey = filterKey;
            return <div>{filtered.length} items</div>;
          }}
        </FilterControls>,
      );

      // Select 'Advice' category
      const adviceTab = screen.getByRole('tab', { name: /Advice/ });
      adviceTab.click();

      // filterKey format: activeType-selectedTags-activeYear-searchQuery
      const parts = capturedFilterKey.split('-');
      const tagsPart = parts[1]; // comma-separated selected tags
      
      // The selected tags list should NOT contain the category name
      expect(tagsPart.split(',')).not.toContain('Advice');
    });
  });
});


