<template>
  <v-app class="grey lighten-4">
    <v-main>
      <router-view :key="$route.fullPath"></router-view>
    </v-main>
    <UiContainer />

    <v-bottom-navigation v-if="showBottomNav" v-model="activeTab" grow color="primary">
      <!-- Changed value to match 'categories' -->
      <v-btn value="categories" @click="selectTab('categories')">
        <v-icon>mdi-shield-lock-outline</v-icon>
        <span>Accounts</span>
      </v-btn>

      <!-- Changed value to match 'docCategories' -->
      <v-btn value="docCategories" @click="selectTab('docCategories')">
        <v-icon>mdi-file-account-outline</v-icon>
        <span>Documents</span>
      </v-btn>

      <!-- Fixed typo 'setings' -> 'admin' to match your method parameter -->
      <v-btn value="admin" @click="selectTab('admin')">
        <v-icon>mdi-cog-outline</v-icon>
        <span>Admin Console</span>
      </v-btn>
    </v-bottom-navigation>
    <SpreadsheetPickerDialog />
  </v-app>
</template>

<script setup>
import UiContainer from './ui/UiContainer.vue';
import SpreadsheetPickerDialog from '@/components/SpreadsheetPickerDialog.vue';

import { computed, onMounted, onUnmounted, watch, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useAuthStore } from '@/stores/auth';
import { getKey } from '@/services/keyVault';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const showBottomNav = computed(() => !route.meta.hideBottomNav);

const activeTab = computed(() => {
  if (route.path.startsWith('/docCategories')) return 'docCategories';
  if (route.path.startsWith('/admin')) return 'admin'; // no trailing spaces
  return 'categories';
});

function selectTab(tab) {
  if (tab === activeTab.value) return;
  if (tab === 'categories') router.push('/categories');
  else if (tab === 'docCategories') router.push('/docCategories');
  else if (tab === 'admin') router.push('/admin');
  else router.push('/categories');
}

// Activity monitor ___________________________________________

const INACTIVITY_LIMIT = 15 * 60 * 1000;

let lastActivity = Date.now();
let inactivityTimer = null;
let signingOut = false;

const activityEvents = ['pointerdown', 'keydown', 'touchstart', 'scroll'];

function recordActivity() {
  if (!document.hidden) {
    lastActivity = Date.now();
  }
}

async function checkInactivity() {
  if (signingOut || !getKey()) return;

  if (Date.now() - lastActivity >= INACTIVITY_LIMIT) {
    signingOut = true;

    console.log('Inactivity time out.  Signing out.');

    try {
      await authStore.handleSignOut();
    } finally {
      signingOut = false;
    }
  }
}

function handleVisibilityChange() {
  if (!document.hidden) {
    checkInactivity();
  }
}

onMounted(() => {
  lastActivity = Date.now();

  activityEvents.forEach((event) => {
    window.addEventListener(event, recordActivity, { passive: true });
  });

  document.addEventListener('visibilitychange', handleVisibilityChange);

  inactivityTimer = setInterval(checkInactivity, 30 * 1000);
});

onUnmounted(() => {
  activityEvents.forEach((event) => {
    window.removeEventListener(event, recordActivity);
  });

  document.removeEventListener('visibilitychange', handleVisibilityChange);

  clearInterval(inactivityTimer);
});

watch(
  () => route.path,
  (newPath, oldPath) => {
    if ((oldPath === '/' || oldPath === '/login') && newPath !== '/' && newPath !== '/login') {
      lastActivity = Date.now();
    }
  }
);
</script>
