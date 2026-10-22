<template>
  <v-container fluid class="h-100 ma-0 pa-0">
    <v-container fluid class="ma-0 pa-0 d-flex flex-column h-100" style="overflow: visible">
      <!-- FIXED: Changed from v-row to a standard div block to stop vertical expansion -->
      <div class="position-sticky top-0 mx-0 px-0 mb-5" style="z-index: 20; background-color: #f9f9f9">
        <div class="w-100 pb-0 px-0">
          <v-sheet
            class="mx-3 px-4 pt-6 pb-3 mt-4 mb-0 border position-relative"
            style="overflow: visible"
            elevation="0"
            rounded>
            <v-row class="align-center">
              <v-col class="text-center">
                <h1 class="subtitle-1 grey--text text-center">Settings</h1>
              </v-col>
            </v-row>
          </v-sheet>
        </div>
      </div>

      <!-- BUTTON CONTAINER: Now sits tightly right beneath the header -->
      <div v-if="authStore.currUser.admin" class="d-flex flex-column ga-3 mx-3 pa-3" style="background-color: #f9f9f9">
        <div>
          <v-btn color="primary" variant="tonal" class="pa-2 mb-4" @click.stop="openChangePasswordDialog">
            Change password
          </v-btn>
        </div>
        <div>
          <v-btn color="primary" variant="tonal" class="pa-2 mb-4" @click.stop="openStorageAuditDialog">
            Audit Storage
          </v-btn>
        </div>
        <div>
          <v-btn color="primary" variant="tonal" class="pa-2 mb-4" @click.stop="openStorageBackupRestoreDialog">
            Backup / Restore Storage
          </v-btn>
        </div>
        <div>
          <v-btn color="primary" variant="tonal" class="pa-2 mb-4" @click.stop="restoreAllSheets">
            Restore All Firebase Collections
          </v-btn>
        </div>
        <div>
          <v-btn color="primary" variant="tonal" class="pa-2" @click.stop="authStore.handleSignOut">Sign out</v-btn>
        </div>
      </div>

      <!-- VERSION BLOCK: Pins to the bottom -->
      <div class="pa-4 text-center text-grey-darken-1 mt-auto">
        <div class="text-caption font-weight-medium">The Account Companion</div>
        <div class="text-caption">
          Version: {{ VERSION }}
          <br />
          {{ BUILD_DATE }}
        </div>
      </div>
    </v-container>

    <PasswordChangeDialog ref="pwdDialog" />
    <StorageAudit ref="storageAuditDialog" />
    <StorageBackupRestore ref="storageBackupRestoreDialog" />
  </v-container>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { alertDialog } from '@/ui/dialogState.js';
import { clearKey } from '@/services/keyVault';
import { marked } from 'marked';
import { VERSION, BUILD_DATE } from '@/services/version-info.js';
import { db } from '@/firebase';
import { collection, query, getDocs, where } from 'firebase/firestore';
import { encryptBlob, decryptBlob } from '../services/enc.js';

import PasswordChangeDialog from '@/components/PasswordChangeDialog.vue';
import StorageAudit from '@/components/StorageAudit.vue';
import StorageBackupRestore from '@/components/StorageBackupRestore.vue';
import { restoreAllSheets } from '@/services/restoreDB';

const router = useRouter();
const authStore = useAuthStore();

const pwdDialog = ref(null);
function openChangePasswordDialog() {
  pwdDialog.value.open();
}

const storageAuditDialog = ref(false);
function openStorageAuditDialog() {
  storageAuditDialog.value.openStorageAudit();
}

const storageBackupRestoreDialog = ref(false);
function openStorageBackupRestoreDialog() {
  storageBackupRestoreDialog.value.openStorageBackupRestore();
}

// quick manual test, paste into a component or run in browser console
async function testBlobRoundtrip() {
  const original = new Blob(['hello world test content'], { type: 'text/plain' });

  const encrypted = await encryptBlob(original);
  console.log('Encrypted size:', encrypted.size, 'Original size:', original.size);

  const decrypted = await decryptBlob(encrypted, 'text/plain');
  const text = await decrypted.text();
  console.log('Round-tripped text:', text); // should be: hello world test content
}
async function checkEncryptedDataField() {
  const collections = ['accounts', 'documents'];
  const problems = {};

  for (const colName of collections) {
    const snapshot = await getDocs(collection(db, colName));
    const allDocs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));

    const bad = allDocs.filter((d) => {
      const v = d.encryptedData;
      return v === undefined || v === null || v === '';
    });

    problems[colName] = bad.map((d) => d.id);
  }

  console.log('Records with missing/empty encryptedData:', problems);
  return problems;
}

const handleSignOut = async () => {
  clearKey();
  authStore.clearUser();

  try {
    await signOut(auth);
  } catch (error) {
    console.error('Firebase sign-out failed:', error);
  } finally {
    router.replace('/');
  }
};

const about = async () => {
  const res = await fetch('/about.md');
  if (!res.ok) throw new Error(`HTTP ${res.status} while fetching about.md`);
  const markdown = await res.text();
  let html = marked.parse(markdown);
  html = html.replace('VERSION', VERSION).replace('DATE', BUILD_DATE);
  alertDialog('About Secure Accounts', html);
};
</script>
