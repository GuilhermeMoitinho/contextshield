// Context Compressor - Pure logic module
import type { CompressionOptions } from './types';

const BASE64_RE =
  /(?:[A-Za-z0-9+/]{60,}={0,2})/g;

const ISO_TIMESTAMP_RE =
  /\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/g;

const SYSLOG_TIMESTAMP_RE =
  /^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+/gm;

const UNIX_TIMESTAMP_RE = /\b1[5-9]\d{8,9}\b/g;

export function compressContext(input: string, opts: CompressionOptions): string {
  let text = input;

  // 1. Remove extra whitespace (trailing spaces per line)
  if (opts.removeExtraWhitespace) {
    text = text
      .split('\n')
      .map((line) => line.trimEnd())
      .join('\n');
    // Collapse 3+ consecutive blank lines into 1
    text = text.replace(/(\n\s*){3,}/g, '\n\n');
  }

  // 2. Remove duplicate consecutive lines
  if (opts.removeDuplicateLines) {
    const lines = text.split('\n');
    const deduped: string[] = [];
    let lastLine: string | undefined = undefined;
    for (const line of lines) {
      if (line !== lastLine) {
        deduped.push(line);
        lastLine = line;
      }
    }
    text = deduped.join('\n');
  }

  // 3. Truncate Base64 blobs
  if (opts.truncateBase64) {
    text = text.replace(BASE64_RE, '[BASE64_OMITTED]');
  }

  // 4. Remove timestamps
  if (opts.removeTimestamps) {
    text = text.replace(ISO_TIMESTAMP_RE, '[TS]');
    text = text.replace(SYSLOG_TIMESTAMP_RE, '');
    text = text.replace(UNIX_TIMESTAMP_RE, '[TS]');
    // Collapse multiple [TS] on the same line
    text = text.replace(/(\[TS\]\s*){2,}/g, '[TS] ');
  }

  // 5. Minify / clean JSON
  if (opts.minifyJson) {
    text = tryMinifyJson(text);
  }

  return text;
}

function tryMinifyJson(text: string): string {
  // Try to parse the entire text as JSON first
  try {
    const parsed = JSON.parse(text);
    return JSON.stringify(removeNullish(parsed));
  } catch {
    // Fall back: find JSON blocks inside the text and minify them
    return text.replace(
      /(\{[\s\S]*?\}|\[[\s\S]*?\])/g,
      (match) => {
        try {
          const parsed = JSON.parse(match);
          return JSON.stringify(removeNullish(parsed));
        } catch {
          return match;
        }
      },
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function removeNullish(obj: any): any {
  if (Array.isArray(obj)) {
    return obj.map(removeNullish).filter((v) => v !== null && v !== undefined);
  }
  if (obj !== null && typeof obj === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== null && v !== undefined && v !== '') {
        cleaned[k] = removeNullish(v);
      }
    }
    return cleaned;
  }
  return obj;
}
