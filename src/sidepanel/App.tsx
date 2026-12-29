import {
  ArrowUpRight,
  BellOff,
  CheckCircle2,
  EyeOff,
  Palette,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { type MouseEvent, useEffect, useMemo, useState } from 'react';
import { useSceleData } from '../hooks/useSceleData';
import { SCELE_ORIGIN, sanitizeSceleUrl } from '../lib/moodleParser';
import { formatCountdown, getUrgencyGroup, isCourseHidden } from '../lib/reminders';
import type { Assignment } from '../types/assignment';

type UpcomingUrgency = 'due_today' | 'this_week' | 'later';

const URGENCY_SECTIONS: {
  key: UpcomingUrgency;
  label: string;
  dotClass: string;
  badgeClass: string;
}[] = [
  {
    key: 'due_today',
    label: 'Due Today',
    dotClass: 'bg-[#E37400] dark:bg-[#FDD663]',
    badgeClass:
      'bg-[#FEF7E0] dark:bg-[#3A2E14] text-[#B06000] dark:text-[#FDD663]',
  },
  {
    key: 'this_week',
    label: 'This Week',
    dotClass: 'bg-[#0B57D0] dark:bg-[#A8C7FA]',
    badgeClass:
      'bg-[#E8F0FE] dark:bg-[#1A2D4A] text-[#0B57D0] dark:text-[#A8C7FA]',
  },
  {
    key: 'later',
    label: 'Later',
    dotClass: 'bg-[#5F6368] dark:bg-[#9AA0A6]',
    badgeClass:
      'bg-[#E9EEF6] dark:bg-[#282A2C] text-[#444746] dark:text-[#C4C7C5]',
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

  // Keep countdowns and due_today/upcoming boundaries fresh while side panel stays open
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Side Panel focuses on upcoming (not past-due) unsubmitted, non-muted, non-ignored tasks
  // from active (non-hidden) courses; past/overdue/submitted/ignored items remain on the Dashboard.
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

  // Reset course filter if the selected course no longer has upcoming tasks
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

  const openDashboard = () => {
    void chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
  };

  const handleLinkClick = (e: MouseEvent<HTMLAnchorElement>, url: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    void openSceleSmart(url);
  };

  return (
    <div className="h-screen w-full bg-[#F8FAFD] dark:bg-[#131314] text-[#1F1F1F] dark:text-[#E3E3E3] flex flex-col overflow-hidden">
      {/* Header */}
      <header className="px-4 pt-3.5 pb-2.5 flex items-center justify-between shrink-0">
        <div className="min-w-0">
          <h1 className="font-google-display text-[16px] font-medium tracking-[-0.01em] truncate">
            SCELE Tasks
          </h1>
          <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5 truncate">
            {isSyncing
              ? 'Syncing...'
              : syncMeta.lastSyncAt
                ? `Synced ${new Date(syncMeta.lastSyncAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : 'Not synced yet'}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() =>
              void updateSettings({
                sceleTheme: {
                  ...settings.sceleTheme,
                  enabled: !settings.sceleTheme.enabled,
                },
              })
            }
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              settings.sceleTheme.enabled
                ? 'bg-[#C2E7FF] dark:bg-[#004A77] text-[#001D35] dark:text-[#C2E7FF]'
                : 'text-[#444746] dark:text-[#C4C7C5] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C]'
            }`}
            title={
              settings.sceleTheme.enabled
                ? 'Disable custom SCELE theme'
                : 'Enable custom SCELE theme'
            }
          >
            <Palette className="w-4 h-4" />
          </button>
          <button
            onClick={() => void triggerSync(false)}
            disabled={isSyncing}
            className="p-2 rounded-full text-[#444746] dark:text-[#C4C7C5] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C] disabled:opacity-40 transition-colors cursor-pointer"
            title="Sync now"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {/* Auth Notice */}
      {syncMeta.status === 'auth_required' && (
        <div className="mx-3 mb-2.5 px-3.5 py-2.5 rounded-2xl bg-[#E9EEF6] dark:bg-[#282A2C] flex items-center justify-between gap-2 shrink-0">
          <span className="text-xs text-[#444746] dark:text-[#C4C7C5]">
            SCELE session expired
          </span>
          <button
            onClick={() => void openSceleSmart(`${SCELE_ORIGIN}/my/`)}
            className="text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA] hover:underline cursor-pointer shrink-0"
          >
            Sign in
          </button>
        </div>
      )}

      {/* Search & Course Filter */}
      {!loading && upcoming.length > 0 && (
        <div className="px-3 pb-2.5 space-y-2 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#5F6368] dark:text-[#9AA0A6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks or courses..."
              aria-label="Search tasks or courses"
              className="w-full pl-8 pr-8 py-1.5 rounded-full text-xs bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#2E3033] text-[#1F1F1F] dark:text-[#E3E3E3] placeholder:text-[#5F6368] dark:placeholder:text-[#9AA0A6] focus:outline-none focus:border-[#0B57D0] dark:focus:border-[#A8C7FA] transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="p-1 rounded-full text-[#5F6368] dark:text-[#9AA0A6] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C] absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {courses.length > 1 && (
            <select
              value={activeCourseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              aria-label="Filter by course"
              className="w-full px-3 py-1.5 rounded-full text-xs bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#2E3033] text-[#1F1F1F] dark:text-[#E3E3E3] focus:outline-none focus:border-[#0B57D0] dark:focus:border-[#A8C7FA] transition-colors cursor-pointer truncate"
            >
              <option value="all">All courses ({courses.length})</option>
              {courses.map((course) => (
                <option key={course} value={course}>
                  {course}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Task List */}
      <main className="flex-1 px-3 pb-3 overflow-y-auto space-y-4">
        {loading ? (
          <div className="py-16 text-center text-xs text-[#5F6368] dark:text-[#9AA0A6]">
            Loading...
          </div>
        ) : upcoming.length === 0 ? (
          <div className="py-12 px-4 rounded-3xl bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#2E3033] text-center space-y-1.5">
            <CheckCircle2 className="w-7 h-7 text-[#188038] dark:text-[#81C995] mx-auto stroke-[1.75]" />
            <p className="font-google-display text-[14px] font-medium">All caught up</p>
            <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
              No upcoming assignments right now.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-10 px-4 rounded-3xl bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#2E3033] text-center space-y-2">
            <p className="font-google-display text-[13px] font-medium">
              No matching tasks
            </p>
            <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
              Try adjusting your search or course filter.
            </p>
            {hasActiveFilter && (
              <button
                onClick={() => {
                  setSearch('');
                  setCourseFilter('all');
                }}
                className="mt-1 px-3 py-1 rounded-full text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA] bg-[#E8F0FE] dark:bg-[#1A2D4A] hover:opacity-90 transition-opacity cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          URGENCY_SECTIONS.map((section) => {
            const items = grouped[section.key];
            if (items.length === 0) return null;

            return (
              <section key={section.key} className="space-y-1.5">
                <div className="px-1.5 flex items-center justify-between">
                  <h2 className="text-[11px] font-medium uppercase tracking-wider text-[#5F6368] dark:text-[#9AA0A6]">
                    {section.label}
                  </h2>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium tabular-nums ${section.badgeClass}`}
                  >
                    {items.length}
                  </span>
                </div>

                <div className="rounded-3xl bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#2E3033] divide-y divide-[#ECEFF1] dark:divide-[#2E3033] overflow-hidden">
                  {items.map((item) => {
                    const isToday = section.key === 'due_today';
                    const isDraft = item.submissionStatus === 'draft';

                    return (
                      <div
                        key={item.id}
                        className="group flex items-start gap-2.5 px-3.5 py-3 hover:bg-[#F2F6FC] dark:hover:bg-[#282A2C] transition-colors"
                      >
                        <span
                          className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                            isDraft
                              ? 'bg-[#E37400] dark:bg-[#FDD663]'
                              : section.dotClass
                          }`}
                        />
                        <a
                          href={item.url}
                          onClick={(e) => handleLinkClick(e, item.url)}
                          className="min-w-0 flex-1"
                        >
                          <p className="text-[13px] font-medium leading-snug line-clamp-2 hover:text-[#0B57D0] dark:hover:text-[#A8C7FA] transition-colors">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] truncate mt-0.5">
                            {item.courseName}
                            {isDraft ? ' · Draft' : ''}
                          </p>
                        </a>

                        <div className="shrink-0 flex flex-col items-end gap-1 mt-0.5">
                          <div className="text-right">
                            <p
                              className={`text-[11px] font-medium tabular-nums ${
                                isToday
                                  ? 'text-[#B06000] dark:text-[#FDD663]'
                                  : 'text-[#1F1F1F] dark:text-[#E3E3E3]'
                              }`}
                            >
                              {formatCountdown(item.dueAt, now)}
                            </p>
                            <p className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6] tabular-nums mt-0.5">
                              {new Date(item.dueAt).toLocaleString([], {
                                weekday: 'short',
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          </div>

                          <div className="flex items-center gap-0.5 opacity-55 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => void toggleMute(item.id)}
                              title="Mute reminders / mark done"
                              aria-label={`Mute ${item.title}`}
                              className="p-1 rounded-full text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F1F1F] dark:hover:text-[#E3E3E3] hover:bg-[#E1E5EA] dark:hover:bg-[#333537] transition-colors cursor-pointer"
                            >
                              <BellOff className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleIgnore(item.id)}
                              title="Ignore assignment (e.g. submission for another class)"
                              aria-label={`Ignore ${item.title}`}
                              className="p-1 rounded-full text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F1F1F] dark:hover:text-[#E3E3E3] hover:bg-[#E1E5EA] dark:hover:bg-[#333537] transition-colors cursor-pointer"
                            >
                              <EyeOff className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })
        )}
      </main>

      {/* Footer */}
      <footer className="px-4 py-2.5 border-t border-[#E0E3E7] dark:border-[#2E3033] flex items-center justify-between shrink-0">
        <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] tabular-nums">
          {hasActiveFilter
            ? `${filtered.length} of ${upcoming.length} upcoming`
            : `${upcoming.length} upcoming`}
        </span>
        <button
          onClick={openDashboard}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C] transition-colors cursor-pointer"
        >
          Open dashboard
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </footer>
    </div>
  );
}
