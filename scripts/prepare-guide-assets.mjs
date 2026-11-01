// Reuse the approved composition. Only static local markup is exported, never
// its preview script or mock closing screen. Run when the approved artwork changes.
import fs from 'node:fs/promises';
import path from 'node:path';
import postcss from 'postcss';
const root = path.resolve(import.meta.dirname, '..');
const preview = path.join(root, 'docs/guia-rapido/v1');
const source = await fs.readFile(path.join(preview, 'render.mjs'), 'utf8');
const dimensions = {};
for (const file of await fs.readdir(path.join(preview, 'assets'))) {
  if (!file.endsWith('.png')) continue;
  const bytes = await fs.readFile(path.join(preview, 'assets', file));
  dimensions[file.slice(0, -4)] = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}
const { slides, css } = new Function('dimensions',
  source.slice(source.indexOf('const paths='), source.indexOf('const html=')) + '\nreturn {slides,css};')(dimensions);
const output = path.join(root, 'public/guide');
await fs.mkdir(output, { recursive: true });
const artwork = slides.map(({name, accent, title, body, note, scene}) => {
  if (name === '06-widgets') body = body.replace('tarefas, navegador', 'tarefas, pastas, navegador');
  // The current shortcut is inserted as escaped text by the React component.
  scene = scene.replace('<kbd>Ctrl</kbd><span>+</span><kbd>Alt</kbd><span>+</span><kbd>D</kbd>', '{{shortcut}}')
    .replace('Atalho padrão. Você pode escolher outro nas Configurações.', 'Seu atalho atual. Você pode alterá-lo nas Configurações.');
  return {name, accent, title, body, note, scene: scene.replaceAll('src="assets/', 'src="/guide/')};
});
const used = new Set([...JSON.stringify(artwork).matchAll(/\/guide\/([\w-]+\.png)/g)].map(m => m[1]));
for (const file of used) await fs.copyFile(path.join(preview, 'assets', file), path.join(output, file));
await fs.writeFile(path.join(root, 'src/components/guide-artwork.json'), JSON.stringify(artwork, null, 2) + '\n');
const ast = postcss.parse(css);
ast.walkRules(rule => {
  if (/(^|[,\s])(?:html|body|\.stage|\.preview-|\.finished|\.render)/.test(rule.selector)) { rule.remove(); return; }
  rule.selectors = rule.selectors.map(s => `.quick-guide ${s}`);
});
await fs.writeFile(path.join(root, 'src/components/guide-artwork.css'),
  '/* Generated from the approved guide by scripts/prepare-guide-assets.mjs. */\n' + ast.toString());
console.log(`Prepared ${artwork.length} guide scenes and ${used.size} unchanged screenshot assets.`);
