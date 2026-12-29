import { BadRequestException } from '@nestjs/common';
export {
  validateIndianGstin,
  validateIndianPan,
} from '../../inventory/common/gst.util';
export {
  encryptSensitive,
  decryptSensitive,
  maskBankAccount,
  maskPan,
  isValidIfsc,
} from '../../hrm/common/encryption.util';

const TAN_REGEX = /^[A-Z]{4}[0-9]{5}[A-Z]$/;

export function validateIndianTan(tan?: string | null): string | null {
  if (!tan || !tan.trim()) return null;
  const clean = tan.trim().toUpperCase();
  if (!TAN_REGEX.test(clean)) {
    throw new BadRequestException(
      `Invalid Indian TAN '${tan}'. Expected 10-character format e.g. CHEA12345B`,
    );
  }
  return clean;
}

export function validateIndianIfsc(ifsc?: string | null): string {
  const clean = (ifsc || '').trim().toUpperCase();
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(clean)) {
    throw new BadRequestException(
      `Invalid Indian IFSC '${ifsc}'. Expected 11-character format e.g. HDFC0001234`,
    );
  }
  return clean;
}

/**
 * Parses a decimal string or number strictly into integer paise (1 INR = 100 paise)
 * without using IEEE-754 floating-point addition/multiplication.
 */
export function toPaise(value: number | string | { toString(): string } | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  const raw = typeof value === 'number' ? value.toFixed(4) : String(value).trim();
  if (!raw) return 0;
  const cleaned = raw.replace(/,/g, '');
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(cleaned);
  if (!match) {
    throw new BadRequestException(`Invalid monetary amount '${raw}'`);
  }
  const sign = match[1] === '-' ? -1 : 1;
  const intPart = parseInt(match[2], 10);
  const fracRaw = (match[3] || '').padEnd(4, '0');
  const paiseTwo = parseInt(fracRaw.slice(0, 2), 10);
  const remainderDigit = parseInt(fracRaw.slice(2, 3) || '0', 10);
  const roundedPaise = paiseTwo + (remainderDigit >= 5 ? 1 : 0);
  return sign * (intPart * 100 + roundedPaise);
}

/**
 * Converts integer paise back to exact 2-decimal number (safe up to 90 trillion INR).
 */
export function paiseToNumber(paise: number): number {
  return Number((Math.trunc(paise) / 100).toFixed(2));
}

export function paiseToFixedString(paise: number): string {
  return (Math.trunc(paise) / 100).toFixed(2);
}

export function addPaise(...values: Array<number>): number {
  let total = 0;
  for (const v of values) total += Math.trunc(v || 0);
  return total;
}

export function subPaise(a: number, b: number): number {
  return Math.trunc(a || 0) - Math.trunc(b || 0);
}

/**
 * Computes percentage (e.g. GST / TDS / Depreciation) in integer paise with standard half-up rounding.
 */
export function percentOfPaise(basePaise: number, ratePercent: number | string): number {
  const rateBasisPoints = Math.round(Number(ratePercent || 0) * 100); // e.g. 18.5% -> 1850
  const scaled = Math.trunc(basePaise) * rateBasisPoints;
  const quotient = Math.trunc(scaled / 10000);
  const rem = Math.abs(scaled % 10000);
  const sign = scaled < 0 ? -1 : 1;
  return rem >= 5000 ? quotient + sign : quotient;
}

export interface DoubleEntryLineCheckInput {
  debitAmount?: number | string | { toString(): string } | null;
  creditAmount?: number | string | { toString(): string } | null;
}

/**
 * Enforces strict double-entry integrity:
 * - At least 2 lines
 * - No negative debit or credit
 * - No line carrying both non-zero debit and credit simultaneously
 * - Sum of debits strictly equals sum of credits in exact integer paise (> 0)
 */
export function assertBalancedLines(lines: DoubleEntryLineCheckInput[]): {
  totalDebitPaise: number;
  totalCreditPaise: number;
} {
  if (!Array.isArray(lines) || lines.length < 2) {
    throw new BadRequestException(
      'Double-entry accounting requires at least 2 journal lines (debit and credit).',
    );
  }

  let totalDebitPaise = 0;
  let totalCreditPaise = 0;

  for (let i = 0; i < lines.length; i++) {
    const dr = toPaise(lines[i].debitAmount ?? 0);
    const cr = toPaise(lines[i].creditAmount ?? 0);

    if (dr < 0 || cr < 0) {
      throw new BadRequestException(`Line ${i + 1}: Debit and Credit amounts cannot be negative.`);
    }
    if (dr > 0 && cr > 0) {
      throw new BadRequestException(
        `Line ${i + 1}: A single line cannot contain both Debit and Credit amounts.`,
      );
    }
    if (dr === 0 && cr === 0) {
      throw new BadRequestException(
        `Line ${i + 1}: Each journal line must have either a non-zero Debit or Credit amount.`,
      );
    }
    totalDebitPaise += dr;
    totalCreditPaise += cr;
  }

  if (totalDebitPaise <= 0 || totalDebitPaise !== totalCreditPaise) {
    throw new BadRequestException(
      `Unbalanced entry: Total Debit (${paiseToFixedString(totalDebitPaise)}) must equal Total Credit (${paiseToFixedString(totalCreditPaise)}).`,
    );
  }

  return { totalDebitPaise, totalCreditPaise };
}

/**
 * Computes the Indian Financial Year (1 April to 31 March) for any transaction date.
 */
export function getIndianFiscalYearInfo(dateInput: Date | string): {
  code: string;
  name: string;
  startYear: number;
  endYear: number;
  startDate: Date;
  endDate: Date;
} {
  const dt = new Date(dateInput);
  const year = dt.getUTCFullYear();
  const month = dt.getUTCMonth() + 1; // 1..12
  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;
  const shortEnd = String(endYear).slice(-2);
  return {
    code: `FY-${startYear}-${shortEnd}`,
    name: `FY ${startYear}-${shortEnd}`,
    startYear,
    endYear,
    startDate: new Date(Date.UTC(startYear, 3, 1, 0, 0, 0, 0)),
    endDate: new Date(Date.UTC(endYear, 2, 31, 23, 59, 59, 999)),
  };
}
