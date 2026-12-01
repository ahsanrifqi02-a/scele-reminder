import { parse } from 'node-html-parser';
import type { SubmissionStatus } from '../types/assignment';

export const SCELE_ORIGIN = 'https://scele.cs.ui.ac.id';

export interface ParsedCalendarEvent {
  id: string;
  title: string;
  courseName: string;
  dueAt: number;
  url: string;
  submissionStatus?: SubmissionStatus;
}

export interface ParsedCourse {
  id: string;
  name: string;
}

export interface ParsedAssignmentDetail {
  title?: string;
  courseName?: string;
  dueAt?: number;
  submissionStatus: SubmissionStatus;
}

const INDONESIAN_MONTHS: Record<string, string> = {
  januari: 'January',
  februari: 'February',
  maret: 'March',
  april: 'April',
  mei: 'May',
  juni: 'June',
  juli: 'July',
  agustus: 'August',
  agu: 'August',
  agt: 'August',
  september: 'September',
  oktober: 'October',
  okt: 'October',
  november: 'November',
  desember: 'December',
  des: 'December',
};

const INDONESIAN_DAYS =
  /\b(senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu)\b,?\s*/gi;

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
 * Removes Moodle's automatic " is due" / " harus dikumpulkan" suffix from calendar event names.
 */
export function cleanAssignmentTitle(raw: string | null | undefined): string {
  const text = cleanText(raw);
  return text
    .replace(/\s+is\s+due$/i, '')
    .replace(/\s+harus\s+dikumpulkan$/i, '')
    .replace(/\s+closes$/i, '')
    .replace(/\s+ditutup$/i, '')
    .trim();
}

/**
 * Parses English or Indonesian Moodle date strings into epoch ms.
 * Examples:
 * - "Friday, 4 December 2026, 11:55 PM"
 * - "Jumat, 4 Desember 2026, 23:55"
 */
export function parseMoodleDate(raw: string | null | undefined): number | undefined {
  const text = cleanText(raw);
  if (!text || text === '-' || text.toLowerCase() === 'no due date') return undefined;

  const direct = Date.parse(text);
  if (!Number.isNaN(direct)) return direct;

  let normalized = text
    .replace(INDONESIAN_DAYS, '')
    .replace(/\b(wib|wita|wit|pukul)\b/gi, '')
    .replace(/(\d{1,2})\.(\d{2})(?=\s|$)/g, '$1:$2');

  for (const [idMonth, enMonth] of Object.entries(INDONESIAN_MONTHS)) {
    const regex = new RegExp(`\\b${idMonth}\\b`, 'gi');
    normalized = normalized.replace(regex, enMonth);
  }
  // Remove leading weekday if present (e.g. "Friday, 4 December 2026, 23:55")
  normalized = normalized.replace(
    /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s*/i,
    ''
  );
  // Replace comma between year and time: "4 December 2026, 23:55" -> "4 December 2026 23:55"
  normalized = normalized.replace(/(\d{4}),\s*/, '$1 ').replace(/\s+/g, ' ').trim();

  const parsed = Date.parse(normalized);
  if (!Number.isNaN(parsed)) return parsed;

  return undefined;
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

export function parseSubmissionStatusText(raw: string): SubmissionStatus {
  const lower = cleanText(raw).toLowerCase();
  if (!lower) return 'unknown';

  if (
    lower.includes('submitted for grading') ||
    lower.includes('dikirim untuk dinilai') ||
    lower.includes('evaluated') ||
    lower === 'submitted'
  ) {
    return 'submitted';
  }
  if (lower.includes('draft') || lower.includes('draf')) {
    return 'draft';
  }
  if (
    lower.includes('no attempt') ||
    lower.includes('nothing has been submitted') ||
    lower.includes('no submission') ||
    lower.includes('not submitted') ||
    lower.includes('belum ada')
  ) {
    return 'not_submitted';
  }
  return 'unknown';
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
    lastid?: number;
  };
}

export function parseCalendarAjaxResponse(json: unknown): {
  events: ParsedCalendarEvent[];
  lastId: number | null;
  rawCount: number;
} {
  if (!Array.isArray(json) || json.length === 0) {
    return { events: [], lastId: null, rawCount: 0 };
  }
  const first = json[0] as MoodleAjaxResponseItem | undefined;
  if (!first || first.error || !first.data || !Array.isArray(first.data.events)) {
    return { events: [], lastId: null, rawCount: 0 };
  }

  const results: ParsedCalendarEvent[] = [];
  const seen = new Set<string>();

  for (const ev of first.data.events) {
    const rawUrl = ev.url || ev.action?.url || '';
    const safeUrl = sanitizeSceleUrl(rawUrl);
    if (!safeUrl) continue;

    // Skip "opens" events for quizzes so we only track closing/due deadlines
    if (ev.eventtype === 'open') continue;

    const isAssign =
      ev.modulename === 'assign' || safeUrl.includes('/mod/assign/view.php');
    const isVpl =
      ev.modulename === 'vpl' || safeUrl.includes('/mod/vpl/view.php');
    const isQuiz =
      ev.modulename === 'quiz' || safeUrl.includes('/mod/quiz/view.php');
    if (!isAssign && !isVpl && !isQuiz) continue;

    const cmid = extractCmidFromUrl(safeUrl);
    if (!cmid || seen.has(cmid)) continue;

    const dueAt = typeof ev.timesort === 'number' ? ev.timesort * 1000 : 0;
    if (!dueAt) continue;

    seen.add(cmid);
    const modPath = isQuiz
      ? '/mod/quiz/view.php'
      : isVpl
      ? '/mod/vpl/view.php'
      : '/mod/assign/view.php';
    results.push({
      id: cmid,
      title: cleanAssignmentTitle(ev.name) || `Assignment #${cmid}`,
      courseName:
        cleanText(ev.course?.fullname) ||
        cleanText(ev.course?.shortname) ||
        'SCELE Course',
      dueAt,
      url: `${SCELE_ORIGIN}${modPath}?id=${cmid}`,
    });
  }

  const lastId =
    typeof first.data.lastid === 'number' ? first.data.lastid : null;

  return { events: results, lastId, rawCount: first.data.events.length };
}

export function parseCalendarAjaxEvents(json: unknown): ParsedCalendarEvent[] {
  return parseCalendarAjaxResponse(json).events;
}

interface MoodleCourseAjaxItem {
  id?: number | string;
  fullname?: string;
  shortname?: string;
}

interface MoodleCourseAjaxResponse {
  error?: boolean;
  data?: {
    courses?: MoodleCourseAjaxItem[];
  };
}

export function parseEnrolledCoursesAjax(json: unknown): ParsedCourse[] {
  if (!Array.isArray(json) || json.length === 0) return [];
  const first = json[0] as MoodleCourseAjaxResponse | undefined;
  if (!first || first.error || !first.data || !Array.isArray(first.data.courses)) {
    return [];
  }

  const courses: ParsedCourse[] = [];
  const seen = new Set<string>();
  for (const c of first.data.courses) {
    const id = c.id != null ? String(c.id) : '';
    if (!/^\d+$/.test(id) || seen.has(id)) continue;
    seen.add(id);
    courses.push({
      id,
      name: cleanText(c.fullname) || cleanText(c.shortname) || `Course #${id}`,
    });
  }
  return courses;
}

/**
 * Extracts enrolled course IDs and names from /my/ HTML as a fallback/supplement.
 */
export function parseEnrolledCoursesHtml(html: string): ParsedCourse[] {
  const root = parse(html);
  const links = root.querySelectorAll('a[href*="/course/view.php"]');
  const courses: ParsedCourse[] = [];
  const seen = new Set<string>();

  for (const link of links) {
    const safeUrl = sanitizeSceleUrl(link.getAttribute('href'));
    if (!safeUrl) continue;
    const id = extractCmidFromUrl(safeUrl);
    if (!id || seen.has(id)) continue;
    const name = cleanText(link.textContent);
    if (!name || name.length < 2) continue;
    seen.add(id);
    courses.push({ id, name });
  }

  return courses;
}

/**
 * Plain-text-only parser for /mod/assign/index.php?id=<courseId>
 * Lists ALL assignments in a course across the entire semester.
 */
export function parseCourseAssignmentsIndexHtml(
  html: string,
  fallbackCourseName: string
): ParsedCalendarEvent[] {
  const root = parse(html);
  const courseHeading =
    cleanText(root.querySelector('.page-header-headings h1')?.textContent) ||
    cleanText(root.querySelector('.breadcrumb a[href*="/course/view.php"]')?.textContent) ||
    fallbackCourseName;

  const events: ParsedCalendarEvent[] = [];
  const seen = new Set<string>();

  const tables = root.querySelectorAll('table.generaltable, table');
  for (const table of tables) {
    const headers = table
      .querySelectorAll('thead th, tr:first-child th')
      .map((th) => cleanText(th.textContent).toLowerCase());

    const dueColIdx = headers.findIndex(
      (h) =>
        h.includes('due date') ||
        h.includes('jatuh tempo') ||
        h.includes('quiz closes') ||
        h.includes('closes') ||
        h.includes('ditutup')
    );
    const statusColIdx = headers.findIndex(
      (h) => h.includes('submission') || h.includes('pengumpulan')
    );

    const rows = table.querySelectorAll('tbody tr, tr');
    for (const row of rows) {
      const assignLink = row.querySelector(
        'a[href*="/mod/assign/view.php"], a[href*="/mod/vpl/view.php"], a[href*="/mod/quiz/view.php"]'
      );
      if (!assignLink) continue;

      const safeUrl = sanitizeSceleUrl(assignLink.getAttribute('href'));
      if (!safeUrl) continue;
      const cmid = extractCmidFromUrl(safeUrl);
      if (!cmid || seen.has(cmid)) continue;

      const isVpl = safeUrl.includes('/mod/vpl/view.php');
      const isQuiz = safeUrl.includes('/mod/quiz/view.php');
      const title = cleanAssignmentTitle(assignLink.textContent) || `Assignment #${cmid}`;
      const cells = row.querySelectorAll('td');

      let dueAt: number | undefined;
      if (dueColIdx >= 0 && cells[dueColIdx]) {
        dueAt = parseMoodleDate(cells[dueColIdx].textContent);
      }
      if (!dueAt) {
        // Fallback: scan cells for a parseable date
        for (const cell of cells) {
          if (
            cell.querySelector(
              'a[href*="/mod/assign/view.php"], a[href*="/mod/vpl/view.php"], a[href*="/mod/quiz/view.php"]'
            )
          ) {
            continue;
          }
          const candidate = parseMoodleDate(cell.textContent);
          if (candidate) {
            dueAt = candidate;
            break;
          }
        }
      }

      let submissionStatus: SubmissionStatus | undefined;
      if (statusColIdx >= 0 && cells[statusColIdx]) {
        const parsedStatus = parseSubmissionStatusText(cells[statusColIdx].textContent);
        if (parsedStatus !== 'unknown') {
          submissionStatus = parsedStatus;
        }
      }

      seen.add(cmid);
      const modPath = isQuiz
        ? '/mod/quiz/view.php'
        : isVpl
        ? '/mod/vpl/view.php'
        : '/mod/assign/view.php';
      events.push({
        id: cmid,
        title,
        courseName: courseHeading || fallbackCourseName,
        dueAt: dueAt ?? 0,
        url: `${SCELE_ORIGIN}${modPath}?id=${cmid}`,
        submissionStatus,
      });
    }
  }

  return events;
}

/**
 * Fallback parser for /course/view.php?id=<courseId> to catch any assignment
 * links when /mod/assign/index.php is empty or uses a non-standard layout.
 */
export function parseCoursePageAssignmentsHtml(
  html: string,
  fallbackCourseName: string
): ParsedCalendarEvent[] {
  const root = parse(html);
  const courseHeading =
    cleanText(root.querySelector('.page-header-headings h1')?.textContent) ||
    fallbackCourseName;

  const links = root.querySelectorAll(
    'a[href*="/mod/assign/view.php"], a[href*="/mod/vpl/view.php"], a[href*="/mod/quiz/view.php"]'
  );
  const events: ParsedCalendarEvent[] = [];
  const seen = new Set<string>();

  for (const link of links) {
    const safeUrl = sanitizeSceleUrl(link.getAttribute('href'));
    if (!safeUrl) continue;
    const cmid = extractCmidFromUrl(safeUrl);
    if (!cmid || seen.has(cmid)) continue;

    const isVpl = safeUrl.includes('/mod/vpl/view.php');
    const isQuiz = safeUrl.includes('/mod/quiz/view.php');
    // Strip Moodle's hidden activity type accesshide suffix
    const rawTitle = cleanText(link.textContent)
      .replace(/\s+(Assignment|Tugas|Virtual programming lab|Quiz|Kuis)$/i, '')
      .trim();
    const title = cleanAssignmentTitle(rawTitle) || `Assignment #${cmid}`;

    seen.add(cmid);
    const modPath = isQuiz
      ? '/mod/quiz/view.php'
      : isVpl
      ? '/mod/vpl/view.php'
      : '/mod/assign/view.php';
    events.push({
      id: cmid,
      title,
      courseName: courseHeading || fallbackCourseName,
      dueAt: 0,
      url: `${SCELE_ORIGIN}${modPath}?id=${cmid}`,
    });
  }

  return events;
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
    const assignLink = node.querySelector(
      'a[href*="/mod/assign/view.php"], a[href*="/mod/vpl/view.php"], a[href*="/mod/quiz/view.php"]'
    );
    if (!assignLink) continue;

    const safeUrl = sanitizeSceleUrl(assignLink.getAttribute('href'));
    if (!safeUrl) continue;

    const cmid = extractCmidFromUrl(safeUrl);
    if (!cmid || seen.has(cmid)) continue;

    const isQuiz = safeUrl.includes('/mod/quiz/view.php');
    const isVpl = safeUrl.includes('/mod/vpl/view.php');
    const rawLinkText = cleanText(assignLink.textContent);
    if (isQuiz && /\bopens\b/i.test(rawLinkText)) continue;

    const title =
      cleanAssignmentTitle(assignLink.textContent) ||
      cleanAssignmentTitle(node.querySelector('h3, .name')?.textContent) ||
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
      const parsedDate = parseMoodleDate(dateText);
      if (parsedDate) {
        dueAt = parsedDate;
      }
    }

    if (!dueAt) continue;

    seen.add(cmid);
    const modPath = isQuiz
      ? '/mod/quiz/view.php'
      : isVpl
      ? '/mod/vpl/view.php'
      : '/mod/assign/view.php';
    events.push({
      id: cmid,
      title,
      courseName,
      dueAt,
      url: `${SCELE_ORIGIN}${modPath}?id=${cmid}`,
    });
  }

  return events;
}

/**
 * Plain-text-only parser for /mod/assign/view.php?id=<cmid>
 * Carefully distinguishes the assignment title (#region-main h2 / .activity-header)
 * from the course heading (.page-header-headings h1 in Moodle 3.x).
 */
export function parseAssignmentDetailHtml(html: string): ParsedAssignmentDetail {
  const root = parse(html);

  const courseLink = root.querySelector(
    '.breadcrumb a[href*="/course/view.php"], nav a[href*="/course/view.php"]'
  );
  const pageHeaderH1 = cleanText(
    root.querySelector('.page-header-headings h1')?.textContent
  );

  // In Moodle 3.x (SCELE), #region-main h2 is the assignment title while
  // .page-header-headings h1 is the course name.
  const mainH2 =
    cleanText(root.querySelector('#region-main h2')?.textContent) ||
    cleanText(root.querySelector('[role="main"] h2')?.textContent) ||
    cleanText(root.querySelector('.activity-header h1')?.textContent) ||
    cleanText(root.querySelector('.activity-header h2')?.textContent) ||
    '';

  const courseName =
    cleanText(courseLink?.textContent) ||
    (mainH2 && pageHeaderH1 && mainH2.toLowerCase() !== pageHeaderH1.toLowerCase()
      ? pageHeaderH1
      : '') ||
    undefined;

  let title: string | undefined;
  if (mainH2 && mainH2.toLowerCase() !== (courseName ?? '').toLowerCase()) {
    title = cleanAssignmentTitle(mainH2);
  } else if (
    pageHeaderH1 &&
    pageHeaderH1.toLowerCase() !== (courseName ?? '').toLowerCase()
  ) {
    title = cleanAssignmentTitle(pageHeaderH1);
  } else {
    // Fallback to last breadcrumb item if it's not a generic label
    const breadcrumbs = root.querySelectorAll('.breadcrumb li, .breadcrumb-item');
    const lastCrumb = cleanAssignmentTitle(
      breadcrumbs[breadcrumbs.length - 1]?.textContent
    );
    if (
      lastCrumb &&
      lastCrumb.toLowerCase() !== (courseName ?? '').toLowerCase() &&
      lastCrumb.toLowerCase() !== 'assignments'
    ) {
      title = lastCrumb;
    }
  }

  let submissionStatus: SubmissionStatus = 'unknown';
  let dueAt: number | undefined;

  // Moodle 4.x renders "Due: ..." or "Closes: ..." inside [data-region="activity-dates"] / .activity-dates
  const activityDateNodes = root.querySelectorAll(
    '[data-region="activity-dates"] div, .activity-dates div, .description-inner div, .quizinfo p'
  );
  for (const node of activityDateNodes) {
    const text = cleanText(node.textContent);
    const match =
      text.match(/^(?:due|jatuh tempo|closes|ditutup)\s*:\s*(.+)$/i) ||
      text.match(/this quiz (?:will close|closed) on\s+(.+?)\.?$/i);
    if (match?.[1]) {
      const parsed = parseMoodleDate(match[1]);
      if (parsed) {
        dueAt = parsed;
        break;
      }
    }
  }

  // Check Quiz attempt summary table (Finished / In progress)
  const quizSummaryTable = root.querySelector('table.quizattemptsummary');
  if (quizSummaryTable) {
    const summaryText = cleanText(quizSummaryTable.textContent).toLowerCase();
    if (summaryText.includes('finished') || summaryText.includes('selesai')) {
      submissionStatus = 'submitted';
    } else if (
      summaryText.includes('in progress') ||
      summaryText.includes('sedang berlangsung')
    ) {
      submissionStatus = 'draft';
    }
  }

  const rows = root.querySelectorAll('table.generaltable tr, .submissionstatustable tr');
  for (const row of rows) {
    const cells = row.querySelectorAll('th, td');
    if (cells.length < 2) continue;

    const label = cleanText(cells[0]?.textContent).toLowerCase();
    const value = cleanText(cells[1]?.textContent);

    if (
      label.includes('submission status') ||
      label.includes('status pengumpulan')
    ) {
      submissionStatus = parseSubmissionStatusText(value);
    }

    if (
      !dueAt &&
      (label.includes('due date') || label.includes('jatuh tempo')) &&
      value
    ) {
      const parsed = parseMoodleDate(value);
      if (parsed) {
        dueAt = parsed;
      }
    }
  }

  // If this is a quiz page with an Attempt button and no finished/in-progress attempt yet
  if (submissionStatus === 'unknown' && root.querySelector('.quizattempt, .quizinfo')) {
    submissionStatus = 'not_submitted';
  }

  return {
    title,
    courseName,
    dueAt,
    submissionStatus,
  };
}
