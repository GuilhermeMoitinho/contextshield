// Anonymization Engine - Pure logic, no UI dependencies
import type { AnonymizationResult, MaskMap, MaskEntry, CustomTerm } from './types';

// ─── Detector Patterns ─────────────────────────────────────────────────────

interface DetectorPattern {
  id: string;
  pattern: RegExp;
  prefix: string;
}

export const DETECTOR_PATTERNS: DetectorPattern[] = [
  // ── Credentials & Dev (highest priority — run first) ──
  {
    id: 'openai_key',
    pattern: /sk-[a-zA-Z0-9\-_]{20,}/g,
    prefix: 'OPENAI_KEY',
  },
  {
    id: 'aws_key',
    pattern: /AKIA[0-9A-Z]{16}/g,
    prefix: 'AWS_KEY',
  },
  {
    id: 'github_token',
    pattern: /ghp_[a-zA-Z0-9]{36}/g,
    prefix: 'GITHUB_TOKEN',
  },
  {
    id: 'jwt',
    pattern: /eyJ[a-zA-Z0-9\-_]+\.[a-zA-Z0-9\-_]+\.[a-zA-Z0-9\-_]*/g,
    prefix: 'JWT',
  },
  {
    id: 'connection_string',
    pattern:
      /(?:mongodb(?:\+srv)?|postgresql|postgres|mysql|sqlserver|mssql|redis|amqp):\/\/[^\s"'`<>]+/gi,
    prefix: 'CONN_STR',
  },
  {
    id: 'private_url',
    pattern:
      /https?:\/\/(?:localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})[^\s"'`<>]*/gi,
    prefix: 'PRIVATE_URL',
  },
  {
    id: 'generic_token',
    pattern:
      /(?:(?:api[_\-]?key|token|secret|password|passwd|pwd|authorization|auth|bearer)\s*[:=]\s*["']?)([a-zA-Z0-9\-_./+]{20,})["']?/gi,
    prefix: 'SECRET',
  },
  // ── Personal (run before network to claim 16-digit numbers before phone) ──
  {
    id: 'credit_card',
    // Must run before phone to avoid phone regex consuming the prefix
    pattern:
      /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13}|6(?:011|5[0-9]{2})[0-9]{12}|(?:2131|1800|35\d{3})\d{11})\b/g,
    prefix: 'CC',
  },
  {
    id: 'email',
    pattern: /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g,
    prefix: 'EMAIL',
  },
  {
    id: 'cpf',
    pattern: /\b\d{3}[.\-\s]?\d{3}[.\-\s]?\d{3}[.\-\s]?\d{2}\b/g,
    prefix: 'CPF',
  },
  {
    id: 'cnpj',
    pattern: /\b\d{2}[.\-\s]?\d{3}[.\-\s]?\d{3}[.\-\/\s]?\d{4}[.\-\s]?\d{2}\b/g,
    prefix: 'CNPJ',
  },
  {
    id: 'phone',
    pattern:
      /(?:\+?55\s?)?(?:\(?\d{2}\)?[\s\-]?)(?:9?\d{4}[\s\-]?\d{4}|\d{3,4}[\s\-]?\d{4})/g,
    prefix: 'PHONE',
  },
  // ── Network ──
  {
    id: 'ipv4',
    pattern:
      /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g,
    prefix: 'IPV4',
  },
  {
    id: 'ipv6',
    pattern:
      /\b(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}\b|\b(?:[0-9a-fA-F]{1,4}:){1,7}:\b|\b::(?:[0-9a-fA-F]{1,4}:){0,6}[0-9a-fA-F]{1,4}\b/g,
    prefix: 'IPV6',
  },
];

// ─── Placeholder Helpers ────────────────────────────────────────────────────

function makePlaceholder(prefix: string, index: number): string {
  return `{{${prefix}_${index}}}`;
}

// Guard: a string is itself a placeholder (avoid re-masking)
const PLACEHOLDER_RE = /\{\{[A-Z0-9_]+_\d+\}\}/g;

function escapeForPlaceholder(text: string): string {
  // Replace existing placeholders with a unique sentinel so they aren't touched
  return text;
}

// ─── Main Mask Function ────────────────────────────────────────────────────

export function maskText(
  input: string,
  enabledDetectors: Set<string>,
  customTerms: CustomTerm[],
  existingMap?: MaskMap,
): AnonymizationResult {
  // Build a fresh map or reuse
  const maskMap: MaskMap = existingMap ?? new Map();
  const detectedByType: Record<string, number> = {};

  // Build a reverse map: normalizedValue -> placeholder (for consistent masking)
  const reverseMap = new Map<string, string>();
  for (const [placeholder, entry] of maskMap.entries()) {
    reverseMap.set(entry.originalValue.toLowerCase(), placeholder);
  }

  // Counters per prefix
  const counters: Record<string, number> = {};
  for (const [, entry] of maskMap.entries()) {
    // Seed counters from existing map
    const m = entry.placeholder.match(/\{\{([A-Z0-9_]+)_(\d+)\}\}/);
    if (m) {
      const prefix = m[1];
      const idx = parseInt(m[2], 10);
      counters[prefix] = Math.max(counters[prefix] ?? 0, idx);
    }
  }

  // We collect all matches first, then replace in one pass (right-to-left)
  // to avoid index drift. We also skip regions that are already placeholders.

  interface MatchRecord {
    start: number;
    end: number;
    rawValue: string;
    detectorId: string;
    prefix: string;
  }

  const allMatches: MatchRecord[] = [];
  const placeholderSpans: Array<[number, number]> = [];

  // Find existing placeholder spans
  {
    let m;
    const re = /\{\{[A-Z0-9_]+_\d+\}\}/g;
    while ((m = re.exec(input)) !== null) {
      placeholderSpans.push([m.index, m.index + m[0].length]);
    }
  }

  function isInsidePlaceholder(start: number, end: number): boolean {
    return placeholderSpans.some(([ps, pe]) => start >= ps && end <= pe);
  }

  // Run each enabled detector
  const patternsToRun = DETECTOR_PATTERNS.filter((d) => enabledDetectors.has(d.id));

  for (const detector of patternsToRun) {
    const re = new RegExp(detector.pattern.source, detector.pattern.flags);
    let m: RegExpExecArray | null;
    while ((m = re.exec(input)) !== null) {
      // For generic_token detector, the actual secret is in group 1
      let rawValue = m[0];
      let start = m.index;
      let end = m.index + m[0].length;

      if (detector.id === 'generic_token' && m[1]) {
        // Only mask the captured secret group, not the whole match
        const groupStart = m.index + m[0].indexOf(m[1]);
        rawValue = m[1];
        start = groupStart;
        end = groupStart + m[1].length;
      }

      if (isInsidePlaceholder(start, end)) continue;
      if (rawValue.trim().length === 0) continue;

      allMatches.push({
        start,
        end,
        rawValue,
        detectorId: detector.id,
        prefix: detector.prefix,
      });
    }
  }

  // Custom terms
  for (const term of customTerms) {
    if (!term.value.trim()) continue;
    const escaped = term.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(escaped, 'gi');
    let m: RegExpExecArray | null;
    while ((m = re.exec(input)) !== null) {
      const start = m.index;
      const end = m.index + m[0].length;
      if (isInsidePlaceholder(start, end)) continue;
      allMatches.push({
        start,
        end,
        rawValue: m[0],
        detectorId: 'custom',
        prefix: 'CUSTOM',
      });
    }
  }

  // Sort by start position, deduplicate overlapping
  allMatches.sort((a, b) => a.start - b.start);
  const deduped: MatchRecord[] = [];
  let lastEnd = -1;
  for (const match of allMatches) {
    if (match.start >= lastEnd) {
      deduped.push(match);
      lastEnd = match.end;
    }
  }

  // Replace right-to-left
  let result = input;
  for (let i = deduped.length - 1; i >= 0; i--) {
    const match = deduped[i];

    // Check reverse map for consistency
    // For custom terms use case-insensitive key; for all others, exact match
    const lookupKey = match.detectorId === 'custom'
      ? match.rawValue.toLowerCase()
      : match.rawValue;
    let placeholder = reverseMap.get(lookupKey);
    if (!placeholder) {
      counters[match.prefix] = (counters[match.prefix] ?? 0) + 1;
      placeholder = makePlaceholder(match.prefix, counters[match.prefix]);
      reverseMap.set(lookupKey, placeholder);

      const entry: MaskEntry = {
        placeholder,
        originalValue: match.rawValue,
        detectorId: match.detectorId,
        revealed: false,
      };
      maskMap.set(placeholder, entry);
    }

    result = result.slice(0, match.start) + placeholder + result.slice(match.end);

    detectedByType[match.detectorId] = (detectedByType[match.detectorId] ?? 0) + 1;
  }

  return {
    maskedText: result,
    maskMap,
    detectedCount: deduped.length,
    detectedByType,
  };
}

// ─── Unmask Function ───────────────────────────────────────────────────────

export function unmaskText(maskedInput: string, maskMap: MaskMap): string {
  let result = maskedInput;
  // Sort placeholders by length descending to avoid partial replacement issues
  const entries = Array.from(maskMap.entries()).sort(
    (a, b) => b[0].length - a[0].length,
  );
  for (const [placeholder, entry] of entries) {
    // Replace ALL occurrences (global)
    result = result.split(placeholder).join(entry.originalValue);
  }
  return result;
}
