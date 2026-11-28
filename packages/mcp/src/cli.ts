#!/usr/bin/env node
// ContextShield CLI — entrypoint
import pc from 'picocolors';
import { runInit, runRemove, runStatus } from './installer/index.js';
import { startMcpServer } from './mcp/server.js';
import { runGuard, installGitHook, removeGitHook } from './guard/index.js';
import type { TargetTool } from './installer/index.js';

// ─── Arg parsing (no external deps) ───────────────────────────────────────

function parseArgs(argv: string[]): {
  command: string;
  subcommand?: string;
  targets: TargetTool[];
  isProject: boolean;
  allFiles: boolean;
} {
  const args = argv.slice(2);
  const command = args[0] ?? 'help';
  const subcommand = args[1] && !args[1].startsWith('-') ? args[1] : undefined;

  const targetIdx = args.findIndex((a) => a === '--target' || a === '-t');
  let targets: TargetTool[] = ['all'];
  if (targetIdx !== -1 && args[targetIdx + 1]) {
    const raw = args[targetIdx + 1];
    targets = raw.split(',').map((t) => t.trim()) as TargetTool[];
  }

  const isProject = args.includes('--project') || args.includes('-p');
  const allFiles = args.includes('--all') || args.includes('-a');

  return { command, subcommand, targets, isProject, allFiles };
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
  console.log('    contextshield init          [--target agy|claude|cursor|all] [--project]');
  console.log('    contextshield remove        [--target agy|claude|cursor|all] [--project]');
  console.log('    contextshield status        [--project]');
  console.log('    contextshield guard         [--all]  (verifica segredos antes do commit)');
  console.log('    contextshield hook install  (instala pre-commit hook no Git atual)');
  console.log('    contextshield hook remove   (remove o pre-commit hook do ContextShield)');
  console.log('    contextshield mcp           (stdio — usado pelos agentes)');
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

async function cmdGuard(allFiles: boolean): Promise<void> {
  const { scannedFiles, findings } = await runGuard(process.cwd(), allFiles);
  if (findings.length === 0) {
    console.log(pc.green(`✓ ContextShield Guard: ${scannedFiles} arquivo(s) verificado(s), nenhum segredo detectado.`));
    return;
  }

  console.error('');
  console.error(pc.bold(pc.red(`✖ ContextShield Guard bloqueou o commit: ${findings.length} possível(is) segredo(s) encontrado(s)!`)));
  console.error('');
  for (const f of findings) {
    console.error(`  ${pc.yellow(`${f.file}:${f.line}`)}  ${pc.cyan(f.detectorId)}  ${pc.dim(`(${f.maskedPreview})`)}`);
  }
  console.error('');
  console.error(pc.dim('  Remova os segredos, adicione ao .gitignore ou use "// contextshield:ignore" se for fixture de teste.'));
  console.error('');
  process.exit(1);
}

async function cmdHook(subcommand?: string): Promise<void> {
  header();
  if (subcommand === 'install') {
    const res = await installGitHook(process.cwd());
    console.log(res.success ? pc.green(`  ✓ ${res.message}\n`) : pc.red(`  ✖ ${res.message}\n`));
    if (!res.success) process.exit(1);
    return;
  }
  if (subcommand === 'remove') {
    const res = await removeGitHook(process.cwd());
    console.log(res.success ? pc.green(`  ✓ ${res.message}\n`) : pc.yellow(`  ⚠ ${res.message}\n`));
    return;
  }
  console.log(pc.yellow('  Use: contextshield hook install | contextshield hook remove\n'));
  process.exit(1);
}

// ─── Main ─────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const { command, subcommand, targets, isProject, allFiles } = parseArgs(process.argv);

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
    case 'guard':
      await cmdGuard(allFiles);
      break;
    case 'hook':
      await cmdHook(subcommand);
      break;
    case 'mcp':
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
