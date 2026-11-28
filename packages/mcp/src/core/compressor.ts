// Context compressor — pure logic
import type { CompressionOptions } from './types.js';

const BASE64_RE = /(?:[A-Za-z0-9+/]{60,}={0,2})/g;
const ISO_TS_RE = /\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/g;
const SYSLOG_TS_RE = /^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+/gm;
const UNIX_TS_RE = /\b1[5-9]\d{8,9}\b/g;

export const DEFAULT_COMPRESSION: CompressionOptions = {
  removeDuplicateLines: true,
  removeExtraWhitespace: true,
  removeTimestamps: true,
  truncateBase64: true,
};

export function compress(text: string, opts: CompressionOptions = DEFAULT_COMPRESSION): string {
  let out = text;

  if (opts.truncateBase64) {
    out = out.replace(BASE64_RE, '[BASE64_OMITTED]');
  }

  if (opts.removeTimestamps) {
    out = out.replace(ISO_TS_RE, '[TS]');
    out = out.replace(SYSLOG_TS_RE, '');
    out = out.replace(UNIX_TS_RE, '[TS]');
    out = out.replace(/(\[TS\]\s*){2,}/g, '[TS] ');
  }

  if (opts.removeExtraWhitespace) {
    out = out
      .split('\n')
      .map((l) => l.trimEnd())
      .join('\n');
    out = out.replace(/(\n\s*){3,}/g, '\n\n');
  }

  if (opts.removeDuplicateLines) {
    const lines = out.split('\n');
    const deduped: string[] = [];
    let last: string | undefined;
    for (const line of lines) {
      if (line !== last) deduped.push(line);
      last = line;
    }
    out = deduped.join('\n');
  }

  return out;
}
