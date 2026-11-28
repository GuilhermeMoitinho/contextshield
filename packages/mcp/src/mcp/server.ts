#!/usr/bin/env node
// MCP Server — stdio transport, 4 tools, zero network
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { Vault } from '../core/types.js';
import { anonymize } from '../core/anonymizer.js';
import { compress, DEFAULT_COMPRESSION } from '../core/compressor.js';
import { computeMetrics, formatMetricsHeader } from '../core/tokenizer.js';

// Session-scoped vault — lives for the lifetime of this stdio process
const vault = new Vault();

// ─── Tool definitions ──────────────────────────────────────────────────────

const TOOLS = [
  {
    name: 'read_safe_file',
    description:
      'Reads a local file, masks all secrets/sensitive data via ContextShield Vault, optionally compresses noise (logs, duplicate lines, timestamps, Base64 blobs). Returns safe masked content + metrics header. Use this instead of reading .env, logs, configs or any file that might contain credentials.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Absolute or relative path to the file.' },
        compress: {
          type: 'boolean',
          description: 'Remove timestamps, duplicate lines, Base64 blobs. Default true.',
        },
      },
      required: ['path'],
    },
  },
  {
    name: 'run_safe_command',
    description:
      'Executes a local shell command, captures stdout/stderr, masks secrets and compresses output before returning it. Never runs commands that write to network. Use this for `npm run`, `git log`, `docker ps`, diagnostics, etc.',
    inputSchema: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Command to execute.' },
        cwd: { type: 'string', description: 'Working directory. Defaults to process.cwd().' },
        timeoutMs: {
          type: 'number',
          description: 'Timeout in milliseconds. Default 30000.',
        },
      },
      required: ['command'],
    },
  },
  {
    name: 'unmask_write',
    description:
      'Takes agent-generated content (which may contain {{PLACEHOLDER}} tokens), restores real values from the in-memory Vault, and writes the result directly to disk. NEVER returns the restored content — only a confirmation. Use this whenever you need to write a file that uses data you previously read with read_safe_file.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Destination file path.' },
        content: {
          type: 'string',
          description: 'File content, may contain {{PLACEHOLDER}} tokens.',
        },
      },
      required: ['path', 'content'],
    },
  },
  {
    name: 'list_masked_placeholders',
    description:
      'Lists the active placeholders in the current session Vault with their type and an obfuscated preview. Never reveals actual secret values.',
    inputSchema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
];

// ─── Tool handlers ─────────────────────────────────────────────────────────

async function handleReadSafeFile(
  path: string,
  doCompress: boolean = true,
): Promise<string> {
  const absPath = resolve(path);
  const raw = await readFile(absPath, 'utf-8');

  const { text: masked, detectedCount } = anonymize(raw, vault);
  const processed = doCompress ? compress(masked, DEFAULT_COMPRESSION) : masked;
  const metrics = computeMetrics(raw, processed);
  const header = formatMetricsHeader(detectedCount, metrics);

  return header + processed;
}

async function handleRunSafeCommand(
  command: string,
  cwd?: string,
  timeoutMs: number = 30_000,
): Promise<string> {
  const workDir = cwd ? resolve(cwd) : process.cwd();

  const output = await new Promise<string>((resolve, reject) => {
    // Cross-platform: use shell
    const isWindows = process.platform === 'win32';
    const shell = isWindows ? 'cmd.exe' : '/bin/sh';
    const shellArgs = isWindows ? ['/c', command] : ['-c', command];

    const child = spawn(shell, shellArgs, {
      cwd: workDir,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const chunks: Buffer[] = [];
    child.stdout.on('data', (d: Buffer) => chunks.push(d));
    child.stderr.on('data', (d: Buffer) => chunks.push(d));

    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Command timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    child.on('close', (code) => {
      clearTimeout(timer);
      const combined = Buffer.concat(chunks).toString('utf-8');
      resolve(combined + (code !== 0 ? `\n[exit code ${code}]` : ''));
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });

  const { text: masked, detectedCount } = anonymize(output, vault);
  const compressed = compress(masked, DEFAULT_COMPRESSION);
  const metrics = computeMetrics(output, compressed);
  const header = formatMetricsHeader(detectedCount, metrics);

  return header + compressed;
}

async function handleUnmaskWrite(path: string, content: string): Promise<string> {
  const absPath = resolve(path);
  const restored = vault.restore(content);

  // Count how many unique placeholders were actually substituted
  const allEntries = vault.getAll();
  const restoredCount = allEntries.filter(
    (e) => content.includes(e.placeholder),
  ).length;

  await mkdir(dirname(absPath), { recursive: true });
  await writeFile(absPath, restored, 'utf-8');

  return `Arquivo salvo em "${absPath}" com ${restoredCount} placeholder${restoredCount !== 1 ? 's' : ''} restaurado${restoredCount !== 1 ? 's' : ''} localmente.`;
}

function handleListMaskedPlaceholders(): string {
  const entries = vault.getAll();
  if (entries.length === 0) {
    return 'Nenhum placeholder ativo na sessão atual.';
  }
  const lines = entries.map(
    (e) => `${e.placeholder} → ${e.detectorId.toUpperCase()} (${e.maskedPreview})`,
  );
  return `Placeholders ativos (${entries.length}):\n` + lines.join('\n');
}

// ─── Server bootstrap ──────────────────────────────────────────────────────

export async function startMcpServer(): Promise<void> {
  const server = new Server(
    { name: 'contextshield', version: '1.0.0' },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOLS,
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args = {} } = request.params;

    try {
      let result: string;

      switch (name) {
        case 'read_safe_file': {
          const path = args['path'] as string;
          const doCompress = (args['compress'] as boolean | undefined) ?? true;
          if (!path) throw new Error('path is required');
          result = await handleReadSafeFile(path, doCompress);
          break;
        }
        case 'run_safe_command': {
          const command = args['command'] as string;
          const cwd = args['cwd'] as string | undefined;
          const timeoutMs = (args['timeoutMs'] as number | undefined) ?? 30_000;
          if (!command) throw new Error('command is required');
          result = await handleRunSafeCommand(command, cwd, timeoutMs);
          break;
        }
        case 'unmask_write': {
          const path = args['path'] as string;
          const content = args['content'] as string;
          if (!path || content === undefined) throw new Error('path and content are required');
          result = await handleUnmaskWrite(path, content);
          break;
        }
        case 'list_masked_placeholders': {
          result = handleListMaskedPlaceholders();
          break;
        }
        default:
          throw new Error(`Unknown tool: ${name}`);
      }

      return { content: [{ type: 'text', text: result }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        content: [{ type: 'text', text: `[ContextShield Error] ${message}` }],
        isError: true,
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
