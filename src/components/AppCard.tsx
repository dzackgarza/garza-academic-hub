import * as React from 'react';
import { cn } from '@/lib/utils';
import {
  FileText,
  Presentation,
  Play,
  ExternalLink,
  Clock,
  Folder,
  Tag,
} from 'lucide-react';
import config from '../../.generated/pandoc-data/databases/config.json';

export const CARD_VARIANTS = {
  ACADEMIC: config.variants.academic,
  IMAGE: config.variants.image,
  VIDEO: config.variants.video,
  BLOG: config.variants.blog,
} as const;

export type CardVariant = string;

export interface AppCardProps {
  variant: CardVariant;
  title: string;
  subtitle?: string;
  description?: string;
  image?: string;
  tags?: string[];
  // Academic & Blog Specifics
  icon?: 'paper' | 'talk' | 'notes';
  links?: { label: string; href: string }[];
  date?: string;
  readMinutes?: number;
  categories?: string[];
  onCategoryClick?: (category: string) => void;
  onTagClick?: (tag: string) => void;
  // Media Specifics (Image & Video)
  url?: string;
  src?: string; // image source
  className?: string;
}

const iconMap = {
  paper: FileText,
  talk: Presentation,
  notes: FileText,
};

const formatName = (str: string) => {
  if (str.includes(' ')) {
    return str.replace(/\s+/g, ' ');
  }
  return str
    .replace(/([A-Z])/g, ' $1')
    .trim()
    .replace(/\s+/g, ' ');
};

export const AppCard = ({
  variant,
  title,
  subtitle,
  description,
  image,
  tags,
  icon = 'paper',
  links,
  date,
  readMinutes,
  categories,
  onCategoryClick,
  onTagClick,
  url,
  src,
  className,
}: AppCardProps) => {
  // Shared base CSS structure ensuring absolute consistency across the site
  const baseCardClass =
    'card card-border card-sm bg-base-100 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col h-full group';

  // 1. Media Cards (Image / Video)
  if (variant === 'image' || variant === 'video') {
    const isVideo = variant === 'video';
    const clickUrl = isVideo ? url : src;
    const thumbnailSrc = isVideo && url ? youtubeThumbnail(url) : src;

    return (
      <a
        href={clickUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={title}
        className={cn(
          baseCardClass,
          'relative aspect-square cursor-pointer select-none border-border',
          className,
        )}
      >
        {thumbnailSrc ? (
          <img
            src={thumbnailSrc}
            alt={title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-accent">
            <span className="text-xs text-muted-foreground">Image unavailable</span>
          </div>
        )}

        {isVideo && (
          /* Play button overlay */
          <div className="absolute inset-0 flex items-center justify-center opacity-80 group-hover:opacity-100 transition-opacity">
            <div className="rounded-full bg-black/70 p-3">
              <Play className="w-6 h-6 text-white fill-white" />
            </div>
          </div>
        )}

        {/* Caption on hover */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <p className="text-xs text-white leading-tight">{title}</p>
        </div>
      </a>
    );
  }

  // 2. Writing Content Cards (Academic or Blog)
  const isBlog = variant === CARD_VARIANTS.BLOG;
  const Icon = !isBlog && variant === 'academic' ? iconMap[icon] : FileText;

  return (
    <div className={cn(baseCardClass, className)}>
      {image && (
        <div className="aspect-[16/9] w-full overflow-hidden bg-muted border-b border-border">
          <img
            src={image}
            alt=""
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>
      )}
      <div className="card-body p-4 flex flex-col gap-2.5 flex-1 pt-4 min-h-0 min-w-0">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 rounded-md bg-accent p-2 shrink-0 h-8 w-8 flex items-center justify-center">
            <Icon className="w-4 h-4 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            {isBlog && url ? (
              <a
                href={url}
                className="text-sm font-semibold hover:text-link-hover leading-snug hover:underline block truncate"
              >
                {title}
              </a>
            ) : (
              <h3 className="text-sm font-semibold leading-snug">{title}</h3>
            )}
            {subtitle && (
              <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>

        {description && (
          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
            {description}
          </p>
        )}

        {/* Blog Post Meta Rows */}
        {isBlog && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground mt-1">
            {readMinutes !== undefined && (
              <div className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-muted-foreground/60" />
                <span>{readMinutes} min read</span>
              </div>
            )}

            {categories && categories.length > 0 && (
              <>
                <span>&bull;</span>
                <div className="flex gap-1.5 items-center">
                  <Folder className="w-3.5 h-3.5 text-muted-foreground/60" />
                  {categories.map((c) => (
                    <button
                      key={c}
                      onClick={() => onCategoryClick?.(c)}
                      className="font-medium text-muted-foreground hover:text-primary hover:underline transition-colors"
                    >
                      {formatName(c)}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Footer Container (resolves mt-auto split margin vertical alignment bug) */}
        {((tags && tags.length > 0) || (links && links.length > 0)) && (
          <div className="mt-auto pt-2 flex flex-col gap-2">
            {tags && tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {tags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => onTagClick?.(tag)}
                    disabled={!onTagClick}
                    className={cn(
                      'badge badge-sm',
                      onTagClick && 'hover:bg-base-300 cursor-pointer',
                    )}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}

            {links && links.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {links.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-link-hover hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    {link.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

/** Helper to extract YouTube video ID from watch URL */
function extractYouTubeId(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.hostname?.includes('youtube.com')) {
    return parsed.searchParams.get('v');
  }
  if (parsed.hostname === 'youtu.be') {
    return parsed.pathname.slice(1);
  }
  return null;
}

/** Thumbnail URL for a YouTube video ID */
function youtubeThumbnail(url: string): string | null {
  const id = extractYouTubeId(url);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

export default AppCard;
