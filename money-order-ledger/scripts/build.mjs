import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const cashOutHtml = readFileSync(new URL('../public/cash-out.html', import.meta.url), 'utf8');

await build({
  absWorkingDir: fileURLToPath(new URL('..', import.meta.url)),
  entryPoints: ['boot.mjs'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: 'server.mjs',
  external: ['pg', '@electric-sql/pglite'],
  define: {
    'globalThis.__PAGE_HTML__': JSON.stringify(html),
    'globalThis.__CASH_HTML__': JSON.stringify(cashOutHtml),
  },
});
