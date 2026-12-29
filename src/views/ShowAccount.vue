<template>
  <v-container fluid class="h-100 ma-0 pa-0 responsive-container">
    <template v-if="accountStore.isLoaded && currentAccountIsLoaded">
      <v-row class="position-sticky top-0 mx-0 px-0 mb-2 pb-2 grey lighten-4" style="z-index: 20">
        <v-col cols="12" class="pb-0 px-0">
          <v-sheet class="mx-3 px-4 pt-3 pb-3 mt-1 mb-0 border" elevation="0" rounded>
            <v-row class="align-center">
              <v-col cols="2">
                <v-icon size="32" color="black" style="cursor: pointer" @click="returnToAccounts">
                  mdi-chevron-left
                </v-icon>
              </v-col>
              <v-col class="text-center">
                <h2 style="white-space: pre-line; line-height: 1.2" class="subtitle-1 grey--text text-center">
                  {{ currentAccount?.provider }}
                </h2>
              </v-col>
              <!-- Sandwich / 3-dot menu -->
              <v-col cols="2" class="d-flex justify-end">
                <v-chip
                  v-if="currentAccount?.owner"
                  class="ms-auto pa-0 ma-0 font-weight-bold d-inline-flex align-center justify-center"
                  style="width: 32px; height: 32px; min-width: 32px; border-radius: 50%"
                  :color="currentAccount.owner === 'D' ? 'blue' : 'purple'"
                  variant="tonal">
                  {{ currentAccount.owner }}
                </v-chip>
              </v-col>
            </v-row>
          </v-sheet>
        </v-col>
      </v-row>
      <v-card class="account-details grey lighten-4">
        <v-card-text class="tight-card-text">
          <v-table density="compact" class="compressed-table">
            <tbody>
              <tr>
                <td class="text-green-darken-3 font-weight-bold">Category</td>
                <td>
                  <span class="text-body-medium font-weight-bold">
                    {{ categoryStore.categoryNameFor(currentAccount?.categoryId) }}
                  </span>
                </td>
                <td class="icon-cell">
                  <v-icon
                    size="small"
                    icon="mdi-content-copy"
                    @click="
                      copyToClipboard(categoryStore.categoryNameFor(currentAccount?.categoryId) || 'N/A', 'Category')
                    "></v-icon>
                </td>
              </tr>
              <tr>
                <td class="text-green-darken-3 font-weight-bold">Login</td>
                <td>
                  <span class="text-body-medium font-weight-bold">
                    {{ currentAccount?.login }}
                  </span>
                </td>
                <td class="icon-cell">
                  <v-icon
                    size="small"
                    icon="mdi-content-copy"
                    @click="copyToClipboard(currentAccount?.login || 'N/A', 'Login')"></v-icon>
                </td>
              </tr>
              <tr>
                <td class="text-green-darken-3 font-weight-bold">Password</td>
                <td>
                  <span class="text-body-medium font-weight-bold">
                    {{ currentAccount?.password }}
                  </span>
                </td>
                <td class="icon-cell">
                  <v-icon
                    size="small"
                    icon="mdi-content-copy"
                    @click="
                      copyToClipboard(showPassword ? currentAccount?.password || 'N/A' : '****', 'Password')
                    "></v-icon>
                </td>
              </tr>
              <tr v-if="currentAccount?.accountNbr">
                <td class="text-green-darken-3 font-weight-bold">Account Number</td>
                <td>
                  <span class="text-body-medium font-weight-bold">
                    {{ currentAccount?.accountNbr }}
                  </span>
                </td>
                <td class="icon-cell">
                  <v-icon
                    size="small"
                    icon="mdi-content-copy"
                    @click="copyToClipboard(currentAccount?.accountNbr, 'Account Number')"></v-icon>
                </td>
              </tr>

              <tr v-if="currentAccount?.favorite">
                <td class="text-green-darken-3 font-weight-bold">Favorite</td>
                <td>
                  <span class="text-body-medium font-weight-bold">
                    {{ currentAccount?.favorite ? 'Yes' : 'No' }}
                  </span>
                </td>
                <td class="icon-cell">
                  <v-icon
                    size="small"
                    icon="mdi-content-copy"
                    @click="copyToClipboard(currentAccount?.favorite ? 'Yes' : 'No', 'Favorite')"></v-icon>
                </td>
              </tr>
              <tr v-if="currentAccount?.loginUrl">
                <td class="text-green-darken-3 font-weight-bold">Login URL</td>
                <td>
                  <a
                    :href="currentAccount?.loginUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="text-decoration-none text-primary">
                    <span class="text-body-medium font-weight-bold">
                      {{
                        currentAccount?.loginUrl && currentAccount?.loginUrl.length > 20
                          ? currentAccount?.loginUrl.slice(0, 20) + '...'
                          : currentAccount?.loginUrl
                      }}
                    </span>
                  </a>
                </td>
                <td class="icon-cell">
                  <v-icon
                    size="small"
                    icon="mdi-content-copy"
                    @click="copyToClipboard(currentAccount?.loginUrl || 'N/A', 'Login URL')"></v-icon>
                </td>
              </tr>
              <tr v-if="currentAccount?.autoPay">
                <td class="text-green-darken-3 font-weight-bold">Auto Pay</td>
                <td>
                  <
                  <span class="text-body-medium font-weight-bold">>{{ currentAccount?.autoPay }}</span>
                </td>
                <td class="icon-cell">
                  <v-icon
                    size="small"
                    icon="mdi-content-copy"
                    @click="copyToClipboard(currentAccount?.autoPay, 'Auto Pay')"></v-icon>
                </td>
              </tr>
              <tr v-if="currentAccount?.pinNbr">
                <td class="text-green-darken-3 font-weight-bold">Pin Number</td>
                <td>
                  <span class="text-body-medium font-weight-bold">
                    {{ currentAccount?.pinNbr }}
                  </span>
                </td>

                <td class="icon-cell">
                  <v-icon
                    size="small"
                    icon="mdi-content-copy"
                    @click="copyToClipboard(currentAccount?.pinNbr, 'Pin Number')"></v-icon>
                </td>
              </tr>
              <tr v-if="currentAccount?.securityQA">
                <td class="text-green-darken-3 font-weight-bold">Security Q&A</td>

                <td class="value-cell">
                  <span
                    class="text-body-medium font-weight-bold"
                    style="white-space: pre-line"
                    @click="toggleRow(currentAccount.id)"
                    :class="['description-text', { 'is-expanded': isExpanded[currentAccount.id] }]">
                    {{ currentAccount.securityQA }}
                  </span>
                </td>

                <td class="icon-cell">
                  <v-icon
                    size="small"
                    icon="mdi-content-copy"
                    @click="copyToClipboard(currentAccount?.securityQA, 'Security Q&A')"></v-icon>
                </td>
              </tr>
              <tr v-if="currentAccount?.notes">
                <td class="text-green-darken-3 font-weight-bold">Notes</td>

                <td class="value-cell">
                  <span
                    class="text-body-medium font-weight-bold"
                    style="white-space: pre-line"
                    @click="toggleRow(currentAccount.id)"
                    :class="['description-text', { 'is-expanded': isExpanded[currentAccount.id] }]">
                    {{ currentAccount.notes }}
                  </span>
                </td>

                <td class="icon-cell">
                  <v-icon
                    size="small"
                    icon="mdi-content-copy"
                    @click="copyToClipboard(currentAccount?.notes, 'Notes')"></v-icon>
                </td>
              </tr>
              <tr v-if="currentAccount?.lastChange">
                <td class="text-green-darken-3 font-weight-bold">Last Change</td>
                <td>
                  <span class="text-body-medium font-weight-bold">
                    {{ currentAccount?.lastChange }}
                  </span>
                </td>
                <td class="icon-cell">
                  <v-icon
                    size="small"
                    icon="mdi-content-copy"
                    @click="copyToClipboard(currentAccount?.lastChange, 'Last Change')"></v-icon>
                </td>
              </tr>
              <tr v-if="currentAccount?.dateAdd">
                <td class="text-green-darken-3 font-weight-bold">Date Add</td>
                <td>
                  <span class="text-body-medium font-weight-bold">
                    {{ currentAccount?.dateAdd }}
                  </span>
                </td>
                <td class="icon-cell">
                  <v-icon
                    size="small"
                    icon="mdi-content-copy"
                    @click="copyToClipboard(currentAccount?.dateAdd, 'Date Add')"></v-icon>
                </td>
              </tr>
            </tbody>
          </v-table>
        </v-card-text>
      </v-card>
      <v-footer app class="justify-center pa-3 grey lighten-4">
        <v-btn-group class="rounded-2xl shadow-md bg-blue p-1" variant="tonal" color="primary" density="compact">
          <v-btn :disabled="!previousAccount" color="white" @click="navigateToAccount(previousAccount?.id)">Prev</v-btn>
          <v-btn color="white" @click="openUpdateDialog(currentAccount)">
            <!-- <v-btn color="primary" @click="openAccountDialog(currentAccount)" -->
            Update
          </v-btn>
          <v-btn :disabled="!nextAccount" color="white" @click="navigateToAccount(nextAccount?.id)">Next</v-btn>
        </v-btn-group>
      </v-footer>

      <!-- Update Dialog -->
      <!-- Account Dialog -->
      <AccountDialog
        v-model="accountStore.dialog"
        :form-data="accountStore.state.formData"
        @save="($event) => handleSave($event)"
        @cancel="accountStore.closeAccountDialog" />
    </template>
  </v-container>
</template>

<script setup>
import { computed, onMounted, watch, nextTick, ref, toRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAccountStore } from '@/stores/account';
import { useCategoryStore } from '@/stores/category';
import AccountDialog from '@/components/AccountDialog.vue';

import { decryptAcctReactive } from '@/services/common';
import { until } from '@vueuse/core';
import { toast, alertDialog } from '@/ui/dialogState.js';

const route = useRoute();
const router = useRouter();
const accountStore = useAccountStore();
const categoryStore = useCategoryStore();

const showPassword = ref(true); // Toggle for password visibility

const currentAccountIsLoaded = ref(false);

// Compute the index reactively
const idx = computed(() => accountStore.state.items.findIndex((acct) => acct.id === route.params.accountId));

// One-way reactive computed ref
const currentAccount = computed(() => {
  const acct = accountStore.state.items[idx.value];
  const rtn = acct ? { ...acct } : null; // shallow clone breaks reference
  return rtn;
});

const isExpanded = ref({});
const toggleRow = (id) => {
  isExpanded.value[id] = !isExpanded.value[id];
};

watch(
  currentAccount,
  async () => {
    currentAccountIsLoaded.value = false;
    await decryptAcctReactive(currentAccount.value);
    currentAccountIsLoaded.value = true;
  },
  { immediate: true }
);

const filteredAccounts = computed(() => accountStore.filteredAccounts);

const currentIndex = computed(() => {
  const accountId = route.params.accountId;
  return filteredAccounts.value.findIndex((acct) => acct.id === accountId);
});

const previousAccount = computed(() => {
  const index = currentIndex.value;
  return index > 0 ? filteredAccounts.value[index - 1] : null;
});

const nextAccount = computed(() => {
  const index = currentIndex.value;
  return index < filteredAccounts.value.length - 1 ? filteredAccounts.value[index + 1] : null;
});

const copyToClipboard = async (text, fieldName) => {
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied to clipboard', 3000);
  } catch (error) {
    console.error('ShowAccount.vue: Failed to copy to clipboard:', error);
    alertDialog('ShowAccount.vue: Failed to copy to clipboard', error);
  }
};

onMounted(async () => {
  console.log('ShowAccount onMounted');

  // Wait until currentAccount is defined
  await until(() => accountStore.state.items.length > 0);

  await decryptAcctReactive(currentAccount.value);

  // Now data is ready for template
  currentAccountIsLoaded.value = true;
  console.log('onMount complete');
});

const returnToAccounts = () => {
  router.push({
    path: '/accounts',
    query: {
      id: currentAccount.value.categoryId,
      name: categoryStore.categoryNameFor(currentAccount.value.categoryId),
      scrollTo: currentAccount.value.id,
      ts: Date.now(),
    },
  });
};

const navigateToAccount = (accountId) => {
  if (!accountId) return;
  router.push({ path: `/account/${accountId}`, query: route.query });
};

const openUpdateDialog = (account) => {
  accountStore.openAccountDialog(account);
};

const handleSave = async (formData) => {
  try {
    await accountStore.saveAccount(formData);
    await nextTick();
    accountStore.closeAccountDialog();
    router.push({
      path: '/accounts',
      query: {
        id: formData.categoryId,
        name: categoryStore.categoryNameFor(formData.categoryId),
        scrollTo: formData.accountId,
        ts: Date.now(),
      },
    });
  } catch (error) {
    console.error('ShowAccount.vue save account failed:', error);
    alertDialog('ShowAccount.vue save account failed', error);
  }
};
</script>

<style scoped>
.responsive-container {
  width: 100%;
  max-width: 100% !important; /* Force container to fit viewport */
  margin: 0;
  padding: 0;
}
.account-details {
  width: 100%;
  max-width: 100% !important; /* Force card to fit viewport */
  margin: 0;
  padding: 10px;
  box-shadow: none; /* Optional: Remove default card shadow */
}
.tight-card-text {
  padding: 4px !important; /* Reduce padding to maximize table space */
}
.icon-cell {
  padding: 4px !important;
}

.compressed-table :deep(tr) {
  height: 36px;
}
.compressed-table :deep(td) {
  height: 32px !important;
  padding: 2px 8px !important;
  font-size: 0.875rem;
}
.compressed-table {
  width: 100%;
  max-width: 100% !important; /* Force table to fit viewport */
  table-layout: fixed;
}
.compressed-table :deep(td:first-child) {
  width: 12px !important; /* Fixed width for label column */
  padding-right: 0px;
}
.compressed-table :deep(td:nth-child(2)) {
  width: 100%; /* Take remaining space */
  word-break: break-all; /* Aggressively wrap long content */
  max-width: calc(100% - 168px); /* 120px (first) + 48px (third) */
}
.compressed-table :deep(.icon-cell) {
  width: 48px; /* Fixed width for copy icon */
  text-align: center;
}

.photo-details td {
  height: auto !important;
  padding: 4px 6px !important;
  vertical-align: top;
  font-size: 16px;
}

.photo-label {
  width: 25%;
  text-align: right;
  color: #21805b;
  font-weight: 500;
  white-space: nowrap;
}

.photo-value {
  text-align: left;
  white-space: pre-line;
  font-weight: 500;
}

.photo-details td.photo-caption {
  text-align: center;
  padding: 4px 0 8px !important;
  font-size: 16px;
}

.photo-details td {
  height: auto !important;
  padding: 4px 6px !important;
  vertical-align: top;
  font-size: 16px;
}
.description-text {
  cursor: pointer;
  /* font-size: 1rem; */
  line-height: 1.4;
  padding-right: 32px;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  overflow: hidden;
}

.description-text.is-expanded {
  -webkit-line-clamp: unset;
  display: block;
}
</style>
