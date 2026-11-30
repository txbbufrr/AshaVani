import type { Patient, PatientInput } from './supabase';
import { supabase } from './supabase';

const OFFLINE_KEY = 'ashavani_offline_records';
const PENDING_SYNC_KEY = 'ashavani_pending_sync';

// --- Offline / pending record storage (localStorage) ---

interface PendingRecord {
  tempId: string;
  input: PatientInput;
}

function getPending(): PendingRecord[] {
  try {
    const raw = localStorage.getItem(PENDING_SYNC_KEY);
    return raw ? (JSON.parse(raw) as PendingRecord[]) : [];
  } catch {
    return [];
  }
}

function setPending(records: PendingRecord[]) {
  try {
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(records));
  } catch {
    // ignore quota errors
  }
}

export function addPendingRecord(input: PatientInput) {
  const pending = getPending();
  pending.push({ tempId: crypto.randomUUID(), input });
  setPending(pending);
}

export function getPendingCount(): number {
  return getPending().length;
}

export async function syncPendingRecords(): Promise<{ synced: number; remaining: number }> {
  const pending = getPending();
  let synced = 0;
  const failed: PendingRecord[] = [];
  for (const rec of pending) {
    const { error } = await supabase.from('patients').insert(rec.input);
    if (error) {
      failed.push(rec);
    } else {
      synced++;
    }
  }
  setPending(failed);
  return { synced, remaining: failed.length };
}

// --- Offline cache of last fetched records (for no-internet viewing) ---

export function cacheRecords(records: Patient[]) {
  try {
    localStorage.setItem(OFFLINE_KEY, JSON.stringify(records));
  } catch {
    // ignore
  }
}

export function getCachedRecords(): Patient[] {
  try {
    const raw = localStorage.getItem(OFFLINE_KEY);
    return raw ? (JSON.parse(raw) as Patient[]) : [];
  } catch {
    return [];
  }
}

// --- Data access ---

export async function fetchPatients(): Promise<{ data: Patient[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('patients')
    .select('*')
    .order('visit_date', { ascending: false });
  if (error) {
    return { data: null, error: error.message };
  }
  cacheRecords(data as Patient[]);
  return { data: data as Patient[], error: null };
}

export async function createPatient(input: PatientInput): Promise<{ data: Patient | null; error: string | null }> {
  const { data, error } = await supabase.from('patients').insert(input).select().maybeSingle();
  if (error) return { data: null, error: error.message };
  return { data: data as Patient, error: null };
}

export async function updatePatient(id: string, input: Partial<PatientInput>): Promise<{ error: string | null }> {
  const { error } = await supabase.from('patients').update(input).eq('id', id);
  return { error: error?.message ?? null };
}

export async function deletePatient(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('patients').delete().eq('id', id);
  return { error: error?.message ?? null };
}

export function isOnline(): boolean {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}
