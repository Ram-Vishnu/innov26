import { useCallback, useEffect, useMemo, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import DashboardNavbar from './DashboardNavbar';
import MediaUploadModal from './MediaUploadModal';
import {
  EditTaskModal,
  MeetingDetailModal,
  ProcessMeetingModal,
} from './MeetingModal';
import { WorkspaceContext } from '../context/WorkspaceContext';
import { sampleOfflineTasks } from '../data/mockData';
import { echoApi } from '../services/api';
import { groupTasksByMeeting } from '../utils/taskHelpers';
import '../pages/DashboardPage.css';

function consumePendingDraft() {
  const pendingRaw = sessionStorage.getItem('echo_pending_file');
  if (!pendingRaw) return null;
  sessionStorage.removeItem('echo_pending_file');
  try {
    const parsed = JSON.parse(pendingRaw);
    if (parsed?.transcript) {
      return {
        key: 'pending-upload',
        title: parsed.title || '',
        transcript: parsed.transcript,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export default function WorkspaceLayout() {
  const [initialPendingDraft] = useState(() => consumePendingDraft());
  const [health, setHealth] = useState(null);
  const [allTasks, setAllTasks] = useState([]);
  const [overdueTasks, setOverdueTasks] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [apiError, setApiError] = useState('');
  const [syncFeedback, setSyncFeedback] = useState(null);

  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [mediaUploadOpen, setMediaUploadOpen] = useState(false);
  const [processOpen, setProcessOpen] = useState(() => Boolean(initialPendingDraft));
  const [processDraft, setProcessDraft] = useState(
    () => initialPendingDraft || { key: 'default', title: '', transcript: '' },
  );
  const [processSubmitting, setProcessSubmitting] = useState(false);
  const [processError, setProcessError] = useState('');

  const [editingTask, setEditingTask] = useState(null);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState('');
  const [busyTaskId, setBusyTaskId] = useState(null);

  const fetchDashboardData = useCallback(async ({ silent = false } = {}) => {
    if (silent) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setApiError('');

    try {
      const [healthRes, tasksRes, overdueRes] = await Promise.all([
        echoApi.getHealth(),
        echoApi.getTasks(),
        echoApi.getOverdueTasks(),
      ]);

      setHealth(healthRes);
      setAllTasks(Array.isArray(tasksRes) ? tasksRes : []);
      setOverdueTasks(Array.isArray(overdueRes) ? overdueRes : []);
      setIsOfflineMode(false);
    } catch (err) {
      if (err.isNetworkError) {
        setIsOfflineMode(true);
        setAllTasks((prev) => (prev.length > 0 ? prev : sampleOfflineTasks));
        setOverdueTasks((prev) =>
          prev.length > 0
            ? prev
            : sampleOfflineTasks.filter(
                (t) => t.due_date && t.due_date < '2026-12-21' && t.status !== 'completed',
              ),
        );
      } else {
        setApiError(err.message || 'Failed to load workspace data from backend.');
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      try {
        const [healthRes, tasksRes, overdueRes] = await Promise.all([
          echoApi.getHealth(),
          echoApi.getTasks(),
          echoApi.getOverdueTasks(),
        ]);

        if (!active) return;
        setHealth(healthRes);
        setAllTasks(Array.isArray(tasksRes) ? tasksRes : []);
        setOverdueTasks(Array.isArray(overdueRes) ? overdueRes : []);
        setIsOfflineMode(false);
      } catch (err) {
        if (!active) return;
        if (err.isNetworkError) {
          setIsOfflineMode(true);
          setAllTasks(sampleOfflineTasks);
          setOverdueTasks(
            sampleOfflineTasks.filter(
              (t) => t.due_date && t.due_date < '2026-12-21' && t.status !== 'completed',
            ),
          );
        } else {
          setApiError(err.message || 'Failed to load workspace data from backend.');
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    loadInitialData();
    return () => {
      active = false;
    };
  }, []);

  const overdueIds = useMemo(() => new Set(overdueTasks.map((t) => t.id)), [overdueTasks]);
  const meetings = useMemo(() => groupTasksByMeeting(allTasks), [allTasks]);

  const handleProcessMeeting = async (payload) => {
    setProcessSubmitting(true);
    setProcessError('');
    try {
      const created = await echoApi.processMeeting(payload);
      await fetchDashboardData({ silent: true });
      setSyncFeedback({
        tone: 'success',
        message: `Processed "${payload.meeting_title}" — extracted ${created.length} ${
          created.length === 1 ? 'task' : 'tasks'
        } for review.`,
      });
      return true;
    } catch (err) {
      setProcessError(err.message || 'Failed to process meeting transcript.');
      return false;
    } finally {
      setProcessSubmitting(false);
    }
  };

  /**
   * Generates a recorded-meeting entry in frontend state once the user clicks Generate
   * in the MediaUploadModal (MP4/MOV/MP3/WAV upload is mocked as backend accepts text transcripts).
   */
  const handleGenerateFromMedia = async ({ fileName, title }) => {
    await new Promise((resolve) => setTimeout(resolve, 650));

    const nowIso = new Date().toISOString();
    const meetingId = Date.now();
    const meetingTitle = title || fileName;

    const generatedTasks = [
      {
        id: `rec_${meetingId.toString(36)}_1`,
        meeting_id: meetingId,
        meeting_title: meetingTitle,
        duration: '38 min',
        title: `Review action summary for ${meetingTitle}`,
        description: `Generated from uploaded recording (${fileName}). Verify owners and deadlines before syncing.`,
        assignee: 'Arun',
        developer_id: 1,
        priority: 'high',
        due_date: '2026-12-24',
        evidence: `Extracted from ${fileName} — team agreed to review deliverables by Thursday.`,
        confidence: 0.93,
        status: 'pending_approval',
        jira_issue_id: null,
        jira_sync_status: 'pending',
        calendar_event_id: null,
        calendar_sync_status: 'pending',
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: `rec_${meetingId.toString(36)}_2`,
        meeting_id: meetingId,
        meeting_title: meetingTitle,
        duration: '38 min',
        title: `Share follow-up notes & calendar milestones`,
        description: 'Confirm stakeholder sign-off and sync calendar reminders.',
        assignee: 'Bala',
        developer_id: 2,
        priority: 'medium',
        due_date: '2026-12-26',
        evidence: `Extracted from ${fileName} — schedule follow-up milestone check-in.`,
        confidence: 0.89,
        status: 'pending_approval',
        jira_issue_id: null,
        jira_sync_status: 'pending',
        calendar_event_id: null,
        calendar_sync_status: 'pending',
        created_at: nowIso,
        updated_at: nowIso,
      },
    ];

    setAllTasks((prev) => [...generatedTasks, ...prev]);
    setSyncFeedback({
      tone: 'success',
      message: `Generated summary and ${generatedTasks.length} action items from "${fileName}".`,
    });
  };

  const handleApproveTask = async (taskId) => {
    setBusyTaskId(taskId);
    setApiError('');
    try {
      const res = await echoApi.approveTask(taskId);
      const updatedTask = res.task;
      const sync = res.sync_status || {};
      const jiraMsg =
        sync.jira?.status === 'synced'
          ? `Jira synced (${sync.jira.id})`
          : `Jira ${sync.jira?.status || 'pending'}${sync.jira?.error ? `: ${sync.jira.error}` : ''}`;
      const calMsg =
        sync.calendar?.status === 'synced'
          ? 'Calendar synced'
          : `Calendar ${sync.calendar?.status || 'pending'}${
              sync.calendar?.error ? `: ${sync.calendar.error}` : ''
            }`;

      setAllTasks((prev) => prev.map((t) => (t.id === taskId ? updatedTask : t)));
      setSyncFeedback({
        tone:
          sync.jira?.status === 'failed' || sync.calendar?.status === 'failed'
            ? 'info'
            : 'success',
        message: `Task approved — ${jiraMsg} · ${calMsg}`,
      });
    } catch (err) {
      setApiError(err.message || 'Failed to approve task.');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleRejectTask = async (taskId) => {
    setBusyTaskId(taskId);
    setApiError('');
    try {
      const updated = await echoApi.rejectTask(taskId);
      setAllTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      setSyncFeedback({
        tone: 'info',
        message: `Task "${updated.title}" marked as rejected.`,
      });
    } catch (err) {
      setApiError(err.message || 'Failed to reject task.');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleMarkComplete = async (taskId) => {
    setBusyTaskId(taskId);
    setApiError('');
    try {
      const updated = await echoApi.updateTask(taskId, { status: 'completed' });
      setAllTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      setOverdueTasks((prev) => prev.filter((t) => t.id !== taskId));
      setSyncFeedback({
        tone: 'success',
        message: `Task "${updated.title}" marked as completed.`,
      });
    } catch (err) {
      setApiError(err.message || 'Failed to update task status.');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleSaveTaskEdits = async (taskId, payload) => {
    setEditSubmitting(true);
    setEditError('');
    try {
      await echoApi.updateTask(taskId, payload);
      await fetchDashboardData({ silent: true });
      setSyncFeedback({
        tone: 'success',
        message: 'Task details updated successfully.',
      });
      return true;
    } catch (err) {
      setEditError(err.message || 'Failed to update task.');
      return false;
    } finally {
      setEditSubmitting(false);
    }
  };

  const openProcessModal = () => {
    setProcessError('');
    setProcessDraft({ key: `manual-${Date.now()}`, title: '', transcript: '' });
    setProcessOpen(true);
  };

  const openMediaUploadModal = () => {
    setMediaUploadOpen(true);
  };

  const openEditModal = (task) => {
    setEditError('');
    setEditingTask(task);
  };

  const contextValue = useMemo(
    () => ({
      health,
      allTasks,
      overdueTasks,
      overdueIds,
      meetings,
      isLoading,
      isRefreshing,
      isOfflineMode,
      busyTaskId,
      refreshData: () => fetchDashboardData({ silent: true }),
      openProcessModal,
      openMediaUploadModal,
      openMeetingDetails: setSelectedMeeting,
      openEditModal,
      approveTask: handleApproveTask,
      rejectTask: handleRejectTask,
      markComplete: handleMarkComplete,
    }),
    [
      health,
      allTasks,
      overdueTasks,
      overdueIds,
      meetings,
      isLoading,
      isRefreshing,
      isOfflineMode,
      busyTaskId,
      fetchDashboardData,
    ],
  );

  return (
    <WorkspaceContext.Provider value={contextValue}>
      <div className="dashboard-page">
        <DashboardNavbar
          health={health}
          isOfflineMode={isOfflineMode}
          isRefreshing={isRefreshing}
          onRefresh={() => fetchDashboardData({ silent: true })}
        />

        <main className="dashboard-shell">
          {(apiError || syncFeedback) && (
            <div className="echo-container workspace-alerts">
              {apiError && (
                <div className="dashboard-banner dashboard-banner--error" role="alert">
                  <div className="dashboard-banner-left">
                    <AlertCircle size={18} />
                    <span>{apiError}</span>
                  </div>
                  <button
                    type="button"
                    className="banner-dismiss-btn"
                    aria-label="Dismiss error"
                    onClick={() => setApiError('')}
                  >
                    <X size={16} />
                  </button>
                </div>
              )}

              {syncFeedback && (
                <div
                  className={`dashboard-banner dashboard-banner--${syncFeedback.tone}`}
                  role="status"
                >
                  <div className="dashboard-banner-left">
                    <CheckCircle2 size={18} />
                    <span>{syncFeedback.message}</span>
                  </div>
                  <button
                    type="button"
                    className="banner-dismiss-btn"
                    aria-label="Dismiss notification"
                    onClick={() => setSyncFeedback(null)}
                  >
                    <X size={16} />
                  </button>
                </div>
              )}
            </div>
          )}

          <Outlet />
        </main>

        <MeetingDetailModal
          meeting={selectedMeeting}
          tasks={allTasks}
          busyTaskId={busyTaskId}
          onApprove={handleApproveTask}
          onReject={handleRejectTask}
          onEditTask={openEditModal}
          onClose={() => setSelectedMeeting(null)}
        />

        <MediaUploadModal
          isOpen={mediaUploadOpen}
          onClose={() => setMediaUploadOpen(false)}
          onGenerate={handleGenerateFromMedia}
        />

        <ProcessMeetingModal
          key={processDraft.key}
          isOpen={processOpen}
          isSubmitting={processSubmitting}
          error={processError}
          initialTitle={processDraft.title}
          initialTranscript={processDraft.transcript}
          onClose={() => setProcessOpen(false)}
          onSubmit={handleProcessMeeting}
        />

        <EditTaskModal
          key={editingTask?.id || 'edit-none'}
          task={editingTask}
          isSubmitting={editSubmitting}
          error={editError}
          onClose={() => setEditingTask(null)}
          onSave={handleSaveTaskEdits}
        />
      </div>
    </WorkspaceContext.Provider>
  );
}
