import { useState } from 'react';
import { Calendar, Clock, X } from 'lucide-react';

function getDefaultDate(task) {
  if (task?.calendar_start_at) {
    return String(task.calendar_start_at).slice(0, 10);
  }
  if (task?.due_date) {
    return String(task.due_date).slice(0, 10);
  }
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return tomorrow.toISOString().slice(0, 10);
}

function getDefaultTime(isoValue, fallback) {
  if (!isoValue) return fallback;
  const d = new Date(isoValue);
  if (Number.isNaN(d.getTime())) return fallback;
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function CalendarScheduleModal({
  task,
  isReschedule = false,
  isSubmitting = false,
  error = '',
  onClose,
  onSubmit,
}) {
  const [dateVal, setDateVal] = useState(() => getDefaultDate(task));
  const [startTime, setStartTime] = useState(() =>
    getDefaultTime(task?.calendar_start_at, '10:00'),
  );
  const [endTime, setEndTime] = useState(() =>
    getDefaultTime(task?.calendar_end_at, '11:00'),
  );
  const [localError, setLocalError] = useState('');

  if (!task) return null;

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    const startDt = new Date(`${dateVal}T${startTime}:00`);
    const endDt = new Date(`${dateVal}T${endTime}:00`);
    if (Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime())) {
      setLocalError('Please choose a valid date and time.');
      return;
    }
    if (endDt <= startDt) {
      setLocalError('End time must be after start time.');
      return;
    }

    const ok = await onSubmit(task.id, {
      start_at: startDt.toISOString(),
      end_at: endDt.toISOString(),
      timezone,
    });
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cal-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <span className="modal-eyebrow">
              {isReschedule ? 'Reschedule Google Calendar Event' : 'Schedule on Google Calendar'}
            </span>
            <h3 id="cal-modal-title" className="modal-title">
              {task.title}
            </h3>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form className="upload-form" onSubmit={handleSubmit}>
          <label className="form-field">
            <span>
              <Calendar size={13} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
              Event Date
            </span>
            <input
              type="date"
              required
              value={dateVal}
              onChange={(e) => setDateVal(e.target.value)}
              disabled={isSubmitting}
            />
          </label>

          <div className="form-two-col">
            <label className="form-field">
              <span>
                <Clock size={13} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
                Start Time
              </span>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                disabled={isSubmitting}
              />
            </label>

            <label className="form-field">
              <span>
                <Clock size={13} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
                End Time
              </span>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                disabled={isSubmitting}
              />
            </label>
          </div>

          <p className="modal-empty">Timezone: {timezone} · Reminders: 24h email &amp; 60m popup</p>

          {(localError || error) && (
            <div className="modal-error-banner">{localError || error}</div>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={isSubmitting}>
              <Calendar size={15} />
              <span>
                {isSubmitting
                  ? 'Saving...'
                  : isReschedule
                    ? 'Reschedule Event'
                    : 'Create Calendar Event'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
