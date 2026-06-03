import { ExternalLink } from 'lucide-react';
import Tag from '@/components/Tag';

export interface DocumentCardProps {
  title: string;
  description: string;
  image: string;
  tags: string[];
  links: { label: string; href: string }[];
}

const DocumentCard = ({ title, description, image, tags, links }: DocumentCardProps) => (
  <div className="card bg-base-100 w-64 shadow-sm">
    <figure>
      <img src={image} alt={title} loading="lazy" />
    </figure>
    <div className="card-body">
      <h2 className="card-title">{title}</h2>
      <p>{description}</p>
      <div className="card-actions justify-start">
        {tags.map((tag) => (
          <Tag key={tag} label={tag} />
        ))}
      </div>
      <div className="card-actions justify-end">
        {links.map((link) => (
          <a
            key={link.label}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="link link-hover inline-flex items-center gap-1"
          >
            <ExternalLink className="w-3 h-3 shrink-0" />
            {link.label}
          </a>
        ))}
      </div>
    </div>
  </div>
);

export default DocumentCard;
