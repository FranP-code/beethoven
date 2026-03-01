# Bethooven TypeScript Rewrite -- Implementation Plan

Full specification: see AGENTS.md

## Tasks

- [x] 1. `feat: initialize project with pnpm and typescript config` -- pnpm init, package.json, tsconfig.json, tsup.config.ts, .gitignore, install all deps (commander chalk ora inquirer cli-table3 tsup typescript @types/node @types/inquirer), empty src/cli.ts with shebang and placeholder, must run: pnpm run build && node dist/cli.js
- [x] 2. `feat: add core type definitions and constants` -- src/lib/types.ts (WorkspaceMeta interface, arg types), src/lib/constants.ts (WORKSPACES_DIR, sentinels, DEFAULT_IGNORE_PATTERNS, default editor)
- [x] 3. `feat: add error handling utilities` -- src/lib/errors.ts (BeethovenError class, exitWithError helper)
- [x] 4. `feat: add id generation and filesystem helpers` -- src/lib/id.ts (shortId), src/lib/fs-utils.ts (ensureWorkspacesDir, dirSize, humanSize)
- [x] 5. `feat: add git wrapper functions` -- src/lib/git.ts (runGit, getCurrentRef, getCurrentBranch)
- [x] 6. `feat: add ignore pattern loading with .beethovenignore support` -- src/lib/ignore.ts (loadIgnorePatterns, merges defaults + .beethovenignore)
- [x] 7. `feat: add workspace copy with rsync and cp -r fallback` -- src/lib/copy.ts (copyDir with rsync --exclude, fallback logic)
- [x] 8. `feat: add workspace metadata and resolution logic` -- src/lib/workspace.ts (readMeta, writeMeta, listWorkspaces, resolveWorkspace, nextAlias)
- [x] 9. `feat: implement spawn command` -- src/commands/spawn.ts, wire into src/cli.ts via src/commands/index.ts, full flow: copy, git ops, metadata, exclude file, rollback on failure
- [x] 10. `feat: implement list command` -- src/commands/list.ts (with cli-table3 formatted output, ls alias)
- [x] 11. `feat: implement cd and exec commands` -- src/commands/cd.ts, src/commands/exec.ts, sentinel protocol, passthrough args for exec
- [x] 12. `feat: implement open command` -- src/commands/open.ts (spawn editor, --editor flag)
- [x] 13. `feat: implement diff command` -- src/commands/diff.ts (three-way diff: committed, staged, unstaged)
- [x] 14. `feat: implement patch command` -- src/commands/patch.ts (auto-commit, generate diff, apply to source, --dry-run)
- [x] 15. `feat: implement push command` -- src/commands/push.ts (push -u origin branch)
- [x] 16. `feat: implement rm and cleanup commands` -- src/commands/rm.ts, src/commands/cleanup.ts, inquirer confirmations, --force flag
- [x] 17. `feat: add styled help output and CLI entrypoint polish` -- custom help text with usage examples, chalk formatting, exit code 0 for help, 1 for no command
- [x] 18. `feat: add build script and install.sh` -- pnpm build config in package.json scripts, install.sh with node/pnpm check, build, symlink, shell integration output
- [x] 19. `docs: add README with usage, installation, and architecture overview`
- [x] 20. `ci: add github action to build and publish to npm registry` -- .github/workflows/publish.yml, triggered on version tags (v\*), runs pnpm install + pnpm run build, publishes to npm with NPM_TOKEN secret. Ensure package.json has `"name": "bethooven"`, `"bin": { "bethooven": "./dist/cli.js" }`, `"files": ["dist"]`. Shebang `#!/usr/bin/env node`. Package must work with both `npx bethooven` and `npm i -g bethooven`.
