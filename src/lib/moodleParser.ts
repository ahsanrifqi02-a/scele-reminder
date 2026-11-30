import { parse } from 'node-html-parser';
import type { SubmissionStatus } from '../types/assignment';

export const SCELE_ORIGIN = 'https://scele.cs.ui.ac.id';

export interface ParsedCalendarEvent {
  id: string;
  title: string;
  courseName: string;
  dueAt: number;
  url: string;
}

export interface ParsedAssignmentDetail {
  title?: string;
  courseName?: string;
  dueAt?: number;
  submissionStatus: SubmissionStatus;
}

/**
 * Strips any HTML tags/angle brackets and normalizes whitespace into plain text.
 */
export function cleanText(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Validates and normalizes URLs so only https://scele.cs.ui.ac.id links are accepted.
 */
export function sanitizeSceleUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = trimmed.startsWith('/')
      ? new URL(trimmed, SCELE_ORIGIN)
      : new URL(trimmed);

    if (parsed.protocol !== 'https:' || parsed.origin !== SCELE_ORIGIN) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractCmidFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url, SCELE_ORIGIN);
    const id = parsed.searchParams.get('id');
    return id && /^\d+$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function isAuthRequiredResponse(finalUrl: string, html: string): boolean {
  const lowerUrl = finalUrl.toLowerCase();
  if (lowerUrl.includes('sso.ui.ac.id') || lowerUrl.includes('/login/index.php')) {
    return true;
  }

  const lowerHtml = html.toLowerCase();
  if (
    lowerHtml.includes('id="login"') ||
    lowerHtml.includes('action="https://scele.cs.ui.ac.id/login/index.php"') ||
    lowerHtml.includes('sso.ui.ac.id/cas/login')
  ) {
    return true;
  }

  return false;
}

export function extractSesskey(html: string): string | null {
  const cfgMatch = html.match(/M\.cfg\s*=\s*\{[^}]*"sesskey"\s*:\s*"([^"]+)"/);
  if (cfgMatch?.[1]) return cfgMatch[1];

  const inputMatch = html.match(/name="sesskey"\s+value="([^"]+)"/);
  if (inputMatch?.[1]) return inputMatch[1];

  const genericMatch = html.match(/"sesskey"\s*:\s*"([A-Za-z0-9]+)"/);
  if (genericMatch?.[1]) return genericMatch[1];

  return null;
}

interface MoodleAjaxEvent {
  id?: number | string;
  name?: string;
  modulename?: string;
  eventtype?: string;
  timesort?: number;
  url?: string;
  course?: {
    fullname?: string;
    shortname?: string;
  };
  action?: {
    url?: string;
    actionable?: boolean;
  };
}

interface MoodleAjaxResponseItem {
  error?: boolean;
  data?: {
    events?: MoodleAjaxEvent[];
  };
}

export function parseCalendarAjaxEvents(json: unknown): ParsedCalendarEvent[] {
  if (!Array.isArray(json) || json.length === 0) return [];
  const first = json[0] as MoodleAjaxResponseItem | undefined;
  if (!first || first.error || !first.data || !Array.isArray(first.data.events)) {
    return [];
  }

  const results: ParsedCalendarEvent[] = [];
  const seen = new Set<string>();

  for (const ev of first.data.events) {
    const rawUrl = ev.url || ev.action?.url || '';
    const safeUrl = sanitizeSceleUrl(rawUrl);
    if (!safeUrl) continue;

    const isAssign =
      ev.modulename === 'assign' || safeUrl.includes('/mod/assign/view.php');
    if (!isAssign) continue;

    const cmid = extractCmidFromUrl(safeUrl);
    if (!cmid || seen.has(cmid)) continue;

    const dueAt = typeof ev.timesort === 'number' ? ev.timesort * 1000 : 0;
    if (!dueAt) continue;

    seen.add(cmid);
    results.push({
      id: cmid,
      title: cleanText(ev.name) || `Assignment #${cmid}`,
      courseName:
        cleanText(ev.course?.fullname) ||
        cleanText(ev.course?.shortname) ||
        'SCELE Course',
      dueAt,
      url: `${SCELE_ORIGIN}/mod/assign/view.php?id=${cmid}`,
    });
  }

  return results;
}

/**
 * Plain-text-only fallback parser for /calendar/view.php?view=upcoming
 */
export function parseUpcomingCalendarHtml(html: string): ParsedCalendarEvent[] {
  const root = parse(html);
  const events: ParsedCalendarEvent[] = [];
  const seen = new Set<string>();

  const eventNodes = root.querySelectorAll('.event, [data-type="event"]');
  for (const node of eventNodes) {
    const assignLink = node.querySelector('a[href*="/mod/assign/view.php"]');
    if (!assignLink) continue;

    const safeUrl = sanitizeSceleUrl(assignLink.getAttribute('href'));
    if (!safeUrl) continue;

    const cmid = extractCmidFromUrl(safeUrl);
    if (!cmid || seen.has(cmid)) continue;

    const title =
      cleanText(assignLink.textContent) ||
      cleanText(node.querySelector('h3, .name')?.textContent) ||
      `Assignment #${cmid}`;

    const courseLink = node.querySelector('a[href*="/course/view.php"]');
    const courseName = cleanText(courseLink?.textContent) || 'SCELE Course';

    let dueAt = 0;
    const timeAttr = node.getAttribute('data-event-timestart') || node.getAttribute('data-timesort');
    if (timeAttr && /^\d+$/.test(timeAttr)) {
      dueAt = Number(timeAttr) * 1000;
    }

    if (!dueAt) {
      const timeLink = node.querySelector('a[href*="time="]');
      const href = timeLink?.getAttribute('href') || '';
      const timeMatch = href.match(/[?&]time=(\d+)/);
      if (timeMatch?.[1]) {
        dueAt = Number(timeMatch[1]) * 1000;
      }
    }

    if (!dueAt) {
      const dateText = cleanText(node.querySelector('.date, .dimmed_text')?.textContent);
      const parsedDate = Date.parse(dateText);
      if (!Number.isNaN(parsedDate)) {
        dueAt = parsedDate;
      }
    }

    if (!dueAt) continue;

    seen.add(cmid);
    events.push({
      id: cmid,
      title,
      courseName,
      dueAt,
      url: `${SCELE_ORIGIN}/mod/assign/view.php?id=${cmid}`,
    });
  }

  return events;
}

/**
 * Plain-text-only parser for /mod/assign/view.php?id=<cmid>
 */
export function parseAssignmentDetailHtml(html: string): ParsedAssignmentDetail {
  const root = parse(html);

  const heading =
    cleanText(root.querySelector('.page-header-headings h1')?.textContent) ||
    cleanText(root.querySelector('h2')?.textContent) ||
    undefined;

  const courseLink = root.querySelector(
    '.breadcrumb a[href*="/course/view.php"], nav a[href*="/course/view.php"]'
  );
  const courseName = cleanText(courseLink?.textContent) || undefined;

  let submissionStatus: SubmissionStatus = 'unknown';
  let dueAt: number | undefined;

  const rows = root.querySelectorAll('table.generaltable tr, .submissionstatustable tr');
  for (const row of rows) {
    const cells = row.querySelectorAll('th, td');
    if (cells.length < 2) continue;

    const label = cleanText(cells[0]?.textContent).toLowerCase();
    const value = cleanText(cells[1]?.textContent);
    const lowerVal = value.toLowerCase();

    if (
      label.includes('submission status') ||
      label.includes('status pengumpulan')
    ) {
      if (
        lowerVal.includes('submitted for grading') ||
        lowerVal.includes('dikirim untuk dinilai')
      ) {
        submissionStatus = 'submitted';
      } else if (lowerVal.includes('draft') || lowerVal.includes('draf')) {
        submissionStatus = 'draft';
      } else if (
        lowerVal.includes('no attempt') ||
        lowerVal.includes('nothing has been submitted') ||
        lowerVal.includes('no submission') ||
        lowerVal.includes('belum ada')
      ) {
        submissionStatus = 'not_submitted';
      }
    }

    if (
      (label.includes('due date') || label.includes('jatuh tempo')) &&
      value
    ) {
      const parsed = Date.parse(value);
      if (!Number.isNaN(parsed)) {
        dueAt = parsed;
      }
    }
  }

  return {
    title: heading,
    courseName,
    dueAt,
    submissionStatus,
  };
}
