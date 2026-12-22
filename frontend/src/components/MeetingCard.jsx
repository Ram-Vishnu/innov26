import { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  ListChecks,
  MessageSquareText,
  Sparkles,
} from 'lucide-react';
import { echoApi } from '../services/api';
import { formatDisplayDate } from '../utils/taskHelpers';

export default function MeetingCard({ meeting, onViewDetails }) {
  const [expanded, setExpanded] = useState(false);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');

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

  const handleTogglePreview = async () => {
    const next = !expanded;
    setExpanded(next);
    if (next && !detail && !loadingDetail) {
      setLoadingDetail(true);
      setDetailError('');
      try {
        const res = await echoApi.getMeeting(meeting.meeting_id);
        setDetail(res);
      } catch (err) {
        setDetailError(err.message || 'Unable to load transcript.');
      } finally {
        setLoadingDetail(false);
      }
    }
  };

  const summaryText = detail?.summary || meeting.summary;
  const segments = detail?.transcript_segments || [];
  const rawTranscript = detail?.transcript || '';

  return (
    <div className="meeting-card-wrap">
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
            {summaryText && (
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
                {summaryText}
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

        <div className="meeting-card-actions-group">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleTogglePreview}
            aria-expanded={expanded}
          >
            <MessageSquareText size={14} />
            <span>{expanded ? 'Hide Summary & Transcript' : 'Summary & Transcript'}</span>
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          <button
            type="button"
            className="btn btn-primary btn-sm meeting-card-btn"
            onClick={() => onViewDetails(meeting)}
          >
            <span>View Details</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </article>

      {expanded && (
        <div className="meeting-card-drawer">
          <div className="meeting-drawer-grid">
            <div className="meeting-drawer-block">
              <h4 className="meeting-drawer-label">
                <FileText size={14} />
                <span>Meeting Summary</span>
              </h4>
              <p className="meeting-drawer-text">
                {summaryText || 'No summary generated for this meeting yet.'}
              </p>
            </div>

            <div className="meeting-drawer-block">
              <h4 className="meeting-drawer-label">
                <MessageSquareText size={14} />
                <span>Transcript</span>
              </h4>
              {loadingDetail ? (
                <p className="meeting-drawer-text">Loading transcript...</p>
              ) : detailError ? (
                <p className="meeting-drawer-text">{detailError}</p>
              ) : segments.length > 0 ? (
                <div className="meeting-transcript-scroll">
                  {segments.map((seg, idx) => (
                    <div key={idx} className="meeting-transcript-line">
                      {seg.timestamp && (
                        <span className="meeting-transcript-time">[{seg.timestamp}]</span>
                      )}
                      {seg.speaker && (
                        <span className="meeting-transcript-speaker">{seg.speaker}:</span>
                      )}
                      <span>{seg.text}</span>
                    </div>
                  ))}
                </div>
              ) : rawTranscript ? (
                <div className="meeting-transcript-scroll">
                  <p className="meeting-drawer-text" style={{ whiteSpace: 'pre-wrap' }}>
                    {rawTranscript}
                  </p>
                </div>
              ) : (
                <p className="meeting-drawer-text">No transcript available for this meeting.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
