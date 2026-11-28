# 🛡️ ContextShield

[![npm version](https://img.shields.io/npm/v/contextshield-mcp?color=10b981&label=npm%20package)](https://www.npmjs.com/package/contextshield-mcp)
[![npm downloads](https://img.shields.io/npm/dm/contextshield-mcp?color=0ea5e9)](https://www.npmjs.com/package/contextshield-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://github.com/GuilhermeMoitinho/contextshield)
[![Offline](https://img.shields.io/badge/100%25_Offline-Zero_Telemetry-10b981)]()

**Local-First Context Compiler, Token Compressor, Reversible MCP Anonymizer & Git Secret Guard** for developers using AI coding assistants (`agy`, Claude Code, Cursor, ChatGPT, Gemini).

> **Zero network · Zero telemetry · 100% reversible.** All masking, compression, and vault storage happen strictly in local memory.

---

## 🎯 Why ContextShield?

When pasting logs, `.env` files, configs, or letting AI agents read your workspace, three things go wrong:

1. **Accidental Secret Leaks** — API keys, JWTs, database connection strings, CPFs, emails, and internal URLs end up in LLM prompts.
2. **Token Bloat ("Context Rot")** — Repeated log lines, ISO/syslog timestamps, trailing whitespace, and giant Base64 blobs waste tokens and degrade model accuracy.
3. **Manual Restore Work** — Replacing placeholders back with real credentials after the AI generates code/configs is tedious and error-prone.

ContextShield solves all three in **one local-first toolkit**: a **CLI + MCP Server** ([`contextshield-mcp`](https://www.npmjs.com/package/contextshield-mcp)) for terminal/IDE agents, plus a **Web App** for browser workflows.

---

## 🔄 How It Works

```text
  Local File / Command (.env, logs, configs)
         │
         ▼
  ┌─────────────────────────────────────────┐
  │  ContextShield Engine (100% Local RAM)  │
  │  1. Reversible Vault  ──► {{API_KEY_1}} │
  │  2. Noise Compressor  ──► -30%~60% tok  │
  └─────────────────────────────────────────┘
         │
         ▼  (Only masked placeholders leave your machine)
    LLM Agent (agy / Claude Code / Cursor)
         │
         ▼  (Agent calls unmask_write with {{API_KEY_1}})
  ┌─────────────────────────────────────────┐
  │  Local Disk Write (Vault restores real  │
  │  values directly to file — NEVER back   │
  │  to the LLM output)                     │
  └─────────────────────────────────────────┘
```

Plus **Git Secret Guard**: blocks `git commit` locally if any staged file contains real credentials.

---

## 📦 Quick Start (npm Package: `contextshield-mcp`)

Install globally from [npm](https://www.npmjs.com/package/contextshield-mcp):

```bash
npm install -g contextshield-mcp
```

Activate for your AI tools (`agy`, **Claude Code**, **Cursor**):

```bash
contextshield init
```

Optional — protect your Git repo from accidental secret commits:

```bash
contextshield hook install
```

### CLI Commands

| Command | Description |
|---|---|
| `contextshield init [--target agy\|claude\|cursor\|all] [--project]` | Auto-detects installed tools, registers the MCP server, and inserts idempotent agent instructions |
| `contextshield remove [--target agy\|claude\|cursor\|all] [--project]` | Cleanly removes the MCP registration and ContextShield rule blocks without touching your own rules |
| `contextshield status [--project]` | Shows active/inactive status across `agy`, Claude Code, and Cursor |
| `contextshield guard [--all]` | Scans staged (or all tracked) Git files for secrets; exits `1` if any are found |
| `contextshield hook install` | Installs an idempotent `.git/hooks/pre-commit` secret guard |
| `contextshield hook remove` | Removes only the ContextShield block from `.git/hooks/pre-commit` |
| `contextshield mcp` | Starts the `stdio` MCP server (invoked automatically by agents) |

---

## 🧰 MCP Tools Exposed to Agents

1. **`read_safe_file(path, compress?)`**
   Reads a local file, masks sensitive data via the session `Vault`, optionally strips duplicate lines/timestamps/Base64 blobs, and returns safe content with a token-savings header.
2. **`run_safe_command(command, cwd?, timeoutMs?)`**
   Executes a local shell command (`cmd.exe` on Windows, `/bin/sh` on Unix), masks & compresses `stdout`/`stderr`, and returns safe output.
3. **`unmask_write(path, content)`**
   Restores `{{PLACEHOLDER}}` tokens from the in-memory `Vault` and writes directly to disk. **Never** returns the restored secrets to the LLM.
4. **`list_masked_placeholders()`**
   Lists active session placeholders with type and obfuscated preview (e.g. `{{API_KEY_1}} → OPENAI_KEY (sk-***nop)`).

---

## 🔍 What Gets Detected

| Category | Patterns |
|---|---|
| **Credentials & Dev** | OpenAI keys (`sk-...`), AWS keys (`AKIA...`), GitHub tokens (`ghp_...`), JWTs (`eyJ...`), DB Connection Strings (`postgresql://`, `mongodb://`, `mysql://`, `redis://`, etc.), `.env` secrets (`KEY=value` for `SECRET`/`TOKEN`/`PASSWORD`/`KEY`/`AUTH`), generic bearer/API secrets |
| **Network** | Private URLs (`localhost`, `127.0.0.1`, `10.x`, `172.16-31.x`, `192.168.x`), IPv4, IPv6 |
| **Personal (BR & Global)** | E-mail, CPF, CNPJ, Phone numbers, Credit Card numbers |

> **False-positive suppression in Git Guard:** add `// contextshield:ignore` (or `# contextshield:ignore`) on any intentional test fixture line.

---

## 🌐 Web App (Browser UI)

The repository also includes a standalone React + TypeScript + Tailwind web app in `src/`:

```bash
npm install
npm run dev
```

Open `http://localhost:5173` for:
- **Preparar & Proteger (Mask):** split-screen editor, multi-block & drag-and-drop file input, Plain / XML (Claude & Gemini) / Markdown templates, real-time token savings metrics, clickable protection map with reveal toggle, and `Ctrl/Cmd + Shift + C` shortcut.
- **Restaurar Resposta (Unmask):** paste any LLM response containing placeholders and restore original values in 1 click.
- **Regras & Presets:** individual detector toggles, custom blocklist terms, `localStorage` presets, and Panic Button.

---

## 🧪 Development & Tests

```bash
# Web App tests & build
npm test
npm run build

# MCP CLI tests & build
cd packages/mcp
npm test
npm run build
```

---

## 📄 License

MIT — [GuilhermeMoitinho](https://github.com/GuilhermeMoitinho)
