# bethooven

CLI that makes isolated copies of a git repository so several agents or editors can work in parallel. User docs are in `README.md`.

## Verify a change

There is no test suite or linter, and no CI runs on pull requests, so check locally:

```bash
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit   # type check; `pnpm run build` does not check types
pnpm run build           # writes dist/cli.js
```

Then try the commands you touched in a throwaway repo, with a temporary `HOME`:

```bash
CLI="$PWD/dist/cli.js"; T=$(mktemp -d)
git init -q "$T/repo" && cd "$T/repo"
git config user.name test && git config user.email test@example.com
git commit -q --allow-empty -m init
HOME="$T" node "$CLI" spawn
HOME="$T" node "$CLI" list
```

- Workspaces live in `~/.bethooven/workspaces`. With your real `HOME`, `rm -f` and `cleanup -f` delete real workspaces, including uncommitted work.
- Do not run `spawn` from a linked git worktree (where `.git` is a file, as in worktrees made by agent tools). Git commands in the copy act on the original, so `--from`, `--create` and `--checkout` switch its branch, and `spawn` then fails.

## Behavior to keep

- Both spellings are in use, so don't normalize them: `bethooven` (package, command, `~/.bethooven`, sentinels) and `beethoven` (repo, `.beethoven-meta.json`, `.beethovenignore`).
- Copies include `.env` and untracked files on purpose. Filtering uses the built-in patterns plus `.beethovenignore`, not `.gitignore`, and `.beethovenignore` itself is not copied.
- The metadata file is excluded through the workspace's `.git/info/exclude`, not `.gitignore`.
- `cd` and `exec` print only `__bethooven_cd:<path>` or `__bethooven_exec:<path>\n<command>` on stdout. A zsh function parses these; it is written out in both `install.sh` and `README.md`, so change them together.
- That function captures stdout for every command, so prompts and live output written to stdout stay hidden until the command exits.
- `spawn` removes the new workspace if a git step fails. `from_ref` is recorded after `--from` and before `--create` or `--checkout`.
- The `patch` auto-commit message is exactly `bethooven: auto-commit uncommitted changes`.
- Workspaces resolve by alias, exact id or unique id prefix (ambiguity is an error). The default alias is `<source-basename>_N`.

## Gotchas

- `src/cli.ts` has a shebang and tsup adds one as a banner. The plugin in `tsup.config.ts` strips the source one; without it `dist/cli.js` gets two and does not start.
- `README.md` repeats the command list, ignore patterns and metadata schema; update it when they change.

## Run only when asked

- `./install.sh` uses `sudo` to link `/usr/local/bin/bethooven` to this checkout and edits `~/.zshrc`.
- `./loop.sh` is left over from the initial build. It runs `codex` with approvals and sandbox off, and its "all tasks complete" check is broken, so it keeps going up to its iteration limit (20 by default).
- Pushing a `v*` tag runs `.github/workflows/publish.yml`, which is set up to publish to npm.

## History

Commit subjects follow `type: summary` (`feat:`, `docs:`, `ci:`).

The original build spec, referred to by `PROMPT_build.md` and `IMPLEMENTATION_PLAN.md`, is at `git show a90879a:AGENTS.md`. That build is finished and the spec is out of date; where they differ, follow the code.
