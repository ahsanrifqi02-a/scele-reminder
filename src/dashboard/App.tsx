import {
  AlertCircle,
  Calendar,
  EyeOff,
  FolderDown,
  ListChecks,
  Moon,
  Palette,
  RefreshCw,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  Tabs,
  Toast,
  Tooltip,
  type BadgeTone,
  type ToastData,
} from '../components/ui';
import { useSceleData } from '../hooks/useSceleData';
import { SCELE_ORIGIN } from '../lib/moodleParser';
import { getUrgencyGroup } from '../lib/reminders';
import type { Assignment, UrgencyGroup } from '../types/assignment';
import { AssignmentCard } from './components/AssignmentCard';
import { CalendarView } from './components/CalendarView';
import { MaterialsView } from './components/MaterialsView';
import { SceleThemeModal } from './components/SceleThemeModal';
import { SettingsModal } from './components/SettingsModal';

const SECTION_META: { key: UrgencyGroup; label: string; tone: BadgeTone }[] = [
  { key: 'overdue', label: 'Overdue', tone: 'danger' },
  { key: 'due_today', label: 'Due Today', tone: 'warning' },
  { key: 'this_week', label: 'This Week', tone: 'primary' },
  { key: 'later', label: 'Upcoming', tone: 'neutral' },
  { key: 'submitted', label: 'Submitted', tone: 'success' },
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
  const [showSettings, setShowSettings] = useState(
    () => window.location.hash === '#settings'
  );
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);

  useEffect(() => {
    if (window.location.hash === '#settings') {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const ignoredCount = useMemo(
    () => assignmentList.filter((a) => a.ignored).length,
    [assignmentList]
  );

  const courses = useMemo(() => {
    const set = new Set<string>();
    for (const a of assignmentList) {
      if (a.courseName) set.add(a.courseName);
    }
    return Array.from(set).sort();
  }, [assignmentList]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    return assignmentList.filter((a) => {
      if (showIgnored) {
        if (!a.ignored) return false;
      } else {
        if (a.ignored) return false;
        if (settings.hidePastAssignments && a.dueAt < now) return false;
      }
      if (courseFilter !== 'all' && a.courseName !== courseFilter) return false;
      if (
        q &&
        !a.title.toLowerCase().includes(q) &&
        !a.courseName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [assignmentList, courseFilter, search, settings.hidePastAssignments, showIgnored]);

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
  const hasFilters = search.trim().length > 0 || courseFilter !== 'all';

  const handleToggleMute = (id: string) => {
    const target = assignmentList.find((a) => a.id === id);
    void toggleMute(id);
    if (!target) return;
    setToast({
      id: Date.now(),
      message: target.muted
        ? `Unmuted "${target.title}"`
        : `Muted "${target.title}"`,
      tone: 'info',
      actionLabel: 'Undo',
      onAction: () => void toggleMute(id),
    });
  };

  const handleToggleIgnore = (id: string) => {
    const target = assignmentList.find((a) => a.id === id);
    void toggleIgnore(id);
    if (!target) return;
    setToast({
      id: Date.now(),
      message: target.ignored
        ? `Restored "${target.title}"`
        : `Ignored "${target.title}"`,
      tone: 'info',
      actionLabel: 'Undo',
      onAction: () => void toggleIgnore(id),
    });
  };

  const statusText = isSyncing
    ? 'Syncing...'
    : syncMeta.status === 'auth_required'
      ? 'Sign-in required'
      : syncMeta.status === 'error'
        ? 'Sync failed'
        : syncMeta.lastSyncAt
          ? `Synced ${new Date(syncMeta.lastSyncAt).toLocaleString([], {
              month: 'short',
              day: 'numeric',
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
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Persistent App Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="max-w-[880px] mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[20px] font-semibold leading-[1.3] tracking-[-0.01em] truncate">
              SCELE-Reminder
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <span className={`w-2 h-2 rounded-[var(--radius-pill)] shrink-0 ${statusDot}`} />
              <span className="text-[12px] leading-[1.3] text-[var(--text-muted)]">
                {statusText}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="primary"
              size="md"
              disabled={isSyncing}
              onClick={() => void triggerSync(false)}
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'Syncing' : 'Sync'}
            </Button>

            <Tooltip
              content={
                settings.theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              align="right"
            >
              <Button
                variant="ghost"
                size="icon"
                onClick={() =>
                  void updateSettings({
                    theme: settings.theme === 'dark' ? 'light' : 'dark',
                  })
                }
                aria-label={
                  settings.theme === 'dark'
                    ? 'Switch to light mode'
                    : 'Switch to dark mode'
                }
              >
                {settings.theme === 'dark' ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </Button>
            </Tooltip>

            <Tooltip content="Customize SCELE page theme" align="right">
              <Button
                variant="ghost"
                size="icon"
                active={settings.sceleTheme.enabled}
                onClick={() => setShowThemeModal(true)}
                aria-label="Customize SCELE page theme"
              >
                <Palette className="w-4 h-4" />
              </Button>
            </Tooltip>

            <Tooltip content="Settings" align="right">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowSettings(true)}
                aria-label="Open settings"
              >
                <Settings className="w-4 h-4" />
              </Button>
            </Tooltip>
          </div>
        </div>
      </header>

      <main className="max-w-[880px] mx-auto p-4 space-y-6">
        {/* Session Expired / Error Banner */}
        {syncMeta.status === 'auth_required' && (
          <Card className="bg-[var(--warning-soft)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="w-5 h-5 text-[var(--warning)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-[14px] font-semibold leading-[1.3] text-[var(--warning-text)]">
                  SCELE session expired
                </p>
                <p className="text-[12px] leading-[1.5] text-[var(--warning-text)]">
                  Sign in to scele.cs.ui.ac.id in a browser tab, then click Sync to update
                  your assignments and courses.
                </p>
              </div>
            </div>
            <a
              href={`${SCELE_ORIGIN}/my/`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center h-[32px] px-3 rounded-[var(--radius-md)] text-[12px] font-medium bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] hover:bg-[var(--bg-hover)] transition-colors duration-150 shrink-0"
            >
              Sign in to SCELE
            </a>
          </Card>
        )}

        {syncMeta.status === 'error' && syncMeta.errorMessage && (
          <Card className="bg-[var(--danger-soft)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="w-5 h-5 text-[var(--danger)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-[14px] font-semibold leading-[1.3] text-[var(--danger-text)]">
                  Sync failed
                </p>
                <p className="text-[12px] leading-[1.5] text-[var(--danger-text)]">
                  {syncMeta.errorMessage}. Check your network connection or SCELE session
                  and try again.
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void triggerSync(false)}
            >
              Retry sync
            </Button>
          </Card>
        )}

        {/* Fixed Primary Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            ariaLabel="Dashboard sections"
            value={view}
            onChange={setView}
            items={[
              {
                value: 'timeline',
                label: 'Tasks',
                icon: <ListChecks className="w-4 h-4" />,
              },
              {
                value: 'calendar',
                label: 'Calendar',
                icon: <Calendar className="w-4 h-4" />,
              },
              {
                value: 'materials',
                label: 'Materials',
                icon: <FolderDown className="w-4 h-4" />,
              },
            ]}
          />

          {view !== 'materials' && (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                active={settings.hidePastAssignments && !showIgnored}
                onClick={() =>
                  void updateSettings({
                    hidePastAssignments: !settings.hidePastAssignments,
                  })
                }
              >
                {settings.hidePastAssignments ? 'Past hidden' : 'Hide past'}
              </Button>

              {(ignoredCount > 0 || showIgnored) && (
                <Button
                  variant="secondary"
                  size="sm"
                  active={showIgnored}
                  onClick={() => setShowIgnored((v) => !v)}
                >
                  <EyeOff className="w-4 h-4" />
                  Ignored ({ignoredCount})
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Dedicated Search & Course Filter Bar (Tasks & Calendar) */}
        {view !== 'materials' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
              placeholder="Search assignments or courses"
              aria-label="Search assignments or courses"
              leadingIcon={<Search className="w-4 h-4" />}
            />

            <Select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              aria-label="Filter by course"
            >
              <option value="all">All courses</option>
              {courses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
        )}

        {/* Main Content */}
        {loading ? (
          <Card className="flex items-center gap-3">
            <RefreshCw className="w-4 h-4 animate-spin text-[var(--accent)] shrink-0" />
            <p className="text-[14px] text-[var(--text-secondary)]">
              Loading your SCELE data...
            </p>
          </Card>
        ) : view === 'materials' ? (
          <MaterialsView
            courses={enrolledCourses}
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
          <Card className="space-y-3">
            <div className="space-y-1">
              <h2 className="text-[16px] font-semibold leading-[1.3] text-[var(--text-primary)]">
                {showIgnored
                  ? 'No ignored assignments'
                  : hasFilters
                    ? 'No matching assignments'
                    : 'No assignments to display'}
              </h2>
              <p className="text-[14px] leading-[1.5] text-[var(--text-secondary)]">
                {showIgnored
                  ? 'Assignments you ignore from the Side Panel or Dashboard will appear here.'
                  : hasFilters
                    ? 'Try clearing your search text or selecting All courses.'
                    : 'Sign in to scele.cs.ui.ac.id and click Sync to load your course deadlines.'}
              </p>
            </div>
            {hasFilters && (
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
        ) : showIgnored ? (
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[12px] font-semibold uppercase tracking-wide leading-[1.3] text-[var(--text-secondary)]">
                Ignored assignments
              </h2>
              <Badge tone="neutral">{filtered.length}</Badge>
            </div>
            <Card padded={false} className="divide-y divide-[var(--border-default)]">
              {filtered.map((a) => (
                <AssignmentCard
                  key={a.id}
                  assignment={a}
                  onToggleMute={handleToggleMute}
                  onToggleIgnore={handleToggleIgnore}
                />
              ))}
            </Card>
          </section>
        ) : (
          <div className="space-y-6">
            {SECTION_META.map((sec) => {
              const items = grouped[sec.key];
              if (items.length === 0) return null;
              return (
                <section key={sec.key} className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[12px] font-semibold uppercase tracking-wide leading-[1.3] text-[var(--text-secondary)]">
                      {sec.label}
                    </h2>
                    <Badge tone={sec.tone}>{items.length}</Badge>
                  </div>
                  <Card padded={false} className="divide-y divide-[var(--border-default)]">
                    {items.map((a) => (
                      <AssignmentCard
                        key={a.id}
                        assignment={a}
                        onToggleMute={handleToggleMute}
                        onToggleIgnore={handleToggleIgnore}
                      />
                    ))}
                  </Card>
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

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
