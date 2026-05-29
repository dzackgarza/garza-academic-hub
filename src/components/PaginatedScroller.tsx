import * as React from 'react';
import { useState, useEffect } from 'react';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  type CarouselApi,
} from '@/components/ui/carousel';

// Lookup map with literal class strings so Tailwind JIT can scan them at build time.
const GRID_COLS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
};

interface PaginatedScrollerProps<T> {
  /** All items to paginate into pages of columns × rows. */
  items: T[];
  /** Number of grid columns per page. */
  columns: number;
  /** Number of grid rows per page. */
  rows: number;
  /** Render a single item. Called once per visible slot. */
  renderItem: (item: T, index: number) => React.ReactNode;
  /** Override grid classes (default: `grid-cols-{columns} gap-4`). */
  gridClass?: string;
  /** Extra class on each page wrapper div. */
  pageClass?: string;
  /** Extra class on the outer wrapper. */
  className?: string;
}

function PaginatedScroller<T>({
  items,
  columns,
  rows,
  renderItem,
  gridClass,
  pageClass,
  className = '',
}: PaginatedScrollerProps<T>) {
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);

  const pageSize = columns * rows;
  const pages = Array.from({ length: Math.ceil(items.length / pageSize) }, (_, i) =>
    items.slice(i * pageSize, i * pageSize + pageSize),
  );

  useEffect(() => {
    if (!api) return;
    setCurrent(api.selectedScrollSnap());

    api.on('select', () => {
      setCurrent(api.selectedScrollSnap());
    });
  }, [api]);

  const defaultGridClass = `grid ${GRID_COLS[columns] ?? 'grid-cols-3'} gap-4`;
  const wrapperClass = pageClass
    ? `w-full flex-none snap-start ${pageClass}`
    : 'w-full flex-none snap-start';

  return (
    <div
      className={`relative max-w-full min-w-0 overflow-hidden group/scroller ${className}`}
    >
      <Carousel setApi={setApi} className="w-full">
        <CarouselContent className="-ml-0">
          {pages.length === 0
            ? null
            : pages.map((pageItems, pageIndex) => (
                <CarouselItem key={pageIndex} className={`pl-0 ${wrapperClass}`}>
                  <div className={gridClass ?? defaultGridClass}>
                    {pageItems.map((item, i) => (
                      <div key={i}>{renderItem(item, pageIndex * pageSize + i)}</div>
                    ))}
                  </div>
                </CarouselItem>
              ))}
        </CarouselContent>

        {pages.length > 1 && (
          <>
            <CarouselPrevious className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full border bg-card/95 shadow-md p-2 transition-opacity hover:bg-accent disabled:opacity-0" />
            <CarouselNext className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full border bg-card/95 shadow-md p-2 transition-opacity hover:bg-accent disabled:opacity-0" />
          </>
        )}
      </Carousel>

      {/* Page dots */}
      {pages.length > 1 && (
        <div className="mt-3 flex justify-center gap-1.5" aria-label="Gallery pages">
          {pages.map((_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Go to gallery page ${index + 1}`}
              onClick={() => api?.scrollTo(index)}
              className={`h-1.5 rounded-full transition-all ${current === index ? 'w-6 bg-primary' : 'w-1.5 bg-muted-foreground/35 hover:bg-muted-foreground/60'}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default PaginatedScroller;
