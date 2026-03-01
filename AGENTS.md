# PROMPT: Rebuild `beethoven` -- Parallel Agent Workspace CLI in TypeScript

## OBJECTIVE

Build `bethooven`, a CLI tool that creates full, isolated copies of a git
repository so multiple AI agents or editors can work in parallel without
conflicts. This is a complete rewrite of an existing Python single-file tool.
The new version must be functionally identical in behavior but use a modern
TypeScript stack with scalable architecture and polished terminal UX.

## TECH STACK (strict)

- Runtime: Node.js >= 20 (use native `node:fs`, `node:path`, `node:child_process`, `node:crypto`)
- Language: TypeScript 5.x, strict mode, ESM modules (`"type": "module"` in `package.json`)
- CLI framework: `commander` (subcommand routing, argument parsing, help generation)
- Interactive prompts: `inquirer` (confirmations in `rm`, `cleanup`)
- Terminal styling: `chalk` for colors, `ora` for spinners, `cli-table3` for `list` output
- Build: `tsup` (bundle to single ESM entrypoint `dist/cli.js`)
- Package manager: pnpm
- Bin name: `bethooven` (declared in `package.json` `bin` field)
- No test framework required initially, but architecture must allow easy addition of vitest later

## ARCHITECTURE

```text
bethooven/
  package.json
  tsconfig.json
  tsup.config.ts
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

Each command file exports a single function that receives a `commander.Command`
and registers itself. `src/commands/index.ts` loops over all commands and calls
each registration function.

## COPY STRATEGY -- `rsync` / `cp -r` WITH IGNORE FILTERING

The old Python version used gitignore-aware filtering. The new version does not.
Instead it copies everything (including `.env`, untracked files, etc.) and only
skips matches from ignore patterns.

### Built-in default ignore patterns

```ts
const DEFAULT_IGNORE_PATTERNS: string[] = [
  "node_modules",
  ".next",
  ".nuxt",
  "dist",
  "build",
  ".turbo",
  ".cache",
  ".parcel-cache",
  "__pycache__",
  ".pytest_cache",
  "venv",
  ".venv",
  "env",
  "target",
  "vendor",
  ".gradle",
  ".idea",
  ".DS_Store",
  "*.pyc",
  ".terraform",
  ".angular",
  "coverage",
  ".svelte-kit",
  "out",
  ".vercel",
  ".netlify",
];
```

### `.beethovenignore`

At repo root; one pattern per line; `#` for comments; blank lines ignored.
Patterns are relative to repo root.

### `loadIgnorePatterns(sourceDir: string): string[]`

- Start with `DEFAULT_IGNORE_PATTERNS`
- If `<sourceDir>/.beethovenignore` exists, append parsed patterns
- Return merged list

### `copyDir(src: string, dst: string): void`

- Load ignore patterns via `loadIgnorePatterns(src)`
- Prefer `rsync -a` with repeated `--exclude=<pattern>`
- Fallback if `rsync` unavailable: `cp -r`, then delete ignored paths from destination
- Show `ora` spinner while copying

## WORKSPACE METADATA SCHEMA

File: `.beethoven-meta.json` (at workspace root, excluded via `.git/info/exclude`)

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

## SUBCOMMANDS -- EXACT SPECIFICATION

### `bethooven spawn [options]`

1. source = `process.cwd()`
2. Ensure inside a git work tree
3. Generate id via `shortId()`
4. Create `~/.bethooven/workspaces/<id>/`
5. `copyDir(source, wsDir)` with spinner
6. If `--from <ref>`: `git checkout <ref>` in workspace; on failure rollback and exit 1
7. If `--create/-b <branch>`: `git checkout -b <branch>`; on failure rollback and exit 1
8. If `--checkout/-c <branch>`: `git checkout <branch>`; on failure rollback and exit 1
9. `--create` and `--checkout` conflict
10. Write `.beethoven-meta.json`
11. Append `\n.beethoven-meta.json\n` to `.git/info/exclude`
12. Print summary: alias, path, branch, from ref, usage hints

### `bethooven list` / `ls`

1. Read all workspaces from `~/.bethooven/workspaces/`
2. For each, read metadata and compute `dirSize()`
3. Render `cli-table3` with columns: ALIAS, ID, BRANCH, SIZE, CREATED
4. If empty, print dim `No workspaces found.`

### `bethooven cd <alias|id>`

- Resolve by exact alias, exact id, or unique id prefix
- Print sentinel exactly: `__bethooven_cd:<path>`

### `bethooven exec <alias|id> <command...>`

- Resolve workspace
- Print sentinel exactly: `__bethooven_exec:<path>\n<command>`
- Use `.allowUnknownOption()` and `.passThroughOptions()`

### `bethooven open <alias|id> [--editor/-e <cmd>]`

- Resolve workspace
- Spawn `<editor> .` in workspace (`cwd = wsDir`), default `cursor`

### `bethooven diff <alias|id>`

- Resolve workspace, read `from_ref`
- Require `from_ref`
- Run:
  - `git diff <from_ref>..HEAD`
  - `git diff --cached`
  - `git diff`
- Print non-empty sections with colored headers
- If all empty: `No changes detected.`

### `bethooven patch <alias|id> [--dry-run]`

1. Resolve workspace; require source and `from_ref`
2. If workspace dirty, auto-commit:
   - `git add -A`
   - `git commit -m "bethooven: auto-commit uncommitted changes"`
3. Generate patch: `git diff <from_ref>..HEAD`
4. `--dry-run`: print patch and exit
5. Apply to source: `git apply --stat -` then `git apply -`
6. On failure, suggest: `bethooven patch --dry-run <id> | git apply --3way`

### `bethooven push <alias|id>`

- Resolve workspace, read branch from metadata
- Run `git push -u origin <branch>` with `stdio: 'inherit'`
- Show spinner before push

### `bethooven rm <alias|id> [--force/-f]`

- Resolve workspace
- If not force and dirty, prompt with inquirer:
  `Workspace <id> has uncommitted changes. Remove anyway?`
- Remove workspace dir

### `bethooven cleanup [--force/-f]`

- List workspaces
- If not force, print removal list and confirm via inquirer
- Remove all workspace dirs and print progress

### `bethooven help` / no command

- Styled help with all commands and usage examples
- No command => exit code 1
- Explicit help => exit code 0

## CRITICAL BEHAVIORS TO PRESERVE EXACTLY

1. Ignore-based copy with `rsync --exclude` and `cp -r` fallback
2. Workspace resolution by alias, exact id, or unique id prefix (with ambiguity errors)
3. Alias generation `<basename>_N` with increment
4. Exact sentinel protocol for `cd`/`exec`
5. `.beethoven-meta.json` added to `.git/info/exclude`, not `.gitignore`
6. `.beethovenignore` itself must be excluded from copied workspace
7. `patch` auto-commit message must be exact
8. Spawn rollback on git op failures
9. `from_ref` captured after optional `--from` checkout and before branch switch/create

## UX POLISH

- Use `chalk.bold.cyan` for command names and `chalk.dim` for secondary info
- Use `ora` spinners during copy and push
- Use `cli-table3` for `list`
- Errors prefixed with `chalk.red.bold("Error:")` to stderr
- Spawn success prints clear summary with path/branch/hints

## NPM PUBLISHING

### package.json identity

```json
{
  "name": "bethooven",
  "version": "0.1.0",
  "description": "Parallel Agent Workspace Tool - run multiple agents in isolated repo copies",
  "type": "module",
  "bin": { "bethooven": "./dist/cli.js" },
  "files": ["dist", "README.md", "LICENSE"],
  "engines": { "node": ">=20" },
  "keywords": ["cli", "git", "workspace", "parallel", "agents"],
  "license": "MIT",
  "repository": { "type": "git", "url": "git+https://github.com/<owner>/bethooven.git" },
  "scripts": {
    "build": "tsup",
    "dev": "tsup --watch"
  }
}
```

### Shebang requirement

- `src/cli.ts` first line must be `#!/usr/bin/env node`
- `tsup.config.ts` must include `banner: { js: '#!/usr/bin/env node' }`
- Verify: `head -1 dist/cli.js` prints shebang

### Node compatibility

Published package must run on plain Node.js >=20 and use only Node stdlib at runtime.

### GitHub Action `.github/workflows/publish.yml`

```yaml
name: Publish to npm

on:
  push:
    tags:
      - 'v*'

permissions:
  contents: read

jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v4
        with:
          version: latest

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          registry-url: 'https://registry.npmjs.org'
          cache: 'pnpm'

      - run: pnpm install --frozen-lockfile
      - run: pnpm run build

      - name: Verify shebang
        run: head -1 dist/cli.js | grep -q '#!/usr/bin/env node'

      - run: npm publish
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}
```

## INSTALL SCRIPT

`install.sh` must:

1. check node >= 20 and pnpm
2. run `pnpm install && pnpm run build`
3. symlink `dist/cli.js` to `/usr/local/bin/bethooven` (sudo)
4. print shell integration function for `~/.zshrc` (sentinel parser for cd/exec)

## TSCONFIG ESSENTIALS

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "outDir": "dist",
    "rootDir": "src",
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true
  },
  "include": ["src"]
}
```

## TSUP CONFIG

```ts
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/cli.ts'],
  format: ['esm'],
  target: 'node20',
  outDir: 'dist',
  clean: true,
  banner: { js: '#!/usr/bin/env node' },
});
```

## COMMIT PLAN

Follow this exact sequence; each commit must compile and use the exact message.

1. `feat: initialize project with pnpm and typescript config`
2. `feat: add core type definitions and constants`
3. `feat: add error handling utilities`
4. `feat: add id generation and filesystem helpers`
5. `feat: add git wrapper functions`
6. `feat: add ignore pattern loading with .beethovenignore support`
7. `feat: add workspace copy with rsync and cp -r fallback`
8. `feat: add workspace metadata and resolution logic`
9. `feat: implement spawn command`
10. `feat: implement list command`
11. `feat: implement cd and exec commands`
12. `feat: implement open command`
13. `feat: implement diff command`
14. `feat: implement patch command`
15. `feat: implement push command`
16. `feat: implement rm and cleanup commands`
17. `feat: add styled help output and CLI entrypoint polish`
18. `feat: add build script and install.sh`
19. `docs: add README with usage, installation, and architecture overview`
20. `ci: add github action to build and publish to npm registry`

Build the complete tool. Do not skip TODOs. Do one task per run.
