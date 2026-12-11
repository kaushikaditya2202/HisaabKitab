// HisaabKitab – API client (section 5.3 of CLAUDE.md)
// This is the ONLY file that calls fetch. All screens import from here.

import Constants from 'expo-constants';

const API_URL: string = Constants.expoConfig?.extra?.apiUrl ?? '';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface User {
  id:    string;
  name:  string;
  phone: string;
  email: string | null;
}

export interface Lender {
  id:           string;
  name:         string;
  contact:      string | null;
  received_paise: number;
  returned_paise: number;
  pending_paise:  number;
  last_entry:   { type: 'received' | 'returned'; amount_paise: number; entry_date: string } | null;
}

export interface Entry {
  id:           string;
  type:         'received' | 'returned';
  amount_paise: number;
  entry_date:   string;
  remarks:      string | null;
  created_at:   string;
}

export interface Totals {
  received_paise: number;
  returned_paise: number;
  pending_paise:  number;
}

export interface ApiError {
  code:    string;
  message: string;
}

// ─── Error class ──────────────────────────────────────────────────────────────

export class HKApiError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = 'HKApiError';
  }
}

// ─── Core fetch helper ───────────────────────────────────────────────────────

async function call<T>(body: Record<string, unknown>): Promise<T> {
  if (!API_URL) throw new HKApiError('SERVER_ERROR', 'API URL is not configured.');

  let res: Response;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      // Apps Script requires Content-Type: text/plain to avoid CORS preflight issues.
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(body),
    });
  } catch (e: unknown) {
    throw new HKApiError('SERVER_ERROR', 'Network error. Check your connection.');
  }

  let json: { ok: boolean; data?: T; error?: ApiError };
  try {
    json = await res.json();
  } catch {
    throw new HKApiError('SERVER_ERROR', 'Invalid response from server.');
  }

  if (!json.ok) {
    const code = json.error?.code ?? 'SERVER_ERROR';
    const msg  = json.error?.message ?? 'Something went wrong.';
    throw new HKApiError(code, msg);
  }

  return json.data as T;
}

// ─── Actions ─────────────────────────────────────────────────────────────────

export async function login(phone: string, password: string): Promise<{ token: string; user: User }> {
  return call({ action: 'login', phone, password });
}

export async function me(token: string): Promise<{ user: User; totals: Totals; lender_count: number }> {
  return call({ action: 'me', token });
}

export async function listLenders(token: string): Promise<Lender[]> {
  return call({ action: 'listLenders', token });
}

export async function addLender(token: string, name: string, contact?: string): Promise<Lender> {
  return call({ action: 'addLender', token, name, ...(contact ? { contact } : {}) });
}

export async function listEntries(token: string, lender_id: string): Promise<{ lender: Pick<Lender,'id'|'name'|'contact'>; totals: Totals; entries: Entry[] }> {
  return call({ action: 'listEntries', token, lender_id });
}

export async function addEntry(
  token:        string,
  lender_id:    string,
  type:         'received' | 'returned',
  amount_paise: number,
  entry_date:   string,
  remarks?:     string,
): Promise<Entry> {
  return call({ action: 'addEntry', token, lender_id, type, amount_paise, entry_date, ...(remarks ? { remarks } : {}) });
}
