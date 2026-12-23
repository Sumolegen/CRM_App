export const INDIAN_STATES = [
  'Tamil Nadu',
  'Maharashtra',
  'Karnataka',
  'Telangana',
  'Andhra Pradesh',
  'Kerala',
  'Delhi',
  'Haryana',
  'Uttar Pradesh',
  'Gujarat',
  'West Bengal',
  'Rajasthan',
  'Punjab',
  'Madhya Pradesh',
  'Bihar',
  'Odisha',
  'Jharkhand',
  'Assam',
  'Chhattisgarh',
  'Uttarakhand',
  'Goa',
  'Himachal Pradesh',
  'Chandigarh',
  'Puducherry',
] as const;

export const INDIAN_DOC_TYPES = [
  { value: 'PAN_CARD', label: 'PAN Card' },
  { value: 'IDENTITY_PROOF', label: 'Identity Proof (Aadhaar / Voter ID)' },
  { value: 'ADDRESS_PROOF', label: 'Address Proof' },
  { value: 'BANK_PROOF', label: 'Bank Passbook / Cancelled Cheque' },
  { value: 'RESUME', label: 'Resume / CV' },
  { value: 'EDUCATION_CERT', label: 'Educational Certificate / Degree' },
  { value: 'OFFER_LETTER', label: 'Offer Letter' },
  { value: 'APPOINTMENT_LETTER', label: 'Appointment Letter' },
  { value: 'EXPERIENCE_CERT', label: 'Previous Experience Certificate' },
  { value: 'RELIEVING_LETTER', label: 'Relieving Letter' },
  { value: 'MATERNITY_CERT', label: 'Maternity Medical Certificate' },
  { value: 'PASSPORT', label: 'Passport' },
  { value: 'TAX_FORM', label: 'Tax / Form 12BB / Form 16' },
  { value: 'CONTRACT', label: 'Employment Contract' },
  { value: 'OTHER', label: 'Other Document' },
] as const;

export function formatInr(amount?: number | null): string {
  if (amount === undefined || amount === null || Number.isNaN(Number(amount))) return '—';
  return `₹${Number(amount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function formatIndianDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
