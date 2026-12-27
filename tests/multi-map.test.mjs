import assert from 'node:assert/strict';
import test from 'node:test';
import {createServer} from 'node:http';
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {renderToString} from 'react-dom/server';
import {renderMapSvg} from '@neural-maps/web/ssr';
import {app,data,opts} from './multi-map-fixture.mjs';
import {existsSync} from 'node:fs';

test('Chromium: two independently scoped maps, divergent server SVG history, no-JS and hydration', async t=>{
  const executablePath=process.env.CHROMIUM_PATH||chromium.executablePath();
  if(!existsSync(executablePath)){
    if(process.env.CI||process.env.CHROMIUM_PATH)throw Error('Chromium unavailable: '+executablePath);
    t.skip('Chromium unavailable');return;
  }
  assert.equal(renderMapSvg(data,opts[0]).status,'ok');
  assert.equal(renderMapSvg(data,opts[1]).status,'ok');
  const markup=renderToString(app());
  assert.match(markup,/rx="18"/);
  assert.match(markup,/data-map-inset="east-inset"/);
  const bundle=await build({entryPoints:['tests/multi-map-client.mjs'],bundle:true,write:false,platform:'browser',format:'iife',define:{'process.env.NODE_ENV':'"development"'}});
  const server=createServer((req,res)=>{
    if(req.url==='/client.js'){res.writeHead(200,{'Content-Type':'text/javascript'});res.end(bundle.outputFiles[0].text);return;}
    res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><div id="root" style="width:700px">'+markup+'</div>'+ (req.url==='/static'?'':'<script src="/client.js"></script>'));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
    const page=await browser.newPage({viewport:{width:900,height:1000}});
    const warnings=[]; page.on('pageerror',e=>warnings.push(e.message));page.on('console',m=>{if(['warning','error'].includes(m.type()))warnings.push(m.text());});
    const url='http://127.0.0.1:'+server.address().port;
    const ownership=()=>page.evaluate(()=>{
      const all=[...document.querySelectorAll('[id]')].map(e=>e.id);
      const invalid=[];
      for(const map of document.querySelectorAll('[data-neural-map-react]')){
        const ids=new Set([...map.querySelectorAll('[id]')].map(e=>e.id));
        for(const el of map.querySelectorAll('*'))for(const attr of el.attributes){
          for(const [,id] of attr.value.matchAll(/url\(#([^\)]+)\)/g))if(!ids.has(id))invalid.push([attr.name,id]);
          if(['href','xlink:href'].includes(attr.name)&&attr.value.startsWith('#')&&!ids.has(attr.value.slice(1)))invalid.push([attr.name,attr.value]);
        }
      }
      return {unique:all.length===new Set(all).size,invalid};
    });
    await page.goto(url+'/static');
    assert.equal(await page.locator('[data-neural-map-ssr] svg[data-neural-map]').count(),2);
    assert.ok(await page.locator('#map-0 [data-feature="West"]').first().isVisible());
    assert.ok(await page.locator('#map-1 [data-map-inset]').first().isVisible());
    assert.deepEqual(await ownership(),{unique:true,invalid:[]});
    await page.goto(url);
    await page.waitForFunction(()=>window.result?.ready.length===2&&!document.querySelector('[data-neural-map-ssr]'));
    assert.deepEqual(await ownership(),{unique:true,invalid:[]});
    await page.locator('#map-0 [data-neural-map-host] [data-feature="West"]').first().click();
    await page.waitForFunction(()=>window.result.logs.some(e=>e[0]===0&&e[1]==='West'));
    assert.deepEqual(await page.evaluate(()=>window.result.logs),[[0,'West']]);
    await page.locator('#map-1 [data-neural-map-host] [data-feature="West"]').first().click();
    await page.waitForFunction(()=>window.result.logs.some(e=>e[0]===1&&e[1]==='West'));
    assert.deepEqual(await page.evaluate(()=>window.result.logs),[[0,'West'],[1,'West']]);
    assert.deepEqual(await page.evaluate(()=>window.result.errors),[]);
    assert.deepEqual(warnings,[]);
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
});
