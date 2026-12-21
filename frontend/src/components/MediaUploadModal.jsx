import { useRef, useState } from 'react';
import {
  FileAudio,
  FileVideo,
  FolderOpen,
  RefreshCw,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import './MediaUploadModal.css';

const ALLOWED_EXTENSIONS = ['.mp4', '.mov', '.mp3', '.wav'];
const ALLOWED_MIME_TYPES = [
  'video/mp4',
  'video/quicktime',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
];

function formatFileSize(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isSupportedMediaFile(file) {
  if (!file) return false;
  const lower = file.name.toLowerCase();
  return (
    ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext)) ||
    ALLOWED_MIME_TYPES.includes(file.type)
  );
}

export default function MediaUploadModal({ isOpen, onClose, onGenerate }) {
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);

  if (!isOpen) return null;

  const validateAndSelectFile = (file) => {
    if (!file) return;
    setErrorMsg('');

    if (!isSupportedMediaFile(file)) {
      setSelectedFile(null);
      setErrorMsg('Unsupported file type. Please choose an MP4, MOV, MP3, or WAV recording.');
      return;
    }

    setSelectedFile(file);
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

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      validateAndSelectFile(file);
    }
  };

  const handleInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndSelectFile(file);
    }
    e.target.value = '';
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setErrorMsg('');
  };

  const handleClose = () => {
    if (isGenerating) return;
    setIsDragging(false);
    setErrorMsg('');
    onClose();
  };

  const handleGenerateClick = async () => {
    if (!selectedFile || isGenerating) return;
    setIsGenerating(true);
    setUploadPct(0);
    try {
      await onGenerate({
        file: selectedFile,
        fileName: selectedFile.name,
        fileSize: formatFileSize(selectedFile.size),
        title: selectedFile.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '),
        onProgress: (pct) => setUploadPct(pct),
      });
      setSelectedFile(null);
      setErrorMsg('');
      setUploadPct(0);
      onClose();
    } finally {
      setIsGenerating(false);
    }
  };

  const isVideo =
    selectedFile &&
    (selectedFile.name.toLowerCase().endsWith('.mp4') ||
      selectedFile.name.toLowerCase().endsWith('.mov'));

  return (
    <div
      className="media-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-upload-title"
      onClick={handleClose}
    >
      <div className="media-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="media-modal-header">
          <div>
            <span className="media-modal-eyebrow">Upload Recording</span>
            <h2 id="media-upload-title" className="media-modal-title">
              Upload Your Meeting
            </h2>
          </div>

          <button
            type="button"
            className="media-modal-close"
            onClick={handleClose}
            disabled={isGenerating}
            aria-label="Close upload modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Drag and Drop Area + Native Choose File button */}
        <div
          className={`media-dropzone ${isDragging ? 'is-dragging' : ''}`}
          onDragOver={handleDragOver}
          onDragEnter={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !isGenerating && fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (!isGenerating) fileInputRef.current?.click();
            }
          }}
        >
          <div className="media-dropzone-icon" aria-hidden="true">
            <UploadCloud size={26} />
          </div>
          <div className="media-dropzone-heading">
            {isDragging ? 'Drop your recording here' : 'Drag and drop your recorded meeting'}
          </div>
          <p className="media-dropzone-formats">Supported formats: MP4, MOV, MP3, WAV</p>
          <span className="media-dropzone-or">or</span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={isGenerating}
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
          >
            <FolderOpen size={15} />
            <span>Choose File</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".mp4,.mov,.mp3,.wav,video/mp4,video/quicktime,audio/mpeg,audio/wav"
            onChange={handleInputChange}
            hidden
          />
        </div>

        {errorMsg && (
          <div className="media-modal-error" role="alert">
            {errorMsg}
          </div>
        )}

        {selectedFile && (
          <div className="media-file-card">
            <div className="media-file-info">
              <div className="media-file-icon" aria-hidden="true">
                {isVideo ? <FileVideo size={19} /> : <FileAudio size={19} />}
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="media-file-name">{selectedFile.name}</div>
                <div className="media-file-size">{formatFileSize(selectedFile.size)}</div>
              </div>
            </div>

            <div className="media-file-actions">
              <button
                type="button"
                className="media-action-link"
                disabled={isGenerating}
                onClick={() => fileInputRef.current?.click()}
              >
                <RefreshCw size={12} />
                <span>Replace</span>
              </button>
              <button
                type="button"
                className="media-action-link media-action-link--remove"
                disabled={isGenerating}
                onClick={handleRemoveFile}
              >
                <Trash2 size={12} />
                <span>Remove</span>
              </button>
            </div>
          </div>
        )}

        <div className="media-modal-footer">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleClose}
            disabled={isGenerating}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-coral btn-sm"
            disabled={!selectedFile || isGenerating}
            onClick={handleGenerateClick}
          >
            <Sparkles size={15} />
            <span>
              {!isGenerating
                ? 'Generate'
                : uploadPct < 100
                  ? `Uploading ${uploadPct}%...`
                  : 'Analyzing with AI...'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
