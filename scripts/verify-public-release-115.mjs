import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root='https://api.github.com/repos/fagnerlemes/DeckStudio';
const sha=b=>createHash('sha256').update(b).digest('hex').toUpperCase();
async function get(url){const r=await fetch(url,{headers:{'User-Agent':'DeckStudio-release-validation'},signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error(`${r.status}: ${url}`);return r;}
const manifest=JSON.parse(await fs.readFile('maintenance/github-115-manifest.json','utf8'));
const releases=await(await get(root+'/releases?per_page=100')).json();
if(releases.length!==1 || releases[0].tag_name!=='v1.1.5')throw Error('Unexpected releases');
const release=await(await get(root+'/releases/latest')).json();
if(release.id!==releases[0].id || release.draft || release.prerelease || release.assets.length!==7)throw Error('Latest mismatch');
const assets=[];
for(const expected of manifest.files){
 const asset=release.assets.find(a=>a.name===expected.name);
 if(!asset || asset.size!==expected.bytes || asset.digest.toUpperCase()!=='SHA256:'+expected.sha256)throw Error('Asset mismatch');
 const data=Buffer.from(await(await get(asset.browser_download_url)).arrayBuffer());
 if(sha(data)!==expected.sha256)throw Error('Download mismatch '+expected.name);
 assets.push({name:asset.name,bytes:asset.size,sha256:sha(data)});
}
const feed=Buffer.from(await(await get('https://github.com/fagnerlemes/DeckStudio/releases/latest/download/latest.json')).arrayBuffer());
if(sha(feed)!==sha(await fs.readFile('output/1.1.5/latest.json')))throw Error('Updater mismatch');
const head=await(await get(root+'/git/ref/heads/main')).json();
if(head.object.sha!==manifest.publicCommit)throw Error('Main mismatch');
const tag=await(await get(root+'/git/ref/tags/v1.1.5')).json();
if(tag.object.sha!==manifest.publicCommit)throw Error('Tag mismatch');
const tree=await(await get(root+'/git/trees/'+manifest.publicCommit+'?recursive=1')).json();
const files=tree.tree.filter(x=>x.type==='blob');
if(files.length!==10 || files.some(x=>!['README.md','CHANGELOG.md','docs/images/deck-studio-mockup.png'].includes(x.path)&&!/^docs\/images\/0[1-7]-[a-z-]+\.png$/.test(x.path)))throw Error('Unexpected public files');
for(const file of files.filter(x=>x.path.endsWith('.png'))){
 const name=file.path.split('/').at(-1),bytes=await fs.readFile(name==='deck-studio-mockup.png'?'docs/presentation-1.0.2/output/'+name:'docs/guia-rapido/v1/imagens/'+name);
 const gitSha=createHash('sha1').update(Buffer.from(`blob ${bytes.length}\0`)).update(bytes).digest('hex');
 if(gitSha!==file.sha)throw Error('Guide image mismatch '+name);
 const remote=Buffer.from(await(await get(`https://raw.githubusercontent.com/fagnerlemes/DeckStudio/${manifest.publicCommit}/${file.path}`)).arrayBuffer());
 if(sha(remote)!==sha(bytes))throw Error('Image download mismatch');
}
const readme=await(await get('https://raw.githubusercontent.com/fagnerlemes/DeckStudio/'+manifest.publicCommit+'/README.md')).text();
if(!readme.includes('**Versão atual: 1.1.5**') || readme.indexOf('docs/images/deck-studio-mockup.png') > readme.indexOf('## Guia rápido') || !readme.includes('fagner.lemes@gmail.com'))throw Error('README presentation mismatch');
const branches=await(await get(root+'/branches?per_page=100')).json();
if(branches.some(x=>x.name==='codex/publication-1.1.5'))throw Error('Temporary branch still exists');
const report={passed:true,verifiedAt:new Date().toISOString(),version:'1.1.5',release:release.html_url,releaseId:release.id,publicCommit:manifest.publicCommit,releaseCount:releases.length,publicFiles:files.map(x=>x.path),guideImagesVerified:7,mockupVerified:true,temporaryBranchRemoved:true,updaterFeedVerified:true,assets};
await fs.writeFile('maintenance/github-1.1.5-verification.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
