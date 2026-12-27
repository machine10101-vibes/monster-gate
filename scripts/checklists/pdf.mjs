// Tests the pages build.py made and prints each as a PDF, which Google Drive can show (it shows HTML as code).
//   node scripts/checklists/pdf.mjs <out> [name filter]
import {readdirSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
let pw;try{pw=createRequire(import.meta.url)('playwright')}catch{pw=createRequire(execSync('npm root -g').toString().trim()+'/')('playwright')}
const out=resolve(process.argv[2]),only=process.argv[3]||'';
const names=readdirSync(out).filter(f=>f.endsWith('.html')&&f.includes(only)).map(f=>f.slice(0,-5));
const browser=await pw.chromium.launch();let bad=0;
async function work(name){
  const p=await browser.newPage({viewport:{width:1240,height:900},colorScheme:'light'}),err=[];
  p.on('pageerror',e=>err.push(e.message));
  await p.goto(pathToFileURL(join(out,name+'.html')).href);
  await p.waitForFunction(()=>/ done/.test(document.getElementById('score').textContent),null,{timeout:60000});
  const high=await p.evaluate(()=>document.documentElement.scrollHeight);
  for(let y=0;y<high;y+=1500){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(60)}
  const r=await p.evaluate(async()=>{
    const im=[...document.querySelectorAll('.card img,.wall img')];for(const i of im)i.loading='eager';await new Promise(r=>setTimeout(r,2500));scrollTo(0,0);
    return {score:document.getElementById('score').textContent,cards:document.querySelectorAll('.card').length,noPicture:im.filter(i=>!i.naturalWidth||i.style.visibility==='hidden').length+[...document.querySelectorAll('.wall i')].filter(e=>!getComputedStyle(e).backgroundImage.startsWith('url("data')).length,outside:im.filter(i=>!i.src.startsWith('data:')).length};
  });
  await p.locator('.card .pic').first().click();
  const shots=await p.evaluate(async()=>{await new Promise(r=>setTimeout(r,300));return [...document.querySelectorAll('#shots img')].map(i=>i.naturalWidth)});
  await p.click('#close');
  // Every picture is laid on its own card colour as JPEG, which keeps the PDF small.
  await p.evaluate(async()=>{
    const flat=(im,S,el,f)=>{const c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d');x.fillStyle=getComputedStyle(el.parentElement).backgroundColor;x.fillRect(0,0,S,S);x.globalAlpha=+f.opacity;x.filter=f.filter;x.imageSmoothingQuality='high';x.drawImage(im,0,0,S,S);return c.toDataURL('image/jpeg',.86)};
    for(const i of document.querySelectorAll('.wall img,.card img')){await i.decode().catch(()=>{});if(!i.naturalWidth)continue;i.src=flat(i,i.closest('.wall')?96:320,i,getComputedStyle(i));i.style.filter='none';i.style.opacity=1;await i.decode().catch(()=>{})}
    for(const e of document.querySelectorAll('.wall i')){const f=getComputedStyle(e),u=f.backgroundImage;if(!u.startsWith('url("data'))continue;const im=new Image;im.src=u.slice(5,-2);await im.decode();e.style.cssText=`filter:none;opacity:1;background:url(${flat(im,72,e,f)}) 0 0/100% 100%`}
    document.head.append(Object.assign(document.createElement('style'),{textContent:'.tools,#msg{display:none!important}.card{break-inside:avoid}h2{break-after:avoid}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}'}));
  });
  await p.emulateMedia({media:'screen'});
  await p.pdf({path:join(out,name+'.pdf'),width:'1240px',height:'1754px',printBackground:true,timeout:120000});
  const mb=statSync(join(out,name+'.pdf')).size/1e6,ok=!err.length&&!r.noPicture&&!r.outside&&r.cards&&shots.length&&shots.every(Boolean)&&mb<7;
  if(!ok)bad++;console.log(ok?'ok  ':'BAD ',name,JSON.stringify({...r,shots,pdfMB:+mb.toFixed(2),err}));await p.close();
}
const turn=async()=>{while(names.length)await work(names.shift())};
await Promise.all([turn(),turn()]);await browser.close();process.exitCode=bad?1:0;
