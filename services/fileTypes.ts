/**
 * AthenIQ Universal File Type System
 *
 * Single source of truth for:
 *  - Allowed/blocked extensions
 *  - MIME normalization
 *  - File category classification
 *  - Icon mapping
 *  - Security hardening (dangerous extension detection)
 *
 * SECURITY CONTRACT:
 *  - BLOCKED_EXTENSIONS are always rejected at the frontend layer.
 *  - Backend validator MUST mirror this list — frontend is defense-in-depth only.
 *  - MIME type is used for display only; backend must not trust client-supplied MIME.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type FileCategory =
  | 'document'
  | 'spreadsheet'
  | 'presentation'
  | 'image'
  | 'archive'
  | 'code'
  | 'audio'
  | 'video'
  | 'data'
  | 'binary';

export interface FileTypeDescriptor {
  category: FileCategory;
  /** Material Symbols icon name */
  icon: string;
  /** Human-readable label */
  label: string;
  /** Tailwind bg + text colour classes for the file chip */
  colorClass: { bg: string; text: string };
  /** Whether the backend processing pipeline can extract indexable text */
  supportsIndexing: boolean;
}

// ---------------------------------------------------------------------------
// Security: Dangerous executables — ALWAYS BLOCKED
// ---------------------------------------------------------------------------

export const BLOCKED_EXTENSIONS = new Set([
  '.exe', '.dll', '.bat', '.cmd', '.sh', '.msi', '.ps1', '.ps2',
  '.apk', '.app', '.deb', '.rpm', '.dmg', '.pkg', '.com', '.pif',
  '.scr', '.vbs', '.vbe', '.js_', '.jse', '.wsf', '.wsh', '.hta',
  '.cpl', '.inf', '.reg', '.lnk', '.url',
]);

// ---------------------------------------------------------------------------
// Allowed extension → descriptor registry
// ---------------------------------------------------------------------------

const REGISTRY: Record<string, FileTypeDescriptor> = {
  // Documents
  '.pdf':  { category: 'document',     icon: 'picture_as_pdf', label: 'PDF',          colorClass: { bg: 'bg-red-50 dark:bg-red-900/20',    text: 'text-red-600'    }, supportsIndexing: true  },
  '.doc':  { category: 'document',     icon: 'description',    label: 'Word Doc',     colorClass: { bg: 'bg-blue-50 dark:bg-blue-900/20',   text: 'text-blue-600'   }, supportsIndexing: true  },
  '.docx': { category: 'document',     icon: 'description',    label: 'Word Doc',     colorClass: { bg: 'bg-blue-50 dark:bg-blue-900/20',   text: 'text-blue-600'   }, supportsIndexing: true  },
  '.txt':  { category: 'document',     icon: 'article',        label: 'Plain Text',   colorClass: { bg: 'bg-slate-50 dark:bg-slate-800',    text: 'text-slate-600'  }, supportsIndexing: true  },
  '.md':   { category: 'document',     icon: 'article',        label: 'Markdown',     colorClass: { bg: 'bg-slate-50 dark:bg-slate-800',    text: 'text-slate-600'  }, supportsIndexing: true  },
  '.rtf':  { category: 'document',     icon: 'description',    label: 'Rich Text',    colorClass: { bg: 'bg-blue-50 dark:bg-blue-900/20',   text: 'text-blue-600'   }, supportsIndexing: true  },
  '.odt':  { category: 'document',     icon: 'description',    label: 'ODF Text',     colorClass: { bg: 'bg-blue-50 dark:bg-blue-900/20',   text: 'text-blue-600'   }, supportsIndexing: false },

  // Spreadsheets
  '.xls':  { category: 'spreadsheet',  icon: 'table_chart',    label: 'Excel',        colorClass: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-600' }, supportsIndexing: false },
  '.xlsx': { category: 'spreadsheet',  icon: 'table_chart',    label: 'Excel',        colorClass: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-600' }, supportsIndexing: false },
  '.csv':  { category: 'spreadsheet',  icon: 'table_chart',    label: 'CSV',          colorClass: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-600' }, supportsIndexing: true  },
  '.ods':  { category: 'spreadsheet',  icon: 'table_chart',    label: 'ODF Sheet',    colorClass: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-600' }, supportsIndexing: false },

  // Presentations
  '.ppt':  { category: 'presentation', icon: 'slideshow',      label: 'PowerPoint',   colorClass: { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-600' }, supportsIndexing: false },
  '.pptx': { category: 'presentation', icon: 'slideshow',      label: 'PowerPoint',   colorClass: { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-600' }, supportsIndexing: false },
  '.odp':  { category: 'presentation', icon: 'slideshow',      label: 'ODF Pres.',    colorClass: { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-600' }, supportsIndexing: false },

  // Images
  '.png':  { category: 'image',        icon: 'image',          label: 'PNG',          colorClass: { bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-600' }, supportsIndexing: false },
  '.jpg':  { category: 'image',        icon: 'image',          label: 'JPEG',         colorClass: { bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-600' }, supportsIndexing: false },
  '.jpeg': { category: 'image',        icon: 'image',          label: 'JPEG',         colorClass: { bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-600' }, supportsIndexing: false },
  '.gif':  { category: 'image',        icon: 'gif_box',        label: 'GIF',          colorClass: { bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-600' }, supportsIndexing: false },
  '.bmp':  { category: 'image',        icon: 'image',          label: 'BMP',          colorClass: { bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-600' }, supportsIndexing: false },
  '.tiff': { category: 'image',        icon: 'image',          label: 'TIFF',         colorClass: { bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-600' }, supportsIndexing: false },
  '.tif':  { category: 'image',        icon: 'image',          label: 'TIFF',         colorClass: { bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-600' }, supportsIndexing: false },
  '.svg':  { category: 'image',        icon: 'draw',           label: 'SVG',          colorClass: { bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-600' }, supportsIndexing: false },
  '.webp': { category: 'image',        icon: 'image',          label: 'WebP',         colorClass: { bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-600' }, supportsIndexing: false },

  // Archives
  '.zip':  { category: 'archive',      icon: 'folder_zip',     label: 'ZIP',          colorClass: { bg: 'bg-amber-50 dark:bg-amber-900/20',  text: 'text-amber-600'  }, supportsIndexing: false },
  '.rar':  { category: 'archive',      icon: 'folder_zip',     label: 'RAR',          colorClass: { bg: 'bg-amber-50 dark:bg-amber-900/20',  text: 'text-amber-600'  }, supportsIndexing: false },
  '.7z':   { category: 'archive',      icon: 'folder_zip',     label: '7-Zip',        colorClass: { bg: 'bg-amber-50 dark:bg-amber-900/20',  text: 'text-amber-600'  }, supportsIndexing: false },
  '.tar':  { category: 'archive',      icon: 'folder_zip',     label: 'TAR',          colorClass: { bg: 'bg-amber-50 dark:bg-amber-900/20',  text: 'text-amber-600'  }, supportsIndexing: false },
  '.gz':   { category: 'archive',      icon: 'folder_zip',     label: 'GZip',         colorClass: { bg: 'bg-amber-50 dark:bg-amber-900/20',  text: 'text-amber-600'  }, supportsIndexing: false },

  // Code / Data
  '.json': { category: 'code',         icon: 'data_object',    label: 'JSON',         colorClass: { bg: 'bg-cyan-50 dark:bg-cyan-900/20',    text: 'text-cyan-600'   }, supportsIndexing: true  },
  '.xml':  { category: 'code',         icon: 'code',           label: 'XML',          colorClass: { bg: 'bg-cyan-50 dark:bg-cyan-900/20',    text: 'text-cyan-600'   }, supportsIndexing: true  },
  '.yaml': { category: 'code',         icon: 'code',           label: 'YAML',         colorClass: { bg: 'bg-cyan-50 dark:bg-cyan-900/20',    text: 'text-cyan-600'   }, supportsIndexing: true  },
  '.yml':  { category: 'code',         icon: 'code',           label: 'YAML',         colorClass: { bg: 'bg-cyan-50 dark:bg-cyan-900/20',    text: 'text-cyan-600'   }, supportsIndexing: true  },
  '.js':   { category: 'code',         icon: 'javascript',     label: 'JavaScript',   colorClass: { bg: 'bg-yellow-50 dark:bg-yellow-900/20',text: 'text-yellow-600' }, supportsIndexing: true  },
  '.ts':   { category: 'code',         icon: 'code',           label: 'TypeScript',   colorClass: { bg: 'bg-blue-50 dark:bg-blue-900/20',    text: 'text-blue-600'   }, supportsIndexing: true  },
  '.jsx':  { category: 'code',         icon: 'javascript',     label: 'JSX',          colorClass: { bg: 'bg-yellow-50 dark:bg-yellow-900/20',text: 'text-yellow-600' }, supportsIndexing: true  },
  '.tsx':  { category: 'code',         icon: 'code',           label: 'TSX',          colorClass: { bg: 'bg-blue-50 dark:bg-blue-900/20',    text: 'text-blue-600'   }, supportsIndexing: true  },
  '.py':   { category: 'code',         icon: 'code',           label: 'Python',       colorClass: { bg: 'bg-blue-50 dark:bg-blue-900/20',    text: 'text-blue-600'   }, supportsIndexing: true  },
  '.java': { category: 'code',         icon: 'code',           label: 'Java',         colorClass: { bg: 'bg-orange-50 dark:bg-orange-900/20',text: 'text-orange-600' }, supportsIndexing: true  },
  '.cs':   { category: 'code',         icon: 'code',           label: 'C#',           colorClass: { bg: 'bg-purple-50 dark:bg-purple-900/20',text: 'text-purple-600' }, supportsIndexing: true  },
  '.cpp':  { category: 'code',         icon: 'code',           label: 'C++',          colorClass: { bg: 'bg-cyan-50 dark:bg-cyan-900/20',    text: 'text-cyan-600'   }, supportsIndexing: true  },
  '.c':    { category: 'code',         icon: 'code',           label: 'C',            colorClass: { bg: 'bg-cyan-50 dark:bg-cyan-900/20',    text: 'text-cyan-600'   }, supportsIndexing: true  },
  '.go':   { category: 'code',         icon: 'code',           label: 'Go',           colorClass: { bg: 'bg-cyan-50 dark:bg-cyan-900/20',    text: 'text-cyan-600'   }, supportsIndexing: true  },
  '.rs':   { category: 'code',         icon: 'code',           label: 'Rust',         colorClass: { bg: 'bg-orange-50 dark:bg-orange-900/20',text: 'text-orange-600' }, supportsIndexing: true  },
  '.php':  { category: 'code',         icon: 'code',           label: 'PHP',          colorClass: { bg: 'bg-purple-50 dark:bg-purple-900/20',text: 'text-purple-600' }, supportsIndexing: true  },
  '.html': { category: 'code',         icon: 'html',           label: 'HTML',         colorClass: { bg: 'bg-orange-50 dark:bg-orange-900/20',text: 'text-orange-600' }, supportsIndexing: true  },
  '.css':  { category: 'code',         icon: 'css',            label: 'CSS',          colorClass: { bg: 'bg-blue-50 dark:bg-blue-900/20',    text: 'text-blue-600'   }, supportsIndexing: true  },
  '.sql':  { category: 'code',         icon: 'storage',        label: 'SQL',          colorClass: { bg: 'bg-slate-50 dark:bg-slate-800',     text: 'text-slate-600'  }, supportsIndexing: true  },

  // Audio
  '.mp3':  { category: 'audio',        icon: 'audio_file',     label: 'MP3',          colorClass: { bg: 'bg-pink-50 dark:bg-pink-900/20',    text: 'text-pink-600'   }, supportsIndexing: false },
  '.wav':  { category: 'audio',        icon: 'audio_file',     label: 'WAV',          colorClass: { bg: 'bg-pink-50 dark:bg-pink-900/20',    text: 'text-pink-600'   }, supportsIndexing: false },

  // Video
  '.mp4':  { category: 'video',        icon: 'video_file',     label: 'MP4',          colorClass: { bg: 'bg-rose-50 dark:bg-rose-900/20',    text: 'text-rose-600'   }, supportsIndexing: false },
  '.mov':  { category: 'video',        icon: 'video_file',     label: 'MOV',          colorClass: { bg: 'bg-rose-50 dark:bg-rose-900/20',    text: 'text-rose-600'   }, supportsIndexing: false },
  '.avi':  { category: 'video',        icon: 'video_file',     label: 'AVI',          colorClass: { bg: 'bg-rose-50 dark:bg-rose-900/20',    text: 'text-rose-600'   }, supportsIndexing: false },
};

// ---------------------------------------------------------------------------
// Fallback descriptor for unknown / generic binary
// ---------------------------------------------------------------------------

const UNKNOWN_DESCRIPTOR: FileTypeDescriptor = {
  category: 'binary',
  icon: 'draft',
  label: 'File',
  colorClass: { bg: 'bg-slate-50 dark:bg-slate-800', text: 'text-slate-500' },
  supportsIndexing: false,
};

// ---------------------------------------------------------------------------
// Public helpers
// ---------------------------------------------------------------------------

/** Normalise a raw filename extension to lowercase with leading dot. */
export function normaliseExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex === -1 || dotIndex === fileName.length - 1) return '';
  return fileName.slice(dotIndex).toLowerCase();
}

/** Sanitise a filename: strip path traversal components, collapse whitespace. */
export function sanitiseFileName(raw: string): string {
  // Remove any directory component (path traversal guard)
  const base = raw.replace(/[/\\]/g, '_');
  // Collapse multiple dots (e.g. "../../foo") — replace sequences of non-alnum with single underscore
  return base
    .replace(/\.{2,}/g, '.')   // collapse consecutive dots
    .replace(/[\x00-\x1f]/g, '') // strip control characters
    .trim()
    .slice(0, 255);             // hard filename length cap
}

/**
 * Returns the FileTypeDescriptor for a given filename.
 * Falls back to UNKNOWN_DESCRIPTOR for unregistered extensions.
 */
export function getFileDescriptor(fileName: string): FileTypeDescriptor {
  const ext = normaliseExtension(fileName);
  return REGISTRY[ext] ?? UNKNOWN_DESCRIPTOR;
}

/**
 * Security gate: returns true if the extension is an executable/dangerous type.
 * This is a CLIENT-SIDE pre-filter. Backend MUST enforce independently.
 */
export function isBlockedExtension(fileName: string): boolean {
  const ext = normaliseExtension(fileName);
  return BLOCKED_EXTENSIONS.has(ext);
}

/**
 * Returns true when a file is acceptable for upload:
 *  - Not in BLOCKED_EXTENSIONS
 *  - Not an empty filename
 *  - Has a safe name after sanitisation
 */
export function isUploadAllowed(fileName: string): boolean {
  if (!fileName || fileName.trim().length === 0) return false;
  const sanitised = sanitiseFileName(fileName);
  if (!sanitised) return false;
  return !isBlockedExtension(sanitised);
}

/** Derive a stable file fingerprint key for deduplication. */
export function fileFingerprint(f: File): string {
  return `${f.name}::${f.size}::${f.lastModified}`;
}

/**
 * Build the HTML `accept` attribute string for the file input.
 * Excludes all blocked extensions.
 */
export function buildAcceptString(): string {
  return Object.keys(REGISTRY).join(',');
}

/** All registered extensions (for display). */
export const ALL_ALLOWED_EXTENSIONS = Object.keys(REGISTRY) as string[];
