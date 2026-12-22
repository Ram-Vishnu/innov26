import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Filter,
  GitBranch,
  MoreVertical,
  Pencil,
  PlugZap,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  formatDisplayDate,
  formatPriorityLabel,
  formatStatusLabel,
} from '../utils/taskHelpers';
import './TasksPage.css';

const PAGE_SIZE = 5;

function JiraLogoIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="12" width="12.7" height="12.7" rx="2.5" transform="rotate(-45 3 12)" fill="#2684FF" />
      <rect x="8.2" y="12" width="5.4" height="5.4" rx="1" transform="rotate(-45 8.2 12)" fill="#FFFFFF" />
    </svg>
  );
}

function GoogleCalendarIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="18" height="17" rx="3" fill="#FFFFFF" stroke="#136F63" strokeWidth="1.6" />
      <path d="M3 8C3 6.34 4.34 5 6 5H18C19.66 5 21 6.34 21 8V9H3V8Z" fill="#2684FF" />
      <path d="M18 17H21V19C21 20.1 20.1 21 19 21H18V17Z" fill="#34A853" />
      <path d="M3 17H6V21H5C3.9 21 3 20.1 3 19V17Z" fill="#FBBC05" />
      <text x="12" y="17.5" textAnchor="middle" fill="#0F3D3E" fontSize="8.5" fontWeight="800">
        31
      </text>
    </svg>
  );
}

function getInitials(name) {
  if (!name || name === 'Unassigned') return '?';
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
}

function isDueThisWeek(dueDateStr) {
  if (!dueDateStr) return false;
  const due = new Date(`${String(dueDateStr).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(due.getTime())) return false;
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  return due >= start && due <= end;
}

export default function TasksPage() {
  const {
    allTasks,
    overdueTasks,
    overdueIds,
    developers,
    jiraStatus,
    calendarStatus,
    isLoading,
    busyTaskId,
    openProcessModal,
    openCreateTaskModal,
    openEditModal,
    openScheduleModal,
    approveTask,
    rejectTask,
    markComplete,
    deleteTask,
    pushToJira,
    cancelCalendarEvent,
  } = useWorkspace();

  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => {
    const t = searchParams.get('tab');
    return ['all', 'my', 'meeting', 'overdue'].includes(t) ? t : 'all';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || 'all');
  const [deadlineFilter, setDeadlineFilter] = useState(() => searchParams.get('deadline') || 'all');
  const [selectedPerson, setSelectedPerson] = useState('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [openMenuTaskId, setOpenMenuTaskId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  const filterRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (filterRef.current && !filterRef.current.contains(e.target)) {
        setFilterOpen(false);
      }
      if (!e.target.closest('.tp-action-wrap')) {
        setOpenMenuTaskId(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Derive current user preview name for "My Tasks"
  const currentUserName = useMemo(() => {
    try {
      const raw = localStorage.getItem('echo_user_preview');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.name) return parsed.name.toLowerCase();
      }
    } catch {
      // ignore
    }
    return '';
  }, []);

  // KPI calculations from live backend tasks
  const totalCount = allTasks.length;
  const inProgressCount = allTasks.filter((t) => t.status === 'approved').length;
  const completedCount = allTasks.filter((t) => t.status === 'completed').length;
  const dueThisWeekCount = allTasks.filter(
    (t) => t.status !== 'completed' && isDueThisWeek(t.due_date),
  ).length;
  const overdueCount = overdueTasks.length;

  const myTasksCount = useMemo(() => {
    if (!currentUserName) return allTasks.filter((t) => t.status === 'pending_approval').length;
    return allTasks.filter((t) =>
      (t.assignee || '').toLowerCase().includes(currentUserName),
    ).length;
  }, [allTasks, currentUserName]);

  // Team members list combining registered developers + any task assignees
  const teamMembers = useMemo(() => {
    const map = new Map();
    for (const dev of developers) {
      map.set(dev.name, {
        name: dev.name,
        role: (dev.skills && dev.skills.slice(0, 2).join(' · ')) || dev.email || 'Team Member',
        tasksCount: 0,
      });
    }
    for (const task of allTasks) {
      const key = (task.assignee || '').trim() || 'Unassigned';
      if (!map.has(key)) {
        map.set(key, {
          name: key,
          role: key === 'Unassigned' ? 'Needs owner' : 'Contributor',
          tasksCount: 0,
        });
      }
      map.get(key).tasksCount += 1;
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.name === 'Unassigned') return 1;
      if (b.name === 'Unassigned') return -1;
      return b.tasksCount - a.tasksCount;
    });
  }, [developers, allTasks]);

  // Filter tasks based on tab, person, search, priority, status
  const filteredTasks = useMemo(() => {
    let base = allTasks;
    if (activeTab === 'overdue') {
      base = overdueTasks;
    } else if (activeTab === 'my') {
      base = currentUserName
        ? allTasks.filter((t) => (t.assignee || '').toLowerCase().includes(currentUserName))
        : allTasks.filter((t) => t.status === 'pending_approval');
    }

    if (selectedPerson !== 'all') {
      base = base.filter((t) => ((t.assignee || '').trim() || 'Unassigned') === selectedPerson);
    }

    if (priorityFilter !== 'all') {
      base = base.filter((t) => (t.priority || '').toLowerCase() === priorityFilter);
    }

    if (statusFilter !== 'all') {
      base = base.filter((t) => t.status === statusFilter);
    }

    if (deadlineFilter === 'due_today') {
      const todayIso = new Date().toLocaleDateString('en-CA');
      base = base.filter(
        (t) => t.status !== 'completed' && String(t.due_date || '').slice(0, 10) === todayIso,
      );
    } else if (deadlineFilter === 'due_this_week') {
      base = base.filter((t) => t.status !== 'completed' && isDueThisWeek(t.due_date));
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;

    return base.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.assignee || '').toLowerCase().includes(q) ||
        (t.meeting_title || '').toLowerCase().includes(q),
    );
  }, [
    allTasks,
    overdueTasks,
    activeTab,
    currentUserName,
    selectedPerson,
    priorityFilter,
    statusFilter,
    deadlineFilter,
    searchQuery,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pageTasks = filteredTasks.slice(startIdx, startIdx + PAGE_SIZE);

  // Group for "By Meeting" tab
  const groupedByMeeting = useMemo(() => {
    const map = new Map();
    for (const task of filteredTasks) {
      const key = task.meeting_title || 'General';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(task);
    }
    return Array.from(map.entries());
  }, [filteredTasks]);

  const handleToggleDoneCheckbox = (task) => {
    if (task.status === 'completed') {
      openEditModal(task);
    } else {
      markComplete(task.id);
    }
  };

  const getPriorityBadgeClass = (priority) => {
    const norm = (priority || 'medium').toLowerCase();
    if (norm === 'high') return 'tp-pill--high';
    if (norm === 'low') return 'tp-pill--low';
    return 'tp-pill--medium';
  };

  const getStatusBadgeClass = (status) => {
    if (status === 'completed') return 'tp-status--completed';
    if (status === 'approved') return 'tp-status--approved';
    if (status === 'rejected') return 'tp-status--rejected';
    return 'tp-status--pending';
  };

  const getStatusDisplayLabel = (status) => {
    if (status === 'approved') return 'In Progress';
    if (status === 'pending_approval') return 'To Do';
    return formatStatusLabel(status);
  };

  const renderTaskRow = (task, idx) => {
    const isBusy = busyTaskId === task.id;
    const isOverdue = overdueIds.has(task.id);
    const isMenuOpen = openMenuTaskId === task.id;

    return (
      <tr key={task.id}>
        <td>
          <input
            type="checkbox"
            className="tp-checkbox"
            checked={task.status === 'completed'}
            disabled={isBusy}
            onChange={() => handleToggleDoneCheckbox(task)}
            aria-label={`Mark ${task.title} complete`}
          />
        </td>

        <td className="tp-task-cell">
          <div className="tp-task-title">{task.title}</div>
          {task.description && <div className="tp-task-desc">{task.description}</div>}
        </td>

        <td>
          <div className="tp-assignee-cell">
            <span
              className={`tp-initials-pill ${idx % 2 === 1 ? 'tp-initials-pill--alt' : ''}`}
              aria-hidden="true"
            >
              {getInitials(task.assignee || 'Unassigned')}
            </span>
            <span>{task.assignee || 'Unassigned'}</span>
          </div>
        </td>

        <td>
          <span className={`tp-pill ${getPriorityBadgeClass(task.priority)}`}>
            {formatPriorityLabel(task.priority)}
          </span>
        </td>

        <td>
          <span className={`tp-pill ${getStatusBadgeClass(task.status)}`}>
            {getStatusDisplayLabel(task.status)}
          </span>
        </td>

        <td>
          <span className={`tp-date-cell ${isOverdue ? 'text-coral-strong' : ''}`}>
            <Calendar size={13} />
            {task.due_date ? formatDisplayDate(task.due_date) : 'Not set'}
          </span>
        </td>

        <td className="tp-meeting-cell" title={task.meeting_title}>
          {task.meeting_id ? (
            <Link to={`/meetings/${task.meeting_id}`} style={{ color: 'inherit' }}>
              {task.meeting_title}
            </Link>
          ) : (
            task.meeting_title
          )}
        </td>

        <td>
          <div className="tp-int-icons">
            {task.jira_issue_url ? (
              <a
                href={task.jira_issue_url}
                target="_blank"
                rel="noreferrer"
                className="tp-int-icon-btn is-synced"
                title={`Open Jira issue ${task.jira_issue_id}`}
              >
                <JiraLogoIcon size={18} />
              </a>
            ) : (
              <button
                type="button"
                className={`tp-int-icon-btn ${task.jira_issue_id ? 'is-synced' : ''}`}
                disabled={isBusy}
                onClick={() => pushToJira(task.id)}
                title={task.jira_issue_id ? `Jira: ${task.jira_issue_id}` : 'Push task to Jira'}
              >
                <JiraLogoIcon size={18} />
              </button>
            )}

            {task.calendar_event_link ? (
              <a
                href={task.calendar_event_link}
                target="_blank"
                rel="noreferrer"
                className="tp-int-icon-btn is-synced"
                title="Open Google Calendar event"
              >
                <GoogleCalendarIcon size={19} />
              </a>
            ) : (
              <button
                type="button"
                className={`tp-int-icon-btn ${task.calendar_event_id ? 'is-synced' : ''}`}
                disabled={isBusy}
                onClick={() => openScheduleModal(task, Boolean(task.calendar_event_id))}
                title={
                  task.calendar_event_id
                    ? 'Reschedule Google Calendar event'
                    : 'Schedule on Google Calendar'
                }
              >
                <GoogleCalendarIcon size={19} />
              </button>
            )}
          </div>
        </td>

        <td>
          <div className="tp-action-wrap">
            <button
              type="button"
              className="tp-more-btn"
              aria-label={`Actions for ${task.title}`}
              onClick={() => setOpenMenuTaskId(isMenuOpen ? null : task.id)}
            >
              <MoreVertical size={16} />
            </button>

            {isMenuOpen && (
              <div className="tp-action-menu" role="menu">
                {task.status === 'pending_approval' && (
                  <>
                    <button
                      type="button"
                      className="tp-menu-item"
                      onClick={() => {
                        setOpenMenuTaskId(null);
                        approveTask(task.id);
                      }}
                    >
                      <Check size={14} /> Approve &amp; Sync
                    </button>
                    <button
                      type="button"
                      className="tp-menu-item tp-menu-item--danger"
                      onClick={() => {
                        setOpenMenuTaskId(null);
                        rejectTask(task.id);
                      }}
                    >
                      <X size={14} /> Reject
                    </button>
                  </>
                )}

                <button
                  type="button"
                  className="tp-menu-item"
                  onClick={() => {
                    setOpenMenuTaskId(null);
                    openEditModal(task);
                  }}
                >
                  <Pencil size={14} /> Edit Task
                </button>

                {!task.jira_issue_id && (
                  <button
                    type="button"
                    className="tp-menu-item"
                    onClick={() => {
                      setOpenMenuTaskId(null);
                      pushToJira(task.id);
                    }}
                  >
                    <GitBranch size={14} /> Push to Jira
                  </button>
                )}

                <button
                  type="button"
                  className="tp-menu-item"
                  onClick={() => {
                    setOpenMenuTaskId(null);
                    openScheduleModal(task, Boolean(task.calendar_event_id));
                  }}
                >
                  <CalendarClock size={14} />{' '}
                  {task.calendar_event_id ? 'Reschedule Event' : 'Schedule Event'}
                </button>

                {task.calendar_event_id && (
                  <button
                    type="button"
                    className="tp-menu-item tp-menu-item--danger"
                    onClick={() => {
                      setOpenMenuTaskId(null);
                      cancelCalendarEvent(task.id);
                    }}
                  >
                    <X size={14} /> Cancel Event
                  </button>
                )}

                <button
                  type="button"
                  className="tp-menu-item tp-menu-item--danger"
                  onClick={() => {
                    setOpenMenuTaskId(null);
                    deleteTask(task.id);
                  }}
                >
                  <Trash2 size={14} /> Delete Task
                </button>
              </div>
            )}
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="echo-container tp-page">
      {/* Page Header */}
      <header className="tp-header">
        <div>
          <h1 className="tp-title">Tasks &amp; Team Assignments</h1>
          <p className="tp-subtitle">
            AI-extracted action items from meetings, assigned to your team, with Jira and Google
            Calendar integration.
          </p>
        </div>

        <div className="tp-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => openCreateTaskModal('')}
          >
            <Plus size={16} />
            <span>Create Task</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={openProcessModal}>
            <Sparkles size={16} />
            <span>Analyze Meeting</span>
          </button>
        </div>
      </header>

      {/* Main 2-Column Layout */}
      <div className="tp-layout">
        {/* Left Main Column */}
        <div className="tp-main-col">
          {/* 5 KPI Summary Cards */}
          <section className="tp-kpi-row" aria-label="Task statistics">
            <div className="tp-kpi-card">
              <div className="tp-kpi-icon tp-kpi-icon--teal" aria-hidden="true">
                <CheckSquare size={20} />
              </div>
              <div>
                <div className="tp-kpi-value">{totalCount}</div>
                <div className="tp-kpi-label">Total Tasks</div>
              </div>
            </div>

            <div className="tp-kpi-card">
              <div className="tp-kpi-icon tp-kpi-icon--progress" aria-hidden="true">
                <RefreshCw size={20} />
              </div>
              <div>
                <div className="tp-kpi-value">{inProgressCount}</div>
                <div className="tp-kpi-label">In Progress</div>
              </div>
            </div>

            <div className="tp-kpi-card">
              <div className="tp-kpi-icon tp-kpi-icon--done" aria-hidden="true">
                <CheckCircle2 size={20} />
              </div>
              <div>
                <div className="tp-kpi-value">{completedCount}</div>
                <div className="tp-kpi-label">Completed</div>
              </div>
            </div>

            <div className="tp-kpi-card">
              <div className="tp-kpi-icon tp-kpi-icon--week" aria-hidden="true">
                <Calendar size={20} />
              </div>
              <div>
                <div className="tp-kpi-value">{dueThisWeekCount}</div>
                <div className="tp-kpi-label">Due This Week</div>
              </div>
            </div>

            <div className="tp-kpi-card">
              <div className="tp-kpi-icon tp-kpi-icon--overdue" aria-hidden="true">
                <AlertCircle size={20} />
              </div>
              <div>
                <div className="tp-kpi-value">{overdueCount}</div>
                <div className="tp-kpi-label">Overdue</div>
              </div>
            </div>
          </section>

          {/* Main Task Table Card */}
          <section className="tp-table-card">
            <div className="tp-toolbar">
              <div className="tp-tabs" role="tablist" aria-label="Task views">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'all'}
                  className={`tp-tab ${activeTab === 'all' ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveTab('all');
                    setCurrentPage(1);
                  }}
                >
                  <span>All Tasks</span>
                  <span className="tp-tab-count">{totalCount}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'my'}
                  className={`tp-tab ${activeTab === 'my' ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveTab('my');
                    setCurrentPage(1);
                  }}
                >
                  <span>My Tasks</span>
                  <span className="tp-tab-count">{myTasksCount}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'meeting'}
                  className={`tp-tab ${activeTab === 'meeting' ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveTab('meeting');
                    setCurrentPage(1);
                  }}
                >
                  <span>By Meeting</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'overdue'}
                  className={`tp-tab ${activeTab === 'overdue' ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveTab('overdue');
                    setCurrentPage(1);
                  }}
                >
                  <span>Overdue</span>
                  <span className="tp-tab-count tp-tab-count--overdue">{overdueCount}</span>
                </button>
              </div>

              <div className="tp-toolbar-right">
                <div className="tp-search-box">
                  <Search size={14} className="tp-search-icon" />
                  <input
                    type="search"
                    className="tp-search-input"
                    placeholder="Search tasks..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                  />
                </div>

                <div className="tp-filter-wrap" ref={filterRef}>
                  <button
                    type="button"
                    className="tp-filter-btn"
                    onClick={() => setFilterOpen((prev) => !prev)}
                  >
                    <Filter size={14} />
                    <span>Filters</span>
                  </button>

                  {filterOpen && (
                    <div className="tp-filter-popover">
                      <label className="tp-filter-field">
                        <span>Priority</span>
                        <select
                          value={priorityFilter}
                          onChange={(e) => {
                            setPriorityFilter(e.target.value);
                            setCurrentPage(1);
                          }}
                        >
                          <option value="all">All Priorities</option>
                          <option value="high">High</option>
                          <option value="medium">Medium</option>
                          <option value="low">Low</option>
                        </select>
                      </label>

                      <label className="tp-filter-field">
                        <span>Status</span>
                        <select
                          value={statusFilter}
                          onChange={(e) => {
                            setStatusFilter(e.target.value);
                            setCurrentPage(1);
                          }}
                        >
                          <option value="all">All Statuses</option>
                          <option value="pending_approval">To Do (Pending Approval)</option>
                          <option value="approved">In Progress (Approved)</option>
                          <option value="completed">Completed</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </label>

                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => {
                          setPriorityFilter('all');
                          setStatusFilter('all');
                          setDeadlineFilter('all');
                          setSelectedPerson('all');
                          setCurrentPage(1);
                          setFilterOpen(false);
                        }}
                      >
                        Reset Filters
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {isLoading ? (
              <div className="tp-empty">Loading tasks from backend...</div>
            ) : filteredTasks.length === 0 ? (
              <div className="tp-empty">
                No tasks match your current view. Click <strong>+ Create Task</strong> or{' '}
                <strong>Process Meeting</strong> to add action items.
              </div>
            ) : (
              <div className="tp-table-scroll">
                <table className="tp-table">
                  <thead>
                    <tr>
                      <th style={{ width: '40px' }} />
                      <th>Task</th>
                      <th>Assignee</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Due Date</th>
                      <th>Meeting</th>
                      <th>Integrations</th>
                      <th style={{ width: '44px' }} />
                    </tr>
                  </thead>

                  {activeTab === 'meeting' ? (
                    groupedByMeeting.map(([meetingTitle, items]) => (
                      <tbody key={meetingTitle}>
                        <tr>
                          <td colSpan={9} className="tp-group-header">
                            {meetingTitle} ({items.length})
                          </td>
                        </tr>
                        {items.map((task, idx) => renderTaskRow(task, idx))}
                      </tbody>
                    ))
                  ) : (
                    <tbody>{pageTasks.map((task, idx) => renderTaskRow(task, idx))}</tbody>
                  )}
                </table>
              </div>
            )}

            {activeTab !== 'meeting' && filteredTasks.length > 0 && (
              <div className="tp-pagination">
                <span>
                  Showing {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, filteredTasks.length)} of{' '}
                  {filteredTasks.length} tasks
                </span>

                <div className="tp-page-controls">
                  <button
                    type="button"
                    className="tp-page-btn"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={14} />
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      className={`tp-page-btn ${safePage === pageNum ? 'is-active' : ''}`}
                      onClick={() => setCurrentPage(pageNum)}
                    >
                      {pageNum}
                    </button>
                  ))}

                  <button
                    type="button"
                    className="tp-page-btn"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Sidebar Column */}
        <aside className="tp-side-col">
          {/* Team Members Card */}
          <section className="tp-side-card" aria-labelledby="tp-members-heading">
            <h2 id="tp-members-heading" className="tp-side-heading">
              <Users size={18} />
              <span>Team Members ({teamMembers.length})</span>
            </h2>

            <div className="tp-member-list">
              {teamMembers.map((member, idx) => {
                const isSelected = selectedPerson === member.name;
                return (
                  <button
                    key={member.name}
                    type="button"
                    className={`tp-member-row ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => {
                      setSelectedPerson(isSelected ? 'all' : member.name);
                      setCurrentPage(1);
                    }}
                    title={isSelected ? 'Click to show all members' : `Filter tasks by ${member.name}`}
                  >
                    <div className="tp-member-left">
                      <span
                        className={`tp-member-avatar ${
                          idx % 2 === 1 ? 'tp-member-avatar--peach' : ''
                        }`}
                        aria-hidden="true"
                      >
                        {getInitials(member.name)}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div className="tp-member-name">{member.name}</div>
                        <div className="tp-member-role">{member.role}</div>
                      </div>
                    </div>

                    <span className="tp-member-count">
                      {member.tasksCount} {member.tasksCount === 1 ? 'Task' : 'Tasks'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Integrations Card */}
          <section className="tp-side-card" aria-labelledby="tp-integrations-heading">
            <h2 id="tp-integrations-heading" className="tp-side-heading">
              <PlugZap size={18} />
              <span>Integrations</span>
            </h2>

            <div className="tp-integration-row">
              <div className="tp-int-brand">
                <JiraLogoIcon size={24} />
                <div>
                  <div className="tp-int-name">Jira</div>
                  <div className="tp-int-status">
                    <span
                      className={`tp-status-dot ${
                        jiraStatus?.connected ? 'tp-status-dot--on' : 'tp-status-dot--off'
                      }`}
                    />
                    <span>{jiraStatus?.connected ? 'Connected' : 'Not Connected'}</span>
                  </div>
                </div>
              </div>

              {jiraStatus?.connected && jiraStatus.site_url ? (
                <a
                  href={jiraStatus.site_url}
                  target="_blank"
                  rel="noreferrer"
                  className="tp-open-link"
                >
                  <span>Open Jira</span>
                  <ExternalLink size={11} />
                </a>
              ) : (
                <Link to="/integrations" className="tp-open-link">
                  <span>Connect</span>
                  <ExternalLink size={11} />
                </Link>
              )}
            </div>

            <div className="tp-integration-row">
              <div className="tp-int-brand">
                <GoogleCalendarIcon size={26} />
                <div>
                  <div className="tp-int-name">Google Calendar</div>
                  <div className="tp-int-status">
                    <span
                      className={`tp-status-dot ${
                        calendarStatus?.connected ? 'tp-status-dot--on' : 'tp-status-dot--off'
                      }`}
                    />
                    <span>{calendarStatus?.connected ? 'Connected' : 'Not Connected'}</span>
                  </div>
                </div>
              </div>

              {calendarStatus?.connected ? (
                <a
                  href="https://calendar.google.com"
                  target="_blank"
                  rel="noreferrer"
                  className="tp-open-link"
                >
                  <span>Open Calendar</span>
                  <ExternalLink size={11} />
                </a>
              ) : (
                <Link to="/integrations" className="tp-open-link">
                  <span>Connect</span>
                  <ExternalLink size={11} />
                </Link>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
