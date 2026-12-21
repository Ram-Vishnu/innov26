/**
 * Group backend TaskResponse items into Meeting summaries by meeting_id.
 */
const DEFAULT_DURATIONS = ['45 min', '30 min', '50 min', '35 min'];

export function groupTasksByMeeting(tasks) {
  const map = new Map();

  for (const task of tasks) {
    const key = task.meeting_id;
    if (!map.has(key)) {
      const idx = Math.abs(Number(key) || 0) % DEFAULT_DURATIONS.length;
      map.set(key, {
        meeting_id: task.meeting_id,
        meeting_title: task.meeting_title,
        created_at: task.created_at,
        duration: task.duration || DEFAULT_DURATIONS[idx],
        tasks: [],
      });
    }
    const group = map.get(key);
    group.tasks.push(task);
    if (task.created_at && new Date(task.created_at) > new Date(group.created_at)) {
      group.created_at = task.created_at;
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at),
  );
}

/**
 * Format ISO date or datetime string cleanly for display.
 */
export function formatDisplayDate(value) {
  if (!value) return 'No due date';
  const dateObj = new Date(value);
  if (Number.isNaN(dateObj.getTime())) return String(value);

  return dateObj.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatStatusLabel(status) {
  if (!status) return 'Unknown';
  return status
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatPriorityLabel(priority) {
  if (!priority) return 'Medium';
  return priority.charAt(0).toUpperCase() + priority.slice(1).toLowerCase();
}

/**
 * Build Mon-Sun weekday task counts from real task created_at timestamps.
 */
export function buildWeekdayActivity(tasks) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const buckets = days.map((day) => ({
    day,
    tasksCount: 0,
    meetingIds: new Set(),
  }));

  for (const task of tasks) {
    if (!task.created_at) continue;
    const d = new Date(task.created_at);
    if (Number.isNaN(d.getTime())) continue;
    const idx = (d.getDay() + 6) % 7;
    buckets[idx].tasksCount += 1;
    buckets[idx].meetingIds.add(task.meeting_id);
  }

  const maxCount = Math.max(...buckets.map((b) => b.tasksCount), 0);

  return buckets.map((b) => ({
    day: b.day,
    tasksCount: b.tasksCount,
    meetingsCount: b.meetingIds.size,
    isPeak: maxCount > 0 && b.tasksCount === maxCount,
  }));
}
