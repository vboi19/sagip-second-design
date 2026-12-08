import { IncidentLogEntry } from '../types/sagip';

const NOTEBOOK_STORAGE_KEY = 'sagip_encrypted_notebook_v1';
const NOTEBOOK_SALT_BYTES = 16;
const PBKDF2_ITERATIONS = 100_000;

interface StoredEncryptedVault {
  version: 1;
  salt: string;
  iv: string;
  ciphertext: string;
  updatedAt: string;
}

function toBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function hasEncryptedNotebook(): boolean {
  try {
    return Boolean(localStorage.getItem(NOTEBOOK_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function wipeEncryptedNotebook(): void {
  try {
    localStorage.removeItem(NOTEBOOK_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted modes
  }
}

export async function saveEncryptedNotebook(
  entries: IncidentLogEntry[],
  passphrase: string
): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(NOTEBOOK_SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt);
  const encoded = new TextEncoder().encode(JSON.stringify(entries));

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    encoded
  );

  const vault: StoredEncryptedVault = {
    version: 1,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(encrypted),
    updatedAt: new Date().toISOString(),
  };

  localStorage.setItem(NOTEBOOK_STORAGE_KEY, JSON.stringify(vault));
}

export async function unlockEncryptedNotebook(
  passphrase: string
): Promise<IncidentLogEntry[]> {
  const raw = localStorage.getItem(NOTEBOOK_STORAGE_KEY);
  if (!raw) {
    return [];
  }

  const vault = JSON.parse(raw) as StoredEncryptedVault;
  const salt = fromBase64(vault.salt);
  const iv = fromBase64(vault.iv);
  const ciphertext = fromBase64(vault.ciphertext);

  const key = await deriveAesKey(passphrase, salt);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    ciphertext as unknown as BufferSource
  );

  const json = new TextDecoder().decode(decrypted);
  return JSON.parse(json) as IncidentLogEntry[];
}

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateReferenceCode(): string {
  const randomValues = new Uint8Array(12);
  crypto.getRandomValues(randomValues);
  let raw = '';
  for (let i = 0; i < 12; i++) {
    raw += CODE_ALPHABET[randomValues[i] % CODE_ALPHABET.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export function generateUuid(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
