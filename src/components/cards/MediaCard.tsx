import { Play } from 'lucide-react';

function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname?.includes('youtube.com')) {
      return parsed.searchParams.get('v');
    }
    if (parsed.hostname === 'youtu.be') {
      return parsed.pathname.slice(1);
    }
  } catch {
    /* ignore */
  }
  return null;
}

function youtubeThumbnail(url: string): string | null {
  const id = extractYouTubeId(url);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

interface MediaCardProps {
  type: 'Image' | 'Video';
  src?: string;
  url?: string;
  caption: string;
  tags?: string[];
}

const MediaCard = ({ type, src, url, caption }: MediaCardProps) => {
  const isVideo = type === 'Video';
  const clickUrl = isVideo ? url : src;
  const thumbnailSrc = isVideo && url ? youtubeThumbnail(url) : src;

  return (
    <a
      href={clickUrl}
      target="_blank"
      rel="noopener noreferrer"
      title={caption}
      className="card image-full bg-base-100 shadow-sm"
    >
      <figure>
        <img src={thumbnailSrc ?? ''} alt={caption} loading="lazy" />
      </figure>

      {isVideo && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="rounded-full bg-black/70 p-3">
            <Play className="w-6 h-6 text-white fill-white" />
          </div>
        </div>
      )}

      <div className="card-body justify-end">
        <p>{caption}</p>
      </div>
    </a>
  );
};

export default MediaCard;
