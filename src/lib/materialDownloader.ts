import { isAuthRequiredResponse, SCELE_ORIGIN, sanitizeSceleUrl } from './moodleParser';
import {
  extractEmbeddedPdfUrl,
  extractFilenameFromContentDisposition,
  parseCourseMaterialsHtml,
  parseFolderPagePdfsHtml,
  sanitizeFilename,
  type CourseMaterialCandidate,
} from './materialParser';
import { writePdfToFolder } from './folderHandles';
import type { DownloadedMaterialRecord } from '../types/assignment';

const POLITE_DELAY_MS = 300;
const FOLDER_BATCH_SIZE = 2;
const MAX_PDF_BYTES = 100 * 1024 * 1024; // 100 MB safety cap

async function isValidPdfBlob(blob: Blob): Promise<boolean> {
  if (blob.size < 5 || blob.size > MAX_PDF_BYTES) return false;
  const header = await blob.slice(0, 5).text();
  return header === '%PDF-';
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const id = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(id);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export interface ScanCourseResult {
  status: 'ok' | 'auth_required' | 'error';
  candidates: CourseMaterialCandidate[];
  errorMessage?: string;
}

/**
 * On-demand, polite scanner for a single SCELE course.
 * Fetches `/course/view.php?id=<courseId>` and expands any `mod/folder` pages
 * in small batches (concurrency 2, 300ms delay).
 */
export async function scanCoursePdfs(
  courseId: string,
  options: {
    onProgress?: (message: string) => void;
    signal?: AbortSignal;
  } = {}
): Promise<ScanCourseResult> {
  const { onProgress, signal } = options;

  try {
    onProgress?.('Scanning course page...');
    const courseUrl = `${SCELE_ORIGIN}/course/view.php?id=${encodeURIComponent(courseId)}`;
    const res = await fetch(courseUrl, {
      credentials: 'include',
      redirect: 'follow',
      signal,
    });

    const html = await res.text();
    if (isAuthRequiredResponse(res.url, html)) {
      return { status: 'auth_required', candidates: [] };
    }
    if (!res.ok) {
      return {
        status: 'error',
        candidates: [],
        errorMessage: `SCELE returned HTTP ${res.status}`,
      };
    }

    const parsed = parseCourseMaterialsHtml(html, courseId);
    const byKey = new Map<string, CourseMaterialCandidate>();
    for (const c of parsed.candidates) {
      byKey.set(c.key, c);
    }

    // Politely expand mod/folder pages in batches of 2
    if (parsed.folders.length > 0) {
      for (let i = 0; i < parsed.folders.length; i += FOLDER_BATCH_SIZE) {
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        const batch = parsed.folders.slice(i, i + FOLDER_BATCH_SIZE);
        onProgress?.(
          `Checking folders (${Math.min(i + batch.length, parsed.folders.length)}/${parsed.folders.length})...`
        );

        await Promise.all(
          batch.map(async (folder) => {
            try {
              const fRes = await fetch(folder.url, {
                credentials: 'include',
                redirect: 'follow',
                signal,
              });
              if (!fRes.ok) return;
              const fHtml = await fRes.text();
              if (isAuthRequiredResponse(fRes.url, fHtml)) return;
              const folderPdfs = parseFolderPagePdfsHtml(
                fHtml,
                courseId,
                folder.sectionName,
                folder.title
              );
              for (const pdf of folderPdfs) {
                if (!byKey.has(pdf.key)) {
                  byKey.set(pdf.key, pdf);
                }
              }
            } catch {
              // ignore individual folder failure
            }
          })
        );

        if (i + FOLDER_BATCH_SIZE < parsed.folders.length) {
          await sleep(POLITE_DELAY_MS, signal);
        }
      }
    }

    return {
      status: 'ok',
      candidates: Array.from(byKey.values()),
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { status: 'error', candidates: [], errorMessage: 'Scan cancelled' };
    }
    return {
      status: 'error',
      candidates: [],
      errorMessage: err instanceof Error ? err.message : 'Failed to scan course',
    };
  }
}

export type ItemDownloadStatus =
  | 'pending'
  | 'downloading'
  | 'saved'
  | 'skipped_not_pdf'
  | 'error';

export interface ItemDownloadOutcome {
  key: string;
  status: ItemDownloadStatus;
  filename?: string;
  error?: string;
  record?: DownloadedMaterialRecord;
}

function isPdfResponse(res: Response): boolean {
  const ct = (res.headers.get('content-type') ?? '').toLowerCase();
  if (ct.includes('application/pdf')) return true;
  try {
    const u = new URL(res.url);
    if (u.pathname.toLowerCase().endsWith('.pdf') && !ct.includes('text/html')) {
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

function resolveBestFilename(res: Response, fallbackFilename: string): string {
  const cdName = extractFilenameFromContentDisposition(
    res.headers.get('content-disposition')
  );
  if (cdName && cdName.toLowerCase().endsWith('.pdf')) {
    return sanitizeFilename(cdName);
  }
  try {
    const parsed = new URL(res.url);
    const last = parsed.pathname.split('/').filter(Boolean).pop();
    if (last && last.toLowerCase().endsWith('.pdf')) {
      return sanitizeFilename(last);
    }
  } catch {
    // ignore
  }
  return sanitizeFilename(fallbackFilename);
}

async function fetchPdfBlob(
  item: CourseMaterialCandidate,
  signal?: AbortSignal
): Promise<
  | { kind: 'pdf'; blob: Blob; filename: string }
  | { kind: 'not_pdf' }
  | { kind: 'auth_required' }
  | { kind: 'error'; message: string }
> {
  const safeUrl = sanitizeSceleUrl(item.url);
  if (!safeUrl) {
    return { kind: 'error', message: 'Invalid SCELE URL' };
  }

  // For mod/resource, append redirect=1 so Moodle streams the file directly when possible
  let fetchUrl = safeUrl;
  if (item.sourceType === 'resource') {
    const u = new URL(safeUrl);
    u.searchParams.set('redirect', '1');
    fetchUrl = u.toString();
  }

  const res = await fetch(fetchUrl, {
    credentials: 'include',
    redirect: 'follow',
    signal,
  });

  if (!res.ok) {
    return { kind: 'error', message: `HTTP ${res.status}` };
  }

  // Re-validate final URL after redirects so external origins cannot be downloaded
  if (!sanitizeSceleUrl(res.url)) {
    return { kind: 'error', message: 'Blocked redirect outside scele.cs.ui.ac.id' };
  }

  const contentLength = Number(res.headers.get('content-length') ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_PDF_BYTES) {
    return { kind: 'error', message: 'File exceeds 100 MB safety limit' };
  }

  if (isPdfResponse(res)) {
    const blob = await res.blob();
    if (!(await isValidPdfBlob(blob))) {
      return { kind: 'not_pdf' };
    }
    return {
      kind: 'pdf',
      blob,
      filename: resolveBestFilename(res, item.suggestedFilename),
    };
  }

  const ct = (res.headers.get('content-type') ?? '').toLowerCase();
  if (ct.includes('text/html')) {
    const html = await res.text();
    if (isAuthRequiredResponse(res.url, html)) {
      return { kind: 'auth_required' };
    }
    const embeddedUrl = extractEmbeddedPdfUrl(html);
    if (embeddedUrl) {
      const pdfRes = await fetch(embeddedUrl, {
        credentials: 'include',
        redirect: 'follow',
        signal,
      });
      if (pdfRes.ok && sanitizeSceleUrl(pdfRes.url) && isPdfResponse(pdfRes)) {
        const pdfLength = Number(pdfRes.headers.get('content-length') ?? 0);
        if (Number.isFinite(pdfLength) && pdfLength > MAX_PDF_BYTES) {
          return { kind: 'error', message: 'File exceeds 100 MB safety limit' };
        }
        const blob = await pdfRes.blob();
        if (!(await isValidPdfBlob(blob))) {
          return { kind: 'not_pdf' };
        }
        return {
          kind: 'pdf',
          blob,
          filename: resolveBestFilename(pdfRes, item.suggestedFilename),
        };
      }
    }
    return { kind: 'not_pdf' };
  }

  return { kind: 'not_pdf' };
}

/**
 * Politely downloads selected PDF candidates one-by-one (sequential, 300ms gap)
 * and writes them directly into the user's chosen local folder via File System Access API.
 */
export async function downloadSelectedPdfs(params: {
  items: CourseMaterialCandidate[];
  dirHandle: FileSystemDirectoryHandle;
  organizeBySection: boolean;
  signal?: AbortSignal;
  onItemStatus: (outcome: ItemDownloadOutcome) => void;
}): Promise<{
  savedRecords: DownloadedMaterialRecord[];
  authRequired: boolean;
  cancelled: boolean;
}> {
  const { items, dirHandle, organizeBySection, signal, onItemStatus } = params;
  const savedRecords: DownloadedMaterialRecord[] = [];
  let authRequired = false;
  let cancelled = false;

  for (let i = 0; i < items.length; i++) {
    if (signal?.aborted) {
      cancelled = true;
      break;
    }

    const item = items[i];
    onItemStatus({ key: item.key, status: 'downloading' });

    try {
      const fetched = await fetchPdfBlob(item, signal);
      if (fetched.kind === 'auth_required') {
        authRequired = true;
        onItemStatus({
          key: item.key,
          status: 'error',
          error: 'SCELE session expired',
        });
        break;
      }

      if (fetched.kind === 'not_pdf') {
        onItemStatus({ key: item.key, status: 'skipped_not_pdf' });
      } else if (fetched.kind === 'error') {
        onItemStatus({ key: item.key, status: 'error', error: fetched.message });
      } else {
        const writtenName = await writePdfToFolder(
          dirHandle,
          fetched.filename,
          fetched.blob,
          organizeBySection ? item.sectionName : undefined
        );
        const record: DownloadedMaterialRecord = {
          key: item.key,
          courseId: item.courseId,
          filename: writtenName,
          sectionName: organizeBySection ? item.sectionName : undefined,
          downloadedAt: Date.now(),
        };
        savedRecords.push(record);
        onItemStatus({
          key: item.key,
          status: 'saved',
          filename: writtenName,
          record,
        });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        cancelled = true;
        break;
      }
      onItemStatus({
        key: item.key,
        status: 'error',
        error: err instanceof Error ? err.message : 'Download failed',
      });
    }

    if (i < items.length - 1 && !signal?.aborted) {
      try {
        await sleep(POLITE_DELAY_MS, signal);
      } catch {
        cancelled = true;
        break;
      }
    }
  }

  return { savedRecords, authRequired, cancelled };
}
