<template>
  <v-app-bar flat :border="false" elevation="0">
    <v-row no-gutters class="mx-1 w-100 align-center">
      <v-col cols="2">
        <v-btn icon="mdi-arrow-left" variant="text" @click="$router.push('/categories')" />
      </v-col>
      <v-col class="d-flex justify-center">
        <div
          class="text-title-large font-weight-medium cursor-pointer"
          style="letter-spacing: -1px !important"
          @click="$router.push('/categories')">
          Admin Console
        </div>
      </v-col>
      <v-col cols="2"></v-col>
    </v-row>
  </v-app-bar>
  <v-container class="pa-4">
    <v-row>
      <v-col cols="12" md="6">
        <v-card
          border
          flat
          title="Data Management"
          subtitle="Audit, Backup and Restore Firebase Collections and Storage">
          <v-list lines="two">
            <v-list-item prepend-icon="mdi-database-search" title="Audit Storage" @click.stop="openStorageAuditDialog">
              <template v-slot:append>
                <v-btn icon="mdi-play" variant="text" color="primary"></v-btn>
              </template>
              <v-list-item-subtitle>Verifies encryption of Storage and Collections</v-list-item-subtitle>
            </v-list-item>

            <v-divider inset></v-divider>

            <v-list-item
              prepend-icon="mdi-database-refresh"
              title="Restore From Firebase Storeage Backup"
              @click.stop="openStorageBackupRestoreDialog">
              <template v-slot:append>
                <v-btn icon="mdi-alert-octagon" variant="text" color="error"></v-btn>
              </template>
              <v-list-item-subtitle>
                Backup / Restore Firebase Storage from Firebase Storeage backup folder
              </v-list-item-subtitle>
            </v-list-item>
            <v-divider inset></v-divider>

            <v-list-item
              prepend-icon="mdi-database-refresh"
              title="Restore Collections From Google Sheets Backup"
              @click.stop="restoreAllSheets">
              <template v-slot:append>
                <v-btn icon="mdi-alert-octagon" variant="text" color="error"></v-btn>
              </template>
              <v-list-item-subtitle>
                Full overwrite of all Firebase Collections Google Sheets backup
              </v-list-item-subtitle>
            </v-list-item>
          </v-list>
        </v-card>
      </v-col>

      <v-col cols="12" md="6">
        <v-card border flat title="Encryption and Security" subtitle="Manage password and encryption">
          <v-list lines="two">
            <v-list-item prepend-icon="mdi-key-change" title="Change Password" @click.stop="openChangePasswordDialog">
              <template v-slot:append>
                <v-btn icon="mdi-alert-octagon text-red" variant="text"></v-btn>
              </template>
              <v-list-item-subtitle class="text-red font-weight-bold">
                Confirm up to date backups of Firebase Collections (Google Sheet) and Firebase Storage
              </v-list-item-subtitle>
            </v-list-item>

            <v-divider inset></v-divider>

            <v-list-item prepend-icon="mdi-logout" title="Sign out" @click.stop="authStore.handleSignOut">
              <template v-slot:append>
                <v-btn icon="mdi-refresh" variant="text" color="success"></v-btn>
              </template>
              <div class="text-title-small"></div>
            </v-list-item>
          </v-list>
        </v-card>
      </v-col>

      <v-col cols="12" md="6">
        <v-card border flat title="About">
          <v-list>
            <v-list-item prepend-icon="mdi-package-variant-closed">
              <div class="">
                Version: {{ VERSION }}
                <br />
                Date: {{ BUILD_DATE }}
              </div>
            </v-list-item>
            <v-list-item
              prepend-icon="mdi-format-letter-case"
              title="Vuetify 4 Typography"
              @click="showTypoGraphy = true">
              <template v-slot:append>
                <v-btn icon="mdi-refresh" variant="text" color="success"></v-btn>
              </template>
              <div class="text-title-small"></div>
            </v-list-item>
          </v-list>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
  <PasswordChangeDialog ref="pwdDialog" />
  <StorageAudit ref="storageAuditDialog" />
  <StorageBackupRestore ref="storageBackupRestoreDialog" />
  <typoGraphy v-model="showTypoGraphy" />
</template>

<script setup>
import { ref } from 'vue';
import { useAuthStore } from '@/stores/auth';

import PasswordChangeDialog from '@/components/PasswordChangeDialog.vue';
import StorageAudit from '@/components/StorageAudit.vue';
import StorageBackupRestore from '@/components/StorageBackupRestore.vue';
import { restoreAllSheets } from '@/services/restoreDB';
import { VERSION, BUILD_DATE } from '@/services/version-info.js';
import typoGraphy from '@/components/typoGraphy.vue';

const authStore = useAuthStore();
const showTypoGraphy = ref(false);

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
</script>
