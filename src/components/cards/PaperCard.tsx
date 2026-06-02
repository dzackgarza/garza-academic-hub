import { ExternalLink } from 'lucide-react';

export interface PaperCardProps {
  title: string;
  description: string;
  image: string;
  tags: string[];
  links: { label: string; href: string }[];
}

const PaperCard = ({ title, description, image, tags, links }: PaperCardProps) => (
  <div className="card bg-base-100 image-full shadow-sm not-prose">
    <figure>
      <img src={image} alt={title} loading="lazy" />
    </figure>
    <div className="card-body">
      <h2 className="card-title">{title}</h2>
      <p>{description}</p>

      {tags.map((tag) => (
        <span key={tag} className="badge badge-sm">
          #{tag}
        </span>
      ))}

      <div className="card-actions justify-end">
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
