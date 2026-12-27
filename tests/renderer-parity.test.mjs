import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {createServer} from 'node:http';
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import {scenes} from './renderer-parity-fixtures.mjs';
import {renderMapSvg} from '@neural-maps/web/ssr';
import {renderToString} from 'react-dom/server';
import React from 'react';
import {NeuralMap} from '../dist/index.js';

const images=new Set(['equalEarth','orthographic','symbols','tiles-square','tiles-circle','inset','canvas-points']);
test('Published world dataset: 23 SDK scene contracts render with React SSR',()=>{
  for(const scene of scenes()){
    assert.equal(renderMapSvg(scene.data,scene.options).status,'ok',scene.id);
    const markup=renderToString(React.createElement(NeuralMap,{data:scene.data,options:scene.options}));
    assert.match(markup,/<svg\b/,'missing SSR map: '+scene.id);
    assert.ok(markup.includes(scene.id),'missing title: '+scene.id);
    if(scene.id==='annotations'){
      assert.match(markup,/data-annotation="note"[^>]+role="img"/);
      const enabled=renderToString(React.createElement(NeuralMap,{data:scene.data,options:scene.options,onAnnotationSelect:()=>{}}));
      assert.match(enabled,/data-annotation="note"[^>]+tabindex="-1"[^>]+role="button"/);
    }
  }
});
test('Chromium: React and JS render the same 23 SDK scenes on desktop and mobile', {timeout:180000}, async t=>{
  const executablePath=process.env.CHROMIUM_PATH||chromium.executablePath();
  if(!existsSync(executablePath)){
    if(process.env.CI||process.env.CHROMIUM_PATH)throw new Error('Chromium not installed: '+executablePath);
    t.skip('Chromium unavailable');return;
  }
  const bundle=await build({entryPoints:['tests/renderer-parity-client.mjs'],bundle:true,write:false,platform:'browser',format:'iife',define:{'process.env.NODE_ENV':'"development"'}});
  const server=createServer((req,res)=>{
    if(req.url==='/client.js'){res.writeHead(200,{'Content-Type':'text/javascript'});res.end(bundle.outputFiles[0].text);return;}
    res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}#host{width:min(100%,640px);margin:0}</style><div id="host"></div><script src="/client.js"></script>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
    for(const device of [{name:'desktop',viewport:{width:800,height:640}},{name:'mobile',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}]){
      const {name,...context}=device;
      const page=await browser.newPage(context);
      const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
      await page.goto('http://127.0.0.1:'+server.address().port);
      await page.waitForFunction(()=>window.parity);
      const cases=await page.evaluate(()=>window.parity.cases);
      for(const [index,id] of cases.entries()){
        await page.evaluate(index=>window.parity.mount(index,'web'),index);
        const first=await page.evaluate(()=>window.parity.snapshot());
        assert.ok(first.bounds.width<= Math.min(device.viewport.width,640)+1,name+'/'+id+' direct overflow');
        const image=images.has(id)?await page.locator('#host').screenshot({animations:'disabled'}):null;
        const direct=await page.evaluate(()=>window.parity.interact());
        const directCallbacks=await page.evaluate(()=>window.parity.callbackAudit());
        await page.evaluate(index=>window.parity.mount(index,'react'),index);
        const second=await page.evaluate(()=>window.parity.snapshot());
        if(second.svg!==first.svg){
          let at=0;while(at<first.svg.length&&first.svg[at]===second.svg[at])at++;
          throw new Error(name+'/'+id+' SVG offset '+at+' direct: '+first.svg.slice(at-35,at+140)+' react: '+second.svg.slice(at-35,at+140));
        }
        const {svg:svg1,...firstRest}=first;const {svg:svg2,...secondRest}=second;
        assert.deepEqual(secondRest,firstRest,name+'/'+id+' export mismatch');
        if(image){
          const react=await page.locator('#host').screenshot({animations:'disabled'});
          assert.ok(image.equals(react),name+'/'+id+' rendered pixels differ');
        }
        if(id==='annotations'){
          const enabled=await page.evaluate(()=>window.parity.toggleAnnotation(true));
          assert.deepEqual(enabled,{same:true,ready:1,role:'button'});
          const annotation=page.locator('[data-neural-map-host] [data-annotation="note"]');
          if(name==='mobile')await annotation.tap();else await annotation.click();
          await page.waitForFunction(()=>window.parity.annotationHits().includes('note'));
          const disabled=await page.evaluate(()=>window.parity.toggleAnnotation(false));
          assert.deepEqual(disabled,{same:true,ready:1,role:'img'});
        }
        const wrapped=await page.evaluate(()=>window.parity.interact());
        const wrappedCallbacks=await page.evaluate(()=>window.parity.callbackAudit());
        assert.deepEqual(wrappedCallbacks.engine,directCallbacks.engine,name+'/'+id+' Web callback payload mismatch');
        assert.deepEqual(wrappedCallbacks.props,directCallbacks.engine,name+'/'+id+' adapter callback payload mismatch');
        assert.deepEqual(wrappedCallbacks.events,direct.events,name+'/'+id+' generic adapter event stream mismatch');

        assert.deepEqual(wrapped,direct,name+'/'+id+' activation/zoom/reset mismatch');
        assert.ok(wrapped.zoom>wrapped.before.zoom,name+'/'+id+' zoom did not change');
        assert.equal(await page.locator('[data-neural-map-host] .nm-map-surface').count(),1,name+'/'+id+' duplicate surface');
        await page.evaluate(()=>window.parity.clear());
        assert.equal(await page.locator('.nm-map-surface').count(),0,name+'/'+id+' leaked surface');
        console.log('PARITY',name,id,'select',wrapped.activation??'n/a',wrapped.activationDiagnostic??'');
      }
      // Verify either callback alone can cancel the cluster default action.
      const clusterIndex=cases.indexOf('clusters');
      for(const cancelFrom of ['props','engine']){
        await page.evaluate(([index,source])=>window.parity.mount(index,'react',source),[clusterIndex,cancelFrom]);
        await page.evaluate(()=>window.parity.interact());
        const audit=await page.evaluate(()=>window.parity.callbackAudit());
        assert.equal(audit.engine.filter(e=>e[0]==='onClusterSelect').length,1);
        assert.equal(audit.props.filter(e=>e[0]==='onClusterSelect').length,1);
        await page.evaluate(()=>window.parity.clear());
      }
      assert.deepEqual(errors,[],name+' browser errors');
      await page.close();
    }
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
});
