import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  FolderOpen,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ensureFolderPermission,
  getCourseFolderHandle,
  listExistingPdfNames,
  pickCourseFolder,
} from '../../lib/folderHandles';
import {
  downloadSelectedPdfs,
  scanCoursePdfs,
  type ItemDownloadOutcome,
} from '../../lib/materialDownloader';
import type { CourseMaterialCandidate } from '../../lib/materialParser';
import { SCELE_ORIGIN } from '../../lib/moodleParser';
import type {
  CourseInfo,
  CourseMaterialPrefs,
  DownloadedMaterialRecord,
} from '../../types/assignment';

interface Props {
  course: CourseInfo;
  prefs: CourseMaterialPrefs;
  downloadedMaterials: Record<string, DownloadedMaterialRecord>;
  initialHandle: FileSystemDirectoryHandle | null;
  onFolderChanged: (courseId: string, handle: FileSystemDirectoryHandle) => void;
  onUpdatePrefs: (courseId: string, patch: Partial<CourseMaterialPrefs>) => Promise<void>;
  onRecordDownloaded: (records: DownloadedMaterialRecord[]) => Promise<void>;
  onClose: () => void;
}

export function CourseMaterialsModal({
  course,
  prefs,
  downloadedMaterials,
  initialHandle,
  onFolderChanged,
  onUpdatePrefs,
  onRecordDownloaded,
  onClose,
}: Props) {
  const [dirHandle, setDirHandle] = useState<FileSystemDirectoryHandle | null>(initialHandle);
  const [scanning, setScanning] = useState(true);
  const [scanMessage, setScanMessage] = useState('Scanning course page...');
  const [scanError, setScanError] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [candidates, setCandidates] = useState<CourseMaterialCandidate[]>([]);
  const [diskPdfNames, setDiskPdfNames] = useState<Set<string>>(new Set());
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  const [downloading, setDownloading] = useState(false);
  const [outcomes, setOutcomes] = useState<Record<string, ItemDownloadOutcome>>({});
  const [downloadSummary, setDownloadSummary] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const organizeBySection = prefs.organizeBySection ?? false;

  const isAlreadyDownloaded = useCallback(
    (item: CourseMaterialCandidate, diskNames: Set<string>) => {
      if (downloadedMaterials[item.key]) return 'history' as const;
      if (diskNames.has(item.suggestedFilename.toLowerCase())) return 'disk' as const;
      return null;
    },
    [downloadedMaterials]
  );

  const runScan = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setScanning(true);
    setScanError(null);
    setAuthRequired(false);
    setDownloadSummary(null);
    setActionError(null);
    setOutcomes({});

    const activeHandle = dirHandle ?? (await getCourseFolderHandle(course.id));
    if (activeHandle && !dirHandle) {
      setDirHandle(activeHandle);
    }

    const [scanRes, diskNames] = await Promise.all([
      scanCoursePdfs(course.id, {
        onProgress: setScanMessage,
        signal: controller.signal,
      }),
      activeHandle
        ? listExistingPdfNames(activeHandle, organizeBySection)
        : Promise.resolve(new Set<string>()),
    ]);

    if (controller.signal.aborted) return;

    setDiskPdfNames(diskNames);
    setScanning(false);

    if (scanRes.status === 'auth_required') {
      setAuthRequired(true);
      setCandidates([]);
      setSelectedKeys(new Set());
      return;
    }

    if (scanRes.status === 'error') {
      setScanError(scanRes.errorMessage ?? 'Failed to scan course page');
      setCandidates([]);
      setSelectedKeys(new Set());
      return;
    }

    setCandidates(scanRes.candidates);
    const defaultSelected = new Set<string>();
    for (const c of scanRes.candidates) {
      if (!isAlreadyDownloaded(c, diskNames)) {
        defaultSelected.add(c.key);
      }
    }
    setSelectedKeys(defaultSelected);
  }, [course.id, dirHandle, organizeBySection, isAlreadyDownloaded]);

  useEffect(() => {
    void runScan();
    return () => {
      abortRef.current?.abort();
    };
    // Run initial scan on open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id]);

  // Refresh disk file list when folder or subfolder preference changes
  useEffect(() => {
    if (!dirHandle) return;
    void listExistingPdfNames(dirHandle, organizeBySection).then(setDiskPdfNames);
  }, [dirHandle, organizeBySection]);

  const sections = useMemo(() => {
    const map = new Map<string, CourseMaterialCandidate[]>();
    for (const item of candidates) {
      const list = map.get(item.sectionName) ?? [];
      list.push(item);
      map.set(item.sectionName, list);
    }
    return Array.from(map.entries());
  }, [candidates]);

  const newCandidatesCount = useMemo(
    () => candidates.filter((c) => !isAlreadyDownloaded(c, diskPdfNames)).length,
    [candidates, diskPdfNames, isAlreadyDownloaded]
  );

  const selectedList = useMemo(
    () => candidates.filter((c) => selectedKeys.has(c.key)),
    [candidates, selectedKeys]
  );

  const completedCount = useMemo(
    () =>
      Object.values(outcomes).filter(
        (o) =>
          o.status === 'saved' ||
          o.status === 'skipped_not_pdf' ||
          o.status === 'error'
      ).length,
    [outcomes]
  );

  const handlePickFolder = async () => {
    setActionError(null);
    try {
      const picked = await pickCourseFolder(course.id);
      if (!picked) return;
      setDirHandle(picked);
      onFolderChanged(course.id, picked);
      await onUpdatePrefs(course.id, { folderName: picked.name });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to pick folder');
    }
  };

  const toggleItem = (key: string) => {
    if (downloading) return;
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAllNew = () => {
    if (downloading) return;
    const next = new Set<string>();
    for (const c of candidates) {
      if (!isAlreadyDownloaded(c, diskPdfNames)) {
        next.add(c.key);
      }
    }
    setSelectedKeys(next);
  };

  const handleStartDownload = async () => {
    if (selectedList.length === 0 || downloading) return;
    setActionError(null);
    setDownloadSummary(null);

    let targetHandle = dirHandle;
    if (!targetHandle) {
      try {
        const picked = await pickCourseFolder(course.id);
        if (!picked) return;
        targetHandle = picked;
        setDirHandle(picked);
        onFolderChanged(course.id, picked);
        await onUpdatePrefs(course.id, { folderName: picked.name });
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Failed to pick folder');
        return;
      }
    }

    const granted = await ensureFolderPermission(targetHandle, 'readwrite');
    if (!granted) {
      setActionError(
        'Folder write permission was denied. Please allow access or choose another folder.'
      );
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setDownloading(true);
    setOutcomes({});

    const res = await downloadSelectedPdfs({
      items: selectedList,
      dirHandle: targetHandle,
      organizeBySection,
      signal: controller.signal,
      onItemStatus: (outcome) => {
        setOutcomes((prev) => ({ ...prev, [outcome.key]: outcome }));
      },
    });

    setDownloading(false);

    if (res.authRequired) {
      setAuthRequired(true);
    }

    if (res.savedRecords.length > 0) {
      await onRecordDownloaded(res.savedRecords);
      const existingCourseTotal = Object.values(downloadedMaterials).filter(
        (r) => r.courseId === course.id
      ).length;
      const newUniqueKeys = new Set([
        ...Object.values(downloadedMaterials)
          .filter((r) => r.courseId === course.id)
          .map((r) => r.key),
        ...res.savedRecords.map((r) => r.key),
      ]);
      await onUpdatePrefs(course.id, {
        folderName: targetHandle.name,
        lastDownloadedAt: Date.now(),
        downloadedCount: Math.max(existingCourseTotal, newUniqueKeys.size),
      });

      // Uncheck newly saved items and refresh disk names
      const savedKeys = new Set(res.savedRecords.map((r) => r.key));
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        for (const k of savedKeys) next.delete(k);
        return next;
      });
      const refreshedDisk = await listExistingPdfNames(targetHandle, organizeBySection);
      setDiskPdfNames(refreshedDisk);
    }

    if (res.cancelled) {
      setDownloadSummary(
        `Cancelled after saving ${res.savedRecords.length} PDF${res.savedRecords.length === 1 ? '' : 's'}.`
      );
    } else {
      setDownloadSummary(
        `Saved ${res.savedRecords.length} PDF${res.savedRecords.length === 1 ? '' : 's'} to "${targetHandle.name}".`
      );
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const folderLabel = dirHandle?.name || prefs.folderName;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[85vh] rounded-3xl bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#2E3033] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-[#ECEFF1] dark:border-[#2E3033] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="font-google-display text-[17px] font-medium truncate">
              {course.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <button
                type="button"
                onClick={() => void handlePickFolder()}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#E9EEF6] dark:bg-[#282A2C] text-[#1F1F1F] dark:text-[#E3E3E3] hover:bg-[#DCE4F0] dark:hover:bg-[#333537] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                {folderLabel ? `Folder: ${folderLabel}` : 'Choose local folder'}
              </button>
              <button
                type="button"
                onClick={() =>
                  void onUpdatePrefs(course.id, {
                    organizeBySection: !organizeBySection,
                  })
                }
                disabled={downloading}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                  organizeBySection
                    ? 'bg-[#C2E7FF] dark:bg-[#004A77] text-[#001D35] dark:text-[#C2E7FF]'
                    : 'bg-[#E9EEF6] dark:bg-[#282A2C] text-[#444746] dark:text-[#C4C7C5] hover:bg-[#DCE4F0] dark:hover:bg-[#333537]'
                }`}
              >
                Section subfolders: {organizeBySection ? 'On' : 'Off'}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              abortRef.current?.abort();
              onClose();
            }}
            className="p-2 rounded-full text-[#5F6368] dark:text-[#9AA0A6] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C] transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar */}
        {!scanning && candidates.length > 0 && (
          <div className="px-6 py-2.5 bg-[#F8FAFD] dark:bg-[#18191A] border-b border-[#ECEFF1] dark:border-[#2E3033] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            <span className="text-[#5F6368] dark:text-[#9AA0A6]">
              Found <strong className="text-[#1F1F1F] dark:text-[#E3E3E3]">{candidates.length}</strong>{' '}
              candidate{candidates.length === 1 ? '' : 's'} ({newCandidatesCount} new)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAllNew}
                disabled={downloading || newCandidatesCount === 0}
                className="text-[#0B57D0] dark:text-[#A8C7FA] hover:underline disabled:opacity-40 cursor-pointer font-medium"
              >
                Select new ({newCandidatesCount})
              </button>
              <span className="text-[#DADCE0] dark:text-[#3C4043]">·</span>
              <button
                type="button"
                onClick={() => setSelectedKeys(new Set())}
                disabled={downloading || selectedKeys.size === 0}
                className="text-[#5F6368] dark:text-[#9AA0A6] hover:underline disabled:opacity-40 cursor-pointer"
              >
                Deselect all
              </button>
              <span className="text-[#DADCE0] dark:text-[#3C4043]">·</span>
              <button
                type="button"
                onClick={() => void runScan()}
                disabled={downloading}
                className="inline-flex items-center gap-1 text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F1F1F] dark:hover:text-[#E3E3E3] disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Rescan
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {authRequired && (
            <div className="px-4 py-3 rounded-2xl bg-[#FEF7E0] dark:bg-[#3A2E14] text-xs text-[#B06000] dark:text-[#FDD663] flex items-center justify-between gap-3">
              <span>SCELE session expired. Sign in to SCELE and click Rescan.</span>
              <a
                href={`${SCELE_ORIGIN}/my/`}
                target="_blank"
                rel="noreferrer"
                className="font-medium underline shrink-0"
              >
                Sign in
              </a>
            </div>
          )}

          {actionError && (
            <div className="px-4 py-3 rounded-2xl bg-[#FCE8E6] dark:bg-[#3C1E1E] text-xs text-[#C5221F] dark:text-[#F28B82] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {downloadSummary && (
            <div className="px-4 py-3 rounded-2xl bg-[#E6F4EA] dark:bg-[#183322] text-xs text-[#137333] dark:text-[#81C995] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{downloadSummary}</span>
            </div>
          )}

          {scanning ? (
            <div className="py-16 text-center space-y-2.5">
              <Loader2 className="w-6 h-6 animate-spin text-[#0B57D0] dark:text-[#A8C7FA] mx-auto" />
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">{scanMessage}</p>
            </div>
          ) : scanError ? (
            <div className="py-12 text-center space-y-2">
              <AlertCircle className="w-7 h-7 text-[#C5221F] dark:text-[#F28B82] mx-auto" />
              <p className="text-sm font-medium">{scanError}</p>
              <button
                type="button"
                onClick={() => void runScan()}
                className="px-4 py-1.5 rounded-full text-xs font-medium bg-[#E9EEF6] dark:bg-[#282A2C] hover:opacity-90 cursor-pointer"
              >
                Try again
              </button>
            </div>
          ) : candidates.length === 0 && !authRequired ? (
            <div className="py-12 text-center space-y-1.5">
              <FileText className="w-7 h-7 text-[#5F6368] dark:text-[#9AA0A6] mx-auto" />
              <p className="font-google-display text-sm font-medium">
                No PDF materials found
              </p>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                This course does not currently list any PDF resources or folders.
              </p>
            </div>
          ) : (
            sections.map(([sectionName, items]) => (
              <section key={sectionName} className="space-y-1.5">
                <h3 className="px-1 text-[11px] font-medium uppercase tracking-wider text-[#5F6368] dark:text-[#9AA0A6]">
                  {sectionName}
                </h3>
                <div className="rounded-2xl border border-[#E0E3E7] dark:border-[#2E3033] divide-y divide-[#ECEFF1] dark:divide-[#2E3033] overflow-hidden">
                  {items.map((item) => {
                    const checked = selectedKeys.has(item.key);
                    const dupReason = isAlreadyDownloaded(item, diskPdfNames);
                    const outcome = outcomes[item.key];

                    return (
                      <label
                        key={item.key}
                        className="flex items-start gap-3 px-3.5 py-2.5 hover:bg-[#F2F6FC] dark:hover:bg-[#282A2C] transition-colors cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={downloading}
                          onChange={() => toggleItem(item.key)}
                          className="mt-1 rounded accent-[#0B57D0] dark:accent-[#A8C7FA] cursor-pointer"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-medium leading-snug truncate">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] truncate mt-0.5">
                            {outcome?.filename || item.suggestedFilename}
                            {!item.isCertainPdf ? ' · Resource (will verify PDF)' : ''}
                          </p>
                        </div>

                        <div className="shrink-0 flex items-center gap-1.5 mt-0.5">
                          {outcome?.status === 'downloading' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#E8F0FE] dark:bg-[#1A2D4A] text-[#0B57D0] dark:text-[#A8C7FA]">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              Saving
                            </span>
                          ) : outcome?.status === 'saved' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#E6F4EA] dark:bg-[#183322] text-[#137333] dark:text-[#81C995]">
                              Saved
                            </span>
                          ) : outcome?.status === 'skipped_not_pdf' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#E9EEF6] dark:bg-[#282A2C] text-[#5F6368] dark:text-[#9AA0A6]">
                              Not PDF
                            </span>
                          ) : outcome?.status === 'error' ? (
                            <span
                              title={outcome.error}
                              className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#FCE8E6] dark:bg-[#3C1E1E] text-[#C5221F] dark:text-[#F28B82]"
                            >
                              Error
                            </span>
                          ) : dupReason ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#E9EEF6] dark:bg-[#282A2C] text-[#5F6368] dark:text-[#9AA0A6]">
                              {dupReason === 'disk' ? 'In folder' : 'Downloaded'}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#E8F0FE] dark:bg-[#1A2D4A] text-[#0B57D0] dark:text-[#A8C7FA]">
                              New
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#ECEFF1] dark:border-[#2E3033] flex items-center justify-between gap-3 shrink-0 bg-[#F8FAFD] dark:bg-[#18191A]">
          {downloading ? (
            <>
              <div className="flex-1 min-w-0 space-y-1">
                <p className="text-xs text-[#444746] dark:text-[#C4C7C5] tabular-nums">
                  Downloading {Math.min(completedCount + 1, selectedList.length)} of{' '}
                  {selectedList.length}...
                </p>
                <div className="h-1.5 rounded-full bg-[#E0E3E7] dark:bg-[#2E3033] overflow-hidden">
                  <div
                    className="h-full bg-[#0B57D0] dark:bg-[#A8C7FA] transition-all duration-200"
                    style={{
                      width: `${Math.round(
                        (completedCount / Math.max(1, selectedList.length)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2 rounded-full text-xs font-medium bg-[#E9EEF6] dark:bg-[#282A2C] text-[#1F1F1F] dark:text-[#E3E3E3] hover:opacity-90 cursor-pointer shrink-0"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <span className="text-xs text-[#5F6368] dark:text-[#9AA0A6] tabular-nums">
                {selectedList.length} selected
              </span>
              <button
                type="button"
                onClick={() => void handleStartDownload()}
                disabled={scanning || selectedList.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {dirHandle
                  ? `Download ${selectedList.length} PDF${selectedList.length === 1 ? '' : 's'}`
                  : `Choose folder & Download (${selectedList.length})`}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
