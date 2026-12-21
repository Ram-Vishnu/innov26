import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  GitBranch,
} from 'lucide-react';
import StatCard from '../components/StatCard';
import MeetingInsightsChart from '../components/MeetingInsightsChart';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatDisplayDate } from '../utils/taskHelpers';
import './DashboardPage.css';

export default function InsightsPage() {
  const { allTasks, overdueTasks, busyTaskId, markComplete } = useWorkspace();

  const totalTasks = allTasks.length;
  const completedCount = allTasks.filter((t) => t.status === 'completed').length;
  const completionRate = totalTasks > 0 ? `${Math.round((completedCount / totalTasks) * 100)}%` : '0%';
  const jiraSyncedCount = allTasks.filter((t) => t.jira_sync_status === 'synced').length;
  const calendarSyncedCount = allTasks.filter((t) => t.calendar_sync_status === 'synced').length;

  return (
    <div className="echo-container workspace-page-pad">
      <section className="welcome-section">
        <div>
          <h1 className="welcome-title">Meeting Insights</h1>
          <p className="welcome-subtitle">
            Track weekly extraction cadence, task completion rate, and Jira &amp; Google Calendar
            sync health.
          </p>
        </div>

        <Link to="/tasks" className="btn btn-secondary">
          <span>Manage Tasks</span>
          <ArrowRight size={16} />
        </Link>
      </section>

      <section className="insights-kpi-row" aria-label="Insights KPIs">
        <StatCard
          title="Completion Rate"
          value={completionRate}
          subtitle={`${completedCount} of ${totalTasks} tasks completed`}
          icon={CheckCircle2}
          variant="teal"
        />
        <StatCard
          title="Jira Issues Synced"
          value={jiraSyncedCount}
          subtitle="Created via Jira REST API"
          icon={GitBranch}
          variant="deep"
        />
        <StatCard
          title="Calendar Events Synced"
          value={calendarSyncedCount}
          subtitle="Deadlines with reminders"
          icon={Calendar}
          variant="peach"
        />
      </section>

      <div className="dashboard-split-grid">
        <MeetingInsightsChart tasks={allTasks} />

        <section className="dashboard-panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Overdue Attention</h2>
              <p className="panel-subtitle">
                Incomplete tasks past their due date from <code>GET /tasks/overdue</code>
              </p>
            </div>
            <span className="panel-count-pill">{overdueTasks.length} Overdue</span>
          </div>

          {overdueTasks.length === 0 ? (
            <div className="empty-state-box">
              <CheckCircle2 size={28} />
              <p>No overdue tasks! All scheduled action items are on track.</p>
            </div>
          ) : (
            <div className="compact-task-list">
              {overdueTasks.map((task) => {
                const isBusy = busyTaskId === task.id;
                return (
                  <div key={task.id} className="compact-task-row">
                    <div className="compact-task-info">
                      <div className="compact-task-title">{task.title}</div>
                      <div className="compact-task-meta">
                        <span>{task.assignee || 'Unassigned'}</span>
                        <span>·</span>
                        <span className="text-coral-strong">
                          <AlertTriangle size={12} style={{ verticalAlign: '-2px', marginRight: '3px' }} />
                          Due {formatDisplayDate(task.due_date)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      disabled={isBusy}
                      onClick={() => markComplete(task.id)}
                    >
                      {isBusy ? 'Saving...' : 'Mark Done'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
