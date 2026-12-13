// Unit tests for the pure logic (tests/*.test.ts), run with Node's built-in test runner. No test package needed:
// esbuild (already a dependency of wrangler) bundles each test with the `@/` path from tsconfig, packages stay external.
// Run: npm test   (also runs the Task 1 checks)
import { build } from 'esbuild';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const tests = readdirSync('tests').filter((f) => f.endsWith('.test.ts') && (!process.env.ONLY || f.includes(process.env.ONLY)));
// Built inside node_modules so the external packages resolve from there.
const dir = join('node_modules', '.cache', 'hnhv-test');
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
await build({
  entryPoints: tests.map((f) => join('tests', f)), outdir: dir, outExtension: { '.js': '.mjs' },
  bundle: true, format: 'esm', platform: 'node', packages: 'external', logLevel: 'error',
  // Node's ESM loader wants the file extension on Next's subpaths (next/link, next/headers); the bundle keeps them as-is.
  plugins: [{ name: 'next-ext', setup: (b) => b.onResolve({ filter: /^next\/[a-z-]+$/ }, (a) => ({ path: a.path + '.js', external: true })) }],
});
const files = readdirSync(dir).filter((f) => f.endsWith('.mjs')).map((f) => join(dir, f));
// node --test skips anything under node_modules, so each file runs on its own (node:test still reports it).
let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ['--test-reporter=spec', f], { stdio: 'inherit' });
  if (r.status !== 0) failed++;
}
process.exit(failed ? 1 : 0);
