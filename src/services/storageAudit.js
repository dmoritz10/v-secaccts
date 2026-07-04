import { db, storage } from '@/firebase';
import { collection, getDocs } from 'firebase/firestore';
import { ref as storageRef, listAll, getMetadata, getBytes } from 'firebase/storage';
import { decryptMessage, decryptBlob } from '@/services/enc';

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function verifyEncryptedData(value, docId, collection) {
  if (!value) return { ok: false, reason: 'missing encryptedData field' };

  try {
    const decrypted = await decryptMessage(value);
    JSON.parse(decrypted); // must be valid JSON
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      reason:
        e instanceof SyntaxError
          ? 'decrypted but not valid JSON — possible plaintext or corruption'
          : 'failed to decrypt — wrong key or not encrypted',
    };
  }
}

async function verifyStorageFile(path, mimeType) {
  try {
    const fileRef = storageRef(storage, path);
    const arrayBuffer = await getBytes(fileRef);
    const encryptedBlob = new Blob([arrayBuffer]);
    const decryptedBlob = await decryptBlob(encryptedBlob, mimeType || 'image/jpeg');

    // Verify decrypted content has valid magic bytes
    const header = new Uint8Array(await decryptedBlob.slice(0, 12).arrayBuffer());

    const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    const isPng = header[0] === 0x89 && header[1] === 0x50;
    const isPdf = header[0] === 0x25 && header[1] === 0x50 && header[2] === 0x44 && header[3] === 0x46;

    if (!isJpeg && !isPng && !isPdf) {
      return { ok: false, reason: 'decrypted but unrecognized file format' };
    }

    return { ok: true, size: arrayBuffer.byteLength };
  } catch (e) {
    return {
      ok: false,
      reason: 'failed to decrypt — wrong key or file corrupt',
    };
  }
}

async function auditStorageVsFirestore() {
  const results = {
    // Structure audit
    orphanedStorageFiles: [],
    brokenFirestoreRefs: [],
    matched: [],
    fileCount: 0,
    totalStorageUsed: 0,

    // Encryption audit
    encryptionIssues: [],
    encryptionOk: 0,
  };

  // ── 1. Firestore documents ──────────────────────────────────────────────────
  const [accountsSnap, documentsSnap] = await Promise.all([
    getDocs(collection(db, 'accounts')),
    getDocs(collection(db, 'documents')),
  ]);

  const allFirestoreDocs = [
    ...accountsSnap.docs.map((d) => ({ col: 'accounts', id: d.id, ...d.data() })),
    ...documentsSnap.docs.map((d) => ({ col: 'documents', id: d.id, ...d.data() })),
  ];

  // ── 2. Verify encryptedData on every account/document ──────────────────────
  await Promise.all(
    allFirestoreDocs.map(async (doc) => {
      const check = await verifyEncryptedData(doc.encryptedData, doc.id, doc.col);
      if (!check.ok) {
        results.encryptionIssues.push({
          type: 'firestore',
          collection: doc.col,
          id: doc.id,
          name: doc.name || doc.provider || '(unnamed)',
          reason: check.reason,
        });
      } else {
        results.encryptionOk++;
      }
    })
  );

  // ── 3. Storage structure audit ─────────────────────────────────────────────
  const firestoreDocItems = allFirestoreDocs.filter((d) => d.col === 'documents');

  const storageList = await listAll(storageRef(storage, 'documents'));
  const storageFiles = new Map();

  await Promise.all(
    storageList.prefixes.map(async (folderRef) => {
      const folderContents = await listAll(folderRef);
      await Promise.all(
        folderContents.items.map(async (item) => {
          const meta = await getMetadata(item);
          storageFiles.set(item.fullPath, {
            size: meta.size,
            sizeFormatted: formatBytes(meta.size),
            updated: meta.updated,
            contentType: meta.contentType,
          });
          results.totalStorageUsed += meta.size;
        })
      );
    })
  );

  const expectedPaths = new Map(); // path → { docName, mimeType }
  for (const doc of firestoreDocItems) {
    if (doc.frontPath) expectedPaths.set(doc.frontPath, { docName: doc.name || '(unnamed)', mimeType: doc.frontType });
    if (doc.backPath) expectedPaths.set(doc.backPath, { docName: doc.name || '(unnamed)', mimeType: doc.backType });
  }

  // Orphaned Storage files
  for (const [path, meta] of storageFiles) {
    if (!expectedPaths.has(path)) {
      results.orphanedStorageFiles.push({ path, ...meta });
    }
  }

  // ── 4. Verify encryption on Storage files + check structural match ──────────
  await Promise.all(
    firestoreDocItems.map(async (doc) => {
      const frontMissing = doc.frontPath && !storageFiles.has(doc.frontPath);
      const backMissing = doc.backPath && !storageFiles.has(doc.backPath);

      if (frontMissing || backMissing) {
        results.brokenFirestoreRefs.push({
          id: doc.id,
          name: doc.name || '(unnamed)',
          missingFront: frontMissing ? doc.frontPath : null,
          missingBack: backMissing ? doc.backPath : null,
        });
        return;
      }

      // Verify encryption on existing files
      const fileChecks = await Promise.all([
        doc.frontPath ? verifyStorageFile(doc.frontPath, doc.frontType) : null,
        doc.backPath ? verifyStorageFile(doc.backPath, doc.backType) : null,
      ]);

      const [frontCheck, backCheck] = fileChecks;
      const frontBad = frontCheck && !frontCheck.ok;
      const backBad = backCheck && !backCheck.ok;

      if (frontBad || backBad) {
        results.encryptionIssues.push({
          type: 'storage',
          id: doc.id,
          name: doc.name || '(unnamed)',
          reason: [frontBad ? `front: ${frontCheck.reason}` : null, backBad ? `back: ${backCheck.reason}` : null]
            .filter(Boolean)
            .join(' | '),
        });
      } else if (doc.frontPath || doc.backPath) {
        results.encryptionOk++;
        if (frontCheck) results.fileCount++;
        if (backCheck) results.fileCount++;
        results.matched.push({
          id: doc.id,
          name: doc.name || '(unnamed)',
          frontSize: frontCheck ? formatBytes(frontCheck.size) : null,
          backSize: backCheck ? formatBytes(backCheck.size) : null,
        });
      }
    })
  );
  results.matched.sort((a, b) => a.name.localeCompare(b.name));
  results.totalStorageUsedFormatted = formatBytes(results.totalStorageUsed);

  return results;
}

export { auditStorageVsFirestore };
