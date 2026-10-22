import { defineStore } from 'pinia';
import { reactive } from 'vue';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/firebase';
import { clearKey } from '@/services/keyVault';
import { useRouter } from 'vue-router';

import { useCategoryStore } from '@/stores/category';
import { useAccountStore } from '@/stores/account';
import { useDocumentStore } from '@/stores/document';
import { useDocCategoryStore } from '@/stores/docCategory';
import { signOut } from 'firebase/auth';

export const useAuthStore = defineStore('auth', () => {
  const currUser = reactive({
    name: null,
    email: null,
    uid: null,
    userName: null,
    admin: false,
  });

  const categoryStore = useCategoryStore();
  const accountStore = useAccountStore();
  const documentStore = useDocumentStore();
  const docCategoryStore = useDocCategoryStore();
  const router = useRouter();

  const setUser = (userData) => Object.assign(currUser, userData);
  const clearUser = () => Object.keys(currUser).forEach((k) => (currUser[k] = null));

  const handleSignOut = async () => {
    accountStore.unsubscribeFromAccounts();
    documentStore.unsubscribeFromDocuments();
    categoryStore.unsubscribeFromCategories();
    docCategoryStore.unsubscribeFromDocCategories();

    clearKey();
    clearUser();

    try {
      await signOut(auth);
    } catch (error) {
      console.error('Firebase sign-out failed:', error);
    } finally {
      router.replace('/');
    }
  };

  // Keep in sync with Firebase automatically
  onAuthStateChanged(auth, (user) => {
    if (user) {
      setUser({
        name: user.displayName,
        email: user.email,
        uid: user.uid,
      });
    } else {
      clearUser();
    }
  });

  return { currUser, setUser, clearUser, handleSignOut };
});
