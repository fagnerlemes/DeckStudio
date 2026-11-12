import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const dir='docs/github-1.1.5';await fs.mkdir(dir,{recursive:true});
const changes=`## 1.1.5

- Arquivos com até três abas, navegação independente e menu tradicional do Windows por clique direito ou toque mantido por dois segundos.
- Clima no relógio com busca por cidade/estado, incluindo Santiago/RS, e controles alinhados.
- Seletor de saída de áudio nos Controles rápidos; janela Bluetooth e editor de botões com proporções corrigidas.
- Atalhos de aplicativos preservam destino, argumentos e pasta de trabalho. Steam prioriza sua janela principal ao restaurar da bandeja, sem perguntar sobre janelas auxiliares sem título.
- Ctrl+Alt+D também inicia o Deck totalmente encerrado, por um auxiliar leve de teclado; combinação personalizável e opção de desativar.
- Monitoramento de jogos/FPS iniciado automaticamente, com preferência persistente; no modo Automático acompanha o jogo em foco. A autorização do Windows para o coletor continua necessária quando solicitada.

**Pacotes:** instalador completo e patch para **1.1.4 oficial ou Fix 1, 2 e 3**. Perfis, widgets, layouts, dados do navegador e sensores preservados. O patch fecha e reabre o Deck quando está em execução. Versão sem sufixo Fix.

`;
let readme=await fs.readFile('docs/github-1.1.4/README.md','utf8');
readme=readme.replaceAll('v1.1.4/DeckStudio-1.1.4','v1.1.5/DeckStudio-1.1.5').replace('**Versão atual: 1.1.4** — busca diária de atualizações, seletor de monitor no topo e nova aba Sobre o programa.','**Versão atual: 1.1.5** — melhorias em Arquivos, clima, áudio, atalhos e monitoramento automático de jogos.').replace('**Instalador completo 1.1.4**','**Instalador completo 1.1.5**').replace('**Patch 1.1.4**','**Patch 1.1.5**').replace('**1.1.3 oficial**','**1.1.4 oficial ou Fix 1, 2 e 3**').replace('navegador, Pastas, Jogos','navegador, Arquivos, Jogos').replace('**Pastas** oferece busca, navegação, lista com data de modificação quando há espaço e ícones grandes.','**Arquivos** oferece até três abas, busca, navegação, lista com data de modificação quando há espaço, ícones grandes e menu do Windows com clique direito ou toque mantido por dois segundos.').replace('A lingueta lateral também traz o Deck de volta.','Na 1.1.5, o atalho também inicia o Deck encerrado por um auxiliar de teclado, ativado após a primeira abertura. Desativar o atalho nas Configurações encerra o auxiliar. A lingueta lateral também traz o Deck de volta.');
await fs.writeFile(dir+'/README.md',readme);
await fs.writeFile(dir+'/CHANGELOG.md',(await fs.readFile('docs/github-1.1.4/CHANGELOG.md','utf8')).replace('## 1.1.4',changes+'## 1.1.4'));
const notes=`## Deck Studio 1.1.5 — versão atual\n\n${changes.slice(changes.indexOf('- Arquivos'))}\n### Instalar e atualizar\n\n- **Instalador completo:** instalação nova ou atualização de versões anteriores, sem desinstalar.\n- **Patch:** somente para as quatro bases 1.1.4 verificadas acima.\n\nConclua ou cancele edições antes de atualizar. A 1.1.4 reconhece a 1.1.5 como versão nova. Se já consultou hoje, use **Configurações → Atualizações → Verificar atualizações** para conferir imediatamente. O atualizador usa o instalador completo assinado; o patch é a alternativa manual menor.\n\nDepois de instalar, abra o Deck uma vez para ativar o auxiliar do atalho com sua preferência. Sensores e dados existentes são preservados.\n\n[Histórico consolidado](https://github.com/fagnerlemes/DeckStudio/blob/main/CHANGELOG.md) · Suporte: fagner.lemes@gmail.com\n\nConfira SHA256SUMS.txt. A assinatura .sig é do atualizador, não um certificado Authenticode. Os arquivos Source code gerados pelo GitHub contêm a documentação pública.\n`;
await fs.writeFile(dir+'/RELEASE.md',notes);
const ready=JSON.parse(await fs.readFile('maintenance/release-115-ready.json','utf8'));
await fs.writeFile('maintenance/github-115-manifest.json',JSON.stringify({version:'1.1.5',expectedHead:'e978925e259adb72ffd1ccab7eb361aa15c821cc',publicCommit:null,files:ready.files,releaseNotes:notes},null,2));
// Fixed old release, verified locally before its later removal.
const old=JSON.parse(await fs.readFile('maintenance/github-1.1.4-verification.json','utf8'));
for(const item of old.assets){const bytes=await fs.readFile('output/1.1.4/'+item.name);if(bytes.length!==item.bytes||createHash('sha256').update(bytes).digest('hex').toUpperCase()!==item.sha256)throw Error('Old archive differs: '+item.name);}
let py=await fs.readFile('maintenance/publish-release-114.py','utf8');
py=py.replaceAll('1.1.4','1.1.5').replace('download/v1.1.3/TERCEIROS.zip','download/v1.1.4/TERCEIROS.zip').replace("old = {430520727: 'v1.1.3'}","old = {430570392: 'v1.1.4'}").replaceAll('publication/1.1.5','codex/publication-1.1.5');
await fs.writeFile('maintenance/publish-release-115.py',py);
const workflow=(await fs.readFile('maintenance/publish-release-114.yml','utf8')).replaceAll('1.1.4','1.1.5').replaceAll('publication/1.1.5','codex/publication-1.1.5');
await fs.writeFile('maintenance/publish-release-115.yml',workflow);
const verifier=(await fs.readFile('scripts/verify-public-release-114.mjs','utf8')).replaceAll('1.1.4','1.1.5').replaceAll('github-114-manifest','github-115-manifest').replaceAll('publication/1.1.5','codex/publication-1.1.5');
await fs.writeFile('scripts/verify-public-release-115.mjs',verifier);
console.log({prepared:dir,files:ready.files.length,oldArchiveVerified:true});
