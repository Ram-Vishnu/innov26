import { useMemo, useState } from 'react';
import { Search, Sparkles } from 'lucide-react';
import TaskTable from '../components/TaskTable';
import { useWorkspace } from '../context/WorkspaceContext';
import './DashboardPage.css';

export default function TasksPage() {
  const {
    allTasks,
    overdueTasks,
    overdueIds,
    isLoading,
    busyTaskId,
    openProcessModal,
    openEditModal,
    approveTask,
    rejectTask,
    markComplete,
  } = useWorkspace();

  const [taskFilter, setTaskFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const visibleTasks = useMemo(() => {
    let base = allTasks;
    if (taskFilter === 'overdue') {
      base = overdueTasks;
    } else if (taskFilter !== 'all') {
      base = allTasks.filter((t) => t.status === taskFilter);
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;

    return base.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.meeting_title || '').toLowerCase().includes(q) ||
        (t.assignee || '').toLowerCase().includes(q),
    );
  }, [allTasks, overdueTasks, taskFilter, searchQuery]);

  return (
    <div className="echo-container workspace-page-pad">
      <section className="welcome-section">
        <div>
          <h1 className="welcome-title">Tasks &amp; Approvals</h1>
          <p className="welcome-subtitle">
            Review transcript evidence, approve tasks for Jira &amp; Calendar sync, and track
            deadlines.
          </p>
        </div>

        <button type="button" className="btn btn-primary" onClick={openProcessModal}>
          <Sparkles size={17} />
          <span>Process Meeting</span>
        </button>
      </section>

      <div className="page-toolbar">
        <div className="search-input-box">
          <Search size={16} className="search-input-icon" />
          <input
            type="search"
            className="search-input"
            placeholder="Search by task, assignee, or meeting..."
            aria-label="Search tasks"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <span className="panel-count-pill">{visibleTasks.length} Tasks Shown</span>
      </div>

      <TaskTable
        tasks={visibleTasks}
        overdueIds={overdueIds}
        filterStatus={taskFilter}
        onFilterChange={setTaskFilter}
        busyTaskId={busyTaskId}
        onApprove={approveTask}
        onReject={rejectTask}
        onMarkComplete={markComplete}
        onEditTask={openEditModal}
        isLoading={isLoading}
      />
    </div>
  );
}
