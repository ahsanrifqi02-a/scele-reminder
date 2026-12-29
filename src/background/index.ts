import { sanitizeSceleUrl } from '../lib/moodleParser';
import {
  findDueReminders,
  formatCountdown,
  getUrgentBadgeCount,
} from '../lib/reminders';
import { syncSceleAssignments } from '../lib/sceleClient';
import {
  getAssignments,
  getNotifiedKeys,
  getSettings,
  saveAssignments,
  saveCourses,
  saveNotifiedKeys,
  saveSyncMeta,
} from '../lib/storage';

const SYNC_ALARM = 'scele-sync';
const REMINDER_ALARM = 'scele-reminder-check';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

let isSyncInFlight = false;

async function configureSidePanel(): Promise<void> {
  if (!chrome.sidePanel?.setPanelBehavior) return;
  try {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  } catch {
    // Ignore on Chromium builds without full sidePanel support
  }
}

async function ensureAlarms(): Promise<void> {
  const settings = await getSettings();
  const periodInMinutes = Math.max(5, settings.syncIntervalMinutes || 15);

  await chrome.alarms.create(SYNC_ALARM, {
    periodInMinutes,
    delayInMinutes: 1,
  });

  await chrome.alarms.create(REMINDER_ALARM, {
    periodInMinutes: 1,
    delayInMinutes: 1,
  });
}

async function updateBadge(): Promise<void> {
  const [assignmentsMap, settings] = await Promise.all([
    getAssignments(),
    getSettings(),
  ]);
  const assignments = Object.values(assignmentsMap);
  const count = getUrgentBadgeCount(assignments, Date.now(), settings.hiddenCourses);

  await chrome.action.setBadgeText({
    text: count > 0 ? String(count) : '',
  });
  await chrome.action.setBadgeBackgroundColor({
    color: count > 0 ? '#D93025' : '#0B57D0',
  });
}

async function checkAndSendReminders(): Promise<void> {
  const [assignmentsMap, settings, notifiedKeys] = await Promise.all([
    getAssignments(),
    getSettings(),
    getNotifiedKeys(),
  ]);

  if (!settings.notificationsEnabled) return;

  const assignments = Object.values(assignmentsMap);
  const dueReminders = findDueReminders(
    assignments,
    settings.reminderOffsetsMinutes,
    notifiedKeys,
    Date.now(),
    settings.hiddenCourses
  );

  if (dueReminders.length === 0) return;

  const updatedKeys: Record<string, number> = {};
  const now = Date.now();
  // Prune stale notification keys older than 30 days
  for (const [k, ts] of Object.entries(notifiedKeys)) {
    if (now - ts < THIRTY_DAYS_MS) {
      updatedKeys[k] = ts;
    }
  }

  for (const item of dueReminders) {
    const notificationId = `scele-assign:${item.assignment.id}:${item.offsetMinutes}`;
    await chrome.notifications.create(notificationId, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
      title: `Due ${formatCountdown(item.assignment.dueAt, now)} — ${item.assignment.courseName}`,
      message: `${item.assignment.title} (${
        item.assignment.submissionStatus === 'draft'
          ? 'Draft not submitted'
          : 'Not submitted yet'
      })`,
      priority: 2,
    });
    updatedKeys[item.notificationKey] = now;
  }

  await saveNotifiedKeys(updatedKeys);
}

async function runSync(force = false): Promise<void> {
  if (isSyncInFlight) return;
  isSyncInFlight = true;

  try {
    await saveSyncMeta({ lastSyncAt: Date.now(), status: 'syncing' });
    const [existing, settings] = await Promise.all([getAssignments(), getSettings()]);
    const result = await syncSceleAssignments(existing, {
      force,
      pinnedCourseIds: settings.pinnedCourseIds,
    });

    if (result.status === 'ok') {
      await saveAssignments(result.assignments);
      if (result.courses && result.courses.length > 0) {
        await saveCourses(result.courses);
      }
      await saveSyncMeta({
        lastSyncAt: Date.now(),
        status: 'ok',
      });
      await updateBadge();
      await checkAndSendReminders();
    } else if (result.status === 'auth_required') {
      await saveSyncMeta({
        lastSyncAt: Date.now(),
        status: 'auth_required',
        errorMessage: 'Please log in to scele.cs.ui.ac.id',
      });
    } else {
      await saveSyncMeta({
        lastSyncAt: Date.now(),
        status: 'error',
        errorMessage: result.errorMessage ?? 'Sync failed',
      });
    }
  } finally {
    isSyncInFlight = false;
  }
}

void configureSidePanel();

chrome.runtime.onInstalled.addListener(() => {
  void configureSidePanel();
  void ensureAlarms();
  void updateBadge();
  void runSync(false);
});

chrome.runtime.onStartup.addListener(() => {
  void configureSidePanel();
  void ensureAlarms();
  void updateBadge();
  void runSync(false);
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === SYNC_ALARM) {
    void runSync(false);
  } else if (alarm.name === REMINDER_ALARM) {
    void checkAndSendReminders();
    void updateBadge();
  }
});

chrome.notifications.onClicked.addListener((notificationId) => {
  if (!notificationId.startsWith('scele-assign:')) return;
  const parts = notificationId.split(':');
  const assignId = parts[1];
  if (!assignId) return;

  void getAssignments().then((map) => {
    const target = map[assignId];
    const safeUrl = sanitizeSceleUrl(target?.url);
    if (safeUrl) {
      void chrome.tabs.create({ url: safeUrl });
    }
  });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.assignments || changes.settings)) {
    void updateBadge();
  }
});

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  const extensionOrigin = chrome.runtime.getURL('');
  if (
    sender.id !== chrome.runtime.id ||
    sender.tab !== undefined ||
    !sender.url?.startsWith(extensionOrigin)
  ) {
    return false;
  }

  if (!message || typeof message !== 'object') {
    return false;
  }

  const msg = message as { type?: unknown; force?: unknown };

  if (msg.type === 'SYNC_NOW') {
    void runSync(msg.force === true).then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.type === 'UPDATE_ALARMS') {
    void ensureAlarms().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.type === 'TEST_NOTIFICATION') {
    chrome.notifications.create(
      `scele-test-${Date.now()}`,
      {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icons/icon128.png'),
        title: 'SCELE Reminder — Test Notification',
        message: 'Desktop notifications are working! You will be alerted before assignment deadlines.',
        priority: 2,
      },
      () => sendResponse({ ok: true })
    );
    return true;
  }
  return false;
});
