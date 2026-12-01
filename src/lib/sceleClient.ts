import {
  SCELE_ORIGIN,
  extractSesskey,
  isAuthRequiredResponse,
  parseAssignmentDetailHtml,
  parseCalendarAjaxResponse,
  parseCourseAssignmentsIndexHtml,
  parseEnrolledCoursesAjax,
  parseEnrolledCoursesHtml,
  parseUpcomingCalendarHtml,
  type ParsedCalendarEvent,
  type ParsedCourse,
} from './moodleParser';
import type { Assignment } from '../types/assignment';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface SyncResult {
  status: 'ok' | 'auth_required' | 'error';
  assignments: Record<string, Assignment>;
  fetchedDetailsCount: number;
  skippedDetailsCount: number;
  errorMessage?: string;
}

/**
 * Skips re-fetching /mod/assign/view.php for already-submitted assignments
 * (when dueAt is unchanged) and old assignments (>7 days past due), unless forced.
 */
export function shouldRefetchAssignmentDetail(
  cached: Assignment | undefined,
  newDueAt: number,
  force: boolean,
  now = Date.now()
): boolean {
  if (force) return true;
  if (!cached) return true;
  if (cached.submissionStatus === 'submitted' && cached.dueAt === newDueAt) {
    return false;
  }
  if (newDueAt < now - SEVEN_DAYS_MS && cached.submissionStatus !== 'unknown') {
    return false;
  }
  return true;
}

async function fetchWithSession(url: string, init?: RequestInit): Promise<Response> {
  return fetch(url, {
    credentials: 'include',
    redirect: 'follow',
    ...init,
  });
}

/**
 * Paginates Moodle's calendar action events up to 180 days ahead so assignments
 * beyond the current week are always discovered.
 */
async function fetchEventsViaAjax(
  sesskey: string,
  nowSec: number
): Promise<ParsedCalendarEvent[]> {
  const allEvents: ParsedCalendarEvent[] = [];
  const seen = new Set<string>();
  let afterEventId: number | undefined;

  for (let page = 0; page < 5; page++) {
    try {
      const endpoint = `${SCELE_ORIGIN}/lib/ajax/service.php?sesskey=${encodeURIComponent(
        sesskey
      )}&info=core_calendar_get_action_events_by_timesort`;

      const args: Record<string, unknown> = {
        limitnum: 50,
        timesortfrom: nowSec - 30 * 24 * 3600,
        timesortto: nowSec + 180 * 24 * 3600,
        limittononsuspendedevents: true,
      };
      if (afterEventId !== undefined) {
        args.aftereventid = afterEventId;
      }

      const res = await fetchWithSession(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([
          {
            index: 0,
            methodname: 'core_calendar_get_action_events_by_timesort',
            args,
          },
        ]),
      });

      if (!res.ok) break;
      const json: unknown = await res.json();
      const parsed = parseCalendarAjaxResponse(json);

      for (const ev of parsed.events) {
        if (!seen.has(ev.id)) {
          seen.add(ev.id);
          allEvents.push(ev);
        }
      }

      if (parsed.rawCount < 50 || parsed.lastId === null || parsed.lastId === afterEventId) {
        break;
      }
      afterEventId = parsed.lastId;
    } catch {
      break;
    }
  }

  return allEvents;
}

async function fetchEnrolledCoursesViaAjax(sesskey: string): Promise<ParsedCourse[]> {
  try {
    const endpoint = `${SCELE_ORIGIN}/lib/ajax/service.php?sesskey=${encodeURIComponent(
      sesskey
    )}&info=core_course_get_enrolled_courses_by_timeline_classification`;

    const res = await fetchWithSession(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([
        {
          index: 0,
          methodname: 'core_course_get_enrolled_courses_by_timeline_classification',
          args: {
            offset: 0,
            limit: 50,
            classification: 'inprogress',
            sort: 'fullname',
          },
        },
      ]),
    });

    if (!res.ok) return [];
    const json: unknown = await res.json();
    return parseEnrolledCoursesAjax(json);
  } catch {
    return [];
  }
}

async function fetchAllCourseAssignments(
  courses: ParsedCourse[]
): Promise<ParsedCalendarEvent[]> {
  const results: ParsedCalendarEvent[] = [];
  const BATCH_SIZE = 4;

  for (let i = 0; i < courses.length; i += BATCH_SIZE) {
    const batch = courses.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (course) => {
        try {
          const url = `${SCELE_ORIGIN}/mod/assign/index.php?id=${course.id}`;
          const res = await fetchWithSession(url);
          if (!res.ok) return;
          const html = await res.text();
          if (isAuthRequiredResponse(res.url, html)) return;
          const parsed = parseCourseAssignmentsIndexHtml(html, course.name);
          results.push(...parsed);
        } catch {
          // ignore single course failure
        }
      })
    );
  }

  return results;
}

async function fetchEventsViaHtmlFallback(): Promise<{
  authRequired: boolean;
  events: ParsedCalendarEvent[];
}> {
  const res = await fetchWithSession(`${SCELE_ORIGIN}/calendar/view.php?view=upcoming`);
  const html = await res.text();
  if (isAuthRequiredResponse(res.url, html)) {
    return { authRequired: true, events: [] };
  }
  return { authRequired: false, events: parseUpcomingCalendarHtml(html) };
}

function pickBestTitle(
  candidate: string | undefined,
  fallback: string,
  courseName: string
): string {
  if (
    candidate &&
    candidate.toLowerCase() !== courseName.toLowerCase()
  ) {
    return candidate;
  }
  return fallback;
}

export async function syncSceleAssignments(
  existingAssignments: Record<string, Assignment>,
  options: { force?: boolean; now?: number } = {}
): Promise<SyncResult> {
  const now = options.now ?? Date.now();
  const force = options.force ?? false;

  try {
    const myRes = await fetchWithSession(`${SCELE_ORIGIN}/my/`);
    const myHtml = await myRes.text();

    if (isAuthRequiredResponse(myRes.url, myHtml)) {
      return {
        status: 'auth_required',
        assignments: existingAssignments,
        fetchedDetailsCount: 0,
        skippedDetailsCount: 0,
      };
    }

    const sesskey = extractSesskey(myHtml);

    // 1. Discover enrolled courses (AJAX + /my/ HTML) so courses like SDA are never missed
    const courseMap = new Map<string, ParsedCourse>();
    if (sesskey) {
      const ajaxCourses = await fetchEnrolledCoursesViaAjax(sesskey);
      for (const c of ajaxCourses) courseMap.set(c.id, c);
    }
    for (const c of parseEnrolledCoursesHtml(myHtml)) {
      if (!courseMap.has(c.id)) courseMap.set(c.id, c);
    }

    // 2. Fetch assignments from ALL sources in parallel:
    //    - Paginated Calendar AJAX (up to 180 days ahead)
    //    - Every enrolled course's /mod/assign/index.php?id=<courseId>
    //    - Upcoming calendar HTML fallback
    const [ajaxEvents, courseIndexEvents, fallback] = await Promise.all([
      sesskey ? fetchEventsViaAjax(sesskey, Math.floor(now / 1000)) : Promise.resolve([]),
      fetchAllCourseAssignments(Array.from(courseMap.values())),
      fetchEventsViaHtmlFallback(),
    ]);

    if (fallback.authRequired && ajaxEvents.length === 0 && courseIndexEvents.length === 0) {
      return {
        status: 'auth_required',
        assignments: existingAssignments,
        fetchedDetailsCount: 0,
        skippedDetailsCount: 0,
      };
    }

    // Merge all discovered events by cmid, preferring richer course-index data
    const mergedEvents = new Map<string, ParsedCalendarEvent>();
    for (const ev of [...fallback.events, ...ajaxEvents, ...courseIndexEvents]) {
      const prev = mergedEvents.get(ev.id);
      if (!prev) {
        mergedEvents.set(ev.id, ev);
      } else {
        mergedEvents.set(ev.id, {
          ...prev,
          ...ev,
          title: pickBestTitle(ev.title, prev.title, ev.courseName || prev.courseName),
          courseName: ev.courseName !== 'SCELE Course' ? ev.courseName : prev.courseName,
          submissionStatus: ev.submissionStatus ?? prev.submissionStatus,
        });
      }
    }

    const updated: Record<string, Assignment> = { ...existingAssignments };
    let fetchedDetailsCount = 0;
    let skippedDetailsCount = 0;

    const toFetch: ParsedCalendarEvent[] = [];

    for (const ev of mergedEvents.values()) {
      const cached = existingAssignments[ev.id];

      // If /mod/assign/index.php already provided a known submissionStatus and dueAt,
      // we can update directly without an extra /mod/assign/view.php request
      if (ev.submissionStatus && ev.submissionStatus !== 'unknown' && !force) {
        skippedDetailsCount++;
        updated[ev.id] = {
          id: ev.id,
          title: ev.title,
          courseName: ev.courseName,
          dueAt: ev.dueAt,
          url: ev.url,
          submissionStatus: ev.submissionStatus,
          muted: cached?.muted ?? false,
          lastFetchedAt: now,
        };
        continue;
      }

      if (shouldRefetchAssignmentDetail(cached, ev.dueAt, force, now)) {
        toFetch.push(ev);
      } else if (cached) {
        skippedDetailsCount++;
        updated[ev.id] = {
          ...cached,
          title: pickBestTitle(ev.title, cached.title, ev.courseName || cached.courseName),
          courseName: ev.courseName || cached.courseName,
          dueAt: ev.dueAt || cached.dueAt,
          url: ev.url || cached.url,
        };
      }
    }

    // Fetch assignment detail pages in small batches of 4
    const BATCH_SIZE = 4;
    for (let i = 0; i < toFetch.length; i += BATCH_SIZE) {
      const batch = toFetch.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (ev) => {
          const cached = existingAssignments[ev.id];
          try {
            const detailRes = await fetchWithSession(ev.url);
            const detailHtml = await detailRes.text();
            if (isAuthRequiredResponse(detailRes.url, detailHtml)) {
              return;
            }
            const parsed = parseAssignmentDetailHtml(detailHtml);
            const courseName = parsed.courseName || ev.courseName;
            fetchedDetailsCount++;
            updated[ev.id] = {
              id: ev.id,
              title: pickBestTitle(parsed.title, ev.title, courseName),
              courseName,
              dueAt: parsed.dueAt ?? ev.dueAt,
              url: ev.url,
              submissionStatus: parsed.submissionStatus,
              muted: cached?.muted ?? false,
              lastFetchedAt: now,
            };
          } catch {
            updated[ev.id] = {
              id: ev.id,
              title: ev.title,
              courseName: ev.courseName,
              dueAt: ev.dueAt,
              url: ev.url,
              submissionStatus: ev.submissionStatus ?? cached?.submissionStatus ?? 'unknown',
              muted: cached?.muted ?? false,
              lastFetchedAt: cached?.lastFetchedAt ?? now,
            };
          }
        })
      );
    }

    return {
      status: 'ok',
      assignments: updated,
      fetchedDetailsCount,
      skippedDetailsCount,
    };
  } catch (err) {
    return {
      status: 'error',
      assignments: existingAssignments,
      fetchedDetailsCount: 0,
      skippedDetailsCount: 0,
      errorMessage: err instanceof Error ? err.message : 'Unknown sync error',
    };
  }
}
