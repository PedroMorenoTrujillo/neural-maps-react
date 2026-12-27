import assert from 'node:assert/strict';
import test from 'node:test';
import {createServer} from 'node:http';
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import React,{StrictMode} from 'react';
import {renderToString} from 'react-dom/server';
import {NeuralMap} from '../dist/index.js';
import {prepare} from './fixture.mjs';
import {existsSync} from 'node:fs';

test('Chromium: SSR hydration, one controller, change callbacks/options/data, invalid update and cleanup', async t=>{
  const executablePath=process.env.CHROMIUM_PATH || chromium.executablePath();
  if(!existsSync(executablePath)) {
    if(process.env.CI || process.env.CHROMIUM_PATH) throw new Error('Chromium not installed: '+executablePath);
    t.skip('Install Chromium with playwright-core install chromium, or set CHROMIUM_PATH');return;
  }
  const bundle=await build({entryPoints:['tests/browser-client.mjs'],bundle:true,write:false,platform:'browser',format:'iife',define:{'process.env.NODE_ENV':'"development"'}});
  const options={title:'District map',projection:'equalEarth',width:600,height:350,showControls:true};
  const markup=renderToString(React.createElement(StrictMode,null,React.createElement(NeuralMap,{data:prepare(),options})));
  const server=createServer((req,res)=>{
    if(req.url==='/client.js'){res.writeHead(200,{'Content-Type':'text/javascript'});res.end(bundle.outputFiles[0].text);return;}
    res.writeHead(200,{'Content-Type':'text/html','Content-Security-Policy':"require-trusted-types-for 'script'; trusted-types 'none'"});res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root" style="width:100%;max-width:640px">'+markup+'</div><script src="/client.js"></script>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
    const page=await browser.newPage({viewport:{width:800,height:640}});
    const consoleErrors=[];page.on('pageerror',e=>consoleErrors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.waitForFunction(()=>window.fixture?.status().hasController && !document.querySelector('[data-neural-map-ssr]'));
    const status=()=>page.evaluate(()=>window.fixture.status());
    const initial=await status();
    assert.equal(initial.interactive,true);
    assert.deepEqual(initial.hydrateErrors,[]);
    assert.ok(initial.focused.length>0&&initial.focused.every(Boolean));
    await page.evaluate(()=>window.fixture.equivalent());
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.equal((await status()).renders,initial.renders);
    // Exercise the existing SVG rather than a full redraw. The region click
    // below also proves that delegated interaction survives layer replacement.
    assert.equal(await page.evaluate(()=>trustedTypes.defaultPolicy),null);
    const svg=await page.locator('[data-neural-map-host] [data-map-stage] > svg[data-neural-map]').elementHandle();
    for(const x of [.25,.75,0]){
      await page.evaluate(x=>window.fixture.setLayers(x),x);
      await page.waitForFunction(x=>window.fixture.status().opts.title===(x?'Layer '+x:'District map'),x);
      const state=await svg.evaluate(node=>({
        attached:node.isConnected, labels:node.querySelector('[data-map-labels]').textContent,
        layers:['point','route','area','tile'].map(key=>Array.from(node.querySelectorAll('[data-'+key+']'),
          el=>[el.getAttribute('data-'+key),el.getBBox().width]))
      }));
      assert.equal(state.attached,true);
      if(x)assert.match(state.labels,/West/);
      else assert.equal(state.labels,'');
      for(const [index,items] of state.layers.entries()){
        const prefix=['p','r','a','t'][index];
        if(x)assert.ok(items.length&&items.every(([id,width])=>id===prefix+x&&width>0));
        else assert.equal(items.length,0);
      }
    }
    await svg.dispose();
    const originalReady=initial.ready;
    assert.equal(initial.ready-initial.destroyed,1);
    assert.equal(await page.locator('[data-neural-map-host] .nm-map-surface').count(),1);
    await page.locator('[data-neural-map-host] [data-feature="West"]').first().click();
    await page.waitForFunction(()=>window.fixture.status().eventLog.some(e=>e[0]==='first'&&e[1]==='West'));
    assert.ok((await status()).eventLog.some(e=>e[0]==='options'&&e[1]==='West'));
    await page.evaluate(()=>window.fixture.callbacks());
    await page.waitForTimeout(100);
    await page.evaluate(()=>window.fixture.select('East'));
    await page.waitForFunction(()=>window.fixture.status().eventLog.some(e=>e[0]==='second'&&e[1]==='East'));
    assert.equal((await status()).ready,originalReady);
    await page.evaluate(()=>window.fixture.zoom());
    await page.waitForFunction(()=>window.fixture.status().camera.zoom>1);
    await page.evaluate(()=>window.fixture.update());
    await page.waitForFunction(()=>window.fixture.status().title===640);
    assert.equal((await status()).ready,originalReady);
    const beforeDrop=await status();
    assert.equal(beforeDrop.opts.title,'Updated');
    assert.equal(beforeDrop.opts.showControls,true);
    await page.evaluate(()=>window.fixture.dropOptions());
    await page.waitForTimeout(100);
    const afterDrop=await status();
    assert.equal(afterDrop.opts.title,null,'Removing a declarative property must remove the old value');
    assert.equal(afterDrop.opts.showControls,null,'The controlled options object is a complete snapshot');
    assert.equal(afterDrop.camera.zoom,beforeDrop.camera.zoom,'Compatible local camera is retained');
    assert.equal(afterDrop.ready,originalReady,'Removing a prop does not remount');
    const oldCallbackCount=afterDrop.eventLog.filter(e=>e[0]==='options').length;
    await page.evaluate(()=>window.fixture.select('West'));
    await page.waitForFunction(()=>window.fixture.status().eventLog.some(e=>e[0]==='removed'&&e[1]==='West'));
    assert.equal((await status()).eventLog.filter(e=>e[0]==='options').length,oldCallbackCount,'Removed callback is no longer invoked');
    await page.evaluate(()=>window.fixture.invalid());
    await page.waitForFunction(()=>window.fixture.status().diagnostics.length>0);
    assert.equal((await status()).interactive,true);
    await page.evaluate(()=>window.fixture.recover());
    await page.waitForFunction(()=>window.fixture.status().title===620);
    assert.equal((await status()).ready,originalReady);
    // Exercise genuine mount/unmount cycles with one framework root. This
    // catches orphan SDK controllers and invalid initial options, including
    // React StrictMode's setup/cleanup cycle.
    await page.evaluate(()=>window.fixture.hideMap());
    await page.waitForFunction(()=>window.fixture.status().ready===window.fixture.status().destroyed&&!document.querySelector('[data-neural-map-host]'));
    const previousDiagnosticCount=(await status()).diagnostics.length;
    await page.evaluate(()=>window.fixture.showInvalid());
    await page.waitForFunction(n=>window.fixture.status().diagnostics.length>n,previousDiagnosticCount);
    assert.equal((await status()).interactive,false);
    assert.equal(await page.locator('[data-neural-map-ssr]').count(),1);
    await page.evaluate(()=>window.fixture.showValid());
    await page.waitForFunction(()=>window.fixture.status().hasController&&!document.querySelector('[data-neural-map-ssr]'));
    for(let i=0;i<12;i++){
      await page.evaluate(()=>window.fixture.hideMap());
      await page.waitForFunction(()=>window.fixture.status().ready===window.fixture.status().destroyed&&!document.querySelector('[data-neural-map-host]'));
      await page.evaluate(()=>window.fixture.showValid());
      await page.waitForFunction(()=>window.fixture.status().hasController&&!document.querySelector('[data-neural-map-ssr]'));
      assert.equal((await status()).ready-(await status()).destroyed,1);
      assert.equal(await page.locator('[data-neural-map-host] .nm-map-surface').count(),1);
    }
    await page.evaluate(()=>window.fixture.unmount());
    assert.equal((await status()).interactive,false);
    assert.equal((await status()).ready,(await status()).destroyed);
    assert.equal(await page.locator('[data-neural-map-react]').count(),0);
    assert.deepEqual(consoleErrors,[]);
    const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const mobileErrors=[];mobile.on('pageerror',e=>mobileErrors.push(e.message));
    await mobile.goto('http://127.0.0.1:'+server.address().port);
    await mobile.waitForFunction(()=>window.fixture?.status().hasController);
    await mobile.locator('[data-neural-map-host] [data-feature="West"]').first().tap();
    await mobile.waitForFunction(()=>window.fixture.status().eventLog.some(e=>e[0]==='first'&&e[1]==='West'));
    assert.equal(await mobile.locator('[data-neural-map-host] .nm-map-surface').count(),1);
    assert.deepEqual(await mobile.evaluate(()=>window.fixture.status().hydrateErrors),[]);
    assert.deepEqual(mobileErrors,[]);
    await mobile.close();
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
});
