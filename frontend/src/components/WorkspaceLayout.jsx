import { useCallback, useEffect, useMemo, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import DashboardNavbar from './DashboardNavbar';
import Footer from './Footer';
import MediaUploadModal from './MediaUploadModal';
import CalendarScheduleModal from './CalendarScheduleModal';
import { CreateTaskModal, EditTaskModal, ProcessMeetingModal } from './MeetingModal';
import { WorkspaceContext } from '../context/WorkspaceContext';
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
  const navigate = useNavigate();
  const [initialPendingDraft] = useState(() => consumePendingDraft());
  const [health, setHealth] = useState(null);
  const [allTasks, setAllTasks] = useState([]);
  const [backendMeetings, setBackendMeetings] = useState([]);
  const [overdueTasks, setOverdueTasks] = useState([]);
  const [developers, setDevelopers] = useState([]);
  const [jiraStatus, setJiraStatus] = useState(null);
  const [calendarStatus, setCalendarStatus] = useState(null);
  const [syncDetailsByTaskId, setSyncDetailsByTaskId] = useState({});

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [apiError, setApiError] = useState('');
  const [syncFeedback, setSyncFeedback] = useState(null);

  const [mediaUploadOpen, setMediaUploadOpen] = useState(false);
  const [processOpen, setProcessOpen] = useState(() => Boolean(initialPendingDraft));
  const [processDraft, setProcessDraft] = useState(
    () => initialPendingDraft || { key: 'default', title: '', transcript: '' },
  );
  const [processSubmitting, setProcessSubmitting] = useState(false);
  const [processError, setProcessError] = useState('');

  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [createDefaultMeetingId, setCreateDefaultMeetingId] = useState('');
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState('');

  const [editingTask, setEditingTask] = useState(null);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState('');

  const [calendarTask, setCalendarTask] = useState(null);
  const [calendarIsReschedule, setCalendarIsReschedule] = useState(false);
  const [calendarSubmitting, setCalendarSubmitting] = useState(false);
  const [calendarError, setCalendarError] = useState('');

  const [busyTaskId, setBusyTaskId] = useState(null);

  const fetchDashboardData = useCallback(async ({ silent = false } = {}) => {
    if (silent) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setApiError('');

    try {
      const [healthRes, tasksRes, overdueRes, meetingsRes, devsRes, jiraRes, calRes] =
        await Promise.all([
          echoApi.getHealth(),
          echoApi.getTasks(),
          echoApi.getOverdueTasks(),
          echoApi.getMeetings(),
          echoApi.getDevelopers(),
          echoApi.getJiraStatus(),
          echoApi.getCalendarStatus(),
        ]);

      setHealth(healthRes);
      setAllTasks(Array.isArray(tasksRes) ? tasksRes : []);
      setOverdueTasks(Array.isArray(overdueRes) ? overdueRes : []);
      setBackendMeetings(Array.isArray(meetingsRes) ? meetingsRes : []);
      setDevelopers(Array.isArray(devsRes) ? devsRes : []);
      setJiraStatus(jiraRes);
      setCalendarStatus(calRes);
      setIsOfflineMode(false);
    } catch (err) {
      if (err.isNetworkError) {
        setIsOfflineMode(true);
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
        const [healthRes, tasksRes, overdueRes, meetingsRes, devsRes, jiraRes, calRes] =
          await Promise.all([
            echoApi.getHealth(),
            echoApi.getTasks(),
            echoApi.getOverdueTasks(),
            echoApi.getMeetings(),
            echoApi.getDevelopers(),
            echoApi.getJiraStatus(),
            echoApi.getCalendarStatus(),
          ]);

        if (!active) return;
        setHealth(healthRes);
        setAllTasks(Array.isArray(tasksRes) ? tasksRes : []);
        setOverdueTasks(Array.isArray(overdueRes) ? overdueRes : []);
        setBackendMeetings(Array.isArray(meetingsRes) ? meetingsRes : []);
        setDevelopers(Array.isArray(devsRes) ? devsRes : []);
        setJiraStatus(jiraRes);
        setCalendarStatus(calRes);
        setIsOfflineMode(false);
      } catch (err) {
        if (!active) return;
        if (err.isNetworkError) {
          setIsOfflineMode(true);
          setApiError(
            `Unable to connect to ECHO backend at ${echoApi.baseUrl}. Start FastAPI to use live data.`,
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

  const meetings = useMemo(() => {
    if (backendMeetings.length > 0) {
      return backendMeetings
        .filter((m) => m.title !== 'Manual Tasks')
        .map((m) => ({
          meeting_id: m.id,
          meeting_title: m.title,
          duration: m.duration || null,
          summary: m.summary || null,
          key_discussions: m.key_discussions || [],
          decisions: m.decisions || [],
          created_at: m.created_at,
          tasks: allTasks.filter((t) => String(t.meeting_id) === String(m.id)),
        }));
    }
    return groupTasksByMeeting(allTasks).filter((m) => m.meeting_title !== 'Manual Tasks');
  }, [backendMeetings, allTasks]);

  const handleProcessMeeting = async (payload) => {
    setProcessSubmitting(true);
    setProcessError('');
    try {
      const created = await echoApi.processMeeting(payload);
      await fetchDashboardData({ silent: true });

      const newMeetingId = created?.[0]?.meeting_id;
      setSyncFeedback({
        tone: 'success',
        message: `Analyzed "${payload.meeting_title}" — extracted ${created.length} ${
          created.length === 1 ? 'task' : 'tasks'
        }.`,
      });

      if (newMeetingId !== undefined && newMeetingId !== null) {
        navigate(`/meetings/${newMeetingId}`);
      }
      return true;
    } catch (err) {
      setProcessError(err.message || 'Failed to process meeting transcript.');
      return false;
    } finally {
      setProcessSubmitting(false);
    }
  };

  const handleGenerateFromMedia = async ({ file, fileName, title, onProgress }) => {
    setApiError('');
    setSyncFeedback({
      tone: 'info',
      message: `Uploading "${fileName}" to ECHO backend...`,
    });
    try {
      const result = await echoApi.uploadMeetingMedia({
        file,
        meeting_title: title || fileName,
        onProgress: (pct) => {
          if (typeof onProgress === 'function') onProgress(pct);
          if (pct >= 100) {
            setSyncFeedback({
              tone: 'info',
              message: `Upload complete — Gemini is transcribing & analyzing "${fileName}"...`,
            });
          } else {
            setSyncFeedback({
              tone: 'info',
              message: `Uploading "${fileName}" (${pct}%)...`,
            });
          }
        },
      });
      await fetchDashboardData({ silent: true });
      setSyncFeedback({
        tone: 'success',
        message: `Transcribed "${result.title}" — extracted ${result.tasks?.length || 0} ${
          result.tasks?.length === 1 ? 'task' : 'tasks'
        }.`,
      });
      if (result.meeting_id) {
        navigate(`/meetings/${result.meeting_id}`);
      }
    } catch (err) {
      setSyncFeedback(null);
      setApiError(err.message || `Failed to transcribe "${fileName}".`);
    }
  };

  const handleCreateTask = async (payload) => {
    setCreateSubmitting(true);
    setCreateError('');
    try {
      const created = await echoApi.createTask(payload);
      setAllTasks((prev) => [created, ...prev]);
      await fetchDashboardData({ silent: true });
      setSyncFeedback({
        tone: 'success',
        message: `Created task "${created.title}".`,
      });
      return true;
    } catch (err) {
      setCreateError(err.message || 'Failed to create task.');
      return false;
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleDeleteTask = async (taskId) => {
    setBusyTaskId(taskId);
    setApiError('');
    try {
      await echoApi.deleteTask(taskId);
      setAllTasks((prev) => prev.filter((t) => t.id !== taskId));
      setOverdueTasks((prev) => prev.filter((t) => t.id !== taskId));
      setSyncFeedback({
        tone: 'info',
        message: 'Task deleted.',
      });
    } catch (err) {
      setApiError(err.message || 'Failed to delete task.');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleApproveTask = async (taskId) => {
    setBusyTaskId(taskId);
    setApiError('');
    try {
      const res = await echoApi.approveTask(taskId);
      const updatedTask = res.task;
      const sync = res.sync_status || {};

      setAllTasks((prev) => prev.map((t) => (t.id === taskId ? updatedTask : t)));
      setSyncDetailsByTaskId((prev) => ({
        ...prev,
        [taskId]: sync,
      }));

      const jiraMsg =
        sync.jira?.status === 'synced'
          ? `Jira created (${sync.jira.id})`
          : `Jira ${sync.jira?.status || 'pending'}${sync.jira?.error ? `: ${sync.jira.error}` : ''}`;
      const calMsg =
        sync.calendar?.status === 'synced'
          ? 'Calendar event created'
          : `Calendar ${sync.calendar?.status || 'pending'}${
              sync.calendar?.error ? `: ${sync.calendar.error}` : ''
            }`;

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
        message: `Task "${updated.title}" rejected.`,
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
      const updated = await echoApi.updateTask(taskId, payload);
      setAllTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      setSyncFeedback({
        tone: 'success',
        message: 'Task details updated.',
      });
      return true;
    } catch (err) {
      setEditError(err.message || 'Failed to update task.');
      return false;
    } finally {
      setEditSubmitting(false);
    }
  };

  const handlePushToJira = async (taskId) => {
    setBusyTaskId(taskId);
    setApiError('');
    try {
      const res = await echoApi.pushTaskToJira(taskId);
      setAllTasks((prev) => prev.map((t) => (t.id === taskId ? res.task : t)));
      const msg = res.jira?.duplicate_prevented
        ? `Task already synced to Jira (${res.jira.key}). Duplicate prevented.`
        : `Pushed task to Jira issue ${res.jira?.key}.`;
      setSyncFeedback({ tone: 'success', message: msg });
    } catch (err) {
      setApiError(err.message || 'Failed to push task to Jira.');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleCalendarSubmit = async (taskId, payload) => {
    setCalendarSubmitting(true);
    setCalendarError('');
    try {
      const res = calendarIsReschedule
        ? await echoApi.rescheduleTaskEvent(taskId, payload)
        : await echoApi.scheduleTaskEvent(taskId, payload);
      setAllTasks((prev) => prev.map((t) => (t.id === taskId ? res.task : t)));
      setSyncFeedback({
        tone: 'success',
        message: calendarIsReschedule
          ? 'Google Calendar event rescheduled.'
          : res.event?.duplicate_prevented
            ? 'Task already has a Google Calendar event. Duplicate prevented.'
            : 'Task scheduled on Google Calendar.',
      });
      return true;
    } catch (err) {
      setCalendarError(err.message || 'Google Calendar operation failed.');
      return false;
    } finally {
      setCalendarSubmitting(false);
    }
  };

  const handleCancelCalendarEvent = async (taskId) => {
    setBusyTaskId(taskId);
    setApiError('');
    try {
      const res = await echoApi.cancelTaskEvent(taskId);
      setAllTasks((prev) => prev.map((t) => (t.id === taskId ? res.task : t)));
      setSyncFeedback({ tone: 'info', message: 'Google Calendar event cancelled.' });
    } catch (err) {
      setApiError(err.message || 'Failed to cancel Google Calendar event.');
    } finally {
      setBusyTaskId(null);
    }
  };

  const openProcessModal = useCallback(() => {
    setProcessError('');
    setProcessDraft({ key: `manual-${Date.now()}`, title: '', transcript: '' });
    setProcessOpen(true);
  }, []);

  const openCreateTaskModal = useCallback((defaultMeeting = '') => {
    setCreateError('');
    setCreateDefaultMeetingId(defaultMeeting ? String(defaultMeeting) : '');
    setCreateTaskOpen(true);
  }, []);

  const openMediaUploadModal = useCallback(() => {
    setMediaUploadOpen(true);
  }, []);

  const openMeetingDetails = useCallback(
    (meeting) => {
      if (!meeting) return;
      navigate(`/meetings/${meeting.meeting_id}`);
    },
    [navigate],
  );

  const openEditModal = useCallback((task) => {
    setEditError('');
    setEditingTask(task);
  }, []);

  const openScheduleModal = useCallback((task, isReschedule = false) => {
    setCalendarError('');
    setCalendarIsReschedule(isReschedule);
    setCalendarTask(task);
  }, []);

  const contextValue = useMemo(
    () => ({
      health,
      allTasks,
      overdueTasks,
      overdueIds,
      meetings,
      developers,
      jiraStatus,
      calendarStatus,
      isLoading,
      isRefreshing,
      isOfflineMode,
      busyTaskId,
      syncDetailsByTaskId,
      refreshData: () => fetchDashboardData({ silent: true }),
      openProcessModal,
      openCreateTaskModal,
      openMediaUploadModal,
      openMeetingDetails,
      openEditModal,
      openScheduleModal,
      createTask: handleCreateTask,
      deleteTask: handleDeleteTask,
      approveTask: handleApproveTask,
      rejectTask: handleRejectTask,
      markComplete: handleMarkComplete,
      pushToJira: handlePushToJira,
      cancelCalendarEvent: handleCancelCalendarEvent,
    }),
    [
      health,
      allTasks,
      overdueTasks,
      overdueIds,
      meetings,
      developers,
      jiraStatus,
      calendarStatus,
      isLoading,
      isRefreshing,
      isOfflineMode,
      busyTaskId,
      syncDetailsByTaskId,
      fetchDashboardData,
      openProcessModal,
      openCreateTaskModal,
      openMediaUploadModal,
      openMeetingDetails,
      openEditModal,
      openScheduleModal,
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

        <Footer variant="workspace" />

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

        <CreateTaskModal
          key={`create-${createDefaultMeetingId}-${createTaskOpen}`}
          isOpen={createTaskOpen}
          meetings={meetings}
          developers={developers}
          defaultMeetingId={createDefaultMeetingId}
          isSubmitting={createSubmitting}
          error={createError}
          onClose={() => setCreateTaskOpen(false)}
          onCreate={handleCreateTask}
        />

        <EditTaskModal
          key={editingTask?.id || 'edit-none'}
          task={editingTask}
          developers={developers}
          isSubmitting={editSubmitting}
          error={editError}
          onClose={() => setEditingTask(null)}
          onSave={handleSaveTaskEdits}
        />

        <CalendarScheduleModal
          key={calendarTask ? `${calendarTask.id}-${calendarIsReschedule}` : 'cal-none'}
          task={calendarTask}
          isReschedule={calendarIsReschedule}
          isSubmitting={calendarSubmitting}
          error={calendarError}
          onClose={() => setCalendarTask(null)}
          onSubmit={handleCalendarSubmit}
        />
      </div>
    </WorkspaceContext.Provider>
  );
}
