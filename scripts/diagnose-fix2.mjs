import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
const browser=await chromium.launch({headless:true,channel:'msedge'});
const page=await browser.newPage({viewport:{width:1440,height:900}});
await page.addInitScript(() => localStorage.setItem('deck-studio-hide-guide','true'));
await page.goto('http://127.0.0.1:1422/');
await page.waitForTimeout(800);
const result=await page.evaluate(async()=>{
 const {animateDialog,setDialogMotion}=await import('/src/dialogMotion.ts');
 setDialogMotion({level:'full',durationMs:2000});
 const root=document.querySelector('.desktop-root');
 root.dataset.motion='full';
 const el=document.createElement('dialog');el.className='dialog';el.dataset.genie='true';
 el.innerHTML='<h2>Organizar Controles rápidos</h2><p>Conteúdo do diálogo</p><button>Voltar ao painel</button>';
 root.append(el);el.showModal();
 const animation=getComputedStyle(el).animationName;
 const cleanup=animateDialog(el,{x:30,y:450,width:44,height:44},true);
 const strips=[...document.querySelectorAll('.genie-strip')];
 strips.forEach(s=>s.getAnimations().forEach(a=>{a.pause();a.currentTime=1013;}));
 await new Promise(r=>requestAnimationFrame(r));
 const gaps=[];
 for(let i=0;i<strips.length-1;i++){
  const s=strips[i],n=strips[i+1];
  const m=new DOMMatrix(getComputedStyle(s).transform),m2=new DOMMatrix(getComputedStyle(n).transform);
  const w=parseFloat(s.style.width)-0.5;
  const a=m.transformPoint(new DOMPoint(w,0)),b=m2.transformPoint(new DOMPoint(0,0));
  gaps.push(Math.hypot(a.x/a.w-b.x/b.w,a.y/a.w-b.y/b.w));
 }
 const copies=strips.map(s=>{const c=s.firstElementChild,style=getComputedStyle(c);return {left:c.style.left,computedLeft:style.left,top:style.top,margin:style.margin,padding:style.padding,width:style.width,transform:style.transform};});
 return {animation,gaps,maxGap:Math.max(...gaps),copies:copies.slice(0,2)};
});
await page.screenshot({path:'test-results/fix2-genie-before.png'});
console.log(JSON.stringify(result,null,2));
await fs.writeFile('test-results/fix2-diagnosis.json',JSON.stringify(result,null,2));
await browser.close();

