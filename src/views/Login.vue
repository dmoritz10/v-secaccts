<template>
  <v-container class="pt-5 bg-grey-lighten-3">
    <v-sheet class="px-4 py-10 mb-5" elevation="2" rounded>
      <v-row class="align-center justify-center">
        <v-col cols="12" class="py-0 px-0">
          <v-sheet class="mx-3 px-2 pt-3 pb-3 mt-1 mb-0" rounded>
            <v-row class="align-center">
              <v-col cols="1"></v-col>
              <v-col class="text-center">
                <h1 class="subtitle-1 grey--text text-center">Secure Accounts Authorization</h1>
              </v-col>
              <v-col cols="1" class="d-flex justify-end"></v-col>
            </v-row>
          </v-sheet>
        </v-col>
      </v-row>
    </v-sheet>
    <v-row class="my-10 justify-center">
      <v-btn id="customGoogleBtn" color="primary" rounded large @click="signIn" class="google-btn">Sign in</v-btn>
    </v-row>

    <v-dialog class="mt-16" v-model="dialogLogin" max-width="600" transition="fade-transition">
      <v-card class="pa-5">
        <v-card-title class="text-headline-small">Sign in Verification</v-card-title>

        <!-- NEW: biometric unlock offered first if this device has an enrolled credential -->
        <v-card-text v-if="biometricAvailable">
          <v-btn block color="primary" variant="tonal" @click="submitBiometric" :loading="biometricBusy" class="mb-4">
            <v-icon start>mdi-fingerprint</v-icon>
            Unlock with Fingerprint
          </v-btn>
          <div class="text-center text-body-small text-grey">or use your password below</div>
        </v-card-text>

        <v-form ref="form" @submit.prevent="submit">
          <v-card-text>{{ greeting }}</v-card-text>

          <v-text-field
            v-model="pwd"
            label="Password"
            autocomplete="off"
            autofocus
            :type="showCurrentPwd ? 'text' : 'password'"
            :append-inner-icon="showCurrentPwd ? 'mdi-eye-off' : 'mdi-eye'"
            ref="pwdFocus"
            @click:append-inner="showCurrentPwd = !showCurrentPwd"
            required
            variant="outlined" />

          <v-card-text>
            <div v-html="msg"></div>
          </v-card-text>
          <v-card-actions>
            <v-spacer></v-spacer>
            <v-btn color="primary" @click="submit">Submit</v-btn>
            <v-btn color="grey" text @click="clearDialog">Cancel</v-btn>
          </v-card-actions>
        </v-form>
      </v-card>
    </v-dialog>

    <!-- NEW: one-time post-login prompt to enroll this device's fingerprint -->
    <v-dialog v-model="dialogEnroll" max-width="480" persistent>
      <v-card class="pa-5">
        <v-card-title class="text-title-large">Enable Fingerprint Unlock?</v-card-title>
        <v-card-text>Use this device's fingerprint reader instead of your password next time.</v-card-text>
        <v-card-actions>
          <v-spacer></v-spacer>
          <v-btn color="primary" @click="enrollBiometric" :loading="enrollBusy">Enable</v-btn>
          <v-btn color="grey" text @click="skipEnroll">Not Now</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<script setup>
import { ref, onMounted, watch, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { auth, provider } from '@/firebase';
import { signInWithPopup, onAuthStateChanged, signOut } from 'firebase/auth';
import { getOption, getUser } from '../services/common';
import { alertDialog } from '@/ui/dialogState.js';
import { verifyPassword } from '../services/enc.js';
import { setKey, clearKey } from '@/services/keyVault';
import { getStoredCredentials, unlockWithBiometrics, registerBiometricUnlock } from '@/services/webauthnVault.js'; // new file — see webauthnVault.js sketch

const router = useRouter();
const authStore = useAuthStore();
const greeting = ref('Welcome');

const pwd = ref('');
const showCurrentPwd = ref(false);

const pwdFocus = ref(null);
const dialogLogin = ref(false);
const msg = ref('&nbsp;');

const biometricAvailable = ref(false);
const biometricBusy = ref(false);
const storedCredentials = ref([]);

const dialogEnroll = ref(false);
const enrollBusy = ref(false);
let pendingEnrollKey = null; // holds the extractable key only between submit() and enrollBiometric()/skipEnroll()

onMounted(async () => {
  authStore.clearUser();
  msg.value = '&nbsp;';

  await new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        authStore.setUser({
          name: user.displayName,
          email: user.email,
          uid: user.uid,
        });
        greeting.value = `Hi ${user.displayName.split(' ')[0]}`;

        // NEW: check whether this browser/device has a usable, previously-enrolled
        // credential for this uid before showing the dialog
        await checkBiometricAvailability(user.uid);

        dialogLogin.value = true;
      } else {
        authStore.clearUser();
        dialogLogin.value = false;
      }
      unsubscribe();
      resolve();
    });
  });

  console.log('Login.vue. onMounted complete');
});

watch(dialogLogin, async (isOpen) => {
  if (isOpen) {
    await nextTick();
    setTimeout(() => pwdFocus.value?.focus(), 100);
  }
});

const signIn = async () => {
  try {
    console.log('Provider parameters:', provider.getCustomParameters());
    const googleUser = await signInWithPopup(auth, provider);
    authStore.setUser({
      name: googleUser.user.displayName,
      email: googleUser.user.email,
      uid: googleUser.user.uid,
    });

    // NEW: the one-shot onAuthStateChanged listener from onMounted has already
    // unsubscribed by this point, so this check has to happen here too —
    // otherwise biometricAvailable silently stays false on every normal sign-in.
    await checkBiometricAvailability(googleUser.user.uid);

    dialogLogin.value = true;
  } catch (error) {
    authStore.clearUser();
    dialogLogin.value = false;
  }
};

const clearDialog = async () => {
  dialogLogin.value = false;
  msg.value = '&nbsp;';
  pwd.value = '';
  showCurrentPwd.value = false;

  clearKey();
  pendingEnrollKey = null;
  authStore.clearUser();

  await signOut(auth);
};

// NEW: check for a usable credential — only meaningful if the browser supports
// conditional UI / platform authenticators AND this uid has at least one enrolled credential
async function checkBiometricAvailability(uid) {
  biometricAvailable.value = false;
  storedCredentials.value = [];

  if (!window.PublicKeyCredential) return;

  try {
    const platformAvailable = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    if (!platformAvailable) return;

    const creds = await getStoredCredentials(uid); // Firestore read: users/{uid}/wrappedKeys
    if (creds.length > 0) {
      storedCredentials.value = creds;
      biometricAvailable.value = true;
    }
  } catch (err) {
    console.warn('Biometric availability check failed:', err);
  }
}

// NEW: fingerprint unlock path — mirrors what `submit()` does after password success
const submitBiometric = async () => {
  biometricBusy.value = true;
  msg.value = '&nbsp;';

  try {
    const key = await unlockWithBiometrics({ storedCredentials: storedCredentials.value });
    if (!key) throw new Error('no key returned');

    setKey(key);

    const userAuth = await getUser(authStore.currUser.uid);
    authStore.setUser({
      ...authStore.currUser,
      userName: userAuth.name,
      admin: userAuth.admin,
    });

    dialogLogin.value = false;
    router.replace('/categories');
  } catch (err) {
    console.warn('Biometric unlock failed, falling back to password:', err);
    msg.value = 'Fingerprint unlock failed — use your password.';
    clearKey();
  } finally {
    biometricBusy.value = false;
  }
};

async function submit() {
  msg.value = '&nbsp;';

  const vault = await getOption('vault');
  if (!vault) {
    alertDialog('Invalid Login');
    authStore.clearUser();
    clearKey();
    await signOut(auth);
    return;
  }

  const userAuth = await getUser(authStore.currUser.uid);

  if (!userAuth) {
    msg.value = 'Invalid Login';
    clearKey();
    return;
  }

  // CHANGED: no local device tracking — always request an extractable key when this
  // browser supports platform authenticators. If already enrolled here, the person
  // can just use the fingerprint button instead of the password path, so this branch
  // mainly matters the first time (or times) a device logs in via password.
  const needsExtractable = !!window.PublicKeyCredential;
  var key = await verifyPassword(pwd.value, vault, needsExtractable);

  const enteredPwd = pwd.value; // not persisted; only held in closure for the enroll step below
  pwd.value = null;
  showCurrentPwd.value = false;

  if (!key) {
    msg.value = 'Invalid Login';
    clearKey();
    return;
  }

  setKey(key);

  authStore.setUser({
    ...authStore.currUser,
    userName: userAuth.name,
    admin: userAuth.admin,
  });

  dialogLogin.value = false;

  // NEW: offer enrollment if this device has no credential yet and platform auth exists.
  // Capture the extractable key HERE, while it's still in scope — do not try to
  // retrieve it later from a separate handler.
  if (needsExtractable) {
    const platformAvailable = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(
      () => false
    );
    if (platformAvailable) {
      pendingEnrollKey = key;
      dialogEnroll.value = true;
      return; // don't navigate yet — wait for enroll/skip
    }
  }

  router.replace('/categories');
}

// NEW: enrollment handlers
async function enrollBiometric() {
  if (!pendingEnrollKey) {
    console.warn('No pending extractable key — cannot enroll');
    dialogEnroll.value = false;
    router.replace('/categories');
    return;
  }

  enrollBusy.value = true;
  try {
    await registerBiometricUnlock({
      userId: authStore.currUser.uid,
      userDisplayName: authStore.currUser.userName,
      masterKey: pendingEnrollKey,
    });
  } catch (err) {
    console.warn('Enrollment failed:', err);
  } finally {
    pendingEnrollKey = null; // don't hold the extractable key in memory any longer than necessary
    enrollBusy.value = false;
    dialogEnroll.value = false;
    router.replace('/categories');
  }
}

function skipEnroll() {
  pendingEnrollKey = null;
  dialogEnroll.value = false;
  router.replace('/categories');
}
</script>
