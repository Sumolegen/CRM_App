import * as crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

function getEncryptionKey(): Buffer {
  const secret =
    process.env.HRM_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'crm-indian-hrms-dpdp-2023-fallback-key-2026';
  return crypto.scryptSync(secret, 'crm-hrm-dpdp-salt-v1', 32);
}

/**
 * Encrypts sensitive PII (Aadhaar, PAN, Bank Account, POSH statements) using AES-256-GCM.
 */
export function encryptSensitive(plainText?: string | null): string | null {
  if (!plainText || !plainText.trim()) return null;
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = getEncryptionKey();
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plainText.trim(), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Decrypts AES-256-GCM protected values back to plaintext (for authorized HR/Payroll export only).
 */
export function decryptSensitive(cipherText?: string | null): string | null {
  if (!cipherText || !cipherText.startsWith('v1:')) return cipherText || null;
  const parts = cipherText.split(':');
  if (parts.length !== 4) return null;
  const [, ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(ivB64, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

/**
 * Computes a deterministic HMAC-SHA256 blind index for duplicate/lookup checks without exposing plaintext.
 */
export function hashSensitiveIdentifier(value?: string | null): string | null {
  if (!value || !value.trim()) return null;
  const normalized = value.replace(/[\s-]/g, '').toUpperCase().trim();
  const hmacKey =
    process.env.HRM_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'crm-indian-hrms-dpdp-2023-fallback-key-2026';
  return crypto.createHmac('sha256', hmacKey).update(normalized).digest('hex');
}

/**
 * Masks an Indian Aadhaar number, revealing only the last 4 digits (e.g. XXXX-XXXX-9012).
 */
export function maskAadhaar(aadhaar?: string | null): string | null {
  if (!aadhaar) return null;
  const digits = aadhaar.replace(/\D/g, '');
  if (digits.length < 4) return 'XXXX-XXXX-XXXX';
  return `XXXX-XXXX-${digits.slice(-4)}`;
}

/**
 * Masks an Indian PAN card number (e.g. ABCDE****F).
 */
export function maskPan(pan?: string | null): string | null {
  if (!pan) return null;
  const clean = pan.trim().toUpperCase();
  if (clean.length === 10) {
    return `${clean.slice(0, 5)}****${clean.slice(9)}`;
  }
  if (clean.length > 4) {
    return `${clean.slice(0, 2)}${'*'.repeat(clean.length - 3)}${clean.slice(-1)}`;
  }
  return '**********';
}

/**
 * Masks a bank account number, revealing only the last 4 digits.
 */
export function maskBankAccount(accountNumber?: string | null): string | null {
  if (!accountNumber) return null;
  const clean = accountNumber.replace(/\s/g, '');
  if (clean.length <= 4) return 'XXXX';
  return `${'X'.repeat(clean.length - 4)}${clean.slice(-4)}`;
}

export function isValidPan(pan?: string | null): boolean {
  if (!pan) return false;
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan.trim().toUpperCase());
}

export function isValidAadhaar(aadhaar?: string | null): boolean {
  if (!aadhaar) return false;
  const digits = aadhaar.replace(/[\s-]/g, '');
  return /^[2-9][0-9]{11}$/.test(digits);
}

export function isValidIfsc(ifsc?: string | null): boolean {
  if (!ifsc) return false;
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.trim().toUpperCase());
}

export function isValidUan(uan?: string | null): boolean {
  if (!uan) return false;
  return /^\d{12}$/.test(uan.replace(/\s/g, ''));
}
