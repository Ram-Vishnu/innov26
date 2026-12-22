const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');

/**
 * Custom error representing an HTTP or network failure from the ECHO FastAPI backend.
 */
export class ApiError extends Error {
  constructor(message, { status = null, isNetworkError = false } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const token = localStorage.getItem('echo_auth_token');
  const authHeader = token ? { Authorization: `Bearer ${token}` } : {};

  let response;
  try {
    response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
        ...options.headers,
      },
      ...options,
    });
  } catch {
    throw new ApiError(
      `Unable to reach ECHO backend at ${API_BASE_URL}. Ensure FastAPI is running.`,
      { isNetworkError: true },
    );
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const detail =
      data && typeof data.detail === 'string'
        ? data.detail
        : `Request failed with status ${response.status}`;
    throw new ApiError(detail, { status: response.status });
  }

  return data;
}

export const echoApi = {
  baseUrl: API_BASE_URL,

  // Health, Dashboard & Developers
  getHealth: () => request('/health'),
  getDashboardSummary: () => request('/dashboard/summary'),
  getDevelopers: () => request('/developers'),

  // Authentication (PostgreSQL users table + bcrypt + JWT)
  register: ({ name, email, password }) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),
  login: ({ email, password }) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  getGoogleAuthConfig: () => request('/auth/google/config'),
  googleLogin: (credential) =>
    request('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential }),
    }),
  getMe: () => request('/auth/me'),

  // Meetings
  getMeetings: () => request('/meetings'),
  getMeeting: (meetingId) => request(`/meetings/${encodeURIComponent(meetingId)}`),
  searchMeetingTranscript: (meetingId, q) =>
    request(`/meetings/${encodeURIComponent(meetingId)}/transcript?q=${encodeURIComponent(q || '')}`),
  processMeeting: ({ meeting_title, transcript, duration = null, video_filename = null }) =>
    request('/meetings/process', {
      method: 'POST',
      body: JSON.stringify({ meeting_title, transcript, duration, video_filename }),
    }),
  uploadMeetingMedia: ({ file, meeting_title, onProgress }) =>
    new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('file', file);
      if (meeting_title) {
        formData.append('meeting_title', meeting_title);
      }

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE_URL}/meetings/upload`);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && typeof onProgress === 'function') {
          const pct = Math.round((event.loaded / event.total) * 100);
          onProgress(pct);
        }
      };

      xhr.onerror = () => {
        reject(
          new ApiError(
            `Unable to reach ECHO backend at ${API_BASE_URL}. Ensure FastAPI is running.`,
            { isNetworkError: true },
          ),
        );
      };

      xhr.onload = () => {
        let data = null;
        try {
          data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
        } catch {
          data = null;
        }

        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(data);
        } else {
          const detail =
            data && typeof data.detail === 'string'
              ? data.detail
              : `Upload failed with status ${xhr.status}`;
          reject(new ApiError(detail, { status: xhr.status }));
        }
      };

      xhr.send(formData);
    }),

  // Tasks CRUD & Approval
  getTasks: ({ status = null, priority = null, meeting_id = null } = {}) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (priority) params.set('priority', priority);
    if (meeting_id !== null && meeting_id !== undefined) params.set('meeting_id', String(meeting_id));
    const qs = params.toString();
    return request(`/tasks${qs ? `?${qs}` : ''}`);
  },
  getOverdueTasks: () => request('/tasks/overdue'),
  createTask: (payload) =>
    request('/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTask: (taskId, payload) =>
    request(`/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteTask: (taskId) =>
    request(`/tasks/${encodeURIComponent(taskId)}`, {
      method: 'DELETE',
    }),
  approveTask: (taskId) =>
    request(`/tasks/${encodeURIComponent(taskId)}/approve`, {
      method: 'POST',
    }),
  rejectTask: (taskId) =>
    request(`/tasks/${encodeURIComponent(taskId)}/reject`, {
      method: 'POST',
    }),

  // Real Jira OAuth 2.0
  getJiraStatus: () => request('/integrations/jira/status'),
  connectJira: () => request('/integrations/jira/connect'),
  getJiraProjects: () => request('/integrations/jira/projects'),
  selectJiraProject: (project_key, project_name) =>
    request('/integrations/jira/project', {
      method: 'POST',
      body: JSON.stringify({ project_key, project_name }),
    }),
  disconnectJira: () =>
    request('/integrations/jira/disconnect', {
      method: 'POST',
    }),
  pushTaskToJira: (taskId) =>
    request(`/tasks/${encodeURIComponent(taskId)}/jira/push`, {
      method: 'POST',
    }),

  // Real Google Calendar OAuth 2.0
  getCalendarStatus: () => request('/integrations/calendar/status'),
  connectCalendar: () => request('/integrations/calendar/connect'),
  getGoogleCalendars: () => request('/integrations/calendar/calendars'),
  selectGoogleCalendar: (calendar_id, calendar_name) =>
    request('/integrations/calendar/select', {
      method: 'POST',
      body: JSON.stringify({ calendar_id, calendar_name }),
    }),
  disconnectCalendar: () =>
    request('/integrations/calendar/disconnect', {
      method: 'POST',
    }),
  scheduleTaskEvent: (taskId, payload) =>
    request(`/tasks/${encodeURIComponent(taskId)}/calendar/schedule`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  rescheduleTaskEvent: (taskId, payload) =>
    request(`/tasks/${encodeURIComponent(taskId)}/calendar/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  cancelTaskEvent: (taskId) =>
    request(`/tasks/${encodeURIComponent(taskId)}/calendar/cancel`, {
      method: 'DELETE',
    }),
};
