// Antigravity CLI (agy) adapter
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';
import {
  fileExists,
  readJsonSafe,
  writeJsonPretty,
  insertRulesBlock,
  removeRulesBlock,
  resolveHome,
  type AdapterContext,
  type AdapterResult,
} from '../utils.js';

const execFileAsync = promisify(execFile);
const AGY_MCP_NAME = 'contextshield';

function agyRulesFile(ctx?: AdapterContext): string {
  if (ctx?.isProject) {
    return join(ctx.cwd ?? process.cwd(), 'GEMINI.md');
  }
  return join(resolveHome(ctx), '.gemini', 'GEMINI.md');
}

function agyFallbackConfigFile(ctx?: AdapterContext): string {
  return join(resolveHome(ctx), '.gemini', 'antigravity', 'mcp_config.json');
}

interface AgyMcpConfig {
  mcpServers?: Record<string, { command: string; args: string[] }>;
  [key: string]: unknown;
}

async function agyCliAvailable(ctx?: AdapterContext): Promise<boolean> {
  if (ctx?.skipCli) return false;
  const cmd = process.platform === 'win32' ? 'agy.exe' : 'agy';
  try {
    await execFileAsync(cmd, ['--version'], { timeout: 5000 });
    return true;
  } catch {
    if (process.platform === 'win32') {
      try {
        await execFileAsync('agy', ['--version'], { timeout: 5000 });
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}

async function agyInstalled(ctx?: AdapterContext): Promise<boolean> {
  if (await agyCliAvailable(ctx)) return true;
  return await fileExists(join(resolveHome(ctx), '.gemini'));
}

async function runAgy(args: string[]): Promise<{ stdout: string; stderr: string; ok: boolean }> {
  const cmd = process.platform === 'win32' ? 'agy.exe' : 'agy';
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, { timeout: 10_000 });
    return { stdout, stderr, ok: true };
  } catch (err: unknown) {
    const e = err as { stdout?: string; stderr?: string };
    return { stdout: e.stdout ?? '', stderr: e.stderr ?? '', ok: false };
  }
}

export async function agyInit(
  nodeCmd: string,
  cliPath: string,
  ctx?: AdapterContext,
): Promise<AdapterResult> {
  if (!(await agyInstalled(ctx))) {
    return { success: false, message: 'agy não encontrado no PATH nem em ~/.gemini' };
  }

  let registeredVia = '';
  if (await agyCliAvailable(ctx)) {
    const { ok, stderr } = await runAgy([
      'mcp', 'add',
      AGY_MCP_NAME,
      nodeCmd,
      cliPath,
      'mcp',
    ]);
    if (ok) {
      registeredVia = 'agy mcp add';
    } else {
      // Fallback to mcp_config.json if CLI call failed
      const configPath = agyFallbackConfigFile(ctx);
      const existing = (await readJsonSafe<AgyMcpConfig>(configPath)) ?? {};
      await writeJsonPretty(configPath, {
        ...existing,
        mcpServers: {
          ...(existing.mcpServers ?? {}),
          [AGY_MCP_NAME]: { command: nodeCmd, args: [cliPath, 'mcp'] },
        },
      });
      registeredVia = `fallback config (${stderr.trim() || configPath})`;
    }
  } else {
    const configPath = agyFallbackConfigFile(ctx);
    const existing = (await readJsonSafe<AgyMcpConfig>(configPath)) ?? {};
    await writeJsonPretty(configPath, {
      ...existing,
      mcpServers: {
        ...(existing.mcpServers ?? {}),
        [AGY_MCP_NAME]: { command: nodeCmd, args: [cliPath, 'mcp'] },
      },
    });
    registeredVia = configPath;
  }

  const rulesPath = agyRulesFile(ctx);
  const rulesResult = await insertRulesBlock(rulesPath);

  return {
    success: true,
    message: `MCP registrado (${registeredVia}). Regras ${rulesResult} em ${rulesPath}`,
  };
}

export async function agyRemove(ctx?: AdapterContext): Promise<AdapterResult> {
  if (!(await agyInstalled(ctx))) {
    return { success: false, message: 'agy não encontrado' };
  }

  if (await agyCliAvailable(ctx)) {
    await runAgy(['mcp', 'remove', AGY_MCP_NAME]);
  }

  // Also ensure fallback config has no residual entry
  const configPath = agyFallbackConfigFile(ctx);
  const existing = await readJsonSafe<AgyMcpConfig>(configPath);
  if (existing?.mcpServers?.[AGY_MCP_NAME]) {
    const updated = { ...existing };
    delete updated.mcpServers![AGY_MCP_NAME];
    await writeJsonPretty(configPath, updated);
  }

  const rulesPath = agyRulesFile(ctx);
  const rulesResult = await removeRulesBlock(rulesPath);
  const emptyNote = rulesResult === 'removed_empty' ? ' (arquivo ficou vazio)' : '';

  return {
    success: true,
    message: `MCP removido de agy. Regras: ${rulesResult}${emptyNote}`,
  };
}

export async function agyStatus(ctx?: AdapterContext): Promise<{ active: boolean; reason: string }> {
  if (!(await agyInstalled(ctx))) {
    return { active: false, reason: 'agy não está instalado' };
  }

  let active = false;
  if (await agyCliAvailable(ctx)) {
    const { stdout, ok } = await runAgy(['mcp', 'list']);
    if (ok && stdout.includes(AGY_MCP_NAME)) {
      active = true;
    }
  }

  if (!active) {
    const config = await readJsonSafe<AgyMcpConfig>(agyFallbackConfigFile(ctx));
    active = !!(config?.mcpServers?.[AGY_MCP_NAME]);
  }

  const rulesExists = await fileExists(agyRulesFile(ctx));
  return {
    active,
    reason: active
      ? `registrado${rulesExists ? ' + regras ok' : ' (sem arquivo de regras)'}`
      : 'não registrado',
  };
}
