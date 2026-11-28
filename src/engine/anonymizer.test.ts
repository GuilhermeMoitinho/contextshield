import { describe, it, expect } from 'vitest';
import { maskText, unmaskText } from '../engine/anonymizer';
import type { CustomTerm } from '../engine/types';

const NO_CUSTOM: CustomTerm[] = [];

// ─── Helper ───────────────────────────────────────────────────────────────

function allDetectors(): Set<string> {
  return new Set([
    'openai_key', 'aws_key', 'github_token', 'jwt', 'connection_string',
    'generic_token', 'private_url', 'ipv4', 'ipv6',
    'email', 'cpf', 'cnpj', 'phone', 'credit_card',
  ]);
}

// ─── Mask tests ────────────────────────────────────────────────────────────

describe('maskText – credentials', () => {
  it('masks OpenAI API key', () => {
    const input = 'key: sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz1234567890abcdefghijk';
    const { maskedText, maskMap } = maskText(input, allDetectors(), NO_CUSTOM);
    expect(maskedText).not.toContain('sk-proj-');
    expect(maskMap.size).toBeGreaterThan(0);
    const ph = Array.from(maskMap.keys()).find((k) => k.includes('OPENAI_KEY'));
    expect(ph).toBeTruthy();
  });

  it('masks AWS access key', () => {
    const input = 'AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE';
    const { maskedText } = maskText(input, allDetectors(), NO_CUSTOM);
    expect(maskedText).not.toContain('AKIAIOSFODNN7EXAMPLE');
    expect(maskedText).toContain('{{AWS_KEY_1}}');
  });

  it('masks GitHub token', () => {
    const input = 'token: ghp_16C7e42F292c6912E7710c838347Ae5B1234567';
    const { maskedText } = maskText(input, allDetectors(), NO_CUSTOM);
    expect(maskedText).not.toContain('ghp_16C7');
    expect(maskedText).toContain('{{GITHUB_TOKEN_1}}');
  });

  it('masks JWT tokens', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U';
    const { maskedText } = maskText(jwt, allDetectors(), NO_CUSTOM);
    expect(maskedText).not.toContain('eyJhbGci');
    expect(maskedText).toContain('{{JWT_1}}');
  });

  it('masks connection strings', () => {
    const input = 'mongodb://admin:secret@db.internal:27017/prod';
    const { maskedText } = maskText(input, allDetectors(), NO_CUSTOM);
    expect(maskedText).not.toContain('mongodb://');
    expect(maskedText).toContain('CONN_STR');
  });
});

describe('maskText – personal data', () => {
  it('masks email addresses', () => {
    const input = 'Contact: user@example.com and admin@company.org';
    const { maskedText, maskMap } = maskText(input, allDetectors(), NO_CUSTOM);
    expect(maskedText).not.toContain('@example.com');
    expect(maskedText).not.toContain('@company.org');
    // 2 distinct emails → 2 placeholders
    const emails = Array.from(maskMap.keys()).filter((k) => k.includes('EMAIL'));
    expect(emails.length).toBe(2);
  });

  it('masks CPF numbers', () => {
    const input = 'CPF: 123.456.789-09';
    const { maskedText } = maskText(input, allDetectors(), NO_CUSTOM);
    expect(maskedText).not.toContain('123.456.789');
    expect(maskedText).toContain('{{CPF_1}}');
  });

  it('masks credit card numbers', () => {
    const input = 'Card: 4532015112830366';
    const { maskedText } = maskText(input, allDetectors(), NO_CUSTOM);
    expect(maskedText).not.toContain('4532015112830366');
    expect(maskedText).toContain('{{CC_1}}');
  });
});

describe('maskText – network', () => {
  it('masks private URLs (localhost)', () => {
    const input = 'API: http://localhost:8080/api/v2';
    const { maskedText } = maskText(input, allDetectors(), NO_CUSTOM);
    expect(maskedText).not.toContain('localhost:8080');
  });

  it('masks private IPv4 (192.168.x.x)', () => {
    const input = 'Server: http://192.168.1.100/admin';
    const { maskedText } = maskText(input, allDetectors(), NO_CUSTOM);
    expect(maskedText).not.toContain('192.168.1.100');
    // Matched as PRIVATE_URL (has http://) or IPV4 — either way it's masked
    expect(maskedText).toMatch(/\{\{(PRIVATE_URL|IPV4)_\d+\}\}/);
  });

  it('masks plain IPv4 addresses', () => {
    const input = 'Remote addr: 203.0.113.42';
    const { maskedText } = maskText(input, allDetectors(), NO_CUSTOM);
    expect(maskedText).not.toContain('203.0.113.42');
    expect(maskedText).toContain('{{IPV4_1}}');
  });
});

describe('maskText – consistency', () => {
  it('maps same value to same placeholder across multiple occurrences', () => {
    const input = 'user@test.com logged in. Contact user@test.com for support.';
    const { maskedText, maskMap } = maskText(input, allDetectors(), NO_CUSTOM);
    // Should only have one EMAIL placeholder
    const emailPhs = Array.from(maskMap.keys()).filter((k) => k.includes('EMAIL'));
    expect(emailPhs.length).toBe(1);
    // Both occurrences replaced with same placeholder
    const ph = emailPhs[0];
    const count = maskedText.split(ph).length - 1;
    expect(count).toBe(2);
  });

  it('assigns sequential placeholders to different values', () => {
    const input = 'a@one.com b@two.com c@three.com';
    const { maskMap } = maskText(input, allDetectors(), NO_CUSTOM);
    const emailPhs = Array.from(maskMap.keys())
      .filter((k) => k.includes('EMAIL'))
      .sort();
    expect(emailPhs).toContain('{{EMAIL_1}}');
    expect(emailPhs).toContain('{{EMAIL_2}}');
    expect(emailPhs).toContain('{{EMAIL_3}}');
  });
});

describe('maskText – edge cases', () => {
  it('does not re-mask already-existing placeholders', () => {
    const input = 'Token: {{EMAIL_1}} is already masked.';
    const { maskedText } = maskText(input, allDetectors(), NO_CUSTOM);
    // Should not create nested placeholders
    expect(maskedText).not.toContain('{{{{');
    expect(maskedText).toContain('{{EMAIL_1}}');
  });

  it('handles empty input gracefully', () => {
    const { maskedText, detectedCount } = maskText('', allDetectors(), NO_CUSTOM);
    expect(maskedText).toBe('');
    expect(detectedCount).toBe(0);
  });

  it('handles text with no sensitive data', () => {
    const input = 'The quick brown fox jumps over the lazy dog.';
    const { maskedText, detectedCount } = maskText(input, allDetectors(), NO_CUSTOM);
    expect(maskedText).toBe(input);
    expect(detectedCount).toBe(0);
  });

  it('disabled detector does not mask', () => {
    const input = 'user@example.com';
    const disabledSet = new Set(['openai_key']); // email not included
    const { maskedText } = maskText(input, disabledSet, NO_CUSTOM);
    expect(maskedText).toContain('@example.com'); // not masked
  });
});

describe('maskText – custom terms', () => {
  it('masks custom terms case-insensitively', () => {
    const input = 'Report from Acme Corp shows ACME CORP data.';
    const terms: CustomTerm[] = [{ id: '1', value: 'Acme Corp', label: 'CLIENT' }];
    const { maskedText, maskMap } = maskText(input, new Set(), terms);
    expect(maskedText).not.toContain('Acme Corp');
    expect(maskedText).not.toContain('ACME CORP');
    // Both occurrences mapped to same placeholder
    const customPhs = Array.from(maskMap.keys()).filter((k) => k.includes('CUSTOM'));
    expect(customPhs.length).toBe(1);
  });
});

// ─── Unmask tests ──────────────────────────────────────────────────────────

describe('unmaskText', () => {
  it('restores a single placeholder', () => {
    const input = 'secret@email.com appeared here.';
    const { maskedText, maskMap } = maskText(input, allDetectors(), NO_CUSTOM);
    const restored = unmaskText(maskedText, maskMap);
    expect(restored).toBe(input);
  });

  it('restores multiple different placeholders', () => {
    const input = 'User a@one.com and b@two.com; key: sk-proj-AbCdEfGhIjKlMnOpQrSt1234';
    const { maskedText, maskMap } = maskText(input, allDetectors(), NO_CUSTOM);
    const restored = unmaskText(maskedText, maskMap);
    expect(restored).toContain('a@one.com');
    expect(restored).toContain('b@two.com');
  });

  it('restores repeated placeholder (AI repeated the placeholder)', () => {
    const input = 'admin@co.com is admin@co.com';
    const { maskedText, maskMap } = maskText(input, allDetectors(), NO_CUSTOM);
    // Simulate AI repeating the placeholder once more
    const aiResponse = maskedText + ' and again ' + maskedText;
    const restored = unmaskText(aiResponse, maskMap);
    expect(restored.split('admin@co.com').length - 1).toBeGreaterThanOrEqual(2);
  });

  it('restores empty map to identity', () => {
    const text = 'No placeholders here.';
    const restored = unmaskText(text, new Map());
    expect(restored).toBe(text);
  });

  it('round-trips a full realistic example', () => {
    const input = `DB: postgresql://user:pass123@db.internal:5432/prod
Email: ops@company.com
CPF: 123.456.789-09`;
    const { maskedText, maskMap } = maskText(input, allDetectors(), NO_CUSTOM);
    expect(maskedText).not.toContain('pass123');
    expect(maskedText).not.toContain('ops@company.com');
    expect(maskedText).not.toContain('123.456.789-09');
    const restored = unmaskText(maskedText, maskMap);
    expect(restored).toContain('postgresql://user:pass123@db.internal:5432/prod');
    expect(restored).toContain('ops@company.com');
    expect(restored).toContain('123.456.789-09');
  });
});
