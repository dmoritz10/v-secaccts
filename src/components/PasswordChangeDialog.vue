<template>
  <v-dialog v-model="show" max-width="440">
    <v-card>
      <v-card-title class="text-title-large">Change Password</v-card-title>
      <v-form @submit.prevent="submit">
        <v-card-text>
          <v-text-field
            v-model="currentPwd"
            label="Current Password"
            autofocus
            autocomplete="off"
            :type="showCurrentPwd ? 'text' : 'password'"
            :append-inner-icon="showCurrentPwd ? 'mdi-eye-off' : 'mdi-eye'"
            @click:append-inner="showCurrentPwd = !showCurrentPwd"
            variant="outlined" />

          <!-- NEW: option to generate a random password instead of typing one -->
          <v-btn v-if="!useGenerated" variant="tonal" size="small" block class="mb-4" @click="generateAndFill">
            <v-icon start>mdi-dice-multiple</v-icon>
            Generate Strong Password Instead
          </v-btn>

          <!-- NEW: one-time reveal panel for the generated password -->
          <v-alert v-if="useGenerated" type="warning" variant="tonal" class="mb-4">
            <div class="text-body-small mb-2">
              Save this password now — it will not be shown again. It is your only way in if biometric unlock is ever
              unavailable.
            </div>
            <div class="d-flex align-center">
              <code class="text-body-large font-weight-bold" style="user-select: all; word-break: break-all">
                {{ generatedPwd }}
              </code>
              <v-btn icon size="small" variant="text" class="ml-2" @click="copyGenerated">
                <v-icon>mdi-content-copy</v-icon>
              </v-btn>
            </div>
            <v-checkbox
              v-model="savedAcknowledged"
              density="compact"
              hide-details
              label="I have saved this password somewhere secure" />
            <v-btn variant="text" size="small" @click="revertToManual">Use my own password instead</v-btn>
          </v-alert>

          <v-text-field
            v-if="!useGenerated"
            v-model="newPwd"
            label="New Password"
            autocomplete="off"
            :type="showNewPwd ? 'text' : 'password'"
            :append-inner-icon="showNewPwd ? 'mdi-eye-off' : 'mdi-eye'"
            @click:append-inner="showNewPwd = !showNewPwd"
            variant="outlined" />
          <v-text-field
            v-if="!useGenerated"
            v-model="confirmPwd"
            label="Confirm New Password"
            autocomplete="off"
            :type="showConfirmPwd ? 'text' : 'password'"
            :append-inner-icon="showConfirmPwd ? 'mdi-eye-off' : 'mdi-eye'"
            @click:append-inner="showConfirmPwd = !showConfirmPwd"
            variant="outlined"
            :error="confirmError"
            :error-messages="confirmErrorMsg"
            @blur="confirmTouched = true" />

          <!-- NEW: heads-up that biometric unlock will need re-enrollment everywhere -->
          <v-alert type="info" variant="tonal" density="compact" class="mt-2">
            Changing the password will disable fingerprint/Windows Hello unlock on every device for both users. Each
            device will need to re-enable it after this change.
          </v-alert>
        </v-card-text>
        <v-card-actions>
          <v-spacer></v-spacer>
          <v-btn text @click="cancel">Cancel</v-btn>
          <v-btn color="primary" :disabled="!canSubmit" @click="submit">OK</v-btn>
        </v-card-actions>
      </v-form>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { ref, computed } from 'vue';
import { collection, doc, query, getDocs, where, writeBatch, deleteDoc } from 'firebase/firestore';
import { ref as storageRef, uploadBytes } from 'firebase/storage';
import { db, storage, auth } from '@/firebase';
import { signOut } from 'firebase/auth';
import { toast, alertDialog, blockScreen, unblockScreen } from '@/ui/dialogState.js';
import { getOption, encryptAccts, decryptAccts } from '@/services/common';
import { buildVerifierData, verifyPassword, encryptBlob } from '@/services/enc';
import { setKey, getKey, clearKey } from '@/services/keyVault';
import { useDocumentStore } from '@/stores/document';
import { writeAuditLog } from '@/services/auditLog';

const documentStore = useDocumentStore();

const strongRegex = new RegExp('^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*])(?=.{8,})');
const invalidPwdMsg = `Passwords must contain at least
    1 lowercase alphabetical character and
    1 uppercase alphabetical character and
    1 numeric character and
    1 special character and
    8 characters
    `;

const show = ref(false);
const currentPwd = ref('');
const newPwd = ref('');
const confirmPwd = ref('');
const confirmTouched = ref(false);
const showCurrentPwd = ref(false);
const showNewPwd = ref(false);
const showConfirmPwd = ref(false);

// NEW: generated-password state
const useGenerated = ref(false);
const generatedPwd = ref('');
const savedAcknowledged = ref(false);

const confirmErrorMsg = computed(() => {
  if (useGenerated.value) return ''; // generated passwords are validated by construction
  if (!confirmTouched.value) return '';
  if (!confirmPwd.value) return 'Please confirm your password';
  if (newPwd.value !== confirmPwd.value) return 'Passwords do not match';
  if (!strongRegex.test(newPwd.value)) return invalidPwdMsg;
  return '';
});

const confirmError = computed(() => confirmErrorMsg.value !== '');

const canSubmit = computed(() => {
  if (!currentPwd.value) return false;
  if (useGenerated.value) return savedAcknowledged.value;
  return newPwd.value && confirmPwd.value && !confirmError.value;
});

// NEW: cryptographically random password generator, guaranteed to satisfy strongRegex
function generateStrongPassword(length = 24) {
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '0123456789';
  const special = '!@#$%^&*';
  const all = lower + upper + digits + special;

  const randIndex = (max) => crypto.getRandomValues(new Uint32Array(1))[0] % max;
  const pick = (charset) => charset[randIndex(charset.length)];

  const chars = [pick(lower), pick(upper), pick(digits), pick(special)];
  while (chars.length < length) {
    chars.push(pick(all));
  }
  // Fisher-Yates shuffle so the guaranteed characters aren't always in the first 4 positions
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function generateAndFill() {
  generatedPwd.value = generateStrongPassword();
  newPwd.value = generatedPwd.value;
  confirmPwd.value = generatedPwd.value;
  useGenerated.value = true;
  savedAcknowledged.value = false;
}

function revertToManual() {
  useGenerated.value = false;
  generatedPwd.value = '';
  newPwd.value = '';
  confirmPwd.value = '';
  savedAcknowledged.value = false;
  confirmTouched.value = false;
}

async function copyGenerated() {
  try {
    await navigator.clipboard.writeText(generatedPwd.value);
    toast('Copied to clipboard', 2000);
  } catch (e) {
    console.warn('Clipboard copy failed:', e);
  }
}

function open() {
  currentPwd.value = '';
  newPwd.value = '';
  confirmPwd.value = '';
  confirmTouched.value = false;
  showCurrentPwd.value = false;
  showNewPwd.value = false;
  showConfirmPwd.value = false;
  useGenerated.value = false;
  generatedPwd.value = '';
  savedAcknowledged.value = false;
  show.value = true;
}

function cancel() {
  show.value = false;
  currentPwd.value = null;
  confirmPwd.value = null;
  newPwd.value = null;
  generatedPwd.value = '';
  useGenerated.value = false;
  savedAcknowledged.value = false;
}

async function getVaultDocRef() {
  const options = collection(db, 'options');
  const q = query(options, where('key', '==', 'vault'));
  const querySnapshot = await getDocs(q);

  if (querySnapshot.empty) {
    return doc(collection(db, 'options'));
  }
  return doc(db, 'options', querySnapshot.docs[0].id);
}

async function commitPasswordChange(verifierData, reEncAccts, reEncDocs) {
  const batch = writeBatch(db);

  const vaultRef = await getVaultDocRef();
  const { key, ...vaultPayload } = verifierData;
  batch.set(vaultRef, { key: 'vault', value: vaultPayload });

  for (const acct of reEncAccts) {
    const { id, ...rest } = acct;
    batch.set(doc(db, 'accounts', id), rest);
  }

  for (const docItem of reEncDocs) {
    const { id, ...rest } = docItem;
    batch.set(doc(db, 'documents', id), rest);
  }

  return batch.commit();
}

async function reEncryptDocumentFiles(documents) {
  const results = [];

  for (const docItem of documents) {
    const entry = { id: docItem.id, name: docItem.name, frontPath: docItem.frontPath, backPath: docItem.backPath };

    if (docItem.frontPath) {
      try {
        entry.frontBlob = await documentStore.downloadDocumentFile(docItem.frontPath, docItem.frontType);
      } catch (e) {
        throw new Error(
          `Failed to decrypt FRONT file for document "${docItem.name}" (id: ${docItem.id}, path: ${docItem.frontPath}): ${e.message}`
        );
      }
    }

    if (docItem.backPath) {
      try {
        entry.backBlob = await documentStore.downloadDocumentFile(docItem.backPath, docItem.backType);
      } catch (e) {
        throw new Error(
          `Failed to decrypt BACK file for document "${docItem.name}" (id: ${docItem.id}, path: ${docItem.backPath}): ${e.message}`
        );
      }
    }

    results.push(entry);
  }

  console.log('Decrypt Document images', results.length);
  return results;
}

async function uploadReEncryptedFiles(decryptedEntries) {
  const completed = [];

  for (const entry of decryptedEntries) {
    if (entry.frontBlob) {
      try {
        const encrypted = await encryptBlob(entry.frontBlob);
        await uploadBytes(storageRef(storage, entry.frontPath), encrypted);
        completed.push(`${entry.name} (FRONT)`);
      } catch (e) {
        throw new Error(
          `Failed to re-upload FRONT file for document "${entry.name}" (id: ${entry.id}, path: ${entry.frontPath}) after re-encrypting ${completed.length} file(s) already: ${e.message}. ` +
            `Already migrated to NEW key: ${completed.join(', ') || 'none'}.`
        );
      }
    }

    if (entry.backBlob) {
      try {
        const encrypted = await encryptBlob(entry.backBlob);
        await uploadBytes(storageRef(storage, entry.backPath), encrypted);
        completed.push(`${entry.name} (BACK)`);
      } catch (e) {
        throw new Error(
          `Failed to re-upload BACK file for document "${entry.name}" (id: ${entry.id}, path: ${entry.backPath}) after re-encrypting ${completed.length} file(s) already: ${e.message}. ` +
            `Already migrated to NEW key: ${completed.join(', ') || 'none'}.`
        );
      }
    }
  }

  console.log('Encrypt and upload Document images', completed.length);

  return completed;
}

// NEW: delete every user's wrappedKeys subcollection — necessary because the shared
// master key changes, so every existing biometric-wrapped copy of the OLD key becomes
// unrecoverable garbage. Deliberately scoped across ALL users, not just the one changing
// the password, since this is a shared vault with one shared key.
async function clearAllWrappedKeys() {
  const usersSnap = await getDocs(collection(db, 'users'));
  const deletions = [];

  for (const userDoc of usersSnap.docs) {
    const wrappedSnap = await getDocs(collection(db, 'users', userDoc.id, 'wrappedKeys'));
    wrappedSnap.docs.forEach((d) => deletions.push(deleteDoc(d.ref)));
  }

  await Promise.all(deletions);
  return deletions.length;
}

async function submit() {
  if (!canSubmit.value) return;

  const vault = await getOption('vault');
  if (!vault) {
    alertDialog('Database open error');
    clearKey();
    await signOut(auth);
    return;
  }

  show.value = false;

  const currKey = await verifyPassword(currentPwd.value, vault);
  currentPwd.value = null;

  if (!currKey) {
    newPwd.value = null;
    generatedPwd.value = '';
    alertDialog('Change Password', 'Invalid password');
    return;
  }

  const oldKey = getKey();

  let decAccts = null;
  let decDocs = null;
  let decryptedFileEntries = null;
  let reEncAccts = null;
  let reEncDocs = null;

  try {
    blockScreen('Decrypt Accounts');
    console.log('Decrypt Accounts');

    const acctsSnapshot = await getDocs(collection(db, 'accounts'));
    const accts = acctsSnapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    decAccts = await decryptAccts(accts);

    blockScreen('Decrypt Documents');
    console.log('Decrypt Documents');
    const docsSnapshot = await getDocs(collection(db, 'documents'));
    const docs = docsSnapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    decDocs = await decryptAccts(docs);

    // Decrypt all document files with the OLD key, while it's still active
    blockScreen('Decrypt Document Images');
    console.log('Decrypt Document Images');
    decryptedFileEntries = await reEncryptDocumentFiles(docs);

    const finalNewPwd = useGenerated.value ? generatedPwd.value : newPwd.value;
    const verifierData = await buildVerifierData(finalNewPwd);
    newPwd.value = null;
    generatedPwd.value = ''; // clear from memory now that it's served its purpose for buildVerifierData
    const newKey = verifierData.key;
    setKey(newKey);

    blockScreen('Encrypt Accounts');
    console.log('Encrypt Accounts');
    reEncAccts = await encryptAccts(decAccts);
    decAccts = null;

    blockScreen('Encrypt Documents');
    console.log('Encrypt Documents');
    reEncDocs = await encryptAccts(decDocs);
    decDocs = null;

    // Re-encrypt + re-upload files with the NEW key
    blockScreen('Re-encrypt and upload  Document Images.  \n\nNot restartable after this point. \n\nDo not interrupt.');
    console.log('Re-encrypt and upload  Document Images');
    console.warn('Not restartable after this step');

    await uploadReEncryptedFiles(decryptedFileEntries);

    blockScreen('Upload re-encrypted Accounts, Documents and commit new password');
    console.log('Upload re-encrypted Accounts, Documents and commit new password');

    await commitPasswordChange(verifierData, reEncAccts, reEncDocs);
    console.log('commitPasswordChange complete');

    // NEW: clear stale biometric registrations. Deliberately NOT inside the try/catch's
    // failure path below — the password change already succeeded at this point, so a
    // failure here should surface as a separate, less alarming warning, not roll back
    // or claim the old password is still active.
    let wrappedKeysCleared = 0;
    try {
      blockScreen('Clearing old fingerprint/biometric registrations');
      wrappedKeysCleared = await clearAllWrappedKeys();
    } catch (wkError) {
      console.error('Failed to clear wrappedKeys (password change itself succeeded):', wkError);
      toast(
        'Password changed, but clearing old fingerprint registrations failed. Clear them manually in Firestore.',
        6000
      );
    }

    await writeAuditLog('passwordChange', {
      accountsReEncrypted: reEncAccts.length,
      documentsReEncrypted: reEncDocs.length,
      filesReEncrypted: decryptedFileEntries.length,
      wrappedKeysCleared,
      generatedPassword: useGenerated.value,
    });

    toast('Password changed. Fingerprint unlock must be re-enabled on each device.', 4000);
  } catch (error) {
    console.error('Password change failed:', error);
    setKey(oldKey);
    alertDialog(
      'Change Password Failed',
      error.message || 'An unknown error occurred. Your old password is still active.'
    );
  } finally {
    // Always runs — clears sensitive data regardless of success or failure
    decryptedFileEntries = null;
    reEncAccts = null;
    reEncDocs = null;
    generatedPwd.value = '';
    useGenerated.value = false;
    savedAcknowledged.value = false;
    unblockScreen();
  }
}

defineExpose({ open });
</script>
