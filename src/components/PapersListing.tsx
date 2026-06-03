import PaperCard, { type Paper } from '@/components/cards/PaperCard';

export type { Paper };

interface PapersListingProps {
  papers: Paper[];
  filterable?: boolean;
}

const PapersListing = ({ papers }: PapersListingProps) => {
  if (!papers || papers.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No papers found.
      </p>
    );
  }

  return (
    <div className="not-prose grid grid-cols-1 gap-4 animate-fade-in">
      {papers.map((paper) => (
        <PaperCard key={paper.id} paper={paper} />
      ))}
    </div>
  );
};

export default PapersListing;
