import { useMemo, useState } from 'react';
import { FileText, Search, Sparkles } from 'lucide-react';
import MeetingCard from '../components/MeetingCard';
import { useWorkspace } from '../context/WorkspaceContext';
import './DashboardPage.css';

export default function MeetingsPage() {
  const { meetings, isLoading, openProcessModal, openMeetingDetails } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredMeetings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return meetings;
    return meetings.filter((m) => m.meeting_title.toLowerCase().includes(q));
  }, [meetings, searchQuery]);

  return (
    <div className="echo-container workspace-page-pad">
      <section className="welcome-section">
        <div>
          <h1 className="welcome-title">Meetings</h1>
          <p className="welcome-subtitle">
            Browse processed transcripts, inspect extracted tasks, or analyze a new meeting.
          </p>
        </div>

        <button type="button" className="btn btn-primary" onClick={openProcessModal}>
          <Sparkles size={17} />
          <span>Process Meeting</span>
        </button>
      </section>

      <section className="dashboard-panel">
        <div className="page-toolbar">
          <div className="search-input-box">
            <Search size={16} className="search-input-icon" />
            <input
              type="search"
              className="search-input"
              placeholder="Search meetings by title..."
              aria-label="Search meetings"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <span className="panel-count-pill">
            Showing {filteredMeetings.length} of {meetings.length} Meetings
          </span>
        </div>

        {isLoading ? (
          <div className="empty-state-box">
            <p>Loading meetings from backend...</p>
          </div>
        ) : filteredMeetings.length === 0 ? (
          <div className="empty-state-box">
            <FileText size={28} />
            <p>
              {meetings.length === 0
                ? 'No meetings processed yet. Submit a transcript to extract your first tasks.'
                : 'No meetings match your search.'}
            </p>
            {meetings.length === 0 && (
              <button type="button" className="btn btn-primary btn-xs" onClick={openProcessModal}>
                Process First Meeting
              </button>
            )}
          </div>
        ) : (
          <div className="meetings-list">
            {filteredMeetings.map((meeting) => (
              <MeetingCard
                key={meeting.meeting_id}
                meeting={meeting}
                onViewDetails={openMeetingDetails}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
