// Git secret guard & pre-commit hook installer
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile, chmod, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { Vault } from '../core/types.js';
import { anonymize } from '../core/anonymizer.js';
import { fileExists } from '../installer/utils.js';

const execFileAsync = promisify(execFile);

export const HOOK_START = '# contextshield:start';
export const HOOK_END = '# contextshield:end';

const HOOK_BLOCK = `${HOOK_START}
contextshield guard || exit 1
${HOOK_END}`;

/** Detectors enforced on Git commits (excludes noisy network/email patterns). */
export const GUARD_DETECTORS = new Set([
  'openai_key',
  'aws_key',
  'github_token',
  'jwt',
  'connection_string',
  'dotenv_secret',
  'generic_bearer',
  'cpf',
  'cnpj',
]);

export interface SecretFinding {
  file: string;
  line: number;
  detectorId: string;
  maskedPreview: string;
}

/** Scan text line-by-line for secrets. Supports `contextshield:ignore` inline suppression. */
export function scanContentForSecrets(
  content: string,
  filePath: string,
): SecretFinding[] {
  const findings: SecretFinding[] = [];
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes('contextshield:ignore')) continue;

    const vault = new Vault();
    const res = anonymize(line, vault, GUARD_DETECTORS);
    if (res.detectedCount > 0) {
      for (const entry of vault.getAll()) {
        findings.push({
          file: filePath,
          line: i + 1,
          detectorId: entry.detectorId,
          maskedPreview: entry.maskedPreview,
        });
      }
    }
  }

  return findings;
}

/** List staged files (or all tracked files when includeAll=true) in a git repo. */
export async function getGitFilesToScan(
  cwd: string = process.cwd(),
  includeAll: boolean = false,
): Promise<string[]> {
  const args = includeAll
    ? ['ls-files']
    : ['diff', '--cached', '--name-only', '--diff-filter=ACM'];

  const { stdout } = await execFileAsync('git', args, { cwd, timeout: 10_000 });
  return stdout
    .split(/\r?\n/)
    .map((f) => f.trim())
    .filter(Boolean);
}

function isLikelyBinary(buf: Buffer): boolean {
  const sample = buf.subarray(0, 512);
  return sample.includes(0);
}

/** Scan git files and return all findings. */
export async function runGuard(
  cwd: string = process.cwd(),
  includeAll: boolean = false,
): Promise<{ scannedFiles: number; findings: SecretFinding[] }> {
  const files = await getGitFilesToScan(cwd, includeAll);
  const findings: SecretFinding[] = [];
  let scannedFiles = 0;

  for (const relPath of files) {
    const absPath = join(cwd, relPath);
    if (!(await fileExists(absPath))) continue;
    try {
      const buf = await readFile(absPath);
      if (isLikelyBinary(buf)) continue;
      scannedFiles++;
      const text = buf.toString('utf-8');
      findings.push(...scanContentForSecrets(text, relPath));
    } catch {
      // Skip unreadable files
    }
  }

  return { scannedFiles, findings };
}

/** Idempotently install the ContextShield pre-commit hook in .git/hooks/pre-commit. */
export async function installGitHook(
  cwd: string = process.cwd(),
): Promise<{ success: boolean; message: string }> {
  const gitDir = join(cwd, '.git');
  if (!(await fileExists(gitDir))) {
    return { success: false, message: 'Diretório .git não encontrado aqui.' };
  }

  const hooksDir = join(gitDir, 'hooks');
  await mkdir(hooksDir, { recursive: true });
  const hookPath = join(hooksDir, 'pre-commit');

  let content = '#!/bin/sh\n';
  if (await fileExists(hookPath)) {
    content = await readFile(hookPath, 'utf-8');
  }

  const startIdx = content.indexOf(HOOK_START);
  const endIdx = content.indexOf(HOOK_END);

  if (startIdx !== -1 && endIdx !== -1 && endIdx >= startIdx) {
    const existing = content.slice(startIdx, endIdx + HOOK_END.length);
    if (existing === HOOK_BLOCK) {
      return { success: true, message: `Hook já estava instalado em ${hookPath}` };
    }
    const updated =
      content.slice(0, startIdx) + HOOK_BLOCK + content.slice(endIdx + HOOK_END.length);
    await writeFile(hookPath, updated, 'utf-8');
  } else {
    const sep = content.length > 0 && !content.endsWith('\n') ? '\n\n' : '\n';
    await writeFile(hookPath, content + sep + HOOK_BLOCK + '\n', 'utf-8');
  }

  if (process.platform !== 'win32') {
    await chmod(hookPath, 0o755);
  }

  return { success: true, message: `Pre-commit hook instalado em ${hookPath}` };
}

/** Remove only the ContextShield block from .git/hooks/pre-commit. */
export async function removeGitHook(
  cwd: string = process.cwd(),
): Promise<{ success: boolean; message: string }> {
  const hookPath = join(cwd, '.git', 'hooks', 'pre-commit');
  if (!(await fileExists(hookPath))) {
    return { success: false, message: 'Hook pre-commit não encontrado.' };
  }

  const content = await readFile(hookPath, 'utf-8');
  const startIdx = content.indexOf(HOOK_START);
  const endIdx = content.indexOf(HOOK_END);

  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    return { success: false, message: 'Bloco do ContextShield não encontrado no pre-commit.' };
  }

  const before = content.slice(0, startIdx).trimEnd();
  const after = content.slice(endIdx + HOOK_END.length).replace(/^\r?\n+/, '');
  const result = [before, after].filter(Boolean).join('\n\n');

  await writeFile(hookPath, result.length > 0 ? result + '\n' : '', 'utf-8');
  return { success: true, message: `Hook do ContextShield removido de ${hookPath}` };
}
