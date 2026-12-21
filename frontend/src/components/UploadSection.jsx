import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileText, FolderOpen, Sparkles, UploadCloud } from 'lucide-react';
import FileDropModal from './FileDropModal';
import { echoApi } from '../services/api';
import './UploadSection.css';

export default function UploadSection() {
  const navigate = useNavigate();
  const [dropModalOpen, setDropModalOpen] = useState(false);
  const [pickedFile, setPickedFile] = useState(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  const handleFileConfirmed = (fileData) => {
    setPickedFile(fileData);
    setStatusMessage(null);
  };

  const handleExtractTasks = async () => {
    if (!pickedFile) return;
    setIsExtracting(true);
    setStatusMessage(null);

    try {
      const created = await echoApi.processMeeting({
        meeting_title: pickedFile.title,
        transcript: pickedFile.transcript,
      });
      setStatusMessage({
        type: 'success',
        text: `Extracted ${created.length} ${
          created.length === 1 ? 'task' : 'tasks'
        } from "${pickedFile.fileName}". Opening Dashboard...`,
      });
      setTimeout(() => navigate('/dashboard'), 900);
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err.isNetworkError
          ? 'Backend is offline. Start FastAPI or open Dashboard to review with sample data.'
          : err.message || 'Failed to process transcript.',
      });
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <section className="upload-section" id="upload">
      <div className="echo-container">
        <div className="upload-banner-card">
          <div>
            <span className="upload-eyebrow">
              <UploadCloud size={14} />
              Upload Meeting Transcript
            </span>
            <h2 className="upload-title">
              Upload your meeting file &amp; extract tasks in seconds
            </h2>
            <p className="upload-desc">
              Select a transcript file to let ECHO identify actionable responsibilities, verify
              exact evidence quotes, and prepare tasks for Jira and Google Calendar sync.
            </p>
          </div>

          <div className="upload-action-box">
            {!pickedFile ? (
              <>
                <div className="upload-action-icon" aria-hidden="true">
                  <UploadCloud size={24} />
                </div>
                <div className="upload-action-label">Ready to analyze a meeting?</div>
                <p className="upload-action-hint">
                  Click below to open the blurred drag-and-drop file box
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setDropModalOpen(true)}
                >
                  <FolderOpen size={17} />
                  <span>Choose File</span>
                </button>
              </>
            ) : (
              <div className="upload-loaded-box">
                <div className="upload-loaded-top">
                  <div className="upload-loaded-file">
                    <FileText size={16} color="#136F63" />
                    <span>{pickedFile.fileName}</span>
                  </div>
                  <span className="upload-loaded-size">{pickedFile.fileSize}</span>
                </div>

                <p className="upload-loaded-preview">{pickedFile.transcript}</p>

                {statusMessage && (
                  <div className={`upload-status-note upload-status-note--${statusMessage.type}`}>
                    {statusMessage.type === 'success' && (
                      <CheckCircle2
                        size={14}
                        style={{ verticalAlign: '-2px', marginRight: '5px' }}
                      />
                    )}
                    {statusMessage.text}
                  </div>
                )}

                <div className="upload-loaded-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={isExtracting}
                    onClick={handleExtractTasks}
                  >
                    <Sparkles size={14} />
                    <span>{isExtracting ? 'Extracting...' : 'Extract Tasks'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={isExtracting}
                    onClick={() => setDropModalOpen(true)}
                  >
                    Change File
                  </button>
                  <button
                    type="button"
                    className="btn btn-coral btn-sm"
                    onClick={() => {
                      if (pickedFile) {
                        sessionStorage.setItem(
                          'echo_pending_file',
                          JSON.stringify({
                            title: pickedFile.title,
                            transcript: pickedFile.transcript,
                          }),
                        );
                      }
                      navigate('/dashboard');
                    }}
                  >
                    <span>Dashboard</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Blurred Background Modal with Drag & Drop + Choose File */}
      <FileDropModal
        isOpen={dropModalOpen}
        onClose={() => setDropModalOpen(false)}
        onFileConfirmed={handleFileConfirmed}
      />
    </section>
  );
}
