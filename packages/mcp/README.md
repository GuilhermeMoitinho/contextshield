# 🛡️ ContextShield MCP

[![npm version](https://img.shields.io/npm/v/contextshield-mcp?color=10b981)](https://www.npmjs.com/package/contextshield-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://github.com/GuilhermeMoitinho/contextshield)

100% local-first **MCP Server + CLI + Git Secret Guard** that masks secrets/sensitive data, compresses log noise **before** context reaches any LLM (`agy`, Claude Code, Cursor), and blocks accidental secret commits to Git.

- **npm:** https://www.npmjs.com/package/contextshield-mcp
- **GitHub:** https://github.com/GuilhermeMoitinho/contextshield
- **Zero network / Zero telemetry** — all processing runs locally in memory.
- **Reversible Vault** — the LLM only ever sees placeholders (`{{API_KEY_1}}`, `{{CONN_STRING_1}}`, `{{EMAIL_1}}`); `unmask_write` restores real values directly to disk without returning them to the model.
- **Idempotent & 100% reversible setup** — `init`, `status`, `remove`, and `hook install` / `hook remove`.

## Install

```bash
npm install -g contextshield-mcp
contextshield init
```

To also block accidental secret commits in your Git repo:

```bash
contextshield hook install
```

## CLI Commands

```bash
contextshield init          [--target agy|claude|cursor|all] [--project]
contextshield remove        [--target agy|claude|cursor|all] [--project]
contextshield status        [--project]
contextshield hook install  # installs .git/hooks/pre-commit secret guard
contextshield hook remove   # removes ContextShield pre-commit hook
contextshield guard         [--all]  # scans staged (or all) git files
contextshield mcp           # stdio MCP server (invoked by agents)
```

## MCP Tools

1. `read_safe_file(path, compress?)` — masks secrets and compresses noise before returning file contents.
2. `run_safe_command(command, cwd?, timeoutMs?)` — executes a local command and masks/compresses stdout & stderr.
3. `unmask_write(path, content)` — restores placeholders from the in-memory Vault and writes directly to disk (never returns secrets).
4. `list_masked_placeholders()` — lists active session placeholders with obfuscated previews.
