import { useState } from 'react';
import {
  Calendar,
  Check,
  FolderOpen,
  GitBranch,
  ListChecks,
  Quote,
  Sparkles,
  X,
} from 'lucide-react';
import FileDropModal from './FileDropModal';
import { sampleMeetingTranscript } from '../data/mockData';
import {
  formatDisplayDate,
  formatPriorityLabel,
  formatStatusLabel,
} from '../utils/taskHelpers';

export function MeetingDetailModal({
  meeting,
  tasks,
  busyTaskId,
  onApprove,
  onReject,
  onEditTask,
  onClose,
}) {
  if (!meeting) return null;

  const relatedTasks = tasks.filter((t) => t.meeting_id === meeting.meeting_id);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="mtg-modal-title">
      <div className="modal-card modal-card--wide">
        <div className="modal-header">
          <div>
            <span className="modal-eyebrow">Meeting #{meeting.meeting_id}</span>
            <h3 id="mtg-modal-title" className="modal-title">
              {meeting.meeting_title}
            </h3>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="modal-meta-row">
          <span>
            <Calendar size={14} /> Processed {formatDisplayDate(meeting.created_at)}
          </span>
          <span>
            <ListChecks size={14} /> {relatedTasks.length} Extracted{' '}
            {relatedTasks.length === 1 ? 'Task' : 'Tasks'}
          </span>
        </div>

        <div className="modal-section">
          <h4 className="modal-section-heading">
            <Sparkles size={15} /> Extracted Tasks &amp; Transcript Evidence
          </h4>

          {relatedTasks.length === 0 ? (
            <p className="modal-empty">No tasks associated with this meeting.</p>
          ) : (
            <div className="modal-tasks-list">
              {relatedTasks.map((task) => {
                const isBusy = busyTaskId === task.id;
                return (
                  <div key={task.id} className="modal-task-detail-card">
                    <div className="modal-task-detail-top">
                      <div>
                        <div className="modal-task-name">{task.title}</div>
                        <div className="modal-task-sub">
                          {task.assignee || 'Unassigned'} · Priority:{' '}
                          {formatPriorityLabel(task.priority)} · Due:{' '}
                          {task.due_date ? formatDisplayDate(task.due_date) : 'Unset'}
                        </div>
                      </div>
                      <span className="status-badge status-badge--teal">
                        {formatStatusLabel(task.status)}
                      </span>
                    </div>

                    <div className="modal-evidence-line">
                      <Quote size={13} />
                      <span>&ldquo;{task.evidence}&rdquo;</span>
                    </div>

                    <div className="modal-task-detail-footer">
                      <div className="sync-chips-row">
                        <span className="sync-chip sync-chip--pending">
                          <GitBranch size={11} />
                          Jira: {task.jira_issue_id || task.jira_sync_status}
                        </span>
                        <span className="sync-chip sync-chip--pending">
                          <Calendar size={11} />
                          Calendar: {task.calendar_event_id ? 'Synced' : task.calendar_sync_status}
                        </span>
                      </div>

                      <div className="modal-inline-actions">
                        {task.status === 'pending_approval' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-xs"
                              disabled={isBusy}
                              onClick={() => onApprove(task.id)}
                            >
                              <Check size={13} />
                              <span>{isBusy ? 'Syncing...' : 'Approve'}</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-coral-outline btn-xs"
                              disabled={isBusy}
                              onClick={() => onReject(task.id)}
                            >
                              Reject
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={() => {
                            onClose();
                            onEditTask(task);
                          }}
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProcessMeetingModal({
  isOpen,
  isSubmitting,
  error,
  initialTitle = '',
  initialTranscript = '',
  onClose,
  onSubmit,
}) {
  const [meetingTitle, setMeetingTitle] = useState(initialTitle);
  const [transcript, setTranscript] = useState(initialTranscript);
  const [dropPickerOpen, setDropPickerOpen] = useState(false);

  if (!isOpen) return null;

  const handleFileConfirmed = (fileData) => {
    setTranscript(fileData.transcript);
    if (!meetingTitle.trim()) {
      setMeetingTitle(fileData.title);
    }
  };

  const handleFillSample = () => {
    if (!meetingTitle.trim()) {
      setMeetingTitle('Sprint Release & Backend Integration Sync');
    }
    setTranscript(sampleMeetingTranscript);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!meetingTitle.trim() || !transcript.trim()) return;
    const ok = await onSubmit({
      meeting_title: meetingTitle.trim(),
      transcript: transcript.trim(),
    });
    if (ok) {
      setMeetingTitle('');
      setTranscript('');
      onClose();
    }
  };

  return (
    <>
      <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="process-modal-title">
        <div className="modal-card">
          <div className="modal-header">
            <div>
              <span className="modal-eyebrow">POST /meetings/process</span>
              <h3 id="process-modal-title" className="modal-title">
                Process Meeting Transcript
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
              <span>Meeting Title</span>
              <input
                type="text"
                required
                placeholder="e.g., Q1 Engineering Sprint Planning"
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                disabled={isSubmitting}
              />
            </label>

            <div className="form-field">
              <div className="form-label-row">
                <span>Meeting Transcript</span>
                <div className="form-helper-actions">
                  <button
                    type="button"
                    className="text-action-btn"
                    onClick={handleFillSample}
                    disabled={isSubmitting}
                  >
                    Load sample transcript
                  </button>
                  <button
                    type="button"
                    className="text-action-btn"
                    onClick={() => setDropPickerOpen(true)}
                    disabled={isSubmitting}
                  >
                    <FolderOpen size={13} />
                    <span>Choose File</span>
                  </button>
                </div>
              </div>
              <textarea
                rows={6}
                required
                placeholder="Paste the meeting transcript here or click Choose File to drag and drop..."
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                disabled={isSubmitting}
              />
            </div>

            {error && <div className="modal-error-banner">{error}</div>}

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
                <Sparkles size={15} />
                <span>{isSubmitting ? 'Extracting Tasks...' : 'Extract Tasks with AI'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      <FileDropModal
        isOpen={dropPickerOpen}
        onClose={() => setDropPickerOpen(false)}
        onFileConfirmed={handleFileConfirmed}
      />
    </>
  );
}

export function EditTaskModal({ task, isSubmitting, error, onClose, onSave }) {
  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.description || '');
  const [assignee, setAssignee] = useState(task?.assignee || '');
  const [priority, setPriority] = useState((task?.priority || 'medium').toLowerCase());
  const [dueDate, setDueDate] = useState(task?.due_date || '');
  const [status, setStatus] = useState(task?.status || 'pending_approval');

  if (!task) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const ok = await onSave(task.id, {
      title: title.trim(),
      description: description.trim(),
      assignee: assignee.trim() || null,
      priority,
      due_date: dueDate || null,
      status,
    });
    if (ok) {
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="edit-task-title">
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <span className="modal-eyebrow">PATCH /tasks/{task.id}</span>
            <h3 id="edit-task-title" className="modal-title">
              Edit Task Details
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
            <span>Task Title</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isSubmitting}
            />
          </label>

          <label className="form-field">
            <span>Description</span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmitting}
            />
          </label>

          <div className="form-two-col">
            <label className="form-field">
              <span>Assignee</span>
              <input
                type="text"
                placeholder="e.g., Arun or Bala"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                disabled={isSubmitting}
              />
            </label>

            <label className="form-field">
              <span>Due Date</span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                disabled={isSubmitting}
              />
            </label>
          </div>

          <div className="form-two-col">
            <label className="form-field">
              <span>Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                disabled={isSubmitting}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>

            <label className="form-field">
              <span>Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                disabled={isSubmitting}
              >
                <option value="pending_approval">Pending Approval</option>
                <option value="approved">Approved</option>
                <option value="completed">Completed</option>
                <option value="rejected">Rejected</option>
              </select>
            </label>
          </div>

          {error && <div className="modal-error-banner">{error}</div>}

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
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
