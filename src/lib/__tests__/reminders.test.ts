import { describe, expect, it } from 'vitest';
import type { Assignment } from '../../types/assignment';
import {
  findDueReminders,
  getUrgencyGroup,
  getUrgentBadgeCount,
  isCourseHidden,
} from '../reminders';
import { shouldRefetchAssignmentDetail } from '../sceleClient';

const NOW = new Date('2026-12-01T12:00:00Z').getTime();
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function makeAssignment(overrides: Partial<Assignment> = {}): Assignment {
  return {
    id: '101',
    title: 'Lab 1',
    courseName: 'CSGE601020',
    dueAt: NOW + 5 * HOUR,
    url: 'https://scele.cs.ui.ac.id/mod/assign/view.php?id=101',
    submissionStatus: 'not_submitted',
    muted: false,
    lastFetchedAt: NOW,
    ...overrides,
  };
}

describe('reminders & incremental sync', () => {
  it('skips re-fetching already-submitted and old assignments unless forced', () => {
    const submitted = makeAssignment({ submissionStatus: 'submitted', dueAt: NOW + DAY });
    expect(shouldRefetchAssignmentDetail(submitted, NOW + DAY, false, NOW)).toBe(false);
    // Re-fetch if deadline was extended
    expect(shouldRefetchAssignmentDetail(submitted, NOW + 2 * DAY, false, NOW)).toBe(true);
    // Re-fetch if forced
    expect(shouldRefetchAssignmentDetail(submitted, NOW + DAY, true, NOW)).toBe(true);

    const oldAssign = makeAssignment({
      submissionStatus: 'not_submitted',
      dueAt: NOW - 10 * DAY,
    });
    expect(shouldRefetchAssignmentDetail(oldAssign, NOW - 10 * DAY, false, NOW)).toBe(false);
  });

  it('triggers multi-stage reminders and deduplicates by dueAt', () => {
    const a = makeAssignment({ dueAt: NOW + 5 * HOUR }); // inside 6h window (360m)
    const offsets = [1440, 360, 60];

    const first = findDueReminders([a], offsets, {}, NOW);
    expect(first).toHaveLength(1);
    expect(first[0].offsetMinutes).toBe(360);

    // Already notified for 360m at this dueAt
    const second = findDueReminders(
      [a],
      offsets,
      { [first[0].notificationKey]: NOW },
      NOW
    );
    expect(second).toHaveLength(0);

    // Submitted, muted, or ignored assignments should not trigger reminders
    const submitted = makeAssignment({ submissionStatus: 'submitted', dueAt: NOW + HOUR });
    const ignored = makeAssignment({ ignored: true, dueAt: NOW + HOUR });
    expect(findDueReminders([submitted, ignored], offsets, {}, NOW)).toHaveLength(0);
  });

  it('computes urgency groups and badge counts', () => {
    const overdue = makeAssignment({ id: '1', dueAt: NOW - HOUR });
    const today = makeAssignment({ id: '2', dueAt: NOW + 2 * HOUR });
    const submitted = makeAssignment({
      id: '3',
      dueAt: NOW + HOUR,
      submissionStatus: 'submitted',
    });
    const ignored = makeAssignment({ id: '4', dueAt: NOW + 2 * HOUR, ignored: true });

    expect(getUrgencyGroup(overdue, NOW)).toBe('overdue');
    expect(getUrgencyGroup(today, NOW)).toBe('due_today');
    expect(getUrgencyGroup(submitted, NOW)).toBe('submitted');
    // Badge count only counts upcoming (not past/overdue, not ignored) unsubmitted assignments
    expect(getUrgentBadgeCount([overdue, today, submitted, ignored], NOW)).toBe(1);
  });

  it('excludes assignments from hidden courses in reminders and badge counts', () => {
    const activeCourseTask = makeAssignment({
      id: '10',
      courseName: 'SDA Gasal 2026',
      dueAt: NOW + 2 * HOUR,
    });
    const oldCourseTask = makeAssignment({
      id: '11',
      courseName: 'DDP 1 2025',
      dueAt: NOW + 2 * HOUR,
    });
    const hiddenCourses = ['ddp 1 2025'];

    expect(isCourseHidden('DDP 1 2025', hiddenCourses)).toBe(true);
    expect(isCourseHidden('SDA Gasal 2026', hiddenCourses)).toBe(false);
    expect(
      getUrgentBadgeCount([activeCourseTask, oldCourseTask], NOW, hiddenCourses)
    ).toBe(1);

    const reminders = findDueReminders(
      [activeCourseTask, oldCourseTask],
      [1440, 360, 60],
      {},
      NOW,
      hiddenCourses
    );
    expect(reminders).toHaveLength(1);
    expect(reminders[0].assignment.id).toBe('10');
  });
});
