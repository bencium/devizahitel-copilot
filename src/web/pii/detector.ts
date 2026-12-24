import type { PiiCategory, PiiEntity, PiiVault } from '../types';

interface DetectorRule {
  category: PiiCategory;
  regex: RegExp;
  /** Which capture group holds the sensitive value (0 = full match) */
  groupIndex?: number;
  /** Optional guard to reject false positives */
  validate?: (value: string, fullMatch: string, contextBefore: string) => boolean;
}

const HU_UPPER = 'A-ZÁÉÍÓÖŐÚÜŰ';
const HU_LOWER = 'a-záéíóöőúüű';
const HU_WORD = `[${HU_UPPER}][${HU_LOWER}]+(?:[- ][${HU_UPPER}][${HU_LOWER}]+){1,3}`;

const BANK_AND_INSTITUTION_WORDS = [
  'bank',
  'nyrt',
  'zrt',
  'kft',
  'bt',
  'lízing',
  'lizing',
  'faktoring',
  'faktor',
  'hitel',
  'kölcsön',
  'kolcson',
  'szerződés',
  'szerzodes',
  'budapest',
  'magyar',
  'nemzeti',
  'bíróság',
  'birosag',
  'törvényszék',
  'torvenyszek',
  'követeléskezelő',
  'koveteleskezelo',
  'pénzügyi',
  'penzugyi',
];

function looksLikeInstitution(val: string): boolean {
  const lower = val.toLowerCase();
  return BANK_AND_INSTITUTION_WORDS.some((w) => lower.includes(w));
}

const RULES: DetectorRule[] = [
  // Mother's maiden name (anyja neve / anyja leánykori neve)
  {
    category: 'MOTHERS_NAME',
    regex: new RegExp(
      `(?:anyja(?:\\s+(?:leánykori|születési))?\\s+neve)\\s*[:\\-]?\\s*(${HU_WORD})`,
      'gi'
    ),
    groupIndex: 1,
    validate: (v) => !looksLikeInstitution(v),
  },
  // Birth place & date (születési hely, idő / született)
  {
    category: 'BIRTH_INFO',
    regex:
      /(?:születési\s+(?:hely(?:e)?(?:\s*[,és]+\s*id[őo](?:pontja)?)?|ideje|dátuma)|született)\s*[:\-]?\s*([A-ZÁÉÍÓÖŐÚÜŰa-záéíóöőúüű0-9.,\-\s]{6,48}?)(?=\n|;|,?\s*(?:anyja|lakcím|személyi|adó|TAJ)|$)/gi,
    groupIndex: 1,
    validate: (v) => /\d{4}/.test(v) || v.trim().length >= 5,
  },
  // Labeled personal names (Adós:, Adóstárs:, Kezességvállaló:, Készfizető kezes:, Ügyfél neve:, Képviseli:, Szerződő fél:)
  {
    category: 'NAME',
    regex: new RegExp(
      `(?:adóstárs|adós|kezességvállaló|készfizető\\s+kezes|zálogkötelezett|ügyfél\\s+neve|kérelmező\\s+neve|képviseli|szerződő\\s+fél|kötelezett|örökös)\\s*[:\\-]\\s*(?:dr\\.?\\s+)?(${HU_WORD})`,
      'gi'
    ),
    groupIndex: 1,
    validate: (v) => !looksLikeInstitution(v) && v.trim().split(/\s+/).length >= 2,
  },
  // Hungarian Address Card (lakcímkártya) when labeled
  {
    category: 'ADDRESS_CARD',
    regex: /(?:lakcímkártya(?:\s+száma)?|lakcímigazolvány(?:\s+száma)?)\s*[:\-]?\s*(\d{6}[A-Z]{2})\b/gi,
    groupIndex: 1,
  },
  // Hungarian Personal ID card (személyi igazolvány: 6 digits + 2 uppercase letters)
  // and 11-digit Hungarian personal identification number (személyi azonosító jel: [1-8]YYMMDDXXXX)
  {
    category: 'PERSONAL_ID',
    regex: /\b(\d{6}[A-Z]{2})\b/g,
    groupIndex: 1,
  },
  {
    category: 'PERSONAL_ID',
    regex: /(?:személyi\s+(?:azonosító|szonosító)\s+jel(?:e)?\s*[:\-."';\s]{0,20})?\b([1-8]\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{4})\b/gi,
    groupIndex: 1,
  },
  // Hungarian TAJ number (9 digits in 3-3-3 groups, labeled or standalone with separators)
  {
    category: 'TAJ',
    regex: /(?:TAJ(?:\s*szám(?:a)?)?\s*[:\-]?\s*)?(\b\d{3}[\s-]\d{3}[\s-]\d{3}\b)/gi,
    groupIndex: 1,
    validate: (v, fullMatch) => {
      const digits = v.replace(/\D/g, '');
      if (digits.length !== 9) return false;
      // Avoid matching dates or amounts like "100 000 000"
      if (/^000|000$/.test(digits)) return false;
      // If explicitly labeled TAJ, accept; otherwise require TAJ checksum (mod 10)
      if (/taj/i.test(fullMatch)) return true;
      let sum = 0;
      for (let i = 0; i < 8; i++) {
        sum += Number(digits[i]) * (i % 2 === 0 ? 3 : 7);
      }
      return sum % 10 === Number(digits[8]);
    },
  },
  // Hungarian Personal Tax ID (adóazonosító jel: 10 digits starting with 8; distinct from corporate adószám XXXXXXXX-X-XX)
  {
    category: 'TAX_ID',
    regex: /(?:adóazonosító(?:\s+jel(?:e)?)?\s*[:\-]?\s*)?\b(8\d{9})\b(?!-\d-\d{2})/gi,
    groupIndex: 1,
    validate: (_v, _full, before) => {
      // Ensure not preceded by corporate adószám marker
      return !/cégjegyzék|adószám\s*[:\-]?\s*$/i.test(before.slice(-30));
    },
  },
  // Email address
  {
    category: 'EMAIL',
    regex: /\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g,
    groupIndex: 1,
  },
  // Hungarian phone numbers (+36 / 06)
  {
    category: 'PHONE',
    regex: /(?:\+36|06)[\s\-/]?(?:20|30|31|50|70|1|[2-9]\d)[\s\-/]?\d{3}[\s\-/]?\d{3,4}\b/g,
    groupIndex: 0,
  },
  // IBAN (HU + 26 chars with optional spaces) & Hungarian 2x8 or 3x8 bank account numbers
  {
    category: 'BANK_ACCOUNT',
    regex: /\b(HU\d{2}(?:\s?[0-9A-Z]{4}){6}|(?:\d{8}-\d{8}(?:-\d{8})?))\b/g,
    groupIndex: 1,
  },
  // Hungarian street address (4-digit postal code + city + street type)
  {
    category: 'ADDRESS',
    regex:
      /\b([1-9]\d{3}\s+[A-ZÁÉÍÓÖŐÚÜŰ][a-záéíóöőúüű\-]+(?:\s+[A-ZÁÉÍÓÖŐÚÜŰ][a-záéíóöőúüű\-]+)?,?\s+[A-ZÁÉÍÓÖŐÚÜŰ][a-záéíóöőúüű0-9.\-\s]{2,40}?\s+(?:utca|u\.|út|útja|tér|körút|krt\.|köz|sétány|fasor|dűlő)\s+\d+[A-Za-z0-9/\-.\s]{0,14})/gi,
    groupIndex: 1,
    validate: (v) => {
      // Do not redact public official addresses of MNB/PBT
      if (/Krisztina\s+krt\.\s*6/i.test(v)) return false;
      return true;
    },
  },
  // Contract / loan reference number (explicitly labeled)
  {
    category: 'CONTRACT_NO',
    regex:
      /(?:hitelazonosító\s*szám|szerződésszám|szerződés\s+száma|ügyletszám|hitelszámla\s*szám|kölcsönszerződés\s+száma)\s*[:\-]?\s*([A-Z0-9][A-Z0-9/\-]{4,24})/gi,
    groupIndex: 1,
  },
];

const PLACEHOLDER_PREFIX: Record<PiiCategory, string> = {
  NAME: 'BORROWER',
  MOTHERS_NAME: 'MOTHERS_NAME',
  BIRTH_INFO: 'BIRTH_INFO',
  PERSONAL_ID: 'PERSONAL_ID',
  ADDRESS_CARD: 'ADDRESS_CARD',
  TAJ: 'TAJ',
  TAX_ID: 'TAX_ID',
  PHONE: 'PHONE',
  EMAIL: 'EMAIL',
  BANK_ACCOUNT: 'ACCOUNT',
  ADDRESS: 'ADDRESS',
  CONTRACT_NO: 'CONTRACT',
  CUSTOM: 'REDACTED',
};

export function createEmptyVault(): PiiVault {
  return {
    placeholderToOriginal: {},
    originalToPlaceholder: {},
  };
}

function getOrAssignPlaceholder(
  vault: PiiVault,
  category: PiiCategory,
  original: string
): string {
  const key = original.trim();
  if (vault.originalToPlaceholder[key]) {
    return vault.originalToPlaceholder[key];
  }
  const prefix = PLACEHOLDER_PREFIX[category];
  let idx = 1;
  while (vault.placeholderToOriginal[`[${prefix}_${idx}]`]) {
    idx++;
  }
  const placeholder = `[${prefix}_${idx}]`;
  vault.originalToPlaceholder[key] = placeholder;
  vault.placeholderToOriginal[placeholder] = key;
  return placeholder;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function detectHungarianPii(
  text: string,
  customTerms: string[] = [],
  existingVault?: PiiVault
): { entities: PiiEntity[]; vault: PiiVault } {
  const vault: PiiVault = existingVault
    ? {
        placeholderToOriginal: { ...existingVault.placeholderToOriginal },
        originalToPlaceholder: { ...existingVault.originalToPlaceholder },
      }
    : createEmptyVault();

  const rawMatches: Array<{
    category: PiiCategory;
    original: string;
    start: number;
    end: number;
  }> = [];

  for (const rule of RULES) {
    rule.regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.regex.exec(text)) !== null) {
      const groupIdx = rule.groupIndex ?? 0;
      const val = (m[groupIdx] ?? '').trim();
      if (!val) continue;
      const before = text.slice(Math.max(0, m.index - 40), m.index);
      if (rule.validate && !rule.validate(val, m[0], before)) continue;

      const offsetInMatch = m[0].indexOf(val);
      const start = m.index + Math.max(0, offsetInMatch);
      const end = start + val.length;
      rawMatches.push({ category: rule.category, original: val, start, end });
    }
  }

  // Custom user-entered words/names (mask every occurrence across all documents)
  for (const rawTerm of customTerms) {
    const term = rawTerm.trim();
    if (term.length < 2) continue;
    const re = new RegExp(escapeRegExp(term), 'gi');
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      rawMatches.push({
        category: 'CUSTOM',
        original: m[0],
        start: m.index,
        end: m.index + m[0].length,
      });
    }
  }

  // Sort by start offset, prefer longer/more-specific matches on overlap (ADDRESS_CARD beats PERSONAL_ID)
  const priority: Record<PiiCategory, number> = {
    CUSTOM: 100,
    MOTHERS_NAME: 95,
    ADDRESS_CARD: 90,
    BIRTH_INFO: 85,
    NAME: 80,
    ADDRESS: 75,
    BANK_ACCOUNT: 70,
    EMAIL: 68,
    PHONE: 65,
    TAJ: 60,
    TAX_ID: 58,
    PERSONAL_ID: 55,
    CONTRACT_NO: 50,
  };

  rawMatches.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    if (priority[b.category] !== priority[a.category]) {
      return priority[b.category] - priority[a.category];
    }
    return b.end - a.end;
  });

  const nonOverlapping: PiiEntity[] = [];
  let lastEnd = -1;
  for (const match of rawMatches) {
    if (match.start < lastEnd) continue;
    const placeholder = getOrAssignPlaceholder(vault, match.category, match.original);
    nonOverlapping.push({
      id: `pii-${match.start}-${match.end}`,
      category: match.category,
      original: match.original,
      placeholder,
      start: match.start,
      end: match.end,
      redacted: true,
    });
    lastEnd = match.end;
  }

  return { entities: nonOverlapping, vault };
}

export function applyRedactions(text: string, entities: PiiEntity[]): string {
  if (entities.length === 0) return text;
  const active = entities.filter((e) => e.redacted).sort((a, b) => a.start - b.start);
  if (active.length === 0) return text;

  let out = '';
  let cursor = 0;
  for (const entity of active) {
    if (entity.start < cursor) continue;
    out += text.slice(cursor, entity.start) + entity.placeholder;
    cursor = entity.end;
  }
  out += text.slice(cursor);
  return out;
}

/**
 * Local-only de-anonymization using the session vault before downloading a document.
 */
export function deAnonymizeText(text: string, vault: PiiVault): string {
  let result = text;
  for (const [placeholder, original] of Object.entries(vault.placeholderToOriginal)) {
    result = result.split(placeholder).join(original);
  }
  return result;
}

export interface PiiSegment {
  text: string;
  entity?: PiiEntity;
}

/**
 * Split text into plain and highlighted PII segments for visual inline review.
 */
export function buildHighlightedSegments(text: string, entities: PiiEntity[]): PiiSegment[] {
  if (entities.length === 0) return [{ text }];
  const sorted = [...entities].sort((a, b) => a.start - b.start);
  const segments: PiiSegment[] = [];
  let cursor = 0;
  for (const e of sorted) {
    if (e.start < cursor) continue;
    if (e.start > cursor) {
      segments.push({ text: text.slice(cursor, e.start) });
    }
    segments.push({ text: e.redacted ? e.placeholder : e.original, entity: e });
    cursor = e.end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) });
  }
  return segments;
}

export const PII_CATEGORY_LABELS: Record<PiiCategory, { hu: string; en: string; colorClass: string }> = {
  NAME: { hu: 'Név', en: 'Name', colorClass: 'bg-amber-100 text-amber-900' },
  MOTHERS_NAME: { hu: 'Anyja neve', en: 'Mother’s name', colorClass: 'bg-orange-100 text-orange-900' },
  BIRTH_INFO: { hu: 'Születési adat', en: 'Birth info', colorClass: 'bg-rose-100 text-rose-900' },
  PERSONAL_ID: { hu: 'Személyi ig.', en: 'ID card', colorClass: 'bg-red-100 text-red-900' },
  ADDRESS_CARD: { hu: 'Lakcímkártya', en: 'Address card', colorClass: 'bg-red-100 text-red-900' },
  TAJ: { hu: 'TAJ szám', en: 'TAJ (health ID)', colorClass: 'bg-purple-100 text-purple-900' },
  TAX_ID: { hu: 'Adóazonosító', en: 'Personal tax ID', colorClass: 'bg-indigo-100 text-indigo-900' },
  PHONE: { hu: 'Telefon', en: 'Phone', colorClass: 'bg-sky-100 text-sky-900' },
  EMAIL: { hu: 'E-mail', en: 'Email', colorClass: 'bg-cyan-100 text-cyan-900' },
  BANK_ACCOUNT: { hu: 'Bankszámla', en: 'Bank account', colorClass: 'bg-teal-100 text-teal-900' },
  ADDRESS: { hu: 'Lakcím', en: 'Address', colorClass: 'bg-emerald-100 text-emerald-900' },
  CONTRACT_NO: { hu: 'Szerződésszám', en: 'Contract no.', colorClass: 'bg-slate-200 text-slate-900' },
  CUSTOM: { hu: 'Egyéni elrejtés', en: 'Custom mask', colorClass: 'bg-fuchsia-100 text-fuchsia-900' },
};
