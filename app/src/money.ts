// HisaabKitab – money helpers (section 6 of CLAUDE.md)
// ALL money is integer paise. Never use floating point.

/** Convert rupees (possibly decimal string) to paise integer. Returns null if invalid. */
export function rupeesToPaise(rupeesStr: string): number | null {
  const trimmed = rupeesStr.trim();
  if (!trimmed || trimmed === '0') return null;
  // Allow "1000", "1000.50", "1000.5" etc.
  const parsed = parseFloat(trimmed);
  if (isNaN(parsed) || parsed <= 0) return null;
  const paise = Math.round(parsed * 100);
  if (paise <= 0) return null;
  return paise;
}

/** Format paise for display. Indian grouping. Shows decimals only when not a whole rupee. */
export function formatPaise(paise: number): string {
  const absP   = Math.abs(paise);
  const rupees = absP / 100;
  const isWhole = absP % 100 === 0;
  const formatted = isWhole
    ? (absP / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })
    : rupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (paise < 0 ? '-' : '') + '\u20B9' + formatted;
}

/** Returns the label and paise value for the "pending after this entry" preview. */
export function pendingAfter(currentPendingPaise: number, type: 'received' | 'returned', amountPaise: number): number {
  return type === 'received'
    ? currentPendingPaise + amountPaise
    : currentPendingPaise - amountPaise;
}

/**
 * Returns display info for the pending balance:
 *  - positive → "Pending: ₹X"
 *  - zero     → "Settled"
 *  - negative → "Advance: ₹X" (you gave more back than you owe; lender owes you)
 */
export function pendingLabel(pendingPaise: number): { label: string; amount: string; isSettled: boolean; isAdvance: boolean } {
  if (pendingPaise === 0) return { label: 'Settled', amount: '\u20B90', isSettled: true, isAdvance: false };
  if (pendingPaise > 0)  return { label: 'Pending',  amount: formatPaise(pendingPaise), isSettled: false, isAdvance: false };
  return { label: 'Advance', amount: formatPaise(-pendingPaise), isSettled: false, isAdvance: true };
}

/** Returns percentage returned, clamped 0-100. */
export function returnedPercent(receivedPaise: number, returnedPaise: number): number {
  if (receivedPaise <= 0) return 0;
  return Math.min(100, Math.round((returnedPaise / receivedPaise) * 100));
}

/** Today as YYYY-MM-DD (local time). */
export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

/** Format YYYY-MM-DD -> "26 Oct 2026". Tolerates other date strings instead of showing "undefined NaN". */
export function formatDate(iso: string): string {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (m) return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Date object -> YYYY-MM-DD in local time. */
export function dateToISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** YYYY-MM-DD -> Date at local midnight. */
export function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** The date n days before today, as YYYY-MM-DD. */
export function daysAgoISO(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return dateToISO(d);
}

/** Initials from a name (up to 2 chars). */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
