import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: false },
});

export type RiskLevel = 'high' | 'moderate' | 'low';

export interface HealthAlert {
  type: string;
  severity: 'high' | 'moderate';
  message: string;
}

export interface Patient {
  id: string;
  name: string;
  age: number | null;
  pregnancy_status: 'pregnant' | 'not_pregnant' | 'postpartum' | 'unknown';
  pregnancy_duration_weeks: number | null;
  bp_systolic: number | null;
  bp_diastolic: number | null;
  symptoms: string | null;
  risk_level: RiskLevel;
  alerts: HealthAlert[];
  language: string;
  raw_transcript: string | null;
  status: 'confirmed' | 'pending';
  visit_date: string;
  created_at: string;
}

export interface PatientInput {
  name: string;
  age: number | null;
  pregnancy_status: Patient['pregnancy_status'];
  pregnancy_duration_weeks: number | null;
  bp_systolic: number | null;
  bp_diastolic: number | null;
  symptoms: string | null;
  risk_level: RiskLevel;
  alerts: HealthAlert[];
  language: string;
  raw_transcript: string | null;
  status: 'confirmed' | 'pending';
}
