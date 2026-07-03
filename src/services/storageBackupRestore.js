import { storage, db } from '@/firebase';
import { ref as storageRef, listAll, getBytes, uploadBytes, deleteObject, getMetadata } from 'firebase/storage';
import { collection, getDocs } from 'firebase/firestore';
import { writeAuditLog } from '@/services/auditLog';

const MAX_BACKUPS = 3;
const BACKUP_ROOT = 'backup';

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// List all existing backup folders, sorted oldest first
async function listBackups() {
  const root = await listAll(storageRef(storage, BACKUP_ROOT));
  const folders = root.prefixes.map((f) => f.name).sort(); // ISO timestamps sort correctly as strings
  return folders; // e.g. ['2026-06-29T10:15:00', '2026-07-01T09:00:00']
}

// Delete all files in a backup folder
async function deleteBackup(folderName) {
  const folderRef = storageRef(storage, `${BACKUP_ROOT}/${folderName}/documents`);
  try {
    const contents = await listAll(folderRef);
    await Promise.all(
      contents.prefixes.map(async (subFolder) => {
        const subContents = await listAll(subFolder);
        await Promise.all(subContents.items.map((item) => deleteObject(item)));
      })
    );
  } catch (e) {
    console.warn('Could not delete backup folder (may not exist):', folderName, e);
  }
}

// Copy all files from documents/ to backup/{timestamp}/documents/
async function backupStorage(onProgress) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19); // e.g. 2026-07-02T15-30-00
  const backupFolder = timestamp;

  // 1. List all current storage files
  const sourceRoot = await listAll(storageRef(storage, 'documents'));
  const allItems = [];

  await Promise.all(
    sourceRoot.prefixes.map(async (folderRef) => {
      const contents = await listAll(folderRef);
      contents.items.forEach((item) => allItems.push(item));
    })
  );

  if (allItems.length === 0) {
    return { fileCount: 0, totalBytes: 0, backupFolder, deletedOldBackup: null };
  }

  // 2. Copy each file to backup location
  let totalBytes = 0;
  let completed = 0;

  await Promise.all(
    allItems.map(async (item) => {
      const [bytes, meta] = await Promise.all([getBytes(item), getMetadata(item)]);

      const destPath = `${BACKUP_ROOT}/${backupFolder}/${item.fullPath}`;
      await uploadBytes(storageRef(storage, destPath), bytes, {
        contentType: meta.contentType,
      });

      totalBytes += bytes.byteLength;
      completed++;
      onProgress?.({ completed, total: allItems.length });
    })
  );

  // 3. Enforce MAX_BACKUPS — delete oldest if over limit
  const existingBackups = await listBackups();
  // Filter out the one we just created so we're counting pre-existing ones
  const oldBackups = existingBackups.filter((f) => f !== backupFolder);
  let deletedOldBackup = null;

  if (oldBackups.length >= MAX_BACKUPS) {
    // Delete all oldest beyond the limit (keeps MAX_BACKUPS - 1 old + 1 new = MAX_BACKUPS total)
    const toDelete = oldBackups.slice(0, oldBackups.length - (MAX_BACKUPS - 1));
    for (const folder of toDelete) {
      await deleteBackup(folder);
      deletedOldBackup = folder; // log the last one deleted
    }
  }

  // 4. Write audit log
  await writeAuditLog('backup', {
    backupFolder,
    fileCount: allItems.length,
    totalBytes,
    totalBytesFormatted: formatBytes(totalBytes),
    deletedOldBackup,
  });

  return { fileCount: allItems.length, totalBytes, backupFolder, deletedOldBackup };
}

// Restore all files from a chosen backup folder back to documents/
async function restoreStorage(backupFolder, onProgress) {
  const sourceRoot = storageRef(storage, `${BACKUP_ROOT}/${backupFolder}/documents`);
  const contents = await listAll(sourceRoot);

  const allItems = [];
  await Promise.all(
    contents.prefixes.map(async (folderRef) => {
      const subContents = await listAll(folderRef);
      subContents.items.forEach((item) => allItems.push(item));
    })
  );

  if (allItems.length === 0) {
    throw new Error(`No files found in backup folder: ${backupFolder}`);
  }

  let completed = 0;

  await Promise.all(
    allItems.map(async (item) => {
      const [bytes, meta] = await Promise.all([getBytes(item), getMetadata(item)]);

      // Strip the backup prefix to get the original path
      // item.fullPath = "backup/2026-07-02T15-30-00/documents/abc123/front"
      // destPath      = "documents/abc123/front"
      const destPath = item.fullPath.replace(`${BACKUP_ROOT}/${backupFolder}/`, '');

      await uploadBytes(storageRef(storage, destPath), bytes, {
        contentType: meta.contentType,
      });

      completed++;
      onProgress?.({ completed, total: allItems.length });
    })
  );

  // Write audit log
  await writeAuditLog('restore', {
    restoredFrom: backupFolder,
    fileCount: allItems.length,
  });

  return { fileCount: allItems.length, restoredFrom: backupFolder };
}

export { backupStorage, restoreStorage, listBackups };
