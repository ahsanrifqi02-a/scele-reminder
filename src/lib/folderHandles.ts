import { sanitizeFilename, sanitizeFolderName } from './materialParser';

const DB_NAME = 'scele-reminder-fs';
const DB_VERSION = 1;
const STORE_NAME = 'courseFolders';

type PermissionStateValue = 'granted' | 'denied' | 'prompt';

interface DirectoryHandleWithPerms extends FileSystemDirectoryHandle {
  queryPermission?: (descriptor: { mode: 'read' | 'readwrite' }) => Promise<PermissionStateValue>;
  requestPermission?: (descriptor: { mode: 'read' | 'readwrite' }) => Promise<PermissionStateValue>;
  values?: () => AsyncIterableIterator<FileSystemHandle>;
}

interface WindowWithDirectoryPicker extends Window {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
    startIn?: 'desktop' | 'documents' | 'downloads' | 'music' | 'pictures' | 'videos';
  }) => Promise<FileSystemDirectoryHandle>;
}

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as WindowWithDirectoryPicker).showDirectoryPicker === 'function';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveCourseFolderHandle(
  courseId: string,
  handle: FileSystemDirectoryHandle
): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(handle, courseId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save folder handle'));
  });
  db.close();
}

export async function getCourseFolderHandle(
  courseId: string
): Promise<FileSystemDirectoryHandle | null> {
  const db = await openDb();
  const result = await new Promise<FileSystemDirectoryHandle | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(courseId);
    req.onsuccess = () => resolve((req.result as FileSystemDirectoryHandle | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('Failed to read folder handle'));
  });
  db.close();
  return result;
}

export async function removeCourseFolderHandle(courseId: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(courseId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete folder handle'));
  });
  db.close();
}

/**
 * Opens Chrome's native folder picker and persists the selected directory handle
 * for the given courseId in IndexedDB. Returns null if the user cancels.
 */
export async function pickCourseFolder(
  courseId: string
): Promise<FileSystemDirectoryHandle | null> {
  const picker = (window as WindowWithDirectoryPicker).showDirectoryPicker;
  if (!picker) {
    throw new Error('File System Access API is not supported in this browser.');
  }

  try {
    const handle = await picker({
      id: `scele-course-${courseId}`,
      mode: 'readwrite',
    });
    await saveCourseFolderHandle(courseId, handle);
    return handle;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return null;
    }
    throw err;
  }
}

export async function hasFolderPermission(
  handle: FileSystemDirectoryHandle,
  mode: 'read' | 'readwrite' = 'readwrite'
): Promise<boolean> {
  const h = handle as DirectoryHandleWithPerms;
  if (!h.queryPermission) return true;
  try {
    return (await h.queryPermission({ mode })) === 'granted';
  } catch {
    return false;
  }
}

export async function ensureFolderPermission(
  handle: FileSystemDirectoryHandle,
  mode: 'read' | 'readwrite' = 'readwrite'
): Promise<boolean> {
  const h = handle as DirectoryHandleWithPerms;
  if (!h.queryPermission || !h.requestPermission) return true;
  try {
    if ((await h.queryPermission({ mode })) === 'granted') {
      return true;
    }
    return (await h.requestPermission({ mode })) === 'granted';
  } catch {
    return false;
  }
}

/**
 * Lists lowercased `.pdf` filenames already present in the directory
 * (and immediate subfolders when `includeSubfolders` is true) without prompting.
 */
export async function listExistingPdfNames(
  dirHandle: FileSystemDirectoryHandle,
  includeSubfolders: boolean
): Promise<Set<string>> {
  const names = new Set<string>();
  const h = dirHandle as DirectoryHandleWithPerms;
  if (!h.values) return names;

  if (!(await hasFolderPermission(dirHandle, 'read'))) {
    return names;
  }

  try {
    for await (const entry of h.values()) {
      if (entry.kind === 'file' && entry.name.toLowerCase().endsWith('.pdf')) {
        names.add(entry.name.toLowerCase());
      } else if (includeSubfolders && entry.kind === 'directory') {
        const sub = entry as DirectoryHandleWithPerms;
        if (!sub.values) continue;
        try {
          for await (const subEntry of sub.values()) {
            if (subEntry.kind === 'file' && subEntry.name.toLowerCase().endsWith('.pdf')) {
              names.add(subEntry.name.toLowerCase());
            }
          }
        } catch {
          // ignore unreadable subfolder
        }
      }
    }
  } catch {
    // ignore permission/read errors
  }

  return names;
}

/**
 * Writes a PDF Blob into the target local folder (or into a sanitized section subfolder).
 */
export async function writePdfToFolder(
  dirHandle: FileSystemDirectoryHandle,
  rawFilename: string,
  blob: Blob,
  sectionSubfolder?: string
): Promise<string> {
  const safeFilename = sanitizeFilename(rawFilename);
  let targetDir = dirHandle;

  if (sectionSubfolder && sectionSubfolder.trim()) {
    const safeSub = sanitizeFolderName(sectionSubfolder);
    if (safeSub) {
      targetDir = await dirHandle.getDirectoryHandle(safeSub, { create: true });
    }
  }

  const fileHandle = await targetDir.getFileHandle(safeFilename, { create: true });
  const writable = await fileHandle.createWritable();
  try {
    await writable.write(blob);
    await writable.close();
  } catch (err) {
    await writable.abort();
    throw err;
  }

  return safeFilename;
}
