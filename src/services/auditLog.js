import { db, auth } from '@/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

async function writeAuditLog(type, details) {
  try {
    await addDoc(collection(db, 'auditLog'), {
      type,
      timestamp: serverTimestamp(),
      user: auth.currentUser?.email || 'unknown',
      details,
    });
  } catch (error) {
    // Audit log failure should never block the main operation
    console.error('Failed to write audit log:', error);
  }
}

export { writeAuditLog };
