import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { uploadFile, getFiles } from '../services/filesApi';
import type { FileItem } from '../types/api';

const FILE_COLOR_CLASS = {
  red: { bg: 'bg-red-50 dark:bg-red-900/20', text: 'text-red-600' },
  blue: { bg: 'bg-blue-50 dark:bg-blue-900/20', text: 'text-blue-600' },
  orange: { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-600' },
} as const;

type UploadStatus = 'Pending' | 'Processing' | 'Completed' | 'Failed';

interface LocalFile {
  id: string;
  file?: File;
  fileId?: string;
  fileName: string;
  size: string;
  progress: number;
  status: UploadStatus;
  icon: string;
  color: 'red' | 'blue' | 'orange';
  error?: string;
}

const ACCEPT = '.pdf,.doc,.docx,.txt,.md';
const MAX_MB = 100;
const MAX_BYTES = MAX_MB * 1024 * 1024;

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(0)} KB`;
}

function getIcon(name: string): string {
  if (name.toLowerCase().endsWith('.pdf')) return 'picture_as_pdf';
  if (name.toLowerCase().match(/\.(doc|docx)$/)) return 'description';
  return 'description';
}

function getColor(name: string): 'red' | 'blue' | 'orange' {
  if (name.toLowerCase().endsWith('.pdf')) return 'red';
  if (name.toLowerCase().match(/\.(doc|docx)$/)) return 'blue';
  return 'orange';
}

function UploadPage(): React.ReactElement {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [rejectedMessage, setRejectedMessage] = useState<string | null>(null);

  useEffect(() => {
    const processingCount = files.filter((f) => f.status === 'Processing' && f.fileId).length;
    if (processingCount === 0) return;
    const t = setInterval(async () => {
      try {
        const result = await getFiles(1, 100);
        const list = result.items;
        setFiles((prev) =>
          prev.map((f) => {
            if (!f.fileId || f.status !== 'Processing') return f;
            const updated = list.find((x) => x.id === f.fileId);
            if (!updated) return f;
            const statusMap: Record<number, UploadStatus> = { 0: 'Pending', 1: 'Processing', 2: 'Completed', 3: 'Failed' };
            return { ...f, status: statusMap[updated.processingStatus] ?? f.status, progress: updated.processingStatus === 2 ? 100 : f.progress };
          })
        );
      } catch {
        // ignore
      }
    }, 3000);
    return () => clearInterval(t);
  }, [files.filter((f) => f.status === 'Processing').length]);

  const onFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    const valid = selected.filter((f) => f.size <= MAX_BYTES);
    const rejected = selected.filter((f) => f.size > MAX_BYTES);
    if (rejected.length > 0) {
      const names = rejected.map((f) => `${f.name} (${formatSize(f.size)})`).join(', ');
      setRejectedMessage(`${rejected.length} file(s) not added (over ${MAX_MB} MB limit): ${names}`);
      setTimeout(() => setRejectedMessage(null), 8000);
    } else {
      setRejectedMessage(null);
    }
    const newEntries: LocalFile[] = valid.map((f) => ({
      id: `local-${Date.now()}-${f.name}`,
      file: f,
      fileName: f.name,
      size: formatSize(f.size),
      progress: 0,
      status: 'Pending' as const,
      icon: getIcon(f.name),
      color: getColor(f.name),
    }));
    setFiles((prev) => [...prev, ...newEntries]);
  };

  const startUpload = async () => {
    const pending = files.filter((f) => f.status === 'Pending' && f.file);
    if (pending.length === 0) return;
    setUploading(true);
    for (const item of pending) {
      if (!item.file) continue;
      setFiles((prev) => prev.map((f) => (f.id === item.id ? { ...f, status: 'Processing' as const, progress: 50 } : f)));
      try {
        const res = await uploadFile(item.file);
        const statusMap: Record<number, UploadStatus> = { 0: 'Pending', 1: 'Processing', 2: 'Completed', 3: 'Failed' };
        setFiles((prev) =>
          prev.map((f) =>
            f.id === item.id
              ? { ...f, fileId: res.id, fileName: res.fileName, size: formatSize(res.size), status: statusMap[res.processingStatus] ?? 'Processing', progress: res.processingStatus === 2 ? 100 : 50 }
              : f
          )
        );
      } catch (err) {
        setFiles((prev) =>
          prev.map((f) => (f.id === item.id ? { ...f, status: 'Failed' as const, error: err instanceof Error ? err.message : 'Upload failed' } : f))
        );
      }
    }
    setUploading(false);
  };

  const removeFile = (id: string) => setFiles((prev) => prev.filter((f) => f.id !== id));
  const clearAll = () => setFiles([]);

  return (
    <div className="max-w-[1024px] mx-auto px-6 py-8">
      <nav className="flex items-center gap-2 mb-6">
        <button type="button" onClick={() => navigate('/documents')} className="text-slate-500 dark:text-slate-400 hover:text-primary text-sm flex items-center gap-1">
          <span className="material-symbols-outlined text-sm">home</span>
          Documents
        </button>
        <span className="material-symbols-outlined text-slate-400 text-sm">chevron_right</span>
        <span className="text-slate-900 dark:text-white text-sm font-semibold">Upload Documents</span>
      </nav>

      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Upload Documents</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-2">Securely ingest and analyze your corporate data. PDF, DOCX, DOC, TXT, MD up to {MAX_MB}MB.</p>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-800 p-12 transition-all hover:border-primary/50 group">
        <div className="flex flex-col items-center justify-center text-center">
          <div className="size-16 bg-primary/10 rounded-full flex items-center justify-center text-primary mb-4 group-hover:scale-110 transition-transform">
            <span className="material-symbols-outlined text-4xl">cloud_upload</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Drag and drop files here</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mb-6">Support for PDF, DOC, DOCX, TXT, MD up to {MAX_MB}MB.</p>
          <div className="flex items-center gap-3">
            <input ref={inputRef} type="file" accept={ACCEPT} multiple className="hidden" onChange={onFileSelect} />
            <button type="button" onClick={() => inputRef.current?.click()} className="bg-primary hover:bg-primary/90 text-white font-bold py-2.5 px-6 rounded-lg text-sm transition-colors flex items-center gap-2 shadow-lg shadow-primary/20">
              <span className="material-symbols-outlined text-sm">add_circle</span>
              Browse Files
            </button>
            <span className="text-xs text-slate-400 font-medium">OR</span>
            <button type="button" className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-bold py-2.5 px-6 rounded-lg text-sm transition-colors">
              Import from OneDrive
            </button>
          </div>
        </div>
      </div>

      {rejectedMessage && (
        <div className="mt-6 px-4 py-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-sm">
          {rejectedMessage}
        </div>
      )}
      {files.length > 0 && (
        <div className="mt-12">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Pending Files
              <span className="bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs px-2 py-0.5 rounded-full">{files.length} Selected</span>
            </h2>
            <button type="button" onClick={clearAll} className="text-sm font-medium text-slate-500 hover:text-red-500 transition-colors">
              Clear all
            </button>
          </div>
          <div className="space-y-3">
            {files.map((file) => {
              const colorClass = FILE_COLOR_CLASS[file.color];
              return (
                <div key={file.id} className={`bg-white dark:bg-slate-900 rounded-lg border ${file.status === 'Failed' ? 'border-red-200 dark:border-red-900/30' : 'border-slate-200 dark:border-slate-800'} p-4 flex items-center gap-4`}>
                  <div className={`size-10 ${colorClass.bg} rounded flex items-center justify-center ${colorClass.text}`}>
                    <span className="material-symbols-outlined">{file.icon}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center mb-1">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white truncate">{file.fileName}</h4>
                      <span className="text-xs text-slate-500 font-medium">{file.size}</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5">
                      <div
                        className={`${file.status === 'Failed' ? 'bg-red-500' : 'bg-primary'} h-1.5 rounded-full transition-all`}
                        style={{ width: `${file.progress}%` }}
                      />
                    </div>
                    {file.error && <p className="text-[10px] text-red-500 mt-1">{file.error}</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    {file.status === 'Completed' && <span className="text-xs font-bold text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-2 py-1 rounded">Ready</span>}
                    {file.status === 'Processing' && <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded">Processing</span>}
                    {file.status === 'Pending' && <span className="text-xs font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">Pending</span>}
                    {file.status === 'Failed' && <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-1 rounded">Failed</span>}
                    <button type="button" onClick={() => removeFile(file.id)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white" aria-label="Remove">
                      <span className="material-symbols-outlined text-lg">close</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-6 flex justify-end">
            <button type="button" onClick={startUpload} disabled={uploading || !files.some((f) => f.status === 'Pending')} className="bg-primary hover:bg-primary/90 text-white font-bold py-2.5 px-8 rounded-lg text-sm transition-colors flex items-center gap-2 shadow-xl shadow-primary/30 disabled:opacity-50 disabled:cursor-not-allowed">
              {uploading ? 'Uploading...' : 'Start Upload'}
              <span className="material-symbols-outlined text-sm">rocket_launch</span>
            </button>
          </div>
        </div>
      )}

      <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 p-6 bg-primary/5 dark:bg-primary/10 rounded-xl border border-primary/20">
        <div className="flex items-start gap-3">
          <span className="material-symbols-outlined text-primary">security</span>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">Security Checkpoint</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">All uploads are logged to the audit trail.</p>
          </div>
        </div>
        <button type="button" onClick={() => navigate('/documents')} className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold py-2.5 px-6 rounded-lg text-sm hover:bg-slate-50 transition-colors">
          Back to Documents
        </button>
      </div>
    </div>
  );
}

export default UploadPage;
