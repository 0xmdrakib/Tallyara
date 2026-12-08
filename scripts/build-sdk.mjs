import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const sdk = 'packages/sdk';
const downloads = 'public/sdk';
const target = 'es2020';
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run with npm run sdk:build or npm run build.');

function run(args) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

await build({
  entryPoints: [sdk + '/src/index.ts', sdk + '/src/react.ts'],
  bundle: true,
  format: 'esm',
  outdir: sdk + '/dist',
  external: ['posthog-js', 'react'],
  target,
  minify: true,
});
await build({
  entryPoints: [sdk + '/src/index.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'Tallyara',
  outfile: downloads + '/tallyara.js',
  target,
  minify: true,
});
run(['node_modules/typescript/bin/tsc', '-p', sdk + '/tsconfig.json']);
run([npm, 'pack', './' + sdk, '--pack-destination', './' + downloads, '--silent']);

// Keep existing direct downloads and browser integrations working after the rename.
const legacy = 'outputs/sdk-compat';
await mkdir(legacy, { recursive: true });
await cp(sdk + '/dist', legacy + '/dist', { recursive: true });
await cp(sdk + '/LICENSE', legacy + '/LICENSE');
await cp(sdk + '/README.md', legacy + '/README.md');
const manifest = JSON.parse(await readFile(sdk + '/package.json', 'utf8'));
await writeFile(legacy + '/package.json', JSON.stringify({ ...manifest, name: '@orbit-analytics/sdk' }));
run([npm, 'pack', './' + legacy, '--pack-destination', './' + downloads, '--silent']);

const browserBundle = await readFile(downloads + '/tallyara.js', 'utf8');
await writeFile(downloads + '/orbit.js', browserBundle + '\nvar OrbitAnalytics = Tallyara;\n');

console.log('Tallyara browser bundle and typed SDK built.');
