import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Clock, FileText, FolderOpen, Sparkles, Video } from 'lucide-react';
import DashboardHeroCarousel from '../components/DashboardHeroCarousel';
import uploadFallbackIllustration from '../assets/echo-upload-illustration.svg';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatDisplayDate } from '../utils/taskHelpers';
import './DashboardPage.css';

const UPLOAD_SECTION_IMAGE =
  'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=1000&q=85';

function getMeetingBadge(meeting) {
  const pendingCount = meeting.tasks.filter((t) => t.status === 'pending_approval').length;
  const approvedCount = meeting.tasks.filter((t) => t.status === 'approved').length;
  const completedCount = meeting.tasks.filter((t) => t.status === 'completed').length;

  if (meeting.tasks.length === 0) {
    return { label: 'Analyzed', cls: 'status-badge--teal' };
  }
  if (pendingCount > 0) {
    return { label: `${pendingCount} Pending Approval`, cls: 'status-badge--coral' };
  }
  if (completedCount === meeting.tasks.length) {
    return { label: 'Completed', cls: 'status-badge--teal' };
  }
  if (approvedCount > 0) {
    return { label: `${approvedCount} Approved`, cls: 'status-badge--deep' };
  }
  return { label: 'Reviewed', cls: 'status-badge--teal' };
}

export default function DashboardPage() {
  const {
    meetings,
    isLoading,
    openProcessModal,
    openMediaUploadModal,
    openMeetingDetails,
  } = useWorkspace();

  const recentMeetings = meetings.slice(0, 4);

  return (
    <div className="dash-fullpage">
      {/* 1. Full-Width Hero Section with Elaborate Ambient Background */}
      <section className="dash-hero-band">
        <div className="dash-hero-glow dash-hero-glow--teal" aria-hidden="true" />
        <div className="dash-hero-glow dash-hero-glow--peach" aria-hidden="true" />

        <div className="dash-wide-container dash-hero-grid">
          <div className="dash-hero-content">
            <h1 className="dash-hero-heading">
              Meetings are conversations.{' '}
              <span className="dash-hero-highlight">ECHO turns them into action.</span>
            </h1>

            <p className="dash-hero-desc">
              Capture discussions, verify evidence-backed insights, approve tasks, and synchronize
              deadlines seamlessly across Jira and Google Calendar.
            </p>

            <div className="dash-hero-actions">
              <button type="button" className="btn btn-primary" onClick={openProcessModal}>
                <Sparkles size={17} />
                <span>Analyze Meeting</span>
              </button>
              <Link to="/meetings" className="btn btn-secondary">
                <Video size={17} />
                <span>View Meetings</span>
              </Link>
            </div>
          </div>

          <DashboardHeroCarousel />
        </div>
      </section>

      {/* 2. Full-Width Upload Your Meeting Section (Open Layout, No Box Card) */}
      <section className="dash-upload-band" aria-labelledby="upload-meeting-heading">
        <div className="dash-upload-accent dash-upload-accent--left" aria-hidden="true" />
        <div className="dash-upload-accent dash-upload-accent--right" aria-hidden="true" />

        <div className="dash-wide-container dash-upload-grid">
          <div className="dash-upload-media scroll-reveal scroll-reveal--left">
            <img
              src={UPLOAD_SECTION_IMAGE}
              alt="Studio microphone ready for meeting recording upload"
              className="dash-upload-photo"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = uploadFallbackIllustration;
              }}
            />
          </div>

          <div className="dash-upload-copy scroll-reveal scroll-reveal--right">
            <span className="dash-eyebrow">Recorded Meeting Upload</span>
            <h2 id="upload-meeting-heading" className="dash-upload-heading">
              Upload Your Meeting
            </h2>
            <p className="dash-upload-desc">
              Upload recorded meetings in MP4, MOV, MP3, or WAV format to generate structured
              summaries and extract actionable tasks for your team.
            </p>

            <div className="dash-upload-actions">
              <button type="button" className="btn btn-coral" onClick={openMediaUploadModal}>
                <FolderOpen size={17} />
                <span>Choose File</span>
              </button>
              <span className="dash-upload-formats">MP4, MOV, MP3 &amp; WAV supported</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Full-Width Recent Meetings Section (Clean Open Rows) */}
      <section className="dash-recent-band">
        <div className="dash-wide-container">
          <div className="dash-recent-header scroll-reveal">
            <div>
              <h2 className="dash-recent-heading">Recent Meetings</h2>
              <p className="dash-recent-sub">
                Latest processed meetings with date, duration, and approval status
              </p>
            </div>

            <Link to="/meetings" className="panel-link-btn">
              <span>View All</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          {isLoading ? (
            <div className="empty-state-box">
              <p>Loading recent meetings...</p>
            </div>
          ) : recentMeetings.length === 0 ? (
            <div className="empty-state-box">
              <FileText size={28} />
              <p>No meetings yet. Upload a recording or process a transcript above to begin.</p>
            </div>
          ) : (
            <div className="recent-meetings-rows">
              {recentMeetings.map((meeting, idx) => {
                const badge = getMeetingBadge(meeting);
                return (
                  <article
                    key={meeting.meeting_id}
                    className="recent-meeting-row scroll-reveal"
                    style={{ '--reveal-delay': `${idx * 70}ms` }}
                  >
                    <div className="recent-meeting-left">
                      <div className="recent-meeting-icon" aria-hidden="true">
                        <Sparkles size={18} />
                      </div>
                      <div className="recent-meeting-info">
                        <h3 className="recent-meeting-title">{meeting.meeting_title}</h3>
                        <div className="recent-meeting-meta">
                          <span>
                            <Calendar size={14} />
                            {formatDisplayDate(meeting.created_at)}
                          </span>
                          <span>
                            <Clock size={14} />
                            {meeting.duration || 'Not specified'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="recent-meeting-right">
                      <span className={`status-badge ${badge.cls}`}>{badge.label}</span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openMeetingDetails(meeting)}
                      >
                        <span>View Details</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
