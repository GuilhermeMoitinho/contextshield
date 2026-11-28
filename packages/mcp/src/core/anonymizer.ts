// Anonymization engine — pure logic, no I/O, no network
import type { DetectorPattern, AnonymizeResult } from './types.js';
import { Vault } from './types.js';

// ─── Detector registry ────────────────────────────────────────────────────

export const DETECTORS: DetectorPattern[] = [
  // — Credentials & Dev —
  {
    id: 'openai_key',
    prefix: 'API_KEY',
    pattern: /sk-(?:proj-)?[a-zA-Z0-9\-_]{20,}/g,
  },
  {
    id: 'aws_key',
    prefix: 'AWS_KEY',
    pattern: /AKIA[0-9A-Z]{16}/g,
  },
  {
    id: 'github_token',
    prefix: 'GITHUB_TOKEN',
    pattern: /ghp_[a-zA-Z0-9]{36}/g,
  },
  {
    id: 'jwt',
    prefix: 'JWT',
    pattern: /eyJ[a-zA-Z0-9\-_]+\.[a-zA-Z0-9\-_]+\.[a-zA-Z0-9\-_]*/g,
  },
  {
    id: 'connection_string',
    prefix: 'CONN_STRING',
    pattern: /(?:mongodb(?:\+srv)?|postgresql|postgres|mysql|sqlserver|mssql|redis|amqp):\/\/[^\s"'`<>\r\n]+/gi,
  },
  {
    id: 'dotenv_secret',
    prefix: 'SECRET',
    // KEY=value where KEY contains SECRET, TOKEN, PASSWORD, KEY, AUTH, API
    pattern: /^(?:[A-Z][A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|KEY|AUTH|API)[A-Z0-9_]*)=(.+)$/gim,
    captureGroup: 1,
  },
  {
    id: 'generic_bearer',
    prefix: 'SECRET',
    pattern: /(?:(?:api[_-]?key|token|secret|password|passwd|pwd|authorization|auth|bearer)\s*[:=]\s*["']?)([a-zA-Z0-9\-_.+/]{20,})["']?/gi,
    captureGroup: 1,
  },
  // — Network —
  {
    id: 'private_url',
    prefix: 'PRIVATE_URL',
    pattern: /https?:\/\/(?:localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})[^\s"'`<>\r\n]*/gi,
  },
  {
    id: 'ipv4',
    prefix: 'IPV4',
    pattern: /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g,
  },
  {
    id: 'ipv6',
    prefix: 'IPV6',
    pattern: /\b(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}\b/g,
  },
  // — Personal (BR & global) —
  {
    id: 'email',
    prefix: 'EMAIL',
    pattern: /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g,
  },
  {
    id: 'cpf',
    prefix: 'CPF',
    pattern: /\b\d{3}[.\-\s]?\d{3}[.\-\s]?\d{3}[.\-\s]?\d{2}\b/g,
  },
  {
    id: 'cnpj',
    prefix: 'CNPJ',
    pattern: /\b\d{2}[.\-\s]?\d{3}[.\-\s]?\d{3}[.\-\/\s]?\d{4}[.\-\s]?\d{2}\b/g,
  },
];

// ─── Placeholder guard ────────────────────────────────────────────────────

function findPlaceholderSpans(text: string): Array<[number, number]> {
  const spans: Array<[number, number]> = [];
  const re = /\{\{[A-Z][A-Z0-9_]+_\d+\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    spans.push([m.index, m.index + m[0].length]);
  }
  return spans;
}

function isInsideSpan(start: number, end: number, spans: Array<[number, number]>): boolean {
  return spans.some(([s, e]) => start >= s && end <= e);
}

// ─── Main anonymize function ───────────────────────────────────────────────

interface MatchRecord {
  start: number;
  end: number;
  rawValue: string;
  detectorId: string;
  prefix: string;
}

export function anonymize(
  input: string,
  vault: Vault,
  enabledIds?: Set<string>,
): AnonymizeResult {
  if (!input) return { text: '', detectedCount: 0, byType: {} };

  const placeholderSpans = findPlaceholderSpans(input);
  const allMatches: MatchRecord[] = [];

  const detectors = enabledIds
    ? DETECTORS.filter((d) => enabledIds.has(d.id))
    : DETECTORS;

  for (const detector of detectors) {
    const re = new RegExp(detector.pattern.source, detector.pattern.flags);
    let m: RegExpExecArray | null;
    while ((m = re.exec(input)) !== null) {
      let rawValue: string;
      let start: number;
      let end: number;

      if (detector.captureGroup !== undefined && m[detector.captureGroup]) {
        // Only mask the captured group value
        rawValue = m[detector.captureGroup];
        const groupOffset = m[0].indexOf(rawValue);
        start = m.index + groupOffset;
        end = start + rawValue.length;
      } else {
        rawValue = m[0];
        start = m.index;
        end = m.index + m[0].length;
      }

      if (rawValue.trim().length === 0) continue;
      if (isInsideSpan(start, end, placeholderSpans)) continue;

      allMatches.push({
        start,
        end,
        rawValue,
        detectorId: detector.id,
        prefix: detector.prefix,
      });
    }
  }

  // Sort ascending, deduplicate overlapping (first-wins)
  allMatches.sort((a, b) => a.start - b.start);
  const deduped: MatchRecord[] = [];
  let lastEnd = -1;
  for (const m of allMatches) {
    if (m.start >= lastEnd) {
      deduped.push(m);
      lastEnd = m.end;
    }
  }

  // Replace right-to-left to preserve indices
  let result = input;
  const byType: Record<string, number> = {};

  for (let i = deduped.length - 1; i >= 0; i--) {
    const match = deduped[i];
    const placeholder = vault.allocatePlaceholder(
      match.prefix,
      match.rawValue,
      match.detectorId,
    );
    result = result.slice(0, match.start) + placeholder + result.slice(match.end);
    byType[match.detectorId] = (byType[match.detectorId] ?? 0) + 1;
  }

  return {
    text: result,
    detectedCount: deduped.length,
    byType,
  };
}
