import {
  AlertCircle,
  ArrowUpRight,
  Download,
  FolderOpen,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Tooltip,
} from '../../components/ui';
import {
  getCourseFolderHandle,
  isFileSystemAccessSupported,
  pickCourseFolder,
  removeCourseFolderHandle,
} from '../../lib/folderHandles';
import { SCELE_ORIGIN } from '../../lib/moodleParser';
import type {
  CourseInfo,
  CourseMaterialPrefs,
  DownloadedMaterialRecord,
} from '../../types/assignment';
import { CourseMaterialsModal } from './CourseMaterialsModal';

interface Props {
  courses: CourseInfo[];
  courseMaterialPrefs: Record<string, CourseMaterialPrefs>;
  downloadedMaterials: Record<string, DownloadedMaterialRecord>;
  isSyncing: boolean;
  onSync: () => Promise<void>;
  onUpdateCoursePrefs: (
    courseId: string,
    patch: Partial<CourseMaterialPrefs>
  ) => Promise<void>;
  onRecordDownloaded: (records: DownloadedMaterialRecord[]) => Promise<void>;
}

export function MaterialsView({
  courses,
  courseMaterialPrefs,
  downloadedMaterials,
  isSyncing,
  onSync,
  onUpdateCoursePrefs,
  onRecordDownloaded,
}: Props) {
  const [handles, setHandles] = useState<Record<string, FileSystemDirectoryHandle>>({});
  const [activeCourse, setActiveCourse] = useState<CourseInfo | null>(null);
  const [pendingClearCourse, setPendingClearCourse] = useState<CourseInfo | null>(null);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const supported = isFileSystemAccessSupported();

  useEffect(() => {
    let cancelled = false;
    async function loadHandles() {
      const entries = await Promise.all(
        courses.map(async (c) => {
          const handle = await getCourseFolderHandle(c.id).catch(() => null);
          return [c.id, handle] as const;
        })
      );
      if (cancelled) return;
      const next: Record<string, FileSystemDirectoryHandle> = {};
      for (const [id, handle] of entries) {
        if (handle) next[id] = handle;
      }
      setHandles(next);
    }
    void loadHandles();
    return () => {
      cancelled = true;
    };
  }, [courses]);

  const handleChooseFolder = async (course: CourseInfo) => {
    setPickerError(null);
    try {
      const picked = await pickCourseFolder(course.id);
      if (!picked) return;
      setHandles((prev) => ({ ...prev, [course.id]: picked }));
      await onUpdateCoursePrefs(course.id, { folderName: picked.name });
    } catch (err) {
      setPickerError(err instanceof Error ? err.message : 'Failed to pick folder');
    }
  };

  const confirmClearFolder = async () => {
    if (!pendingClearCourse) return;
    const target = pendingClearCourse;
    setPendingClearCourse(null);
    await removeCourseFolderHandle(target.id);
    setHandles((prev) => {
      const next = { ...prev };
      delete next[target.id];
      return next;
    });
    await onUpdateCoursePrefs(target.id, { folderName: undefined });
  };

  if (!supported) {
    return (
      <Card className="space-y-2">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[var(--warning)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-[16px] font-semibold leading-[1.3] text-[var(--text-primary)]">
              Local folder organizer unavailable
            </h2>
            <p className="text-[14px] leading-[1.5] text-[var(--text-secondary)]">
              This browser does not support the File System Access API. Open
              SCELE-Reminder in Chrome, Edge, Brave, or Arc to save PDFs directly into
              local folders.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  if (courses.length === 0) {
    return (
      <Card className="space-y-4">
        <div className="flex items-start gap-3">
          <FolderOpen className="w-5 h-5 text-[var(--text-muted)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-[16px] font-semibold leading-[1.3] text-[var(--text-primary)]">
              No enrolled courses loaded yet
            </h2>
            <p className="text-[14px] leading-[1.5] text-[var(--text-secondary)]">
              Sync once to load your active SCELE courses, then assign a local folder to
              each course for one-click PDF downloads.
            </p>
          </div>
        </div>
        <div>
          <Button
            variant="primary"
            size="md"
            disabled={isSyncing}
            onClick={() => void onSync()}
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing courses...' : 'Sync courses'}
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-[16px] font-semibold leading-[1.3] text-[var(--text-primary)]">
          Course PDF Materials
        </h2>
        <p className="text-[14px] leading-[1.5] text-[var(--text-secondary)]">
          Assign a local folder for each course, then scan and download only new PDFs
          without duplicates.
        </p>
      </div>

      {pickerError && (
        <Card className="bg-[var(--danger-soft)] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[var(--danger)] shrink-0" />
          <p className="text-[12px] leading-[1.5] text-[var(--danger-text)]">
            {pickerError}
          </p>
        </Card>
      )}

      <Card padded={false} className="divide-y divide-[var(--border-default)]">
        {courses.map((course) => {
          const prefs = courseMaterialPrefs[course.id] ?? { organizeBySection: false };
          const handle = handles[course.id] ?? null;
          const folderName = handle?.name || prefs.folderName;
          const courseDownloadedCount = Object.values(downloadedMaterials).filter(
            (r) => r.courseId === course.id
          ).length;

          return (
            <div
              key={course.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[var(--bg-subtle)] transition-colors duration-150"
            >
              <div className="min-w-0 space-y-2">
                <a
                  href={`${SCELE_ORIGIN}/course/view.php?id=${course.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 text-[14px] font-medium leading-[1.3] text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors duration-150 max-w-full"
                >
                  <span className="truncate">{course.name}</span>
                  <ArrowUpRight className="w-4 h-4 shrink-0 text-[var(--text-muted)]" />
                </a>

                <div className="flex flex-wrap items-center gap-2">
                  {folderName ? (
                    <Badge tone="neutral">
                      <FolderOpen className="w-4 h-4 text-[var(--accent)] shrink-0" />
                      <span className="max-w-[180px] truncate">{folderName}</span>
                    </Badge>
                  ) : (
                    <span className="text-[12px] leading-[1.5] text-[var(--text-muted)]">
                      No local folder assigned
                    </span>
                  )}

                  {courseDownloadedCount > 0 && (
                    <Badge tone="success">
                      {courseDownloadedCount} PDF{courseDownloadedCount === 1 ? '' : 's'} tracked
                    </Badge>
                  )}

                  {prefs.lastDownloadedAt && (
                    <span className="text-[12px] leading-[1.5] text-[var(--text-muted)]">
                      Last saved{' '}
                      {new Date(prefs.lastDownloadedAt).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {folderName && (
                  <Tooltip content="Remove saved folder" align="right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setPendingClearCourse(course)}
                      aria-label={`Remove saved folder for ${course.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </Tooltip>
                )}

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleChooseFolder(course)}
                >
                  <FolderOpen className="w-4 h-4" />
                  {folderName ? 'Change folder' : 'Choose folder'}
                </Button>

                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setActiveCourse(course)}
                >
                  <Download className="w-4 h-4" />
                  Scan PDFs
                </Button>
              </div>
            </div>
          );
        })}
      </Card>

      {activeCourse && (
        <CourseMaterialsModal
          course={activeCourse}
          prefs={courseMaterialPrefs[activeCourse.id] ?? { organizeBySection: false }}
          downloadedMaterials={downloadedMaterials}
          initialHandle={handles[activeCourse.id] ?? null}
          onFolderChanged={(courseId, handle) =>
            setHandles((prev) => ({ ...prev, [courseId]: handle }))
          }
          onUpdatePrefs={onUpdateCoursePrefs}
          onRecordDownloaded={onRecordDownloaded}
          onClose={() => setActiveCourse(null)}
        />
      )}

      {pendingClearCourse && (
        <ConfirmDialog
          title="Remove saved folder?"
          message={`Unlink the local folder from "${pendingClearCourse.name}"? Files already saved on your computer will not be deleted.`}
          confirmLabel="Remove folder"
          destructive
          onConfirm={() => void confirmClearFolder()}
          onCancel={() => setPendingClearCourse(null)}
        />
      )}
    </div>
  );
}
