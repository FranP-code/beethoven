#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v node >/dev/null 2>&1; then
  echo "Error: node is required (>= 20)." >&2
  exit 1
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]")"
if [[ -z "${NODE_MAJOR}" ]] || ! [[ "${NODE_MAJOR}" =~ ^[0-9]+$ ]] || (( NODE_MAJOR < 20 )); then
  echo "Error: node >= 20 is required. Found: $(node -v)" >&2
  exit 1
fi

if ! command -v pnpm >/dev/null 2>&1; then
  echo "Error: pnpm is required. Install it from https://pnpm.io/installation" >&2
  exit 1
fi

cd "${SCRIPT_DIR}"

echo "Installing dependencies and building..."
pnpm install
pnpm run build

echo "Linking bethooven binary to /usr/local/bin/bethooven..."
sudo ln -sf "${SCRIPT_DIR}/dist/cli.js" /usr/local/bin/bethooven

cat <<'SNIPPET'

Add this function to your ~/.zshrc for cd/exec sentinel support:

bethooven() {
  local output status
  output="$(command bethooven "$@")"
  status=$?

  if [[ "$output" == __bethooven_cd:* ]]; then
    local target="${output#__bethooven_cd:}"
    builtin cd "$target"
    return $?
  fi

  if [[ "$output" == __bethooven_exec:* ]]; then
    local header="${output%%$'\n'*}"
    local target="${header#__bethooven_exec:}"
    local cmd=""

    if [[ "$output" == *$'\n'* ]]; then
      cmd="${output#*$'\n'}"
    fi

    (
      cd "$target" || exit 1
      eval "$cmd"
    )
    return $?
  fi

  if [[ -n "$output" ]]; then
    print -r -- "$output"
  fi

  return $status
}

SNIPPET

echo "Installation complete."
