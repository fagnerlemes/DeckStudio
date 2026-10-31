import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
const api = 'https://api.github.com/repos/fagnerlemes/DeckStudio';
const get = async (url) => {
  const response = await fetch(url, { headers: { 'User-Agent': 'DeckStudio-PatchValidation' }, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw Error(`HTTP ${response.status}`);
  return response;
};
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const release = await (await get(`${api}/releases/tags/v1.0.2`)).json();
const latest = await (await get(`${api}/releases/latest`)).json();
if (release.draft || release.prerelease || latest.tag_name !== 'v1.0.1') throw Error('Unexpected release/channel state');
const files = [];
for (const name of ['DeckStudio-1.0.2-Patch-Atual-x64.exe', 'LEIA-ME.md', 'SHA256SUMS.txt']) {
  const local = await fs.readFile(`output/1.0.2-atual/${name}`);
  const asset = release.assets.find(a => a.name === name);
  if (!asset || asset.size !== local.length || asset.digest !== `sha256:${hash(local)}`) throw Error(`Asset differs: ${name}`);
  const remote = Buffer.from(await (await get(asset.browser_download_url)).arrayBuffer());
  if (hash(remote) !== hash(local)) throw Error(`Download differs: ${name}`);
  files.push({ name, bytes: local.length, sha256: hash(local), url: asset.browser_download_url });
}
const feedUrl = 'https://github.com/fagnerlemes/DeckStudio/releases/latest/download/latest.json';
const feed = Buffer.from(await (await get(feedUrl)).arrayBuffer());
if (hash(feed) !== hash(await fs.readFile('output/1.0.1/latest.json'))) throw Error('Existing updater feed changed');
const readme = await (await get(`${api}/contents/README.md`)).json();
if (!Buffer.from(readme.content, 'base64').toString('utf8').includes('[Patch Atual 1.0.2]')) throw Error('README missing current patch');
const report = { passed: true, anonymousDownloads: true, release: release.html_url, latest: latest.tag_name, feedUrl, files, readmeSha: readme.sha };
await fs.writeFile('maintenance/github-patch-atual-1.0.2-verification.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
