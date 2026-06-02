import { Clock } from 'lucide-react';
import Tag from '@/components/Tag';

export interface BlogPost {
  title: string;
  slug: string;
  date: string;
  tags?: string[];
  categories?: string[];
  excerpt?: string;
  readMinutes?: number;
}

interface BlogCardProps {
  post: BlogPost;
  basePath: string;
  onCategoryClick?: (category: string) => void;
  onTagClick?: (tag: string) => void;
}

const BlogCard = ({ post, basePath, onCategoryClick, onTagClick }: BlogCardProps) => (
  <div className="card bg-base-100 shadow-sm">
    <div className="card-body">
      <h2 className="card-title">
        <a href={`${basePath}/${post.slug}`} className="link link-hover">
          {post.title}
        </a>
      </h2>

      {post.excerpt && <p>{post.excerpt}</p>}

      <div className="flex items-center gap-2 text-sm">
        {post.readMinutes !== undefined && (
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {post.readMinutes} min read
          </span>
        )}

        {post.categories &&
          post.categories.length > 0 &&
          post.categories.map((c) => (
            <Tag
              key={c}
              label={c}
              onClick={onCategoryClick ? () => onCategoryClick(c) : undefined}
            />
          ))}
      </div>

      {post.tags && post.tags.length > 0 && (
        <div className="card-actions justify-end">
          {post.tags.map((tag) => (
            <Tag
              key={tag}
              label={tag}
              onClick={onTagClick ? () => onTagClick(tag) : undefined}
            />
          ))}
        </div>
      )}
    </div>
  </div>
);

export default BlogCard;
