<template>
  <v-dialog v-model="showStorageAudit" fullscreen>
    <v-card>
      <v-card-title>Storage & Encryption Audit</v-card-title>
      <v-card-text>
        <p class="text-body-2 mb-3">
          Verifies Storage/Firestore structural integrity and confirms all encrypted data is decryptable with the
          current key.
        </p>
        <div class="d-flex align-center">
          <v-btn color="primary" variant="outlined" :loading="isAuditing" @click="runAudit">Run Audit</v-btn>
          <v-spacer></v-spacer>
          <v-btn color="primary" variant="outlined" class="px-0" @click="close">Close</v-btn>
        </div>
        <div v-if="auditResults" class="mt-4">
          <!-- Summary -->
          <v-alert :type="hasIssues ? 'warning' : 'success'" class="mb-3">
            <div>{{ auditResults.encryptionOk }} items verified OK</div>
            <div v-if="auditResults.encryptionIssues.length">
              ⚠️ {{ auditResults.encryptionIssues.length }} encryption issues found
            </div>
            <div v-if="auditResults.orphanedStorageFiles.length">
              ⚠️ {{ auditResults.orphanedStorageFiles.length }} orphaned Storage files
            </div>
            <div v-if="auditResults.brokenFirestoreRefs.length">
              ⚠️ {{ auditResults.brokenFirestoreRefs.length }} broken Firestore references
            </div>
            <div>Total Storage used: {{ auditResults.totalStorageUsedFormatted }}</div>
          </v-alert>
          <!-- All clear -->
          <div v-if="!hasIssues" class="text-success my-2">
            ✅ All data is correctly encrypted and Storage is in sync.
          </div>
          <!-- Encryption issues -->
          <div v-if="auditResults.encryptionIssues.length" class="mb-3">
            <div class="text-subtitle-2 text-error mb-1">Encryption issues:</div>
            <v-list density="compact">
              <v-list-item
                v-for="issue in auditResults.encryptionIssues"
                :key="issue.id + issue.type"
                :title="`[${issue.collection || issue.type}] ${issue.name}`"
                :subtitle="issue.reason"></v-list-item>
            </v-list>
          </div>

          <!-- Orphaned Storage files -->
          <div v-if="auditResults.orphanedStorageFiles.length" class="mb-3">
            <div class="text-subtitle-2 text-error mb-1">Orphaned Storage files:</div>
            <v-list density="compact">
              <v-list-item
                v-for="file in auditResults.orphanedStorageFiles"
                :key="file.path"
                :title="file.path"
                :subtitle="`${file.sizeFormatted} — ${new Date(file.updated).toLocaleDateString()}`"></v-list-item>
            </v-list>
          </div>

          <!-- Broken refs -->
          <div v-if="auditResults.brokenFirestoreRefs.length" class="mb-3">
            <div class="text-subtitle-2 text-error mb-1">Broken Firestore references:</div>
            <v-list density="compact">
              <v-list-item
                v-for="doc in auditResults.brokenFirestoreRefs"
                :key="doc.id"
                :title="doc.name"
                :subtitle="`Front: ${doc.missingFront || '✓'} | Back: ${doc.missingBack || '✓'}`"></v-list-item>
            </v-list>
          </div>

          <!-- Matched with sizes -->
          <div v-if="auditResults.matched.length">
            <div class="text-subtitle-2 mb-1">
              Verified Storage files: {{ auditResults.matched.length }} folders / {{ auditResults.fileCount }} files
            </div>

            <v-list density="compact">
              <v-list-item
                v-for="doc in auditResults.matched"
                :key="doc.id"
                :title="doc.name"
                :subtitle="`Front: ${doc.frontSize || '—'} | Back: ${doc.backSize || '—'}`"></v-list-item>
            </v-list>
          </div>
        </div>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { ref, computed } from 'vue';
import { auditStorageVsFirestore } from '@/services/storageAudit';
import { alertDialog } from '@/ui/dialogState.js';

const showStorageAudit = ref(false);

function openStorageAudit() {
  showStorageAudit.value = true;
}

function close() {
  showStorageAudit.value = false;
}

const isAuditing = ref(false);
const auditResults = ref(null);

const hasIssues = computed(
  () =>
    auditResults.value &&
    (auditResults.value.encryptionIssues.length > 0 ||
      auditResults.value.orphanedStorageFiles.length > 0 ||
      auditResults.value.brokenFirestoreRefs.length > 0)
);

async function runAudit() {
  isAuditing.value = true;
  auditResults.value = null;
  try {
    auditResults.value = await auditStorageVsFirestore();
  } catch (error) {
    console.error('Audit failed:', error);
    alertDialog('Audit failed', error.message);
  } finally {
    isAuditing.value = false;
  }
}

defineExpose({ openStorageAudit });
</script>
