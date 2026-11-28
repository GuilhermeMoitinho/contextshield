// Tests: Git secret guard & pre-commit hook
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  scanContentForSecrets,
  installGitHook,
  removeGitHook,
  HOOK_START,
  HOOK_END,
} from './index.js';

let tmpRepo: string;

beforeEach(async () => {
  tmpRepo = await mkdtemp(join(tmpdir(), 'cs-guard-'));
  await mkdir(join(tmpRepo, '.git', 'hooks'), { recursive: true });
});

afterEach(async () => {
  await rm(tmpRepo, { recursive: true, force: true });
});

describe('scanContentForSecrets', () => {
  it('detects API keys, JWTs, connection strings, and .env secrets', () => {
    const content = [
      'OPENAI_API_KEY=sk-proj-TestKey1234567890abcdefghijklmnop',
      'DB_URL=postgresql://admin:Secret123@localhost:5432/app',
      'NORMAL_VAR=hello_world',
    ].join('\n');

    const findings = scanContentForSecrets(content, '.env.local');
    expect(findings.length).toBeGreaterThanOrEqual(2);
    expect(findings.every((f) => f.file === '.env.local')).toBe(true);
    // Never exposes full secret in maskedPreview
    expect(findings.some((f) => f.maskedPreview.includes('Secret123'))).toBe(false);
  });

  it('respects inline contextshield:ignore suppression', () => {
    const content =
      "const fixture = 'AKIAIOSFODNN7EXAMPLE'; // contextshield:ignore";
    const findings = scanContentForSecrets(content, 'src/example.test.ts');
    expect(findings).toHaveLength(0);
  });

  it('does not flag clean code or normal emails in package.json', () => {
    const content = `{
  "name": "my-app",
  "author": "dev@example.com",
  "scripts": { "dev": "vite" }
}`;
    const findings = scanContentForSecrets(content, 'package.json');
    expect(findings).toHaveLength(0);
  });
});

describe('installGitHook & removeGitHook', () => {
  it('installs idempotently and removes cleanly preserving existing hooks', async () => {
    const hookPath = join(tmpRepo, '.git', 'hooks', 'pre-commit');
    await writeFile(hookPath, '#!/bin/sh\nnpm test\n', 'utf-8');

    const r1 = await installGitHook(tmpRepo);
    expect(r1.success).toBe(true);

    const r2 = await installGitHook(tmpRepo);
    expect(r2.success).toBe(true);

    const afterInstall = await readFile(hookPath, 'utf-8');
    expect(afterInstall).toContain('npm test');
    expect(afterInstall.split(HOOK_START).length - 1).toBe(1);

    const r3 = await removeGitHook(tmpRepo);
    expect(r3.success).toBe(true);

    const afterRemove = await readFile(hookPath, 'utf-8');
    expect(afterRemove).toContain('npm test');
    expect(afterRemove).not.toContain(HOOK_START);
    expect(afterRemove).not.toContain(HOOK_END);
  });

  it('fails gracefully outside a git repo', async () => {
    const nonGit = await mkdtemp(join(tmpdir(), 'cs-nongit-'));
    try {
      const res = await installGitHook(nonGit);
      expect(res.success).toBe(false);
    } finally {
      await rm(nonGit, { recursive: true, force: true });
    }
  });
});
