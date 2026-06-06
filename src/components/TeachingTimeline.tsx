import { CheckCircle } from "lucide-react";

export interface TeachingEvent {
  date: string;
  title: string;
  links: { label: string; href: string }[];
}

interface TeachingTimelineProps {
  events: TeachingEvent[];
}

const TeachingTimeline = ({ events }: TeachingTimelineProps) => (
  <ul className="not-prose timeline timeline-vertical">
    {events.map((event, i) => {
      const isLast = i === events.length - 1;
      return (
        <li key={i}>
          {i > 0 && <hr />}
          <div className="timeline-start">{event.date}</div>
          <div className="timeline-middle">
            <CheckCircle className="h-5 w-5" />
          </div>
          <div className="timeline-end timeline-box">
            {event.links.length > 0 ? (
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

export default TeachingTimeline;
