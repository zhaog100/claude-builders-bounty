# Claude Code Pre-Tool-Use Hook: Destructive Command Blocker

A Claude Code `pre-tool-use` hook that intercepts dangerous bash commands before they are executed, protecting against accidental data loss.

## What It Blocks

| Pattern | Risk |
|---------|------|
| `rm -rf` | Recursive forced deletion |
| `DROP TABLE` | Database table deletion |
| `TRUNCATE` | Table truncation |
| `git push --force` / `-f` | Force push (overwrites history) |
| `DELETE FROM` without WHERE | Mass data deletion |
| Fork bombs, disk wipes | System destruction |

## Installation

```bash
# 1. Copy the hook to Claude's hooks directory
cp pre-tool-use-hook/pre-tool-use.sh ~/.claude/hooks/
chmod +x ~/.claude/hooks/pre-tool-use.sh

# 2. Done! The hook activates automatically
```

That's it — **2 commands**.

## How It Works

1. When Claude Code attempts to run a bash command, the hook fires first
2. It checks the command against dangerous pattern list
3. **If dangerous**: logs to `~/.claude/hooks/blocked.log` and blocks with a clear message
4. **If safe**: passes through normally

## Log File

All blocked attempts are logged to:
```
~/.claude/hooks/blocked.log
```

Format:
```
[2026-05-07 08:56:00] BLOCKED: rm -rf /tmp/test | Project: /home/user/project
```

## Claude Code Hooks Format

This hook follows the official Claude Code hooks format:
- Location: `~/.claude/hooks/`
- Naming: `<hook-name>.sh` (e.g., `pre-tool-use.sh`)

Reference: https://docs.anthropic.com/claude-code/hooks

## License

MIT
