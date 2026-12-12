// Optional browser checks. Run after building with VITE_BASE_PATH=/tower-of-science/.
// Requires Chrome and Playwright, like scripts/measure-motion.mjs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';

const {chromium}=createRequire(import.meta.url)('playwright');
const folder=resolve(process.argv[2]??'dist');
const base='http://atlas.test/tower-of-science/';
const heart='#view=strata&library=1&preview=journey-heartbeat';
const browser=await chromium.launch({channel:'chrome'});
const errors=[];
async function page(width,height,options={}){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'no-preference',...options});
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await p.route('**/*',route=>{
    const url=route.request().url();
    if(!url.startsWith(base))return route.abort();
    const file=resolve(folder,url.slice(base.length)||'index.html');
    return file.startsWith(folder+sep)?route.fulfill({path:file}):route.abort();
  });
  return p;
}
const downloads=p=>p.evaluate(()=>performance.getEntriesByType('resource')
  .filter(e=>e.name.includes('/strata-three-')).length);
const frame=p=>p.locator('canvas[data-terrain]');
const settle=async p=>{await p.waitForTimeout(680)};
const buttons=p=>p.locator('.st-overview');

async function checkPhoneRoute(){
  const phone=await page(320,568,{isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const stage=phone.locator('.st-stage');
  const link='probability--information-theory';
  const params=()=>new URLSearchParams(new URL(phone.url()).hash.slice(1));
  const zoom=async()=>parseInt(await phone.locator('.st-zoom output').textContent(),10);
  const origin=stage.locator('.st-current');
  const arrow=stage.locator(`[data-link="${link}"] polygon`);
  const evidence=phone.locator('.st-preview');

  async function checkPreview(){
    await evidence.waitFor();
    assert.equal(params().get('concept'),'probability');
    assert.equal(params().get('selected'),link);
    assert.match(await evidence.locator('small').textContent(),/documented · Mathematical foundation/i);
    assert.match(await evidence.locator('p').textContent(),/Shannon's uncertainty measure/);
  }
  async function checkFrame(){
    // A rotation resizes the stage after the reading panel changes sides.
    await phone.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    });
    const bounds=await stage.boundingBox();
    const labels=stage.locator('.st-pin > span');
    assert.equal(await labels.count(),2);
    assert.match(await origin.locator('span').textContent(),/Probability/i);
    assert.match(await stage.locator('.st-pin[data-focus=true] span').textContent(),/Mathematical information theory/);
    const boxes=[];
    for(const item of [labels.first(),labels.last(),arrow]){
      const box=await item.boundingBox();
      assert.ok(box&&box.width>0&&box.height>0,`${item} is hidden`);
      assert.ok(box.x>=bounds.x&&box.y>=bounds.y&&
        box.x+box.width<=bounds.x+bounds.width&&box.y+box.height<=bounds.y+bounds.height,
        `${item} clipped at ${bounds.width} × ${bounds.height}`);
      for(const other of boxes)assert.ok(box.x>=other.x+other.width||box.x+box.width<=other.x||
        box.y>=other.y+other.height||box.y+box.height<=other.y,'Route labels and arrow must stay separate');
      boxes.push(box);
    }
    assert.equal(await phone.evaluate(()=>document.getAnimations().length),0);
  }

  await phone.goto(base+'#lang=en&view=strata&concept=probability');
  await origin.waitFor();
  const localUrl=phone.url(), localZoom=await zoom();
  await phone.getByRole('button',{name:'Fit connections'}).tap();
  const computing=stage.locator('.st-field[data-field=computing]');
  await computing.waitFor();
  assert.ok(await zoom()<localZoom);
  assert.equal(phone.url(),localUrl);
  assert.equal(await computing.locator('b').textContent(),'7');
  await computing.tap();
  const group=phone.locator('.st-group-detail .st-link-list button');
  await group.first().waitFor();
  assert.equal(await group.count(),7);
  assert.equal(params().get('selected').split(',').length,7);
  await group.filter({hasText:'Mathematical information theory'}).tap();
  await checkPreview();
  await checkFrame();
  const inspectedUrl=phone.url();
  await phone.getByRole('button',{name:'Follow Mathematical information theory'}).tap();
  await phone.locator('.st-about h2').filter({hasText:'Mathematical information theory'}).waitFor();
  assert.equal(params().get('concept'),'information-theory');
  assert.equal(params().has('selected'),false);
  await phone.goBack();
  await phone.waitForURL(inspectedUrl);
  await checkPreview();
  await checkFrame();

  // Manual camera input must not clear or repeatedly reframe the selection.
  const start=await origin.boundingBox(), initialZoom=await zoom();
  await stage.press('ArrowRight');
  assert.ok((await origin.boundingBox()).x<start.x);
  await stage.press('Shift+=');
  assert.ok(await zoom()>initialZoom);
  assert.equal(phone.url(),inspectedUrl);
  await checkPreview();
  await stage.press('Home');
  assert.equal(await zoom(),initialZoom);
  assert.deepEqual(await origin.boundingBox(),start);
  await checkFrame();
  await phone.setViewportSize({width:568,height:320});
  await checkFrame();
  await checkPreview();
  assert.equal(phone.url(),inspectedUrl);
  await phone.close();
}
try{
  const p=await page(320,640);
  await p.goto(base);
  await p.locator('.choice-tower').click();
  await p.locator('.app-shell').waitFor();
  assert.equal(await downloads(p),0);
  await p.goto(base+heart);
  await frame(p).waitFor();
  await settle(p);
  assert.equal(await downloads(p),0);
  assert.equal(await frame(p).getAttribute('data-terrain'),'shaded');
  // Hold the optional chunk to check that readers can already interact.
  let resume;
  const ready=new Promise(resolve=>{resume=resolve});
  await p.route('**/strata-three-*.js',async route=>{await ready;await route.fallback()});
  await p.setViewportSize({width:1650,height:1040});
  await p.waitForTimeout(400);
  const action=p.locator('.sj-sheet .sj-primary');
  await action.focus();
  const marks=()=>p.locator('.sj-terrain svg path').evaluateAll(paths=>paths.map(n=>n.getAttribute('d')));
  const before=await marks();
  assert.ok(before.length>8);
  assert.equal(await frame(p).getAttribute('data-terrain'),'shaded');
  resume();
  await p.locator('canvas[data-terrain=relief]').waitFor();
  assert.deepEqual(await marks(),before);
  assert.ok(await action.evaluate(el=>el===document.activeElement));
  assert.equal(await downloads(p),1);
  await action.press('Enter');
  const next=p.locator('.sj-next .sj-primary');
  await next.press('Enter');
  await next.press('Enter');
  await p.locator('.sj-next button').first().click();
  await settle(p);
  assert.equal(new URLSearchParams(new URL(p.url()).hash.slice(1)).get('step'),'1');
  assert.match(await p.locator('.sj-copy').innerText(),/Circulation of the blood/);
  await p.close();

  // Count live renderers and interrupt the actual WebGL context mid-zoom.
  const atlas=await page(1280,820);
  await atlas.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    window.contexts=new Set();
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      const context=get.call(this,type,...args);
      if(type==='webgl2'&&context)window.contexts.add(context);
      return context;
    };
  });
  await atlas.goto(base+'#view=strata');
  const lit=atlas.locator('canvas[data-terrain=relief]');
  await lit.waitFor();
  assert.equal(await buttons(atlas).count(),12);
  for(const field of ['physics','chemistry','astronomy']){
    await atlas.locator('.st-overview[data-field='+field+']').click();
    await lit.waitFor();
    await atlas.locator('.st-world').click();
    await lit.waitFor();
  }
  assert.equal(await atlas.evaluate(()=>window.contexts.size),1);
  await atlas.locator('.st-overview[data-field=methods]').click();
  await lit.waitFor();
  await atlas.evaluate(()=>[...window.contexts][0].getExtension('WEBGL_lose_context').loseContext());
  await atlas.locator('canvas[data-terrain=shaded]').waitFor();
  assert.match(atlas.url(),/field=methods/);
  await atlas.locator('.st-world').click();
  assert.equal(await buttons(atlas).count(),12);
  await atlas.close();

  const fallback=await page(390,844);
  await fallback.addInitScript(()=>{window.WebGL2RenderingContext=undefined});
  await fallback.emulateMedia({reducedMotion:'reduce'});
  await fallback.goto(base+'#lang=zh-CN&view=strata');
  await fallback.locator('.st-overview[data-field=physics]').press('Enter');
  await fallback.locator('.st-world').waitFor();
  await settle(fallback);
  assert.equal(await frame(fallback).getAttribute('data-terrain'),'shaded');
  assert.equal(await fallback.evaluate(()=>document.getAnimations().length),0);
  assert.equal(await downloads(fallback),0);
  await checkPhoneRoute();
  assert.deepEqual(errors,[]);
  console.log('STRATA passed deferred loading, journey, zoom, context loss and reduced motion checks.');
}finally{
  await browser.close();
}
