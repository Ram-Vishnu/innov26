import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import DashboardNavbar from '../components/DashboardNavbar';
import StatCard from '../components/StatCard';
import MeetingCard from '../components/MeetingCard';
import TaskTable from '../components/TaskTable';
import MeetingInsightsChart from '../components/MeetingInsightsChart';
import {
  EditTaskModal,
  MeetingDetailModal,
  ProcessMeetingModal,
} from '../components/MeetingModal';
import { sampleOfflineTasks } from '../data/mockData';
import { echoApi } from '../services/api';
import { groupTasksByMeeting } from '../utils/taskHelpers';
import './DashboardPage.css';

export default function DashboardPage() {
  const [activeSection, setActiveSection] = useState('overview');
  const [health, setHealth] = useState(null);
  const [allTasks, setAllTasks] = useState([]);
  const [overdueTasks, setOverdueTasks] = useState([]);
  const [taskFilter, setTaskFilter] = useState('all');

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [apiError, setApiError] = useState('');
  const [syncFeedback, setSyncFeedback] = useState(null);

  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [processOpen, setProcessOpen] = useState(false);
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
        setApiError(err.message || 'Failed to load dashboard data from backend.');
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
          setApiError(err.message || 'Failed to load dashboard data from backend.');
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

  const handleSelectSection = (sectionId) => {
    setActiveSection(sectionId);
    const sectionMap = {
      overview: 'dashboard-top',
      meetings: 'meetings-section',
      tasks: 'tasks-section',
      insights: 'insights-section',
    };
    const targetEl = document.getElementById(sectionMap[sectionId]);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const overdueIds = useMemo(() => new Set(overdueTasks.map((t) => t.id)), [overdueTasks]);

  const meetings = useMemo(() => groupTasksByMeeting(allTasks), [allTasks]);

  const visibleTasks = useMemo(() => {
    if (taskFilter === 'all') return allTasks;
    if (taskFilter === 'overdue') return overdueTasks;
    return allTasks.filter((t) => t.status === taskFilter);
  }, [allTasks, overdueTasks, taskFilter]);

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

  const pendingApprovalCount = allTasks.filter((t) => t.status === 'pending_approval').length;
  const completedCount = allTasks.filter((t) => t.status === 'completed').length;

  return (
    <div className="dashboard-page" id="dashboard-top">
      <DashboardNavbar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        health={health}
        isOfflineMode={isOfflineMode}
        isRefreshing={isRefreshing}
        onRefresh={() => fetchDashboardData({ silent: true })}
      />

      <main className="echo-container dashboard-main">
        {isOfflineMode && (
          <div className="dashboard-banner dashboard-banner--info" role="status">
            <div className="dashboard-banner-left">
              <AlertTriangle size={18} />
              <span>
                Backend not reachable at <code>{echoApi.baseUrl}</code> — displaying sample preview
                data. Start FastAPI and click Retry to connect live.
              </span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => fetchDashboardData({ silent: true })}
            >
              Retry Connection
            </button>
          </div>
        )}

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

        {/* Welcome Section */}
        <section className="welcome-section">
          <div>
            <h1 className="welcome-title">Welcome back!</h1>
            <p className="welcome-subtitle">
              Process meeting transcripts, verify extracted evidence, and sync approved tasks to
              Jira &amp; Google Calendar.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setProcessError('');
              setProcessOpen(true);
            }}
          >
            <Sparkles size={17} />
            <span>Process Meeting</span>
          </button>
        </section>

        {/* Four Statistics Cards */}
        <section className="stats-grid" aria-label="Workspace Statistics">
          <StatCard
            title="Processed Meetings"
            value={meetings.length}
            subtitle="Distinct transcripts analyzed"
            icon={Video}
            variant="teal"
          />
          <StatCard
            title="Pending Approval"
            value={pendingApprovalCount}
            subtitle="Awaiting human review"
            icon={Clock}
            variant="peach"
          />
          <StatCard
            title="Overdue Tasks"
            value={overdueTasks.length}
            subtitle="Past due & incomplete"
            icon={AlertTriangle}
            variant="coral"
          />
          <StatCard
            title="Completed Tasks"
            value={completedCount}
            subtitle="Finished action items"
            icon={CheckCircle2}
            variant="deep"
          />
        </section>

        {/* Recent Meetings + Meeting Insights */}
        <div className="dashboard-split-grid">
          <section className="dashboard-panel" id="meetings-section">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Recent Meetings</h2>
                <p className="panel-subtitle">
                  Processed transcripts grouped by meeting with extracted task status
                </p>
              </div>
              <span className="panel-count-pill">{meetings.length} Meetings</span>
            </div>

            {isLoading ? (
              <div className="empty-state-box">
                <p>Loading meetings from backend...</p>
              </div>
            ) : meetings.length === 0 ? (
              <div className="empty-state-box">
                <FileText size={28} />
                <p>No meetings processed yet. Submit a transcript to extract your first tasks.</p>
                <button
                  type="button"
                  className="btn btn-primary btn-xs"
                  onClick={() => setProcessOpen(true)}
                >
                  Process First Meeting
                </button>
              </div>
            ) : (
              <div className="meetings-list">
                {meetings.map((meeting) => (
                  <MeetingCard
                    key={meeting.meeting_id}
                    meeting={meeting}
                    onViewDetails={setSelectedMeeting}
                  />
                ))}
              </div>
            )}
          </section>

          <MeetingInsightsChart tasks={allTasks} />
        </div>

        {/* Task Overview & Approval */}
        <TaskTable
          tasks={visibleTasks}
          overdueIds={overdueIds}
          filterStatus={taskFilter}
          onFilterChange={setTaskFilter}
          busyTaskId={busyTaskId}
          onApprove={handleApproveTask}
          onReject={handleRejectTask}
          onMarkComplete={handleMarkComplete}
          onEditTask={(task) => {
            setEditError('');
            setEditingTask(task);
          }}
          isLoading={isLoading}
        />
      </main>

      <MeetingDetailModal
        meeting={selectedMeeting}
        tasks={allTasks}
        busyTaskId={busyTaskId}
        onApprove={handleApproveTask}
        onReject={handleRejectTask}
        onEditTask={(task) => {
          setEditError('');
          setEditingTask(task);
        }}
        onClose={() => setSelectedMeeting(null)}
      />

      <ProcessMeetingModal
        isOpen={processOpen}
        isSubmitting={processSubmitting}
        error={processError}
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
  );
}
