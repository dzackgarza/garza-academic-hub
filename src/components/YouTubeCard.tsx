import * as React from 'react';
import AppCard from './AppCard';

interface YouTubeCardProps {
  url: string;
  caption: string;
}

const YouTubeCard = ({ url, caption }: YouTubeCardProps) => {
  return <AppCard variant="video" url={url} title={caption} />;
};

export default YouTubeCard;
