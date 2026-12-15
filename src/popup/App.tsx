import { ArrowUpRight, CheckCircle2, EyeOff, Palette, RefreshCw } from 'lucide-react';
import { useSceleData } from '../hooks/useSceleData';
import { formatCountdown, getUrgencyGroup } from '../lib/reminders';
import { SCELE_ORIGIN } from '../lib/moodleParser';

export function App() {
  const {
    assignmentList,
    settings,
    syncMeta,
    loading,
    triggerSync,
    updateSettings,
    toggleIgnore,
  } = useSceleData();

  const now = Date.now();
  // Popup preview only shows upcoming (not past-due) unsubmitted, non-ignored assignments;
  // past assignments (finished or not) are only shown on the dashboard.
  const upcoming = assignmentList.filter(
    (a) =>
      a.dueAt >= now &&
      a.submissionStatus !== 'submitted' &&
      !a.muted &&
      !a.ignored
  );
  const isSyncing = syncMeta.status === 'syncing';

  const openDashboard = () => {
    void chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
  };

  const openSceleLogin = () => {
    void chrome.tabs.create({ url: `${SCELE_ORIGIN}/my/` });
  };

  return (
    <div className="w-[360px] min-h-[400px] bg-[#F8FAFD] dark:bg-[#131314] text-[#1F1F1F] dark:text-[#E3E3E3] flex flex-col">
      {/* Header */}
      <header className="px-4 pt-4 pb-3 flex items-center justify-between">
        <div>
          <h1 className="font-google-display text-[16px] font-medium tracking-[-0.01em]">
            SCELE Tasks
          </h1>
          <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
            {syncMeta.lastSyncAt
              ? `Synced ${new Date(syncMeta.lastSyncAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : 'Not synced yet'}
          </p>
        </div>
        <div className="flex items-center gap-1">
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
        <div className="mx-3 mb-2.5 px-4 py-2.5 rounded-2xl bg-[#E9EEF6] dark:bg-[#282A2C] flex items-center justify-between gap-2">
          <span className="text-xs text-[#444746] dark:text-[#C4C7C5]">
            SCELE session expired
          </span>
          <button
            onClick={openSceleLogin}
            className="text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA] hover:underline cursor-pointer"
          >
            Sign in
          </button>
        </div>
      )}

      {/* List */}
      <main className="flex-1 px-3 pb-3 overflow-y-auto max-h-[340px]">
        {loading ? (
          <div className="py-14 text-center text-xs text-[#5F6368] dark:text-[#9AA0A6]">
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
        ) : (
          <div className="rounded-3xl bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#2E3033] divide-y divide-[#ECEFF1] dark:divide-[#2E3033] overflow-hidden">
            {upcoming.map((item) => {
              const urgency = getUrgencyGroup(item, now);
              const isToday = urgency === 'due_today';
              const isDraft = item.submissionStatus === 'draft';

              return (
                <div
                  key={item.id}
                  className="group flex items-start gap-2.5 px-4 py-3 hover:bg-[#F2F6FC] dark:hover:bg-[#282A2C] transition-colors"
                >
                  <span
                    className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                      isDraft || isToday
                        ? 'bg-[#E37400] dark:bg-[#FDD663]'
                        : 'bg-[#0B57D0] dark:bg-[#A8C7FA]'
                    }`}
                  />
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="min-w-0 flex-1"
                  >
                    <p className="text-[13px] font-medium leading-snug truncate hover:text-[#0B57D0] dark:hover:text-[#A8C7FA] transition-colors">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] truncate mt-0.5">
                      {item.courseName}
                      {isDraft ? ' · Draft' : ''}
                    </p>
                  </a>
                  <div className="shrink-0 flex items-center gap-1.5 mt-0.5">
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
                    <button
                      onClick={() => void toggleIgnore(item.id)}
                      title="Ignore assignment"
                      className="p-1.5 rounded-full text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F1F1F] dark:hover:text-[#E3E3E3] hover:bg-[#E1E5EA] dark:hover:bg-[#333537] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="px-4 py-3 border-t border-[#E0E3E7] dark:border-[#2E3033] flex items-center justify-between">
        <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
          {upcoming.length} upcoming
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
