import { useState } from 'react';
import FilterControls, { type FilterItem } from '@/components/FilterControls';
import MediaCard from '@/components/cards/MediaCard';
import PaginatedScroller from '@/components/PaginatedScroller';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

// ---------------------------------------------------------------------------
// Data shapes
// ---------------------------------------------------------------------------

export interface MediaItem extends FilterItem {
  type: 'Image' | 'Video';
  src?: string;
  url?: string;
  caption: string;
  tags: string[];
}

interface MediaGalleryProps {
  items: MediaItem[];
  filterable?: boolean;
}

// ---------------------------------------------------------------------------
// Image tile with lightbox trigger
// ---------------------------------------------------------------------------

const ImageTile = ({
  item,
  onOpen,
}: {
  item: MediaItem;
  onOpen: (item: MediaItem) => void;
}) => (
  <button
    type="button"
    onClick={() => onOpen(item)}
    title={item.caption}
    className="group relative aspect-square overflow-hidden rounded-md border bg-muted block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
  >
    <img
      src={item.src}
      alt={item.caption}
      loading="lazy"
      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
    />
    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
      <p className="text-xs text-white leading-tight line-clamp-2">{item.caption}</p>
    </div>
  </button>
);

// ---------------------------------------------------------------------------
// Lightbox dialog
// ---------------------------------------------------------------------------

const LightboxDialog = ({
  item,
  onClose,
}: {
  item: MediaItem | null;
  onClose: () => void;
}) => (
  <Dialog
    open={item !== null}
    onOpenChange={(open) => {
      if (!open) onClose();
    }}
  >
    <DialogContent className="max-w-4xl w-full p-2 sm:p-4 bg-black/95 border-0">
      <DialogTitle className="text-sm font-normal text-white/80 px-2 pb-1">
        {item?.caption ?? ''}
      </DialogTitle>
      {item?.src && (
        <img
          src={item.src}
          alt={item.caption}
          className="w-full h-auto max-h-[80vh] object-contain rounded"
        />
      )}
    </DialogContent>
  </Dialog>
);

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

const MediaGallery = ({ items, filterable = true }: MediaGalleryProps) => {
  const [lightboxItem, setLightboxItem] = useState<MediaItem | null>(null);

  return (
    <>
      <FilterControls
        items={items}
        filterable={filterable}
        searchable={true}
        typeLabel="Type"
        typeLayout="tabs"
      >
        {(filtered) =>
          filtered.length > 0 ? (
            <PaginatedScroller
              items={filtered}
              columns={4}
              rows={2}
              pageClass="pr-1"
              gridClass="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3"
              renderItem={(item, idx) =>
                item.type === 'Video' ? (
                  <MediaCard
                    key={item.url ?? idx}
                    type="Video"
                    url={item.url!}
                    caption={item.caption}
                  />
                ) : (
                  <ImageTile
                    key={item.src ?? idx}
                    item={item}
                    onOpen={setLightboxItem}
                  />
                )
              }
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              No media matches your current filters.
            </p>
          )
        }
      </FilterControls>

      <LightboxDialog item={lightboxItem} onClose={() => setLightboxItem(null)} />
    </>
  );
};

export default MediaGallery;
