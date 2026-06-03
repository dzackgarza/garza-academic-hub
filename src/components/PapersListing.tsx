import FilterControls from '@/components/FilterControls';
import PaperCard, { type Paper } from '@/components/cards/PaperCard';

export type { Paper };

interface PapersListingProps {
  papers: Paper[];
  filterable?: boolean;
}

const PapersListing = ({ papers, filterable = true }: PapersListingProps) => {
  const items = papers.map((paper) => ({
    ...paper,
    type: paper.status,
    date: `${paper.year}-01-01`,
    description: paper.abstract,
  }));

  return (
    <FilterControls
      items={items}
      filterable={filterable}
      searchable={true}
      typeLabel="Status"
      typeLayout="select"
      enableYearFilter={true}
    >
      {(filtered, filterKey) => {
        if (filtered.length === 0) {
          return (
            <p key={filterKey} className="text-sm text-muted-foreground">
              No papers match the current filters.
            </p>
          );
        }

        return (
          <div key={filterKey} className="not-prose grid grid-cols-1 gap-4 animate-fade-in">
            {filtered.map((paper) => (
              <PaperCard key={paper.id} paper={paper} />
            ))}
          </div>
        );
      }}
    </FilterControls>
  );
};

export default PapersListing;
