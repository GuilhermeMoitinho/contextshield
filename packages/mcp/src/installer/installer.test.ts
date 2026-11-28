// Tests: installer flows (init / idempotency / status / remove)
// Uses isolated temp directories with skipCli: true — never touches real user config
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  insertRulesBlock,
  removeRulesBlock,
  fileExists,
  readJsonSafe,
  BLOCK_START,
  BLOCK_END,
  RULES_BLOCK,
} from './utils.js';
import { runInit, runRemove, runStatus } from './index.js';

let tmpDir: string;
let fakeHome: string;
let fakeProject: string;

beforeEach(async () => {
  tmpDir = await mkdtemp(join(tmpdir(), 'cs-test-'));
  fakeHome = join(tmpDir, 'home');
  fakeProject = join(tmpDir, 'project');
  await mkdir(fakeHome, { recursive: true });
  await mkdir(fakeProject, { recursive: true });
});

afterEach(async () => {
  await rm(tmpDir, { recursive: true, force: true });
});

// ─── Rules block tests ────────────────────────────────────────────────────

describe('insertRulesBlock', () => {
  it('inserts block into empty file', async () => {
    const file = join(tmpDir, 'RULES.md');
    const result = await insertRulesBlock(file);
    expect(result).toBe('inserted');
    const content = await readFile(file, 'utf-8');
    expect(content).toContain(BLOCK_START);
    expect(content).toContain(BLOCK_END);
  });

  it('inserts block into existing file without touching other content', async () => {
    const file = join(tmpDir, 'RULES.md');
    await writeFile(file, '# My custom rules\n\nSome important rule.\n', 'utf-8');
    await insertRulesBlock(file);
    const content = await readFile(file, 'utf-8');
    expect(content).toContain('My custom rules');
    expect(content).toContain('Some important rule.');
    expect(content).toContain(BLOCK_START);
  });

  it('is idempotent — running twice does not duplicate the block', async () => {
    const file = join(tmpDir, 'RULES.md');
    await insertRulesBlock(file);
    const result2 = await insertRulesBlock(file);
    expect(result2).toBe('unchanged');
    const content = await readFile(file, 'utf-8');
    const occurrences = content.split(BLOCK_START).length - 1;
    expect(occurrences).toBe(1);
  });

  it('updates stale block in-place', async () => {
    const file = join(tmpDir, 'RULES.md');
    const oldBlock = `${BLOCK_START}\nOld content\n${BLOCK_END}`;
    await writeFile(file, `# Header\n\n${oldBlock}\n`, 'utf-8');
    const result = await insertRulesBlock(file);
    expect(result).toBe('updated');
    const content = await readFile(file, 'utf-8');
    expect(content).not.toContain('Old content');
    expect(content).toContain('ContextShield');
  });
});

describe('removeRulesBlock', () => {
  it('removes the block leaving other content intact', async () => {
    const file = join(tmpDir, 'RULES.md');
    await writeFile(
      file,
      `# Header\n\nMy rules are here.\n\n${RULES_BLOCK}\n\nMore content.\n`,
      'utf-8',
    );
    const result = await removeRulesBlock(file);
    expect(result).toBe('removed');
    const content = await readFile(file, 'utf-8');
    expect(content).not.toContain(BLOCK_START);
    expect(content).not.toContain(BLOCK_END);
    expect(content).toContain('My rules are here.');
    expect(content).toContain('More content.');
  });

  it('returns not_found when block is absent', async () => {
    const file = join(tmpDir, 'RULES.md');
    await writeFile(file, '# Just my rules\n', 'utf-8');
    const result = await removeRulesBlock(file);
    expect(result).toBe('not_found');
  });

  it('returns file_missing when file does not exist', async () => {
    const result = await removeRulesBlock(join(tmpDir, 'nonexistent.md'));
    expect(result).toBe('file_missing');
  });

  it('returns removed_empty when file only contained the ContextShield block', async () => {
    const file = join(tmpDir, 'RULES.md');
    await writeFile(file, `${RULES_BLOCK}\n`, 'utf-8');
    const result = await removeRulesBlock(file);
    expect(result).toBe('removed_empty');
    const content = await readFile(file, 'utf-8');
    expect(content.trim()).toBe('');
  });
});

// ─── Full end-to-end isolated init -> idempotency -> status -> remove ─────

describe('full init -> idempotency -> status -> remove flow (isolated)', () => {
  it('global flow across agy, claude, cursor preserves existing configs & rules', async () => {
    // Seed fake installations and pre-existing user configs/rules
    await mkdir(join(fakeHome, '.gemini', 'antigravity'), { recursive: true });
    await writeFile(join(fakeHome, '.gemini', 'GEMINI.md'), '# User Gemini Rules\n', 'utf-8');

    await mkdir(join(fakeHome, '.claude'), { recursive: true });
    await writeFile(
      join(fakeHome, '.claude.json'),
      JSON.stringify({ mcpServers: { otherServer: { command: 'npx', args: ['other'] } }, theme: 'dark' }, null, 2),
      'utf-8',
    );
    await writeFile(join(fakeHome, '.claude', 'CLAUDE.md'), '# User Claude Rules\n', 'utf-8');

    await mkdir(join(fakeHome, '.cursor'), { recursive: true });
    await writeFile(
      join(fakeHome, '.cursor', 'mcp.json'),
      JSON.stringify({ mcpServers: { existing: { command: 'node', args: ['x.js'] } } }, null, 2),
      'utf-8',
    );
    await writeFile(join(fakeHome, '.cursorrules'), '# Existing Cursor Rules\n', 'utf-8');

    // 1. Initial status: all inactive
    const statusBefore = await runStatus({ home: fakeHome, cwd: fakeProject, skipCli: true });
    expect(statusBefore.every((s) => !s.active)).toBe(true);

    // 2. First init
    const init1 = await runInit({
      targets: ['all'],
      home: fakeHome,
      cwd: fakeProject,
      skipCli: true,
    });
    expect(init1.every((r) => r.success)).toBe(true);

    // Verify Cursor backup created & existing MCPs preserved
    expect(await fileExists(join(fakeHome, '.cursor', 'mcp.json.bak'))).toBe(true);
    const cursorCfg = await readJsonSafe<{ mcpServers: Record<string, unknown> }>(
      join(fakeHome, '.cursor', 'mcp.json'),
    );
    expect(cursorCfg?.mcpServers?.['existing']).toBeDefined();
    expect(cursorCfg?.mcpServers?.['contextshield']).toBeDefined();

    const claudeCfg = await readJsonSafe<{ mcpServers: Record<string, unknown>; theme?: string }>(
      join(fakeHome, '.claude.json'),
    );
    expect(claudeCfg?.theme).toBe('dark');
    expect(claudeCfg?.mcpServers?.['otherServer']).toBeDefined();
    expect(claudeCfg?.mcpServers?.['contextshield']).toBeDefined();

    // 3. Status after init: all active
    const statusActive = await runStatus({ home: fakeHome, cwd: fakeProject, skipCli: true });
    expect(statusActive.every((s) => s.active)).toBe(true);

    // 4. Second init (idempotency check)
    const init2 = await runInit({
      targets: ['all'],
      home: fakeHome,
      cwd: fakeProject,
      skipCli: true,
    });
    expect(init2.every((r) => r.success)).toBe(true);

    const geminiMd = await readFile(join(fakeHome, '.gemini', 'GEMINI.md'), 'utf-8');
    expect(geminiMd.split(BLOCK_START).length - 1).toBe(1);

    const claudeMd = await readFile(join(fakeHome, '.claude', 'CLAUDE.md'), 'utf-8');
    expect(claudeMd.split(BLOCK_START).length - 1).toBe(1);

    const cursorRules = await readFile(join(fakeHome, '.cursorrules'), 'utf-8');
    expect(cursorRules.split(BLOCK_START).length - 1).toBe(1);

    // 5. Remove
    const rem = await runRemove({
      targets: ['all'],
      home: fakeHome,
      cwd: fakeProject,
      skipCli: true,
    });
    expect(rem.every((r) => r.success)).toBe(true);

    // 6. Status after remove: all inactive
    const statusAfter = await runStatus({ home: fakeHome, cwd: fakeProject, skipCli: true });
    expect(statusAfter.every((s) => !s.active)).toBe(true);

    // Verify user configs & rules were preserved cleanly
    const claudeCfgAfter = await readJsonSafe<{ mcpServers: Record<string, unknown>; theme?: string }>(
      join(fakeHome, '.claude.json'),
    );
    expect(claudeCfgAfter?.mcpServers?.['otherServer']).toBeDefined();
    expect(claudeCfgAfter?.mcpServers?.['contextshield']).toBeUndefined();
    expect(claudeCfgAfter?.theme).toBe('dark');

    const cursorCfgAfter = await readJsonSafe<{ mcpServers: Record<string, unknown> }>(
      join(fakeHome, '.cursor', 'mcp.json'),
    );
    expect(cursorCfgAfter?.mcpServers?.['existing']).toBeDefined();
    expect(cursorCfgAfter?.mcpServers?.['contextshield']).toBeUndefined();

    expect(await readFile(join(fakeHome, '.gemini', 'GEMINI.md'), 'utf-8')).toBe('# User Gemini Rules\n');
    expect(await readFile(join(fakeHome, '.claude', 'CLAUDE.md'), 'utf-8')).toBe('# User Claude Rules\n');
    expect(await readFile(join(fakeHome, '.cursorrules'), 'utf-8')).toBe('# Existing Cursor Rules\n');
  });

  it('project-scoped flow (--project) targets cwd files cleanly', async () => {
    const initRes = await runInit({
      targets: ['cursor', 'claude'],
      isProject: true,
      home: fakeHome,
      cwd: fakeProject,
      skipCli: true,
    });
    expect(initRes.every((r) => r.success)).toBe(true);

    expect(await fileExists(join(fakeProject, '.cursor', 'mcp.json'))).toBe(true);
    expect(await fileExists(join(fakeProject, '.cursorrules'))).toBe(true);
    expect(await fileExists(join(fakeProject, '.mcp.json'))).toBe(true);
    expect(await fileExists(join(fakeProject, 'CLAUDE.md'))).toBe(true);
    // Global home remained untouched
    expect(await fileExists(join(fakeHome, '.cursor', 'mcp.json'))).toBe(false);

    const st = await runStatus({ home: fakeHome, cwd: fakeProject, isProject: true, skipCli: true });
    expect(st.find((s) => s.tool === 'cursor')?.active).toBe(true);
    expect(st.find((s) => s.tool === 'claude')?.active).toBe(true);

    await runRemove({
      targets: ['cursor', 'claude'],
      isProject: true,
      home: fakeHome,
      cwd: fakeProject,
      skipCli: true,
    });

    const stAfter = await runStatus({ home: fakeHome, cwd: fakeProject, isProject: true, skipCli: true });
    expect(stAfter.find((s) => s.tool === 'cursor')?.active).toBe(false);
    expect(stAfter.find((s) => s.tool === 'claude')?.active).toBe(false);
  });
});
