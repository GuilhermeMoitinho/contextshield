#!/usr/bin/env node
// ContextShield CLI — entrypoint
import pc from 'picocolors';
import { runInit, runRemove, runStatus } from './installer/index.js';
import { startMcpServer } from './mcp/server.js';
import type { TargetTool } from './installer/index.js';

// ─── Arg parsing (no external deps) ───────────────────────────────────────

function parseArgs(argv: string[]): {
  command: string;
  targets: TargetTool[];
  isProject: boolean;
} {
  const args = argv.slice(2);
  const command = args[0] ?? 'help';

  const targetIdx = args.findIndex((a) => a === '--target' || a === '-t');
  let targets: TargetTool[] = ['all'];
  if (targetIdx !== -1 && args[targetIdx + 1]) {
    const raw = args[targetIdx + 1];
    targets = raw.split(',').map((t) => t.trim()) as TargetTool[];
  }

  const isProject = args.includes('--project') || args.includes('-p');

  return { command, targets, isProject };
}

// ─── UI helpers ────────────────────────────────────────────────────────────

function header(): void {
  console.log('');
  console.log(pc.bold(pc.green('  ContextShield MCP')) + pc.dim('  Local-first security for LLM context'));
  console.log(pc.dim('  Zero network · Zero telemetry · 100% reversível'));
  console.log('');
}

function printResults(results: Array<{ tool: string; success: boolean; message: string }>): void {
  for (const r of results) {
    const icon = r.success ? pc.green('✓') : pc.yellow('⚠');
    const tool = pc.bold(r.tool.padEnd(8));
    console.log(`  ${icon}  ${tool} ${pc.dim(r.message)}`);
  }
  console.log('');
}

function printHelp(): void {
  console.log(pc.bold('  Uso:'));
  console.log('    contextshield init     [--target agy|claude|cursor|all] [--project]');
  console.log('    contextshield remove   [--target agy|claude|cursor|all] [--project]');
  console.log('    contextshield status   [--project]');
  console.log('    contextshield mcp      (stdio — usado pelos agentes, não chamar manualmente)');
  console.log('');
}

// ─── Commands ─────────────────────────────────────────────────────────────

async function cmdInit(targets: TargetTool[], isProject: boolean): Promise<void> {
  header();
  console.log(pc.cyan(`  Registrando ContextShield MCP (${isProject ? 'escopo projeto' : 'escopo global'})...\n`));

  const results = await runInit({ targets, isProject, cwd: process.cwd() });
  printResults(results);

  const ok = results.filter((r) => r.success).length;
  if (ok > 0) {
    console.log(pc.bold(pc.green(`  ✓ ContextShield ativo em ${ok} ferramenta${ok !== 1 ? 's' : ''}.`)));
    console.log(pc.dim('    Reinicie seu agente/IDE para carregar o MCP.\n'));
  } else {
    console.log(pc.yellow('  Nenhuma ferramenta foi configurada. Use --target agy|claude|cursor|all'));
    console.log('');
  }
}

async function cmdRemove(targets: TargetTool[], isProject: boolean): Promise<void> {
  header();
  console.log(pc.yellow(`  Removendo ContextShield MCP (${isProject ? 'escopo projeto' : 'escopo global'})...\n`));

  const results = await runRemove({ targets, isProject, cwd: process.cwd() });
  printResults(results);

  console.log(pc.bold(pc.green('  ContextShield removido com sucesso.\n')));
}

async function cmdStatus(isProject: boolean): Promise<void> {
  header();
  console.log(pc.bold(`  Status das ferramentas (${isProject ? 'projeto' : 'global'}):\n`));

  const statuses = await runStatus({ cwd: process.cwd(), isProject });
  for (const s of statuses) {
    const icon = s.active ? pc.green('●') : pc.dim('○');
    const tool = pc.bold(s.tool.padEnd(8));
    const status = s.active ? pc.green('ativo') : pc.dim('inativo');
    console.log(`  ${icon}  ${tool} ${status}  ${pc.dim(s.reason)}`);
  }
  console.log('');
}

// ─── Main ─────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const { command, targets, isProject } = parseArgs(process.argv);

  switch (command) {
    case 'init':
      await cmdInit(targets, isProject);
      break;
    case 'remove':
    case 'uninstall':
      await cmdRemove(targets, isProject);
      break;
    case 'status':
      await cmdStatus(isProject);
      break;
    case 'mcp':
      // Stdio MCP server — no console output, communicates via stdin/stdout
      await startMcpServer();
      break;
    case 'help':
    case '--help':
    case '-h':
      header();
      printHelp();
      break;
    default:
      header();
      console.log(pc.red(`  Comando desconhecido: ${command}\n`));
      printHelp();
      process.exit(1);
  }
}

main().catch((err) => {
  console.error(pc.red('\n  Erro fatal:'), err instanceof Error ? err.message : String(err));
  process.exit(1);
});
