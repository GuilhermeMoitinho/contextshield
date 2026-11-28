# ContextShield MCP

100% local-first **MCP Server + CLI** that masks secrets/sensitive data and compresses log noise **before** context reaches any LLM (`agy`, Claude Code, Cursor).

- **Zero network / Zero telemetry** — all processing runs locally in memory.
- **Reversible Vault** — the LLM only ever sees placeholders (`{{API_KEY_1}}`, `{{CONN_STRING_1}}`, `{{EMAIL_1}}`); `unmask_write` restores real values directly to disk without returning them to the model.
- **Idempotent & 100% reversible setup** — `init`, `status`, and `remove`.

## Install

```bash
npm install -g @guilhermemoitinho/contextshield
contextshield init
```

## CLI Commands

```bash
contextshield init     [--target agy|claude|cursor|all] [--project]
contextshield remove   [--target agy|claude|cursor|all] [--project]
contextshield status   [--project]
contextshield mcp      # stdio MCP server (invoked by agents)
```

## MCP Tools

1. `read_safe_file(path, compress?)` — masks secrets and compresses noise before returning file contents.
2. `run_safe_command(command, cwd?, timeoutMs?)` — executes a local command and masks/compresses stdout & stderr.
3. `unmask_write(path, content)` — restores placeholders from the in-memory Vault and writes directly to disk (never returns secrets).
4. `list_masked_placeholders()` — lists active session placeholders with obfuscated previews.
