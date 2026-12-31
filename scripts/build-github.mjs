import { copyFile, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../dist/index.html', import.meta.url));
const target = fileURLToPath(new URL('../docs/index.html', import.meta.url));
const noJekyll = fileURLToPath(new URL('../docs/.nojekyll', import.meta.url));

await copyFile(source, target);
await writeFile(noJekyll, '');
const { size } = await stat(target);

console.log(`GitHub Pages page ready: docs/index.html (${(size / 1024).toFixed(1)} kB, self-contained)`);
