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

  let response;
  try {
    response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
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

  /** GET /health -> { status, gemini_configured } */
  getHealth: () => request('/health'),

  /** GET /tasks?status=... -> TaskResponse[] */
  getTasks: (status = null) => {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    return request(`/tasks${query}`);
  },

  /** GET /tasks/overdue -> TaskResponse[] */
  getOverdueTasks: () => request('/tasks/overdue'),

  /** POST /meetings/process -> TaskResponse[] */
  processMeeting: ({ meeting_title, transcript }) =>
    request('/meetings/process', {
      method: 'POST',
      body: JSON.stringify({ meeting_title, transcript }),
    }),

  /** POST /tasks/{task_id}/approve -> { task: TaskResponse, sync_status: { jira, calendar } } */
  approveTask: (taskId) =>
    request(`/tasks/${encodeURIComponent(taskId)}/approve`, {
      method: 'POST',
    }),

  /** POST /tasks/{task_id}/reject -> TaskResponse */
  rejectTask: (taskId) =>
    request(`/tasks/${encodeURIComponent(taskId)}/reject`, {
      method: 'POST',
    }),

  /** PATCH /tasks/{task_id} -> TaskResponse */
  updateTask: (taskId, payload) =>
    request(`/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
