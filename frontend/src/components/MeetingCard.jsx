import { ArrowRight, Calendar, Clock, ListChecks, Sparkles } from 'lucide-react';
import { formatDisplayDate } from '../utils/taskHelpers';

export default function MeetingCard({ meeting, onViewDetails }) {
  const pendingCount = meeting.tasks.filter((t) => t.status === 'pending_approval').length;
  const approvedCount = meeting.tasks.filter((t) => t.status === 'approved').length;
  const completedCount = meeting.tasks.filter((t) => t.status === 'completed').length;

  let badgeLabel = meeting.statusLabel || 'Analyzed';
  let statusClass = 'status-badge--teal';

  if (meeting.tasks.length > 0) {
    if (pendingCount > 0) {
      badgeLabel = `${pendingCount} Pending Approval`;
      statusClass = 'status-badge--coral';
    } else if (completedCount === meeting.tasks.length) {
      badgeLabel = 'Completed';
      statusClass = 'status-badge--teal';
    } else if (approvedCount > 0) {
      badgeLabel = `${approvedCount} Approved`;
      statusClass = 'status-badge--deep';
    }
  }

  return (
    <article className="meeting-card">
      <div className="meeting-card-main">
        <div className="meeting-card-icon" aria-hidden="true">
          <Sparkles size={18} />
        </div>
        <div className="meeting-card-info">
          <div className="meeting-card-top">
            <h3 className="meeting-card-title">{meeting.meeting_title}</h3>
            <span className={`status-badge ${statusClass}`}>{badgeLabel}</span>
          </div>
          {meeting.summary && (
            <p
              style={{
                fontSize: '0.84rem',
                color: 'var(--echo-text-secondary)',
                margin: '0 0 6px',
                lineHeight: 1.45,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {meeting.summary}
            </p>
          )}
          <div className="meeting-card-meta">
            <span>
              <Calendar size={14} />
              {formatDisplayDate(meeting.created_at)}
            </span>
            <span>
              <Clock size={14} />
              {meeting.duration || 'Not specified'}
            </span>
            <span>
              <ListChecks size={14} />
              {meeting.tasks.length} {meeting.tasks.length === 1 ? 'task' : 'tasks'}
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-secondary btn-sm meeting-card-btn"
        onClick={() => onViewDetails(meeting)}
      >
        <span>View Details</span>
        <ArrowRight size={14} />
      </button>
    </article>
  );
}
