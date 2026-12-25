import { get, set, del } from "idb-keyval";
import { APP_NAME } from "@/config/app";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isPositiveAmount, safeJsonParse, sanitizeText } from "@/lib/security/appGuard";
import { haptic } from "@/lib/haptic";

export type BankDirection = "incoming" | "outgoing";
export type BankMethod = "nakit" | "havale" | "kart" | "diğer";
export type BankMovementSource = "tahsilat" | "gider" | "elle";

export interface BankMovement {
  id: string;
  owner_id: string;
  account_id: string;
  direction: BankDirection;
  amount: number;
  date: string;
  counterparty: string;
  description: string;
  source?: BankMovementSource | "manual" | "customer_payment" | "expense" | "transfer" | "legacy" | null;
  category?: string;
  method?: BankMethod;
  customer_id?: string | undefined;
  job_id?: string | undefined;
  note?: string;
  source_transaction_id?: string;
  source_record_key?: string;
  created_at: string;
}
export type BankMovementInput = Pick<BankMovement, "direction" | "amount" | "date" | "counterparty" | "description" | "category" | "method" | "note" | "customer_id" | "job_id"> & { account_id?: string };
export interface BankAccountOption {
  id: string;
  account_name: string;
  currency?: string;
  account_kind?: "personal" | "business" | "ledger" | "internal";
}
type BankDocument = { id: string; file_name: string; mime_type: string; file_data: string; imported_at: string; movement_count: number };
type BankVault = { accounts: BankAccountOption[]; transactions: BankMovement[]; documents?: BankDocument[] };
type EncryptedVault = { version: 1; salt: string; iv: string; ciphertext: string };
type EncryptedVaultBackup = { format: "saha-encrypted-bank-vault"; version: 1; createdAt: string; vault: EncryptedVault };
type EncryptedBiometricPassphrase = { credentialId: string; prfSalt: string; iv: string; ciphertext: string };

const PBKDF2_ITERATIONS = 600_000;
const vaultKey = (ownerId: string) => `saha-bank-vault-v1:${ownerId}`;
const biometricVaultKey = (ownerId: string) => `saha-bank-vault-biometric-v1:${ownerId}`;
const vaultLockDurationKey = (ownerId: string) => `saha-bank-vault-lock-duration-v1:${ownerId}`;
const vaultPasswordEnabledKey = (ownerId: string) => `saha-bank-vault-password-enabled-v1:${ownerId}`;
const vaultDeviceKey = (ownerId: string) => `saha-bank-vault-device-key-v1:${ownerId}`;
const legacyVaultBackupKey = (ownerId: string) => `saha-bank-vault-legacy-backup-v1:${ownerId}`;
const previousEncryptedVaultKey = (ownerId: string) => `saha-bank-vault-previous-ciphertext-v1:${ownerId}`;
const keyCache = new Map<string, CryptoKey>();
export function clearBankKeyCache(ownerId: string | null | undefined) { if (ownerId) keyCache.delete(ownerId); }
function removeLegacyLocalVaultForUser(ownerId: string) {
  if (typeof localStorage === "undefined") return;
  const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)).filter((key): key is string => Boolean(key && /bankvault/i.test(key) && (key === "bankVault" || key.includes(ownerId))));
  for (const key of keys) {
    if (key === "bankVault") {
      try {
        const parsed = safeJsonParse<Record<string, unknown>>(localStorage.getItem(key) ?? "null");
        if (Object.prototype.hasOwnProperty.call(parsed, ownerId)) {
          delete parsed[ownerId];
          if (Object.keys(parsed).length) localStorage.setItem(key, JSON.stringify(parsed));
          else localStorage.removeItem(key);
          continue;
        }
      } catch { continue; }
    }
    localStorage.removeItem(key);
  }
}
const utf8 = new TextEncoder();
const decoder = new TextDecoder();
const vaultAad = (ownerId: string) => utf8.encode(`saha-bank-vault-v1:${ownerId}`);
async function getVaultDeviceKey(ownerId: string) {
  const existing = await get<string>(vaultDeviceKey(ownerId));
  if (existing) return existing;
  const generated = bytesToBase64(crypto.getRandomValues(new Uint8Array(32)));
  await set(vaultDeviceKey(ownerId), generated);
  return generated;
}
export function clearBankQueryData(queryClient: ReturnType<typeof useQueryClient>, ownerId: string) {
  queryClient.removeQueries({ queryKey: ["bank-accounts", ownerId] });
  queryClient.removeQueries({ queryKey: ["bank-movements", ownerId] });
  queryClient.removeQueries({ queryKey: ["bank-legacy-data", ownerId] });
}
const bytesToBase64 = (bytes: Uint8Array) => btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
const base64ToBytes = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
const bytesToBuffer = (value: Uint8Array) => Uint8Array.from(value).buffer;
type PrfOutput = { prf?: { enabled?: boolean; results?: { first?: ArrayBuffer | Uint8Array } } };
const extensionOutput = (credential: PublicKeyCredential) => credential.getClientExtensionResults() as unknown as PrfOutput;

async function biometricWrapKey(prfOutput: ArrayBuffer | Uint8Array) {
  const raw = prfOutput instanceof Uint8Array ? bytesToBuffer(prfOutput) : prfOutput;
  return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

async function requirePrfOutput(credential: PublicKeyCredential) {
  const output = extensionOutput(credential).prf?.results?.first;
  if (!output) throw new Error("Bu tarayıcı veya cihaz güvenli biyometrik kasa açma (WebAuthn PRF) özelliğini desteklemiyor. Kasa parolasıyla devam edebilirsin.");
  return output;
}

async function openBiometricCredential(ownerId: string, saved: EncryptedBiometricPassphrase) {
  if (!window.isSecureContext || !navigator.credentials || !window.PublicKeyCredential) throw new Error("Biyometrik kilit için HTTPS ve desteklenen bir cihaz gerekir.");
  const credential = await navigator.credentials.get({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    rpId: location.hostname,
    allowCredentials: [{ type: "public-key", id: base64ToBytes(saved.credentialId) }],
    userVerification: "required",
    timeout: 60_000,
    extensions: { prf: { eval: { first: base64ToBytes(saved.prfSalt) } } },
  } as unknown as PublicKeyCredentialRequestOptions }) as PublicKeyCredential | null;
  if (!credential) throw new Error("Biyometrik doğrulama tamamlanmadı.");
  const key = await biometricWrapKey(await requirePrfOutput(credential));
  const aad = utf8.encode(`${ownerId}:${saved.credentialId}:saha-bank-vault`);
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64ToBytes(saved.iv), additionalData: aad }, key, base64ToBytes(saved.ciphertext));
  return decoder.decode(clear);
}

async function enableBiometricVault(ownerId: string, passphrase: string) {
  if (!window.isSecureContext || !window.PublicKeyCredential || !navigator.credentials) throw new Error("Biyometrik kilit için HTTPS ve desteklenen bir cihaz gerekir.");
  const encrypted = await get<EncryptedVault>(vaultKey(ownerId));
  if (!encrypted) throw new Error("Bu cihazda şifreli kasa bulunamadı.");
  await decryptVault(ownerId, passphrase, encrypted);
  const prfSalt = crypto.getRandomValues(new Uint8Array(32));
  const credential = await navigator.credentials.create({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    rp: { name: APP_NAME, id: location.hostname },
    user: { id: crypto.getRandomValues(new Uint8Array(32)), name: `yevmiye-finans-${ownerId}`, displayName: `${APP_NAME} kişisel kasa` },
    pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "preferred", userVerification: "required" },
    attestation: "none",
    extensions: { prf: { eval: { first: prfSalt } } },
    timeout: 60_000,
  } as unknown as PublicKeyCredentialCreationOptions }) as PublicKeyCredential | null;
  if (!credential) throw new Error("Biyometrik kayıt tamamlanmadı.");
  const key = await biometricWrapKey(await requirePrfOutput(credential));
  const credentialId = bytesToBase64(new Uint8Array(credential.rawId));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aad = utf8.encode(`${ownerId}:${credentialId}:saha-bank-vault`);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad }, key, utf8.encode(passphrase));
  await set(biometricVaultKey(ownerId), { credentialId, prfSalt: bytesToBase64(prfSalt), iv: bytesToBase64(iv), ciphertext: bytesToBase64(new Uint8Array(ciphertext)) } satisfies EncryptedBiometricPassphrase);
}

async function deriveKey(passphrase: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey("raw", utf8.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: Uint8Array.from(salt).buffer, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

async function encryptVault(ownerId: string, passphrase: string, vault: BankVault) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: vaultAad(ownerId) }, key, utf8.encode(JSON.stringify(vault)));
  keyCache.set(ownerId, key);
  return { version: 1, salt: bytesToBase64(salt), iv: bytesToBase64(iv), ciphertext: bytesToBase64(new Uint8Array(ciphertext)) } satisfies EncryptedVault;
}

async function decryptVault(ownerId: string, passphrase: string, encrypted: EncryptedVault, rememberKey = true): Promise<BankVault> {
  if (encrypted.version !== 1) throw new Error("Kasa biçimi desteklenmiyor.");
  const key = await deriveKey(passphrase, base64ToBytes(encrypted.salt));
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64ToBytes(encrypted.iv), additionalData: vaultAad(ownerId) }, key, base64ToBytes(encrypted.ciphertext));
  const parsed = safeJsonParse<BankVault>(decoder.decode(plaintext));
  if (!Array.isArray(parsed.accounts) || !Array.isArray(parsed.transactions)) throw new Error("Kasa verisi doğrulanamadı.");
  if (rememberKey) keyCache.set(ownerId, key);
  return parsed;
}

async function readVault(ownerId: string): Promise<BankVault> {
  const encrypted = await get<EncryptedVault>(vaultKey(ownerId));
  const key = keyCache.get(ownerId);
  if (!encrypted || !key) throw new Error("Kişisel kasanın kilidini aç.");
  try {
    const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64ToBytes(encrypted.iv), additionalData: vaultAad(ownerId) }, key, base64ToBytes(encrypted.ciphertext));
  const parsed = safeJsonParse<BankVault>(decoder.decode(plaintext));
    if (!Array.isArray(parsed.accounts) || !Array.isArray(parsed.transactions)) throw new Error("Kasa verisi doğrulanamadı.");
    return { accounts: parsed.accounts, transactions: parsed.transactions, ...(Array.isArray(parsed.documents) ? { documents: parsed.documents } : {}) };
  } catch {
    keyCache.delete(ownerId);
    throw new Error("Kasa kilitlendi. Parolanla yeniden aç.");
  }
}

async function writeVault(ownerId: string, vault: BankVault) {
  const key = keyCache.get(ownerId);
  if (!key) throw new Error("Kişisel kasanın kilidini aç.");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: vaultAad(ownerId) }, key, utf8.encode(JSON.stringify(vault)));
  const previous = await get<EncryptedVault>(vaultKey(ownerId));
  if (!previous) throw new Error("Şifreli kasa bulunamadı.");
  await set(vaultKey(ownerId), { ...previous, iv: bytesToBase64(iv), ciphertext: bytesToBase64(new Uint8Array(ciphertext)) });
}

async function migrateEncryptedLegacyAccounts(ownerId: string, vault: BankVault) {
  const needsMigration = vault.accounts.some((account) => account.account_kind === "personal" || account.account_kind === "business" || Object.keys(account).some((key) => !["id", "account_name", "account_kind", "currency"].includes(key)));
  if (!needsMigration) return;
  const original = await get<EncryptedVault>(vaultKey(ownerId));
  if (!original) throw new Error("Şifreli kasa yedeği oluşturulamadı.");
  if (!(await get<EncryptedVault>(previousEncryptedVaultKey(ownerId)))) await set(previousEncryptedVaultKey(ownerId), original);
  const normalized: BankVault = {
    accounts: vault.accounts.map(({ id, account_name, account_kind }) => ({ id, account_name: sanitizeText(account_name).slice(0, 60), account_kind: account_kind === "ledger" ? "ledger" : "internal", currency: "TRY" })),
    transactions: vault.transactions,
    ...(vault.documents ? { documents: vault.documents } : {}),
  };
  await writeVault(ownerId, normalized);
}

export async function restorePreviousEncryptedBankVault(ownerId: string) {
  const previous = await get<EncryptedVault>(previousEncryptedVaultKey(ownerId));
  if (!previous) throw new Error("Önceki kasa yedeği bulunamadı.");
  const current = await get<EncryptedVault>(vaultKey(ownerId));
  if (current) await set(previousEncryptedVaultKey(ownerId), current);
  await set(vaultKey(ownerId), previous);
  keyCache.delete(ownerId);
}

export async function hasPreviousEncryptedBankVault(ownerId: string) {
  return Boolean(await get<EncryptedVault>(previousEncryptedVaultKey(ownerId)));
}

async function migrateLegacyLocalVault(ownerId: string) {
  if (typeof localStorage === "undefined") return undefined;
  const existing = await get<EncryptedVault>(vaultKey(ownerId));
  if (existing) return existing;
  const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)).filter((key): key is string => Boolean(key && /bankvault/i.test(key) && (key === "bankVault" || key.includes(ownerId))));
  const originals = keys.flatMap((key) => {
    const raw = localStorage.getItem(key);
    if (!raw || raw.length < 14) return [];
    if (key === "bankVault") {
      try {
        const parsed = safeJsonParse<Record<string, unknown>>(raw);
        if (Object.prototype.hasOwnProperty.call(parsed, ownerId)) return [{ key, value: JSON.stringify({ [ownerId]: parsed[ownerId] }) }];
      } catch { /* Keep the raw legacy string in the encrypted backup. */ }
    }
    return [{ key, value: raw }];
  });
  if (!originals.length) return undefined;
  const deviceSecret = await getVaultDeviceKey(ownerId);
  const backupKey = await crypto.subtle.importKey("raw", utf8.encode(deviceSecret), { name: "AES-GCM" }, false, ["encrypt"]);
  const backupIv = crypto.getRandomValues(new Uint8Array(12));
  const backupAad = utf8.encode(`saha-bank-vault-legacy-backup-v1:${ownerId}`);
  const backupCiphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: backupIv, additionalData: backupAad }, backupKey, utf8.encode(JSON.stringify(originals)));
  await set(legacyVaultBackupKey(ownerId), { version: 1, iv: bytesToBase64(backupIv), ciphertext: bytesToBase64(new Uint8Array(backupCiphertext)) });
  const root = (() => {
    for (const item of originals) {
      try {
        const parsed = safeJsonParse<Record<string, unknown>>(item.value);
        const scoped = item.key === "bankVault" && parsed[ownerId] && typeof parsed[ownerId] === "object" ? parsed[ownerId] as Record<string, unknown> : parsed;
        const candidate = scoped.vault && typeof scoped.vault === "object" ? scoped.vault as Record<string, unknown> : scoped;
        if (Array.isArray(candidate.accounts) || Array.isArray(candidate.transactions)) return candidate;
      } catch { /* Preserve unknown legacy payload only in the encrypted backup. */ }
    }
    return undefined;
  })();
  if (!root) return undefined;
  const oldAccounts = Array.isArray(root.accounts) ? root.accounts as Record<string, unknown>[] : [];
  const idMap = new Map<string, string>();
  const accounts: BankAccountOption[] = oldAccounts.map((row, index) => {
    const id = typeof row.id === "string" && row.id ? row.id : crypto.randomUUID();
    const oldId = typeof row.id === "string" ? row.id : id;
    idMap.set(oldId, id);
    return { id, account_name: sanitizeText(String(row.account_name ?? row.name ?? row.title ?? `İç hesap ${index + 1}`)).slice(0, 60), account_kind: row.account_kind === "ledger" ? "ledger" : "internal", currency: "TRY" };
  });
  if (!accounts.length) accounts.push({ id: crypto.randomUUID(), account_name: "Nakit kasa", account_kind: "ledger", currency: "TRY" });
  const fallbackAccountId = accounts[0]?.id ?? crypto.randomUUID();
  const rows = Array.isArray(root.transactions) ? root.transactions as Record<string, unknown>[] : [];
  const transactions: BankMovement[] = rows.flatMap((row) => {
    const amount = Math.abs(Number(row.amount));
    const direction = row.direction === "incoming" ? "incoming" : row.direction === "outgoing" ? "outgoing" : null;
    if (!direction || !Number.isFinite(amount) || amount <= 0) return [];
    const oldAccountId = typeof row.account_id === "string" ? row.account_id : "";
    return [{
      id: typeof row.id === "string" ? row.id : crypto.randomUUID(), owner_id: ownerId,
      account_id: idMap.get(oldAccountId) ?? fallbackAccountId, direction, amount,
      date: typeof row.date === "string" ? row.date.slice(0, 10) : new Date().toISOString().slice(0, 10),
      counterparty: sanitizeText(String(row.counterparty ?? "")).slice(0, 120),
      description: sanitizeText(String(row.description ?? "")).slice(0, 500),
      source: "legacy", created_at: typeof row.created_at === "string" ? row.created_at : new Date().toISOString(),
    }];
  });
  const encrypted = await encryptVault(ownerId, deviceSecret, { accounts, transactions });
  await set(vaultKey(ownerId), encrypted);
  await set(vaultPasswordEnabledKey(ownerId), false);
  removeLegacyLocalVaultForUser(ownerId);
  return encrypted;
}

export async function restoreLegacyBankVaultBackup(ownerId: string) {
  if (typeof localStorage === "undefined") throw new Error("Yerel depolama desteklenmiyor.");
  const backup = await get<{ version: 1; iv: string; ciphertext: string }>(legacyVaultBackupKey(ownerId));
  if (!backup || backup.version !== 1) throw new Error("Eski kasa yedeği bulunamadı.");
  const secret = await getVaultDeviceKey(ownerId);
  const key = await crypto.subtle.importKey("raw", utf8.encode(secret), { name: "AES-GCM" }, false, ["decrypt"]);
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64ToBytes(backup.iv), additionalData: utf8.encode(`saha-bank-vault-legacy-backup-v1:${ownerId}`) }, key, base64ToBytes(backup.ciphertext));
  const originals = safeJsonParse<Array<{ key: string; value: string }>>(decoder.decode(clear));
  if (!Array.isArray(originals) || originals.some((entry) => typeof entry.key !== "string" || typeof entry.value !== "string")) throw new Error("Eski kasa yedeği doğrulanamadı.");
  for (const entry of originals) {
    if (entry.key === "bankVault") {
      const old = safeJsonParse<Record<string, unknown>>(entry.value);
      let current: Record<string, unknown> = {};
      try { current = safeJsonParse<Record<string, unknown>>(localStorage.getItem(entry.key) ?? "{}"); } catch { /* Restore the verified legacy snapshot below. */ }
      localStorage.setItem(entry.key, JSON.stringify({ ...current, ...old }));
    } else localStorage.setItem(entry.key, entry.value);
  }
  return originals.length;
}

/** Create a portable file containing only ciphertext. The encryption key is never written into the backup. */
export async function createEncryptedBankBackup(ownerId: string) {
  const vault = await readVault(ownerId);
  const ledgerVault: BankVault = { accounts: vault.accounts.map(({ id, account_name, account_kind, currency }) => ({ id, account_name, ...(account_kind ? { account_kind } : {}), ...(currency ? { currency } : {}) })), transactions: vault.transactions, ...(vault.documents ? { documents: vault.documents } : {}) };
  const key = keyCache.get(ownerId);
  if (!key) throw new Error("Kasa kilitli.");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const current = await get<EncryptedVault>(vaultKey(ownerId));
  if (!current) throw new Error("Şifreli kasa bulunamadı.");
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: vaultAad(ownerId) }, key, utf8.encode(JSON.stringify(ledgerVault)));
  const backupEncrypted: EncryptedVault = { version: 1, salt: current.salt, iv: bytesToBase64(iv), ciphertext: bytesToBase64(new Uint8Array(ciphertext)) };
  const backup: EncryptedVaultBackup = { format: "saha-encrypted-bank-vault", version: 1, createdAt: new Date().toISOString(), vault: backupEncrypted };
  return new Blob([JSON.stringify(backup)], { type: "application/json" });
}

// The enclosing account backup is encrypted separately. Never export vault keys.
export async function readBankForAccountBackup(ownerId: string, passphrase = "") {
  const saved = await get<EncryptedVault>(vaultKey(ownerId));
  if (!saved) return null;
  if (keyCache.has(ownerId)) return readVault(ownerId);
  const protectedVault = await get<boolean>(vaultPasswordEnabledKey(ownerId));
  if (protectedVault !== false && !passphrase) throw new Error("Kasa yedeği için kasa parolasını girin.");
  return decryptVault(ownerId, passphrase || await getVaultDeviceKey(ownerId), saved, false);
}

export async function mergeBankFromAccountBackup(ownerId: string, data: BankVault, passphrase = "") {
  if (!data || !Array.isArray(data.accounts) || !Array.isArray(data.transactions)) throw new Error("Geçersiz kasa yedeği.");
  const wasUnlocked = keyCache.has(ownerId);
  try {
  const exists = await get<EncryptedVault>(vaultKey(ownerId));
  if (!exists) {
    const secret = passphrase || await getVaultDeviceKey(ownerId);
    await set(vaultKey(ownerId), await encryptVault(ownerId, secret, { accounts: [], transactions: [] }));
    await set(vaultPasswordEnabledKey(ownerId), Boolean(passphrase));
  }
  if (exists && !keyCache.has(ownerId)) {
    const protectedVault = await get<boolean>(vaultPasswordEnabledKey(ownerId));
    if (protectedVault !== false && !passphrase) throw new Error("Kasa parolasını girin.");
    await decryptVault(ownerId, passphrase || await getVaultDeviceKey(ownerId), exists);
  }
  const current = await readVault(ownerId);
  const merge = <T extends { id: string }>(old: T[], incoming: T[]) => {
    const ids = new Set(old.map(x => x.id));
    return [...old, ...incoming.filter(x => x && typeof x.id === "string" && !ids.has(x.id) && !!ids.add(x.id))];
  };
  const accounts = merge(current.accounts, data.accounts);
  const accountIds = new Set(accounts.map(x => x.id));
  const transactions = merge(current.transactions, data.transactions.filter(x => accountIds.has(x.account_id)));
  const documents = merge(current.documents ?? [], Array.isArray(data.documents) ? data.documents : []);
  await writeVault(ownerId, { accounts, transactions, documents });
  return { accounts: accounts.length - current.accounts.length, movements: transactions.length - current.transactions.length };
  } finally { if (!wasUnlocked) keyCache.delete(ownerId); }
}

function parseEncryptedBankBackup(value: unknown): EncryptedVaultBackup {
  if (!value || typeof value !== "object") throw new Error("Yedek dosyası biçimi geçersiz.");
  const backup = value as Partial<EncryptedVaultBackup>;
  const vault = backup.vault as Partial<EncryptedVault> | undefined;
  if (backup.format !== "saha-encrypted-bank-vault" || backup.version !== 1 || vault?.version !== 1 || typeof vault.salt !== "string" || typeof vault.iv !== "string" || typeof vault.ciphertext !== "string") {
    throw new Error(`Bu dosya desteklenen ${APP_NAME} şifreli kasa yedeği değil.`);
  }
  if (vault.ciphertext.length > 140_000_000 || vault.salt.length > 256 || vault.iv.length > 256) throw new Error("Yedek dosyası izin verilen boyutu aşıyor.");
  return backup as EncryptedVaultBackup;
}

export async function inspectEncryptedBankBackup(ownerId: string, file: File, passphrase: string) {
  if (file.size > 105 * 1024 * 1024) throw new Error("Şifreli yedek en fazla 100 MB olabilir.");
  let backup: EncryptedVaultBackup;
  try { backup = parseEncryptedBankBackup(safeJsonParse(await file.text())); }
  catch (error) { throw new Error(error instanceof Error ? error.message : "Yedek dosyası okunamadı."); }
  const data = await decryptVault(ownerId, passphrase, backup.vault, false);
  if (data.accounts.length > 2_000 || data.transactions.length > 500_000) throw new Error("Yedekteki kayıt sayısı güvenli sınırın üzerinde.");
  return { backup, counts: { accounts: data.accounts.length, movements: data.transactions.length } };
}

/** Restore only after a separate UI preview and confirmation; AES-GCM verifies the encrypted contents. */
export async function restoreEncryptedBankBackup(ownerId: string, backup: EncryptedVaultBackup, passphrase: string) {
  const data = await decryptVault(ownerId, passphrase, backup.vault);
  const ids = new Set(data.accounts.map((account) => account.id));
  const cleaned: BankVault = {
    accounts: data.accounts.map(({ id, account_name, account_kind, currency }) => ({ id, account_name: sanitizeText(account_name).slice(0, 60), account_kind: account_kind === "ledger" ? "ledger" : "internal", currency: "TRY" })),
    transactions: data.transactions.filter((row) => ids.has(row.account_id)),
    ...(data.documents ? { documents: data.documents } : {}),
  };
  const encrypted = await encryptVault(ownerId, passphrase, cleaned);
  await set(vaultKey(ownerId), encrypted);
  return { accounts: cleaned.accounts.length, movements: cleaned.transactions.length };
}

/** Resolve the signed-in identity without requesting financial data from the server. */
export function useBankOwnerId() {
  const [ownerId, setOwnerId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => { if (active) setOwnerId(data.user?.id ?? null); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextOwnerId = session?.user.id ?? null;
      if (ownerId && ownerId !== nextOwnerId) keyCache.delete(ownerId);
      setOwnerId(nextOwnerId);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [ownerId]);
  return ownerId;
}

export function useBankVault(ownerId: string | null | undefined) {
  const queryClient = useQueryClient();
  const [exists, setExists] = useState<boolean | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [biometricReady, setBiometricReady] = useState(false);
  const [passwordProtected, setPasswordProtected] = useState(false);
  const [lockDurationMinutes, setLockDurationMinutesState] = useState<1 | 5 | 10>(5);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    setExists(null);
    setUnlocked(false);
    if (ownerId) void migrateLegacyLocalVault(ownerId).then((saved) => { if (active) setExists(Boolean(saved)); }).catch(() => { if (active) setExists(false); });
    else setExists(false);
    return () => { active = false; if (ownerId) { keyCache.delete(ownerId); clearBankQueryData(queryClient, ownerId); } };
  }, [ownerId, queryClient]);

  useEffect(() => {
    let active = true;
    if (ownerId) void get<number>(vaultLockDurationKey(ownerId)).then((minutes) => {
      if (active && (minutes === 1 || minutes === 5 || minutes === 10)) setLockDurationMinutesState(minutes);
    });
    else setLockDurationMinutesState(5);
    return () => { active = false; };
  }, [ownerId]);

  useEffect(() => {
    let active = true;
    if (ownerId) void get<boolean>(vaultPasswordEnabledKey(ownerId)).then((enabled) => { if (active) setPasswordProtected(enabled !== false); });
    else setPasswordProtected(false);
    return () => { active = false; };
  }, [ownerId]);

  useEffect(() => {
    let active = true;
    if (ownerId) void get<EncryptedBiometricPassphrase>(biometricVaultKey(ownerId)).then((saved) => { if (active) setBiometricReady(Boolean(saved)); });
    else setBiometricReady(false);
    return () => { active = false; };
  }, [ownerId]);

  useEffect(() => {
    if (!ownerId || !unlocked) return;
    let timer: ReturnType<typeof setTimeout>;
    const lockNow = () => {
      clearTimeout(timer);
      keyCache.delete(ownerId);
      setUnlocked(false);
      window.setTimeout(() => clearBankQueryData(queryClient, ownerId), 0);
    };
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(lockNow, lockDurationMinutes * 60 * 1000);
    };
    const handleVisibility = () => document.visibilityState === "hidden" ? lockNow() : resetTimer();
    const activityEvents: Array<keyof WindowEventMap> = ["pointerdown", "keydown", "touchstart"];
    activityEvents.forEach((event) => window.addEventListener(event, resetTimer, { passive: true }));
    document.addEventListener("visibilitychange", handleVisibility);
    resetTimer();
    return () => {
      clearTimeout(timer);
      activityEvents.forEach((event) => window.removeEventListener(event, resetTimer));
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [ownerId, unlocked, lockDurationMinutes, queryClient]);

  async function setLockDurationMinutes(minutes: 1 | 5 | 10) {
    if (ownerId) await set(vaultLockDurationKey(ownerId), minutes);
    setLockDurationMinutesState(minutes);
  }

  async function create(passphrase: string) {
    if (!ownerId) throw new Error("Oturum gerekli.");
    if (passphrase && passphrase.length < 6) throw new Error("Kasa parolası en az 6 karakter olmalı.");
    setBusy(true);
    try {
      const secret = passphrase || await getVaultDeviceKey(ownerId);
      const encrypted = await encryptVault(ownerId, secret, { accounts: [{ id: crypto.randomUUID(), account_name: "Nakit kasa", account_kind: "ledger", currency: "TRY" }], transactions: [] });
      await set(vaultKey(ownerId), encrypted);
      await set(vaultPasswordEnabledKey(ownerId), Boolean(passphrase));
      setPasswordProtected(Boolean(passphrase));
      setExists(true);
      setUnlocked(true);
    } finally { setBusy(false); }
  }

  async function unlock(passphrase: string) {
    if (!ownerId) throw new Error("Oturum gerekli.");
    const saved = await get<EncryptedVault>(vaultKey(ownerId));
    if (!saved) throw new Error("Bu cihazda kasa bulunamadı.");
    setBusy(true);
    try { const data = await decryptVault(ownerId, passphrase || await getVaultDeviceKey(ownerId), saved); await migrateEncryptedLegacyAccounts(ownerId, data); setUnlocked(true); haptic.light(); }
    catch { keyCache.delete(ownerId); throw new Error("Parola yanlış veya kasa verisi açılamadı."); }
    finally { setBusy(false); }
  }

  async function unlockBiometric() {
    if (!ownerId) throw new Error("Oturum gerekli.");
    const saved = await get<EncryptedBiometricPassphrase>(biometricVaultKey(ownerId));
    if (!saved) throw new Error("Bu cihazda kasa biyometrisi ayarlanmamış.");
    setBusy(true);
    try {
      const passphrase = await openBiometricCredential(ownerId, saved);
      const encrypted = await get<EncryptedVault>(vaultKey(ownerId));
      if (!encrypted) throw new Error("Şifreli kasa bulunamadı.");
      const data = await decryptVault(ownerId, passphrase, encrypted);
      await migrateEncryptedLegacyAccounts(ownerId, data);
      setUnlocked(true);
      haptic.light();
    } finally { setBusy(false); }
  }

  async function enableBiometric(passphrase: string) {
    if (!ownerId) throw new Error("Oturum gerekli.");
    setBusy(true);
    // The passphrase is verified against the encrypted vault before registering
    // WebAuthn, so this also works immediately after creating the vault.
    try { await enableBiometricVault(ownerId, passphrase); setBiometricReady(true); }
    finally { setBusy(false); }
  }

  async function disableBiometric() {
    if (ownerId) await del(biometricVaultKey(ownerId));
    setBiometricReady(false);
  }

  async function setPasswordProtection(passphrase: string) {
    if (!ownerId || !unlocked) throw new Error("Önce kasayı açın.");
    if (passphrase && passphrase.length < 6) throw new Error("Kasa parolası en az 6 karakter olmalı.");
    const data = await readVault(ownerId);
    const secret = passphrase || await getVaultDeviceKey(ownerId);
    await set(vaultKey(ownerId), await encryptVault(ownerId, secret, data));
    await set(vaultPasswordEnabledKey(ownerId), Boolean(passphrase));
    setPasswordProtected(Boolean(passphrase));
  }

  function lock() {
    if (ownerId) keyCache.delete(ownerId);
    setUnlocked(false);
    haptic.light();
    if (ownerId) window.setTimeout(() => clearBankQueryData(queryClient, ownerId), 0);
  }

  async function erase() {
    if (ownerId) keyCache.delete(ownerId);
    if (ownerId) removeLegacyLocalVaultForUser(ownerId);
    if (ownerId) await del(vaultKey(ownerId));
    if (ownerId) { await del(vaultPasswordEnabledKey(ownerId)); await del(vaultDeviceKey(ownerId)); await del(biometricVaultKey(ownerId)); await del(legacyVaultBackupKey(ownerId)); await del(previousEncryptedVaultKey(ownerId)); await del(vaultLockDurationKey(ownerId)); }
    setExists(false);
    setUnlocked(false);
    setPasswordProtected(false);
    if (ownerId) clearBankQueryData(queryClient, ownerId);
  }
  return { exists, unlocked, busy, biometricReady, passwordProtected, setPasswordProtection, lockDurationMinutes, setLockDurationMinutes, create, unlock, unlockBiometric, enableBiometric, disableBiometric, lock, erase };
}

export function useBankAccounts(ownerId: string | null | undefined, unlocked: boolean) {
  return useQuery({
    queryKey: ["bank-accounts", ownerId, unlocked], enabled: Boolean(ownerId && unlocked), staleTime: 0,
    queryFn: async () => (ownerId ? (await readVault(ownerId)).accounts : []) as BankAccountOption[],
  });
}

export function useBankMovements(ownerId: string | null | undefined, accountId: string | null | undefined, unlocked: boolean) {
  return useQuery({
    queryKey: ["bank-movements", ownerId, accountId, unlocked], enabled: Boolean(ownerId && accountId && unlocked), staleTime: 0,
    queryFn: async () => {
      if (!ownerId || !accountId) return [];
      const vault = await readVault(ownerId);
      return vault.transactions.filter((row) => accountId === "all" || row.account_id === accountId).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
    },
  });
}

const bankWrites = new Map<string, Promise<unknown>>();

function queueBankWrite<T>(ownerId: string, write: () => Promise<T>) {
  const previous = bankWrites.get(ownerId) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(write);
  bankWrites.set(ownerId, next);
  const finish = () => { if (bankWrites.get(ownerId) === next) bankWrites.delete(ownerId); };
  void next.then(finish, finish);
  return next;
}

export function bankMovementSource(row: BankMovement): BankMovementSource {
  if (row.source === "gider" || row.source === "expense" || row.source_record_key?.startsWith("expense:")) return "gider";
  if (row.source === "tahsilat" || row.source === "customer_payment" || row.source_transaction_id || row.source_record_key?.startsWith("customer_payment:")) return "tahsilat";
  return "elle";
}

export function isManualBankMovement(row: BankMovement) {
  return bankMovementSource(row) === "elle" && row.source !== "transfer";
}

export function bankMethod(value?: string | null): BankMethod {
  switch (value?.trim().toLocaleLowerCase("tr-TR")) {
    case "nakit": case "cash": return "nakit";
    case "havale": case "bank": case "transfer": case "eft": return "havale";
    case "kart": case "card": case "credit_card": return "kart";
    default: return "diğer";
  }
}

export async function addInternalBankAccount(ownerId: string, name: string) {
  return queueBankWrite(ownerId, async () => {
    const accountName = sanitizeText(name).trim().slice(0, 60);
    if (!accountName) throw new Error("Hesap adı girin.");
    const vault = await readVault(ownerId);
    if (vault.accounts.some((account) => account.account_name.toLocaleLowerCase("tr-TR") === accountName.toLocaleLowerCase("tr-TR"))) throw new Error("Bu isimde bir iç hesap zaten var.");
    vault.accounts.push({ id: crypto.randomUUID(), account_name: accountName, account_kind: "internal", currency: "TRY" });
    await writeVault(ownerId, vault);
  });
}

export function buildInternalTransferMovements(ownerId: string, from: BankAccountOption, to: BankAccountOption, amount: number, date: string, description: string, transferId: string = crypto.randomUUID(), createdAt = new Date().toISOString()): BankMovement[] {
  if (!isPositiveAmount(amount)) throw new Error("Tutar sıfırdan büyük olmalı.");
  if (!from.id || !to.id || from.id === to.id) throw new Error("Farklı iki iç hesap seçin.");
  const detail = sanitizeText(description).slice(0, 500);
  const common = { owner_id: ownerId, amount, date, source: "transfer" as const, method: "havale" as const, category: "İç transfer", source_record_key: transferId, created_at: createdAt };
  return [
    { ...common, id: crypto.randomUUID(), account_id: from.id, direction: "outgoing", counterparty: to.account_name, description: detail ? `İç hesaba transfer · ${detail}` : "İç hesaba transfer" },
    { ...common, id: crypto.randomUUID(), account_id: to.id, direction: "incoming", counterparty: from.account_name, description: detail ? `İç hesaptan transfer · ${detail}` : "İç hesaptan transfer" },
  ];
}

export async function transferBankFunds(ownerId: string, fromId: string, toId: string, amount: number, date: string, description: string) {
  return queueBankWrite(ownerId, async () => {
    if (!isPositiveAmount(amount)) throw new Error("Tutar sıfırdan büyük olmalı.");
    if (!fromId || !toId || fromId === toId) throw new Error("Farklı iki iç hesap seçin.");
    const vault = await readVault(ownerId);
    const from = vault.accounts.find((account) => account.id === fromId);
    const to = vault.accounts.find((account) => account.id === toId);
    if (!from || !to) throw new Error("İç hesap bulunamadı.");
    const available = vault.transactions.filter((row) => row.account_id === fromId).reduce((total, row) => total + (row.direction === "incoming" ? row.amount : -row.amount), 0);
    if (amount > available) throw new Error("Kaynak iç hesapta yeterli bakiye yok.");
    vault.transactions.unshift(...buildInternalTransferMovements(ownerId, from, to, amount, date, description));
    await writeVault(ownerId, vault);
  });
}

export type FinanceMovementForBank = {
  id: string;
  kind: "customer_payment" | "expense";
  direction: BankDirection;
  counterparty: string;
  customer_id?: string | undefined;
  job_id?: string | undefined;
  category?: string;
  created_at?: string | undefined;
  amount: number;
  date: string;
  method?: string | null | undefined;
  description?: string | null | undefined;
};

/** Mirrors finance records into a separate encrypted app ledger, never into a real bank account. */
async function writeFinanceMovementsToBankVault(ownerId: string, entries: FinanceMovementForBank[]) {
  if (!entries.length) return 0;
  const vault = await readVault(ownerId);
  let ledger = vault.accounts.find((account) => account.account_kind === "ledger");
  const createdLedger = !ledger;
  if (!ledger) {
    ledger = { id: crypto.randomUUID(), account_name: "Uygulama Kasası", account_kind: "ledger" };
    vault.accounts.push(ledger);
  }
  const linkedRows = new Map<string, BankMovement>();
  for (const row of vault.transactions) {
    if (row.source_record_key) linkedRows.set(row.source_record_key, row);
    if (row.source_transaction_id) linkedRows.set("customer_payment:" + row.source_transaction_id, row);
  }
  let linked = 0;
  let changed = createdLedger;
  const normalize = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/\s+/g, " ").trim().toLocaleLowerCase("tr-TR");
  for (const entry of entries) {
    const recordKey = `${entry.kind}:${entry.id}`;
    if (!(Number(entry.amount) > 0)) continue;
    const existing = linkedRows.get(recordKey);
    const detail = entry.description?.trim();
    const reason = entry.kind === "expense" ? "Gider kaydı" : "Cari tahsilat";
    const source = entry.kind === "expense" ? "gider" : "tahsilat";
    const metadata = {
      source,
      category: entry.category || reason,
      method: bankMethod(entry.method),
      customer_id: entry.customer_id,
      job_id: entry.job_id,
      note: detail || "",
    } satisfies Partial<BankMovement>;
    if (existing) {
      if (Object.entries(metadata).every(([key, value]) => existing[key as keyof BankMovement] === value)) continue;
      Object.assign(existing, metadata);
    } else {
      const match = entry.kind === "customer_payment"
        ? vault.transactions.find((row) => isManualBankMovement(row) && row.direction === entry.direction && row.date.slice(0, 10) === entry.date && Math.abs(row.amount - entry.amount) < 0.01 && normalize(row.counterparty) === normalize(entry.counterparty) && !row.source_record_key)
        : undefined;
      const links = {
        source_record_key: recordKey,
        ...(entry.kind === "customer_payment" ? { source_transaction_id: entry.id } : {}),
      };
      const row: BankMovement = match ?? {
        id: crypto.randomUUID(), owner_id: ownerId, account_id: ledger.id, direction: entry.direction,
        amount: entry.amount, date: entry.date, counterparty: entry.counterparty,
        description: [reason, entry.method, detail].filter(Boolean).join(" · "),
        created_at: entry.created_at || new Date().toISOString(),
      };
      Object.assign(row, links, metadata);
      if (!match) vault.transactions.unshift(row);
      linkedRows.set(recordKey, row);
    }
    linked += 1;
    changed = true;
  }
  if (changed) await writeVault(ownerId, vault);
  return linked;
}

export function syncFinanceMovementsToBankVault(ownerId: string, entries: FinanceMovementForBank[]) {
  return queueBankWrite(ownerId, () => writeFinanceMovementsToBankVault(ownerId, entries));
}

function manualMovementFields(input: BankMovementInput) {
  if (!isPositiveAmount(input.amount)) throw new Error("Tutar sıfırdan büyük olmalı.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !Number.isFinite(Date.parse(input.date))) throw new Error("Geçerli bir hareket tarihi girin.");
  return {
    direction: input.direction,
    amount: input.amount,
    date: input.date,
    counterparty: sanitizeText(input.counterparty).slice(0, 120),
    description: sanitizeText(input.description).slice(0, 500),
    category: sanitizeText(input.category ?? "").slice(0, 80),
    method: bankMethod(input.method),
    note: sanitizeText(input.note ?? "").slice(0, 500),
    customer_id: input.customer_id,
    job_id: input.job_id,
  };
}

export function useAddBankMovement(ownerId: string | null | undefined, accountId: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: BankMovementInput) => {
      if (!ownerId) throw new Error("Oturum gerekli");
      const fields = manualMovementFields(input);
      return queueBankWrite(ownerId, async () => {
        const vault = await readVault(ownerId);
        const selectedAccountId = input.account_id ?? accountId;
        const account = selectedAccountId ? vault.accounts.find((candidate) => candidate.id === selectedAccountId) : vault.accounts[0];
        if (!account) throw new Error("Önce bir iç hesap oluşturun.");
        vault.transactions.unshift({ ...fields, id: crypto.randomUUID(), owner_id: ownerId, account_id: account.id, source: "elle", created_at: new Date().toISOString() });
        await writeVault(ownerId, vault);
      });
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["bank-movements", ownerId] }); toast.success("Hareket bu cihazdaki şifreli kasaya kaydedildi"); },
    onError: (error: Error) => toast.error(error.message || "Hareket kaydedilemedi"),
  });
}

export function useUpdateBankMovement(ownerId: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: BankMovementInput }) => {
      if (!ownerId) throw new Error("Oturum gerekli");
      const fields = manualMovementFields(input);
      return queueBankWrite(ownerId, async () => {
        const vault = await readVault(ownerId);
        const row = vault.transactions.find((item) => item.id === id);
        if (!row || !isManualBankMovement(row)) throw new Error("Yalnızca elle girilen hareketler düzenlenebilir.");
        Object.assign(row, fields);
        await writeVault(ownerId, vault);
      });
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["bank-movements", ownerId] }); toast.success("Hareket güncellendi."); },
    onError: (error: Error) => toast.error(error.message || "Hareket güncellenemedi."),
  });
}

export function useDeleteBankMovement(ownerId: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!ownerId) throw new Error("Oturum gerekli");
      return queueBankWrite(ownerId, async () => {
        const vault = await readVault(ownerId);
        const row = vault.transactions.find((item) => item.id === id);
        if (!row || !isManualBankMovement(row)) throw new Error("Yalnızca elle girilen hareketler silinebilir.");
        vault.transactions = vault.transactions.filter((item) => item.id !== id);
        await writeVault(ownerId, vault);
      });
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["bank-movements", ownerId] }); toast.success("Hareket şifreli kasadan silindi"); },
    onError: (error: Error) => toast.error(error.message || "Hareket silinemedi"),
  });
}
