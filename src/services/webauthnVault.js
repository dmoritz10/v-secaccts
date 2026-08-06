// services/webauthnVault.js
//
// WebAuthn PRF-based biometric unlock. Produces/consumes the SAME kind of
// AES-GCM CryptoKey that enc.js's verifyPassword() produces — this module
// never calls setKey/clearKey itself, Login.vue does that, exactly like the
// existing password path.
//
// ASSUMPTION: '@/firebase' exports a Firestore instance as `db`, matching
// the pattern used by `auth` / `provider` in that same file. If your actual
// export is named differently (e.g. `firestore`), adjust the import below.

import { db } from '@/firebase';
import { collection, doc, getDocs, setDoc } from 'firebase/firestore';

const PRF_SALT = new TextEncoder().encode('v-secaccts-prf-salt-v1'); // static, non-secret domain separator
const RP_NAME = 'Accounts Companion';

// ---------- base64url utils ----------

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64urlToBuffer(str) {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0)).buffer;
}

// ---------- HKDF: turn the PRF secret into an AES wrapping key ----------

async function deriveWrappingKey(prfOutputBytes, info) {
  const baseKey = await crypto.subtle.importKey('raw', prfOutputBytes, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new Uint8Array(0), // domain separation already comes from PRF_SALT + info string
      info: new TextEncoder().encode(info),
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey']
  );
}

function extractPrfOutput(credential) {
  const results = credential.getClientExtensionResults();
  const prf = results?.prf?.results?.first;
  if (!prf) throw new Error('PRF_UNSUPPORTED'); // caller should fall back to password
  return new Uint8Array(prf);
}

// ---------- Firestore: users/{uid}/wrappedKeys/{credentialId} ----------

export async function getStoredCredentials(uid) {
  const snap = await getDocs(collection(db, 'users', uid, 'wrappedKeys'));
  return snap.docs.map((d) => ({ credentialId: d.id, ...d.data() }));
}

async function saveWrappedCredential(uid, credentialId, wrappedKey, iv) {
  await setDoc(doc(db, 'users', uid, 'wrappedKeys', credentialId), {
    wrappedKey,
    iv,
    createdAt: new Date().toISOString(),
  });
}

// ---------- registration ----------

export async function registerBiometricUnlock({ userId, userDisplayName, masterKey }) {
  const createOptions = {
    publicKey: {
      rp: { name: RP_NAME },
      user: {
        id: new TextEncoder().encode(userId),
        name: userDisplayName || userId,
        displayName: userDisplayName || userId,
      },
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' }, // ES256
        { alg: -257, type: 'public-key' }, // RS256 — required by some platform authenticators (e.g. Windows Hello/TPM)
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'required', // PRF (hmac-secret) requires a discoverable credential
        requireResidentKey: true, // legacy field, for older browser implementations
      },
      extensions: { prf: {} },
    },
  };

  const credential = await navigator.credentials.create(createOptions);

  // NOTE: intentionally NOT checking credential.getClientExtensionResults()?.prf?.enabled here —
  // that flag is inconsistently implemented across browsers/platforms and produced false negatives
  // even on authenticators that do support PRF. Real support is determined below, from the
  // actual get()+eval result.

  const credentialId = base64url(new Uint8Array(credential.rawId));

  // Evaluate PRF for real via a get() right after create()
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ id: credential.rawId, type: 'public-key' }],
      userVerification: 'required',
      extensions: { prf: { eval: { first: PRF_SALT } } },
    },
  });

  const prfBytes = extractPrfOutput(assertion);
  const wrappingKey = await deriveWrappingKey(prfBytes, `wrap:${credentialId}`);

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const wrapped = await crypto.subtle.wrapKey('raw', masterKey, wrappingKey, { name: 'AES-GCM', iv });

  const wrappedKeyB64 = base64url(new Uint8Array(wrapped));
  const ivB64 = base64url(iv);

  await saveWrappedCredential(userId, credentialId, wrappedKeyB64, ivB64);

  return { credentialId, wrappedKey: wrappedKeyB64, iv: ivB64 };
}

// ---------- unlock ----------

export async function unlockWithBiometrics({ storedCredentials }) {
  const allowCredentials = storedCredentials.map((c) => ({
    id: base64urlToBuffer(c.credentialId),
    type: 'public-key',
  }));

  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials,
      userVerification: 'required',
      extensions: { prf: { eval: { first: PRF_SALT } } },
    },
  });

  const usedCredentialId = base64url(new Uint8Array(assertion.rawId));
  const record = storedCredentials.find((c) => c.credentialId === usedCredentialId);
  if (!record) throw new Error('No matching wrapped key for this credential');

  const prfBytes = extractPrfOutput(assertion);
  const wrappingKey = await deriveWrappingKey(prfBytes, `wrap:${usedCredentialId}`);

  const masterKey = await crypto.subtle.unwrapKey(
    'raw',
    base64urlToBuffer(record.wrappedKey),
    wrappingKey,
    { name: 'AES-GCM', iv: base64urlToBuffer(record.iv) },
    { name: 'AES-GCM', length: 256 },
    false, // non-extractable once loaded — same as the password path's key
    ['encrypt', 'decrypt']
  );

  return masterKey; // Login.vue calls setKey(masterKey), matching the password flow
}
