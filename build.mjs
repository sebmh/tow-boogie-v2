import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const res = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  target: 'es2020',
  write: false,
  legalComments: 'none',
});
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = await readFile('src/styles.css', 'utf8');
const html = (await readFile('src/index.html', 'utf8'))
  .replace('/*__CSS__*/', () => css)
  .replace('/*__JS__*/', () => js);
await mkdir('dist', { recursive: true });
await writeFile('dist/tow-boogie-v2-hull-concept.html', html);
console.log(`dist/tow-boogie-v2-hull-concept.html  ${(html.length / 1024).toFixed(0)} KB`);
