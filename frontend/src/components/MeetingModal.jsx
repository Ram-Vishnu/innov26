import { useState } from 'react';
import { FolderOpen, Plus, Sparkles, X } from 'lucide-react';
import FileDropModal from './FileDropModal';
import { sampleMeetingTranscript } from '../data/mockData';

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
  const [duration, setDuration] = useState('');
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
    if (!duration.trim()) {
      setDuration('35 min');
    }
    setTranscript(sampleMeetingTranscript);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!meetingTitle.trim() || !transcript.trim()) return;
    const ok = await onSubmit({
      meeting_title: meetingTitle.trim(),
      transcript: transcript.trim(),
      duration: duration.trim() || null,
    });
    if (ok) {
      setMeetingTitle('');
      setDuration('');
      setTranscript('');
      onClose();
    }
  };

  return (
    <>
      <div
        className="modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="process-modal-title"
      >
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
            <div className="form-two-col">
              <label className="form-field">
                <span>Meeting Title</span>
                <input
                  type="text"
                  required
                  placeholder="e.g., Q1 Sprint Planning"
                  value={meetingTitle}
                  onChange={(e) => setMeetingTitle(e.target.value)}
                  disabled={isSubmitting}
                />
              </label>

              <label className="form-field">
                <span>Duration (Optional)</span>
                <input
                  type="text"
                  placeholder="e.g., 45 min"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  disabled={isSubmitting}
                />
              </label>
            </div>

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
                placeholder="Paste transcript with optional timestamps (e.g. [00:01:10] Arun: ...) or speaker labels..."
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
                <span>{isSubmitting ? 'Analyzing...' : 'Analyze Meeting with AI'}</span>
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

export function CreateTaskModal({
  isOpen,
  meetings = [],
  developers = [],
  defaultMeetingId = '',
  isSubmitting,
  error,
  onClose,
  onCreate,
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignee, setAssignee] = useState('');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState('');
  const [meetingId, setMeetingId] = useState(defaultMeetingId ? String(defaultMeetingId) : '');
  const [evidence, setEvidence] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await onCreate({
      title: title.trim(),
      description: description.trim(),
      assignee: assignee.trim() || null,
      priority,
      due_date: dueDate || null,
      meeting_id: meetingId ? Number(meetingId) : null,
      evidence: evidence.trim(),
    });
    if (ok) {
      setTitle('');
      setDescription('');
      setAssignee('');
      setPriority('medium');
      setDueDate('');
      setEvidence('');
      onClose();
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-task-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <span className="modal-eyebrow">New Task</span>
            <h3 id="create-task-title" className="modal-title">
              Create Action Item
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
              placeholder="e.g., Prepare release deployment checklist"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isSubmitting}
            />
          </label>

          <label className="form-field">
            <span>Description</span>
            <textarea
              rows={3}
              placeholder="Add task context or acceptance criteria..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmitting}
            />
          </label>

          <div className="form-two-col">
            <label className="form-field">
              <span>Assigned Person</span>
              <input
                type="text"
                list="echo-developers-list"
                placeholder="e.g., Arun or Bala"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                disabled={isSubmitting}
              />
              <datalist id="echo-developers-list">
                {developers.map((dev) => (
                  <option key={dev.id} value={dev.name} />
                ))}
              </datalist>
            </label>

            <label className="form-field">
              <span>Related Meeting (Optional)</span>
              <select
                value={meetingId}
                onChange={(e) => setMeetingId(e.target.value)}
                disabled={isSubmitting}
              >
                <option value="">Manual Task (No meeting)</option>
                {meetings.map((m) => (
                  <option key={m.meeting_id} value={m.meeting_id}>
                    {m.meeting_title}
                  </option>
                ))}
              </select>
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
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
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

          <label className="form-field">
            <span>Evidence Quote (Optional)</span>
            <input
              type="text"
              placeholder="Supporting sentence from meeting transcript..."
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              disabled={isSubmitting}
            />
          </label>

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
              <Plus size={15} />
              <span>{isSubmitting ? 'Creating...' : 'Create Task'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function EditTaskModal({ task, developers = [], isSubmitting, error, onClose, onSave }) {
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
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-task-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <span className="modal-eyebrow">Edit Task</span>
            <h3 id="edit-task-title" className="modal-title">
              Update Task Details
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
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmitting}
            />
          </label>

          <div className="form-two-col">
            <label className="form-field">
              <span>Assigned Person</span>
              <input
                type="text"
                list="echo-edit-devs-list"
                placeholder="e.g., Arun or Bala"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                disabled={isSubmitting}
              />
              <datalist id="echo-edit-devs-list">
                {developers.map((dev) => (
                  <option key={dev.id} value={dev.name} />
                ))}
              </datalist>
            </label>

            <label className="form-field">
              <span>Deadline</span>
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
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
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
