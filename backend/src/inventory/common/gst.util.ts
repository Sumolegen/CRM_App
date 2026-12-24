import { BadRequestException } from '@nestjs/common';

export function round2(val: number): number {
  return Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;
}

export function round3(val: number): number {
  return Math.round((Number(val || 0) + Number.EPSILON) * 1000) / 1000;
}

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const PIN_REGEX = /^[1-9][0-9]{5}$/;

export function validateIndianGstin(gstin?: string | null): string | null {
  if (!gstin || !gstin.trim()) return null;
  const clean = gstin.trim().toUpperCase();
  if (!GSTIN_REGEX.test(clean)) {
    throw new BadRequestException(
      `Invalid Indian GSTIN '${gstin}'. Expected 15-character format e.g. 33AABCU9603R1ZM`,
    );
  }
  const stateCode = parseInt(clean.slice(0, 2), 10);
  if ((stateCode < 1 || stateCode > 38) && stateCode !== 97) {
    throw new BadRequestException(
      `Invalid GSTIN state code prefix '${clean.slice(0, 2)}'`,
    );
  }
  return clean;
}

export function validateIndianPan(pan?: string | null): string | null {
  if (!pan || !pan.trim()) return null;
  const clean = pan.trim().toUpperCase();
  if (!PAN_REGEX.test(clean)) {
    throw new BadRequestException(
      `Invalid Indian PAN '${pan}'. Expected 10-character format e.g. AABCU9603R`,
    );
  }
  return clean;
}

export function validatePinCode(pinCode?: string | null): string | null {
  if (!pinCode || !pinCode.trim()) return null;
  const clean = pinCode.trim();
  if (!PIN_REGEX.test(clean)) {
    throw new BadRequestException(
      `Invalid Indian PIN code '${pinCode}'. Expected 6 digits starting with 1-9`,
    );
  }
  return clean;
}

export interface GstLineInput {
  quantity: number;
  unitPrice: number;
  discountPercent?: number;
  gstRate: number;
  taxInclusive?: boolean;
  companyState?: string | null;
  partyState?: string | null;
}

export interface GstLineOutput {
  taxableAmount: number;
  discountAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  gstAmount: number;
  totalAmount: number;
  isInterState: boolean;
}

export function computeGstLine(input: GstLineInput): GstLineOutput {
  const qty = Number(input.quantity || 0);
  const price = Number(input.unitPrice || 0);
  const discPct = Math.max(0, Math.min(100, Number(input.discountPercent || 0)));
  const rate = Math.max(0, Number(input.gstRate ?? 0));

  const grossBeforeDiscount = round2(qty * price);
  const discountAmount = round2((grossBeforeDiscount * discPct) / 100);
  const netLine = round2(grossBeforeDiscount - discountAmount);

  let taxableAmount: number;
  let gstAmount: number;
  let totalAmount: number;

  if (input.taxInclusive && rate > 0) {
    taxableAmount = round2(netLine / (1 + rate / 100));
    gstAmount = round2(netLine - taxableAmount);
    totalAmount = netLine;
  } else {
    taxableAmount = netLine;
    gstAmount = round2((taxableAmount * rate) / 100);
    totalAmount = round2(taxableAmount + gstAmount);
  }

  const stateA = (input.companyState || '').trim().toLowerCase();
  const stateB = (input.partyState || '').trim().toLowerCase();
  const isInterState = Boolean(stateA && stateB && stateA !== stateB);

  const cgstAmount = isInterState ? 0 : round2(gstAmount / 2);
  const sgstAmount = isInterState ? 0 : round2(gstAmount - cgstAmount);
  const igstAmount = isInterState ? gstAmount : 0;

  return {
    taxableAmount,
    discountAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    gstAmount,
    totalAmount,
    isInterState,
  };
}
