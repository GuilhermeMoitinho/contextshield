// Orchestrator — coordinates all adapters
import { getMcpCommand, type AdapterContext } from './utils.js';
import { agyInit, agyRemove, agyStatus } from './adapters/agy.js';
import { claudeInit, claudeRemove, claudeStatus } from './adapters/claude.js';
import { cursorInit, cursorRemove, cursorStatus } from './adapters/cursor.js';

export type TargetTool = 'agy' | 'claude' | 'cursor' | 'all';

export interface InstallOptions {
  targets: TargetTool[];
  isProject?: boolean;
  cwd?: string;
  home?: string;
  skipCli?: boolean;
}

export interface ToolResult {
  tool: string;
  success: boolean;
  message: string;
}

export async function runInit(opts: InstallOptions): Promise<ToolResult[]> {
  const { command: nodeCmd, args } = getMcpCommand();
  const cliPath = args[0];
  const explicitTarget = !opts.targets.includes('all');
  const targets = resolveTargets(opts.targets);
  const ctx: AdapterContext = {
    home: opts.home,
    cwd: opts.cwd ?? process.cwd(),
    isProject: opts.isProject ?? false,
    skipCli: opts.skipCli,
  };
  const results: ToolResult[] = [];

  for (const target of targets) {
    if (target === 'agy') {
      const r = await agyInit(nodeCmd, cliPath, ctx);
      results.push({ tool: 'agy', ...r });
    }
    if (target === 'claude') {
      const r = await claudeInit(nodeCmd, cliPath, ctx);
      results.push({ tool: 'claude', ...r });
    }
    if (target === 'cursor') {
      const r = await cursorInit(nodeCmd, cliPath, ctx, explicitTarget);
      results.push({ tool: 'cursor', ...r });
    }
  }

  return results;
}

export async function runRemove(opts: InstallOptions): Promise<ToolResult[]> {
  const targets = resolveTargets(opts.targets);
  const ctx: AdapterContext = {
    home: opts.home,
    cwd: opts.cwd ?? process.cwd(),
    isProject: opts.isProject ?? false,
    skipCli: opts.skipCli,
  };
  const results: ToolResult[] = [];

  for (const target of targets) {
    if (target === 'agy') {
      const r = await agyRemove(ctx);
      results.push({ tool: 'agy', ...r });
    }
    if (target === 'claude') {
      const r = await claudeRemove(ctx);
      results.push({ tool: 'claude', ...r });
    }
    if (target === 'cursor') {
      const r = await cursorRemove(ctx);
      results.push({ tool: 'cursor', ...r });
    }
  }

  return results;
}

export interface ToolStatus {
  tool: string;
  active: boolean;
  reason: string;
}

export async function runStatus(
  cwdOrOpts: string | { cwd?: string; home?: string; isProject?: boolean; skipCli?: boolean } = process.cwd(),
): Promise<ToolStatus[]> {
  const ctx: AdapterContext =
    typeof cwdOrOpts === 'string'
      ? { cwd: cwdOrOpts, isProject: false }
      : {
          cwd: cwdOrOpts.cwd ?? process.cwd(),
          home: cwdOrOpts.home,
          isProject: cwdOrOpts.isProject ?? false,
          skipCli: cwdOrOpts.skipCli,
        };

  const [agy, claude, cursor] = await Promise.all([
    agyStatus(ctx),
    claudeStatus(ctx),
    cursorStatus(ctx),
  ]);

  return [
    { tool: 'agy', ...agy },
    { tool: 'claude', ...claude },
    { tool: 'cursor', ...cursor },
  ];
}

function resolveTargets(targets: TargetTool[]): Exclude<TargetTool, 'all'>[] {
  if (targets.includes('all')) return ['agy', 'claude', 'cursor'];
  return targets.filter((t): t is Exclude<TargetTool, 'all'> => t !== 'all');
}
