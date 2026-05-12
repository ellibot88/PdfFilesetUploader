import React, { useCallback, useMemo, useState } from 'react';
import { DropZone } from './components/DropZone';
import { UploadedFile, uploadPdfToFileset } from './services/upload';

type Status =
  | { kind: 'idle' }
  | { kind: 'selected'; file: File }
  | { kind: 'uploading'; file: File; loaded: number; total: number }
  | { kind: 'success'; file: File; result: UploadedFile }
  | { kind: 'error'; file: File; message: string };

const cardStyle: React.CSSProperties = {
  background: '#ffffff',
  borderRadius: 16,
  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.06)',
  padding: 28,
};

const buttonPrimary: React.CSSProperties = {
  background: '#2563eb',
  color: '#ffffff',
  border: 'none',
  borderRadius: 8,
  padding: '10px 18px',
  fontWeight: 600,
  fontSize: 14,
  cursor: 'pointer',
};

const buttonSecondary: React.CSSProperties = {
  background: '#f1f5f9',
  color: '#0f172a',
  border: '1px solid #e2e8f0',
  borderRadius: 8,
  padding: '10px 18px',
  fontWeight: 500,
  fontSize: 14,
  cursor: 'pointer',
};

export default function App() {
  const [filesetId, setFilesetId] = useState('');
  const [directoryPath, setDirectoryPath] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const isUploading = status.kind === 'uploading';

  const onFileSelected = useCallback((file: File) => {
    if (file.type && file.type !== 'application/pdf') {
      setStatus({ kind: 'error', file, message: `Only PDFs are supported (got "${file.type}").` });
      return;
    }
    setStatus({ kind: 'selected', file });
  }, []);

  const startUpload = useCallback(
    async (file: File) => {
      setStatus({ kind: 'uploading', file, loaded: 0, total: file.size });
      try {
        const result = await uploadPdfToFileset(file, {
          filesetId: filesetId.trim(),
          directoryPath: directoryPath.trim(),
          onProgress: (loaded, total) => {
            setStatus({ kind: 'uploading', file, loaded, total });
          },
        });
        setStatus({ kind: 'success', file, result });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setStatus({ kind: 'error', file, message });
      }
    },
    [filesetId, directoryPath],
  );

  const reset = useCallback(() => setStatus({ kind: 'idle' }), []);

  const progressPct = useMemo(() => {
    if (status.kind !== 'uploading' || status.total === 0) return 0;
    return Math.min(100, Math.round((status.loaded / status.total) * 100));
  }, [status]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', justifyContent: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 560, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <header>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>PDF Fileset Uploader</h1>
          <p style={{ margin: '6px 0 0', color: '#64748b', fontSize: 13 }}>
            Uploads a PDF to a Domo fileset of your choice.
          </p>
        </header>

        <div style={cardStyle}>
          {status.kind === 'idle' && (
            <DropZone onFileSelected={onFileSelected} />
          )}

          {status.kind === 'selected' && (
            <SelectedView
              file={status.file}
              filesetId={filesetId}
              setFilesetId={setFilesetId}
              directoryPath={directoryPath}
              setDirectoryPath={setDirectoryPath}
              onUpload={() => startUpload(status.file)}
              onCancel={reset}
            />
          )}

          {status.kind === 'uploading' && (
            <UploadingView file={status.file} progressPct={progressPct} />
          )}

          {status.kind === 'success' && (
            <SuccessView file={status.file} result={status.result} onReset={reset} />
          )}

          {status.kind === 'error' && (
            <ErrorView
              file={status.file}
              message={status.message}
              onRetry={() => startUpload(status.file)}
              onReset={reset}
              canRetry={status.file.type === 'application/pdf' || status.file.type === ''}
            />
          )}
        </div>

        {!isUploading && status.kind !== 'selected' && (
          <p style={{ fontSize: 12, color: '#94a3b8', margin: 0 }}>
            Tip: set a directory path before uploading to organize files within the fileset.
          </p>
        )}
      </div>
    </div>
  );
}

function SelectedView({
  file,
  filesetId,
  setFilesetId,
  directoryPath,
  setDirectoryPath,
  onUpload,
  onCancel,
}: {
  file: File;
  filesetId: string;
  setFilesetId: (v: string) => void;
  directoryPath: string;
  setDirectoryPath: (v: string) => void;
  onUpload: () => void;
  onCancel: () => void;
}) {
  const canUpload = filesetId.trim().length > 0;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <FileSummary file={file} />
      <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
        <span style={{ fontWeight: 500 }}>Fileset ID</span>
        <input
          type="text"
          value={filesetId}
          onChange={(e) => setFilesetId(e.target.value)}
          placeholder="e.g. d1e1a959-5fcf-4636-a7cf-d216d0666299"
          style={{
            border: '1px solid #cbd5e1',
            borderRadius: 8,
            padding: '8px 10px',
            fontSize: 14,
            fontFamily: 'monospace',
          }}
        />
      </label>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
        <span style={{ fontWeight: 500 }}>Directory path (optional)</span>
        <input
          type="text"
          value={directoryPath}
          onChange={(e) => setDirectoryPath(e.target.value)}
          placeholder="e.g. invoices/2025"
          style={{
            border: '1px solid #cbd5e1',
            borderRadius: 8,
            padding: '8px 10px',
            fontSize: 14,
          }}
        />
      </label>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button type="button" style={buttonSecondary} onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          style={{ ...buttonPrimary, opacity: canUpload ? 1 : 0.5, cursor: canUpload ? 'pointer' : 'not-allowed' }}
          onClick={onUpload}
          disabled={!canUpload}
        >
          Upload
        </button>
      </div>
    </div>
  );
}

function UploadingView({ file, progressPct }: { file: File; progressPct: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <FileSummary file={file} />
      <div
        style={{
          height: 8,
          background: '#e2e8f0',
          borderRadius: 999,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${progressPct}%`,
            background: '#2563eb',
            transition: 'width 120ms ease',
          }}
        />
      </div>
      <div style={{ fontSize: 13, color: '#475569' }}>Uploading… {progressPct}%</div>
    </div>
  );
}

function SuccessView({
  file,
  result,
  onReset,
}: {
  file: File;
  result: UploadedFile;
  onReset: () => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <FileSummary file={file} />
      <div
        style={{
          background: '#ecfdf5',
          color: '#065f46',
          border: '1px solid #a7f3d0',
          borderRadius: 8,
          padding: '10px 12px',
          fontSize: 13,
        }}
      >
        Uploaded successfully.
        <div style={{ marginTop: 6, fontFamily: 'monospace', fontSize: 12 }}>
          File ID: {result.id}
        </div>
        {result.path && (
          <div style={{ fontFamily: 'monospace', fontSize: 12 }}>Path: {result.path}</div>
        )}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" style={buttonPrimary} onClick={onReset}>
          Upload another
        </button>
      </div>
    </div>
  );
}

function ErrorView({
  file,
  message,
  onRetry,
  onReset,
  canRetry,
}: {
  file: File;
  message: string;
  onRetry: () => void;
  onReset: () => void;
  canRetry: boolean;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <FileSummary file={file} />
      <div
        style={{
          background: '#fef2f2',
          color: '#991b1b',
          border: '1px solid #fecaca',
          borderRadius: 8,
          padding: '10px 12px',
          fontSize: 13,
          whiteSpace: 'pre-wrap',
        }}
      >
        {message}
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button type="button" style={buttonSecondary} onClick={onReset}>
          Choose different file
        </button>
        {canRetry && (
          <button type="button" style={buttonPrimary} onClick={onRetry}>
            Retry
          </button>
        )}
      </div>
    </div>
  );
}

function FileSummary({ file }: { file: File }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '12px 14px',
        background: '#f8fafc',
        border: '1px solid #e2e8f0',
        borderRadius: 8,
      }}
    >
      <div
        style={{
          width: 36,
          height: 44,
          borderRadius: 4,
          background: '#dc2626',
          color: 'white',
          fontSize: 11,
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        PDF
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontWeight: 600,
            fontSize: 14,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={file.name}
        >
          {file.name}
        </div>
        <div style={{ fontSize: 12, color: '#64748b' }}>{formatBytes(file.size)}</div>
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
