import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  FolderOpen,
  Search,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import MeetingCard from '../components/MeetingCard';
import { useWorkspace } from '../context/WorkspaceContext';
import { echoApi } from '../services/api';
import {
  formatDisplayDate,
  formatPriorityLabel,
  formatStatusLabel,
} from '../utils/taskHelpers';
import './DashboardPage.css';
import './DashboardCommand.css';

function formatHoursMinutes(totalMinutes) {
  const mins = Number(totalMinutes) || 0;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function formatDateTimeShort(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function MeetingsPage() {
  const {
    meetings,
    allTasks,
    isLoading,
    openProcessModal,
    openMediaUploadModal,
    openMeetingDetails,
  } = useWorkspace();

  const [searchQuery, setSearchQuery] = useState('');
  const [summary, setSummary] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState('');

  const loadSummary = useCallback(async () => {
    setAnalyticsLoading(true);
    setAnalyticsError('');
    try {
      const data = await echoApi.getDashboardSummary();
      setSummary(data);
    } catch (err) {
      setAnalyticsError(err.message || 'Unable to load meeting intelligence analytics.');
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary, allTasks.length, meetings.length]);

  const filteredMeetings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return meetings;
    return meetings.filter(
      (m) =>
        m.meeting_title.toLowerCase().includes(q) ||
        (m.summary && m.summary.toLowerCase().includes(q)),
    );
  }, [meetings, searchQuery]);

  const kpis = summary?.kpis || {
    meetings_this_week: 0,
    meetings_delta: 0,
    completed_tasks: 0,
    total_tasks: 0,
    completion_rate: 0,
    team_meetings: 0,
    weekly_meeting_minutes: 0,
  };
  const deadlines = summary?.deadlines || {
    overdue_count: 0,
    due_today_count: 0,
    due_this_week_count: 0,
  };
  const upcomingMeetings = summary?.upcoming_meetings || [];
  const upcomingActions = summary?.upcoming_action_items || [];
  const weeklyActivity = summary?.weekly_activity || [];
  const maxDayMeetings = Math.max(...weeklyActivity.map((d) => d.meetings), 1);

  return (
    <div className="cmd-page">
      <div className="echo-container cmd-container">
        {/* Header */}
        <header className="cmd-header">
          <div>
            <h1 className="cmd-greeting">Meetings &amp; Intelligence</h1>
            <p className="cmd-subtitle">
              Track meeting activity, upcoming schedules, action deadlines, summaries, and full
              transcripts.
            </p>
          </div>

          <div className="cmd-header-actions">
            <button type="button" className="btn btn-secondary" onClick={openMediaUploadModal}>
              <FolderOpen size={16} />
              <span>Upload Recording</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={openProcessModal}>
              <Sparkles size={16} />
              <span>Analyze Meeting</span>
            </button>
          </div>
        </header>

        {analyticsError && (
          <div className="dashboard-banner dashboard-banner--error" role="alert">
            <div className="dashboard-banner-left">
              <AlertCircle size={18} />
              <span>{analyticsError}</span>
            </div>
            <button type="button" className="btn btn-secondary btn-xs" onClick={loadSummary}>
              Retry
            </button>
          </div>
        )}

        {/* 1. Four Clickable KPI Cards */}
        {analyticsLoading && !summary ? (
          <section className="cmd-kpi-grid" aria-label="Loading KPIs">
            <div className="cmd-skeleton" />
            <div className="cmd-skeleton" />
            <div className="cmd-skeleton" />
            <div className="cmd-skeleton" />
          </section>
        ) : (
          <section className="cmd-kpi-grid" aria-label="Key meeting metrics">
            <a href="#all-meetings-section" className="cmd-kpi-card">
              <div className="cmd-kpi-top">
                <span className="cmd-kpi-icon cmd-kpi-icon--teal">
                  <Video size={20} />
                </span>
                <span
                  className={`cmd-kpi-badge ${
                    kpis.meetings_delta < 0 ? 'cmd-kpi-badge--coral' : ''
                  }`}
                >
                  {kpis.meetings_delta >= 0
                    ? `+${kpis.meetings_delta} vs last wk`
                    : `${kpis.meetings_delta} vs last wk`}
                </span>
              </div>
              <div>
                <div className="cmd-kpi-value">{kpis.meetings_this_week}</div>
                <div className="cmd-kpi-label">Meetings This Week</div>
              </div>
            </a>

            <Link to="/tasks?status=completed" className="cmd-kpi-card">
              <div className="cmd-kpi-top">
                <span className="cmd-kpi-icon cmd-kpi-icon--deep">
                  <CheckCircle2 size={20} />
                </span>
                <span className="cmd-kpi-badge">{kpis.completion_rate}% done</span>
              </div>
              <div>
                <div className="cmd-kpi-value">{kpis.completed_tasks}</div>
                <div className="cmd-kpi-label">Completed Tasks</div>
              </div>
            </Link>

            <a href="#all-meetings-section" className="cmd-kpi-card">
              <div className="cmd-kpi-top">
                <span className="cmd-kpi-icon cmd-kpi-icon--peach">
                  <Users size={20} />
                </span>
                <span className="cmd-kpi-badge">Multi-speaker</span>
              </div>
              <div>
                <div className="cmd-kpi-value">{kpis.team_meetings}</div>
                <div className="cmd-kpi-label">Team Meetings</div>
              </div>
            </a>

            <Link to="/insights" className="cmd-kpi-card">
              <div className="cmd-kpi-top">
                <span className="cmd-kpi-icon cmd-kpi-icon--coral">
                  <Clock size={20} />
                </span>
                <span className="cmd-kpi-badge">This week</span>
              </div>
              <div>
                <div className="cmd-kpi-value">
                  {formatHoursMinutes(kpis.weekly_meeting_minutes)}
                </div>
                <div className="cmd-kpi-label">Weekly Meeting Hours</div>
              </div>
            </Link>
          </section>
        )}

        {/* 2. Task Deadline Tracking */}
        <section className="cmd-deadline-grid scroll-reveal" aria-label="Task deadline tracker">
          <Link to="/tasks?tab=overdue" className="cmd-deadline-card cmd-deadline-card--overdue">
            <div>
              <div className="cmd-deadline-label">Overdue Tasks</div>
              <div className="cmd-deadline-sub">Needs immediate attention</div>
            </div>
            <span className="cmd-deadline-count cmd-deadline-count--overdue">
              {deadlines.overdue_count}
            </span>
          </Link>

          <Link to="/tasks?deadline=due_today" className="cmd-deadline-card cmd-deadline-card--today">
            <div>
              <div className="cmd-deadline-label">Due Today</div>
              <div className="cmd-deadline-sub">Scheduled for today</div>
            </div>
            <span className="cmd-deadline-count cmd-deadline-count--today">
              {deadlines.due_today_count}
            </span>
          </Link>

          <Link
            to="/tasks?deadline=due_this_week"
            className="cmd-deadline-card cmd-deadline-card--week"
          >
            <div>
              <div className="cmd-deadline-label">Due This Week</div>
              <div className="cmd-deadline-sub">Upcoming 7 days</div>
            </div>
            <span className="cmd-deadline-count cmd-deadline-count--week">
              {deadlines.due_this_week_count}
            </span>
          </Link>
        </section>

        {/* 3. Upcoming Meetings (Next 48h) + Weekly Meeting Activity */}
        <div className="cmd-split scroll-reveal">
          <section className="cmd-panel">
            <div className="cmd-panel-header">
              <div>
                <h2 className="cmd-panel-title">Upcoming Meetings — Next 48 Hours</h2>
                <p className="cmd-panel-sub">Scheduled calendar commitments &amp; reminders</p>
              </div>
              <Link to="/tasks" className="cmd-view-all">
                <span>View Tasks</span>
                <ArrowRight size={13} />
              </Link>
            </div>

            {upcomingMeetings.length === 0 ? (
              <div className="cmd-empty">
                <Calendar size={24} />
                <p>No meetings scheduled within the next 48 hours.</p>
                <Link to="/tasks" className="cmd-view-all">
                  <span>Schedule a Task on Calendar</span>
                </Link>
              </div>
            ) : (
              <div className="cmd-list">
                {upcomingMeetings.map((mtg) => (
                  <div key={mtg.id} className="cmd-row">
                    <div className="cmd-row-main">
                      <div className="cmd-row-title">{mtg.title}</div>
                      <div className="cmd-row-meta">
                        <span>
                          <Calendar size={12} /> {formatDateTimeShort(mtg.start_at)}
                        </span>
                        {mtg.participants?.length > 0 && (
                          <span>
                            <Users size={12} /> {mtg.participants.join(', ')}
                          </span>
                        )}
                        <span>{mtg.type}</span>
                      </div>
                    </div>

                    <div className="cmd-row-actions">
                      <span
                        className={`status-badge ${
                          mtg.status === 'Starting Soon'
                            ? 'status-badge--coral'
                            : 'status-badge--teal'
                        }`}
                      >
                        {mtg.status}
                      </span>
                      {mtg.join_url && (
                        <a
                          href={mtg.join_url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary btn-xs"
                        >
                          <span>Open</span>
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="cmd-panel">
            <div className="cmd-panel-header">
              <div>
                <h2 className="cmd-panel-title">Weekly Meeting Activity</h2>
                <p className="cmd-panel-sub">
                  Meetings conducted per day ({formatHoursMinutes(kpis.weekly_meeting_minutes)}{' '}
                  total)
                </p>
              </div>
              <BarChart3 size={18} color="#136F63" />
            </div>

            <div className="cmd-chart-area" role="img" aria-label="Weekly meeting activity chart">
              {weeklyActivity.map((day) => {
                const isPeak = day.meetings > 0 && day.meetings === maxDayMeetings;
                const heightPct =
                  day.meetings === 0 ? 8 : Math.max(18, Math.round((day.meetings / maxDayMeetings) * 100));
                return (
                  <div key={day.day} className="cmd-chart-col">
                    <div className="cmd-chart-track">
                      <div
                        className={`cmd-chart-bar ${isPeak ? 'is-peak' : ''} ${
                          day.meetings === 0 ? 'is-empty' : ''
                        }`}
                        style={{ height: `${heightPct}%` }}
                        title={`${day.day} (${day.date}): ${day.meetings} meeting(s), ${formatHoursMinutes(
                          day.minutes,
                        )}`}
                      >
                        {day.meetings > 0 ? day.meetings : ''}
                      </div>
                    </div>
                    <span className="cmd-chart-day">{day.day}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* 4. Upcoming Action Items */}
        {upcomingActions.length > 0 && (
          <section className="cmd-panel scroll-reveal">
            <div className="cmd-panel-header">
              <div>
                <h2 className="cmd-panel-title">Upcoming Action Items</h2>
                <p className="cmd-panel-sub">Prioritized tasks connected to meetings &amp; projects</p>
              </div>
              <Link to="/tasks" className="cmd-view-all">
                <span>View All</span>
                <ArrowRight size={13} />
              </Link>
            </div>

            <div className="cmd-list">
              {upcomingActions.map((item) => (
                <Link
                  key={item.id}
                  to={item.meeting_id ? `/meetings/${item.meeting_id}` : '/tasks'}
                  className={`cmd-row ${item.is_overdue || item.is_due_today ? 'is-urgent' : ''}`}
                >
                  <div className="cmd-row-main">
                    <div className="cmd-row-title">{item.title}</div>
                    <div className="cmd-row-meta">
                      <span>{item.project}</span>
                      <span>·</span>
                      <span>{item.assignee}</span>
                      <span>·</span>
                      <span className={item.is_overdue ? 'text-coral-strong' : ''}>
                        {item.due_date ? formatDisplayDate(item.due_date) : 'No due date'}
                      </span>
                    </div>
                  </div>

                  <div className="cmd-row-actions">
                    <span
                      className={`priority-badge priority-badge--${(
                        item.priority || 'medium'
                      ).toLowerCase()}`}
                    >
                      {formatPriorityLabel(item.priority)}
                    </span>
                    <span className="status-badge status-badge--teal">
                      {formatStatusLabel(item.status)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 5. All Meetings with Summary & Transcript */}
        <section id="all-meetings-section" className="dashboard-panel scroll-reveal">
          <div className="page-toolbar">
            <div className="search-input-box">
              <Search size={16} className="search-input-icon" />
              <input
                type="search"
                className="search-input"
                placeholder="Search meetings by title or summary..."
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
                  Analyze First Meeting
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
    </div>
  );
}
