import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  FolderOpen,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Button, Modal, Toggle } from '../../components/ui';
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
        'Folder write permission was denied. Allow access when prompted or pick another folder.'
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
      const newUniqueKeys = new Set([
        ...Object.values(downloadedMaterials)
          .filter((r) => r.courseId === course.id)
          .map((r) => r.key),
        ...res.savedRecords.map((r) => r.key),
      ]);
      await onUpdatePrefs(course.id, {
        folderName: targetHandle.name,
        lastDownloadedAt: Date.now(),
        downloadedCount: newUniqueKeys.size,
      });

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

  const folderLabel = dirHandle?.name || prefs.folderName;

  return (
    <Modal
      title={course.name}
      description="Select which new PDFs to save to your local course folder."
      size="lg"
      onClose={() => {
        abortRef.current?.abort();
        onClose();
      }}
      headerExtra={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="secondary"
            size="sm"
            disabled={downloading}
            onClick={() => void handlePickFolder()}
          >
            <FolderOpen className="w-4 h-4 text-[var(--accent)]" />
            {folderLabel ? `Folder: ${folderLabel}` : 'Choose local folder'}
          </Button>

          <Toggle
            checked={organizeBySection}
            disabled={downloading}
            onChange={(checked) =>
              void onUpdatePrefs(course.id, { organizeBySection: checked })
            }
            label="Section subfolders"
          />
        </div>
      }
      footer={
        downloading ? (
          <>
            <div className="flex-1 min-w-0 space-y-2">
              <p className="text-[12px] font-medium text-[var(--text-secondary)] tabular-nums">
                Downloading {Math.min(completedCount + 1, selectedList.length)} of{' '}
                {selectedList.length}...
              </p>
              <div className="h-2 rounded-[var(--radius-pill)] bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent)] transition-all duration-150"
                  style={{
                    width: `${Math.round(
                      (completedCount / Math.max(1, selectedList.length)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => abortRef.current?.abort()}
            >
              Cancel
            </Button>
          </>
        ) : (
          <>
            <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
              {selectedList.length} selected
            </span>
            <Button
              variant="primary"
              size="md"
              disabled={scanning || selectedList.length === 0}
              onClick={() => void handleStartDownload()}
            >
              <Download className="w-4 h-4" />
              {dirHandle
                ? `Download ${selectedList.length} PDF${selectedList.length === 1 ? '' : 's'}`
                : `Choose folder & download (${selectedList.length})`}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-4">
        {/* Action bar */}
        {!scanning && candidates.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-default)]">
            <span className="text-[12px] text-[var(--text-secondary)]">
              Found <strong className="text-[var(--text-primary)]">{candidates.length}</strong>{' '}
              candidate{candidates.length === 1 ? '' : 's'} ({newCandidatesCount} new)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                disabled={downloading || newCandidatesCount === 0}
                onClick={selectAllNew}
              >
                Select new ({newCandidatesCount})
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={downloading || selectedKeys.size === 0}
                onClick={() => setSelectedKeys(new Set())}
              >
                Deselect all
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={downloading}
                onClick={() => void runScan()}
              >
                <RefreshCw className="w-4 h-4" />
                Rescan
              </Button>
            </div>
          </div>
        )}

        {authRequired && (
          <div className="p-3 rounded-[var(--radius-md)] bg-[var(--warning-soft)] flex items-center justify-between gap-3">
            <p className="text-[12px] leading-[1.5] text-[var(--warning-text)]">
              SCELE session expired. Sign in to SCELE, then click Rescan.
            </p>
            <a
              href={`${SCELE_ORIGIN}/my/`}
              target="_blank"
              rel="noreferrer"
              className="text-[12px] font-semibold text-[var(--warning-text)] underline shrink-0"
            >
              Sign in
            </a>
          </div>
        )}

        {actionError && (
          <div className="p-3 rounded-[var(--radius-md)] bg-[var(--danger-soft)] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[var(--danger)] shrink-0" />
            <p className="text-[12px] leading-[1.5] text-[var(--danger-text)]">
              {actionError}
            </p>
          </div>
        )}

        {downloadSummary && (
          <div className="p-3 rounded-[var(--radius-md)] bg-[var(--success-soft)] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" />
            <p className="text-[12px] leading-[1.5] text-[var(--success-text)]">
              {downloadSummary}
            </p>
          </div>
        )}

        {scanning ? (
          <div className="py-8 flex items-center justify-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
            <p className="text-[14px] text-[var(--text-secondary)]">{scanMessage}</p>
          </div>
        ) : scanError ? (
          <div className="py-6 space-y-3">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-5 h-5 text-[var(--danger)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                  Unable to scan course materials
                </p>
                <p className="text-[12px] text-[var(--text-secondary)]">
                  {scanError}. Make sure you are signed in to SCELE and try again.
                </p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void runScan()}>
              Try again
            </Button>
          </div>
        ) : candidates.length === 0 && !authRequired ? (
          <div className="py-6 flex items-start gap-3">
            <FileText className="w-5 h-5 text-[var(--text-muted)] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                No PDF materials found
              </p>
              <p className="text-[12px] leading-[1.5] text-[var(--text-secondary)]">
                This course does not currently list any PDF resources or folders on its
                main page.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {sections.map(([sectionName, items]) => (
              <section key={sectionName} className="space-y-2">
                <h3 className="text-[12px] font-semibold uppercase tracking-wide leading-[1.3] text-[var(--text-secondary)]">
                  {sectionName}
                </h3>
                <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] divide-y divide-[var(--border-default)] overflow-hidden">
                  {items.map((item) => {
                    const checked = selectedKeys.has(item.key);
                    const dupReason = isAlreadyDownloaded(item, diskPdfNames);
                    const outcome = outcomes[item.key];

                    return (
                      <label
                        key={item.key}
                        className="flex items-start gap-3 p-3 hover:bg-[var(--bg-subtle)] transition-colors duration-150 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={downloading}
                          onChange={() => toggleItem(item.key)}
                          className="mt-1 w-4 h-4 accent-[var(--accent)] cursor-pointer shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-[14px] font-medium leading-[1.3] text-[var(--text-primary)] truncate">
                            {item.title}
                          </p>
                          <p className="text-[12px] leading-[1.5] text-[var(--text-muted)] truncate">
                            {outcome?.filename || item.suggestedFilename}
                            {!item.isCertainPdf ? ' · Resource (will verify PDF)' : ''}
                          </p>
                        </div>

                        <div className="shrink-0">
                          {outcome?.status === 'downloading' ? (
                            <Badge tone="primary">
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Saving
                            </Badge>
                          ) : outcome?.status === 'saved' ? (
                            <Badge tone="success">Saved</Badge>
                          ) : outcome?.status === 'skipped_not_pdf' ? (
                            <Badge tone="neutral">Not PDF</Badge>
                          ) : outcome?.status === 'error' ? (
                            <Badge tone="danger" title={outcome.error}>
                              Error
                            </Badge>
                          ) : dupReason ? (
                            <Badge tone="neutral">
                              {dupReason === 'disk' ? 'In folder' : 'Downloaded'}
                            </Badge>
                          ) : (
                            <Badge tone="primary">New</Badge>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
