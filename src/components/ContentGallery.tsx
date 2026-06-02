import FilterControls from '@/components/FilterControls';
import PaperCard from '@/components/cards/PaperCard';

export interface CollectionItem {
  category: string;
  title: string;
  image: string;
  description: string;
  tags: string[];
  links: { label: string; href: string }[];
}

interface ContentCollectionProps {
  items: CollectionItem[];
  types?: { key: string; label: string; icon?: string }[];
  layout?: 'grid' | 'scroller';
  filterable?: boolean;
  columns?: 2 | 3;
  rows?: 2 | 3;
}

const GRID_FLOW: Record<2 | 3, string> = { 2: 'grid-rows-2', 3: 'grid-rows-3' };
const GRID_COLS: Record<2 | 3, string> = {
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 lg:grid-cols-3',
};

const ContentCollection = ({
  items,
  types,
  layout = 'grid',
  filterable = false,
  columns = 3,
  rows = 3,
}: ContentCollectionProps) => {
  const filterItems = items.map((item) => ({ ...item, type: item.category }));

  return (
    <FilterControls items={filterItems} types={types} filterable={filterable}>
      {(filtered, filterKey) => {
        const cards = filtered as unknown as CollectionItem[];
        if (cards.length === 0) {
          return (
            <p className="text-sm text-muted-foreground">
              No matches. Try clearing some filters.
            </p>
          );
        }

        if (layout !== 'scroller') {
          return (
            <div
              key={filterKey}
              className={`not-prose grid gap-4 ${GRID_COLS[columns]}`}
            >
              {cards.map((item, i) => (
                <PaperCard
                  key={i}
                  title={item.title}
                  description={item.description}
                  image={item.image}
                  tags={item.tags}
                  links={item.links}
                />
              ))}
            </div>
          );
        }

        return (
          <div key={filterKey} className="not-prose overflow-x-auto pb-2">
            <div className={`grid grid-flow-col ${GRID_FLOW[rows]} gap-4 w-max`}>
              {cards.map((item, i) => (
                <PaperCard
                  key={i}
                  title={item.title}
                  description={item.description}
                  image={item.image}
                  tags={item.tags}
                  links={item.links}
                />
              ))}
            </div>
          </div>
        );
      }}
    </FilterControls>
  );
};

export default ContentCollection;
