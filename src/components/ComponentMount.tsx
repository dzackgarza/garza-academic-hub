import { useEffect, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { z } from 'zod';
import ContentCollection, { type CollectionItem } from '@/components/ContentGallery';
import BlogListing, { type Post } from '@/components/BlogListing';
import MediaGallery, { type MediaItem } from '@/components/MediaGallery';
import PapersListing, { type Paper } from '@/components/PapersListing';
import Timeline, { type TimelineEvent } from '@/components/Timeline';
import TeachingTimeline, { type TeachingEvent } from '@/components/TeachingTimeline';
import type { TypeDef } from '@/components/FilterControls';

// ---------------------------------------------------------------------------
// Schemas for Fail-Fast Runtime Ingestion Validation
// ---------------------------------------------------------------------------

const typeDefSchema = z.strictObject({
  key: z.string(),
  label: z.string(),
  icon: z.string().optional(),
});

const collectionItemSchema = z.strictObject({
  category: z.string(),
  title: z.string(),
  image: z.string(),
  description: z.string(),
  tags: z.array(z.string()),
  links: z.array(z.strictObject({ label: z.string(), href: z.string() })),
});

const paperBase = {
  id: z.string(),
  title: z.string(),
  year: z.number(),
  authors: z.array(z.string()),
  abstract: z.string(),
  image: z.string(),
  tags: z.array(z.string()),
  extras: z.array(z.strictObject({ label: z.string(), href: z.string() })).optional(),
};

const paperSchema = z.discriminatedUnion('status', [
  z.object({ ...paperBase, status: z.literal('Preprint'), arxiv: z.string() }),
  z.object({ ...paperBase, status: z.literal('Published'), arxiv: z.string().optional(), journal: z.string(), doi: z.string() }),
]);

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
  updatedDate: z.string().optional(),
  image: z.string(),
  tags: z.array(z.string()).optional(),
  categories: z.array(z.string()).optional(),
  excerpt: z.string().optional(),
  readMinutes: z.number().optional(),
});

const academicCollectionSchema = z.strictObject({
  items: z.array(collectionItemSchema),
  types: z.array(typeDefSchema).optional(),
  columns: z.union([z.literal(2), z.literal(3)]).optional(),
  rows: z.union([z.literal(2), z.literal(3)]).optional(),
  layout: z.enum(['grid', 'scroller']).optional(),
  filterable: z.boolean().optional(),
});

const papersListingSchema = z.strictObject({
  papers: z.array(paperSchema),
  filterable: z.boolean().optional(),
});

const mediaGallerySchema = z.object({
  items: z.array(mediaItemSchema),
  filterable: z.boolean().optional(),
});

const blogListingSchema = z.object({
  posts: z.array(postSchema),
  basePath: z.string(),
});

const timelineEventSchema = z.object({
  date: z.string(),
  title: z.string(),
  description: z.string(),
  category: z.string(),
  tags: z.array(z.string()).optional(),
  links: z.array(z.object({ label: z.string(), href: z.string() })).optional(),
});

const teachingEventSchema = z.object({
  date: z.string(),
  title: z.string(),
  links: z.array(z.object({ label: z.string(), href: z.string() })),
});

const teachingTimelineSchema = z.object({
  events: z.array(teachingEventSchema),
});

const timelineSchema = z.object({
  events: z.array(timelineEventSchema),
  types: z.array(typeDefSchema).optional(),
  filterable: z.boolean().optional(),
  variant: z.enum(['snap', 'vertical']).optional(),
});

// ---------------------------------------------------------------------------
// Registry — validates payload and returns React element
// ---------------------------------------------------------------------------

const registry = {
  AcademicCollection: (data: unknown) => {
    const props = academicCollectionSchema.parse(data);
    return (
      <ContentCollection
        items={props.items as CollectionItem[]}
        types={props.types as TypeDef[]}
        columns={props.columns}
        rows={props.rows}
        layout={props.layout}
        filterable={props.filterable}
      />
    );
  },
  PapersListing: (data: unknown) => {
    const props = papersListingSchema.parse(data);
    return (
      <PapersListing
        papers={props.papers as Paper[]}
        filterable={props.filterable}
      />
    );
  },
  MediaGallery: (data: unknown) => {
    const props = mediaGallerySchema.parse(data);
    return (
      <MediaGallery items={props.items as MediaItem[]} filterable={props.filterable} />
    );
  },
  BlogListing: (data: unknown) => {
    const props = blogListingSchema.parse(data);
    return <BlogListing posts={props.posts as Post[]} basePath={props.basePath} />;
  },
  TeachingTimeline: (data: unknown) => {
    const props = teachingTimelineSchema.parse(data);
    return <TeachingTimeline events={props.events as TeachingEvent[]} />;
  },
  Timeline: (data: unknown) => {
    const props = timelineSchema.parse(data);
    return (
      <Timeline
        events={props.events as TimelineEvent[]}
        types={props.types as TypeDef[]}
        filterable={props.filterable}
        variant={props.variant}
      />
    );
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
    if (!componentName) {
      throw new Error('data-component placeholder is missing component name');
    }
    if (!(componentName in registry)) {
      throw new Error(`unknown data-component: ${componentName}`);
    }

    const jsonStr = el.getAttribute('data-json');
    if (!jsonStr) {
      throw new Error(`data-component ${componentName} is missing data-json`);
    }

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

export function useComponentMount(dependency?: unknown): React.RefObject<HTMLDivElement | null> {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const cleanup = mountComponents(el);
    return cleanup;
  }, [dependency]);

  return containerRef;
}
