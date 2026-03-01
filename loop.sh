#!/bin/bash
set -euo pipefail

MAX_ITERATIONS=${1:-20}
ITERATION=0

if ! command -v codex >/dev/null 2>&1; then
  echo "Error: codex CLI is not installed or not in PATH."
  exit 1
fi

if [ ! -f IMPLEMENTATION_PLAN.md ] || [ ! -f PROMPT_build.md ]; then
  echo "Error: missing IMPLEMENTATION_PLAN.md or PROMPT_build.md"
  exit 1
fi

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  bethooven codex loop"
echo "  Max iterations: $MAX_ITERATIONS"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

while [ "$ITERATION" -lt "$MAX_ITERATIONS" ]; do
  REMAINING=$(grep -c '^- \[ \]' IMPLEMENTATION_PLAN.md 2>/dev/null || echo "0")
  if [ "$REMAINING" -eq 0 ]; then
    echo "All tasks complete!"
    break
  fi

  echo ""
  echo "--- Iteration $((ITERATION + 1)) / $MAX_ITERATIONS ($REMAINING tasks remaining) ---"
  echo ""

  CODEX_ARGS=(exec --dangerously-bypass-approvals-and-sandbox)
  if [ -n "${CODEX_MODEL:-}" ]; then
    CODEX_ARGS+=(--model "$CODEX_MODEL")
  fi

  codex "${CODEX_ARGS[@]}" - < PROMPT_build.md

  ITERATION=$((ITERATION + 1))
  echo "--- Loop $ITERATION complete ---"
done

echo "Done. $ITERATION iterations executed."
