/**
 * Realistic sample data matching the exact backend TaskResponse schema.
 * Used ONLY when the FastAPI backend is unreachable (offline preview) or for fields
 * not yet returned by backend endpoints.
 */
export const sampleOfflineTasks = [
  {
    id: 'a1b2c3d4',
    meeting_id: 1,
    meeting_title: 'Q1 Backend & Frontend Integration Sync',
    duration: '45 min',
    title: 'Implement JWT validation middleware for API endpoints',
    description: 'Add token verification and role guard on FastAPI routes before release.',
    assignee: 'Arun',
    developer_id: 1,
    priority: 'high',
    due_date: '2026-12-23',
    evidence: 'Arun will set up the JWT middleware and API validation by Wednesday.',
    confidence: 0.94,
    status: 'pending_approval',
    jira_issue_id: null,
    jira_sync_status: 'pending',
    calendar_event_id: null,
    calendar_sync_status: 'pending',
    created_at: '2026-12-21T09:30:00Z',
    updated_at: '2026-12-21T09:30:00Z',
  },
  {
    id: 'e5f6g7h8',
    meeting_id: 1,
    meeting_title: 'Q1 Backend & Frontend Integration Sync',
    duration: '45 min',
    title: 'Build React dashboard approval & Jira sync indicators',
    description: 'Connect task approval buttons and display Jira/Calendar sync badges on UI.',
    assignee: 'Bala',
    developer_id: 2,
    priority: 'high',
    due_date: '2026-12-24',
    evidence: 'Bala, please finish the React dashboard approval UI by Thursday.',
    confidence: 0.91,
    status: 'approved',
    jira_issue_id: 'ECHO-14',
    jira_sync_status: 'synced',
    calendar_event_id: 'cal_evt_9821',
    calendar_sync_status: 'synced',
    created_at: '2026-12-21T09:30:00Z',
    updated_at: '2026-12-21T10:15:00Z',
  },
  {
    id: 'i9j0k1l2',
    meeting_id: 2,
    meeting_title: 'Sprint Planning & Release Readiness',
    duration: '30 min',
    title: 'Write unit tests for overdue task endpoint',
    description: 'Verify timezone handling for due_date < today in Asia/Kolkata.',
    assignee: 'Arun',
    developer_id: 1,
    priority: 'medium',
    due_date: '2026-12-19',
    evidence: 'Let us make sure Arun adds tests for the overdue endpoint.',
    confidence: 0.88,
    status: 'approved',
    jira_issue_id: 'ECHO-11',
    jira_sync_status: 'synced',
    calendar_event_id: null,
    calendar_sync_status: 'failed',
    created_at: '2026-12-18T11:00:00Z',
    updated_at: '2026-12-18T12:00:00Z',
  },
  {
    id: 'm3n4o5p6',
    meeting_id: 2,
    meeting_title: 'Sprint Planning & Release Readiness',
    duration: '30 min',
    title: 'Finalize frontend component testing checklist',
    description: 'Verify responsive layout across desktop, tablet, and mobile viewports.',
    assignee: 'Bala',
    developer_id: 2,
    priority: 'low',
    due_date: '2026-12-20',
    evidence: 'Bala will complete the responsive UI checklist before sprint review.',
    confidence: 0.96,
    status: 'completed',
    jira_issue_id: 'ECHO-10',
    jira_sync_status: 'synced',
    calendar_event_id: 'cal_evt_9740',
    calendar_sync_status: 'synced',
    created_at: '2026-12-18T11:00:00Z',
    updated_at: '2026-12-20T15:00:00Z',
  },
];

export const sampleMeetingMetadata = {
  1: {
    duration: '45 min',
    summary:
      'The engineering team aligned on Q1 release priorities, finalizing FastAPI endpoint validation and React approval UI integration with Jira and Google Calendar.',
    decisions: [
      'Require human approval before creating Jira issues or Calendar events.',
      'Keep JWT middleware validation as a top priority for Wednesday.',
    ],
    transcript: `Arun: Good morning everyone. I will set up the JWT middleware and API validation by Wednesday.\nBala: Sounds good. Bala, please finish the React dashboard approval UI by Thursday — I will connect the approval buttons and Jira sync badges.`,
  },
  2: {
    duration: '30 min',
    summary:
      'Reviewed sprint readiness criteria, timezone edge cases for overdue tasks, and final frontend responsiveness verification.',
    decisions: [
      'Use Asia/Kolkata timezone for overdue date comparisons.',
      'Complete UI testing across desktop and mobile before sprint review.',
    ],
    transcript: `Lead: Let us make sure Arun adds tests for the overdue endpoint.\nBala: Bala will complete the responsive UI checklist before sprint review.`,
  },
};

export const sampleMeetingTranscript = `Arun: Good morning everyone. Let's lock down our tasks for this week's release.
Bala: Sure. I will connect the React dashboard to the FastAPI approval and task update endpoints by tomorrow.
Arun: Great, and I will configure the PostgreSQL migration and verify Jira REST API v3 issue creation by December 24th. That's high priority.
Bala: Also, we noticed overdue tasks need a clear indicator on the dashboard — I can add an overdue filter tab today.
Arun: Perfect. Let's keep the calendar reminder timing at 24 hours via email and 60 minutes via popup.`;
