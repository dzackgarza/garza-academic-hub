import { ExternalLink } from 'lucide-react';

export interface PaperCardProps {
  title: string;
  description: string;
  image: string;
  tags: string[];
  links: { label: string; href: string }[];
}

const PaperCard = ({ title, description, image, tags, links }: PaperCardProps) => (
  <div className="card bg-base-100 shadow-sm">
    <figure>
      <img src={image} alt={title} loading="lazy" />
    </figure>
    <div className="card-body">
      <h2 className="card-title">{title}</h2>
      <p>{description}</p>
      <div className="card-actions justify-end">
        {tags.map((tag) => (
          <span key={tag} className="badge badge-outline">
            {tag}
          </span>
        ))}
        {links.map((link) => (
          <a
            key={link.label}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="link link-hover"
          >
            <ExternalLink className="w-3 h-3" />
            {link.label}
          </a>
        ))}
      </div>
    </div>
  </div>
);

export default PaperCard;
