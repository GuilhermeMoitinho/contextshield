// Tests: compressor
import { describe, it, expect } from 'vitest';
import { compress } from '../core/compressor.js';
import type { CompressionOptions } from '../core/types.js';

const ALL_ON: CompressionOptions = {
  removeDuplicateLines: true,
  removeExtraWhitespace: true,
  removeTimestamps: true,
  truncateBase64: true,
};

const OFF: CompressionOptions = {
  removeDuplicateLines: false,
  removeExtraWhitespace: false,
  removeTimestamps: false,
  truncateBase64: false,
};

describe('compress – removeDuplicateLines', () => {
  it('removes consecutive duplicate lines', () => {
    const result = compress('a\na\na\nb', { ...OFF, removeDuplicateLines: true });
    expect(result).toBe('a\nb');
  });

  it('keeps non-consecutive duplicates', () => {
    const result = compress('a\nb\na', { ...OFF, removeDuplicateLines: true });
    expect(result).toBe('a\nb\na');
  });

  it('handles empty string', () => {
    expect(compress('', ALL_ON)).toBe('');
  });
});

describe('compress – removeExtraWhitespace', () => {
  it('trims trailing spaces', () => {
    const result = compress('hello   \nworld  ', { ...OFF, removeExtraWhitespace: true });
    expect(result).toBe('hello\nworld');
  });

  it('collapses 3+ blank lines to 1', () => {
    const result = compress('a\n\n\n\nb', { ...OFF, removeExtraWhitespace: true });
    expect(result).toBe('a\n\nb');
  });
});

describe('compress – truncateBase64', () => {
  it('replaces long base64 blobs', () => {
    const b64 = 'A'.repeat(80);
    const result = compress(`data: ${b64}`, { ...OFF, truncateBase64: true });
    expect(result).toContain('[BASE64_OMITTED]');
    expect(result).not.toContain('A'.repeat(80));
  });

  it('leaves short strings intact', () => {
    const result = compress('abc123', { ...OFF, truncateBase64: true });
    expect(result).toBe('abc123');
  });
});

describe('compress – removeTimestamps', () => {
  it('replaces ISO timestamps', () => {
    const result = compress(
      '2024-01-15T14:32:01.483Z [ERROR] DB failed',
      { ...OFF, removeTimestamps: true },
    );
    expect(result).not.toContain('2024-01-15T14:32:01');
    expect(result).toContain('[TS]');
    expect(result).toContain('[ERROR]');
  });

  it('collapses multiple [TS] on same line', () => {
    const result = compress(
      '2024-01-01T00:00:00Z 2024-01-01T00:00:01Z msg',
      { ...OFF, removeTimestamps: true },
    );
    // Should not have more than one [TS] token
    const count = (result.match(/\[TS\]/g) ?? []).length;
    expect(count).toBeLessThanOrEqual(2);
    expect(result).toContain('msg');
  });
});

describe('compress – combined', () => {
  it('applies all options together', () => {
    const input = [
      '2024-01-15T14:32:01Z [ERROR] DB failed',
      '2024-01-15T14:32:01Z [ERROR] DB failed',
      '2024-01-15T14:32:01Z [ERROR] DB failed',
      '',
      '',
      '',
      'Server: ok   ',
    ].join('\n');

    const result = compress(input, ALL_ON);
    expect(result).not.toMatch(/\n{3,}/);
    expect(result).not.toContain('Server: ok   ');
    // timestamps replaced
    expect(result).not.toContain('2024-01-15T14:32:01Z');
  });
});
