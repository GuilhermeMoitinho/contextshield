// Installer utilities — shared helpers
import { readFile, writeFile, access, mkdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

export const BLOCK_START = '<!-- contextshield:start -->';
export const BLOCK_END = '<!-- contextshield:end -->';

export const RULES_BLOCK = `${BLOCK_START}
## ContextShield (Segurança & Economia de Tokens)
Sempre que precisar ler arquivos sensíveis (\`.env\`, logs, configs, dumps, JSONs grandes) ou rodar comandos que possam expor credenciais, use as tools do MCP \`contextshield\` (\`read_safe_file\` e \`run_safe_command\`). Ao gravar arquivos que precisem dos valores reais, use \`unmask_write\` mantendo os placeholders.
${BLOCK_END}`;

export interface AdapterContext {
  home?: string;
  cwd?: string;
  isProject?: boolean;
  /** Disable spawning external CLI binaries (used in isolated tests or fallback mode) */
  skipCli?: boolean;
}

export interface AdapterResult {
  success: boolean;
  message: string;
}

export function resolveHome(ctx?: AdapterContext): string {
  return ctx?.home ?? homedir();
}

export async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

export async function readJsonSafe<T = unknown>(path: string): Promise<T | null> {
  try {
    const raw = await readFile(path, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function writeJsonPretty(path: string, data: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(data, null, 2) + '\n', 'utf-8');
}

/** Idempotently insert or update the ContextShield block in a markdown/rules file. */
export async function insertRulesBlock(filePath: string): Promise<'inserted' | 'updated' | 'unchanged'> {
  await mkdir(dirname(filePath), { recursive: true });
  let content = '';
  if (await fileExists(filePath)) {
    content = await readFile(filePath, 'utf-8');
  }

  const startIdx = content.indexOf(BLOCK_START);
  const endIdx = content.indexOf(BLOCK_END);

  if (startIdx !== -1 && endIdx !== -1 && endIdx >= startIdx) {
    const existing = content.slice(startIdx, endIdx + BLOCK_END.length);
    if (existing === RULES_BLOCK) return 'unchanged';
    // Update in-place
    const updated = content.slice(0, startIdx) + RULES_BLOCK + content.slice(endIdx + BLOCK_END.length);
    await writeFile(filePath, updated, 'utf-8');
    return 'updated';
  }

  // Append cleanly
  const separator = content.length > 0 && !content.endsWith('\n')
    ? '\n\n'
    : (content.length > 0 && !content.endsWith('\n\n') ? '\n' : '');
  await writeFile(filePath, content + separator + RULES_BLOCK + '\n', 'utf-8');
  return 'inserted';
}

/** Remove the ContextShield block from a markdown/rules file. */
export async function removeRulesBlock(
  filePath: string,
): Promise<'removed' | 'removed_empty' | 'not_found' | 'file_missing'> {
  if (!(await fileExists(filePath))) return 'file_missing';

  const content = await readFile(filePath, 'utf-8');
  const startIdx = content.indexOf(BLOCK_START);
  const endIdx = content.indexOf(BLOCK_END);

  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) return 'not_found';

  const before = content.slice(0, startIdx).trimEnd();
  const after = content.slice(endIdx + BLOCK_END.length).replace(/^\r?\n+/, '');
  const result = [before, after].filter(Boolean).join('\n\n');

  if (result.length === 0) {
    await writeFile(filePath, '', 'utf-8');
    return 'removed_empty';
  }

  await writeFile(filePath, result + '\n', 'utf-8');
  return 'removed';
}

/** Resolve the path to the installed contextshield CLI binary (for MCP command). */
export function resolveCliPath(): string {
  // fileURLToPath properly decodes spaces and accented characters on Windows/macOS/Linux
  const filePath = fileURLToPath(import.meta.url);
  const dirPath = dirname(filePath);
  // dist/installer -> .. -> dist -> .. -> package root
  const root = join(dirPath, '..', '..');
  return join(root, 'dist', 'cli.js');
}

/** Returns { command, args } for use in MCP command registration */
export function getMcpCommand(): { command: string; args: string[] } {
  const nodePath = process.execPath;
  const cliPath = resolveCliPath();
  return { command: nodePath, args: [cliPath, 'mcp'] };
}
