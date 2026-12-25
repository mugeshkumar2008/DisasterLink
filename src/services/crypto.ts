const DEVICE_SEAL_KEY = 'dl_device_seal_v1';

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return toHex(digest);
  }
  // Deterministic fallback hash only if WebCrypto subtle is unavailable
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return Math.abs(hash >>> 0).toString(16).padStart(16, '0');
}

async function getOrCreateSealKey(): Promise<CryptoKey | null> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) return null;
  let raw = localStorage.getItem(DEVICE_SEAL_KEY);
  if (!raw) {
    const keyBytes = window.crypto.getRandomValues(new Uint8Array(32));
    raw = toBase64(keyBytes);
    localStorage.setItem(DEVICE_SEAL_KEY, raw);
  }
  const keyBuffer = fromBase64(raw);
  return window.crypto.subtle.importKey(
    'raw',
    keyBuffer.buffer as ArrayBuffer,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptLocalSecret(plainText: string): Promise<string> {
  const key = await getOrCreateSealKey();
  if (!key) return `enc_fallback:${btoa(plainText)}`;
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plainText);
  const cipher = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return `${toBase64(iv)}.${toBase64(new Uint8Array(cipher))}`;
}

export async function decryptLocalSecret(cipherPayload: string): Promise<string | null> {
  try {
    if (cipherPayload.startsWith('enc_fallback:')) {
      return atob(cipherPayload.replace('enc_fallback:', ''));
    }
    const key = await getOrCreateSealKey();
    if (!key) return null;
    const [ivB64, dataB64] = cipherPayload.split('.');
    if (!ivB64 || !dataB64) return null;
    const iv = fromBase64(ivB64);
    const data = fromBase64(dataB64);
    const plain = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as Uint8Array<ArrayBuffer> },
      key,
      data.buffer as ArrayBuffer,
    );
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

export async function generateIdentityKeyPair(): Promise<{
  publicKeyJwk: JsonWebKey;
  encryptedPrivateKeyPayload: string;
  keyFingerprint: string;
}> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const pair = await window.crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign', 'verify'],
    );
    const publicKeyJwk = await window.crypto.subtle.exportKey('jwk', pair.publicKey);
    const privateKeyJwk = await window.crypto.subtle.exportKey('jwk', pair.privateKey);
    const encryptedPrivateKeyPayload = await encryptLocalSecret(JSON.stringify(privateKeyJwk));
    const fingerprintFull = await sha256Hex(JSON.stringify(publicKeyJwk));
    return {
      publicKeyJwk,
      encryptedPrivateKeyPayload,
      keyFingerprint: fingerprintFull.slice(0, 12).toUpperCase(),
    };
  }

  const fallbackJwk: JsonWebKey = {
    kty: 'EC',
    crv: 'P-256',
    x: btoa(Math.random().toString(36)).slice(0, 16),
    y: btoa(Math.random().toString(36)).slice(0, 16),
  };
  const encryptedPrivateKeyPayload = await encryptLocalSecret(JSON.stringify(fallbackJwk));
  const fingerprintFull = await sha256Hex(JSON.stringify(fallbackJwk));
  return {
    publicKeyJwk: fallbackJwk,
    encryptedPrivateKeyPayload,
    keyFingerprint: fingerprintFull.slice(0, 12).toUpperCase(),
  };
}

export async function signOfflineRecord(
  canonicalPayload: string,
  encryptedPrivateKeyPayload?: string,
): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle && encryptedPrivateKeyPayload) {
    try {
      const privRaw = await decryptLocalSecret(encryptedPrivateKeyPayload);
      if (privRaw) {
        const privJwk = JSON.parse(privRaw) as JsonWebKey;
        const key = await window.crypto.subtle.importKey(
          'jwk',
          privJwk,
          { name: 'ECDSA', namedCurve: 'P-256' },
          false,
          ['sign'],
        );
        const sig = await window.crypto.subtle.sign(
          { name: 'ECDSA', hash: 'SHA-256' },
          key,
          new TextEncoder().encode(canonicalPayload),
        );
        return `ECDSA-${toBase64(new Uint8Array(sig)).slice(0, 36)}`;
      }
    } catch {
      // Fall through to deterministic digest signature
    }
  }
  const digest = await sha256Hex(canonicalPayload);
  return `SHA256-SIG-${digest.slice(0, 24).toUpperCase()}`;
}

export function generateUniqueId(prefix: string): string {
  const rand =
    typeof window !== 'undefined' && window.crypto?.getRandomValues
      ? toHex(window.crypto.getRandomValues(new Uint8Array(4)).buffer).toUpperCase()
      : Math.random().toString(36).slice(2, 10).toUpperCase();
  return `${prefix}-${rand}`;
}
