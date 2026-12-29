import type { Assignment, UrgencyGroup } from '../types/assignment';

const DAY_MS = 24 * 60 * 60 * 1000;

export function getUrgencyGroup(assignment: Assignment, now = Date.now()): UrgencyGroup {
  if (assignment.submissionStatus === 'submitted') {
    return 'submitted';
  }
  const diff = assignment.dueAt - now;
  if (diff < 0) {
    return 'overdue';
  }
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  if (assignment.dueAt <= endOfToday.getTime()) {
    return 'due_today';
  }
  if (diff <= 7 * DAY_MS) {
    return 'this_week';
  }
  return 'later';
}

export interface DueReminder {
  assignment: Assignment;
  offsetMinutes: number;
  notificationKey: string;
}

export function isCourseHidden(
  courseName: string,
  hiddenCourses: string[] = []
): boolean {
  if (!courseName || hiddenCourses.length === 0) return false;
  const normalized = courseName.trim().toLowerCase();
  return hiddenCourses.some((c) => c.trim().toLowerCase() === normalized);
}

/**
 * Determines which unsubmitted, unmuted assignments have entered a reminder window
 * and haven't been notified for that (assignmentId, offsetMinutes, dueAt) tuple yet.
 */
export function findDueReminders(
  assignments: Assignment[],
  offsetsMinutes: number[],
  notifiedKeys: Record<string, number>,
  now = Date.now(),
  hiddenCourses: string[] = []
): DueReminder[] {
  const sortedOffsets = [...offsetsMinutes].sort((a, b) => a - b); // smallest first (most urgent)
  const dueReminders: DueReminder[] = [];

  for (const assignment of assignments) {
    if (assignment.muted || assignment.ignored) continue;
    if (isCourseHidden(assignment.courseName, hiddenCourses)) continue;
    if (assignment.submissionStatus === 'submitted') continue;

    const msRemaining = assignment.dueAt - now;
    if (msRemaining <= 0) continue; // already overdue; handled by badge/overdue view

    const minutesRemaining = msRemaining / 60_000;

    // Find the tightest (smallest) offset window we are currently inside
    const matchedOffset = sortedOffsets.find((offset) => minutesRemaining <= offset);
    if (matchedOffset === undefined) continue;

    const notificationKey = `${assignment.id}:${matchedOffset}:${assignment.dueAt}`;
    if (notifiedKeys[notificationKey]) continue;

    dueReminders.push({
      assignment,
      offsetMinutes: matchedOffset,
      notificationKey,
    });
  }

  return dueReminders;
}

/**
 * Count of upcoming (not past-due) unsubmitted, unmuted assignments —
 * matching the popup preview so past assignments are never counted on the icon badge.
 */
export function getUrgentBadgeCount(
  assignments: Assignment[],
  now = Date.now(),
  hiddenCourses: string[] = []
): number {
  return assignments.filter((a) => {
    if (a.muted || a.ignored || a.submissionStatus === 'submitted') return false;
    if (isCourseHidden(a.courseName, hiddenCourses)) return false;
    return a.dueAt >= now;
  }).length;
}

export function formatOffsetLabel(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = minutes / 60;
  if (Number.isInteger(hours) && hours < 24) return `${hours}h`;
  const days = minutes / (60 * 24);
  if (Number.isInteger(days)) return `${days}d`;
  return `${Math.round(hours * 10) / 10}h`;
}

export function formatCountdown(dueAt: number, now = Date.now()): string {
  const diff = dueAt - now;
  const abs = Math.abs(diff);
  const mins = Math.floor(abs / 60_000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);

  let label: string;
  if (days > 0) {
    label = `${days}d ${hours % 24}h`;
  } else if (hours > 0) {
    label = `${hours}h ${mins % 60}m`;
  } else {
    label = `${Math.max(1, mins)}m`;
  }

  return diff < 0 ? `Overdue by ${label}` : `in ${label}`;
}
