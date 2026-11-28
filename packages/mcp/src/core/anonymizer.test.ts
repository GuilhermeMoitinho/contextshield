// Tests: anonymizer engine (mask / unmask / edge cases)
import { describe, it, expect, beforeEach } from 'vitest';
import { Vault } from '../core/types.js';
import { anonymize } from '../core/anonymizer.js';

function makeVault() {
  return new Vault();
}

describe('Vault', () => {
  it('allocates consistent placeholders for same value', () => {
    const vault = makeVault();
    const p1 = vault.allocatePlaceholder('EMAIL', 'user@test.com', 'email');
    const p2 = vault.allocatePlaceholder('EMAIL', 'user@test.com', 'email');
    expect(p1).toBe(p2);
    expect(p1).toBe('{{EMAIL_1}}');
  });

  it('assigns sequential placeholders to different values', () => {
    const vault = makeVault();
    const p1 = vault.allocatePlaceholder('EMAIL', 'a@test.com', 'email');
    const p2 = vault.allocatePlaceholder('EMAIL', 'b@test.com', 'email');
    expect(p1).toBe('{{EMAIL_1}}');
    expect(p2).toBe('{{EMAIL_2}}');
  });

  it('restores all placeholders in a string', () => {
    const vault = makeVault();
    vault.allocatePlaceholder('EMAIL', 'secret@test.com', 'email');
    const restored = vault.restore('Contact {{EMAIL_1}} for help');
    expect(restored).toBe('Contact secret@test.com for help');
  });

  it('restores repeated placeholder', () => {
    const vault = makeVault();
    vault.allocatePlaceholder('API_KEY', 'sk-abc123', 'openai_key');
    const result = vault.restore('Key: {{API_KEY_1}} and again {{API_KEY_1}}');
    expect(result).toBe('Key: sk-abc123 and again sk-abc123');
  });

  it('masked preview obfuscates value', () => {
    const vault = makeVault();
    vault.allocatePlaceholder('EMAIL', 'admin@corp.com', 'email');
    const entry = vault.get('{{EMAIL_1}}');
    expect(entry?.maskedPreview).toBe('adm***com');
    expect(entry?.maskedPreview).not.toContain('@');
  });
});

describe('anonymize – credentials', () => {
  it('masks OpenAI API key', () => {
    const vault = makeVault();
    const { text, detectedCount } = anonymize(
      'key: sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz1234567890abcdefghijk',
      vault,
    );
    expect(text).not.toContain('sk-proj-');
    expect(text).toContain('{{API_KEY_1}}');
    expect(detectedCount).toBe(1);
  });

  it('masks AWS access key', () => {
    const vault = makeVault();
    const { text } = anonymize('AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE', vault);
    expect(text).not.toContain('AKIAIOSFODNN7EXAMPLE');
    expect(text).toContain('{{AWS_KEY_1}}');
  });

  it('masks GitHub token', () => {
    const vault = makeVault();
    const { text } = anonymize('ghp_16C7e42F292c6912E7710c838347Ae5B1234567', vault);
    expect(text).not.toContain('ghp_16C7');
    expect(text).toContain('{{GITHUB_TOKEN_1}}');
  });

  it('masks JWT token', () => {
    const vault = makeVault();
    const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U';
    const { text } = anonymize(jwt, vault);
    expect(text).not.toContain('eyJhbGci');
    expect(text).toContain('{{JWT_1}}');
  });

  it('masks connection strings', () => {
    const vault = makeVault();
    const { text } = anonymize('mongodb://admin:secret@db.internal:27017/prod', vault);
    expect(text).not.toContain('mongodb://');
    expect(text).toContain('CONN_STRING');
  });

  it('masks .env secrets (KEY=value pattern)', () => {
    const vault = makeVault();
    const { text } = anonymize('DATABASE_PASSWORD=SuperSecret123!\nFOO=bar', vault);
    expect(text).not.toContain('SuperSecret123!');
    expect(text).toContain('FOO=bar'); // non-sensitive key untouched
  });
});

describe('anonymize – personal data', () => {
  it('masks email addresses', () => {
    const vault = makeVault();
    const { text, detectedCount } = anonymize(
      'Send to user@example.com and admin@company.org',
      vault,
    );
    expect(text).not.toContain('@example.com');
    expect(text).not.toContain('@company.org');
    expect(detectedCount).toBeGreaterThanOrEqual(2);
  });

  it('masks CPF (formatted)', () => {
    const vault = makeVault();
    const { text } = anonymize('CPF: 123.456.789-09', vault);
    expect(text).not.toContain('123.456.789-09');
    expect(text).toContain('{{CPF_1}}');
  });

  it('masks CNPJ', () => {
    const vault = makeVault();
    const { text } = anonymize('CNPJ: 11.222.333/0001-81', vault);
    expect(text).not.toContain('11.222.333/0001-81');
    expect(text).toContain('{{CNPJ_1}}');
  });
});

describe('anonymize – network', () => {
  it('masks localhost private URLs', () => {
    const vault = makeVault();
    const { text } = anonymize('API: http://localhost:8080/api/v2', vault);
    expect(text).not.toContain('localhost:8080');
    expect(text).toContain('PRIVATE_URL');
  });

  it('masks 192.168.x.x private URLs', () => {
    const vault = makeVault();
    const { text } = anonymize('server: http://192.168.1.100/admin', vault);
    expect(text).not.toContain('192.168.1.100');
  });

  it('masks plain IPv4', () => {
    const vault = makeVault();
    const { text } = anonymize('Remote: 203.0.113.42', vault);
    expect(text).not.toContain('203.0.113.42');
    expect(text).toContain('{{IPV4_1}}');
  });
});

describe('anonymize – consistency', () => {
  it('maps same email to same placeholder across occurrences', () => {
    const vault = makeVault();
    const { text } = anonymize(
      'user@test.com logged in. Contact user@test.com.',
      vault,
    );
    const matches = text.match(/\{\{EMAIL_\d+\}\}/g) ?? [];
    // Both occurrences same placeholder
    expect(new Set(matches).size).toBe(1);
    expect(matches.length).toBe(2);
  });

  it('assigns sequential placeholders to different emails', () => {
    const vault = makeVault();
    anonymize('a@one.com b@two.com c@three.com', vault);
    const entries = vault.getAll().filter((e) => e.detectorId === 'email');
    expect(entries.map((e) => e.placeholder).sort()).toEqual(
      ['{{EMAIL_1}}', '{{EMAIL_2}}', '{{EMAIL_3}}'],
    );
  });
});

describe('anonymize – edge cases', () => {
  it('does not re-mask existing placeholders', () => {
    const vault = makeVault();
    const input = 'Token: {{API_KEY_1}} is already masked.';
    const { text } = anonymize(input, vault);
    expect(text).not.toMatch(/\{\{\{/); // no nested
    expect(text).toContain('{{API_KEY_1}}');
  });

  it('handles empty string', () => {
    const vault = makeVault();
    const { text, detectedCount } = anonymize('', vault);
    expect(text).toBe('');
    expect(detectedCount).toBe(0);
  });

  it('leaves clean text untouched', () => {
    const vault = makeVault();
    const input = 'The quick brown fox jumps over the lazy dog.';
    const { text, detectedCount } = anonymize(input, vault);
    expect(text).toBe(input);
    expect(detectedCount).toBe(0);
  });

  it('disabled detector leaves data unmasked', () => {
    const vault = makeVault();
    const enabled = new Set(['aws_key']); // email not included
    const { text } = anonymize('user@example.com', vault, enabled);
    expect(text).toContain('@example.com');
  });
});

describe('round-trip restore', () => {
  it('full round-trip: mask → unmask returns original', () => {
    const vault = makeVault();
    const original = `DB: postgresql://user:pass123@db.internal:5432/prod
Email: ops@company.com
CPF: 123.456.789-09`;

    const { text: masked } = anonymize(original, vault);
    expect(masked).not.toContain('pass123');
    expect(masked).not.toContain('ops@company.com');

    const restored = vault.restore(masked);
    expect(restored).toContain('postgresql://user:pass123@db.internal:5432/prod');
    expect(restored).toContain('ops@company.com');
    expect(restored).toContain('123.456.789-09');
  });

  it('restores when AI repeats placeholders multiple times', () => {
    const vault = makeVault();
    const { text: masked } = anonymize('admin@co.com is admin@co.com', vault);
    const aiResponse = `The email ${masked.match(/\{\{EMAIL_\d+\}\}/)?.[0]} appeared twice, again: ${masked.match(/\{\{EMAIL_\d+\}\}/)?.[0]}`;
    const restored = vault.restore(aiResponse);
    const count = restored.split('admin@co.com').length - 1;
    expect(count).toBeGreaterThanOrEqual(2);
  });
});
