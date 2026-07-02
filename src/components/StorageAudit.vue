<template>
  <v-dialog v-model="showStorageAudit" max-width="400">
    <v-card class="ma-4">
      <v-card-title>Storage Audit</v-card-title>
      <v-card-text>
        <p class="text-body-2 mb-3">
          Compares Storage files against Firestore document references to find orphaned files or broken links.
        </p>
        <v-btn color="primary" variant="outlined" :loading="isAuditing" @click="runAudit">Run Audit</v-btn>

        <div v-if="auditResults" class="mt-4">
          <!-- Summary -->
          <v-alert
            :type="
              auditResults.orphanedStorageFiles.length === 0 && auditResults.brokenFirestoreRefs.length === 0
                ? 'success'
                : 'warning'
            "
            class="mb-3">
            {{ auditResults.matched.length }} matched | {{ auditResults.orphanedStorageFiles.length }} orphaned |
            {{ auditResults.brokenFirestoreRefs.length }} broken | Total: {{ auditResults.totalStorageUsedFormatted }}
          </v-alert>

          <!-- Orphaned Storage files -->
          <div v-if="auditResults.orphanedStorageFiles.length">
            <div class="text-subtitle-2 text-error mb-1">Orphaned Storage files (no matching document):</div>
            <v-list density="compact">
              <v-list-item v-for="path in auditResults.orphanedStorageFiles" :key="path" :subtitle="path"></v-list-item>
            </v-list>
          </div>

          <!-- Broken Firestore references -->
          <div v-if="auditResults.brokenFirestoreRefs.length" class="mt-2">
            <div class="text-subtitle-2 text-error mb-1">Broken Firestore references (file missing from Storage):</div>
            <v-list density="compact">
              <v-list-item
                v-for="doc in auditResults.brokenFirestoreRefs"
                :key="doc.id"
                :title="doc.name"
                :subtitle="`Front: ${doc.missingFront || '✓'} | Back: ${doc.missingBack || '✓'}`"></v-list-item>
            </v-list>
          </div>

          <!-- All clear -->
          <div
            v-if="auditResults.orphanedStorageFiles.length === 0 && auditResults.brokenFirestoreRefs.length === 0"
            class="text-success">
            ✅ Storage and Firestore are perfectly in sync.
          </div>

          <!-- Updated matched list — show sizes -->
          <div v-if="auditResults.matched.length" class="mt-2">
            <div class="text-subtitle-2 mb-1">Matched documents:</div>
            <v-list density="compact">
              <v-list-item
                v-for="doc in auditResults.matched"
                :key="doc.id"
                :title="doc.name"
                :subtitle="`Front: ${doc.frontSize || '—'} | Back: ${doc.backSize || '—'}`"></v-list-item>
            </v-list>
          </div>

          <!-- Updated orphaned list — show sizes -->
          <div v-if="auditResults.orphanedStorageFiles.length">
            <div class="text-subtitle-2 text-error mb-1">Orphaned Storage files:</div>
            <v-list density="compact">
              <v-list-item
                v-for="file in auditResults.orphanedStorageFiles"
                :key="file.path"
                :title="file.path"
                :subtitle="`${file.sizeFormatted} — last updated ${new Date(file.updated).toLocaleDateString()}`"></v-list-item>
            </v-list>
          </div>
        </div>
      </v-card-text>
      <v-card-actions>
        <v-spacer></v-spacer>
        <v-btn text @click="close">Close</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { ref } from 'vue';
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
