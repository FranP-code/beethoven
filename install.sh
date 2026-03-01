#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BIN_PATH="/usr/local/bin/bethooven"
LINK_TARGET="${SCRIPT_DIR}/dist/cli.js"
SHELL_DIR="${HOME}/.bethooven"
SHELL_FILE="${SHELL_DIR}/shell.zsh"
ZSHRC_FILE="${HOME}/.zshrc"
ZSHRC_BEGIN="# >>> bethooven shell integration >>>"
ZSHRC_END="# <<< bethooven shell integration <<<"

ensure_command() {
  local cmd="$1"
  local err="$2"
  if ! command -v "${cmd}" >/dev/null 2>&1; then
    echo "${err}" >&2
    exit 1
  fi
}

write_shell_wrapper() {
  mkdir -p "${SHELL_DIR}"
  cat > "${SHELL_FILE}" <<'EOF'
bethooven() {
  local output exit_code
  output="$(command bethooven "$@")"
  exit_code=$?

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

  return $exit_code
}
EOF
}

upsert_zshrc_integration() {
  touch "${ZSHRC_FILE}"

  if grep -Fq "${ZSHRC_BEGIN}" "${ZSHRC_FILE}" && grep -Fq "${ZSHRC_END}" "${ZSHRC_FILE}"; then
    local tmp_file
    tmp_file="$(mktemp)"
    awk -v begin="${ZSHRC_BEGIN}" -v end="${ZSHRC_END}" '
      $0 == begin { skip = 1; next }
      skip && $0 == end { skip = 0; next }
      !skip { print }
    ' "${ZSHRC_FILE}" > "${tmp_file}"
    mv "${tmp_file}" "${ZSHRC_FILE}"
  fi

  cat >> "${ZSHRC_FILE}" <<EOF

${ZSHRC_BEGIN}
if [[ -f "\$HOME/.bethooven/shell.zsh" ]]; then
  source "\$HOME/.bethooven/shell.zsh"
fi
${ZSHRC_END}
EOF
}

link_binary() {
  if [[ -L "${BIN_PATH}" ]] && [[ "$(readlink "${BIN_PATH}" 2>/dev/null || true)" == "${LINK_TARGET}" ]]; then
    echo "bethooven binary link already up to date."
    return
  fi

  echo "Linking bethooven binary to ${BIN_PATH}..."
  sudo ln -sfn "${LINK_TARGET}" "${BIN_PATH}"
}

ensure_command "node" "Error: node is required (>= 20)."

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]")"
if [[ -z "${NODE_MAJOR}" ]] || ! [[ "${NODE_MAJOR}" =~ ^[0-9]+$ ]] || (( NODE_MAJOR < 20 )); then
  echo "Error: node >= 20 is required. Found: $(node -v)" >&2
  exit 1
fi

ensure_command "pnpm" "Error: pnpm is required. Install it from https://pnpm.io/installation"

cd "${SCRIPT_DIR}"

echo "Installing dependencies and building..."
pnpm install --config.confirmModulesPurge=false
pnpm run build

if [[ ! -x "${LINK_TARGET}" ]]; then
  echo "Error: build did not produce an executable at ${LINK_TARGET}" >&2
  exit 1
fi

link_binary
write_shell_wrapper
upsert_zshrc_integration

cat <<EOF
Shell integration updated:
  wrapper file: ${SHELL_FILE}
  zsh profile: ${ZSHRC_FILE}
Open a new shell (or run: source ~/.zshrc) to pick up updates.
EOF

echo "Installation complete."
