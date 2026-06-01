import { useEffect, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { z } from 'zod';
import AcademicCollection, { type CollectionItem } from '@/components/AcademicCollection';
import GalleryGrid, { type GalleryImage } from '@/components/GalleryGrid';
import BlogListing, { type Post } from '@/components/BlogListing';
import MediaGallery, { type MediaItem } from '@/components/MediaGallery';
import type { TypeDef } from '@/components/FilterControls';

// ---------------------------------------------------------------------------
// Schemas for Fail-Fast Runtime Ingestion Validation
// ---------------------------------------------------------------------------

const typeDefSchema = z.object({
  key: z.string(),
  label: z.string(),
  icon: z.string().optional(),
});

const collectionItemSchema = z.object({
  type: z.string(),
  categories: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  date: z.string().optional(),
  title: z.string().optional(),
  subtitle: z.string().optional(),
  description: z.string().optional(),
  excerpt: z.string().optional(),
  links: z.array(
    z.object({
      label: z.string(),
      href: z.string(),
    })
  ).optional(),
});

const galleryImageSchema = z.object({
  src: z.string(),
  caption: z.string(),
  type: z.string().optional(),
  url: z.string().optional(),
});

const mediaItemSchema = z.object({
  title: z.string().optional(),
  caption: z.string(),
  type: z.enum(['Image', 'Video']),
  url: z.string().optional(),
  src: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

const postSchema = z.object({
  title: z.string(),
  slug: z.string(),
  date: z.string(),
  tags: z.array(z.string()).optional(),
  categories: z.array(z.string()).optional(),
  excerpt: z.string().optional(),
  readMinutes: z.number().optional(),
});

const academicCollectionSchema = z.object({
  items: z.array(collectionItemSchema),
  types: z.array(typeDefSchema).optional(),
  columns: z.union([z.literal(2), z.literal(3)]).optional(),
  rows: z.union([z.literal(2), z.literal(3)]).optional(),
  layout: z.enum(['grid', 'scroller']).optional(),
  filterable: z.boolean().optional(),
});

const galleryGridSchema = z.object({
  images: z.array(galleryImageSchema),
  layout: z.string().optional(),
});

const mediaGallerySchema = z.object({
  items: z.array(mediaItemSchema),
  filterable: z.boolean().optional(),
});

const blogListingSchema = z.object({
  posts: z.array(postSchema),
  basePath: z.string(),
});

// ---------------------------------------------------------------------------
// Registry — validates payload and returns React element
// ---------------------------------------------------------------------------

const registry = {
  AcademicCollection: (data: unknown) => {
    const props = academicCollectionSchema.parse(data);
    return (
      <AcademicCollection
        items={props.items as CollectionItem[]}
        types={props.types as TypeDef[]}
        columns={props.columns}
        rows={props.rows}
        layout={props.layout}
        filterable={props.filterable}
      />
    );
  },
  GalleryGrid: (data: unknown) => {
    const props = galleryGridSchema.parse(data);
    return <GalleryGrid images={props.images as GalleryImage[]} layout={props.layout} />;
  },
  MediaGallery: (data: unknown) => {
    const props = mediaGallerySchema.parse(data);
    return <MediaGallery items={props.items as MediaItem[]} filterable={props.filterable} />;
  },
  BlogListing: (data: unknown) => {
    const props = blogListingSchema.parse(data);
    return <BlogListing posts={props.posts as Post[]} basePath={props.basePath} />;
  },
} as const;

type ComponentName = keyof typeof registry;

// Extend HTMLElement to type our custom react root property
interface HydratedElement extends HTMLElement {
  __reactRoot?: Root;
}

// ---------------------------------------------------------------------------
// Mount / unmount all data-component placeholders inside a container
// ---------------------------------------------------------------------------

export function mountComponents(container: HTMLElement): () => void {
  const elements: HydratedElement[] = [];

  container.querySelectorAll<HydratedElement>('[data-component]').forEach((el) => {
    const componentName = el.getAttribute('data-component');
    if (!componentName || !(componentName in registry)) return;

    const jsonStr = el.getAttribute('data-json');
    if (!jsonStr) return;

    // Fail-fast parse and validate
    const rawData = JSON.parse(jsonStr);
    const renderer = registry[componentName as ComponentName];
    const element = renderer(rawData); // This throws if validation fails

    let root = el.__reactRoot;
    if (!root) {
      root = createRoot(el);
      el.__reactRoot = root;
    }
    root.render(element);
    elements.push(el);
  });

  return () => {
    elements.forEach((el) => {
      if (el.__reactRoot) {
        el.__reactRoot.unmount();
        delete el.__reactRoot;
      }
    });
  };
}

// ---------------------------------------------------------------------------
// Hook — call in a component that renders dangerouslySetInnerHTML
// ---------------------------------------------------------------------------

export function useComponentMount(): React.RefObject<HTMLDivElement | null> {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const cleanup = mountComponents(el);
    return cleanup;
  }, []);

  return containerRef;
}
