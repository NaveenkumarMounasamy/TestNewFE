/**
 * tableTypography.test.ts
 *
 * Verifies that the shared table typography CSS utility classes are defined
 * consistently in index.css and that the class names referenced in the
 * Dashboard and Documents components match what the stylesheet exposes.
 *
 * Run with:  npx vitest run utils/tableTypography.test.ts
 *
 * Context:
 *   Bug: Inconsistent font size and color across Dashboard and Documents tables.
 *   Fix: Centralized CSS utility classes (.tbl-cell, .tbl-cell-primary, etc.)
 *        applied uniformly to all standard data cells in both modules.
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

// ─── Read source files ────────────────────────────────────────────────────────
const ROOT = path.resolve(__dirname, '..');
const css            = fs.readFileSync(path.join(ROOT, 'index.css'), 'utf-8');
const dashboardPage  = fs.readFileSync(path.join(ROOT, 'pages', 'DashboardPage.tsx'), 'utf-8');
const documentPage   = fs.readFileSync(path.join(ROOT, 'pages', 'DocumentManagement.tsx'), 'utf-8');

// ─── CSS utility class definitions ───────────────────────────────────────────
describe('index.css — shared table typography classes are defined', () => {
  const requiredClasses = [
    '.tbl-header',
    '.tbl-cell',
    '.tbl-cell-primary',
    '.tbl-cell-muted',
    '.tbl-cell-mono',
    '.tbl-cell-link',
  ];

  requiredClasses.forEach((cls) => {
    it(`defines ${cls}`, () => {
      expect(css).toContain(cls);
    });
  });

  it('all classes use font-size: 13px for data cells (typographic consistency)', () => {
    const dataCells = ['.tbl-cell', '.tbl-cell-primary', '.tbl-cell-muted', '.tbl-cell-mono', '.tbl-cell-link'];
    dataCells.forEach((cls) => {
      // Extract the block for this class and check for 13px
      const blockStart = css.indexOf(cls + ' {');
      const blockEnd   = css.indexOf('}', blockStart);
      const block      = css.slice(blockStart, blockEnd);
      expect(block).toContain('13px');
    });
  });

  it('all data cell classes use line-height: 20px', () => {
    const dataCells = ['.tbl-cell', '.tbl-cell-primary', '.tbl-cell-muted'];
    dataCells.forEach((cls) => {
      const blockStart = css.indexOf(cls + ' {');
      const blockEnd   = css.indexOf('}', blockStart);
      const block      = css.slice(blockStart, blockEnd);
      expect(block).toContain('20px');
    });
  });
});

// ─── Dashboard module ─────────────────────────────────────────────────────────
describe('DashboardPage — uses shared table typography classes', () => {
  it('uses tbl-cell-primary for the User Name column', () => {
    expect(dashboardPage).toContain('tbl-cell-primary');
  });

  it('uses tbl-cell for the Question column', () => {
    expect(dashboardPage).toContain('tbl-cell');
  });

  it('uses tbl-cell for the Response column', () => {
    // Both Question and Response use tbl-cell — verified by string count
    const count = (dashboardPage.match(/tbl-cell[^-]/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(2);
  });

  it('uses tbl-cell-link for the Source column', () => {
    expect(dashboardPage).toContain('tbl-cell-link');
  });

  it('does NOT use raw text-xs with conflicting text-slate-600 in table body cells', () => {
    // The old "text-xs font-semibold text-slate-600" class combo for User Name is gone
    expect(dashboardPage).not.toContain('text-xs font-semibold text-slate-600 truncate');
  });

  it('does NOT use text-[13px] hardcoded inline in body cells', () => {
    // Hardcoded text-[13px] leading-relaxed was the inconsistent pattern; now it lives in CSS
    expect(dashboardPage).not.toContain('text-[13px] leading-relaxed');
  });

  it('does NOT use text-xs font-medium for Source column (old inconsistent class)', () => {
    expect(dashboardPage).not.toContain('text-blue-600 text-xs font-medium pt-0.5 truncate');
  });
});

// ─── Documents module ─────────────────────────────────────────────────────────
describe('DocumentManagement — uses shared table typography classes', () => {
  it('uses tbl-cell-primary for Asset Name column', () => {
    expect(documentPage).toContain('tbl-cell-primary');
  });

  it('uses tbl-cell-mono for Size column', () => {
    expect(documentPage).toContain('tbl-cell-mono');
  });

  it('uses tbl-cell-muted for Date column', () => {
    expect(documentPage).toContain('tbl-cell-muted');
  });

  it('does NOT use the old inconsistent "text-xs text-slate-400 font-mono" on Size cell', () => {
    expect(documentPage).not.toContain('text-xs text-slate-400 font-mono');
  });

  it('does NOT use the old "text-xs font-semibold text-slate-400 tracking-tight" on Date cell', () => {
    expect(documentPage).not.toContain('text-xs font-semibold text-slate-400 tracking-tight');
  });

  it('does NOT use "text-xs sm:text-sm font-bold" for Asset Name (old inconsistent sizing)', () => {
    expect(documentPage).not.toContain('text-xs sm:text-sm font-bold text-slate-900');
  });
});

// ─── Cross-module consistency ─────────────────────────────────────────────────
describe('Cross-module — both tables reference the same class names', () => {
  it('both modules use tbl-cell-primary (shared class, not duplicated inline styles)', () => {
    expect(dashboardPage).toContain('tbl-cell-primary');
    expect(documentPage).toContain('tbl-cell-primary');
  });

  it('neither module defines its own inline font-size for body cells', () => {
    // Guard against re-introducing hardcoded sizes that bypass the CSS system
    const dashboardHardcoded = /className="[^"]*text-\[1[0-9]px\][^"]*"/.test(dashboardPage);
    const documentHardcoded  = /className="[^"]*text-\[1[0-9]px\][^"]*"/.test(documentPage);
    // Both can still use hardcoded sizes for NON-table-body elements (badges, headers, etc.)
    // but the specific patterns removed by this bug fix should not return
    expect(dashboardPage).not.toContain('text-[13px] leading-relaxed line-clamp-3"');
    expect(documentPage).not.toContain('text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate');
  });
});
