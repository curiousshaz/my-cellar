import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

const template = fs.readFileSync(path.join(here, 'template.html'), 'utf8');
const css = ['site.css', 'app-base.css', 'app-overlays.css']
  .map((name) => fs.readFileSync(path.join(here, name), 'utf8'))
  .join('\n\n');
const js = fs.readFileSync(path.join(here, 'app.js'), 'utf8');

const html = template
  .replace('/*__CSS__*/', () => css)
  .replace('/*__JS__*/', () => js);

const out = path.join(root, 'index.html');
fs.writeFileSync(out, html, 'utf8');
console.log(`Built ${out} (${Buffer.byteLength(html)} bytes)`);
