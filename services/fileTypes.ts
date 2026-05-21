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

  // Spreadsheets
  '.xlsx': { category: 'spreadsheet',  icon: 'table_chart',    label: 'Excel',        colorClass: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-600' }, supportsIndexing: false },
  '.csv':  { category: 'spreadsheet',  icon: 'table_chart',    label: 'CSV',          colorClass: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-600' }, supportsIndexing: true  },

  // Presentations
  '.ppt':  { category: 'presentation', icon: 'slideshow',      label: 'PowerPoint',   colorClass: { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-600' }, supportsIndexing: false },
  '.pptx': { category: 'presentation', icon: 'slideshow',      label: 'PowerPoint',   colorClass: { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-600' }, supportsIndexing: false },

  // Images
  '.png':  { category: 'image',        icon: 'image',          label: 'PNG',          colorClass: { bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-600' }, supportsIndexing: false },
  '.jpg':  { category: 'image',        icon: 'image',          label: 'JPEG',         colorClass: { bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-600' }, supportsIndexing: false },
  '.jpeg': { category: 'image',        icon: 'image',          label: 'JPEG',         colorClass: { bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-600' }, supportsIndexing: false },

  // Archives
  '.zip':  { category: 'archive',      icon: 'folder_zip',     label: 'ZIP',          colorClass: { bg: 'bg-amber-50 dark:bg-amber-900/20',  text: 'text-amber-600'  }, supportsIndexing: false },

  // Code / Data
  '.html': { category: 'code',         icon: 'html',           label: 'HTML',         colorClass: { bg: 'bg-orange-50 dark:bg-orange-900/20',text: 'text-orange-600' }, supportsIndexing: true  },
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
 *  - Must be explicitly defined in REGISTRY
 *  - Not an empty filename
 *  - Has a safe name after sanitisation
 */
export function isUploadAllowed(fileName: string): boolean {
  if (!fileName || fileName.trim().length === 0) return false;
  const sanitised = sanitiseFileName(fileName);
  if (!sanitised) return false;
  
  const ext = normaliseExtension(sanitised);
  return ext in REGISTRY;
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
