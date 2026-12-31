<template>
  <v-dialog v-model="spreadsheetPicker.visible" max-width="700" persistent>
    <v-card>
      <v-toolbar density="compact" color="surface">
        <v-toolbar-title>Select Backup Spreadsheet</v-toolbar-title>
      </v-toolbar>

      <v-card-text class="pb-0">
        <v-text-field
          v-model="search"
          label="Search spreadsheets"
          prepend-inner-icon="mdi-magnify"
          variant="outlined"
          density="compact"
          clearable
          hide-details />

        <v-checkbox v-model="showAll" label="Show all spreadsheets" density="compact" hide-details />
      </v-card-text>

      <v-progress-linear v-if="spreadsheetPicker.loading" indeterminate color="primary" />

      <v-alert v-if="spreadsheetPicker.error" type="error" class="ma-3">
        {{ spreadsheetPicker.error }}
      </v-alert>

      <v-list v-else density="compact" style="max-height: 55vh; overflow-y: auto">
        <v-list-item
          v-for="file in filteredFiles"
          :key="file.id"
          :active="selectedFile?.id === file.id"
          color="primary"
          @click="selectedFile = file"
          @dblclick="closeSpreadsheetPicker(file)">
          <template #prepend>
            <v-icon icon="mdi-google-spreadsheet" color="green" class="mr-2" />
          </template>

          <v-list-item-title class="text-wrap">
            {{ file.name }}
          </v-list-item-title>

          <v-list-item-subtitle>
            {{ dayjs(file.modifiedTime).format('MMM D, YYYY h:mm a') }}
          </v-list-item-subtitle>

          <template #append>
            <v-icon v-if="selectedFile?.id === file.id" icon="mdi-check-circle" color="success" />
          </template>
        </v-list-item>

        <v-list-item v-if="!spreadsheetPicker.loading && !filteredFiles.length">
          No matching spreadsheets found
        </v-list-item>
      </v-list>

      <v-divider />

      <v-card-actions>
        <span class="text-body-small ml-2">{{ filteredFiles.length }} spreadsheets</span>

        <v-spacer />

        <v-btn color="error" @click="closeSpreadsheetPicker()">Cancel</v-btn>

        <v-btn color="primary" :disabled="!selectedFile" @click="closeSpreadsheetPicker(selectedFile)">Select</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import dayjs from 'dayjs';

import { spreadsheetPicker, closeSpreadsheetPicker } from '@/services/spreadsheetPicker';

const search = ref('');
const showAll = ref(false);
const selectedFile = ref(null);

const filteredFiles = computed(() => {
  const searchText = (search.value || '').toLowerCase();
  const prefix = spreadsheetPicker.backupPrefix.toLowerCase();

  return spreadsheetPicker.files.filter((file) => {
    const name = file.name.toLowerCase();

    return (showAll.value || name.startsWith(prefix)) && name.includes(searchText);
  });
});

watch(
  () => spreadsheetPicker.visible,
  (visible) => {
    if (visible) {
      search.value = '';
      showAll.value = false;
      selectedFile.value = null;
    }
  }
);

watch(filteredFiles, (files) => {
  if (!files.some((file) => file.id === selectedFile.value?.id)) {
    selectedFile.value = null;
  }
});
</script>
