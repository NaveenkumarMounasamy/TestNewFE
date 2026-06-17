import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { uploadFile, getFiles } from '../services/filesApi';
import { ApiError, formatApiErrorBody } from '../services/apiClient';
import { toast } from '../services/toast';
import { getFileDescriptor, sanitiseFileName, isBlockedExtension, buildAcceptString, fileFingerprint } from '../services/fileTypes';
import type { FileItem } from '../types/api';

const ACCEPT = buildAcceptString();
const MAX_MB = 200;
const MAX_BYTES = MAX_MB * 1024 * 1024;

type UploadStatus = 'Pending' | 'Processing' | 'Completed' | 'Failed';

interface LocalFile {
  id: string;
  file?: File;
  fileId?: string;
  fileName: string;
  size: string;
  progress: number;
  status: UploadStatus;
  error?: string;
}


function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function UploadPage(): React.ReactElement {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [rejectedMessage, setRejectedMessage] = useState<string | null>(null);

  // Synchronous re-entry guard
  const uploadingRef = useRef(false);
  // Unmount guard
  const isMountedRef = useRef(true);
  // Stable active processing count for polling dep
  const [processingCount, setProcessingCount] = useState(0);
  // Orphaned toast cleanup
  const activeToastIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (activeToastIdRef.current) {
        toast.remove(activeToastIdRef.current);
        activeToastIdRef.current = undefined;
      }
    };
  }, []);

  // Stable integer dep — avoids recreating the interval on every render
  useEffect(() => {
    if (processingCount === 0) return;
    const t = setInterval(async () => {
      try {
        const result = await getFiles(1, 100);
        const list = result.items;
        if (!isMountedRef.current) return;
        setFiles((prev) =>
          prev.map((f) => {
            if (!f.fileId || f.status !== 'Processing') return f;
            const updated = list.find((x) => x.id === f.fileId);
            if (!updated) return f;
            const statusMap: Record<string | number, UploadStatus> = {
              0: 'Pending',
              1: 'Processing',
              2: 'Completed',
              3: 'Failed',
              'Pending': 'Pending',
              'Processing': 'Processing',
              'Completed': 'Completed',
              'Failed': 'Failed',
              'BlobStored': 'Processing',
              'Indexing': 'Processing'
            };
            const newStatus = statusMap[updated.processingStatus] ?? f.status;
            return { ...f, status: newStatus, progress: newStatus === 'Completed' ? 100 : f.progress };
          })
        );
      } catch {
        // Ignore polling errors — next tick will retry
      }
    }, 3000);
    return () => clearInterval(t);
  }, [processingCount]);

  const onFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []) as File[];
    e.target.value = '';
    const tooLarge = selected.filter((f) => f.size > MAX_BYTES);
    const blocked = selected.filter((f) => f.size <= MAX_BYTES && isBlockedExtension(f.name));
    const valid = selected.filter((f) => f.size <= MAX_BYTES && !isBlockedExtension(f.name));

    const msgs: string[] = [];
    if (tooLarge.length) msgs.push(`${tooLarge.length} file(s) exceed ${MAX_MB} MB`);
    if (blocked.length) toast.error(`${blocked.length} file(s) blocked — executables are not permitted`);
    if (msgs.length) toast.error(msgs.join(' · '));

    if (valid.length === 0) return;

    // Ref-based dedup: StrictMode-safe, avoids stale closure in updater
    const deduplicatedRef = { entries: [] as LocalFile[] };
    setFiles((prev) => {
      const uniqueValid = valid.filter((f, index, self) => 
        index === self.findIndex((t) => t.name === f.name && t.size === f.size && t.lastModified === f.lastModified) &&
        !prev.some((existing) => existing.file?.name === f.name && existing.file?.size === f.size && existing.file?.lastModified === f.lastModified)
      );
      const duplicates = valid.length - uniqueValid.length;
      if (duplicates > 0) {
        toast.error(`${duplicates} duplicate file(s) prevented`);
      }
      if (uniqueValid.length === 0) {
        deduplicatedRef.entries = [];
        return prev;
      }
      const created: LocalFile[] = uniqueValid.map((f) => ({
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2)}-${fileFingerprint(f)}`,
        file: f,
        fileName: f.name,
        size: formatSize(f.size),
        progress: 0,
        status: 'Pending' as const,
      }));
      deduplicatedRef.entries = created;
      return [...prev, ...created];
    });
    
    setTimeout(() => {
      if (deduplicatedRef.entries.length > 0) {
        void startUploadFor(deduplicatedRef.entries);
      }
    }, 0);
  };

  const startUploadFor = async (entries: LocalFile[]) => {
    // Synchronous re-entry guard
    if (uploadingRef.current) return;
    const pending = entries.filter((f) => f.status === 'Pending' && f.file);
    if (pending.length === 0) return;

    uploadingRef.current = true;
    setUploading(true);
    
    const toastMsg = pending.length > 1 ? `Uploading ${pending.length} files...` : `Uploading ${pending[0].fileName}...`;
    const toastId = toast.processing(toastMsg, 0);
    activeToastIdRef.current = toastId;
    
    const successIds: string[] = [];
    for (const item of pending) {
      if (!item.file || !isMountedRef.current) break;
      setFiles((prev) => prev.map((f) => (f.id === item.id ? { ...f, status: 'Processing' as const, progress: 50 } : f)));
      try {
        const res = await uploadFile(item.file);
        if (!isMountedRef.current) break;
        setFiles((prev) =>
          prev.map((f) =>
            f.id === item.id
              ? { ...f, fileId: res.id, fileName: res.fileName, size: formatSize(res.size), status: 'Completed' as const, progress: 100 }
              : f
          )
        );
        successIds.push(item.id);
      } catch (err) {
        if (!isMountedRef.current) break;
        const msg = err instanceof ApiError ? formatApiErrorBody(err.body, err.message) : err instanceof Error ? err.message : 'Upload failed';
        setFiles((prev) =>
          prev.map((f) => (f.id === item.id ? { ...f, status: 'Failed' as const, error: msg } : f))
        );
        toast.error(`Failed to upload ${item.fileName}: ${msg}`);
      }
    }
    
    // Always resolve processing toast
    if (activeToastIdRef.current) {
      toast.remove(activeToastIdRef.current);
      activeToastIdRef.current = undefined;
    }
    
    if (isMountedRef.current) {
      if (successIds.length === pending.length) {
        toast.success(pending.length > 1 ? `Successfully uploaded ${pending.length} files` : `${pending[0].fileName} uploaded successfully`);
      } else if (successIds.length > 0) {
        toast.warning(`Uploaded ${successIds.length} of ${pending.length} files. ${pending.length - successIds.length} failed.`);
      } else {
        toast.error(`Upload failed. Please retry.`);
      }
    }
    
    // Update stable processingCount for polling dep
    setProcessingCount(successIds.length > 0 ? 1 : 0);
    
    uploadingRef.current = false;
    if (isMountedRef.current) setUploading(false);
    
    if (successIds.length > 0 && isMountedRef.current) {
      setTimeout(() => {
        if (isMountedRef.current) {
          setFiles(prev => prev.filter(f => !successIds.includes(f.id)));
          setProcessingCount(0);
        }
      }, 1500);
    }
  };

  const startUpload = async () => {
    await startUploadFor(files.filter((f) => (f.status === 'Pending' || f.status === 'Failed') && f.file));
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
        <p className="text-slate-500 dark:text-slate-400 mt-2">Securely ingest and analyze your corporate data. Supports documents, spreadsheets, slides, images, archives, code & media up to {MAX_MB}MB.</p>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-800 p-12 transition-all hover:border-primary/50 group">
        <div className="flex flex-col items-center justify-center text-center">
          <div className="size-16 bg-primary/10 rounded-full flex items-center justify-center text-primary mb-4 group-hover:scale-110 transition-transform">
            <span className="material-symbols-outlined text-4xl">cloud_upload</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Drag and drop files here</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mb-6">Support for documents, spreadsheets, slides, images, archives, code & media up to {MAX_MB}MB.</p>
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
              const descriptor = getFileDescriptor(file.fileName);
              return (
                <div key={file.id} className={`bg-white dark:bg-slate-900 rounded-lg border ${file.status === 'Failed' ? 'border-red-200 dark:border-red-900/30' : 'border-slate-200 dark:border-slate-800'} p-4 flex items-center gap-4`}>
                  <div className={`size-10 ${descriptor.colorClass.bg} rounded flex items-center justify-center ${descriptor.colorClass.text}`}>
                    <span className="material-symbols-outlined">{descriptor.icon}</span>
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
