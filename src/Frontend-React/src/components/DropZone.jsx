import { useRef, useState } from 'react';
import { getFileType } from '../utils/plagiarismEngine';

export default function DropZone({
  chip = 'S1',
  label = 'Student Files',
  files = [],
  onAddFiles,
  onRemoveFile,
  multiple = true,
  filesBelow = false,
  zoneClass = 'zone-left',
}) {
  const inputRef = useRef(null);
  const [isDragOver, setIsDragOver] = useState(false);

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files?.length > 0) {
      onAddFiles(Array.from(e.dataTransfer.files));
    }
  }

  function renderFileList() {
    return files.map((file, idx) => {
      const type = getFileType(file.name);
      const sizeKB = Math.max(1, Math.round(file.size / 1024));
      return (
        <div className="file-row" key={`${file.name}-${idx}`}>
          <div className={`f-icon ${type.cls}`}>
            <svg className="ic">
              <use href="#i-file" />
            </svg>
          </div>
          <div className="f-info">
            <div className="f-name" title={file.name}>
              {file.name}
            </div>
            <div className="f-meta">
              {type.label} · {sizeKB} KB
            </div>
          </div>
          <button
            type="button"
            className="f-remove"
            aria-label={`Remove ${file.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onRemoveFile(idx);
            }}
          >
            <svg className="ic">
              <use href="#i-x" />
            </svg>
          </button>
        </div>
      );
    });
  }

  const dropBox = (
    <div className={`zone ${zoneClass}${isDragOver ? ' dragover' : ''}`}>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.txt,.pptx"
        multiple={multiple}
        hidden
        onChange={(e) => {
          if (e.target.files?.length > 0) {
            onAddFiles(Array.from(e.target.files));
          }
          e.target.value = '';
        }}
      />

      <div className="zone-head">
        <span className="z-chip">{chip}</span>
        <b>{label}</b>
      </div>

      <div
        className="zone-drop"
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onDragEnter={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
      >
        <span className="z-icon">
          <svg className="ic">
            <use href="#i-upload" />
          </svg>
        </span>
        <b>{multiple ? 'Drag & Drop Files' : 'Drag & Drop File'}</b>
        <span>or click to browse</span>
        <div className="z-fmts">
          <span>PDF</span>
          <span>DOCX</span>
          <span>TXT</span>
        </div>
      </div>

      {/* Uploaded files appear directly BELOW the drag-and-drop area */}
      {filesBelow && files.length > 0 && (
        <div className="file-list">{renderFileList()}</div>
      )}

      <div className="file-count">
        {files.length} {files.length === 1 ? 'file' : 'files'}
      </div>
    </div>
  );

  if (filesBelow) {
    return dropBox;
  }

  return (
    <div className="upload-layout single">
      {dropBox}

      <div className="file-panel">
        <div className="file-panel-head">
          <span>Uploaded Files</span>
          <span className="file-count-badge">{files.length}</span>
        </div>

        {files.length === 0 ? (
          <div style={{ padding: '32px 20px', color: 'var(--muted)', fontSize: '14px' }}>
            No files added yet. Drop or browse to add assignments.
          </div>
        ) : (
          <div className="file-list-scroll">{renderFileList()}</div>
        )}

        <div className="file-count">
          {files.length} {files.length === 1 ? 'file selected' : 'files selected'}
        </div>
      </div>
    </div>
  );
}