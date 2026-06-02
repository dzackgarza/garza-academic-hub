import { SlidersHorizontal } from 'lucide-react';
import FilterControls from '@/components/FilterControls';
import BlogCard, { type BlogPost } from '@/components/cards/BlogCard';

export { type BlogPost as Post };

interface BlogListingProps {
  posts: BlogPost[];
  basePath: string;
}

const BlogListing = ({ posts, basePath }: BlogListingProps) => {
  const items = posts.map((p) => ({
    ...p,
    type: p.categories?.[0] || 'Uncategorized',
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
      {(filtered, filterKey) => {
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

        return (
          <div
            key={filterKey}
            className="not-prose grid grid-cols-1 gap-4 animate-fade-in"
          >
            {filtered.map((p) => (
              <BlogCard key={p.slug} post={p} basePath={basePath} />
            ))}
          </div>
        );
      }}
    </FilterControls>
  );
};

export default BlogListing;
