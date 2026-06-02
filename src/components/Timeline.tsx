import { CheckCircle } from 'lucide-react';
import FilterControls, { type FilterItem } from '@/components/FilterControls';

export interface TimelineEvent {
  date: string;
  title: string;
  description?: string;
  category: string;
  tags?: string[];
  links?: { label: string; href: string }[];
}

interface TimelineProps {
  events: TimelineEvent[];
  filterable?: boolean;
  types?: { key: string; label: string; icon?: string }[];
  variant?: 'snap' | 'vertical';
}

const Timeline = ({
  events,
  filterable = false,
  types,
  variant = 'snap',
}: TimelineProps) => {
  const items: (TimelineEvent & FilterItem)[] = events.map((e) => ({
    ...e,
    type: e.category,
    tags: e.tags ?? [],
  }));

  return (
    <FilterControls items={items} types={types} filterable={filterable}>
      {(filtered) => {
        const filteredEvents = filtered as unknown as TimelineEvent[];
        if (filteredEvents.length === 0) {
          return (
            <p className="text-sm text-muted-foreground">
              No matches. Try clearing some filters.
            </p>
          );
        }

        if (variant === 'vertical') {
          return (
            <ul className="timeline timeline-vertical">
              {filteredEvents.map((event, i) => {
                const isLast = i === filteredEvents.length - 1;
                return (
                  <li key={i}>
                    {i > 0 && <hr />}
                    <div className="timeline-start">{event.date}</div>
                    <div className="timeline-middle">
                      <CheckCircle className="h-5 w-5" />
                    </div>
                    <div className="timeline-end timeline-box">
                      {event.links && event.links.length > 0 ? (
                        <a
                          href={event.links[0].href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="link link-hover"
                        >
                          {event.title}
                        </a>
                      ) : (
                        event.title
                      )}
                    </div>
                    {!isLast && <hr />}
                  </li>
                );
              })}
            </ul>
          );
        }

        return (
          <ul className="timeline timeline-snap-icon max-md:timeline-compact timeline-vertical">
            {filteredEvents.map((event, i) => {
              const isStart = i % 2 === 0;
              const side = isStart ? 'timeline-start' : 'timeline-end';
              const margin = isStart ? 'mb-10 md:text-end' : 'md:mb-10';
              const isFirst = i === 0;
              const isLast = i === filteredEvents.length - 1;

              return (
                <li key={i}>
                  {!isFirst && <hr />}
                  <div className="timeline-middle">
                    <CheckCircle className="h-5 w-5" />
                  </div>
                  <div className={`${side} ${margin}`}>
                    <time className="font-mono italic">{event.date}</time>
                    <div className="text-lg font-black">{event.title}</div>
                    {event.description}
                    {event.links && event.links.length > 0 && (
                      <div
                        className={`mt-1 flex flex-wrap gap-x-3 gap-y-1 ${isStart ? 'justify-start md:justify-end' : 'justify-start'}`}
                      >
                        {event.links.map((link) => (
                          <a
                            key={link.label}
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="link link-hover inline-flex items-center gap-1 text-sm"
                          >
                            {link.label}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                  {!isLast && <hr />}
                </li>
              );
            })}
          </ul>
        );
      }}
    </FilterControls>
  );
};

export default Timeline;
