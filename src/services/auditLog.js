import { db, auth } from '@/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

async function writeAuditLog(type, details) {
  try {
    // Generate timestamp-based ID — colons replaced with periods for Firestore compatibility
    const id = new Date().toISOString().replace(/:/g, '.');
    // e.g. "2026-07-03T20.28.42.000Z"

    await setDoc(doc(db, 'auditLog', id), {
      type,
      timestamp: serverTimestamp(),
      user: auth.currentUser?.email || 'unknown',
      details,
    });
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}

export { writeAuditLog };
