import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getFiles, deleteFile, uploadFile, bulkDownloadFiles, downloadFile, getFileDownloadUrl, isAllowedUploadFileName, getStorageUsage, type StorageUsageResponse } from '../services/filesApi';
import { ApiError, formatApiErrorBody, isUsingDevProxy } from '../services/apiClient';
import { getUserEmail } from '../services/auth';
import { toast } from '../services/toast';
import { getFileDescriptor, sanitiseFileName, isUploadAllowed, buildAcceptString, fileFingerprint } from '../services/fileTypes';
import type { FileItem, ProcessingStatus } from '../types/api';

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

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return iso;
  }
}

const PROCESSING_STATUS_LABEL: Record<string | number, string> = { 
  0: 'Pending', 
  1: 'Processing', 
  2: 'Completed', 
  3: 'Failed', 
  4: 'Processing', 
  5: 'Processing',
  'Pending': 'Pending',
  'Processing': 'Processing',
  'Completed': 'Completed',
  'Failed': 'Failed',
  'BlobStored': 'Processing',
  'Indexing': 'Processing'
};
const STATUS_FROM_API: Record<string | number, UploadStatus> = { 
  0: 'Pending', 
  1: 'Processing', 
  2: 'Completed', 
  3: 'Failed', 
  4: 'Processing', 
  5: 'Processing',
  'Pending': 'Pending',
  'Processing': 'Processing',
  'Completed': 'Completed',
  'Failed': 'Failed',
  'BlobStored': 'Processing',
  'Indexing': 'Processing'
};

function uploadErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    return formatApiErrorBody(err.body, err.message);
  }
  if (err instanceof Error) return err.message;
  return 'Upload failed';
}

function formatSize(bytes: number | null | undefined): string {
  if (bytes == null || isNaN(bytes) || bytes < 0) return '-';
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  if (i === 0) return `${bytes} B`;
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatSizeForUpload(bytes: number): string {
  return formatSize(bytes);
}

function DocumentManagement(): React.ReactElement {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [storageUsage, setStorageUsage] = useState<StorageUsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteModalDoc, setDeleteModalDoc] = useState<FileItem | null>(null);
  const [pendingFiles, setPendingFiles] = useState<LocalFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [rejectedMessage, setRejectedMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [downloadingBulk, setDownloadingBulk] = useState(false);
  const [downloadingFileId, setDownloadingFileId] = useState<string | null>(null);
  
  // Premium Filters State
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [showFilters, setShowFilters] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  // Preview state — BUG #22
  const [previewDoc, setPreviewDoc] = useState<{ url: string; fileName: string; isImage: boolean } | null>(null);
  const [previewingFileId, setPreviewingFileId] = useState<string | null>(null);

  // Pagination state — BUG #31
  const PAGE_SIZE = 15;
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const currentPageRef = useRef(1); // Safe ref for polling closure

  // Synchronous re-entry guard — avoids race between setUploading(false) and re-click
  const uploadingRef = useRef(false);
  // Unmount guard — prevents state updates on unmounted component
  const isMountedRef = useRef(true);
  // Tracks the active processing toast ID so it can always be cleaned up
  const activeToastIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      // Clean up any orphaned processing toast if user navigates away mid-upload
      if (activeToastIdRef.current) {
        toast.remove(activeToastIdRef.current);
        activeToastIdRef.current = undefined;
      }
    };
  }, []);

  // Click-outside listener for the filter dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setShowFilters(false);
      }
    };
    if (showFilters) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showFilters]);

  const loadFiles = useCallback(async (isPolling = false) => {
    const p = currentPageRef.current;
    if (!isPolling) setLoading(true);
    // Only clear error on manual refresh, not on background poll
    if (!isPolling) setError(null);
    try {
      const [result, usage] = await Promise.all([
        getFiles(1, 1000),
        getStorageUsage().catch(err => {
          console.error('Failed to load storage usage', err);
          return null;
        })
      ]);
      if (!isMountedRef.current) return;
      if (usage) setStorageUsage(usage);
      setTotalCount(result.totalCount || 0);
      setFiles((prev) => {
        const items = result.items || [];
        const fetchedIds = new Set(items.map((x) => x.id));
        // Only merge optimistic (recently uploaded) items on page 1
        const missingOptimistic = (p === 1) ? prev.filter(
          (x) =>
            !fetchedIds.has(x.id) &&
            Date.now() - new Date(x.uploadedAt).getTime() < 2 * 60 * 1000
        ) : [];
        return [...missingOptimistic, ...items].sort(
          (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
        );
      });
    } catch (e) {
      if (!isMountedRef.current) return;
      if (!isPolling) {
        setError(e instanceof Error ? e.message : 'Failed to load files');
        setFiles([]);
      }
    } finally {
      if (isMountedRef.current && !isPolling) setLoading(false);
    }
  }, [PAGE_SIZE]);

  // ---------------------------------------------------------------------------
  // Shared filter engine — only indexed-supported extensions
  // Must stay in sync with fileTypes.ts REGISTRY
  // ---------------------------------------------------------------------------
  const FILE_CATEGORY_FILTERS: Record<string, (ext: string) => boolean> = {
    'All':   () => true,
    'PDF':   (ext) => ext === '.pdf',
    'DOCX':  (ext) => ext === '.docx',
    'PPTX':  (ext) => ext === '.pptx',
    'XLSX':  (ext) => ext === '.xlsx',
    'CSV':   (ext) => ext === '.csv',
    'TXT':   (ext) => ext === '.txt',
    'MD':    (ext) => ext === '.md',
    'HTML':  (ext) => ext === '.html' || ext === '.htm',
  };

  const filteredFiles = files.filter(f => {
    const desc = getFileDescriptor(f.fileName);
    
    // Asset Type Filter — normalized extension matching via shared filter engine
    if (filterCategory !== 'All') {
      const ext = f.fileName.includes('.') 
        ? '.' + f.fileName.split('.').pop()!.toLowerCase()
        : '';
      const matchFn = FILE_CATEGORY_FILTERS[filterCategory];
      if (matchFn && !matchFn(ext)) return false;
    }

    // Status Filter
    if (filterStatus !== 'All') {
      const statusLabel = PROCESSING_STATUS_LABEL[f.processingStatus] || 'Pending';
      if (filterStatus === 'Completed' && statusLabel !== 'Completed') return false;
      if (filterStatus === 'Processing' && !['Processing', 'Blob Synced', 'Indexing'].includes(statusLabel)) return false;
      if (filterStatus === 'Pending' && statusLabel !== 'Pending') return false;
      if (filterStatus === 'Failed' && statusLabel !== 'Failed') return false;
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (!f.fileName.toLowerCase().includes(q) && !desc.category.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  // Reload files when page changes
  useEffect(() => {
    currentPageRef.current = currentPage;
    loadFiles();
  }, [loadFiles, currentPage]);

  // Reset to page 1 when search/filter changes
  useEffect(() => { setCurrentPage(1); }, [searchQuery, filterStatus, filterCategory]);


  const MAX_UPLOAD_RETRIES = 3;

  // BUG #29 — Extract basename from file paths (handles iOS/Android paths like /private/var/.../photo.jpg)
  const extractBaseName = (path: string): string =>
    path.split(/[/\\]/).filter(Boolean).pop() ?? path;

  // BUG #22 — Preview handler: fetch SAS URL and open preview modal
  const handlePreview = useCallback(async (doc: import('../types/api').FileItem) => {
    setPreviewingFileId(doc.id);
    try {
      const { url } = await getFileDownloadUrl(doc.id);
      const ext = (doc.fileName.split('.').pop() ?? '').toLowerCase();
      const isImage = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg', 'tif', 'tiff'].includes(ext);
      const isPreviewable = isImage || ext === 'pdf';
      if (isPreviewable) {
        setPreviewDoc({ url, fileName: doc.fileName, isImage });
      } else {
        await downloadFile(doc.id, doc.fileName);
      }
    } catch {
      toast.show('Preview unavailable. Please try downloading instead.', 'error');
    } finally {
      setPreviewingFileId(null);
    }
  }, []);

  const uploadOneEntry = useCallback(async (item: LocalFile): Promise<string | null> => {
    if (!item.file) return null;
    if (!isMountedRef.current) return null;

    setPendingFiles((prev) =>
      prev.map((f) => (f.id === item.id ? { ...f, status: 'Uploading' as const, progress: 20, error: undefined } : f))
    );

    let lastError: unknown = null;
    for (let attempt = 1; attempt <= MAX_UPLOAD_RETRIES; attempt++) {
      if (!isMountedRef.current) return null;

      // Show attempt progress: 20% → 50% → 80%
      const progress = Math.round(20 + ((attempt - 1) / MAX_UPLOAD_RETRIES) * 60);
      setPendingFiles((prev) =>
        prev.map((f) => (f.id === item.id ? { ...f, progress, error: undefined } : f))
      );

      try {
        const res = await uploadFile(item.file, item.fileName);
        if (!isMountedRef.current) return null;

        // Upload succeeded, processing started — prepend to grid immediately
        setFiles((prev) => {
          const updated = [res, ...prev.filter((x) => x.id !== res.id)];
          return updated.sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
        });
        setPendingFiles((prev) =>
          prev.map((f) =>
            f.id === item.id
              ? { ...f, fileId: res.id, fileName: res.fileName, size: formatSizeForUpload(res.size), status: 'Processing' as const, progress: 100 }
              : f
          )
        );
        return res.id;
      } catch (err) {
        lastError = err;
        if (!isMountedRef.current) return null;

        if (attempt < MAX_UPLOAD_RETRIES) {
          // Show retry indicator and wait before next attempt
          const retryMsg = `Retry ${attempt}/${MAX_UPLOAD_RETRIES - 1}…`;
          setPendingFiles((prev) =>
            prev.map((f) => (f.id === item.id ? { ...f, error: retryMsg } : f))
          );
          await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
        }
      }
    }

    // All retries exhausted
    if (!isMountedRef.current) return null;
    const msg = uploadErrorMessage(lastError);
    setPendingFiles((prev) =>
      prev.map((f) =>
        f.id === item.id ? { ...f, status: 'Failed' as const, progress: 0, error: msg } : f
      )
    );
    toast.error(`Failed to upload ${item.fileName} after ${MAX_UPLOAD_RETRIES} attempts: ${msg}`);
    return null;
  }, []);

  const runUploads = useCallback(
    async (entries: LocalFile[]) => {
      // Synchronous re-entry guard
      if (uploadingRef.current) return;
      const queue = entries.filter((e) => e.file && (e.status === 'Pending' || e.status === 'Failed'));
      if (queue.length === 0) return;

      uploadingRef.current = true;
      setUploading(true);
      
      const toastMsg = queue.length > 1 ? `Uploading ${queue.length} files...` : `Uploading ${queue[0].fileName}...`;
      const toastId = toast.processing(toastMsg, 0);
      activeToastIdRef.current = toastId;
      
      const uploadedFileIds: string[] = [];
      const pendingLocalIds: string[] = [];
      
      // Phase 1: Upload sequentially
      for (const item of queue) {
        if (!isMountedRef.current) break;
        const fileId = await uploadOneEntry(item);
        if (fileId) {
          uploadedFileIds.push(fileId);
          pendingLocalIds.push(item.id);
        }
      }

      // Phase 2: Poll for completion
      if (uploadedFileIds.length > 0 && isMountedRef.current) {
        toast.update(toastId, `Processing ${uploadedFileIds.length} file(s)...`);
        const processingSet = new Set(uploadedFileIds);
        let completed = 0;
        let failed = 0;

        while (processingSet.size > 0 && isMountedRef.current) {
          await new Promise(r => setTimeout(r, 2000)); // Poll every 2s
          if (!isMountedRef.current) break;
          
          try {
            // Get latest status
            const result = await getFiles(1, 100);
            const serverFiles = result.items || [];
            
            // Update grid
            setFiles((prev) => {
              const fetchedIds = new Set(serverFiles.map((x) => x.id));
              const missingOptimistic = prev.filter((x) => !fetchedIds.has(x.id));
              return [...missingOptimistic, ...serverFiles].sort(
                (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
              );
            });

            for (const fid of Array.from(processingSet)) {
              const match = serverFiles.find(f => f.id === fid);
              if (match) {
                if (match.processingStatus === 2 || match.processingStatus === 'Completed') {
                  completed++;
                  processingSet.delete(fid);
                } else if (match.processingStatus === 3 || match.processingStatus === 'Failed') {
                  failed++;
                  processingSet.delete(fid);
                }
              }
            }
          } catch {
            // Ignore temporary polling errors
          }
        }

        // Finalize toast and queue
        if (isMountedRef.current) {
          if (failed === 0) {
            toast.success(uploadedFileIds.length > 1 ? `Successfully processed ${uploadedFileIds.length} files` : `File processed successfully`);
          } else {
            toast.warning(`${completed} completed, ${failed} failed.`);
          }
          
          setPendingFiles(prev => prev.filter(f => !pendingLocalIds.includes(f.id)));
          void getStorageUsage().then(usage => {
            if (isMountedRef.current && usage) setStorageUsage(usage);
          }).catch(() => {});
        }
      } else if (isMountedRef.current) {
        // All uploads failed before reaching processing phase
        toast.error(`Upload failed. Please retry.`);
      }

      if (activeToastIdRef.current) {
        toast.remove(activeToastIdRef.current);
        activeToastIdRef.current = undefined;
      }

      uploadingRef.current = false;
    if (isMountedRef.current) setUploading(false);
    },
    [uploadOneEntry]
  );

  const handleDeleteClick = (id: string) => {
    const doc = files.find(f => f.id === id);
    if (doc) setDeleteModalDoc(doc);
  };

  const confirmDeleteFile = async () => {
    if (!deleteModalDoc) return;
    setDeletingId(deleteModalDoc.id);
    try {
      await deleteFile(deleteModalDoc.id);
      setFiles((prev) => prev.filter((f) => f.id !== deleteModalDoc.id));
      toast.success('File deleted successfully');
      setDeleteModalDoc(null);
      void getStorageUsage().then(usage => {
        if (isMountedRef.current && usage) setStorageUsage(usage);
      }).catch(() => {});
    } catch (err) {
      toast.error('Failed to delete file');
    } finally {
      setDeletingId(null);
    }
  };

  const addFilesToPending = useCallback(
    (fileList: File[]) => {
      const selected = Array.from(fileList);
      const tooLarge = selected.filter((f) => f.size > MAX_BYTES);
      // Security gate: strictly enforce allowed extensions
      const unsupported = selected.filter((f) => f.size <= MAX_BYTES && !isUploadAllowed(f.name));
      const valid = selected.filter((f) => f.size <= MAX_BYTES && isUploadAllowed(f.name));

      const messages: string[] = [];
      if (tooLarge.length > 0) {
        messages.push(`${tooLarge.length} file(s) exceed the ${MAX_MB} MB limit`);
      }
      if (unsupported.length > 0) {
        toast.error(
          `Unsupported file type. Only fully AI-indexed formats are accepted: ` +
          `PDF, DOCX, PPTX, XLSX, CSV, TXT, MD, HTML.`
        );
      }
      if (messages.length > 0) {
        toast.error(messages.join(' · '));
      }

      if (valid.length === 0) return;

      // Build new entries BEFORE calling setPendingFiles to avoid stale-closure
      // in StrictMode where updater functions may run twice
      const deduplicatedRef = { entries: [] as LocalFile[] };

      setPendingFiles((prev) => {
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
        const created: LocalFile[] = uniqueValid.map((f) => {
          // BUG #29: Normalize mobile paths (e.g. iOS /private/var/mobile/.../photo.jpg -> photo.jpg)
          const normalizedName = extractBaseName(f.name);
          const descriptor = getFileDescriptor(sanitiseFileName(normalizedName));
          return {
            id: `local-${Date.now()}-${Math.random().toString(36).slice(2)}-${fileFingerprint(f)}`,
            file: f,
            fileName: normalizedName,
            size: formatSizeForUpload(f.size),
            progress: 0,
            status: 'Pending' as const,
          };
        });
        deduplicatedRef.entries = created;
        return [...prev, ...created];
      });
      
      // Schedule auto-upload — reads from ref, not from closure, so StrictMode-safe
      setTimeout(() => {
        if (deduplicatedRef.entries.length > 0) {
          void runUploads(deduplicatedRef.entries);
        }
      }, 0);
    },
    [runUploads]
  );

  const onFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files;
    if (selected?.length) addFilesToPending(Array.from(selected));
    e.target.value = '';
  };

  const hasPendingFiles = pendingFiles.some(f => f.status === 'Pending' && f.file);
  const hasFailedFiles = pendingFiles.some(f => f.status === 'Failed' && f.file);

  const startUpload = useCallback(() => {
    const pending = pendingFiles.filter((f) => (f.status === 'Pending' || f.status === 'Failed') && f.file);
    void runUploads(pending);
  }, [pendingFiles, runUploads]);

  // BUG #31: Client-side pagination of filteredFiles
  const totalFilteredCount = filteredFiles.length;
  const totalPages = Math.ceil(totalFilteredCount / PAGE_SIZE);
  const pagedFiles = filteredFiles.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const removePendingFile = (id: string) => setPendingFiles((prev) => prev.filter((f) => f.id !== id));
  const clearPendingFiles = () => setPendingFiles([]);

  // Stable ref for whether any grid file needs polling — avoids restarting the interval
  // every time files array changes (which would cause a polling storm)
  const hasProcessingFilesRef = useRef(false);
  hasProcessingFilesRef.current = files.some((f) => !['Completed', 'Failed', 2, 3].includes(f.processingStatus));

  useEffect(() => {
    // Interval is created ONCE and reads the ref on each tick — no interval storm
    const t = setInterval(() => {
      if (hasProcessingFilesRef.current) {
        void loadFiles(true);
      }
    }, 4000);
    return () => clearInterval(t);
  }, [loadFiles]);

  const totalSize = files.reduce((acc, f) => acc + f.size, 0);
  const completedCount = files.filter((f) => f.processingStatus === 2 || f.processingStatus === 'Completed').length;

  const totalBytesUsed = storageUsage ? storageUsage.totalBytesUsed : totalSize;
  const limitBytes = storageUsage ? storageUsage.storageLimitBytes : (100 * 1024 * 1024);
  const progressWidth = limitBytes > 0 ? Math.min(100, (totalBytesUsed / limitBytes) * 100) : 0;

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
          <p className="text-[11px] sm:text-sm font-medium text-slate-400 mb-2 max-w-sm px-4">AI will automatically OCR and tag your documents for semantic search.</p>
          <div className="flex flex-wrap items-center justify-center gap-1.5 mb-6 px-4 max-w-lg">
            <span className="text-[9px] font-black text-slate-400 mr-1 uppercase tracking-widest">AI-Indexed Formats:</span>
            {['PDF', 'DOCX', 'PPTX', 'XLSX', 'CSV', 'TXT', 'MD', 'HTML'].map(ext => (
              <span key={ext} className="px-2 py-1 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold uppercase tracking-wider rounded-md shadow-sm border border-emerald-200 dark:border-emerald-800">
                {ext}
              </span>
            ))}
            <span className="text-[9px] font-bold text-slate-400 ml-2 py-1 px-2 rounded-md bg-slate-100 dark:bg-slate-800/50">Max {MAX_MB} MB</span>
          </div>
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
              <span>{formatSize(totalBytesUsed)} of {formatSize(limitBytes)}</span>
            </div>
            <div className="w-full bg-white/20 h-2 rounded-full overflow-hidden">
              <div className="bg-white h-full rounded-full" style={{ width: `${progressWidth}%` }} />
            </div>
          </div>
          <div className="absolute top-[-10%] right-[-10%] size-24 sm:size-32 bg-white/10 blur-3xl rounded-full" />
        </div>
      </div>

      {!getUserEmail() && (
        <div className="mb-6 px-4 py-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-sm">
          Sign in with your email so uploads are saved to your account.
        </div>
      )}

      {!isUsingDevProxy() && typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1|0\.0\.0\.0|192\.168\.)/.test(window.location.hostname) && (
        <div className="mb-6 px-4 py-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-sm">
          API proxy is off — uploads may be blocked by CORS. Restart with <code className="font-mono text-xs">./start-dev.sh</code> or set{' '}
          <code className="font-mono text-xs">VITE_API_USE_PROXY=1</code> in <code className="font-mono text-xs">.env.local</code>.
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
                disabled={uploading || (!hasPendingFiles && !hasFailedFiles)}
                className="bg-[#240A6B] hover:bg-[#240A6B]/90 text-white font-bold py-2.5 px-6 rounded-xl text-sm transition-colors flex items-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploading ? 'Uploading...' : (hasPendingFiles ? 'Start Upload' : 'Retry Failed')}
                <span className="material-symbols-outlined text-sm">rocket_launch</span>
              </button>
            </div>
          </div>
          <div className="space-y-3">
            {pendingFiles.map((file) => {
              const descriptor = getFileDescriptor(file.fileName);
              return (
                <div
                  key={file.id}
                  className={`rounded-lg border p-4 flex items-center gap-4 ${file.status === 'Failed' ? 'border-red-200 dark:border-red-900/30 bg-red-50/30 dark:bg-red-900/10' : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30'}`}
                >
                  <div className={`size-10 ${descriptor.colorClass.bg} rounded flex items-center justify-center ${descriptor.colorClass.text} shrink-0`}>
                    <span className="material-symbols-outlined">{descriptor.icon}</span>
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

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-visible shadow-sm">
        <div className="p-4 sm:p-6 border-b border-slate-50 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-none sm:max-w-md">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">search</span>
            <input 
              className="w-full pl-10 pr-4 py-2 sm:py-2.5 bg-slate-50 dark:bg-slate-800 border-none rounded-xl focus:ring-2 focus:ring-[#240A6B] text-xs sm:text-sm font-semibold transition-all" 
              placeholder="Search assets..." 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                if (filteredFiles.length === 0) return;
                setDownloadingBulk(true);
                const toastId = toast.processing(`Preparing to download ${filteredFiles.length} file(s)...`);
                try {
                  const ids = filteredFiles.map(f => f.id);
                  await bulkDownloadFiles(ids);
                  toast.update(toastId, `Successfully initiated download.`, 'success');
                  setTimeout(() => toast.remove(toastId), 3000);
                } catch (err) {
                  toast.update(toastId, 'Failed to download files.', 'error');
                  setTimeout(() => toast.remove(toastId), 3000);
                } finally {
                  setDownloadingBulk(false);
                }
              }}
              disabled={downloadingBulk || filteredFiles.length === 0}
              className="flex items-center justify-center gap-2 px-4 py-2.5 transition-all rounded-xl font-bold text-xs sm:text-sm text-slate-600 hover:text-slate-900 dark:hover:text-slate-200 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {downloadingBulk ? (
                <span className="material-symbols-outlined text-[18px] animate-spin">refresh</span>
              ) : (
                <span className="material-symbols-outlined text-[18px]">download</span>
              )}
              <span className="hidden sm:inline">Download All</span>
            </button>

            <div className="relative" ref={filterRef}>
            <button 
              type="button" 
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2.5 transition-all rounded-xl font-bold text-xs sm:text-sm ${
                showFilters || filterStatus !== 'All' || filterCategory !== 'All' 
                  ? 'bg-[#240A6B] text-white shadow-lg shadow-[#240A6B]/20 ring-2 ring-[#240A6B] ring-offset-2 ring-offset-white dark:ring-offset-slate-900' 
                  : 'text-slate-600 hover:text-slate-900 dark:hover:text-slate-200 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">tune</span>
              <span>Filters</span>
              {(filterStatus !== 'All' || filterCategory !== 'All') && (
                <span className="flex items-center justify-center min-w-[20px] h-5 px-1 bg-white/20 text-white rounded-full text-[10px] ml-1 backdrop-blur-sm">
                  {(filterStatus !== 'All' ? 1 : 0) + (filterCategory !== 'All' ? 1 : 0)}
                </span>
              )}
            </button>

            {showFilters && (
              <div className="absolute right-0 mt-3 w-72 sm:w-80 bg-white dark:bg-slate-900 rounded-2xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.15)] dark:shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)] border border-slate-100 dark:border-slate-800 overflow-hidden z-50 animate-in fade-in zoom-in-95 slide-in-from-top-2 duration-200 origin-top-right">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/20 backdrop-blur-sm">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-slate-400 text-[18px]">filter_alt</span>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">Filter Assets</h4>
                  </div>
                  {(filterStatus !== 'All' || filterCategory !== 'All') && (
                    <button 
                      onClick={() => { setFilterStatus('All'); setFilterCategory('All'); }}
                      className="text-[11px] font-bold text-[#240A6B] hover:text-[#1a074d] dark:text-indigo-400 dark:hover:text-indigo-300 transition-colors uppercase tracking-wider px-2 py-1 rounded hover:bg-[#240A6B]/5 dark:hover:bg-indigo-400/10"
                    >
                      Clear All
                    </button>
                  )}
                </div>
                
                <div className="p-5 space-y-6">
                  {/* Status Filter */}
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Processing Status</label>
                    <div className="flex flex-wrap gap-2">
                      {['All', 'Completed', 'Processing', 'Failed'].map(status => (
                        <button
                          key={status}
                          onClick={() => setFilterStatus(status)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                            filterStatus === status 
                              ? 'bg-[#240A6B] border-[#240A6B] text-white shadow-md shadow-[#240A6B]/20' 
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-700'
                          }`}
                        >
                          {status}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Category Filter — all supported formats */}
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Asset Type</label>
                    <div className="grid grid-cols-2 gap-2">
                      {([
                        { key: 'All',  icon: 'all_inclusive' },
                        { key: 'PDF',  icon: 'picture_as_pdf' },
                        { key: 'DOCX', icon: 'description' },
                        { key: 'PPTX', icon: 'slideshow' },
                        { key: 'XLSX', icon: 'table_chart' },
                        { key: 'CSV',  icon: 'table_rows' },
                        { key: 'TXT',  icon: 'article' },
                        { key: 'MD',   icon: 'article' },
                        { key: 'HTML', icon: 'html' },
                      ] as { key: string; icon: string }[]).map(({ key: cat, icon }) => {
                        const isSelected = filterCategory === cat;
                        return (
                          <button
                            key={cat}
                            onClick={() => setFilterCategory(cat)}
                            className={`px-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-all border ${
                              isSelected 
                                ? 'bg-indigo-50 border-indigo-200 text-[#240A6B] dark:bg-indigo-900/20 dark:border-indigo-800/50 dark:text-indigo-300 shadow-sm' 
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-700'
                            }`}
                            aria-pressed={isSelected}
                            aria-label={`Filter by ${cat}`}
                          >
                            <span className="flex items-center gap-2">
                              <span className={`material-symbols-outlined text-[16px] ${isSelected ? 'opacity-100' : 'opacity-50'}`}>
                                {icon}
                              </span>
                              {cat}
                            </span>
                            {isSelected && (
                              <span className="material-symbols-outlined text-[14px]">check</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          </div>
        </div>

        {error && <div className="px-4 sm:px-6 py-3 text-sm text-red-600 dark:text-red-400">{error}</div>}
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading files...</div>
        ) : (
          <>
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
                {pagedFiles.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 sm:px-6 py-8 text-center text-slate-500">
                      {searchQuery ? 'No files match your search.' : 'No files yet. Upload from the area above.'}
                    </td>
                  </tr>
                ) : (
                  pagedFiles.map((doc) => {
                    const desc = getFileDescriptor(doc.fileName);
                    return (
                    <tr key={doc.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-4 sm:px-6 py-4">
                        <div className="flex items-center gap-3 sm:gap-4">
                          <div className={`size-8 sm:size-10 rounded-xl flex items-center justify-center shrink-0 ${desc.colorClass.bg} ${desc.colorClass.text}`}>
                            <span className="material-symbols-outlined text-lg">{desc.icon}</span>
                          </div>
                          <div className="min-w-0">
                            <span
                              title={doc.fileName}
                              className="tbl-cell-primary dark:text-white truncate max-w-[140px] sm:max-w-[260px] block"
                            >
                              {/* BUG #33: Display name without extension; extension shown in Type column. */}
                              {/* The desc.label (e.g. "Word Doc") is removed here — it was redundantly
                                  displaying the file type inside the Name column while a dedicated Type
                                  column already shows it. */}
                              {doc.fileName.includes('.') ? doc.fileName.substring(0, doc.fileName.lastIndexOf('.')) : doc.fileName}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="hidden sm:table-cell px-4 sm:px-6 py-4">
                        <span className={`inline-flex items-center justify-center px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-black text-slate-600 dark:text-slate-300 uppercase tracking-widest border border-slate-200 dark:border-slate-700 shadow-sm ${desc.colorClass.text}`}>
                          {doc.fileName.includes('.') ? doc.fileName.split('.').pop()?.toUpperCase() : 'FILE'}
                        </span>
                      </td>
                      <td className="hidden md:table-cell px-4 sm:px-6 py-4">
                        <span className="tbl-cell-mono dark:text-slate-400">{formatSize(doc.size)}</span>
                      </td>
                      <td className="px-4 sm:px-6 py-4">
                        <span className="flex flex-col gap-1 items-start">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[8px] sm:text-[9px] font-black uppercase tracking-widest ${(doc.processingStatus === 2 || doc.processingStatus === 'Completed') ? 'bg-[#F0FDF4] text-[#16A34A] border border-green-100' : (doc.processingStatus === 3 || doc.processingStatus === 'Failed') ? 'bg-red-50 text-red-700 border border-red-100' : 'bg-amber-50 text-amber-700 border border-amber-100'}`}>
                            <span className={`w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full ${(doc.processingStatus === 2 || doc.processingStatus === 'Completed') ? 'bg-[#16A34A]' : (doc.processingStatus === 3 || doc.processingStatus === 'Failed') ? 'bg-red-500' : 'bg-amber-500'}`} />
                            {/* BUG #34: Status always shows the primary label only (e.g. "Completed").
                                The previous "· stored" suffix was confusing — it appeared as
                                "Completed · stored" and users read it as "Completed Stored".
                                Whether a file is indexed or only blob-stored is pipeline-internal
                                detail and must not appear in the user-facing status column. */}
                            {PROCESSING_STATUS_LABEL[doc.processingStatus]}
                          </span>
                          {(doc.processingStatus === 3 || doc.processingStatus === 'Failed') && doc.errorMessage && (
                            <span className="text-[10px] text-red-500/80 font-medium max-w-[200px] leading-tight break-words">{doc.errorMessage}</span>
                          )}
                        </span>
                      </td>
                      <td className="hidden lg:table-cell px-4 sm:px-6 py-4">
                        <span className="tbl-cell-muted dark:text-slate-500">{formatDate(doc.uploadedAt)}</span>
                      </td>
                      <td className="px-4 sm:px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {doc.processingStatus !== 0 && doc.processingStatus !== 'Pending' && (
                            <button
                              type="button"
                              title="Download"
                              aria-label="Download file"
                              disabled={downloadingFileId === doc.id}
                              onClick={async () => {
                                setDownloadingFileId(doc.id);
                                try {
                                  await downloadFile(doc.id, doc.fileName);
                                } catch {
                                  toast.show('Download failed. Please try again.', 'error');
                                } finally {
                                  setDownloadingFileId(null);
                                }
                              }}
                              className="p-1.5 sm:p-2 text-slate-400 hover:text-[#240A6B] hover:bg-[#F2EFFB] rounded-lg transition-all disabled:opacity-50"
                            >
                              <span className={`material-symbols-outlined text-[18px] sm:text-[20px] ${downloadingFileId === doc.id ? 'animate-spin' : ''}`}>
                                {downloadingFileId === doc.id ? 'refresh' : 'download'}
                              </span>
                            </button>
                          )}


                          <button type="button" onClick={() => handleDeleteClick(doc.id)} disabled={deletingId === doc.id} className="p-1.5 sm:p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all disabled:opacity-50" aria-label="Delete file">
                            <span className="material-symbols-outlined text-[18px] sm:text-[20px]">delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* BUG #31: Pagination Controls */}
          {totalPages > 0 && (
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {totalFilteredCount === 0 ? '0 files' : `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, totalFilteredCount)} of ${totalFilteredCount.toLocaleString()} files`}
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  title="First page"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-[#240A6B] hover:bg-[#F2EFFB] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                  <span className="material-symbols-outlined text-[18px]">first_page</span>
                </button>
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  title="Previous page"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-[#240A6B] hover:bg-[#F2EFFB] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                  <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                </button>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  {currentPage} / {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  title="Next page"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-[#240A6B] hover:bg-[#F2EFFB] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                  <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                </button>
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  title="Last page"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-[#240A6B] hover:bg-[#F2EFFB] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                  <span className="material-symbols-outlined text-[18px]">last_page</span>
                </button>
              </div>
            </div>
          )}
          </>
        )}
      </div>

      {deleteModalDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 w-full max-w-sm shadow-2xl border border-slate-100 dark:border-slate-800 transform transition-all flex flex-col items-center text-center">
            
            <div className="w-16 h-16 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center mb-5 ring-8 ring-red-50/50 dark:ring-red-900/10">
              <span className="material-symbols-outlined text-red-500 text-3xl">delete</span>
            </div>
            
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Delete Document?</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 px-2 w-full">
              Are you sure you want to permanently delete{' '}
              <strong className="text-slate-700 dark:text-slate-300 font-semibold break-all">{deleteModalDoc.fileName}</strong>
              ? This action cannot be undone.
            </p>

            <div className="flex items-center gap-3 w-full">
              <button 
                onClick={() => setDeleteModalDoc(null)}
                className="flex-1 px-4 py-3 rounded-2xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 transition-all active:scale-[0.98]"
                disabled={deletingId !== null}
              >
                Cancel
              </button>
              <button 
                onClick={confirmDeleteFile}
                disabled={deletingId !== null}
                className="flex-1 px-4 py-3 rounded-2xl font-bold text-white bg-red-500 hover:bg-red-600 hover:shadow-lg hover:shadow-red-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98]"
              >
                {deletingId !== null ? (
                  <span className="material-symbols-outlined text-lg animate-spin">refresh</span>
                ) : (
                  'Delete'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BUG #22: Document Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/80 backdrop-blur-sm transition-opacity">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-5xl h-[85vh] shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden transform transition-all">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-8 rounded-lg bg-[#F2EFFB] flex items-center justify-center text-[#240A6B] shrink-0">
                  <span className="material-symbols-outlined text-lg">{previewDoc.isImage ? 'image' : 'description'}</span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{previewDoc.fileName}</h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-all"
                  aria-label="Close preview"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-auto bg-slate-100/50 dark:bg-slate-950 flex items-center justify-center p-4 sm:p-8">
              {previewDoc.isImage ? (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.fileName}
                  className="max-w-full max-h-full object-contain rounded shadow-sm"
                />
              ) : (
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.fileName}
                  className="w-full h-full bg-white rounded shadow-sm border border-slate-200 dark:border-slate-800"
                />
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default DocumentManagement;
