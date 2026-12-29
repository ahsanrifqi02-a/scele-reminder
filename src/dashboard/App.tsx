import { BookOpen, Moon, Palette, RefreshCw, Search, Settings, Sun } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSceleData } from '../hooks/useSceleData';
import { SCELE_ORIGIN } from '../lib/moodleParser';
import { getUrgencyGroup, isCourseHidden } from '../lib/reminders';
import type { Assignment, UrgencyGroup } from '../types/assignment';
import { AssignmentCard } from './components/AssignmentCard';
import { CalendarView } from './components/CalendarView';
import {
  CourseSelectorModal,
  type SelectableCourse,
} from './components/CourseSelectorModal';
import { MaterialsView } from './components/MaterialsView';
import { SceleThemeModal } from './components/SceleThemeModal';
import { SettingsModal } from './components/SettingsModal';

const SECTION_META: { key: UrgencyGroup; label: string }[] = [
  { key: 'overdue', label: 'Overdue' },
  { key: 'due_today', label: 'Today' },
  { key: 'this_week', label: 'This week' },
  { key: 'later', label: 'Upcoming' },
  { key: 'submitted', label: 'Submitted' },
];

export function App() {
  const {
    assignmentList,
    courses: enrolledCourses,
    courseMaterialPrefs,
    downloadedMaterials,
    settings,
    syncMeta,
    loading,
    triggerSync,
    updateSettings,
    toggleMute,
    toggleIgnore,
    updateCourseMaterialPrefs,
    recordDownloadedMaterials,
    sendTestNotification,
  } = useSceleData();

  const [view, setView] = useState<'timeline' | 'calendar' | 'materials'>('timeline');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [showIgnored, setShowIgnored] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [showCourseSelector, setShowCourseSelector] = useState(false);

  const allSelectableCourses = useMemo<SelectableCourse[]>(() => {
    const now = Date.now();
    const map = new Map<string, SelectableCourse>();

    for (const c of enrolledCourses) {
      if (!c.name) continue;
      if (!map.has(c.name)) {
        map.set(c.name, { name: c.name, totalCount: 0, upcomingCount: 0 });
      }
    }

    for (const a of assignmentList) {
      if (!a.courseName) continue;
      const entry = map.get(a.courseName) ?? {
        name: a.courseName,
        totalCount: 0,
        upcomingCount: 0,
      };
      entry.totalCount += 1;
      if (
        !a.ignored &&
        a.submissionStatus !== 'submitted' &&
        a.dueAt >= now
      ) {
        entry.upcomingCount += 1;
      }
      map.set(a.courseName, entry);
    }

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [enrolledCourses, assignmentList]);

  const activeCourseCount = useMemo(
    () =>
      allSelectableCourses.filter(
        (c) => !isCourseHidden(c.name, settings.hiddenCourses)
      ).length,
    [allSelectableCourses, settings.hiddenCourses]
  );

  const hasHiddenCourses =
    allSelectableCourses.length > 0 &&
    activeCourseCount < allSelectableCourses.length;

  const visibleAssignments = useMemo(
    () =>
      assignmentList.filter(
        (a) => !isCourseHidden(a.courseName, settings.hiddenCourses)
      ),
    [assignmentList, settings.hiddenCourses]
  );

  const visibleEnrolledCourses = useMemo(
    () =>
      enrolledCourses.filter(
        (c) => !isCourseHidden(c.name, settings.hiddenCourses)
      ),
    [enrolledCourses, settings.hiddenCourses]
  );

  const ignoredCount = useMemo(
    () => visibleAssignments.filter((a) => a.ignored).length,
    [visibleAssignments]
  );

  const courses = useMemo(() => {
    const set = new Set<string>();
    for (const a of visibleAssignments) {
      if (a.courseName) set.add(a.courseName);
    }
    return Array.from(set).sort();
  }, [visibleAssignments]);

  const activeCourseFilter =
    courseFilter !== 'all' && courses.includes(courseFilter)
      ? courseFilter
      : 'all';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    return visibleAssignments.filter((a) => {
      if (showIgnored) {
        if (!a.ignored) return false;
      } else {
        if (a.ignored) return false;
        if (settings.hidePastAssignments && a.dueAt < now) return false;
      }
      if (activeCourseFilter !== 'all' && a.courseName !== activeCourseFilter) return false;
      if (
        q &&
        !a.title.toLowerCase().includes(q) &&
        !a.courseName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    visibleAssignments,
    activeCourseFilter,
    search,
    settings.hidePastAssignments,
    showIgnored,
  ]);

  const grouped = useMemo(() => {
    const map: Record<UrgencyGroup, Assignment[]> = {
      overdue: [],
      due_today: [],
      this_week: [],
      later: [],
      submitted: [],
    };
    for (const a of filtered) {
      map[getUrgencyGroup(a)].push(a);
    }
    return map;
  }, [filtered]);

  const isSyncing = syncMeta.status === 'syncing';

  return (
    <div className="min-h-screen bg-[#F8FAFD] dark:bg-[#131314] text-[#1F1F1F] dark:text-[#E3E3E3]">
      {/* Google Workspace App Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E0E3E7] dark:border-[#2E3033] bg-[#F8FAFD]/90 dark:bg-[#131314]/90 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-5 py-3 flex items-center justify-between gap-4">
          <div>
            <h1 className="font-google-display text-[19px] font-medium tracking-[-0.01em]">
              SCELE Tasks
            </h1>
            <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
              {syncMeta.lastSyncAt
                ? `Synced ${new Date(syncMeta.lastSyncAt).toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : 'Not synced yet'}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => void triggerSync(false)}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] hover:opacity-90 text-xs font-medium disabled:opacity-50 transition-opacity cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'Syncing' : 'Sync'}
            </button>

            <button
              onClick={() =>
                void updateSettings({
                  theme: settings.theme === 'dark' ? 'light' : 'dark',
                })
              }
              className="p-2 rounded-full text-[#444746] dark:text-[#C4C7C5] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C] transition-colors cursor-pointer"
              title="Toggle appearance"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              onClick={() => setShowThemeModal(true)}
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                settings.sceleTheme.enabled
                  ? 'bg-[#C2E7FF] dark:bg-[#004A77] text-[#001D35] dark:text-[#C2E7FF]'
                  : 'text-[#444746] dark:text-[#C4C7C5] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C]'
              }`}
              title="Customize SCELE page theme"
            >
              <Palette className="w-4 h-4" />
            </button>

            <button
              onClick={() => setShowSettings(true)}
              className="p-2 rounded-full text-[#444746] dark:text-[#C4C7C5] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C] transition-colors cursor-pointer"
              title="Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 py-6 space-y-6">
        {/* Session Expired Notice */}
        {syncMeta.status === 'auth_required' && (
          <div className="px-5 py-3.5 rounded-2xl bg-[#E9EEF6] dark:bg-[#282A2C] flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#444746] dark:text-[#C4C7C5]">
              Your SCELE session expired. Sign in to{' '}
              <span className="text-[#1F1F1F] dark:text-[#E3E3E3] font-medium">
                scele.cs.ui.ac.id
              </span>{' '}
              and sync again.
            </p>
            <a
              href={`${SCELE_ORIGIN}/my/`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA] hover:underline"
            >
              Sign in to SCELE
            </a>
          </div>
        )}

        {/* Google Pill Search & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {view !== 'materials' ? (
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
              <div className="relative flex-1 max-w-[260px]">
                <Search className="w-4 h-4 text-[#5F6368] dark:text-[#9AA0A6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search assignments"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-full bg-[#E9EEF6] dark:bg-[#282A2C] text-sm placeholder:text-[#5F6368] dark:placeholder:text-[#9AA0A6] border border-transparent focus:bg-white dark:focus:bg-[#1E1F20] focus:border-[#DADCE0] dark:focus:border-[#3C4043] transition-colors"
                />
              </div>

              <select
                value={activeCourseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                className="px-4 py-2 rounded-full bg-[#E9EEF6] dark:bg-[#282A2C] text-sm text-[#1F1F1F] dark:text-[#E3E3E3] max-w-[210px] border border-transparent"
              >
                <option value="all">All courses</option>
                {courses.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setShowCourseSelector(true)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  hasHiddenCourses
                    ? 'bg-[#C2E7FF] dark:bg-[#004A77] text-[#001D35] dark:text-[#C2E7FF]'
                    : 'bg-[#E9EEF6] dark:bg-[#282A2C] text-[#444746] dark:text-[#C4C7C5] hover:bg-[#DCE4F0] dark:hover:bg-[#333537]'
                }`}
                title="Choose which courses you are currently taking"
              >
                <BookOpen className="w-3.5 h-3.5" />
                {hasHiddenCourses
                  ? `Courses (${activeCourseCount}/${allSelectableCourses.length})`
                  : 'My courses'}
              </button>

              <button
                onClick={() =>
                  void updateSettings({
                    hidePastAssignments: !settings.hidePastAssignments,
                  })
                }
                className={`px-3.5 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  settings.hidePastAssignments && !showIgnored
                    ? 'bg-[#C2E7FF] dark:bg-[#004A77] text-[#001D35] dark:text-[#C2E7FF]'
                    : 'bg-[#E9EEF6] dark:bg-[#282A2C] text-[#444746] dark:text-[#C4C7C5] hover:bg-[#DCE4F0] dark:hover:bg-[#333537]'
                }`}
              >
                {settings.hidePastAssignments ? 'Past hidden' : 'Hide past'}
              </button>

              {(ignoredCount > 0 || showIgnored) && (
                <button
                  onClick={() => setShowIgnored((v) => !v)}
                  className={`px-3.5 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    showIgnored
                      ? 'bg-[#C2E7FF] dark:bg-[#004A77] text-[#001D35] dark:text-[#C2E7FF]'
                      : 'bg-[#E9EEF6] dark:bg-[#282A2C] text-[#444746] dark:text-[#C4C7C5] hover:bg-[#DCE4F0] dark:hover:bg-[#333537]'
                  }`}
                >
                  Ignored ({ignoredCount})
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 flex-1">
              <button
                onClick={() => setShowCourseSelector(true)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  hasHiddenCourses
                    ? 'bg-[#C2E7FF] dark:bg-[#004A77] text-[#001D35] dark:text-[#C2E7FF]'
                    : 'bg-[#E9EEF6] dark:bg-[#282A2C] text-[#444746] dark:text-[#C4C7C5] hover:bg-[#DCE4F0] dark:hover:bg-[#333537]'
                }`}
                title="Choose which courses you are currently taking"
              >
                <BookOpen className="w-3.5 h-3.5" />
                {hasHiddenCourses
                  ? `Courses (${activeCourseCount}/${allSelectableCourses.length})`
                  : 'My courses'}
              </button>
            </div>
          )}

          <div className="inline-flex rounded-full bg-[#E9EEF6] dark:bg-[#282A2C] p-0.5 text-xs">
            <button
              onClick={() => setView('timeline')}
              className={`px-4 py-1.5 rounded-full font-medium transition-colors cursor-pointer ${
                view === 'timeline'
                  ? 'bg-[#C2E7FF] dark:bg-[#004A77] text-[#001D35] dark:text-[#C2E7FF]'
                  : 'text-[#444746] dark:text-[#C4C7C5]'
              }`}
            >
              List
            </button>
            <button
              onClick={() => setView('calendar')}
              className={`px-4 py-1.5 rounded-full font-medium transition-colors cursor-pointer ${
                view === 'calendar'
                  ? 'bg-[#C2E7FF] dark:bg-[#004A77] text-[#001D35] dark:text-[#C2E7FF]'
                  : 'text-[#444746] dark:text-[#C4C7C5]'
              }`}
            >
              Calendar
            </button>
            <button
              onClick={() => setView('materials')}
              className={`px-4 py-1.5 rounded-full font-medium transition-colors cursor-pointer ${
                view === 'materials'
                  ? 'bg-[#C2E7FF] dark:bg-[#004A77] text-[#001D35] dark:text-[#C2E7FF]'
                  : 'text-[#444746] dark:text-[#C4C7C5]'
              }`}
            >
              Materials
            </button>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="py-16 text-center text-xs text-[#5F6368] dark:text-[#9AA0A6]">
            Loading assignments...
          </div>
        ) : view === 'materials' ? (
          <MaterialsView
            courses={visibleEnrolledCourses}
            courseMaterialPrefs={courseMaterialPrefs}
            downloadedMaterials={downloadedMaterials}
            isSyncing={isSyncing}
            onSync={() => triggerSync(false)}
            onUpdateCoursePrefs={updateCourseMaterialPrefs}
            onRecordDownloaded={recordDownloadedMaterials}
          />
        ) : view === 'calendar' ? (
          <CalendarView assignments={filtered} />
        ) : filtered.length === 0 ? (
          <div className="py-16 px-6 text-center bg-white dark:bg-[#1E1F20] rounded-3xl border border-[#E0E3E7] dark:border-[#2E3033] space-y-2">
            <p className="font-google-display text-base font-medium">
              {showIgnored
                ? 'No ignored assignments'
                : hasHiddenCourses && activeCourseCount === 0
                ? 'No courses selected'
                : 'No assignments'}
            </p>
            <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
              {showIgnored
                ? 'Assignments you ignore (such as submissions for another class) will appear here.'
                : hasHiddenCourses && activeCourseCount === 0
                ? 'Open My courses to select the courses you are taking this semester.'
                : 'Sign in to scele.cs.ui.ac.id and press Sync to load your deadlines.'}
            </p>
            {hasHiddenCourses && activeCourseCount === 0 && (
              <button
                onClick={() => setShowCourseSelector(true)}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] text-xs font-medium hover:opacity-90 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Choose my courses
              </button>
            )}
          </div>
        ) : showIgnored ? (
          <section className="space-y-2">
            <div className="px-2 flex items-center justify-between">
              <div>
                <h2 className="font-google-display text-[13px] font-medium text-[#444746] dark:text-[#C4C7C5]">
                  Ignored assignments
                </h2>
                <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                  Hidden from your dashboard, side panel, badge, and notifications.
                </p>
              </div>
              <span className="text-xs text-[#5F6368] dark:text-[#9AA0A6] tabular-nums">
                {filtered.length}
              </span>
            </div>
            <div className="rounded-3xl bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#2E3033] divide-y divide-[#ECEFF1] dark:divide-[#2E3033] overflow-hidden">
              {filtered.map((a) => (
                <AssignmentCard
                  key={a.id}
                  assignment={a}
                  onToggleMute={(id) => void toggleMute(id)}
                  onToggleIgnore={(id) => void toggleIgnore(id)}
                />
              ))}
            </div>
          </section>
        ) : (
          <div className="space-y-6">
            {SECTION_META.map((sec) => {
              const items = grouped[sec.key];
              if (items.length === 0) return null;
              return (
                <section key={sec.key} className="space-y-2">
                  <div className="px-2 flex items-center justify-between">
                    <h2 className="font-google-display text-[13px] font-medium text-[#444746] dark:text-[#C4C7C5]">
                      {sec.label}
                    </h2>
                    <span className="text-xs text-[#5F6368] dark:text-[#9AA0A6] tabular-nums">
                      {items.length}
                    </span>
                  </div>
                  <div className="rounded-3xl bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#2E3033] divide-y divide-[#ECEFF1] dark:divide-[#2E3033] overflow-hidden">
                    {items.map((a) => (
                      <AssignmentCard
                        key={a.id}
                        assignment={a}
                        onToggleMute={(id) => void toggleMute(id)}
                        onToggleIgnore={(id) => void toggleIgnore(id)}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>

      {showSettings && (
        <SettingsModal
          settings={settings}
          onUpdate={updateSettings}
          onTestNotification={sendTestNotification}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showThemeModal && (
        <SceleThemeModal
          sceleTheme={settings.sceleTheme}
          onChange={(sceleTheme) => updateSettings({ sceleTheme })}
          onClose={() => setShowThemeModal(false)}
        />
      )}

      {showCourseSelector && (
        <CourseSelectorModal
          courses={allSelectableCourses}
          hiddenCourses={settings.hiddenCourses}
          onChange={(hiddenCourses) => updateSettings({ hiddenCourses })}
          onClose={() => setShowCourseSelector(false)}
        />
      )}
    </div>
  );
}
