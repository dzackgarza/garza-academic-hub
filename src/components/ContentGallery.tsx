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

const ContentCollection = ({
  items,
  types,
  layout = 'grid',
  filterable = false,
  columns = 3,
  rows = 3,
}: ContentCollectionProps) => {
  const filterItems = items.map((item) => ({ ...item, type: item.category }));
  const gridCols: Record<2 | 3, string> = { 2: 'grid-cols-2', 3: 'grid-cols-3' };
  const pageSize = columns * rows;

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
              className={`grid gap-4 ${columns === 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'}`}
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

        // Scroller: chunk into pages, each page as a carousel-item with grid inside
        const scrollerPages: CollectionItem[][] = [];
        for (let i = 0; i < cards.length; i += pageSize) {
          scrollerPages.push(cards.slice(i, i + pageSize));
        }
        const showNav = scrollerPages.length > 1;
        const safeKey = filterKey
          .replace(/[^a-z0-9-]/gi, '-')
          .replace(/-+/g, '-')
          .slice(0, 30);

        return (
          <div key={filterKey}>
            <div className="carousel w-full">
              {scrollerPages.map((page, pi) => (
                <div
                  key={pi}
                  id={`cs-${safeKey}-${pi}`}
                  className="carousel-item relative w-full"
                >
                  <div
                    className={`grid ${gridCols[columns] ?? 'grid-cols-3'} gap-4 w-full`}
                  >
                    {page.map((item, i) => (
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
                  {showNav && (
                    <div className="absolute left-5 right-5 top-1/2 flex -translate-y-1/2 transform justify-between">
                      <a
                        href={`#cs-${safeKey}-${pi === 0 ? scrollerPages.length - 1 : pi - 1}`}
                        className="btn btn-circle"
                      >
                        ❮
                      </a>
                      <a
                        href={`#cs-${safeKey}-${pi === scrollerPages.length - 1 ? 0 : pi + 1}`}
                        className="btn btn-circle"
                      >
                        ❯
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {showNav && (
              <div className="flex w-full justify-center gap-2 py-2">
                {scrollerPages.map((_, pi) => (
                  <a key={pi} href={`#cs-${safeKey}-${pi}`} className="btn btn-xs">
                    {pi + 1}
                  </a>
                ))}
              </div>
            )}
          </div>
        );
      }}
    </FilterControls>
  );
};

export default ContentCollection;
