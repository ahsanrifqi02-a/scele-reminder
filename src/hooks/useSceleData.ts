import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_SCELE_THEME,
  DEFAULT_SETTINGS,
  DEFAULT_SYNC_META,
  getAllStorage,
  saveAssignments,
  saveSettings,
} from '../lib/storage';
import type { AppSettings, Assignment, SyncMeta } from '../types/assignment';

export function useSceleData() {
  const [assignments, setAssignments] = useState<Record<string, Assignment>>({});
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [syncMeta, setSyncMeta] = useState<SyncMeta>(DEFAULT_SYNC_META);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const data = await getAllStorage();
    setAssignments(data.assignments);
    setSettings(data.settings);
    setSyncMeta(data.syncMeta);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();

    const listener: Parameters<typeof chrome.storage.onChanged.addListener>[0] = (
      changes,
      area
    ) => {
      if (area !== 'local') return;
      if (changes.assignments) {
        setAssignments((changes.assignments.newValue as Record<string, Assignment>) ?? {});
      }
      if (changes.settings) {
        const nextStored = changes.settings.newValue as Partial<AppSettings> | undefined;
        setSettings({
          ...DEFAULT_SETTINGS,
          ...nextStored,
          sceleTheme: {
            ...DEFAULT_SCELE_THEME,
            ...(nextStored?.sceleTheme ?? {}),
          },
        });
      }
      if (changes.syncMeta) {
        setSyncMeta({
          ...DEFAULT_SYNC_META,
          ...(changes.syncMeta.newValue as Partial<SyncMeta>),
        });
      }
    };

    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, [load]);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const triggerSync = useCallback(async (force = false) => {
    await chrome.runtime.sendMessage({ type: 'SYNC_NOW', force });
  }, []);

  const updateSettings = useCallback(async (next: Partial<AppSettings>) => {
    const merged = { ...settings, ...next };
    setSettings(merged);
    await saveSettings(merged);
    await chrome.runtime.sendMessage({ type: 'UPDATE_ALARMS' });
  }, [settings]);

  const toggleMute = useCallback(
    async (id: string) => {
      const target = assignments[id];
      if (!target) return;
      const nextMap = {
        ...assignments,
        [id]: { ...target, muted: !target.muted },
      };
      setAssignments(nextMap);
      await saveAssignments(nextMap);
    },
    [assignments]
  );

  const toggleIgnore = useCallback(
    async (id: string) => {
      const target = assignments[id];
      if (!target) return;
      const nextMap = {
        ...assignments,
        [id]: { ...target, ignored: !target.ignored },
      };
      setAssignments(nextMap);
      await saveAssignments(nextMap);
    },
    [assignments]
  );

  const sendTestNotification = useCallback(async () => {
    await chrome.runtime.sendMessage({ type: 'TEST_NOTIFICATION' });
  }, []);

  return {
    assignments,
    assignmentList: Object.values(assignments).sort((a, b) => a.dueAt - b.dueAt),
    settings,
    syncMeta,
    loading,
    triggerSync,
    updateSettings,
    toggleMute,
    toggleIgnore,
    sendTestNotification,
  };
}
