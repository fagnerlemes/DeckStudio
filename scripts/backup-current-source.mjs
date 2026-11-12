// Builds a recovery archive locally. Upload/replacement is a separate verified step.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const root = process.cwd();
const version = JSON.parse(await fs.readFile('package.json', 'utf8')).version;
const revision = version === '1.1.8' ? 5 : version === '1.2.0' ? 6 : 1;
const output = path.join(root, 'output', `source-${version}-${Date.now()}`);
const stage = path.join(output, 'DeckStudio');
await fs.mkdir(stage, { recursive: true });
const excluded = new Set(['target', 'node_modules', 'bin', 'obj', 'gen', '.git', 'private', '.cache']);
const files = [];
async function copy(relative) {
  const source = path.join(root, relative);
  const stat = await fs.lstat(source);
  if (stat.isSymbolicLink()) throw Error(`Refusing reparse point: ${relative}`);
  if (stat.isDirectory()) {
    for (const name of await fs.readdir(source)) {
      if (!excluded.has(name)) await copy(path.join(relative, name));
    }
  } else if (stat.isFile()) {
    if (/\.(key|pfx|p12|pem|log|local|tsbuildinfo)$/i.test(relative) || path.basename(relative).startsWith('.env')) return;
    const bytes = await fs.readFile(source);
    const destination = path.join(stage, relative);
    await fs.mkdir(path.dirname(destination), { recursive: true });
    await fs.writeFile(destination, bytes);
    files.push({ path: relative.replaceAll('\\', '/'), size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
  }
}
for (const folder of ['src','src-tauri','public','packaging','scripts','tests','sensor-reader','third-party']) await copy(folder);
for (const entry of await fs.readdir(root, { withFileTypes: true })) {
  if (entry.isFile() && /\.(md|json|toml|ts|html|svg)$/.test(entry.name)) await copy(entry.name);
}
for (const name of ['.gitignore','.prettierignore']) await copy(name);
for (const name of await fs.readdir(path.join(root,'docs'))) if (name.endsWith('.md')) await copy(path.join('docs',name));
await copy('docs/guia-rapido');
// Exact preceding/current artifacts are required to produce and verify deltas.
await copy('releases/1.1.5');
await copy('releases/1.1.6');
await copy('releases/1.1.7');
await copy(`releases/${version}`);
if (version !== '1.1.8') await copy('releases/1.1.8');
if (['1.1.8','1.1.9','1.2.0'].includes(version)) await copy('releases/1.1.8-rev2');
if (['1.1.8','1.1.9','1.2.0'].includes(version)) await copy('releases/1.1.8-rev3');
if (['1.1.8','1.1.9','1.2.0'].includes(version)) await copy('releases/1.1.8-rev4');
if (['1.1.8','1.1.9','1.2.0'].includes(version)) await copy('releases/1.1.8-rev5');
if (version === '1.2.0') await copy('releases/1.1.9');
if (version === '1.2.0') await copy('releases/1.2.0-fix1');
if (version === '1.2.0') await copy('releases/1.2.0-fix2');
if (version === '1.2.0') await copy('releases/1.2.0-fix3');
if (version === '1.2.0') await copy('releases/1.2.0-fix4');
if (version === '1.2.0') await copy('releases/1.2.0-fix5');
const manifest = { version, revision, createdAt: new Date().toISOString(), gitHead: execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true}).trim(), workingTreeSnapshot: true, files };
await fs.writeFile(path.join(stage,'SOURCE-MANIFEST.json'), JSON.stringify(manifest,null,2));
await fs.writeFile(path.join(stage,'RECUPERACAO.md'), `# Recuperação do Deck Studio ${version}\n\nExtraia este arquivo com 7-Zip. Esta é uma cópia do estado atual dos arquivos, incluindo alterações ainda não commitadas. SOURCE-MANIFEST.json registra SHA256 de cada arquivo.\n\nRequisitos: Windows x64, Node/npm, Rust/MSVC conforme rust-toolchain.toml e .NET SDK para sensores. Rode npm ci; recursos compilados necessários estão em src-tauri/sensors, game-monitor e keyboard. Scripts prepare-sensors.ps1 e build-shortcut-host.ps1 regeneram os auxiliares. npm run build e npm run tauri -- build --no-bundle recompilam o programa. O Tauri restaura o NSIS oficial durante o bundle, caso ausente. Bases exatas 1.1.5, 1.1.6, 1.1.7 e ${version} incluídas para futuros deltas.\n\nChaves privadas, histórico .git, toolchains, caches, instalações de teste e dados pessoais do painel não estão neste arquivo. A chave de assinatura precisa de backup separado e protegido para publicar atualizações reconhecidas pelas instalações existentes. Testes históricos que dependem de test-results precisam recriar suas fixtures isoladas.\n`);
for (const file of files) {
  const bytes = await fs.readFile(path.join(stage,file.path));
  if (createHash('sha256').update(bytes).digest('hex') !== file.sha256) throw Error(`Copy mismatch: ${file.path}`);
}
const zip = path.join(output,'DeckStudio-fonte-atual.7z');
const sevenZip = 'C:\\Program Files\\7-Zip\\7z.exe';
execFileSync(sevenZip,['a','-t7z','-mx=7',zip,'DeckStudio'],{cwd:output,windowsHide:true,stdio:'pipe'});
execFileSync(sevenZip,['t',zip],{windowsHide:true,stdio:'pipe'});
const bytes = await fs.readFile(zip);
const receipt = { version, revision, zip, fileCount: files.length, size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), md5: createHash('md5').update(bytes).digest('hex'), cloudVerified:false };
await fs.writeFile(path.join(output,'SOURCE-RECEIPT.json'),JSON.stringify(receipt,null,2));
console.log(JSON.stringify(receipt,null,2));


