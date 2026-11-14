// Prepara o pacote do instalador COMPLETO (sem patch) a partir de `npm run package`.
// Uso: node scripts/prepare-full-release.mjs [--notes "texto das novidades"]
// Saida: output/<versao>-full/ (nao publica nada, nao instala nada).
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, createPublicKey, verify } from 'node:crypto';

const sha = (b) => createHash('sha256').update(b).digest('hex').toUpperCase();
const json = async (p) => JSON.parse(await fs.readFile(p, 'utf8'));

const pkg = await json('package.json');
const conf = await json('src-tauri/tauri.conf.json');
const version = pkg.version;
if (conf.version !== version) throw Error(`Versao diferente: package ${version} x tauri ${conf.version}`);

const argNotes = process.argv.includes('--notes') ? process.argv[process.argv.indexOf('--notes') + 1] : null;
const notes = argNotes ?? `Deck Studio ${version}: atualizacao acumulada. Consulte docs/RELEASE-${version}.md para as novidades.`;

const bundle = 'src-tauri/target/release/bundle/nsis';
const built = `Deck Studio_${version}_x64-setup.exe`;
const setup = `DeckStudio-${version}-x64-setup.exe`; // o latest.json aponta para este nome
const out = path.resolve('output', `${version}-full`);
await fs.mkdir(out, { recursive: true });

const bytes = await fs.readFile(path.join(bundle, built));
const signature = (await fs.readFile(path.join(bundle, built + '.sig'), 'utf8')).trim();

// Confere a assinatura contra a chave publica embutida no app (mesma logica do 1.1.5)
const pubkey = conf.plugins.updater.pubkey;
const pk = Buffer.from(Buffer.from(pubkey, 'base64').toString().trim().split(/\r?\n/)[1], 'base64');
const lines = Buffer.from(signature, 'base64').toString().trim().split(/\r?\n/);
const sig = Buffer.from(lines[1], 'base64');
if (pk.length !== 42 || sig.length !== 74 || !pk.subarray(2, 10).equals(sig.subarray(2, 10))) throw Error('Chave de assinatura diferente da embutida no app');
const key = createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), pk.subarray(10)]), format: 'der', type: 'spki' });
const alg = sig.subarray(0, 2).toString();
if (!['Ed', 'ED'].includes(alg)) throw Error('Algoritmo de assinatura desconhecido');
const payload = alg === 'ED' ? createHash('blake2b512').update(bytes).digest() : bytes;
if (!verify(null, payload, key, sig.subarray(10))) throw Error('Assinatura do instalador invalida');
if (!verify(null, Buffer.concat([sig.subarray(10), Buffer.from(lines[2].slice(17))]), key, Buffer.from(lines[3], 'base64'))) throw Error('Assinatura do comentario invalida');
if (!lines[2].includes(`version:${version}`)) throw Error('Versao assinada diferente');
const bad = Buffer.from(payload); bad[0] ^= 1;
if (verify(null, bad, key, sig.subarray(10))) throw Error('Controle negativo falhou');

await fs.writeFile(path.join(out, setup), bytes);
await fs.writeFile(path.join(out, setup + '.sig'), signature);
await fs.writeFile(path.join(out, 'latest.json'), JSON.stringify({
  version, notes, pub_date: new Date().toISOString(),
  platforms: { 'windows-x86_64': { signature, url: `https://github.com/fagnerlemes/DeckStudio/releases/download/v${version}/${setup}` } },
}, null, 2));

const files = [];
for (const name of [setup, setup + '.sig', 'latest.json']) {
  const b = await fs.readFile(path.join(out, name));
  files.push({ name, bytes: b.length, sha256: sha(b) });
}
await fs.writeFile(path.join(out, 'SHA256SUMS.txt'), files.map((f) => `${f.sha256}  ${f.name}`).join('\r\n') + '\r\n');
console.log(JSON.stringify({ version, signatureVerified: true, negativeControlPassed: true, published: false, out, files }, null, 2));
