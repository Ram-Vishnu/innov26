import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  GitBranch,
  Pencil,
  Quote,
  User,
  X,
} from 'lucide-react';
import {
  formatDisplayDate,
  formatPriorityLabel,
  formatStatusLabel,
} from '../utils/taskHelpers';

const filterTabs = [
  { id: 'all', label: 'All' },
  { id: 'pending_approval', label: 'Pending Approval' },
  { id: 'approved', label: 'Approved' },
  { id: 'completed', label: 'Completed' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'overdue', label: 'Overdue' },
];

export default function TaskTable({
  tasks,
  overdueIds,
  filterStatus,
  onFilterChange,
  busyTaskId,
  onApprove,
  onReject,
  onMarkComplete,
  onEditTask,
  isLoading,
}) {
  const getPriorityClass = (priority) => {
    const norm = (priority || 'medium').toLowerCase();
    if (norm === 'high') return 'priority-badge--high';
    if (norm === 'low') return 'priority-badge--low';
    return 'priority-badge--medium';
  };

  const getStatusClass = (status) => {
    if (status === 'completed') return 'status-badge--teal';
    if (status === 'approved') return 'status-badge--deep';
    if (status === 'rejected') return 'status-badge--peach';
    return 'status-badge--coral';
  };

  const getSyncBadgeClass = (syncStatus) => {
    if (syncStatus === 'synced') return 'sync-chip--synced';
    if (syncStatus === 'failed') return 'sync-chip--failed';
    return 'sync-chip--pending';
  };

  return (
    <section className="dashboard-panel" id="tasks-section">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Action Item Overview &amp; Approval</h2>
          <p className="panel-subtitle">
            Verify transcript evidence, approve tasks to sync with Jira &amp; Google Calendar, or
            update deadlines
          </p>
        </div>

        <div className="filter-pills" role="tablist" aria-label="Filter tasks by status">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filterStatus === tab.id}
              className={`filter-pill ${filterStatus === tab.id ? 'is-active' : ''}`}
              onClick={() => onFilterChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="empty-state-box">
          <p>Loading tasks from backend...</p>
        </div>
      ) : tasks.length === 0 ? (
        <div className="empty-state-box">
          <CheckCircle2 size={28} />
          <p>
            {filterStatus === 'all'
              ? 'No tasks found yet. Click "Process Meeting" above to extract action items from a transcript.'
              : `No tasks found under "${filterTabs.find((t) => t.id === filterStatus)?.label || filterStatus}".`}
          </p>
        </div>
      ) : (
        <div className="task-cards-list">
          {tasks.map((task) => {
            const isOverdue = overdueIds.has(task.id);
            const isBusy = busyTaskId === task.id;
            const confidencePct =
              typeof task.confidence === 'number' ? `${Math.round(task.confidence * 100)}%` : null;

            return (
              <article
                key={task.id}
                className={`task-review-card ${task.status === 'completed' ? 'is-completed-card' : ''}`}
              >
                <div className="task-review-top">
                  <div className="task-review-main">
                    <div className="task-review-title-row">
                      <h3 className="task-review-title">{task.title}</h3>
                      <span className={`priority-badge ${getPriorityClass(task.priority)}`}>
                        {formatPriorityLabel(task.priority)}
                      </span>
                      <span className={`status-badge ${getStatusClass(task.status)}`}>
                        {formatStatusLabel(task.status)}
                      </span>
                      {isOverdue && (
                        <span className="status-badge status-badge--coral">
                          <AlertTriangle size={12} />
                          Overdue
                        </span>
                      )}
                    </div>

                    {task.description && (
                      <p className="task-review-desc">{task.description}</p>
                    )}

                    <div className="task-review-meta">
                      <span>
                        <strong>Meeting:</strong> {task.meeting_title}
                      </span>
                      <span>
                        <User size={13} />
                        {task.assignee || 'Unassigned'}
                      </span>
                      <span className={isOverdue ? 'text-coral-strong' : ''}>
                        <Calendar size={13} />
                        {task.due_date ? formatDisplayDate(task.due_date) : 'No due date'}
                      </span>
                    </div>
                  </div>

                  {/* Action Controls */}
                  <div className="task-review-actions">
                    {task.status === 'pending_approval' && (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary btn-xs"
                          disabled={isBusy}
                          onClick={() => onApprove(task.id)}
                        >
                          <Check size={14} />
                          <span>{isBusy ? 'Syncing...' : 'Approve & Sync'}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-coral-outline btn-xs"
                          disabled={isBusy}
                          onClick={() => onReject(task.id)}
                        >
                          <X size={14} />
                          <span>Reject</span>
                        </button>
                      </>
                    )}

                    {task.status === 'approved' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
                        disabled={isBusy}
                        onClick={() => onMarkComplete(task.id)}
                      >
                        <CheckCircle2 size={14} />
                        <span>{isBusy ? 'Saving...' : 'Mark Completed'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      disabled={isBusy}
                      onClick={() => onEditTask(task)}
                    >
                      <Pencil size={13} />
                      <span>Edit</span>
                    </button>
                  </div>
                </div>

                {/* Evidence Verification & Jira/Calendar Sync Footer */}
                <div className="task-review-footer">
                  <div className="task-evidence-box">
                    <Quote size={14} className="evidence-quote-icon" />
                    <span className="evidence-text">&ldquo;{task.evidence}&rdquo;</span>
                    {confidencePct && (
                      <span className="confidence-pill">{confidencePct} confidence</span>
                    )}
                  </div>

                  <div className="sync-chips-row">
                    <span className={`sync-chip ${getSyncBadgeClass(task.jira_sync_status)}`}>
                      <GitBranch size={12} />
                      <span>
                        Jira: {task.jira_issue_id ? task.jira_issue_id : task.jira_sync_status}
                      </span>
                    </span>
                    <span className={`sync-chip ${getSyncBadgeClass(task.calendar_sync_status)}`}>
                      <Calendar size={12} />
                      <span>
                        Calendar:{' '}
                        {task.calendar_event_id ? 'Event Synced' : task.calendar_sync_status}
                      </span>
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
