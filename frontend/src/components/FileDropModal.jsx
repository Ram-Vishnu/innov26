import { useRef, useState } from 'react';
import { CheckCircle2, FileText, FolderOpen, UploadCloud, X } from 'lucide-react';
import './FileDropModal.css';

const TEXT_EXTENSIONS = ['.txt', '.md', '.vtt', '.srt', '.csv', '.json', '.log'];

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function FileDropModal({ isOpen, onClose, onFileConfirmed }) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileContent, setFileContent] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const processPickedFile = async (file) => {
    if (!file) return;
    setErrorMsg('');

    const lower = file.name.toLowerCase();
    const isTextLike =
      TEXT_EXTENSIONS.some((ext) => lower.endsWith(ext)) ||
      file.type.startsWith('text/');

    if (!isTextLike) {
      setErrorMsg(
        'Please select a transcript text file (.txt, .md, .vtt, .srt) so ECHO can extract tasks.',
      );
      return;
    }

    try {
      const content = await file.text();
      if (!content.trim()) {
        setErrorMsg('The selected file is empty. Please choose a file with transcript text.');
        return;
      }
      setSelectedFile(file);
      setFileContent(content);
    } catch {
      setErrorMsg('Unable to read this file. Please try another transcript file.');
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      await processPickedFile(file);
    }
  };

  const handleInputChange = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      await processPickedFile(file);
    }
    e.target.value = '';
  };

  const handleConfirm = () => {
    if (!selectedFile) return;
    onFileConfirmed({
      fileName: selectedFile.name,
      fileSize: formatBytes(selectedFile.size),
      title: selectedFile.name.replace(/\.[^/.]+$/, ''),
      transcript: fileContent,
    });
    setSelectedFile(null);
    setFileContent('');
    setErrorMsg('');
    onClose();
  };

  const handleClose = () => {
    setIsDragging(false);
    setErrorMsg('');
    onClose();
  };

  return (
    <div
      className="drop-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drop-modal-title"
      onClick={handleClose}
    >
      <div className="drop-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="drop-modal-header">
          <div>
            <span className="drop-modal-eyebrow">Upload Meeting File</span>
            <h3 id="drop-modal-title" className="drop-modal-title">
              Drag &amp; drop or choose a file
            </h3>
          </div>
          <button
            type="button"
            className="drop-modal-close"
            onClick={handleClose}
            aria-label="Close upload box"
          >
            <X size={18} />
          </button>
        </div>

        {/* Drag & Drop Box with Choose File button inside */}
        <div
          className={`drop-zone ${isDragging ? 'is-dragging' : ''}`}
          onDragOver={handleDragOver}
          onDragEnter={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
        >
          <div className="drop-zone-icon" aria-hidden="true">
            <UploadCloud size={26} />
          </div>
          <div className="drop-zone-heading">
            {isDragging ? 'Drop your meeting file here' : 'Drag & drop your transcript file here'}
          </div>
          <p className="drop-zone-sub">
            Supports <code>.txt</code>, <code>.md</code>, <code>.vtt</code>, and <code>.srt</code>{' '}
            meeting transcripts
          </p>
          <span className="drop-zone-or">or</span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
          >
            <FolderOpen size={15} />
            <span>Choose File</span>
          </button>

          <input
            ref={inputRef}
            type="file"
            accept=".txt,.md,.vtt,.srt,.csv,.json"
            onChange={handleInputChange}
            hidden
          />
        </div>

        {errorMsg && (
          <div className="drop-modal-error" role="alert">
            {errorMsg}
          </div>
        )}

        {selectedFile && (
          <div className="selected-file-card">
            <div className="selected-file-left">
              <div className="selected-file-icon" aria-hidden="true">
                <FileText size={18} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="selected-file-name">{selectedFile.name}</div>
                <div className="selected-file-meta">
                  {formatBytes(selectedFile.size)} · Ready for ECHO analysis
                </div>
              </div>
            </div>
            <CheckCircle2 size={18} color="#136F63" />
          </div>
        )}

        <div className="drop-modal-footer">
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-coral btn-sm"
            disabled={!selectedFile}
            onClick={handleConfirm}
          >
            Use Selected File
          </button>
        </div>
      </div>
    </div>
  );
}
