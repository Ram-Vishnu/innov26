import { BarChart3, Calendar, GitBranch } from 'lucide-react';
import { buildWeekdayActivity } from '../utils/taskHelpers';

export default function MeetingInsightsChart({ tasks }) {
  const weekdayBars = buildWeekdayActivity(tasks);
  const maxTasks = Math.max(...weekdayBars.map((b) => b.tasksCount), 4);

  const totalTasks = tasks.length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const approvedCount = tasks.filter((t) => t.status === 'approved').length;
  const pendingCount = tasks.filter((t) => t.status === 'pending_approval').length;
  const rejectedCount = tasks.filter((t) => t.status === 'rejected').length;

  const jiraSynced = tasks.filter((t) => t.jira_sync_status === 'synced').length;
  const jiraFailed = tasks.filter((t) => t.jira_sync_status === 'failed').length;
  const calSynced = tasks.filter((t) => t.calendar_sync_status === 'synced').length;
  const calFailed = tasks.filter((t) => t.calendar_sync_status === 'failed').length;

  const completionPct = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

  return (
    <section className="dashboard-panel" id="insights-section">
      <div className="panel-header">
        <div className="panel-title-group">
          <h2 className="panel-title">Meeting Insights &amp; Sync</h2>
          <p className="panel-subtitle">
            Extracted task activity by weekday and Jira / Calendar sync health
          </p>
        </div>
        <span className="panel-count-pill">{totalTasks} Total Tasks</span>
      </div>

      {totalTasks === 0 ? (
        <div className="empty-state-box">
          <BarChart3 size={28} />
          <p>No task activity yet. Process a meeting transcript to populate insights.</p>
        </div>
      ) : (
        <>
          <div className="insights-chart-box">
            <div className="insights-y-axis" aria-hidden="true">
              <span>{maxTasks}</span>
              <span>{Math.ceil(maxTasks / 2)}</span>
              <span>0</span>
            </div>

            <div className="insights-bars-grid insights-bars-grid--7" role="img" aria-label="Tasks extracted per weekday">
              {weekdayBars.map((bar) => {
                const heightPct =
                  bar.tasksCount === 0
                    ? 6
                    : Math.max(16, Math.round((bar.tasksCount / maxTasks) * 100));
                return (
                  <div key={bar.day} className="insights-bar-col">
                    <div className="insights-bar-track">
                      <div
                        className={`insights-bar-fill ${bar.isPeak ? 'is-peak' : ''} ${
                          bar.tasksCount === 0 ? 'is-zero' : ''
                        }`}
                        style={{ height: `${heightPct}%` }}
                        title={`${bar.day}: ${bar.tasksCount} tasks across ${bar.meetingsCount} meetings`}
                      >
                        {bar.tasksCount > 0 && (
                          <span className="insights-bar-tooltip">{bar.tasksCount}</span>
                        )}
                      </div>
                    </div>
                    <span className="insights-bar-label">{bar.day}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="insights-progress-card">
            <div className="insights-progress-header">
              <span className="insights-progress-label">
                <BarChart3 size={16} />
                Task Workflow Progress
              </span>
              <span className="insights-progress-pct">{completionPct}% Completed</span>
            </div>

            <div className="progress-track" aria-hidden="true">
              <div
                className="progress-segment progress-segment--teal"
                style={{ width: `${(completedCount / totalTasks) * 100}%` }}
              />
              <div
                className="progress-segment progress-segment--deep"
                style={{ width: `${(approvedCount / totalTasks) * 100}%` }}
              />
              <div
                className="progress-segment progress-segment--peach"
                style={{ width: `${(pendingCount / totalTasks) * 100}%` }}
              />
              <div
                className="progress-segment progress-segment--coral"
                style={{ width: `${(rejectedCount / totalTasks) * 100}%` }}
              />
            </div>

            <div className="insights-legend">
              <span className="legend-item">
                <span className="legend-dot legend-dot--teal" />
                Completed ({completedCount})
              </span>
              <span className="legend-item">
                <span className="legend-dot legend-dot--deep" />
                Approved ({approvedCount})
              </span>
              <span className="legend-item">
                <span className="legend-dot legend-dot--peach" />
                Pending ({pendingCount})
              </span>
              <span className="legend-item">
                <span className="legend-dot legend-dot--coral" />
                Rejected ({rejectedCount})
              </span>
            </div>

            <div className="sync-summary-row">
              <div className="sync-summary-item">
                <GitBranch size={14} />
                <span>
                  Jira: <strong>{jiraSynced}</strong> synced
                  {jiraFailed > 0 ? `, ${jiraFailed} failed` : ''}
                </span>
              </div>
              <div className="sync-summary-item">
                <Calendar size={14} />
                <span>
                  Calendar: <strong>{calSynced}</strong> synced
                  {calFailed > 0 ? `, ${calFailed} failed` : ''}
                </span>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
