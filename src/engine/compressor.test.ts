import { describe, it, expect } from 'vitest';
import { compressContext } from '../engine/compressor';
import type { CompressionOptions } from '../engine/types';

const ALL_ON: CompressionOptions = {
  removeDuplicateLines: true,
  removeExtraWhitespace: true,
  minifyJson: true,
  removeTimestamps: true,
  truncateBase64: true,
};

const ALL_OFF: CompressionOptions = {
  removeDuplicateLines: false,
  removeExtraWhitespace: false,
  minifyJson: false,
  removeTimestamps: false,
  truncateBase64: false,
};

describe('compressContext – removeDuplicateLines', () => {
  it('removes consecutive duplicate lines', () => {
    const input = 'line1\nline1\nline1\nline2';
    const result = compressContext(input, { ...ALL_OFF, removeDuplicateLines: true });
    expect(result).toBe('line1\nline2');
  });

  it('keeps non-consecutive duplicate lines', () => {
    const input = 'line1\nline2\nline1';
    const result = compressContext(input, { ...ALL_OFF, removeDuplicateLines: true });
    expect(result).toBe('line1\nline2\nline1');
  });

  it('handles empty input', () => {
    expect(compressContext('', ALL_ON)).toBe('');
  });
});

describe('compressContext – removeExtraWhitespace', () => {
  it('trims trailing spaces on lines', () => {
    const input = 'hello   \nworld  ';
    const result = compressContext(input, { ...ALL_OFF, removeExtraWhitespace: true });
    expect(result).toBe('hello\nworld');
  });

  it('collapses 3+ blank lines into 1', () => {
    const input = 'a\n\n\n\n\nb';
    const result = compressContext(input, { ...ALL_OFF, removeExtraWhitespace: true });
    expect(result).toBe('a\n\nb');
  });
});

describe('compressContext – truncateBase64', () => {
  it('replaces long base64 strings', () => {
    const b64 = 'A'.repeat(80); // 80 chars, clearly base64-like
    const input = `data: ${b64}`;
    const result = compressContext(input, { ...ALL_OFF, truncateBase64: true });
    expect(result).toContain('[BASE64_OMITTED]');
    expect(result).not.toContain('A'.repeat(80));
  });

  it('leaves short strings intact', () => {
    const short = 'abc123';
    const result = compressContext(short, { ...ALL_OFF, truncateBase64: true });
    expect(result).toBe(short);
  });
});

describe('compressContext – removeTimestamps', () => {
  it('replaces ISO 8601 timestamps', () => {
    const input = '2024-01-15T14:32:01.483Z [ERROR] Something failed';
    const result = compressContext(input, { ...ALL_OFF, removeTimestamps: true });
    expect(result).not.toContain('2024-01-15T14:32:01.483Z');
    expect(result).toContain('[TS]');
    expect(result).toContain('[ERROR]');
  });

  it('replaces multiple timestamps but keeps log message', () => {
    const input = '2024-01-01T00:00:00Z start\n2024-01-01T00:00:01Z end';
    const result = compressContext(input, { ...ALL_OFF, removeTimestamps: true });
    expect(result).toContain('start');
    expect(result).toContain('end');
    expect(result).not.toContain('2024-01-01');
  });
});

describe('compressContext – minifyJson', () => {
  it('minifies valid JSON', () => {
    const input = JSON.stringify({ a: 1, b: null, c: '', d: { e: 2 } }, null, 2);
    const result = compressContext(input, { ...ALL_OFF, minifyJson: true });
    const parsed = JSON.parse(result);
    expect(parsed).toEqual({ a: 1, d: { e: 2 } }); // null and '' removed
    expect(result).not.toContain('\n  ');
  });

  it('leaves non-JSON text untouched', () => {
    const input = 'This is plain text, not JSON.';
    const result = compressContext(input, { ...ALL_OFF, minifyJson: true });
    expect(result).toBe(input);
  });
});

describe('compressContext – combined', () => {
  it('applies all options in order', () => {
    const input = [
      '2024-01-15T14:32:01Z [ERROR] DB connection failed',
      '2024-01-15T14:32:01Z [ERROR] DB connection failed',
      '2024-01-15T14:32:01Z [ERROR] DB connection failed',
      '',
      '',
      '',
      'Server: 192.168.1.1   ',
    ].join('\n');

    const result = compressContext(input, ALL_ON);
    // No repeating timestamps
    expect(result.split('[TS]').length).toBeLessThanOrEqual(2);
    // No triple blank lines
    expect(result).not.toMatch(/\n{3,}/);
    // Server line trimmed
    expect(result).not.toContain('192.168.1.1   ');
  });
});
