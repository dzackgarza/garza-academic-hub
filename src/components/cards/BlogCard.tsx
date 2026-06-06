import { Calendar, Clock } from "lucide-react";
import Tag from "@/components/Tag";

export interface BlogPost {
  title: string;
  slug: string;
  date: string;
  updatedDate?: string;
  image: string;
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

const formatDate = (d: string) =>
  new Date(d).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

const BlogCard = ({ post, basePath }: BlogCardProps) => (
  <a
    href={`${basePath}/${post.slug}`}
    className="card sm:card-side hover:bg-base-200 transition-colors bg-base-100 shadow-sm"
  >
    <figure className="w-24 shrink-0">
      <img src={post.image} alt={post.title} loading="lazy" />
    </figure>
    <div className="card-body">
      <h2 className="card-title">{post.title}</h2>
      {post.excerpt && <p>{post.excerpt}</p>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Calendar className="w-3 h-3" />
          {formatDate(post.date)}
        </span>
        {post.updatedDate && post.updatedDate !== post.date && (
          <span className="inline-flex items-center gap-1">
            <span className="opacity-50">updated</span>
            {formatDate(post.updatedDate)}
          </span>
        )}
        {post.readMinutes !== undefined && (
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {post.readMinutes} min read
          </span>
        )}
      </div>
      <div className="card-actions justify-end">
        {post.categories?.map((c) => (
          <Tag key={c} label={c} />
        ))}
        {post.tags?.map((t) => (
          <Tag key={t} label={t} />
        ))}
      </div>
    </div>
  </a>
);

export default BlogCard;
