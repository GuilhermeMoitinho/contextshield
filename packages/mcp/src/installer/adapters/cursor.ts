// Cursor adapter
import { copyFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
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

const CURSOR_MCP_NAME = 'contextshield';

function cursorMcpPath(ctx?: AdapterContext): string {
  if (ctx?.isProject) {
    return join(ctx.cwd ?? process.cwd(), '.cursor', 'mcp.json');
  }
  return join(resolveHome(ctx), '.cursor', 'mcp.json');
}

function cursorRulesFile(ctx?: AdapterContext): string {
  if (ctx?.isProject) {
    return join(ctx.cwd ?? process.cwd(), '.cursorrules');
  }
  return join(resolveHome(ctx), '.cursorrules');
}

interface CursorMcpConfig {
  mcpServers?: Record<string, { command: string; args: string[] }>;
  [key: string]: unknown;
}

export async function cursorInstalled(ctx?: AdapterContext): Promise<boolean> {
  if (ctx?.isProject) return true;
  return await fileExists(join(resolveHome(ctx), '.cursor'));
}

export async function cursorInit(
  nodeCmd: string,
  cliPath: string,
  ctx?: AdapterContext,
  explicitTarget: boolean = false,
): Promise<AdapterResult> {
  if (!explicitTarget && !(await cursorInstalled(ctx))) {
    return { success: false, message: 'Cursor não detectado (~/.cursor ausente)' };
  }

  const mcpPath = cursorMcpPath(ctx);
  await mkdir(dirname(mcpPath), { recursive: true });

  let backupNote = '';
  if (await fileExists(mcpPath)) {
    await copyFile(mcpPath, mcpPath + '.bak');
    backupNote = ` (backup: ${mcpPath}.bak)`;
  }

  const existing = (await readJsonSafe<CursorMcpConfig>(mcpPath)) ?? {};
  const updated: CursorMcpConfig = {
    ...existing,
    mcpServers: {
      ...(existing.mcpServers ?? {}),
      [CURSOR_MCP_NAME]: {
        command: nodeCmd,
        args: [cliPath, 'mcp'],
      },
    },
  };
  await writeJsonPretty(mcpPath, updated);

  const rulesFile = cursorRulesFile(ctx);
  const rulesResult = await insertRulesBlock(rulesFile);

  return {
    success: true,
    message: `MCP registrado em ${mcpPath}${backupNote}. Regras ${rulesResult} em ${rulesFile}`,
  };
}

export async function cursorRemove(ctx?: AdapterContext): Promise<AdapterResult> {
  const mcpPath = cursorMcpPath(ctx);
  const rulesFile = cursorRulesFile(ctx);

  const mcpExists = await fileExists(mcpPath);
  const rulesExist = await fileExists(rulesFile);

  if (!mcpExists && !rulesExist) {
    return { success: false, message: `Cursor não configurado em ${mcpPath}` };
  }

  if (mcpExists) {
    const existing = await readJsonSafe<CursorMcpConfig>(mcpPath);
    if (existing?.mcpServers?.[CURSOR_MCP_NAME]) {
      const updated = { ...existing };
      delete updated.mcpServers![CURSOR_MCP_NAME];
      if (Object.keys(updated.mcpServers!).length === 0) {
        delete (updated as Record<string, unknown>)['mcpServers'];
      }
      await writeJsonPretty(mcpPath, updated);
    }
  }

  const rulesResult = await removeRulesBlock(rulesFile);
  const emptyNote = rulesResult === 'removed_empty' ? ' (arquivo ficou vazio)' : '';

  return {
    success: true,
    message: `MCP removido de ${mcpPath}. Regras: ${rulesResult}${emptyNote}`,
  };
}

export async function cursorStatus(ctx?: AdapterContext): Promise<{ active: boolean; reason: string }> {
  const mcpPath = cursorMcpPath(ctx);
  if (!(await cursorInstalled(ctx)) && !(await fileExists(mcpPath))) {
    return { active: false, reason: 'Cursor não está instalado' };
  }
  const config = await readJsonSafe<CursorMcpConfig>(mcpPath);
  const active = !!(config?.mcpServers?.[CURSOR_MCP_NAME]);
  return {
    active,
    reason: active ? `registrado em ${mcpPath}` : `não registrado (${mcpPath})`,
  };
}
