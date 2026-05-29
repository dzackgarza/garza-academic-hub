import { FileText, Clock, Folder, Tag, SlidersHorizontal } from 'lucide-react';
import SectionHeading from '@/components/SectionHeading';
import FilterControls from '@/components/FilterControls';

interface Post {
  title: string;
  slug: string;
  date: string;
  tags?: string[];
  categories?: string[];
  excerpt?: string;
  readMinutes?: number;
}

interface BlogListingProps {
  posts: Post[];
  basePath: string;
}

const formatName = (str: string) => {
  if (str === 'AdviceandResources') return 'Advice & Resources';
  return str.replace(/([A-Z])/g, ' $1').trim();
};

const BlogListing = ({ posts, basePath }: BlogListingProps) => {
  // Map posts to match the FilterItem interface in FilterControls
  const items = posts.map((p) => ({
    ...p,
    type: p.categories?.[0] || 'Uncategorized', // Main category is mapped to 'type'
  }));

  return (
    <FilterControls
      items={items}
      filterable={true}
      searchable={true}
      typeLayout="select"
      typeLabel="Category"
      enableYearFilter={true}
      basePath={basePath}
    >
      {(filtered, filterKey, actions) => {
        if (filtered.length === 0) {
          return (
            <div key={filterKey} className="rounded-xl border border-dashed p-12 text-center text-muted-foreground animate-fade-in flex flex-col items-center justify-center gap-3 bg-card">
              <div className="rounded-full bg-muted p-3">
                <SlidersHorizontal className="w-6 h-6 text-muted-foreground/60" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">No posts found</h3>
              <p className="text-xs text-muted-foreground max-w-xs">
                Try adjusting your search terms or clearing your selected filters.
              </p>
            </div>
          );
        }

        // Group filtered posts by year
        const byYear = filtered.reduce<Record<number, typeof items[0][]>>((acc, p) => {
          const year = new Date(p.date).getFullYear();
          (acc[year] ??= []).push(p);
          return acc;
        }, {});

        const years = Object.keys(byYear)
          .map(Number)
          .sort((a, b) => b - a);

        return (
          <div key={filterKey} className="space-y-8 animate-fade-in">
            {years.map((year) => (
              <div key={year} className="mb-8">
                <SectionHeading id={`y-${year}`}>{year}</SectionHeading>
                <ul className="space-y-3">
                  {byYear[year].map((p) => (
                    <li key={p.slug} className="rounded-lg border bg-card p-4 flex gap-3 shadow-sm hover:shadow-md transition-shadow">
                      <div className="mt-0.5 rounded-md bg-accent p-2 shrink-0 h-8 w-8 flex items-center justify-center">
                        <FileText className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <a
                          href={`${basePath}/${p.slug}`}
                          className="text-sm font-semibold hover:text-link-hover"
                        >
                          {p.title}
                        </a>
                        
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-muted-foreground/60" />
                            <span>{p.readMinutes} min read</span>
                          </div>

                          {p.categories && p.categories.length > 0 && (
                            <>
                              <span>&bull;</span>
                              <div className="flex gap-1.5 items-center">
                                <Folder className="w-3.5 h-3.5 text-muted-foreground/60" />
                                {p.categories.map((c) => (
                                  <button
                                    key={c}
                                    onClick={() => actions.setActiveType(c)}
                                    className="font-medium text-muted-foreground hover:text-primary hover:underline transition-colors"
                                  >
                                    {formatName(c)}
                                  </button>
                                ))}
                              </div>
                            </>
                          )}

                          {p.tags && p.tags.length > 0 && (
                            <>
                              <span>&bull;</span>
                              <div className="flex gap-1.5 items-center">
                                <Tag className="w-3.5 h-3.5 text-muted-foreground/60" />
                                {p.tags.map((t) => (
                                  <button
                                    key={t}
                                    onClick={() => actions.toggleTag(t)}
                                    className="text-muted-foreground hover:text-primary hover:underline transition-colors"
                                  >
                                    #{t}
                                  </button>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                        {p.excerpt && (
                          <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                            {p.excerpt}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        );
      }}
    </FilterControls>
  );
};

export default BlogListing;
