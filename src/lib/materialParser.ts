import { parse, type HTMLElement } from 'node-html-parser';
import { cleanText, extractCmidFromUrl, sanitizeSceleUrl } from './moodleParser';

export type MaterialSourceType = 'resource' | 'folder_pdf' | 'direct_pdf';

export interface CourseMaterialCandidate {
  /** Stable dedup key: `${courseId}:res:${cmid}` or `${courseId}:url:${normalizedPath}` */
  key: string;
  courseId: string;
  title: string;
  suggestedFilename: string;
  sectionName: string;
  url: string;
  sourceType: MaterialSourceType;
  /** True when we already know it's a PDF from URL extension or PDF icon */
  isCertainPdf: boolean;
}

export interface CourseFolderLink {
  id: string;
  title: string;
  sectionName: string;
  url: string;
}

export interface ParsedCourseMaterials {
  candidates: CourseMaterialCandidate[];
  folders: CourseFolderLink[];
}

const NON_PDF_ICON_PATTERNS = [
  '/f/powerpoint',
  '/f/document',
  '/f/spreadsheet',
  '/f/archive',
  '/f/video',
  '/f/audio',
  '/f/sourcecode',
  '/f/text',
  '/f/image',
  '/f/jpeg',
  '/f/png',
  '/f/gif',
  '/f/mp3',
  '/f/mpeg',
  '/f/avi',
  '/f/writer',
  '/f/calc',
  '/f/impress',
  '/f/html',
  '/f/markup',
];

const PDF_ICON_PATTERNS = ['/f/pdf', 'pdf-24', 'pdf-32', 'pdf.svg', 'pdf.png'];
const WINDOWS_RESERVED_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

function avoidReservedName(name: string, fallback: string): string {
  if (!name || name === '.' || name === '..') return fallback;
  return WINDOWS_RESERVED_RE.test(name) ? `_${name}` : name;
}

/**
 * Strips Windows/macOS illegal path characters, collapses whitespace,
 * removes trailing dots/spaces, guards Windows reserved names, and caps length.
 */
export function sanitizeFolderName(raw: string, fallback = 'General'): string {
  const cleaned = cleanText(raw)
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/g, '')
    .trim();

  const capped = cleaned.slice(0, 80).replace(/[. ]+$/g, '').trim();
  return avoidReservedName(capped, fallback);
}

/**
 * Produces a safe `.pdf` filename for local disk storage.
 */
export function sanitizeFilename(raw: string, fallback = 'material'): string {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // keep raw if malformed percent-encoding
  }

  const base = cleanText(decoded)
    .replace(/\.pdf$/i, '')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/g, '')
    .trim();

  const capped = (base || fallback).slice(0, 120).replace(/[. ]+$/g, '').trim();
  const safeBase = avoidReservedName(capped, fallback);
  return `${safeBase}.pdf`;
}

function isPdfUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.pathname.toLowerCase().endsWith('.pdf');
  } catch {
    return false;
  }
}

function filenameFromUrl(url: string, fallbackTitle: string): string {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    if (last && last.toLowerCase().endsWith('.pdf')) {
      return sanitizeFilename(last, fallbackTitle);
    }
  } catch {
    // fallback below
  }
  return sanitizeFilename(fallbackTitle);
}

function normalizedUrlKey(courseId: string, url: string): string {
  try {
    const parsed = new URL(url);
    return `${courseId}:url:${parsed.pathname.toLowerCase()}`;
  } catch {
    return `${courseId}:url:${url.toLowerCase()}`;
  }
}

function cleanResourceLabel(raw: string): string {
  return cleanText(raw)
    .replace(/\s+(File|Berkas|Folder|Direktori|PDF document|Dokumen PDF)$/i, '')
    .trim();
}

function inspectResourceIcon(activityEl: HTMLElement | null): 'pdf' | 'non_pdf' | 'unknown' {
  if (!activityEl) return 'unknown';
  const imgs = activityEl.querySelectorAll('img');
  for (const img of imgs) {
    const src = (img.getAttribute('src') ?? '').toLowerCase();
    const alt = (img.getAttribute('alt') ?? '').toLowerCase();
    if (PDF_ICON_PATTERNS.some((p) => src.includes(p)) || alt.includes('pdf')) {
      return 'pdf';
    }
    if (NON_PDF_ICON_PATTERNS.some((p) => src.includes(p))) {
      return 'non_pdf';
    }
  }
  return 'unknown';
}

function extractSectionName(sectionEl: HTMLElement, index: number): string {
  const heading =
    cleanText(sectionEl.querySelector('.sectionname')?.textContent) ||
    cleanText(sectionEl.querySelector('h3, h2')?.textContent) ||
    cleanText(sectionEl.getAttribute('aria-label'));

  if (heading) return heading;
  return index === 0 ? 'General' : `Section ${index}`;
}

/**
 * Plain-text-only parser for `/course/view.php?id=<courseId>`.
 * Extracts:
 * - `mod/resource` PDF candidates (skipping clearly non-PDF file icons like pptx/docx/zip)
 * - `mod/folder` links to be expanded politely
 * - direct `pluginfile.php/.../*.pdf` links embedded in section summaries
 */
export function parseCourseMaterialsHtml(
  html: string,
  courseId: string
): ParsedCourseMaterials {
  const root = parse(html);
  const candidates: CourseMaterialCandidate[] = [];
  const folders: CourseFolderLink[] = [];
  const seenKeys = new Set<string>();
  const seenFolders = new Set<string>();

  const sectionNodes = root.querySelectorAll(
    'li.section.main, li.section[id^="section-"], [data-region="section"]'
  );
  const containers: { el: HTMLElement; sectionName: string }[] =
    sectionNodes.length > 0
      ? sectionNodes.map((el, idx) => ({ el, sectionName: extractSectionName(el, idx) }))
      : [{ el: root, sectionName: 'General' }];

  for (const { el: container, sectionName } of containers) {
    const links = container.querySelectorAll('a[href]');

    for (const link of links) {
      const safeUrl = sanitizeSceleUrl(link.getAttribute('href'));
      if (!safeUrl) continue;

      // 1. mod/resource
      if (safeUrl.includes('/mod/resource/view.php')) {
        const cmid = extractCmidFromUrl(safeUrl);
        if (!cmid) continue;

        const key = `${courseId}:res:${cmid}`;
        if (seenKeys.has(key)) continue;

        const activityNode =
          link.closest('li.activity') ?? link.closest('.activity-item') ?? link.parentNode;
        const iconHint = inspectResourceIcon(activityNode as HTMLElement | null);
        if (iconHint === 'non_pdf') continue;

        const title = cleanResourceLabel(link.textContent) || `Resource #${cmid}`;
        seenKeys.add(key);
        candidates.push({
          key,
          courseId,
          title,
          suggestedFilename: sanitizeFilename(title, `resource-${cmid}`),
          sectionName,
          url: safeUrl,
          sourceType: 'resource',
          isCertainPdf: iconHint === 'pdf' || title.toLowerCase().endsWith('.pdf'),
        });
        continue;
      }

      // 2. mod/folder
      if (safeUrl.includes('/mod/folder/view.php')) {
        const cmid = extractCmidFromUrl(safeUrl);
        if (!cmid || seenFolders.has(cmid)) continue;
        seenFolders.add(cmid);
        folders.push({
          id: cmid,
          title: cleanResourceLabel(link.textContent) || `Folder #${cmid}`,
          sectionName,
          url: safeUrl,
        });
        continue;
      }

      // 3. Direct pluginfile.php PDF link
      if (safeUrl.includes('/pluginfile.php/') && isPdfUrl(safeUrl)) {
        const key = normalizedUrlKey(courseId, safeUrl);
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        const linkLabel = cleanResourceLabel(link.textContent);
        const suggestedFilename = filenameFromUrl(safeUrl, linkLabel || 'material');
        const title = linkLabel || suggestedFilename.replace(/\.pdf$/i, '');

        candidates.push({
          key,
          courseId,
          title,
          suggestedFilename,
          sectionName,
          url: safeUrl,
          sourceType: 'direct_pdf',
          isCertainPdf: true,
        });
      }
    }
  }

  return { candidates, folders };
}

/**
 * Extracts all `pluginfile.php/.../*.pdf` links inside a `/mod/folder/view.php?id=...` page.
 */
export function parseFolderPagePdfsHtml(
  html: string,
  courseId: string,
  sectionName: string,
  folderTitle: string
): CourseMaterialCandidate[] {
  const root = parse(html);
  const links = root.querySelectorAll('a[href*="pluginfile.php"]');
  const results: CourseMaterialCandidate[] = [];
  const seenKeys = new Set<string>();

  for (const link of links) {
    const safeUrl = sanitizeSceleUrl(link.getAttribute('href'));
    if (!safeUrl || !isPdfUrl(safeUrl)) continue;

    const key = normalizedUrlKey(courseId, safeUrl);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const linkLabel = cleanResourceLabel(link.textContent);
    const suggestedFilename = filenameFromUrl(safeUrl, linkLabel || folderTitle);
    const title = linkLabel || suggestedFilename.replace(/\.pdf$/i, '');

    results.push({
      key,
      courseId,
      title,
      suggestedFilename,
      sectionName: sectionName || folderTitle || 'General',
      url: safeUrl,
      sourceType: 'folder_pdf',
      isCertainPdf: true,
    });
  }

  return results;
}

/**
 * Extracts the underlying `pluginfile.php/.../*.pdf` URL when Moodle wraps
 * a `mod/resource` PDF inside an HTML viewer page (`<object>`, `<iframe>`, or `<a>`).
 */
export function extractEmbeddedPdfUrl(html: string): string | null {
  const root = parse(html);

  const objectEl = root.querySelector('object[data*="pluginfile.php"]');
  if (objectEl) {
    const safe = sanitizeSceleUrl(objectEl.getAttribute('data'));
    if (safe && isPdfUrl(safe)) return safe;
  }

  const iframeEl = root.querySelector('iframe[src*="pluginfile.php"]');
  if (iframeEl) {
    const safe = sanitizeSceleUrl(iframeEl.getAttribute('src'));
    if (safe && isPdfUrl(safe)) return safe;
  }

  const resourceLinks = root.querySelectorAll(
    '.resourceworkaround a[href*="pluginfile.php"], #region-main a[href*="pluginfile.php"], a[href*="pluginfile.php"]'
  );
  for (const link of resourceLinks) {
    const safe = sanitizeSceleUrl(link.getAttribute('href'));
    if (safe && isPdfUrl(safe)) return safe;
  }

  return null;
}

/**
 * Extracts a filename from an HTTP `Content-Disposition` header if present.
 */
export function extractFilenameFromContentDisposition(header: string | null): string | null {
  if (!header) return null;

  const utf8Match = header.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }

  const quotedMatch = header.match(/filename\s*=\s*"([^"]+)"/i);
  if (quotedMatch?.[1]) {
    return quotedMatch[1].trim();
  }

  const plainMatch = header.match(/filename\s*=\s*([^;]+)/i);
  if (plainMatch?.[1]) {
    return plainMatch[1].trim();
  }

  return null;
}
