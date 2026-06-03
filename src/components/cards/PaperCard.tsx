import { ExternalLink, FileText } from 'lucide-react';
import Tag from '@/components/Tag';

export interface PaperLink {
  label: string;
  href: string;
}

export interface Paper {
  id: string;
  title: string;
  year: number;
  authors: string[];
  status: string;
  abstract: string;
  image: string;
  tags: string[];
  arxiv?: string;
  links: PaperLink[];
}

interface PaperCardProps {
  paper: Paper;
}

const PaperCard = ({ paper }: PaperCardProps) => (
  <article className="card lg:card-side bg-base-100 shadow-sm hover:bg-base-200 transition-colors">
    <figure className="lg:w-36 shrink-0 bg-base-200">
      <img
        src={paper.image}
        alt={paper.title}
        loading="lazy"
        className="h-full w-full object-cover"
      />
    </figure>
    <div className="card-body gap-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>{paper.year}</span>
        <span className="badge badge-sm badge-outline badge-primary">
          {paper.status}
        </span>
      </div>
      <h2 className="card-title text-lg leading-snug">{paper.title}</h2>
      <p className="text-sm text-base-content/70">{paper.authors.join(', ')}</p>
      <p className="text-sm leading-relaxed text-base-content/80">{paper.abstract}</p>
      <div className="card-actions justify-start">
        {paper.arxiv && (
          <a
            href={`https://arxiv.org/abs/${paper.arxiv}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-sm"
          >
            <FileText className="h-3.5 w-3.5" />
            arXiv:{paper.arxiv}
          </a>
        )}
        {paper.links.map((link) => (
          <a
            key={`${paper.id}-${link.label}`}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline btn-sm"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {link.label}
          </a>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {paper.tags.map((tag) => (
          <Tag key={`${paper.id}-${tag}`} label={tag} />
        ))}
      </div>
    </div>
  </article>
);

export default PaperCard;
