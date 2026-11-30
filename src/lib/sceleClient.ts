import {
  SCELE_ORIGIN,
  extractSesskey,
  isAuthRequiredResponse,
  parseAssignmentDetailHtml,
  parseCalendarAjaxEvents,
  parseUpcomingCalendarHtml,
  type ParsedCalendarEvent,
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

async function fetchEventsViaAjax(
  sesskey: string,
  nowSec: number
): Promise<ParsedCalendarEvent[] | null> {
  try {
    const endpoint = `${SCELE_ORIGIN}/lib/ajax/service.php?sesskey=${encodeURIComponent(
      sesskey
    )}&info=core_calendar_get_action_events_by_timesort`;

    const payload = [
      {
        index: 0,
        methodname: 'core_calendar_get_action_events_by_timesort',
        args: {
          limitnum: 50,
          timesortfrom: nowSec - 7 * 24 * 3600,
          timesortto: nowSec + 60 * 24 * 3600,
          limittononsuspendedevents: true,
        },
      },
    ];

    const res = await fetchWithSession(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) return null;
    const json: unknown = await res.json();
    const events = parseCalendarAjaxEvents(json);
    return events;
  } catch {
    return null;
  }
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
    let events: ParsedCalendarEvent[] | null = null;

    if (sesskey) {
      events = await fetchEventsViaAjax(sesskey, Math.floor(now / 1000));
    }

    if (!events || events.length === 0) {
      const fallback = await fetchEventsViaHtmlFallback();
      if (fallback.authRequired) {
        return {
          status: 'auth_required',
          assignments: existingAssignments,
          fetchedDetailsCount: 0,
          skippedDetailsCount: 0,
        };
      }
      if (!events || fallback.events.length > 0) {
        events = fallback.events;
      }
    }

    const updated: Record<string, Assignment> = { ...existingAssignments };
    let fetchedDetailsCount = 0;
    let skippedDetailsCount = 0;

    const toFetch: ParsedCalendarEvent[] = [];

    for (const ev of events ?? []) {
      const cached = existingAssignments[ev.id];
      if (shouldRefetchAssignmentDetail(cached, ev.dueAt, force, now)) {
        toFetch.push(ev);
      } else if (cached) {
        skippedDetailsCount++;
        updated[ev.id] = {
          ...cached,
          title: ev.title || cached.title,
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
            fetchedDetailsCount++;
            updated[ev.id] = {
              id: ev.id,
              title: parsed.title || ev.title,
              courseName: parsed.courseName || ev.courseName,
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
              submissionStatus: cached?.submissionStatus ?? 'unknown',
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
