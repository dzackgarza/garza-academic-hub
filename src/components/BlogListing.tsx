import { SlidersHorizontal } from 'lucide-react';
import SectionHeading from '@/components/SectionHeading';
import FilterControls from '@/components/FilterControls';
import AppCard from '@/components/AppCard';
import config from '../../.generated/pandoc-data/databases/config.json';

const BLOG_KEY = config.variants.blog;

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
            <div
              key={filterKey}
              className="card card-border card-dash bg-base-100 text-center animate-fade-in flex flex-col items-center justify-center gap-3 p-12"
            >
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
        const byYear = filtered.reduce<Record<number, (typeof items)[0][]>>(
          (acc, p) => {
            const year = new Date(p.date).getFullYear();
            (acc[year] ??= []).push(p);
            return acc;
          },
          {},
        );

        const years = Object.keys(byYear)
          .map(Number)
          .sort((a, b) => b - a);

        return (
          <div key={filterKey} className="space-y-8 animate-fade-in">
            {years.map((year) => (
              <div key={year} className="mb-8">
                <SectionHeading id={`y-${year}`}>{year}</SectionHeading>
                <ul className="grid grid-cols-1 gap-4">
                  {byYear[year].map((p) => (
                    <li key={p.slug} className="list-none">
                      <AppCard
                        variant={BLOG_KEY}
                        title={p.title}
                        url={`${basePath}/${p.slug}`}
                        description={p.excerpt}
                        tags={p.tags}
                        categories={p.categories}
                        readMinutes={p.readMinutes}
                        onCategoryClick={(c) => actions.setActiveType(c)}
                        onTagClick={(t) => actions.toggleTag(t)}
                      />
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
