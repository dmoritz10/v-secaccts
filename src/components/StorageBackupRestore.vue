<template>
  <v-dialog v-model="showBackupRestoreStorage" fullscreen>
    <div class="d-flex flex-column bg-surface" style="min-height: 100vh">
      <!-- Backup section -->
      <v-card>
        <v-card-title>Storage Backup/Restore</v-card-title>
        <v-card-text>
          <p class="text-body-medium mb-3">
            Creates a dated snapshot of all document files in Storage. Up to 3 snapshots are kept — oldest is deleted
            automatically.
          </p>

          <div class="d-flex align-center">
            <v-btn color="primary" variant="outlined" :loading="isBackingUp" @click="runBackup">Run Backup</v-btn>
            <v-spacer></v-spacer>
            <v-btn color="primary" variant="outlined" class="px-0" @click="close">Close</v-btn>
          </div>

          <v-progress-linear
            v-if="backupProgress"
            class="mt-3"
            :model-value="(backupProgress.completed / backupProgress.total) * 100"
            color="primary"
            height="8"
            rounded></v-progress-linear>
          <div v-if="backupProgress" class="text-body-small mt-1">
            {{ backupProgress.completed }} / {{ backupProgress.total }} files
          </div>
        </v-card-text>
      </v-card>

      <!-- Restore section -->
      <v-card>
        <v-card-title>Storage Restore</v-card-title>
        <v-card-text>
          <p class="text-body-medium mb-3">
            Restores all document files from a chosen backup snapshot.
            <strong>Current files will be overwritten.</strong>
          </p>

          <v-select
            v-model="selectedBackup"
            :items="availableBackups"
            label="Select backup to restore"
            variant="outlined"
            density="compact"
            :loading="isLoadingBackups"
            :disabled="availableBackups.length === 0"
            class="mb-3"></v-select>

          <v-btn
            color="error"
            variant="outlined"
            :loading="isRestoring"
            :disabled="!selectedBackup"
            @click="runRestore">
            Restore from Selected Backup
          </v-btn>

          <v-progress-linear
            v-if="restoreProgress"
            class="mt-3"
            :model-value="(restoreProgress.completed / restoreProgress.total) * 100"
            color="error"
            height="8"
            rounded></v-progress-linear>
          <div v-if="restoreProgress" class="text-body-small mt-1">
            {{ restoreProgress.completed }} / {{ restoreProgress.total }} files
          </div>

          <p v-if="availableBackups.length === 0 && !isLoadingBackups" class="text-body-small text-grey mt-2">
            No backups available yet. Run a backup first.
          </p>
        </v-card-text>
      </v-card>
    </div>
  </v-dialog>
</template>
<script setup>
import { ref, onMounted } from 'vue';
import { backupStorage, restoreStorage, listBackups } from '@/services/storageBackupRestore';
import { alertDialog, confirmDialog, blockScreen, unblockScreen, toast } from '@/ui/dialogState.js';

const showBackupRestoreStorage = ref(false);

function openStorageBackupRestore() {
  showBackupRestoreStorage.value = true;
}

function close() {
  showBackupRestoreStorage.value = false;
}

// Backup
const isBackingUp = ref(false);
const backupProgress = ref(null); // { completed, total }

// Restore
const isRestoring = ref(false);
const restoreProgress = ref(null);
const availableBackups = ref([]);
const selectedBackup = ref(null);
const isLoadingBackups = ref(false);

onMounted(async () => {
  await loadBackups();
});

async function loadBackups() {
  isLoadingBackups.value = true;
  try {
    const folders = await listBackups();
    // Show newest first
    availableBackups.value = folders.slice().reverse();
    if (availableBackups.value.length > 0) {
      selectedBackup.value = availableBackups.value[0]; // default to most recent
    }
  } catch (e) {
    console.error('Could not load backups:', e);
  } finally {
    isLoadingBackups.value = false;
  }
}

async function runBackup() {
  const ok = await confirmDialog(
    'Backup Storage',
    `This will copy all document files to a new backup snapshot. Up to ${3} snapshots are kept — oldest will be deleted if over the limit. Continue?`
  );
  if (!ok) return;

  isBackingUp.value = true;
  backupProgress.value = null;

  try {
    blockScreen('Backing up...');
    const result = await backupStorage((progress) => {
      backupProgress.value = progress;
    });

    await loadBackups(); // refresh list
    selectedBackup.value = availableBackups.value[0]; // select the new one

    toast(`Backup complete — ${result.fileCount} files (${formatBytes(result.totalBytes)})`, 4000);

    if (result.deletedOldBackup) {
      console.log('Deleted old backup:', result.deletedOldBackup);
    }
  } catch (error) {
    console.error('Backup failed:', error);
    alertDialog('Backup failed', error.message);
  } finally {
    isBackingUp.value = false;
    backupProgress.value = null;
    unblockScreen();
  }
}

async function runRestore() {
  if (!selectedBackup.value) return;

  const ok = await confirmDialog(
    'Restore Storage',
    `This will OVERWRITE all current document files with files from backup <strong>${selectedBackup.value}</strong>.<br><br>This cannot be undone. Are you sure?`
  );
  if (!ok) return;

  isRestoring.value = true;
  restoreProgress.value = null;

  try {
    blockScreen('Restoring...');
    const result = await restoreStorage(selectedBackup.value, (progress) => {
      restoreProgress.value = progress;
    });
    toast(`Restore complete — ${result.fileCount} files restored`, 4000);
  } catch (error) {
    console.error('Restore failed:', error);
    alertDialog('Restore failed', error.message);
  } finally {
    isRestoring.value = false;
    restoreProgress.value = null;
    unblockScreen();
  }
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

defineExpose({ openStorageBackupRestore });
</script>
