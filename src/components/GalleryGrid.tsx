import PaginatedScroller from '@/components/PaginatedScroller';
import YouTubeCard from '@/components/YouTubeCard';
import AppCard from '@/components/AppCard';

interface GalleryImage {
  src: string;
  caption: string;
  type?: string;
  url?: string;
}

interface GalleryGridProps {
  images: GalleryImage[];
  layout?: string;
  columns?: number;
  rows?: number;
}

function isYouTube(item: GalleryImage): boolean {
  return item.type === 'youtube';
}

const GalleryGrid = ({ images, layout = 'grid', columns = 4, rows = 1 }: GalleryGridProps) => {
  if (layout === 'scroller') {
    return (
      <PaginatedScroller
        items={images}
        columns={columns}
        rows={rows}
        pageClass="pr-1"
        gridClass="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3"
        renderItem={(item) =>
          isYouTube(item) ? (
            <YouTubeCard url={item.url!} caption={item.caption} />
          ) : (
            <AppCard variant="image" src={item.src} title={item.caption} />
          )
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      {images.map((item) =>
        isYouTube(item) ? (
          <YouTubeCard key={item.url} url={item.url!} caption={item.caption} />
        ) : (
          <AppCard key={item.src} variant="image" src={item.src} title={item.caption} />
        ),
      )}
    </div>
  );
};

export default GalleryGrid;
