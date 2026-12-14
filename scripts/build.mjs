import { build } from 'esbuild';
import { cp, rm, mkdir } from 'node:fs/promises';
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });
await build({ entryPoints: ['src/sport-plot.js'], outfile: 'dist/sport-plot.mjs', bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'eof' });
await cp('node_modules/chart.js/LICENSE.md','dist/chartjs-LICENSE.md');
console.log('MatchIntel PWA build concluído em dist/');
