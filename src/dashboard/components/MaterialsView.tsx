import {
  ArrowUpRight,
  Download,
  FolderOpen,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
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

  const handleClearFolder = async (course: CourseInfo) => {
    await removeCourseFolderHandle(course.id);
    setHandles((prev) => {
      const next = { ...prev };
      delete next[course.id];
      return next;
    });
    await onUpdateCoursePrefs(course.id, { folderName: undefined });
  };

  if (!supported) {
    return (
      <div className="py-12 px-6 rounded-3xl bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#2E3033] text-center space-y-2">
        <p className="font-google-display text-sm font-medium">
          Local folder organizer is not supported in this browser
        </p>
        <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
          Please use a Chromium browser (Chrome, Edge, Brave, or Arc) that supports the
          File System Access API.
        </p>
      </div>
    );
  }

  if (courses.length === 0) {
    return (
      <div className="py-14 px-6 rounded-3xl bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#2E3033] text-center space-y-3">
        <FolderOpen className="w-8 h-8 text-[#5F6368] dark:text-[#9AA0A6] mx-auto stroke-[1.6]" />
        <div className="space-y-1">
          <p className="font-google-display text-[15px] font-medium">
            No enrolled courses loaded yet
          </p>
          <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
            Run Sync once to load your active SCELE courses for PDF material downloads.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onSync()}
          disabled={isSyncing}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] text-xs font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          {isSyncing ? 'Syncing...' : 'Sync courses'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="px-1 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-google-display text-[15px] font-medium">
            Course PDF Materials
          </h2>
          <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
            Set a local folder per course, then scan and download only new PDFs directly
            into your organized folders.
          </p>
        </div>
      </div>

      {pickerError && (
        <div className="px-4 py-3 rounded-2xl bg-[#FCE8E6] dark:bg-[#3C1E1E] text-xs text-[#C5221F] dark:text-[#F28B82]">
          {pickerError}
        </div>
      )}

      <div className="rounded-3xl bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#2E3033] divide-y divide-[#ECEFF1] dark:divide-[#2E3033] overflow-hidden">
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
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F2F6FC]/60 dark:hover:bg-[#282A2C]/50 transition-colors"
            >
              <div className="min-w-0 space-y-1.5">
                <a
                  href={`${SCELE_ORIGIN}/course/view.php?id=${course.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[14px] font-medium hover:text-[#0B57D0] dark:hover:text-[#A8C7FA] transition-colors max-w-full"
                >
                  <span className="truncate">{course.name}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
                </a>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                  {folderName ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E9EEF6] dark:bg-[#282A2C] text-[#1F1F1F] dark:text-[#E3E3E3]">
                      <FolderOpen className="w-3 h-3 text-[#0B57D0] dark:text-[#A8C7FA]" />
                      <span className="max-w-[180px] truncate">{folderName}</span>
                      <button
                        type="button"
                        onClick={() => void handleClearFolder(course)}
                        title="Clear saved folder"
                        className="ml-0.5 text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#C5221F] dark:hover:text-[#F28B82] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  ) : (
                    <span className="italic">No local folder set yet</span>
                  )}

                  {courseDownloadedCount > 0 && (
                    <span>
                      · {courseDownloadedCount} PDF{courseDownloadedCount === 1 ? '' : 's'}{' '}
                      tracked
                    </span>
                  )}
                  {prefs.lastDownloadedAt && (
                    <span>
                      · Last saved{' '}
                      {new Date(prefs.lastDownloadedAt).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleChooseFolder(course)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-[#E9EEF6] dark:bg-[#282A2C] text-[#1F1F1F] dark:text-[#E3E3E3] hover:bg-[#DCE4F0] dark:hover:bg-[#333537] transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  {folderName ? 'Change folder' : 'Choose folder'}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveCourse(course)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Scan PDFs
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {activeCourse && (
        <CourseMaterialsModal
          course={activeCourse}
          prefs={
            courseMaterialPrefs[activeCourse.id] ?? { organizeBySection: false }
          }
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
    </div>
  );
}
