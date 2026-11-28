// Claude Code adapter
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
const CLAUDE_MCP_NAME = 'contextshield';

function claudeConfigFile(ctx?: AdapterContext): string {
  if (ctx?.isProject) {
    return join(ctx.cwd ?? process.cwd(), '.mcp.json');
  }
  return join(resolveHome(ctx), '.claude.json');
}

function claudeRulesFile(ctx?: AdapterContext): string {
  if (ctx?.isProject) {
    return join(ctx.cwd ?? process.cwd(), 'CLAUDE.md');
  }
  return join(resolveHome(ctx), '.claude', 'CLAUDE.md');
}

interface ClaudeConfig {
  mcpServers?: Record<string, { command: string; args: string[] }>;
  [key: string]: unknown;
}

async function claudeCliAvailable(ctx?: AdapterContext): Promise<boolean> {
  if (ctx?.skipCli) return false;
  try {
    await execFileAsync('claude', ['--version'], { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

async function claudeInstalled(ctx?: AdapterContext): Promise<boolean> {
  if (ctx?.isProject) return true;
  if (await claudeCliAvailable(ctx)) return true;
  return (
    (await fileExists(join(resolveHome(ctx), '.claude.json'))) ||
    (await fileExists(join(resolveHome(ctx), '.claude')))
  );
}

async function runClaude(args: string[], cwd?: string): Promise<{ ok: boolean; stderr: string }> {
  try {
    await execFileAsync('claude', args, { timeout: 10_000, cwd });
    return { ok: true, stderr: '' };
  } catch (err: unknown) {
    const e = err as { stderr?: string };
    return { ok: false, stderr: e.stderr ?? String(err) };
  }
}

export async function claudeInit(
  nodeCmd: string,
  cliPath: string,
  ctx?: AdapterContext,
): Promise<AdapterResult> {
  if (!(await claudeInstalled(ctx))) {
    return { success: false, message: 'Claude Code não encontrado' };
  }

  const scope = ctx?.isProject ? 'project' : 'user';
  let viaCli = false;

  if (await claudeCliAvailable(ctx)) {
    const { ok } = await runClaude(
      [
        'mcp', 'add',
        '--scope', scope,
        '--transport', 'stdio',
        CLAUDE_MCP_NAME,
        '--',
        nodeCmd,
        cliPath,
        'mcp',
      ],
      ctx?.cwd,
    );
    viaCli = ok;
  }

  const configPath = claudeConfigFile(ctx);
  if (!viaCli) {
    const existing = (await readJsonSafe<ClaudeConfig>(configPath)) ?? {};
    const config: ClaudeConfig = {
      ...existing,
      mcpServers: {
        ...(existing.mcpServers ?? {}),
        [CLAUDE_MCP_NAME]: {
          command: nodeCmd,
          args: [cliPath, 'mcp'],
        },
      },
    };
    await writeJsonPretty(configPath, config);
  }

  const rulesPath = claudeRulesFile(ctx);
  const rulesResult = await insertRulesBlock(rulesPath);
  return {
    success: true,
    message: `MCP registrado (${viaCli ? `claude mcp add -s ${scope}` : configPath}). Regras ${rulesResult} em ${rulesPath}`,
  };
}

export async function claudeRemove(ctx?: AdapterContext): Promise<AdapterResult> {
  if (!(await claudeInstalled(ctx))) {
    return { success: false, message: 'Claude Code não encontrado' };
  }

  const scope = ctx?.isProject ? 'project' : 'user';
  if (await claudeCliAvailable(ctx)) {
    await runClaude(['mcp', 'remove', '--scope', scope, CLAUDE_MCP_NAME], ctx?.cwd);
  }

  // Also ensure config file is clean
  const configPath = claudeConfigFile(ctx);
  const existing = await readJsonSafe<ClaudeConfig>(configPath);
  if (existing?.mcpServers?.[CLAUDE_MCP_NAME]) {
    const updated = { ...existing };
    delete updated.mcpServers![CLAUDE_MCP_NAME];
    if (Object.keys(updated.mcpServers!).length === 0) {
      delete (updated as Record<string, unknown>)['mcpServers'];
    }
    await writeJsonPretty(configPath, updated);
  }

  const rulesPath = claudeRulesFile(ctx);
  const rulesResult = await removeRulesBlock(rulesPath);
  const emptyNote = rulesResult === 'removed_empty' ? ' (arquivo ficou vazio)' : '';

  return {
    success: true,
    message: `MCP removido de Claude Code. Regras: ${rulesResult}${emptyNote}`,
  };
}

export async function claudeStatus(ctx?: AdapterContext): Promise<{ active: boolean; reason: string }> {
  if (!(await claudeInstalled(ctx))) {
    return { active: false, reason: 'Claude Code não está instalado' };
  }

  const configPath = claudeConfigFile(ctx);
  const config = await readJsonSafe<ClaudeConfig>(configPath);
  const active = !!(config?.mcpServers?.[CLAUDE_MCP_NAME]);
  return {
    active,
    reason: active ? `registrado em ${configPath}` : `não registrado (${configPath})`,
  };
}
