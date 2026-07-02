import { db, storage } from '@/firebase';
import { collection, getDocs } from 'firebase/firestore';
import { ref as storageRef, listAll, getMetadata } from 'firebase/storage';

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function auditStorageVsFirestore() {
  const results = {
    orphanedStorageFiles: [],
    brokenFirestoreRefs: [],
    matched: [],
    totalStorageUsed: 0,
  };

  // 1. Get all Firestore documents
  const snapshot = await getDocs(collection(db, 'documents'));
  const firestoreDocs = snapshot.docs.map((d) => ({
    id: d.id,
    name: d.data().name || '(unnamed)',
    frontPath: d.data().frontPath || null,
    backPath: d.data().backPath || null,
  }));

  // 2. Get all Storage files + their metadata
  const storageList = await listAll(storageRef(storage, 'documents'));

  const storageFiles = new Map(); // path → { size, sizeFormatted }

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
          });
          results.totalStorageUsed += meta.size;
        })
      );
    })
  );

  // 3. Build expected paths from Firestore
  const expectedPaths = new Set();
  for (const doc of firestoreDocs) {
    if (doc.frontPath) expectedPaths.add(doc.frontPath);
    if (doc.backPath) expectedPaths.add(doc.backPath);
  }

  // 4. Orphaned Storage files
  for (const [path, meta] of storageFiles) {
    if (!expectedPaths.has(path)) {
      results.orphanedStorageFiles.push({
        path,
        ...meta,
      });
    }
  }

  // 5. Broken Firestore refs + matched
  for (const doc of firestoreDocs) {
    const frontMissing = doc.frontPath && !storageFiles.has(doc.frontPath);
    const backMissing = doc.backPath && !storageFiles.has(doc.backPath);

    if (frontMissing || backMissing) {
      results.brokenFirestoreRefs.push({
        id: doc.id,
        name: doc.name,
        missingFront: frontMissing ? doc.frontPath : null,
        missingBack: backMissing ? doc.backPath : null,
      });
    } else if (doc.frontPath || doc.backPath) {
      const frontSize = doc.frontPath ? storageFiles.get(doc.frontPath)?.sizeFormatted : null;
      const backSize = doc.backPath ? storageFiles.get(doc.backPath)?.sizeFormatted : null;
      results.matched.push({
        id: doc.id,
        name: doc.name,
        frontSize,
        backSize,
      });
    }
  }

  results.totalStorageUsedFormatted = formatBytes(results.totalStorageUsed);
  return results;
}

export { auditStorageVsFirestore };
