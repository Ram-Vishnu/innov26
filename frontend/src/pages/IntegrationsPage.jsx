import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  RefreshCw,
  Unlink,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { echoApi } from '../services/api';
import './IntegrationsPage.css';

export default function IntegrationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { refreshData } = useWorkspace();

  const [jira, setJira] = useState(null);
  const [jiraProjects, setJiraProjects] = useState([]);
  const [selectedProjectKey, setSelectedProjectKey] = useState('');
  const [calendar, setCalendar] = useState(null);
  const [googleCalendars, setGoogleCalendars] = useState([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState('primary');

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');
  const [banner, setBanner] = useState(null);

  const loadStatuses = useCallback(async () => {
    setLoading(true);
    try {
      const [jiraRes, calRes] = await Promise.all([
        echoApi.getJiraStatus(),
        echoApi.getCalendarStatus(),
      ]);
      setJira(jiraRes);
      setCalendar(calRes);
      setSelectedProjectKey(jiraRes.selected_project_key || '');
      setSelectedCalendarId(calRes.selected_calendar_id || 'primary');

      if (jiraRes.connected) {
        try {
          const projRes = await echoApi.getJiraProjects();
          setJiraProjects(projRes.projects || []);
        } catch (err) {
          setBanner({ type: 'error', text: err.message || 'Could not load Jira projects.' });
        }
      } else {
        setJiraProjects([]);
      }

      if (calRes.connected) {
        try {
          const calsRes = await echoApi.getGoogleCalendars();
          setGoogleCalendars(calsRes.calendars || []);
        } catch (err) {
          setBanner({ type: 'error', text: err.message || 'Could not load Google Calendars.' });
        }
      } else {
        setGoogleCalendars([]);
      }
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed to check integration status.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const jiraParam = searchParams.get('jira');
    const calParam = searchParams.get('calendar');
    const reason = searchParams.get('reason');

    if (jiraParam === 'connected') {
      setBanner({ type: 'success', text: 'Jira Cloud connected successfully via OAuth 2.0.' });
      setSearchParams({}, { replace: true });
      refreshData();
    } else if (jiraParam === 'error') {
      setBanner({ type: 'error', text: `Jira OAuth failed: ${reason || 'Unknown error'}` });
      setSearchParams({}, { replace: true });
    } else if (calParam === 'connected') {
      setBanner({ type: 'success', text: 'Google Calendar connected successfully via OAuth 2.0.' });
      setSearchParams({}, { replace: true });
      refreshData();
    } else if (calParam === 'error') {
      setBanner({
        type: 'error',
        text: `Google Calendar OAuth failed: ${reason || 'Unknown error'}`,
      });
      setSearchParams({}, { replace: true });
    }

    loadStatuses();
  }, [searchParams, setSearchParams, loadStatuses, refreshData]);

  const handleConnectJira = async () => {
    setBusyAction('jira-connect');
    setBanner(null);
    try {
      const { auth_url } = await echoApi.connectJira();
      window.location.href = auth_url;
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
      setBusyAction('');
    }
  };

  const handleSaveJiraProject = async () => {
    if (!selectedProjectKey) return;
    setBusyAction('jira-project');
    setBanner(null);
    try {
      const projectObj = jiraProjects.find((p) => p.key === selectedProjectKey);
      const saved = await echoApi.selectJiraProject(
        selectedProjectKey,
        projectObj?.name || selectedProjectKey,
      );
      setJira((prev) => ({ ...prev, ...saved }));
      setBanner({
        type: 'success',
        text: `Default Jira project set to ${saved.selected_project_name} (${saved.selected_project_key}).`,
      });
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setBusyAction('');
    }
  };

  const handleDisconnectJira = async () => {
    setBusyAction('jira-disconnect');
    setBanner(null);
    try {
      await echoApi.disconnectJira();
      await loadStatuses();
      refreshData();
      setBanner({ type: 'success', text: 'Jira Cloud disconnected.' });
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setBusyAction('');
    }
  };

  const handleConnectCalendar = async () => {
    setBusyAction('cal-connect');
    setBanner(null);
    try {
      const { auth_url } = await echoApi.connectCalendar();
      window.location.href = auth_url;
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
      setBusyAction('');
    }
  };

  const handleSaveGoogleCalendar = async () => {
    if (!selectedCalendarId) return;
    setBusyAction('cal-select');
    setBanner(null);
    try {
      const calObj = googleCalendars.find((c) => c.id === selectedCalendarId);
      const saved = await echoApi.selectGoogleCalendar(
        selectedCalendarId,
        calObj?.summary || selectedCalendarId,
      );
      setCalendar((prev) => ({ ...prev, ...saved }));
      setBanner({
        type: 'success',
        text: `Default Google Calendar set to ${saved.selected_calendar_name}.`,
      });
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setBusyAction('');
    }
  };

  const handleDisconnectCalendar = async () => {
    setBusyAction('cal-disconnect');
    setBanner(null);
    try {
      await echoApi.disconnectCalendar();
      await loadStatuses();
      refreshData();
      setBanner({ type: 'success', text: 'Google Calendar disconnected.' });
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setBusyAction('');
    }
  };

  return (
    <div className="echo-container integrations-page">
      <section className="welcome-section">
        <div>
          <h1 className="welcome-title">Integrations</h1>
          <p className="welcome-subtitle">
            Connect real Jira Cloud and Google Calendar accounts using OAuth 2.0 to push issues and
            schedule task events.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          disabled={loading}
          onClick={loadStatuses}
        >
          <RefreshCw size={16} className={loading ? 'is-spinning' : ''} />
          <span>Refresh Status</span>
        </button>
      </section>

      {banner && (
        <div
          className={`dashboard-banner dashboard-banner--${
            banner.type === 'success' ? 'success' : 'error'
          }`}
          role={banner.type === 'error' ? 'alert' : 'status'}
        >
          <div className="dashboard-banner-left">
            {banner.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{banner.text}</span>
          </div>
        </div>
      )}

      <div className="integrations-grid">
        {/* Jira Cloud OAuth 2.0 Card */}
        <article className="integration-card">
          <div className="integration-card-top">
            <div className="integration-brand">
              <div className="integration-icon-box integration-icon-box--jira" aria-hidden="true">
                <GitBranch size={22} />
              </div>
              <div>
                <h2 className="integration-title">Jira Cloud</h2>
                <p className="integration-subtitle">Atlassian OAuth 2.0 (3LO)</p>
              </div>
            </div>

            <span
              className={`integration-status-pill ${
                jira?.connected
                  ? 'integration-status-pill--connected'
                  : jira?.configured
                    ? 'integration-status-pill--disconnected'
                    : 'integration-status-pill--missing'
              }`}
            >
              {jira?.connected
                ? 'Connected'
                : jira?.configured
                  ? 'Not Connected'
                  : 'Credentials Missing'}
            </span>
          </div>

          <p className="integration-desc">
            Redirect to Atlassian to authorize your Jira Cloud site, choose a target project, and
            push verified ECHO tasks as real Jira issues with links back to your board.
          </p>

          {!jira?.configured && (
            <div className="integration-config-note">
              Add <code>JIRA_CLIENT_ID</code>, <code>JIRA_CLIENT_SECRET</code>, and{' '}
              <code>JIRA_REDIRECT_URI</code> to <code>backend/.env</code> to enable real Jira
              OAuth.
            </div>
          )}

          {jira?.connected && (
            <>
              <div className="integration-meta-box">
                <div>
                  <strong>Account:</strong> {jira.account_name || 'Atlassian User'}
                  {jira.account_email ? ` (${jira.account_email})` : ''}
                </div>
                {jira.site_url && (
                  <div>
                    <strong>Site:</strong>{' '}
                    <a
                      href={jira.site_url}
                      target="_blank"
                      rel="noreferrer"
                      className="sync-external-link"
                    >
                      <span>{jira.site_url}</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                )}
                <div>
                  <strong>Active Project:</strong>{' '}
                  {jira.selected_project_key
                    ? `${jira.selected_project_name} (${jira.selected_project_key})`
                    : 'None selected'}
                </div>
              </div>

              <div className="form-field">
                <span>Select Target Jira Project</span>
                <div className="integration-project-row">
                  <select
                    className="integration-project-select"
                    value={selectedProjectKey}
                    onChange={(e) => setSelectedProjectKey(e.target.value)}
                  >
                    <option value="">Choose a project...</option>
                    {jiraProjects.map((proj) => (
                      <option key={proj.key} value={proj.key}>
                        {proj.name} ({proj.key})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={!selectedProjectKey || busyAction === 'jira-project'}
                    onClick={handleSaveJiraProject}
                  >
                    {busyAction === 'jira-project' ? 'Saving...' : 'Save Project'}
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="integration-actions">
            {jira?.connected ? (
              <button
                type="button"
                className="btn btn-coral-outline btn-sm"
                disabled={busyAction === 'jira-disconnect'}
                onClick={handleDisconnectJira}
              >
                <Unlink size={15} />
                <span>{busyAction === 'jira-disconnect' ? 'Disconnecting...' : 'Disconnect Jira'}</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!jira?.configured || busyAction === 'jira-connect'}
                onClick={handleConnectJira}
              >
                <GitBranch size={15} />
                <span>{busyAction === 'jira-connect' ? 'Redirecting...' : 'Connect Jira Cloud'}</span>
              </button>
            )}
          </div>
        </article>

        {/* Google Calendar OAuth 2.0 Card */}
        <article className="integration-card">
          <div className="integration-card-top">
            <div className="integration-brand">
              <div
                className="integration-icon-box integration-icon-box--calendar"
                aria-hidden="true"
              >
                <Calendar size={22} />
              </div>
              <div>
                <h2 className="integration-title">Google Calendar</h2>
                <p className="integration-subtitle">Google OAuth 2.0</p>
              </div>
            </div>

            <span
              className={`integration-status-pill ${
                calendar?.connected
                  ? 'integration-status-pill--connected'
                  : calendar?.configured
                    ? 'integration-status-pill--disconnected'
                    : 'integration-status-pill--missing'
              }`}
            >
              {calendar?.connected
                ? 'Connected'
                : calendar?.configured
                  ? 'Not Connected'
                  : 'Credentials Missing'}
            </span>
          </div>

          <p className="integration-desc">
            Authorize your Google account to schedule ECHO tasks directly on your primary calendar,
            pick custom dates and times, reschedule events, or cancel them cleanly.
          </p>

          {!calendar?.configured && (
            <div className="integration-config-note">
              Add <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code>, and{' '}
              <code>GOOGLE_REDIRECT_URI</code> to <code>backend/.env</code> to enable real Google
              Calendar OAuth.
            </div>
          )}

          {calendar?.connected && (
            <>
              <div className="integration-meta-box">
                <div>
                  <strong>Account:</strong> {calendar.account_name || 'Google User'}
                </div>
                {calendar.account_email && (
                  <div>
                    <strong>Email:</strong> {calendar.account_email}
                  </div>
                )}
                <div>
                  <strong>Active Calendar:</strong>{' '}
                  {calendar.selected_calendar_name || 'Primary Calendar'}
                </div>
                <div>
                  <strong>Reminders:</strong> 24h email &amp; 60m popup notifications
                </div>
              </div>

              {googleCalendars.length > 0 && (
                <div className="form-field">
                  <span>Select Target Google Calendar</span>
                  <div className="integration-project-row">
                    <select
                      className="integration-project-select"
                      value={selectedCalendarId}
                      onChange={(e) => setSelectedCalendarId(e.target.value)}
                    >
                      {googleCalendars.map((cal) => (
                        <option key={cal.id} value={cal.id}>
                          {cal.summary}
                          {cal.primary ? ' (Primary)' : ''}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={!selectedCalendarId || busyAction === 'cal-select'}
                      onClick={handleSaveGoogleCalendar}
                    >
                      {busyAction === 'cal-select' ? 'Saving...' : 'Save Calendar'}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          <div className="integration-actions">
            {calendar?.connected ? (
              <button
                type="button"
                className="btn btn-coral-outline btn-sm"
                disabled={busyAction === 'cal-disconnect'}
                onClick={handleDisconnectCalendar}
              >
                <Unlink size={15} />
                <span>
                  {busyAction === 'cal-disconnect' ? 'Disconnecting...' : 'Disconnect Calendar'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-coral btn-sm"
                disabled={!calendar?.configured || busyAction === 'cal-connect'}
                onClick={handleConnectCalendar}
              >
                <Calendar size={15} />
                <span>
                  {busyAction === 'cal-connect' ? 'Redirecting...' : 'Connect Google Calendar'}
                </span>
              </button>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
