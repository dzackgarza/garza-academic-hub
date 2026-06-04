import { ExternalLink, FileText } from 'lucide-react';
import Tag from '@/components/Tag';

const OWNER_NAME = 'D. Zack Garza';

function formatCoAuthors(authors: string[]): string {
  const coauthors = authors.filter((a) => a !== OWNER_NAME);
  if (coauthors.length === 0) return '';
  if (coauthors.length === 1) return `Joint work with ${coauthors[0]}`;
  const last = coauthors[coauthors.length - 1];
  const rest = coauthors.slice(0, -1).join(', ');
  return `Joint work with ${rest}, and ${last}`;
}

export interface PaperLink {
  label: string;
  href: string;
}

export interface Paper {
  id: string;
  title: string;
  year: number;
  authors: string[];
  status: 'Preprint' | 'Published';
  abstract: string;
  image: string;
  tags: string[];
  arxiv?: string;
  journal?: string;
  doi?: string;
  extras?: PaperLink[];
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
      {paper.journal && (
        <p className="text-sm font-semibold italic text-base-content/90">
          {paper.journal}
        </p>
      )}
      <p className="text-sm text-base-content/70">{formatCoAuthors(paper.authors)}</p>
      <p className="text-sm leading-relaxed text-base-content/80">{paper.abstract}</p>
      <div className="flex flex-wrap items-center gap-4 mt-2">
        {paper.arxiv && (
          <a
            href={`https://arxiv.org/abs/${paper.arxiv}`}
            target="_blank"
            rel="noopener noreferrer"
            className="link link-primary inline-flex items-center gap-1.5 text-sm font-semibold"
          >
            <FileText className="h-4 w-4" />
            arXiv:{paper.arxiv}
          </a>
        )}
        {paper.doi && (
          <a
            href={`https://doi.org/${paper.doi}`}
            target="_blank"
            rel="noopener noreferrer"
            className="link link-primary inline-flex items-center gap-1.5 text-sm font-semibold"
          >
            <ExternalLink className="h-4 w-4" />
            DOI:{paper.doi}
          </a>
        )}
        {paper.extras?.map((link) => (
          <a
            key={`${paper.id}-${link.label}`}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="link link-primary inline-flex items-center gap-1.5 text-sm font-semibold"
          >
            <ExternalLink className="h-4 w-4" />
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
