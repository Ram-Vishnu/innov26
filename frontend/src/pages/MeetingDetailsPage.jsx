import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CalendarClock,
  Check,
  Clock,
  ExternalLink,
  FileText,
  FileVideo,
  GitBranch,
  ListChecks,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { echoApi } from '../services/api';
import {
  formatLongDate,
  formatPriorityLabel,
  formatStatusLabel,
} from '../utils/taskHelpers';
import './MeetingDetailsPage.css';

function getApprovalBadgeClass(status) {
  if (status === 'approved') return 'task-approval-badge--approved';
  if (status === 'completed') return 'task-approval-badge--completed';
  if (status === 'rejected') return 'task-approval-badge--rejected';
  return 'task-approval-badge--pending';
}

function getSyncChipClass(syncStatus) {
  if (syncStatus === 'synced') return 'sync-chip--synced';
  if (syncStatus === 'failed') return 'sync-chip--failed';
  return 'sync-chip--pending';
}

function highlightQuery(text, query) {
  if (!query || !query.trim()) return text;
  const escaped = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = String(text).split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, idx) =>
    part.toLowerCase() === query.trim().toLowerCase() ? (
      <mark key={idx} className="transcript-highlight">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export default function MeetingDetailsPage() {
  const { meetingId } = useParams();
  const videoRef = useRef(null);
  const {
    allTasks,
    busyTaskId,
    syncDetailsByTaskId,
    approveTask,
    rejectTask,
    deleteTask,
    openEditModal,
    openCreateTaskModal,
    pushToJira,
    openScheduleModal,
    cancelCalendarEvent,
  } = useWorkspace();

  const [meetingDetail, setMeetingDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [detailError, setDetailError] = useState('');
  const [transcriptQuery, setTranscriptQuery] = useState('');
  const [videoUrl, setVideoUrl] = useState(null);
  const [videoName, setVideoName] = useState('');
  const [activeSegmentIdx, setActiveSegmentIdx] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadMeeting() {
      setLoadingDetail(true);
      setDetailError('');
      try {
        const data = await echoApi.getMeeting(meetingId);
        if (!active) return;
        setMeetingDetail(data);
      } catch (err) {
        if (!active) return;
        setDetailError(err.message || 'Failed to load meeting details.');
      } finally {
        if (active) setLoadingDetail(false);
      }
    }
    loadMeeting();
    return () => {
      active = false;
    };
  }, [meetingId]);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  const relatedTasks = useMemo(() => {
    const contextTasks = allTasks.filter((t) => String(t.meeting_id) === String(meetingId));
    if (contextTasks.length > 0 || !meetingDetail) return contextTasks;
    return meetingDetail.tasks || [];
  }, [allTasks, meetingDetail, meetingId]);

  const allSegments = useMemo(
    () => meetingDetail?.transcript_segments || [],
    [meetingDetail],
  );

  const uniqueSpeakers = useMemo(() => {
    const set = new Set(allSegments.map((s) => s.speaker).filter(Boolean));
    return Array.from(set);
  }, [allSegments]);

  const segments = useMemo(() => {
    const q = transcriptQuery.trim().toLowerCase();
    if (!q) return allSegments;
    return allSegments.filter(
      (s) =>
        String(s.text || '').toLowerCase().includes(q) ||
        String(s.speaker || '').toLowerCase().includes(q),
    );
  }, [allSegments, transcriptQuery]);

  const handleVideoFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const nextUrl = URL.createObjectURL(file);
    setVideoUrl(nextUrl);
    setVideoName(file.name);
  };

  const handleSeekTimestamp = (seconds, idx) => {
    setActiveSegmentIdx(idx);
    if (videoRef.current) {
      videoRef.current.currentTime = Number(seconds) || 0;
      videoRef.current.play().catch(() => {});
    }
  };

  if (loadingDetail) {
    return (
      <div className="echo-container meeting-details-page">
        <div className="meeting-section-card">
          <p className="meeting-summary-text">Loading meeting summary and transcript...</p>
        </div>
      </div>
    );
  }

  if (detailError || !meetingDetail) {
    return (
      <div className="echo-container meeting-details-page">
        <Link to="/meetings" className="meeting-back-link">
          <ArrowLeft size={16} />
          <span>Back to Meetings</span>
        </Link>
        <div className="meeting-section-card">
          <h1 className="meeting-section-title">Meeting not found</h1>
          <p className="meeting-summary-text">
            {detailError || `We couldn't find meeting #${meetingId}.`}
          </p>
        </div>
      </div>
    );
  }

  const keyDiscussions = Array.isArray(meetingDetail.key_discussions)
    ? meetingDetail.key_discussions
    : [];
  const decisions = Array.isArray(meetingDetail.decisions) ? meetingDetail.decisions : [];

  return (
    <div className="echo-container meeting-details-page">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <Link to="/meetings" className="meeting-back-link">
          <ArrowLeft size={16} />
          <span>Back to Meetings</span>
        </Link>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <a href="#meeting-summary-heading" className="panel-link-btn">
            Summary
          </a>
          <a href="#transcript-section-heading" className="panel-link-btn">
            <FileText size={14} />
            <span>Transcript</span>
          </a>
          <a href="#extracted-tasks-heading" className="panel-link-btn">
            <ListChecks size={14} />
            <span>Tasks ({relatedTasks.length})</span>
          </a>
        </div>
      </div>

      {/* 1. Meeting Header */}
      <header className="meeting-header-card">
        <span className="meeting-header-eyebrow">Meeting Summary &amp; Transcript</span>
        <h1 className="meeting-header-title">{meetingDetail.title}</h1>
        <div className="meeting-header-meta">
          <span>
            <Calendar size={16} />
            Date: {formatLongDate(meetingDetail.created_at)}
          </span>
          <span>
            <Clock size={16} />
            Duration: {meetingDetail.duration || 'Not specified'}
          </span>
          {uniqueSpeakers.length > 0 && (
            <span>
              <Users size={16} />
              Speakers: {uniqueSpeakers.join(', ')}
            </span>
          )}
          <span>
            <ListChecks size={16} />
            {relatedTasks.length} {relatedTasks.length === 1 ? 'task' : 'tasks'} extracted
          </span>
        </div>
      </header>

      {/* 2. Meeting Summary */}
      <section className="meeting-section-card" aria-labelledby="meeting-summary-heading">
        <h2 id="meeting-summary-heading" className="meeting-section-title">
          Meeting Summary
        </h2>
        <p className="meeting-summary-text">
          {meetingDetail.summary || 'No summary is available for this meeting yet.'}
        </p>
      </section>

      {/* 3. Key Discussions & Decisions */}
      <div className="meeting-two-col">
        <section className="meeting-section-card">
          <h2 className="meeting-section-title">Key Discussions</h2>
          {keyDiscussions.length === 0 ? (
            <p className="meeting-summary-text">No key discussion points recorded.</p>
          ) : (
            <ul className="meeting-decisions-list">
              {keyDiscussions.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
        </section>

        <section className="meeting-section-card">
          <h2 className="meeting-section-title">Key Decisions</h2>
          {decisions.length === 0 ? (
            <p className="meeting-summary-text">No final decisions were noted in this meeting.</p>
          ) : (
            <ul className="meeting-decisions-list">
              {decisions.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* 4. Complete Transcript (Immediately Visible for Easy Reading) */}
      <section className="meeting-section-card" aria-labelledby="transcript-section-heading">
        <div className="transcript-header-row">
          <div>
            <h2 id="transcript-section-heading" className="meeting-section-title">
              Complete Transcript
            </h2>
            <p className="transcript-accordion-sub">
              Read the full conversation with speaker names and timestamps. Search below or click
              any timestamp to jump to that moment in the recording.
            </p>
          </div>

          <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
            <FileVideo size={15} />
            <span>{videoName ? 'Change Recording' : 'Load Video / Audio'}</span>
            <input type="file" accept="video/*,audio/*" onChange={handleVideoFileChange} hidden />
          </label>
        </div>

        {videoUrl && (
          <div className="meeting-video-wrap">
            <video ref={videoRef} src={videoUrl} controls className="meeting-video-player" />
            <div className="meeting-video-caption">Playing: {videoName}</div>
          </div>
        )}

        <div className="search-input-box" style={{ maxWidth: '100%' }}>
          <Search size={16} className="search-input-icon" />
          <input
            type="search"
            className="search-input"
            placeholder="Search transcript by speaker or keyword..."
            value={transcriptQuery}
            onChange={(e) => setTranscriptQuery(e.target.value)}
          />
        </div>

        {segments.length > 0 ? (
          <div className="transcript-segments-list">
            {segments.map((seg, idx) => (
              <div
                key={`${seg.timestamp}-${idx}`}
                className={`transcript-segment-row ${
                  activeSegmentIdx === idx ? 'is-active' : ''
                }`}
              >
                <button
                  type="button"
                  className="transcript-timestamp-btn"
                  onClick={() => handleSeekTimestamp(seg.seconds, idx)}
                  title={videoUrl ? `Jump video to ${seg.timestamp}` : `Timestamp ${seg.timestamp}`}
                >
                  {seg.timestamp}
                </button>
                <div className="transcript-segment-body">
                  <span className="transcript-speaker-name">
                    {highlightQuery(seg.speaker, transcriptQuery)}
                  </span>
                  <p className="transcript-segment-text">
                    {highlightQuery(seg.text, transcriptQuery)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : meetingDetail.transcript ? (
          <div className="full-transcript-box">{meetingDetail.transcript}</div>
        ) : (
          <p className="meeting-summary-text">
            {transcriptQuery.trim()
              ? `No transcript lines match "${transcriptQuery}".`
              : 'No transcript text available for this meeting.'}
          </p>
        )}
      </section>

      {/* 5. Extracted Tasks */}
      <section className="extracted-tasks-section" aria-labelledby="extracted-tasks-heading">
        <div className="extracted-tasks-header">
          <h2 id="extracted-tasks-heading" className="meeting-section-title">
            Extracted Tasks ({relatedTasks.length})
          </h2>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Link to="/tasks" className="panel-link-btn">
              View Team Assignments
            </Link>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openCreateTaskModal(meetingDetail.id)}
            >
              <Plus size={15} />
              <span>Add Task</span>
            </button>
          </div>
        </div>

        {relatedTasks.length === 0 ? (
          <div className="meeting-section-card">
            <p className="meeting-summary-text">No tasks extracted for this meeting yet.</p>
          </div>
        ) : (
          <div className="extracted-tasks-list">
            {relatedTasks.map((task, index) => {
              const isBusy = busyTaskId === task.id;
              const syncDetails = syncDetailsByTaskId[task.id];
              const jiraError = syncDetails?.jira?.error;
              const calError = syncDetails?.calendar?.error;

              return (
                <article key={task.id} className="extracted-task-card">
                  <h3 className="extracted-task-title">
                    Task {index + 1}: {task.title}
                  </h3>

                  <div className="extracted-task-badge-row">
                    <span className={`task-approval-badge ${getApprovalBadgeClass(task.status)}`}>
                      {formatStatusLabel(task.status)}
                    </span>
                  </div>

                  <ul className="extracted-task-bullets">
                    <li>
                      <strong>Assigned to:</strong> {task.assignee || 'Unassigned'}
                    </li>
                    <li>
                      <strong>Priority:</strong> {formatPriorityLabel(task.priority)}
                    </li>
                    <li>
                      <strong>Deadline:</strong>{' '}
                      {task.due_date ? formatLongDate(task.due_date) : 'Not specified'}
                    </li>
                    <li>
                      <strong>Evidence:</strong> {task.evidence || 'Not specified'}
                    </li>
                  </ul>

                  <div className="task-sync-details">
                    <div className="task-sync-chips">
                      <span className={`sync-chip ${getSyncChipClass(task.jira_sync_status)}`}>
                        <GitBranch size={12} />
                        {task.jira_issue_url ? (
                          <a
                            href={task.jira_issue_url}
                            target="_blank"
                            rel="noreferrer"
                            className="sync-external-link"
                          >
                            <span>Jira: {task.jira_issue_id}</span>
                            <ExternalLink size={11} />
                          </a>
                        ) : (
                          <span>Jira: {task.jira_issue_id || task.jira_sync_status}</span>
                        )}
                      </span>

                      <span className={`sync-chip ${getSyncChipClass(task.calendar_sync_status)}`}>
                        <Calendar size={12} />
                        {task.calendar_event_link ? (
                          <a
                            href={task.calendar_event_link}
                            target="_blank"
                            rel="noreferrer"
                            className="sync-external-link"
                          >
                            <span>Calendar: Scheduled</span>
                            <ExternalLink size={11} />
                          </a>
                        ) : (
                          <span>
                            Calendar:{' '}
                            {task.calendar_event_id ? 'Scheduled' : task.calendar_sync_status}
                          </span>
                        )}
                      </span>
                    </div>

                    {jiraError && <div className="task-sync-error">Jira error: {jiraError}</div>}
                    {calError && (
                      <div className="task-sync-error">Calendar error: {calError}</div>
                    )}
                  </div>

                  <div className="extracted-task-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={isBusy || task.status === 'approved' || task.status === 'completed'}
                      onClick={() => approveTask(task.id)}
                    >
                      <Check size={15} />
                      <span>
                        {isBusy
                          ? 'Working...'
                          : task.status === 'approved'
                            ? 'Approved'
                            : 'Approve'}
                      </span>
                    </button>

                    <button
                      type="button"
                      className="btn btn-coral-outline btn-sm"
                      disabled={isBusy || task.status === 'rejected' || task.status === 'completed'}
                      onClick={() => rejectTask(task.id)}
                    >
                      <X size={15} />
                      <span>{task.status === 'rejected' ? 'Rejected' : 'Reject'}</span>
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={isBusy}
                      onClick={() => openEditModal(task)}
                    >
                      <Pencil size={14} />
                      <span>Edit</span>
                    </button>

                    {!task.jira_issue_id && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={isBusy}
                        onClick={() => pushToJira(task.id)}
                      >
                        <GitBranch size={14} />
                        <span>Push to Jira</span>
                      </button>
                    )}

                    {!task.calendar_event_id ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={isBusy}
                        onClick={() => openScheduleModal(task, false)}
                      >
                        <CalendarClock size={14} />
                        <span>Schedule Event</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={isBusy}
                          onClick={() => openScheduleModal(task, true)}
                        >
                          <CalendarClock size={14} />
                          <span>Reschedule</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-coral-outline btn-sm"
                          disabled={isBusy}
                          onClick={() => cancelCalendarEvent(task.id)}
                        >
                          Cancel Event
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      className="btn btn-coral-outline btn-sm"
                      disabled={isBusy}
                      onClick={() => deleteTask(task.id)}
                    >
                      <Trash2 size={14} />
                      <span>Delete</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
