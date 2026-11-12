import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

// Compose the supplied screenshots as document images. No app UI is recreated.
const root = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(root, 'output');
await fs.mkdir(out, { recursive: true });
const sources = {
  painel: [0, 0, 1542, 902],
  widgets: [490, 25, 550, 852],
  'criar-botao': [358, 18, 820, 852],
  'vidro-botao': [359, 20, 820, 852],
  aparencia: [50, 49, 1441, 800],
  fundo: [51, 58, 1440, 801],
};
const assets = {};
for (const [name, crop] of Object.entries(sources)) {
  const bytes = await fs.readFile(path.join(root, 'inputs', `${name}.png`));
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  if (name === 'painel') crop.splice(0, 4, 0, 0, width, height);
  if (crop[0] + crop[2] > width || crop[1] + crop[3] > height) throw new Error(`Invalid crop: ${name}`);
  assets[name] = { uri: `data:image/png;base64,${bytes.toString('base64')}`, width, height, crop };
}
function crop(name, width, className = '') {
  const a = assets[name];
  const [x, y, w, h] = a.crop;
  const scale = width / w;
  return `<div class="crop ${className}" style="width:${width}px;height:${h*scale}px"><img alt="${name}" src="${a.uri}" style="width:${a.width*scale}px;height:${a.height*scale}px;left:${-x*scale}px;top:${-y*scale}px"></div>`;
}
const css = `
*{box-sizing:border-box}html,body{margin:0;padding:0;background:#070e1b;color:#f1f6ff;font-family:Arial,Helvetica,sans-serif}
body{width:1800px}article{padding:64px 60px 40px;background:radial-gradient(ellipse 950px 620px at 100% 0%,#26204a 0%,transparent 72%),radial-gradient(ellipse 650px 800px at 0% 85%,#11253b 0%,transparent 75%),#070e1b}
.brand{font-size:25px;letter-spacing:4px;font-weight:700;color:#8cd6ff;display:flex;justify-content:space-between;align-items:center;margin:0 0 28px}.brand span{font-size:22px;font-weight:400;letter-spacing:1px;color:#a7bad1}
h1{font-size:100px;line-height:1.04;letter-spacing:-4px;margin:0 0 25px;font-weight:750}h1 em{font-style:normal;color:#73d1ff}p{margin:0;color:#c2d1e3;font-size:30px;line-height:1.45}.intro{margin-bottom:42px}
.crop{position:relative;overflow:hidden;flex-shrink:0;background:#080f1d}.crop img{position:absolute;display:block;max-width:none}.screen{border-radius:22px;outline:1px solid #465e79;box-shadow:0 18px 50px #0005}
.columns{display:grid;grid-template-columns:repeat(3,1fr);gap:56px;padding:46px 12px 50px}.columns h3{font-size:32px;margin:0 0 14px}.columns p{font-size:27px;line-height:1.45}
.feature{display:flex;align-items:flex-start;justify-content:space-between;gap:70px;margin-top:35px;padding:50px 24px 32px;border-top:1px solid #273b52}.feature-copy{width:900px}h2{font-size:62px;line-height:1.12;letter-spacing:-1.8px;margin:0 0 32px}h2 em{color:#73d1ff;font-style:normal}
.details{display:grid;gap:34px;margin-top:48px}.detail{display:grid;grid-template-columns:62px 1fr;gap:24px;align-items:start}.detail svg{width:48px;height:48px;stroke:#7cdbff;fill:none;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}.detail:nth-child(2) svg{stroke:#81dcc2}.detail:nth-child(4) svg{stroke:#d79de9}.detail h3{font-size:32px;margin:0 0 10px}.detail p{font-size:28px;max-width:750px}
footer{display:flex;align-items:flex-end;justify-content:space-between;margin-top:48px;border-top:1px solid #31495e;padding:28px 8px 0;font-size:25px;color:#90dcff}footer small{display:block;color:#a5bad2;font-size:20px;line-height:1.7;text-align:right}
.personal h1{font-size:94px;margin-top:12px}.personal .intro{margin-bottom:58px}.editors{display:grid;grid-template-columns:1fr 1fr;gap:40px}.editor h2{font-size:44px;letter-spacing:-.9px;margin:0 0 14px}.editor p{font-size:27px;margin:0 0 30px}.editor .screen{border-radius:22px}
.wide-section{margin-top:56px}.wide-section h2{font-size:48px;margin-bottom:14px}.wide-section>p{font-size:29px;margin-bottom:30px}.personal footer{margin-top:48px}
`;
const icon = (type) => {
  const paths={
    chip:'<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 1v4m6-4v4M9 19v4m6-4v4M1 9h4m-4 6h4m14-6h4m-4 6h4"/><rect x="9" y="9" width="6" height="6"/>',
    drive:'<path d="M5 4h14l3 10v6H2v-6zM2 14h20M6 17h.01M10 17h.01"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18M7 15h2m4 0h2m-8 3h2"/>',
    music:'<path d="M9 18V5l12-3v13M9 8l12-3"/><ellipse cx="5.5" cy="18" rx="3.5" ry="3"/><ellipse cx="17.5" cy="15" rx="3.5" ry="3"/>',
    globe:'<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/>',
  };
  return `<svg viewBox="0 0 24 24">${paths[type]}</svg>`;
};
const detail=(type,title,body)=>`<div class="detail">${icon(type)}<div><h3>${title}</h3><p>${body}</p></div></div>`;
const foot=`<footer><div>Seu espaço. Do seu jeito.</div><div><small>By Fagner Lemes</small><small>Capturas da versão 1.0.2</small></div></footer>`;
const page1=`<article>
<div class="brand">DECK STUDIO<span>PARA WINDOWS</span></div>
<h1>Seu espaço<br><em>de comandos.</em></h1>
<p class="intro">Aplicativos, informações e controles no mesmo painel.</p>
${crop('painel',1680,'screen')}
<div class="columns">
<div><h3>Perfis e atalhos</h3><p>Separe suas rotinas e reúna os aplicativos que você usa.</p></div>
<div><h3>Layout flexível</h3><p>Mova os widgets e ajuste os tamanhos na grade.</p></div>
<div><h3>Informação à vista</h3><p>Acompanhe o computador sem sair do painel.</p></div>
</div>
<div class="feature"><div class="feature-copy"><h2>Escolha o que fica<br><em>por perto.</em></h2><div class="details">
${detail('chip','CPU, GPU e RAM','Uso e memória em tempo real. Temperaturas quando disponíveis.')}
${detail('drive','Armazenamento e rede','Espaço das unidades, download, upload e tipo de conexão.')}
${detail('calendar','Relógio e tarefas','Horário, calendário e lembretes do seu dia.')}
${detail('music','Música e controles rápidos','Player, volume, microfone e Bluetooth ao alcance.')}
${detail('globe','Mini navegador','Sites e vídeos dentro do próprio painel.')}
</div></div>${crop('widgets',620,'screen')}</div>${foot}</article>`;
const page2=`<article class="personal">
<div class="brand">DECK STUDIO<span>PERSONALIZAÇÃO</span></div>
<h1>Seu espaço. <em>Do seu jeito.</em></h1>
<p class="intro">Do atalho ao fundo, cada detalhe pode ter a sua identidade.</p>
<div class="editors"><div class="editor"><h2>Crie seus botões</h2><p>Escolha o aplicativo, a ação e o ícone.</p>${crop('criar-botao',820,'screen')}</div>
<div class="editor"><h2>Ajuste cada detalhe</h2><p>Cor, transparência, reflexos e brilho com prévia.</p>${crop('vidro-botao',820,'screen')}</div></div>
<section class="wide-section"><h2>Um tema para cada perfil</h2><p>Liquid Glass, Dark Minimal ou Neon Glass, com ajustes de vidro e bordas.</p>${crop('aparencia',1680,'screen')}</section>
<section class="wide-section"><h2>Crie o seu ambiente</h2><p>Escolha as cores, a intensidade das luzes ou uma imagem de fundo.</p>${crop('fundo',1680,'screen')}</section>
${foot}</article>`;
const wrap=body=>`<!doctype html><html lang="pt-BR"><meta charset="UTF-8"><title>Deck Studio — apresentação</title><style>${css}</style><body>${body}</body></html>`;
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
  const page=await browser.newPage({viewport:{width:1800,height:1100},deviceScaleFactor:1});
  const reports=[];
  for (const [name,body] of [['deck-studio-painel',page1],['deck-studio-personalizacao',page2]]) {
    const html=wrap(body);
    await fs.writeFile(path.join(root,`${name}.html`),html);
    await page.setContent(html,{waitUntil:'load'});
    await page.evaluate(()=>document.fonts.ready);
    const bounds=await page.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,images:[...document.images].every(i=>i.complete&&i.naturalWidth>0)}));
    if(bounds.width!==1800||!bounds.images)throw new Error(`Invalid layout: ${JSON.stringify(bounds)}`);
    await page.screenshot({path:path.join(out,`${name}.png`),fullPage:true});
    reports.push({name,...bounds});
  }
  for(const [name,a] of Object.entries(assets)) {
    const [,,w,h]=a.crop;
    await page.setViewportSize({width:w,height:h});
    await page.setContent(wrap(crop(name,w)),{waitUntil:'load'});
    await page.locator('.crop').screenshot({path:path.join(out,`${name}-1.0.2.png`)});
  }
  await fs.writeFile(path.join(out,'render-report.json'),JSON.stringify({generatedAt:new Date().toISOString(),reports,sources:Object.fromEntries(Object.entries(assets).map(([n,a])=>[n,{width:a.width,height:a.height,crop:a.crop}]))},null,2));
  console.log(JSON.stringify(reports));
} finally {await browser.close();}
