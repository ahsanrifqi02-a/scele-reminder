export type SubmissionStatus = 'not_submitted' | 'draft' | 'submitted' | 'unknown';

export type UrgencyGroup =
  | 'overdue'
  | 'due_today'
  | 'this_week'
  | 'later'
  | 'submitted';

export interface Assignment {
  /** Moodle Course Module ID (cmid) from /mod/assign/view.php?id=<cmid> */
  id: string;
  title: string;
  courseName: string;
  /** Epoch milliseconds */
  dueAt: number;
  url: string;
  submissionStatus: SubmissionStatus;
  /** User manually marked done or muted reminders */
  muted: boolean;
  /** User ignored this assignment (hidden from popup, dashboard, badge, and reminders) */
  ignored?: boolean;
  /** Last time this assignment's detail page was fetched (epoch ms) */
  lastFetchedAt: number;
}

export interface SceleThemeConfig {
  enabled: boolean;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  accentColor: string;
}

export interface AppSettings {
  /** Background sync interval in minutes */
  syncIntervalMinutes: number;
  /** Reminder offsets before dueAt, in minutes (e.g., [1440, 360, 60] = 24h, 6h, 1h) */
  reminderOffsetsMinutes: number[];
  theme: 'dark' | 'light';
  notificationsEnabled: boolean;
  hidePastAssignments: boolean;
  /** Course IDs explicitly pinned (e.g. ['4230']) in case Moodle excludes them from inprogress */
  pinnedCourseIds: string[];
  /** Course names hidden by the user (e.g. past-year courses Moodle still marks inprogress) */
  hiddenCourses: string[];
  /** Custom theme injected into https://scele.cs.ui.ac.id/* */
  sceleTheme: SceleThemeConfig;
}

export type SyncStatus = 'idle' | 'syncing' | 'ok' | 'auth_required' | 'error';

export interface SyncMeta {
  lastSyncAt: number | null;
  status: SyncStatus;
  errorMessage?: string;
}

export interface CourseInfo {
  id: string;
  name: string;
}

export interface CourseMaterialPrefs {
  /** Display name of the last selected local directory handle */
  folderName?: string;
  /** Whether to save PDFs into subfolders named after each SCELE section */
  organizeBySection: boolean;
  lastDownloadedAt?: number;
  downloadedCount?: number;
}

export interface DownloadedMaterialRecord {
  /** Stable key `${courseId}:${resourceKey}` */
  key: string;
  courseId: string;
  filename: string;
  sectionName?: string;
  downloadedAt: number;
}

export interface StorageSchema {
  assignments: Record<string, Assignment>;
  settings: AppSettings;
  /** Keyed by `${assignmentId}:${offsetMinutes}:${dueAt}` -> notifiedAt epoch ms */
  notifiedKeys: Record<string, number>;
  syncMeta: SyncMeta;
  /** Active enrolled + pinned courses discovered during sync */
  courses: CourseInfo[];
  /** Per-course PDF organizer preferences, keyed by courseId */
  courseMaterialPrefs: Record<string, CourseMaterialPrefs>;
  /** Downloaded PDF history for deduplication, keyed by `${courseId}:${resourceKey}` */
  downloadedMaterials: Record<string, DownloadedMaterialRecord>;
}
