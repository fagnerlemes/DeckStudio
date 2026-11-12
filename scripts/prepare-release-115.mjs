import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash,createPublicKey,verify} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const version='1.1.5',out=`output/${version}`,sha=b=>createHash('sha256').update(b).digest('hex').toUpperCase();
const json=async p=>{const b=await fs.readFile(p);return JSON.parse(b.toString(b[0]===255&&b[1]===254?'utf16le':'utf8').replace(/^\uFEFF/,''));};
const base=await json(`releases/${version}/BASE.json`);
const reports=await fs.readdir('test-results');
const reportPath=prefix=>`test-results/${reports.filter(n=>new RegExp(`^${prefix}\\d+$`).test(n)).sort().at(-1)}/report.json`;
const patchReport=reportPath('patch115-'),updateReport=reportPath('update115-');
const patchChecks=await json(patchReport),updateChecks=await json(updateReport);
if(!patchChecks.passed||patchChecks.patchSha256!==base.patchSha256||!updateChecks.passed)throw Error('Release checks missing');
for(const p of ['package.json','src-tauri/tauri.conf.json'])if((await json(p)).version!==version)throw Error('Manifest version mismatch');
const setup=`DeckStudio-${version}-x64-setup.exe`,patch=`DeckStudio-${version}-Patch-x64.exe`;
const bytes=await fs.readFile(path.join(out,setup)),signature=(await fs.readFile(path.join(out,setup+'.sig'),'utf8')).trim();
const pubkey=(await json('src-tauri/tauri.conf.json')).plugins.updater.pubkey;
const pk=Buffer.from(Buffer.from(pubkey,'base64').toString().trim().split(/\r?\n/)[1],'base64');
const lines=Buffer.from(signature,'base64').toString().trim().split(/\r?\n/),sig=Buffer.from(lines[1],'base64');
if(pk.length!==42||sig.length!==74||!pk.subarray(2,10).equals(sig.subarray(2,10)))throw Error('Signing identity mismatch');
const key=createPublicKey({key:Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),pk.subarray(10)]),format:'der',type:'spki'});
const alg=sig.subarray(0,2).toString();if(!['Ed','ED'].includes(alg))throw Error('Unknown signature algorithm');
const payload=alg==='ED'?createHash('blake2b512').update(bytes).digest():bytes;
if(!verify(null,payload,key,sig.subarray(10))||!verify(null,Buffer.concat([sig.subarray(10),Buffer.from(lines[2].slice(17))]),key,Buffer.from(lines[3],'base64')))throw Error('Invalid signature');
if(!lines[2].includes('version:1.1.5'))throw Error('Signed version mismatch');
const tampered=Buffer.from(payload);tampered[0]^=1;if(verify(null,tampered,key,sig.subarray(10)))throw Error('Negative control failed');
if(sha(bytes)!==updateChecks.installerSha256.toUpperCase())throw Error('Untested installer');
const extract=path.resolve('test-results/installer115-extracted');
execFileSync('C:/Program Files/7-Zip/7z.exe',['x',path.resolve(out,setup),`-o${extract}`,'-y'],{windowsHide:true,stdio:'pipe'});
for(const [file,expected] of [['deck-studio.exe',base.candidateSha256],['DeckShortcut.exe',base.keyboardSha256]])if(sha(await fs.readFile(path.join(extract,file)))!==expected)throw Error(`Bundled file differs: ${file}`);
let resourceCount=0;
for(const [source,dest] of [['src-tauri/sensors','sensors-1.0.1'],['src-tauri/game-monitor','game-monitor-2.6.0']]){
 for(const name of await fs.readdir(source)){if(!(await fs.stat(path.join(source,name))).isFile())continue;if(sha(await fs.readFile(path.join(source,name)))!==sha(await fs.readFile(path.join(extract,dest,name))))throw Error(`Resource differs: ${name}`);resourceCount++;}
}
const notes='Atualização acumulada: Steam pela bandeja sem seleção de janela auxiliar; clima com busca por cidade/estado e botões alinhados; atalho para iniciar o Deck encerrado; monitoramento automático de FPS. Inclui as melhorias anteriores de Arquivos, áudio e atalhos. Dados e sensores preservados.';
await fs.writeFile(path.join(out,'latest.json'),JSON.stringify({version,notes,pub_date:new Date().toISOString(),platforms:{'windows-x86_64':{signature,url:`https://github.com/fagnerlemes/DeckStudio/releases/download/v${version}/${setup}`}}},null,2));
await fs.copyFile('docs/RELEASE-1.1.5.md',path.join(out,'LEIA-ME.md'));
await fs.copyFile('output/1.1.4/TERCEIROS.zip',path.join(out,'TERCEIROS.zip'));
const files=[];for(const name of [setup,setup+'.sig',patch,'latest.json','LEIA-ME.md','TERCEIROS.zip']){const b=await fs.readFile(path.join(out,name));files.push({name,bytes:b.length,sha256:sha(b)});}
if(files.find(f=>f.name===patch).sha256!==base.patchSha256)throw Error('Patch changed');
await fs.writeFile(path.join(out,'SHA256SUMS.txt'),files.map(f=>`${f.sha256}  ${f.name}`).join('\r\n')+'\r\n');
const h=await fs.readFile(path.join(out,'SHA256SUMS.txt'));files.push({name:'SHA256SUMS.txt',bytes:h.length,sha256:sha(h)});
const report={version,published:false,signatureVerified:true,negativeControlPassed:true,fullInstallerExecuted:false,fullInstallerPayloadVerified:true,resourceCount,patchReport,updateReport,candidateSha256:base.candidateSha256,files};
await fs.writeFile('maintenance/release-115-ready.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
