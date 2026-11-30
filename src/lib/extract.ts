// Extracts structured patient information from free-text speech transcripts.
// Handles mixed English/regional-language input with English medical terms.

interface ExtractedPatient {
  name: string;
  age: number | null;
  pregnancy_status: 'pregnant' | 'not_pregnant' | 'postpartum' | 'unknown';
  pregnancy_duration_weeks: number | null;
  bp_systolic: number | null;
  bp_diastolic: number | null;
  symptoms: string;
  bpUnclear: boolean;
}

const MONTH_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
  seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};

const PREGNANCY_WORDS = [
  'pregnant', 'pregnancy', 'garbhavati', 'garbha',
  'गर्भवती', 'गर्भ', 'గర్భవతి', 'గర్భం', 'गर्भवती', 'गर्भवती',
];

const POSTPARTUM_WORDS = [
  'postpartum', 'after delivery', 'after birth', 'delivered', 'delivery',
  'प्रसूति', 'बाळंतपण', 'ప్రసవం', 'delivery అయింది',
];

const NOT_PREGNANT_WORDS = ['not pregnant', 'not pregnant', 'गर्भवती नाही', 'గర్భవతి కాదు'];

function wordToNumber(word: string): number | null {
  const n = parseInt(word, 10);
  if (!isNaN(n)) return n;
  return MONTH_WORDS[word.toLowerCase()] ?? null;
}

export function extractPatientInfo(transcript: string): ExtractedPatient {
  const text = transcript.trim();
  const lower = text.toLowerCase();

  // --- Name extraction: "name is X", "X age", "named X", or first capitalized word ---
  let name = '';
  const namePatterns = [
    /(?:my name is|name is|naam|naam hai|peru|hesaru)\s+([A-Za-z]+)/i,
    /(?:named|named as)\s+([A-Za-z]+)/i,
    /^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s*,?\s*(?:age|umar|vayassu|umra)/i,
  ];
  for (const pattern of namePatterns) {
    const m = text.match(pattern);
    if (m) {
      name = m[1].trim();
      break;
    }
  }
  if (!name) {
    // Try first standalone capitalized word before a comma or "age"
    const firstWord = text.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
    if (firstWord) name = firstWord[1].trim();
  }
  name = name || 'Unknown';

  // --- Age extraction ---
  let age: number | null = null;
  const ageMatch =
    lower.match(/age\s*(?:is\s*)?(\d+)/) ||
    lower.match(/(\d+)\s*(?:years|year|saal|varsh|vaarsh)\s*(?:old)?/) ||
    lower.match(/(?:umar|umra|vayassu|vayas)\s*(\d+)/);
  if (ageMatch) {
    age = parseInt(ageMatch[1], 10);
  } else {
    // "26," pattern near start
    const numAfterName = text.match(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\s,]+(\\d{1,3})', 'i'));
    if (numAfterName) age = parseInt(numAfterName[1], 10);
  }

  // --- Pregnancy status ---
  let pregnancy_status: ExtractedPatient['pregnancy_status'] = 'unknown';
  if (NOT_PREGNANT_WORDS.some((w) => lower.includes(w))) {
    pregnancy_status = 'not_pregnant';
  } else if (POSTPARTUM_WORDS.some((w) => lower.includes(w))) {
    pregnancy_status = 'postpartum';
  } else if (PREGNANCY_WORDS.some((w) => lower.includes(w))) {
    pregnancy_status = 'pregnant';
  }

  // --- Pregnancy duration ---
  let pregnancy_duration_weeks: number | null = null;
  const weeksMatch = lower.match(/(\d+)\s*(?:weeks|week)/);
  if (weeksMatch) {
    pregnancy_duration_weeks = parseInt(weeksMatch[1], 10);
  } else {
    const monthsMatch = lower.match(/(\d+)\s*(?:months|month)\s*(?:pregnant)?/);
    if (monthsMatch) {
      pregnancy_duration_weeks = parseInt(monthsMatch[1], 10) * 4;
    } else {
      const monthWordMatch = lower.match(/(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(?:months|month)\s*(?:pregnant)?/);
      if (monthWordMatch) {
        const n = wordToNumber(monthWordMatch[1]);
        if (n) pregnancy_duration_weeks = n * 4;
      }
    }
    if (lower.includes('seven months') || lower.includes('7 months')) pregnancy_duration_weeks = 28;
    if (lower.includes('eight months') || lower.includes('8 months')) pregnancy_duration_weeks = 32;
    if (lower.includes('nine months') || lower.includes('9 months')) pregnancy_duration_weeks = 36;
    if (lower.includes('six months') || lower.includes('6 months')) pregnancy_duration_weeks = 24;
    if (lower.includes('five months') || lower.includes('5 months')) pregnancy_duration_weeks = 20;
  }

  // --- Blood pressure ---
  let bp_systolic: number | null = null;
  let bp_diastolic: number | null = null;
  let bpUnclear = false;

  // "BP 145 over 95" / "145/95" / "145 by 95" / "blood pressure 140 90"
  const bpPatterns = [
    /(?:bp|blood pressure|b\.p\.?)\s*(?:is\s*)?(\d{2,3})\s*(?:over|by|slash|\/|\s)\s*(\d{2,3})/i,
    /(\d{2,3})\s*\/\s*(\d{2,3})/,
    /(\d{2,3})\s*(?:over|by)\s*(\d{2,3})/i,
  ];
  for (const p of bpPatterns) {
    const m = lower.match(p);
    if (m) {
      const sys = parseInt(m[1], 10);
      const dia = parseInt(m[2], 10);
      // Sanity check: systolic 80-250, diastolic 40-150
      if (sys >= 80 && sys <= 250 && dia >= 40 && dia <= 150) {
        bp_systolic = sys;
        bp_diastolic = dia;
        break;
      }
    }
  }

  // Detect partial / unclear BP (e.g., "BP 145" without diastolic)
  if (bp_systolic === null) {
    const partialBp = lower.match(/(?:bp|blood pressure|b\.p\.?)\s*(?:is\s*)?(\d{2,3})(?!\s*(?:over|by|slash|\/|\s\d{2,3}))/i);
    if (partialBp) {
      const sys = parseInt(partialBp[1], 10);
      if (sys >= 80 && sys <= 250) {
        bp_systolic = sys;
        bpUnclear = true;
      }
    }
  }

  // --- Symptoms ---
  let symptoms = '';
  // Remove the structured parts, keep the rest as symptoms
  let cleaned = text;
  // Cut after key markers — take everything after the last structural keyword
  const symptomMarkers = ['symptoms', 'complaints', 'problem', 'problems', 'लक्षण', 'లక్షణాలు'];
  for (const marker of symptomMarkers) {
    const idx = lower.indexOf(marker);
    if (idx !== -1) {
      cleaned = text.slice(idx + marker.length).trim();
      break;
    }
  }
  // If no marker, strip known structural phrases
  if (symptoms === '' && cleaned === text) {
    cleaned = text
      .replace(/(?:my name is|name is|named|naam|naam hai|peru|hesaru)\s+[A-Za-z]+/i, '')
      .replace(/\bage\s*(?:is\s*)?\d+/gi, '')
      .replace(/\d+\s*(?:years|year|saal|varsh)/gi, '')
      .replace(/\d+\s*(?:months|month)\s*(?:pregnant)?/gi, '')
      .replace(/\d+\s*(?:weeks|week)/gi, '')
      .replace(/(?:bp|blood pressure|b\.p\.?)\s*(?:is\s*)?\d+\s*(?:over|by|slash|\/)?\s*\d*/gi, '')
      .replace(/(?:pregnant|pregnancy|postpartum|not pregnant|garbhavati|garbha|garbhini)/gi, '')
      .replace(/[,.\s]+/g, ' ')
      .trim();
  }
  // Clean up leading connectors
  symptoms = cleaned.replace(/^(?:and|or|with|having|then|also|aur|మరియు|मध्ये|आणि|है|hai)\s+/i, '').trim();
  if (symptoms.length < 2) symptoms = '';

  return {
    name: name || 'Unknown',
    age,
    pregnancy_status,
    pregnancy_duration_weeks,
    bp_systolic,
    bp_diastolic,
    symptoms,
    bpUnclear,
  };
}

// Build a readable summary for text-to-speech readback
export function buildSummary(p: ExtractedPatient, lang: string): string {
  const parts: string[] = [];
  parts.push(`Patient name: ${p.name}.`);
  if (p.age) parts.push(`Age: ${p.age} years.`);
  if (p.pregnancy_status === 'pregnant') {
    parts.push('Pregnant.');
    if (p.pregnancy_duration_weeks) parts.push(`${p.pregnancy_duration_weeks} weeks.`);
  } else if (p.pregnancy_status === 'postpartum') {
    parts.push('Postpartum.');
  }
  if (p.bp_systolic && p.bp_diastolic) {
    parts.push(`Blood pressure: ${p.bp_systolic} over ${p.bp_diastolic}.`);
  }
  if (p.symptoms) parts.push(`Symptoms: ${p.symptoms}.`);
  void lang;
  return parts.join(' ');
}
