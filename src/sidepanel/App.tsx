import {
  AlertCircle,
  ArrowUpRight,
  BellOff,
  CheckCircle2,
  EyeOff,
  Palette,
  RefreshCw,
  Search,
  Settings,
} from 'lucide-react';
import { type MouseEvent, useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  Toast,
  Tooltip,
  type BadgeTone,
  type ToastData,
} from '../components/ui';
import { useSceleData } from '../hooks/useSceleData';
import { SCELE_ORIGIN, sanitizeSceleUrl } from '../lib/moodleParser';
import { formatCountdown, getUrgencyGroup, isCourseHidden } from '../lib/reminders';
import type { Assignment } from '../types/assignment';

type UpcomingUrgency = 'due_today' | 'this_week' | 'later';

const URGENCY_SECTIONS: {
  key: UpcomingUrgency;
  label: string;
  dotColor: string;
  badgeTone: BadgeTone;
}[] = [
  {
    key: 'due_today',
    label: 'Due Today',
    dotColor: 'bg-[var(--warning)]',
    badgeTone: 'warning',
  },
  {
    key: 'this_week',
    label: 'This Week',
    dotColor: 'bg-[var(--accent)]',
    badgeTone: 'primary',
  },
  {
    key: 'later',
    label: 'Later',
    dotColor: 'bg-[var(--text-muted)]',
    badgeTone: 'neutral',
  },
];

async function openSceleSmart(rawUrl: string): Promise<void> {
  const safeUrl = sanitizeSceleUrl(rawUrl) ?? `${SCELE_ORIGIN}/my/`;
  try {
    const [activeTab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (activeTab?.id !== undefined && activeTab.url?.startsWith(SCELE_ORIGIN)) {
      await chrome.tabs.update(activeTab.id, { url: safeUrl });
      return;
    }
  } catch {
    // Fall back to creating a new tab if querying active tab fails
  }
  await chrome.tabs.create({ url: safeUrl });
}

export function App() {
  const {
    assignmentList,
    settings,
    syncMeta,
    loading,
    triggerSync,
    updateSettings,
    toggleMute,
    toggleIgnore,
  } = useSceleData();

  const [now, setNow] = useState(() => Date.now());
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [toast, setToast] = useState<ToastData | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const upcoming = useMemo(
    () =>
      assignmentList.filter(
        (a) =>
          a.dueAt >= now &&
          a.submissionStatus !== 'submitted' &&
          !a.muted &&
          !a.ignored &&
          !isCourseHidden(a.courseName, settings.hiddenCourses)
      ),
    [assignmentList, now, settings.hiddenCourses]
  );

  const courses = useMemo(() => {
    const set = new Set<string>();
    for (const a of upcoming) {
      if (a.courseName) set.add(a.courseName);
    }
    return Array.from(set).sort();
  }, [upcoming]);

  const activeCourseFilter =
    courseFilter !== 'all' && courses.includes(courseFilter)
      ? courseFilter
      : 'all';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return upcoming.filter((a) => {
      if (activeCourseFilter !== 'all' && a.courseName !== activeCourseFilter) {
        return false;
      }
      if (
        q &&
        !a.title.toLowerCase().includes(q) &&
        !a.courseName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [upcoming, activeCourseFilter, search]);

  const grouped = useMemo(() => {
    const map: Record<UpcomingUrgency, Assignment[]> = {
      due_today: [],
      this_week: [],
      later: [],
    };
    for (const item of filtered) {
      const group = getUrgencyGroup(item, now);
      if (group === 'due_today' || group === 'this_week' || group === 'later') {
        map[group].push(item);
      }
    }
    return map;
  }, [filtered, now]);

  const isSyncing = syncMeta.status === 'syncing';
  const hasActiveFilter = search.trim().length > 0 || activeCourseFilter !== 'all';

  const openDashboard = (hash = '') => {
    void chrome.tabs.create({
      url: `${chrome.runtime.getURL('dashboard.html')}${hash}`,
    });
  };

  const handleLinkClick = (e: MouseEvent<HTMLAnchorElement>, url: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    void openSceleSmart(url);
  };

  const handleMute = (item: Assignment) => {
    void toggleMute(item.id);
    setToast({
      id: Date.now(),
      message: `Muted "${item.title}"`,
      tone: 'info',
      actionLabel: 'Undo',
      onAction: () => void toggleMute(item.id),
    });
  };

  const handleIgnore = (item: Assignment) => {
    void toggleIgnore(item.id);
    setToast({
      id: Date.now(),
      message: `Ignored "${item.title}"`,
      tone: 'info',
      actionLabel: 'Undo',
      onAction: () => void toggleIgnore(item.id),
    });
  };

  const statusText = isSyncing
    ? 'Syncing...'
    : syncMeta.status === 'auth_required'
      ? 'Sign-in required'
      : syncMeta.status === 'error'
        ? 'Sync failed'
        : syncMeta.lastSyncAt
          ? `Synced ${new Date(syncMeta.lastSyncAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}`
          : 'Not synced yet';

  const statusDot =
    syncMeta.status === 'auth_required'
      ? 'bg-[var(--warning)]'
      : syncMeta.status === 'error'
        ? 'bg-[var(--danger)]'
        : isSyncing
          ? 'bg-[var(--accent)]'
          : syncMeta.lastSyncAt
            ? 'bg-[var(--success)]'
            : 'bg-[var(--text-muted)]';

  return (
    <div className="h-screen w-full min-w-[320px] bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col overflow-hidden">
      {/* Header */}
      <header className="p-4 border-b border-[var(--border-default)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h1 className="text-[16px] font-semibold leading-[1.3] truncate">
            SCELE-Reminder
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <span className={`w-2 h-2 rounded-[var(--radius-pill)] shrink-0 ${statusDot}`} />
            <span className="text-[12px] leading-[1.3] text-[var(--text-muted)] truncate">
              {statusText}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Tooltip
            content={
              settings.sceleTheme.enabled
                ? 'Disable SCELE page theme'
                : 'Enable SCELE page theme'
            }
            align="right"
          >
            <Button
              variant="ghost"
              size="icon"
              active={settings.sceleTheme.enabled}
              onClick={() =>
                void updateSettings({
                  sceleTheme: {
                    ...settings.sceleTheme,
                    enabled: !settings.sceleTheme.enabled,
                  },
                })
              }
              aria-label={
                settings.sceleTheme.enabled
                  ? 'Disable SCELE page theme'
                  : 'Enable SCELE page theme'
              }
            >
              <Palette className="w-4 h-4" />
            </Button>
          </Tooltip>

          <Tooltip content="Sync assignments" align="right">
            <Button
              variant="ghost"
              size="icon"
              disabled={isSyncing}
              onClick={() => void triggerSync(false)}
              aria-label="Sync assignments"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            </Button>
          </Tooltip>

          <Tooltip content="Open settings" align="right">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => openDashboard('#settings')}
              aria-label="Open settings"
            >
              <Settings className="w-4 h-4" />
            </Button>
          </Tooltip>
        </div>
      </header>

      {/* Status Notices */}
      {syncMeta.status === 'auth_required' && (
        <div className="px-4 pt-4 shrink-0">
          <Card className="bg-[var(--warning-soft)] border-[var(--border-default)] flex items-start justify-between gap-3">
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-[var(--warning)] shrink-0 mt-1" />
              <div className="min-w-0">
                <p className="text-[12px] font-semibold leading-[1.3] text-[var(--warning-text)]">
                  SCELE session expired
                </p>
                <p className="text-[12px] leading-[1.5] text-[var(--warning-text)] mt-1">
                  Sign in to SCELE, then click Sync to refresh your tasks.
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void openSceleSmart(`${SCELE_ORIGIN}/my/`)}
            >
              Sign in
            </Button>
          </Card>
        </div>
      )}

      {syncMeta.status === 'error' && syncMeta.errorMessage && (
        <div className="px-4 pt-4 shrink-0">
          <Card className="bg-[var(--danger-soft)] border-[var(--border-default)] flex items-start justify-between gap-3">
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-1" />
              <p className="text-[12px] leading-[1.5] text-[var(--danger-text)]">
                {syncMeta.errorMessage}. Check your connection and try syncing again.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void triggerSync(false)}
            >
              Retry
            </Button>
          </Card>
        </div>
      )}

      {/* Search & Course Filter */}
      {!loading && upcoming.length > 0 && (
        <div className="p-4 pb-0 flex flex-col gap-2 shrink-0">
          <Input
            inputSize="sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClear={() => setSearch('')}
            placeholder="Search tasks or courses"
            aria-label="Search tasks or courses"
            leadingIcon={<Search className="w-4 h-4" />}
          />

          {courses.length > 1 && (
            <Select
              selectSize="sm"
              value={activeCourseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              aria-label="Filter by course"
            >
              <option value="all">All courses ({courses.length})</option>
              {courses.map((course) => (
                <option key={course} value={course}>
                  {course}
                </option>
              ))}
            </Select>
          )}
        </div>
      )}

      {/* Task List */}
      <main className="flex-1 p-4 overflow-y-auto space-y-6">
        {loading ? (
          <Card className="flex items-center gap-3">
            <RefreshCw className="w-4 h-4 animate-spin text-[var(--accent)] shrink-0" />
            <p className="text-[14px] text-[var(--text-secondary)]">
              Loading your upcoming tasks...
            </p>
          </Card>
        ) : upcoming.length === 0 ? (
          <Card className="space-y-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[var(--success)] shrink-0 mt-1" />
              <div className="space-y-1 min-w-0">
                <p className="text-[16px] font-semibold leading-[1.3] text-[var(--text-primary)]">
                  All caught up
                </p>
                <p className="text-[12px] leading-[1.5] text-[var(--text-secondary)]">
                  No upcoming assignments right now. Open the dashboard to view past
                  submissions or download course PDFs.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={isSyncing}
                onClick={() => void triggerSync(false)}
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                Check for updates
              </Button>
            </div>
          </Card>
        ) : filtered.length === 0 ? (
          <Card className="space-y-3">
            <div className="space-y-1">
              <p className="text-[14px] font-semibold leading-[1.3] text-[var(--text-primary)]">
                No matching tasks
              </p>
              <p className="text-[12px] leading-[1.5] text-[var(--text-secondary)]">
                No upcoming tasks match your current search or course filter.
              </p>
            </div>
            {hasActiveFilter && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setCourseFilter('all');
                }}
              >
                Clear filters
              </Button>
            )}
          </Card>
        ) : (
          URGENCY_SECTIONS.map((section) => {
            const items = grouped[section.key];
            if (items.length === 0) return null;

            return (
              <section key={section.key} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[12px] font-semibold uppercase tracking-wide leading-[1.3] text-[var(--text-secondary)]">
                    {section.label}
                  </h2>
                  <Badge tone={section.badgeTone}>{items.length}</Badge>
                </div>

                <Card padded={false} className="divide-y divide-[var(--border-default)]">
                  {items.map((item) => {
                    const isToday = section.key === 'due_today';
                    const isDraft = item.submissionStatus === 'draft';

                    return (
                      <div
                        key={item.id}
                        className="group p-4 flex items-start justify-between gap-3 hover:bg-[var(--bg-subtle)] transition-colors duration-150"
                      >
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          <span
                            className={`mt-2 w-2 h-2 rounded-[var(--radius-pill)] shrink-0 ${
                              isDraft ? 'bg-[var(--warning)]' : section.dotColor
                            }`}
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <a
                              href={item.url}
                              onClick={(e) => handleLinkClick(e, item.url)}
                              className="block text-[14px] font-medium leading-[1.3] text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors duration-150 line-clamp-2"
                            >
                              {item.title}
                            </a>
                            <p className="text-[12px] leading-[1.5] text-[var(--text-muted)] truncate">
                              {item.courseName}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <span
                                className={`text-[12px] font-medium tabular-nums leading-[1.3] ${
                                  isToday
                                    ? 'text-[var(--warning-text)]'
                                    : 'text-[var(--text-secondary)]'
                                }`}
                              >
                                {formatCountdown(item.dueAt, now)}
                              </span>
                              <span className="text-[12px] text-[var(--text-muted)] tabular-nums leading-[1.3]">
                                ·{' '}
                                {new Date(item.dueAt).toLocaleString([], {
                                  weekday: 'short',
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              {isDraft && <Badge tone="warning">Draft</Badge>}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <Tooltip content="Mute reminders" align="right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleMute(item)}
                              aria-label={`Mute reminders for ${item.title}`}
                            >
                              <BellOff className="w-4 h-4" />
                            </Button>
                          </Tooltip>
                          <Tooltip content="Ignore assignment (e.g. another class)" align="right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleIgnore(item)}
                              aria-label={`Ignore ${item.title}`}
                            >
                              <EyeOff className="w-4 h-4" />
                            </Button>
                          </Tooltip>
                        </div>
                      </div>
                    );
                  })}
                </Card>
              </section>
            );
          })
        )}
      </main>

      {/* Footer */}
      <footer className="p-4 border-t border-[var(--border-default)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 shrink-0">
        <span className="text-[12px] leading-[1.3] text-[var(--text-muted)] tabular-nums">
          {hasActiveFilter
            ? `${filtered.length} of ${upcoming.length} upcoming`
            : `${upcoming.length} upcoming`}
        </span>
        <Button variant="primary" size="sm" onClick={() => openDashboard()}>
          Open dashboard
          <ArrowUpRight className="w-4 h-4" />
        </Button>
      </footer>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
