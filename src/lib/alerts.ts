import type { HealthAlert, RiskLevel } from './supabase';

// Configurable thresholds based on WHO / Indian guidelines for community health workers.
// These are screening thresholds, NOT diagnostic criteria.
export interface Thresholds {
  highSystolic: number; // >= triggers high BP
  highDiastolic: number;
  severeSystolic: number; // >= triggers severe / urgent
  severeDiastolic: number;
  lowSystolic: number; // <= triggers low BP
  childFeverAge: number; // age <= this AND fever symptoms
  pregnancyHighWeeks: number; // weeks >= this flags advanced pregnancy
}

export const DEFAULT_THRESHOLDS: Thresholds = {
  highSystolic: 140,
  highDiastolic: 90,
  severeSystolic: 160,
  severeDiastolic: 110,
  lowSystolic: 90,
  childFeverAge: 5,
  pregnancyHighWeeks: 36,
};

interface PatientData {
  age: number | null;
  pregnancy_status: 'pregnant' | 'not_pregnant' | 'postpartum' | 'unknown';
  pregnancy_duration_weeks: number | null;
  bp_systolic: number | null;
  bp_diastolic: number | null;
  symptoms: string | null;
}

const HIGH_RISK_SYMPTOMS = [
  'severe headache',
  'blurred vision',
  'bleeding',
  'convulsion',
  'seizure',
  'unconscious',
  'no movement',
  'severe pain',
  'high fever',
  'difficulty breathing',
  'chest pain',
];

const MODERATE_RISK_SYMPTOMS = [
  'fever',
  'swelling',
  'nausea',
  'vomiting',
  'dizziness',
  'weakness',
  'not eating',
  'cough',
  'back pain',
  'rash',
];

export function evaluateAlerts(data: PatientData, thresholds: Thresholds = DEFAULT_THRESHOLDS): {
  alerts: HealthAlert[];
  risk: RiskLevel;
} {
  const alerts: HealthAlert[] = [];
  const s = (data.symptoms ?? '').toLowerCase();

  // Blood pressure checks
  if (data.bp_systolic && data.bp_diastolic) {
    const sys = data.bp_systolic;
    const dia = data.bp_diastolic;
    if (data.pregnancy_status === 'pregnant') {
      if (sys >= thresholds.highSystolic || dia >= thresholds.highDiastolic) {
        alerts.push({
          type: 'high_bp_pregnancy',
          severity: 'high',
          message: `High blood pressure (${sys}/${dia}) detected during pregnancy. Risk of pre-eclampsia. Please arrange urgent medical evaluation.`,
        });
      }
    } else {
      if (sys >= thresholds.severeSystolic || dia >= thresholds.severeDiastolic) {
        alerts.push({
          type: 'severe_bp',
          severity: 'high',
          message: `Very high blood pressure (${sys}/${dia}). Risk of hypertensive crisis. Refer to hospital immediately.`,
        });
      } else if (sys >= thresholds.highSystolic || dia >= thresholds.highDiastolic) {
        alerts.push({
          type: 'high_bp',
          severity: 'moderate',
          message: `Elevated blood pressure (${sys}/${dia}). Advise follow-up at PHC and lifestyle review.`,
        });
      }
    }
    if (sys <= thresholds.lowSystolic) {
      alerts.push({
        type: 'low_bp',
        severity: 'moderate',
        message: `Low blood pressure (${sys}/${dia}). Check for dehydration or other causes.`,
      });
    }
  }

  // Pregnancy duration checks
  if (data.pregnancy_status === 'pregnant' && data.pregnancy_duration_weeks != null) {
    if (data.pregnancy_duration_weeks >= thresholds.pregnancyHighWeeks) {
      alerts.push({
        type: 'advanced_pregnancy',
        severity: 'moderate',
        message: `Advanced pregnancy (${data.pregnancy_duration_weeks} weeks). Ensure birth plan and facility readiness are in place.`,
      });
    }
  }

  // Symptom-based checks
  const hasHigh = HIGH_RISK_SYMPTOMS.some((sym) => s.includes(sym));
  const hasModerate = MODERATE_RISK_SYMPTOMS.some((sym) => s.includes(sym));

  if (data.pregnancy_status === 'postpartum' && s.includes('bleeding')) {
    alerts.push({
      type: 'postpartum_bleeding',
      severity: 'high',
      message: 'Postpartum bleeding reported. This is a medical emergency. Arrange immediate referral.',
    });
  } else if (hasHigh) {
    const matched = HIGH_RISK_SYMPTOMS.find((sym) => s.includes(sym));
    alerts.push({
      type: 'dangerous_symptom',
      severity: 'high',
      message: `Warning sign detected: "${matched}". This may require urgent medical attention. Please refer for evaluation.`,
    });
  }

  if (data.age != null && data.age <= thresholds.childFeverAge && s.includes('fever')) {
    alerts.push({
      type: 'child_fever',
      severity: 'moderate',
      message: `Child with fever. Monitor temperature and refer to PHC if not improving within 48 hours.`,
    });
  } else if (hasModerate && !hasHigh) {
    const matched = MODERATE_RISK_SYMPTOMS.find((sym) => s.includes(sym));
    alerts.push({
      type: 'moderate_symptom',
      severity: 'moderate',
      message: `Symptom noted: "${matched}". Monitor and advise follow-up if it persists.`,
    });
  }

  const risk: RiskLevel = alerts.some((a) => a.severity === 'high')
    ? 'high'
    : alerts.some((a) => a.severity === 'moderate')
      ? 'moderate'
      : 'low';

  return { alerts, risk };
}
