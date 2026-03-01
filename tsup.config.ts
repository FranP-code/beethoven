import { readFile } from 'node:fs/promises';
import type { Plugin } from 'esbuild';
import { defineConfig } from 'tsup';

const stripCliHashbangPlugin: Plugin = {
  name: 'strip-cli-hashbang',
  setup(build) {
    build.onLoad({ filter: /src\/cli\.ts$/ }, async (args) => {
      const source = await readFile(args.path, 'utf8');
      return {
        contents: source.replace(/^#![^\n]*\n/, ''),
        loader: 'ts',
      };
    });
  },
};

export default defineConfig({
  entry: ['src/cli.ts'],
  format: ['esm'],
  target: 'node20',
  outDir: 'dist',
  clean: true,
  banner: { js: '#!/usr/bin/env node' },
  esbuildPlugins: [stripCliHashbangPlugin],
});
