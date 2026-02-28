import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getFiles, deleteFile, uploadFile } from '../services/filesApi';
import type { FileItem, ProcessingStatus } from '../types/api';

const ACCEPT = '.pdf,.doc,.docx,.txt,.md';
const MAX_MB = 100;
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
  icon: string;
  color: 'red' | 'blue' | 'orange';
  error?: string;
}

const FILE_COLOR_CLASS = {
  red: { bg: 'bg-red-50 dark:bg-red-900/20', text: 'text-red-600' },
  blue: { bg: 'bg-blue-50 dark:bg-blue-900/20', text: 'text-blue-600' },
  orange: { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-600' },
} as const;

function formatSizeForUpload(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(0)} KB`;
}

function getUploadIcon(name: string): string {
  if (name.toLowerCase().endsWith('.pdf')) return 'picture_as_pdf';
  if (name.toLowerCase().match(/\.(doc|docx)$/)) return 'description';
  return 'description';
}

function getUploadColor(name: string): 'red' | 'blue' | 'orange' {
  if (name.toLowerCase().endsWith('.pdf')) return 'red';
  if (name.toLowerCase().match(/\.(doc|docx)$/)) return 'blue';
  return 'orange';
}

const PROCESSING_STATUS_LABEL: Record<ProcessingStatus, string> = { 0: 'Pending', 1: 'Processing', 2: 'Completed', 3: 'Failed' };

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return iso;
  }
}

function contentTypeToLabel(ct: string | null): string {
  const s = ct ?? '';
  if (s.includes('pdf')) return 'PDF Document';
  if (s.includes('word') || s.includes('document')) return 'Word Doc';
  if (s.includes('sheet') || s.includes('excel')) return 'Excel Sheet';
  return s || 'File';
}

function getFileIcon(contentType: string | null): string {
  const s = contentType ?? '';
  if (s.includes('pdf')) return 'picture_as_pdf';
  if (s.includes('word') || s.includes('document')) return 'description';
  return 'table_chart';
}

function DocumentManagement(): React.ReactElement {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [pendingFiles, setPendingFiles] = useState<LocalFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [rejectedMessage, setRejectedMessage] = useState<string | null>(null);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getFiles(1, 50);
      setFiles(result.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load files');
      setFiles([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  const handleDelete = async (id: string) => {
    if (confirmDelete !== id) {
      setConfirmDelete(id);
      return;
    }
    setDeletingId(id);
    try {
      await deleteFile(id);
      setFiles((prev) => prev.filter((f) => f.id !== id));
      setConfirmDelete(null);
    } catch {
      setError('Failed to delete file');
    } finally {
      setDeletingId(null);
    }
  };

  const addFilesToPending = useCallback((fileList: File[]) => {
    const selected = Array.from(fileList);
    const valid = selected.filter((f) => f.size <= MAX_BYTES);
    const rejected = selected.filter((f) => f.size > MAX_BYTES);
    if (rejected.length > 0) {
      const names = rejected.map((f) => `${f.name} (${formatSizeForUpload(f.size)})`).join(', ');
      setRejectedMessage(`${rejected.length} file(s) not added (over ${MAX_MB} MB limit): ${names}`);
      setTimeout(() => setRejectedMessage(null), 8000);
    } else {
      setRejectedMessage(null);
    }
    const newEntries: LocalFile[] = valid.map((f) => ({
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2)}-${f.name}`,
      file: f,
      fileName: f.name,
      size: formatSizeForUpload(f.size),
      progress: 0,
      status: 'Pending' as const,
      icon: getUploadIcon(f.name),
      color: getUploadColor(f.name),
    }));
    setPendingFiles((prev) => [...prev, ...newEntries]);
  }, []);

  const onFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files;
    if (selected?.length) addFilesToPending(Array.from(selected));
    e.target.value = '';
  };

  const startUpload = useCallback(async () => {
    const pending = pendingFiles.filter((f) => f.status === 'Pending' && f.file);
    if (pending.length === 0) return;
    setUploading(true);
    for (const item of pending) {
      if (!item.file) continue;
      setPendingFiles((prev) => prev.map((f) => (f.id === item.id ? { ...f, status: 'Processing' as const, progress: 50 } : f)));
      try {
        const res = await uploadFile(item.file);
        const statusMap: Record<number, UploadStatus> = { 0: 'Pending', 1: 'Processing', 2: 'Completed', 3: 'Failed' };
        setPendingFiles((prev) =>
          prev.map((f) =>
            f.id === item.id
              ? { ...f, fileId: res.id, fileName: res.fileName, size: formatSizeForUpload(res.size), status: statusMap[res.processingStatus] ?? 'Processing', progress: res.processingStatus === 2 ? 100 : 50 }
              : f
          )
        );
      } catch (err) {
        setPendingFiles((prev) =>
          prev.map((f) => (f.id === item.id ? { ...f, status: 'Failed' as const, error: err instanceof Error ? err.message : 'Upload failed' } : f))
        );
      }
    }
    setUploading(false);
    loadFiles();
  }, [pendingFiles, loadFiles]);

  const removePendingFile = (id: string) => setPendingFiles((prev) => prev.filter((f) => f.id !== id));
  const clearPendingFiles = () => setPendingFiles([]);

  useEffect(() => {
    const processingCount = pendingFiles.filter((f) => f.status === 'Processing' && f.fileId).length;
    if (processingCount === 0) return;
    const t = setInterval(async () => {
      try {
        const result = await getFiles(1, 100);
        const list = result.items;
        setPendingFiles((prev) =>
          prev.map((f) => {
            if (!f.fileId || f.status !== 'Processing') return f;
            const updated = list.find((x) => x.id === f.fileId);
            if (!updated) return f;
            const statusMap: Record<number, UploadStatus> = { 0: 'Pending', 1: 'Processing', 2: 'Completed', 3: 'Failed' };
            return { ...f, status: statusMap[updated.processingStatus] ?? f.status, progress: updated.processingStatus === 2 ? 100 : f.progress };
          })
        );
        loadFiles();
      } catch {
        // ignore
      }
    }, 3000);
    return () => clearInterval(t);
  }, [pendingFiles.filter((f) => f.status === 'Processing').length, loadFiles]);

  const totalSize = files.reduce((acc, f) => acc + f.size, 0);
  const completedCount = files.filter((f) => f.processingStatus === 2).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10 w-full overflow-x-hidden">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 mb-8 sm:mb-10">
        <div>
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">Documents</h2>
          <p className="text-sm sm:text-lg text-slate-500 dark:text-slate-400 mt-1">Centralized AI hub for enterprise assets.</p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button type="button" onClick={() => navigate('/audit')} className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3 bg-[#F2EFFB] text-[#240A6B] rounded-xl text-xs sm:text-sm font-bold border border-[#E9E4F5] hover:shadow-sm">
            <span className="material-symbols-outlined text-lg sm:text-xl">history</span>
            Audit Log
          </button>
        </div>
      </div>

      <input ref={fileInputRef} type="file" accept={ACCEPT} multiple className="hidden" onChange={onFileSelect} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 mb-8 sm:mb-10">
        <div
          className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 p-6 sm:p-10 flex flex-col items-center justify-center text-center group hover:border-primary transition-all"
          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const dropped = e.dataTransfer?.files;
            if (dropped?.length) addFilesToPending(Array.from(dropped));
          }}
        >
          <div className="size-12 sm:size-16 bg-[#F2EFFB] rounded-2xl flex items-center justify-center text-[#240A6B] mb-4 group-hover:scale-110 transition-transform">
            <span className="material-symbols-outlined text-2xl sm:text-3xl">upload_file</span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mb-2">Drop files to index</h3>
          <p className="text-[11px] sm:text-sm font-medium text-slate-400 mb-6 max-w-sm px-4">AI will automatically OCR and tag your documents for semantic search.</p>
          <div className="flex flex-col xs:flex-row gap-3 w-full sm:w-auto px-4 sm:px-0">
            <button type="button" onClick={() => fileInputRef.current?.click()} className="flex-1 sm:flex-none bg-[#240A6B] text-white px-6 py-2.5 sm:px-8 sm:py-3 rounded-xl font-bold text-xs sm:text-sm shadow-xl shadow-primary/20">
              Browse Files
            </button>
            <button type="button" className="flex-1 sm:flex-none bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-6 py-2.5 sm:px-8 sm:py-3 rounded-xl font-bold text-xs sm:text-sm border border-slate-100 dark:border-slate-700">
              Sync OneDrive
            </button>
          </div>
        </div>
        <div className="bg-[#240A6B] rounded-2xl p-6 sm:p-8 text-white relative overflow-hidden shadow-2xl shadow-primary/30 flex flex-col justify-between min-h-[200px]">
          <div className="relative z-10">
            <span className="text-[9px] font-black uppercase tracking-[0.2em] opacity-60">Status Dashboard</span>
            <h4 className="text-xl sm:text-2xl font-black mt-2">Active Assets</h4>
            <p className="text-xs sm:text-sm opacity-80 mt-2 font-medium">{completedCount} documents ready. {files.length} total.</p>
          </div>
          <div className="relative z-10 mt-6">
            <div className="flex justify-between text-[10px] font-bold mb-2">
              <span className="opacity-70 uppercase tracking-widest">Storage</span>
              <span>{formatSize(totalSize)}</span>
            </div>
            <div className="w-full bg-white/20 h-2 rounded-full overflow-hidden">
              <div className="bg-white h-full rounded-full" style={{ width: `${Math.min(100, (totalSize / (100 * 1024 * 1024)) * 100)}%` }} />
            </div>
          </div>
          <div className="absolute top-[-10%] right-[-10%] size-24 sm:size-32 bg-white/10 blur-3xl rounded-full" />
        </div>
      </div>

      {rejectedMessage && (
        <div className="mb-6 px-4 py-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-sm">
          {rejectedMessage}
        </div>
      )}

      {pendingFiles.length > 0 && (
        <div className="mb-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden shadow-sm p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Pending uploads
              <span className="bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs px-2 py-0.5 rounded-full">{pendingFiles.length} selected</span>
            </h3>
            <div className="flex items-center gap-3">
              <button type="button" onClick={clearPendingFiles} className="text-sm font-medium text-slate-500 hover:text-red-500 transition-colors">
                Clear all
              </button>
              <button
                type="button"
                onClick={startUpload}
                disabled={uploading || !pendingFiles.some((f) => f.status === 'Pending')}
                className="bg-[#240A6B] hover:bg-[#240A6B]/90 text-white font-bold py-2.5 px-6 rounded-xl text-sm transition-colors flex items-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploading ? 'Uploading...' : 'Start Upload'}
                <span className="material-symbols-outlined text-sm">rocket_launch</span>
              </button>
            </div>
          </div>
          <div className="space-y-3">
            {pendingFiles.map((file) => {
              const colorClass = FILE_COLOR_CLASS[file.color];
              return (
                <div
                  key={file.id}
                  className={`rounded-lg border p-4 flex items-center gap-4 ${file.status === 'Failed' ? 'border-red-200 dark:border-red-900/30 bg-red-50/30 dark:bg-red-900/10' : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30'}`}
                >
                  <div className={`size-10 ${colorClass.bg} rounded flex items-center justify-center ${colorClass.text} shrink-0`}>
                    <span className="material-symbols-outlined">{file.icon}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">{file.fileName}</span>
                      <span className="text-xs text-slate-500 font-medium shrink-0 ml-2">{file.size}</span>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-all ${file.status === 'Failed' ? 'bg-red-500' : 'bg-[#240A6B]'}`}
                        style={{ width: `${file.progress}%` }}
                      />
                    </div>
                    {file.error && <p className="text-[10px] text-red-500 mt-1">{file.error}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {file.status === 'Completed' && <span className="text-xs font-bold text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-2 py-1 rounded">Ready</span>}
                    {file.status === 'Processing' && <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded">Processing</span>}
                    {file.status === 'Pending' && <span className="text-xs font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">Pending</span>}
                    {file.status === 'Failed' && <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-1 rounded">Failed</span>}
                    <button type="button" onClick={() => removePendingFile(file.id)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1" aria-label="Remove">
                      <span className="material-symbols-outlined text-lg">close</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="p-4 sm:p-6 border-b border-slate-50 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-none sm:max-w-md">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">search</span>
            <input className="w-full pl-10 pr-4 py-2 sm:py-2.5 bg-slate-50 dark:bg-slate-800 border-none rounded-xl focus:ring-2 focus:ring-primary text-xs sm:text-sm font-semibold" placeholder="Search assets..." type="text" />
          </div>
          <button type="button" className="flex items-center justify-center gap-2 p-2.5 text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors bg-slate-50 dark:bg-slate-800 rounded-xl">
            <span className="material-symbols-outlined text-[20px]">filter_list</span>
            <span className="text-xs font-bold sm:hidden">Filters</span>
          </button>
        </div>

        {error && <div className="px-4 sm:px-6 py-3 text-sm text-red-600 dark:text-red-400">{error}</div>}
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading files...</div>
        ) : (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[800px] sm:min-w-0">
              <thead>
                <tr className="bg-slate-50/50 dark:bg-slate-900 border-b border-slate-50 dark:border-slate-800">
                  <th className="px-4 sm:px-6 py-4 text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Asset Name</th>
                  <th className="hidden sm:table-cell px-4 sm:px-6 py-4 text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Type</th>
                  <th className="hidden md:table-cell px-4 sm:px-6 py-4 text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Size</th>
                  <th className="px-4 sm:px-6 py-4 text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                  <th className="hidden lg:table-cell px-4 sm:px-6 py-4 text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Date</th>
                  <th className="px-4 sm:px-6 py-4 text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                {files.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 sm:px-6 py-8 text-center text-slate-500">No files yet. Upload from the area above.</td>
                  </tr>
                ) : (
                  files.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-4 sm:px-6 py-4">
                        <div className="flex items-center gap-3 sm:gap-4">
                          <div className={`size-8 sm:size-10 rounded-xl flex items-center justify-center shrink-0 ${(doc.contentType ?? '').includes('pdf') ? 'bg-red-50 text-red-600' : (doc.contentType ?? '').includes('word') || (doc.contentType ?? '').includes('document') ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'}`}>
                            <span className="material-symbols-outlined text-lg">{getFileIcon(doc.contentType)}</span>
                          </div>
                          <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate max-w-[150px] sm:max-w-none">{doc.fileName}</span>
                        </div>
                      </td>
                      <td className="hidden sm:table-cell px-4 sm:px-6 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">{contentTypeToLabel(doc.contentType)}</td>
                      <td className="hidden md:table-cell px-4 sm:px-6 py-4 text-xs text-slate-400 font-mono">{formatSize(doc.size)}</td>
                      <td className="px-4 sm:px-6 py-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[8px] sm:text-[9px] font-black uppercase tracking-widest ${doc.processingStatus === 2 ? 'bg-[#F0FDF4] text-[#16A34A] border border-green-100' : doc.processingStatus === 3 ? 'bg-red-50 text-red-700 border border-red-100' : 'bg-amber-50 text-amber-700 border border-amber-100'}`}>
                          <span className={`w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full ${doc.processingStatus === 2 ? 'bg-[#16A34A]' : doc.processingStatus === 3 ? 'bg-red-500' : 'bg-amber-500'}`} />
                          {PROCESSING_STATUS_LABEL[doc.processingStatus]}
                        </span>
                      </td>
                      <td className="hidden lg:table-cell px-4 sm:px-6 py-4 text-xs font-semibold text-slate-400 tracking-tight">{formatDate(doc.uploadedAt)}</td>
                      <td className="px-4 sm:px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {doc.downloadUrl && (
                            <a href={doc.downloadUrl} target="_blank" rel="noopener noreferrer" className="p-1.5 sm:p-2 text-slate-400 hover:text-[#240A6B] hover:bg-[#F2EFFB] rounded-lg transition-all" aria-label="View file">
                              <span className="material-symbols-outlined text-[18px] sm:text-[20px]">visibility</span>
                            </a>
                          )}
                          <button type="button" onClick={() => handleDelete(doc.id)} disabled={deletingId === doc.id} className="p-1.5 sm:p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all disabled:opacity-50" aria-label="Delete file">
                            {confirmDelete === doc.id ? 'Confirm?' : <span className="material-symbols-outlined text-[18px] sm:text-[20px]">delete</span>}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default DocumentManagement;
