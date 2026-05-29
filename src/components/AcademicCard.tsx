import * as React from 'react';
import AppCard, { type AppCardProps } from './AppCard';

export interface AcademicCardProps {
  title: string;
  subtitle?: string;
  description?: string;
  tags?: string[];
  links?: { label: string; href: string }[];
  icon?: 'paper' | 'talk' | 'notes';
  image?: string;
}

const AcademicCard = (props: AcademicCardProps) => {
  return <AppCard variant="academic" {...props} />;
};

export default AcademicCard;
