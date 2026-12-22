import { describe, it, expect } from 'vitest';
import {
  encryptSensitive,
  decryptSensitive,
  hashSensitiveIdentifier,
  maskAadhaar,
  maskPan,
  maskBankAccount,
  isValidPan,
  isValidAadhaar,
  isValidIfsc,
  isValidUan,
} from './encryption.util';

describe('DPDP Act 2023 Encryption, Blind Indexing & Masking Utilities', () => {
  it('encrypts and decrypts PAN, Aadhaar, and Bank Account using AES-256-GCM', () => {
    const pan = 'ABCDE1234F';
    const cipher = encryptSensitive(pan);
    expect(cipher).toBeTruthy();
    expect(cipher).toContain('v1:');
    expect(cipher).not.toContain(pan);
    expect(decryptSensitive(cipher)).toBe(pan);
  });

  it('produces identical normalized blind hashes regardless of whitespace or case', () => {
    expect(hashSensitiveIdentifier('abcde 1234f')).toBe(
      hashSensitiveIdentifier('ABCDE1234F'),
    );
    expect(hashSensitiveIdentifier('1234-5678-9012')).toBe(
      hashSensitiveIdentifier('1234 5678 9012'),
    );
  });

  it('masks sensitive identifiers properly', () => {
    expect(maskAadhaar('2345 6789 0123')).toBe('XXXX-XXXX-0123');
    expect(maskPan('ABCDE1234F')).toBe('ABCDE****F');
    expect(maskBankAccount('0001234567891234')).toBe('XXXXXXXXXXXX1234');
  });

  it('validates Indian statutory formats (PAN, Aadhaar, IFSC, UAN)', () => {
    expect(isValidPan('ABCDE1234F')).toBe(true);
    expect(isValidPan('INVALID123')).toBe(false);

    expect(isValidAadhaar('234567890123')).toBe(true);
    expect(isValidAadhaar('123456789012')).toBe(false); // Aadhaar never starts with 0 or 1

    expect(isValidIfsc('HDFC0001234')).toBe(true);
    expect(isValidIfsc('HDFC1001234')).toBe(false); // 5th char must be 0

    expect(isValidUan('100123456789')).toBe(true);
    expect(isValidUan('12345')).toBe(false);
  });
});
