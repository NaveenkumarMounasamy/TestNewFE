/**
 * AthenIQ File Type System — INDEXED-ONLY POLICY
 *
 * Only file types that are FULLY extracted, embedded, and searchable
 * in Azure AI Search are permitted. Store-only types (images, archives,
 * legacy OLE binaries) are intentionally excluded — they produce no
 * RAG-retrievable content and must not appear in the UI or be uploadable.
 *
 * Extraction capabilities (as-built):
 *   .pdf          → PdfPig text extraction + GPT-4o Vision for embedded images
 *   .docx         → DocumentFormat.OpenXml (Word 2007+)
 *   .pptx         → DocumentFormat.OpenXml (PowerPoint 2007+)
 *   .xlsx         → DocumentFormat.OpenXml (Excel 2007+)
 *   .txt / .md    → StreamReader UTF-8
 *   .csv          → StreamReader UTF-8 (tabular text)
 *   .html / .htm  → StreamReader UTF-8
 *
 * REMOVED (not indexed — not shown in UI, not uploadable):
 *   .doc / .ppt / .xls  → Legacy OLE binary — no reliable extractor
 *   .png / .jpg / .jpeg → Raster image — no standalone OCR pipeline
 *   .zip                → Archive — no content extraction
 */

export type FileCategory =
  | 'document'
  | 'spreadsheet'
  | 'presentation'
  | 'text'
  | 'web';

export interface FileTypeDescriptor {
  category: FileCategory;
  /** Material Symbols icon name */
  icon: string;
  /** Human-readable label */
  label: string;
  /** Tailwind bg + text colour classes for the file chip */
  colorClass: { bg: string; text: string };
  /**
   * Always true — only indexed types are in the REGISTRY.
   * Kept for backward compat with any code that reads this field.
   */
  supportsIndexing: true;
}

// ---------------------------------------------------------------------------
// Security: Dangerous executables — ALWAYS BLOCKED
// Must stay in sync with backend FileTypePolicy.BlockedExtensions
// ---------------------------------------------------------------------------

export const BLOCKED_EXTENSIONS = new Set([
  '.exe', '.dll', '.bat', '.cmd', '.sh', '.msi', '.ps1', '.ps2',
  '.apk', '.app', '.deb', '.rpm', '.dmg', '.pkg', '.com', '.pif',
  '.scr', '.vbs', '.vbe', '.js_', '.jse', '.wsf', '.wsh', '.hta',
  '.cpl', '.inf', '.reg', '.lnk', '.url',
]);

// ---------------------------------------------------------------------------
// Indexed-only extension registry
// Every entry here IS fully extracted, embedded, and retrievable in RAG.
// ---------------------------------------------------------------------------

const REGISTRY: Record<string, FileTypeDescriptor> = {
  // ── Documents ──────────────────────────────────────────────────────────────
  '.pdf':  { category: 'document',      icon: 'picture_as_pdf', label: 'PDF',        colorClass: { bg: 'bg-red-50 dark:bg-red-900/20',      text: 'text-red-600'     }, supportsIndexing: true },
  '.docx': { category: 'document',      icon: 'description',    label: 'Word',       colorClass: { bg: 'bg-blue-50 dark:bg-blue-900/20',     text: 'text-blue-600'    }, supportsIndexing: true },

  // ── Presentations ──────────────────────────────────────────────────────────
  '.pptx': { category: 'presentation',  icon: 'slideshow',      label: 'PowerPoint', colorClass: { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-600'  }, supportsIndexing: true },

  // ── Spreadsheets ───────────────────────────────────────────────────────────
  '.xlsx': { category: 'spreadsheet',   icon: 'table_chart',    label: 'Excel',      colorClass: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-600' }, supportsIndexing: true },
  '.csv':  { category: 'spreadsheet',   icon: 'table_chart',    label: 'CSV',        colorClass: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-600' }, supportsIndexing: true },

  // ── Plain Text & Markup ────────────────────────────────────────────────────
  '.txt':  { category: 'text',          icon: 'article',        label: 'Plain Text', colorClass: { bg: 'bg-slate-50 dark:bg-slate-800',      text: 'text-slate-600'   }, supportsIndexing: true },
  '.md':   { category: 'text',          icon: 'article',        label: 'Markdown',   colorClass: { bg: 'bg-slate-50 dark:bg-slate-800',      text: 'text-slate-500'   }, supportsIndexing: true },

  // ── Web ────────────────────────────────────────────────────────────────────
  '.html': { category: 'web',           icon: 'html',           label: 'HTML',       colorClass: { bg: 'bg-amber-50 dark:bg-amber-900/20',   text: 'text-amber-600'   }, supportsIndexing: true },
  '.htm':  { category: 'web',           icon: 'html',           label: 'HTML',       colorClass: { bg: 'bg-amber-50 dark:bg-amber-900/20',   text: 'text-amber-600'   }, supportsIndexing: true },
};

// ---------------------------------------------------------------------------
// Fallback descriptor for unknown / not-in-registry extensions
// (Used only for display of pre-existing files; upload is blocked)
// ---------------------------------------------------------------------------

const UNKNOWN_DESCRIPTOR: FileTypeDescriptor = {
  category: 'document',
  icon: 'draft',
  label: 'File',
  colorClass: { bg: 'bg-slate-50 dark:bg-slate-800', text: 'text-slate-500' },
  supportsIndexing: true,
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
  const base = raw.replace(/[/\\]/g, '_');
  return base
    .replace(/\.{2,}/g, '.')
    .replace(/[\x00-\x1f]/g, '')
    .trim()
    .slice(0, 255);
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
 * Client-side pre-filter. Backend MUST enforce independently.
 */
export function isBlockedExtension(fileName: string): boolean {
  const ext = normaliseExtension(fileName);
  return BLOCKED_EXTENSIONS.has(ext);
}

/**
 * Returns true when a file is acceptable for upload:
 *  - Must be explicitly defined in the indexed-only REGISTRY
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
 * Only indexed-only extensions are included.
 */
export function buildAcceptString(): string {
  return Object.keys(REGISTRY).join(',');
}

/** All registered (indexed) extensions — for display and validation. */
export const ALL_ALLOWED_EXTENSIONS = Object.keys(REGISTRY) as string[];

/** Grouped for the upload UI info panel. */
export const FORMAT_GROUPS: { label: string; exts: string[] }[] = [
  { label: 'Documents',      exts: ['.pdf', '.docx'] },
  { label: 'Presentations',  exts: ['.pptx'] },
  { label: 'Spreadsheets',   exts: ['.xlsx', '.csv'] },
  { label: 'Text & Markup',  exts: ['.txt', '.md', '.html', '.htm'] },
];
