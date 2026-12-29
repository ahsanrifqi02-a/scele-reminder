import type {
  AppSettings,
  Assignment,
  CourseInfo,
  CourseMaterialPrefs,
  DownloadedMaterialRecord,
  SceleThemeConfig,
  StorageSchema,
  SyncMeta,
} from '../types/assignment';

export const DEFAULT_SCELE_THEME: SceleThemeConfig = {
  enabled: false,
  backgroundColor: '#131314',
  surfaceColor: '#1E1F20',
  textColor: '#E3E3E3',
  accentColor: '#A8C7FA',
};

export const DEFAULT_SETTINGS: AppSettings = {
  syncIntervalMinutes: 15,
  reminderOffsetsMinutes: [1440, 360, 60], // 24h, 6h, 1h
  theme: 'dark',
  notificationsEnabled: true,
  hidePastAssignments: false,
  pinnedCourseIds: [],
  hiddenCourses: [],
  sceleTheme: DEFAULT_SCELE_THEME,
};

export const DEFAULT_SYNC_META: SyncMeta = {
  lastSyncAt: null,
  status: 'idle',
};

const STORAGE_KEYS = {
  assignments: 'assignments',
  settings: 'settings',
  notifiedKeys: 'notifiedKeys',
  syncMeta: 'syncMeta',
  courses: 'courses',
  courseMaterialPrefs: 'courseMaterialPrefs',
  downloadedMaterials: 'downloadedMaterials',
} as const;

export async function getAssignments(): Promise<Record<string, Assignment>> {
  const res = await chrome.storage.local.get(STORAGE_KEYS.assignments);
  return (res[STORAGE_KEYS.assignments] as Record<string, Assignment> | undefined) ?? {};
}

export async function saveAssignments(assignments: Record<string, Assignment>): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.assignments]: assignments });
}

export async function getSettings(): Promise<AppSettings> {
  const res = await chrome.storage.local.get(STORAGE_KEYS.settings);
  const stored = res[STORAGE_KEYS.settings] as Partial<AppSettings> | undefined;
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    sceleTheme: {
      ...DEFAULT_SCELE_THEME,
      ...(stored?.sceleTheme ?? {}),
    },
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.settings]: settings });
}

export async function getNotifiedKeys(): Promise<Record<string, number>> {
  const res = await chrome.storage.local.get(STORAGE_KEYS.notifiedKeys);
  return (res[STORAGE_KEYS.notifiedKeys] as Record<string, number> | undefined) ?? {};
}

export async function saveNotifiedKeys(notifiedKeys: Record<string, number>): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.notifiedKeys]: notifiedKeys });
}

export async function getSyncMeta(): Promise<SyncMeta> {
  const res = await chrome.storage.local.get(STORAGE_KEYS.syncMeta);
  const stored = res[STORAGE_KEYS.syncMeta] as Partial<SyncMeta> | undefined;
  return { ...DEFAULT_SYNC_META, ...stored };
}

export async function saveSyncMeta(syncMeta: SyncMeta): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.syncMeta]: syncMeta });
}

export async function getCourses(): Promise<CourseInfo[]> {
  const res = await chrome.storage.local.get(STORAGE_KEYS.courses);
  return (res[STORAGE_KEYS.courses] as CourseInfo[] | undefined) ?? [];
}

export async function saveCourses(courses: CourseInfo[]): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.courses]: courses });
}

export async function getCourseMaterialPrefs(): Promise<Record<string, CourseMaterialPrefs>> {
  const res = await chrome.storage.local.get(STORAGE_KEYS.courseMaterialPrefs);
  return (
    (res[STORAGE_KEYS.courseMaterialPrefs] as Record<string, CourseMaterialPrefs> | undefined) ??
    {}
  );
}

export async function saveCourseMaterialPrefs(
  prefs: Record<string, CourseMaterialPrefs>
): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.courseMaterialPrefs]: prefs });
}

export async function getDownloadedMaterials(): Promise<
  Record<string, DownloadedMaterialRecord>
> {
  const res = await chrome.storage.local.get(STORAGE_KEYS.downloadedMaterials);
  return (
    (res[STORAGE_KEYS.downloadedMaterials] as
      | Record<string, DownloadedMaterialRecord>
      | undefined) ?? {}
  );
}

export async function saveDownloadedMaterials(
  records: Record<string, DownloadedMaterialRecord>
): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.downloadedMaterials]: records });
}

export async function getAllStorage(): Promise<StorageSchema> {
  const [
    assignments,
    settings,
    notifiedKeys,
    syncMeta,
    courses,
    courseMaterialPrefs,
    downloadedMaterials,
  ] = await Promise.all([
    getAssignments(),
    getSettings(),
    getNotifiedKeys(),
    getSyncMeta(),
    getCourses(),
    getCourseMaterialPrefs(),
    getDownloadedMaterials(),
  ]);
  return {
    assignments,
    settings,
    notifiedKeys,
    syncMeta,
    courses,
    courseMaterialPrefs,
    downloadedMaterials,
  };
}
