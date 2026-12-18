import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

await mkdir('dist', { recursive: true });

async function page(entry, shell, out, stylesheet = 'src/styles.css') {
  const css = await readFile(stylesheet, 'utf8');
  const define = {};
  if (entry === 'src/tank-main.js') {
    // Keep the local worker in the single-file tank, including file:// use.
    const worker = await build({ entryPoints: ['src/stability-worker.js'], bundle: true, minify: true,
      target: 'es2020', write: false, legalComments: 'none' });
    define.__STABILITY_WORKER__ = JSON.stringify(worker.outputFiles[0].text);
  }
  const res = await build({
    define,
    entryPoints: [entry],
    bundle: true,
    format: 'iife',
    minify: true,
    target: 'es2020',
    write: false,
    legalComments: 'none',
  });
  const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html = (await readFile(shell, 'utf8')).replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);
  for (const f of [out].flat()) {
    await writeFile(f, html);
    console.log(`${f}  ${(html.length / 1024).toFixed(0)} KB`);
  }
}

// index.html is the same hull page, so the servo-box page's back link works from dist/ too.
await page('src/main.js', 'src/index.html', ['dist/tow-boogie-v2-hull-concept.html', 'dist/index.html']);
await page('src/servobox-main.js', 'src/servobox.html', 'dist/servo-box.html');
await page('src/tank-main.js', 'src/tank.html', 'dist/towing-tank.html', 'src/tank.css');
