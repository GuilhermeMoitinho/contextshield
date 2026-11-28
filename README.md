# ContextShield

[![npm version](https://img.shields.io/npm/v/contextshield-mcp?color=10b981&label=npm%20package)](https://www.npmjs.com/package/contextshield-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Local-First Context Compiler, Token Compressor, Reversible Anonymizer & Git Secret Guard** — built for developers who use AI (`agy`, Claude Code, Cursor, ChatGPT, Gemini) daily.

> **100% Offline • Zero Telemetry** — Everything runs locally on your machine. No external HTTP calls, no cloud processing.

---

## 📦 npm Package (MCP Server + CLI)

Published on npm as **[`contextshield-mcp`](https://www.npmjs.com/package/contextshield-mcp)**:

```bash
npm install -g contextshield-mcp
contextshield init
```

### What `contextshield` does
1. **MCP Server (`stdio`)** for `agy`, **Claude Code**, and **Cursor**:
   - `read_safe_file(path, compress?)`: masks API keys, JWTs, `.env` secrets, connection strings, CPFs/CNPJs, emails, private IPs, and compresses log noise before sending context to the LLM.
   - `run_safe_command(command, cwd?, timeoutMs?)`: runs local commands and masks/compresses `stdout`/`stderr`.
   - `unmask_write(path, content)`: restores placeholders directly to disk without ever returning real secrets to the LLM.
   - `list_masked_placeholders()`: shows active session placeholders with obfuscated previews.
2. **Git Secret Guard (`pre-commit` hook)**:
   - `contextshield hook install` — installs an idempotent `.git/hooks/pre-commit` hook that blocks commits containing secrets.
   - `contextshield guard [--all]` — scans staged (or all tracked) files for leaked credentials.

### CLI Commands

```bash
contextshield init          [--target agy|claude|cursor|all] [--project]
contextshield remove        [--target agy|claude|cursor|all] [--project]
contextshield status        [--project]
contextshield hook install  # install pre-commit secret guard
contextshield hook remove   # remove pre-commit secret guard
contextshield guard         [--all]
```

---

## 🌐 Web App (React + Vite + TypeScript)

Run the browser UI locally:

```bash
npm install
npm run dev
```

Open `http://localhost:5173` — includes Mask/Unmask tabs, token metrics, multi-block prompt compiler (Plain / XML / Markdown), custom blocklist terms, and localStorage presets.
