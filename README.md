# bethooven

Parallel Agent Workspace Tool for creating isolated git repository copies so multiple agents or editors can work in parallel without conflicts.

## Why bethooven

- Creates full workspace copies under `~/.bethooven/workspaces/<id>`.
- Preserves untracked files and env files by default.
- Uses ignore-based filtering (`.beethovenignore` + built-in defaults).
- Resolves workspaces by alias, full id, or unique id prefix.
- Supports shell sentinel protocol for ergonomic `cd` and `exec` workflows.

## Requirements

- Node.js >= 20
- pnpm
- git
- `rsync` optional (preferred for faster filtered copy); falls back to `cp -r`

## Installation

### Local development install

```bash
pnpm install
pnpm run build
```

Run the CLI directly:

```bash
node dist/cli.js --help
```

Note: `cd` and `exec` need shell integration. Calling `node dist/cli.js cd ...` or
`node dist/cli.js exec ...` only prints sentinels and cannot change your parent shell.

### System install helper

`install.sh` performs:

1. Node.js and pnpm checks
2. `pnpm install --config.confirmModulesPurge=false && pnpm run build` (non-interactive for repeat debug runs)
3. Symlink to `/usr/local/bin/bethooven` (reuses existing link when already current)
4. Writes shell wrapper to `~/.bethooven/shell.zsh`
5. Upserts a managed source block in `~/.zshrc` (safe to rerun without duplicates)

```bash
./install.sh
```

The script is idempotent and intended for repeat debug runs after local changes.

## Shell integration (`cd` and `exec`)

`bethooven cd` and `bethooven exec` emit sentinel lines. `install.sh` now installs the wrapper automatically, but if you prefer manual setup this is the function content:

```bash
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
```

## Usage

```bash
bethooven <command> [options]
```

### Core commands

- `bethooven spawn [--alias <name>] [--from <ref>] [--create <branch> | --checkout <branch>]`
  Creates a new workspace copy, optionally checks out a ref, then creates/checks out a branch.
- `bethooven list` / `bethooven ls`
  Lists workspaces with alias, id, branch, size, and created timestamp.
- `bethooven cd <alias|id>`
  Emits `__bethooven_cd:<path>` sentinel for shell wrapper handling.
- `bethooven exec <alias|id> <command...>`
  Emits `__bethooven_exec:<path>\n<command>` sentinel for shell wrapper handling.
- `bethooven open <alias|id> [--editor <cmd>]`
  Opens workspace in editor (default: `cursor`).
- `bethooven diff <alias|id>`
  Shows:
  - `git diff <from_ref>..HEAD`
  - `git diff --cached`
  - `git diff`
- `bethooven patch <alias|id> [--dry-run]`
  Auto-commits dirty workspace changes, generates patch from `from_ref..HEAD`, then applies to source repo.
- `bethooven push <alias|id>`
  Pushes workspace branch with `git push -u origin <branch>`.
- `bethooven rm <alias|id> [--force]`
  Removes one workspace (prompts if dirty unless forced).
- `bethooven cleanup [--force]`
  Removes all workspaces (prompts unless forced).

## Example workflow

```bash
# Create workspace from current repo
bethooven spawn --from main --create feat/agent-a

# Show workspaces
bethooven list

# Enter workspace (requires shell integration)
bethooven cd myrepo_1

# Run a command inside workspace (requires shell integration)
bethooven exec myrepo_1 pnpm test -- --watch

# Inspect and bring changes back
bethooven diff myrepo_1
bethooven patch myrepo_1
```

## Ignore behavior

Copy includes everything by default, then excludes patterns.

Pattern sources:

1. Built-in defaults (for heavy/generated directories)
2. Optional `.beethovenignore` at source repo root
3. `.beethovenignore` file itself is excluded from workspace copy

Built-in patterns:

```txt
node_modules
.next
.nuxt
dist
build
.turbo
.cache
.parcel-cache
__pycache__
.pytest_cache
venv
.venv
env
target
vendor
.gradle
.idea
.DS_Store
*.pyc
.terraform
.angular
coverage
.svelte-kit
out
.vercel
.netlify
```

## Workspace metadata

Each workspace contains `.beethoven-meta.json`:

```ts
interface WorkspaceMeta {
  id: string;
  alias: string;
  source: string;
  created_at: string;
  from_ref: string | null;
  from_branch: string | null;
  branch: string | null;
}
```

The metadata file is appended to `.git/info/exclude` in the workspace (not `.gitignore`).

## Architecture overview

```text
src/
  cli.ts
  commands/
    spawn.ts
    list.ts
    cd.ts
    exec.ts
    open.ts
    diff.ts
    patch.ts
    push.ts
    rm.ts
    cleanup.ts
    index.ts
  lib/
    git.ts
    workspace.ts
    copy.ts
    ignore.ts
    fs-utils.ts
    id.ts
    types.ts
    constants.ts
    errors.ts
```

- `cli.ts`: command registration, help output, global error handling
- `commands/*`: one file per subcommand
- `lib/*`: shared git/process/fs/copy/metadata utilities

## Build

```bash
pnpm run build
```

The build emits `dist/cli.js` with a Node shebang and ESM output for Node 20+.
