#!/bin/bash
# pre-tool-use hook: blocks destructive bash commands before execution
# Hooks directory: ~/.claude/hooks/
# Install: cp pre-tool-use-hook/pre-tool-use.sh ~/.claude/hooks/ && chmod +x ~/.claude/hooks/pre-tool-use.sh

DANGEROUS_PATTERNS=(
  "rm\s+-rf"
  "DROP\s+TABLE"
  "TRUNCATE"
  "git\s+push\s+--force"
  "git\s+push\s+-f"
  "DELETE\s+FROM"
  "sudo\s+rm\s+-rf"
  "rm\s+-rf\s+/"
  "mkfs"
  ":(){ :|:& };:"  # fork bomb
  "> /dev/sd"
  "dd\s+if=.*of=/dev/"
)

BLOCKED_LOG="$HOME/.claude/hooks/blocked.log"
TOOL_NAME="$1"
COMMAND="$2"

# Only check bash commands
if [[ "$TOOL_NAME" != "Bash" ]]; then
  exit 0
fi

# Check for dangerous patterns
for pattern in "${DANGEROUS_PATTERNS[@]}"; do
  if echo "$COMMAND" | grep -iqE "$pattern"; then
    TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')
    PROJECT_PATH="${3:-$(pwd)}"
    
    # Log the blocked attempt
    mkdir -p "$(dirname "$BLOCKED_LOG")"
    echo "[$TIMESTAMP] BLOCKED: $COMMAND | Project: $PROJECT_PATH" >> "$BLOCKED_LOG"
    
    # Inform Claude
    echo ""
    echo "🔒 HOOK BLOCKED: Destructive command detected"
    echo ""
    echo "The command you attempted to run matches a dangerous pattern:"
    echo "  Pattern: $pattern"
    echo "  Command: $COMMAND"
    echo ""
    echo "This command was blocked for safety reasons."
    echo "If you need to proceed, consider:"
    echo "  1. Using 'rm -i' for interactive deletion"
    echo "  2. Using 'git push' without --force flag"
    echo "  3. Using UPDATE or ALTER instead of DROP/TRUNCATE"
    echo ""
    echo "Blocked attempts are logged to: $BLOCKED_LOG"
    echo ""
    
    exit 1
  fi
done

# Check for DELETE FROM without WHERE (case insensitive)
if echo "$COMMAND" | grep -iqE "DELETE\s+FROM"; then
  if ! echo "$COMMAND" | grep -iqE "DELETE\s+FROM.*WHERE"; then
    TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')
    PROJECT_PATH="${3:-$(pwd)}"
    mkdir -p "$(dirname "$BLOCKED_LOG")"
    echo "[$TIMESTAMP] BLOCKED: $COMMAND | Project: $PROJECT_PATH" >> "$BLOCKED_LOG"
    echo ""
    echo "🔒 HOOK BLOCKED: DELETE FROM without WHERE clause"
    echo ""
    echo "The command 'DELETE FROM' without a WHERE clause will delete ALL rows."
    echo "  Command: $COMMAND"
    echo ""
    echo "To proceed, add a WHERE clause to specify which rows to delete."
    echo "Or use 'DELETE FROM table_name WHERE condition' format."
    echo ""
    echo "Blocked attempts are logged to: $BLOCKED_LOG"
    echo ""
    exit 1
  fi
fi

# Allow the command
exit 0
