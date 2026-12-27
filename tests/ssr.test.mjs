import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { NeuralMap, Map } from '../dist/index.js';
import { prepare, districts } from './fixture.mjs';

const map = (options = {}, data = prepare()) => React.createElement(NeuralMap, {data, options});
test('server HTML contains actual geometry, accessibility, and no browser mount', () => {
  const html = renderToString(map({title:'District map'}));
  assert.match(html, /data-neural-map-ssr/);
  assert.match(html, /data-feature="West"/);
  assert.match(html, /data-feature="East"/);
  assert.match(html, /aria-label="District map"/);
  assert.match(html, /data-neural-map-host=""[^>]*><\/div>/);
  assert.equal(NeuralMap, Map);
});
test('SSR is stable across independent renders and unrelated engine renders', () => {
  const first = renderToString(map({title:'Stable'}));
  renderToString(map({title:'Other'}));
  assert.equal(renderToString(map({title:'Stable'})), first);
});
test('multiple maps have distinct SVG clip IDs and valid references', () => {
  const html = renderToString(React.createElement(React.Fragment,null,map(),map()));
  const clipIds = [...html.matchAll(/<clipPath id="([^"]+-frame-clip)"/g)].map(x => x[1]);
  assert.equal(clipIds.length,2);
  assert.equal(new Set(clipIds).size,2);
  for (const id of clipIds) assert.ok(html.includes('url(#'+id+')'));
});
test('source labels and titles are escaped instead of injecting HTML', () => {
  const feature = {...districts.features[0],properties:{name:'<script>alert(1)</script>'}};
  const html=renderToString(map({title:'"><script>alert(2)</script>'},prepare({...districts,features:[feature]})));
  assert.doesNotMatch(html,/<script>/);
  assert.match(html,/&lt;script&gt;/);
});
test('invalid options provide a safe accessible fallback', () => {
  const html=renderToString(map({title:'Invalid projection',projection:'does-not-exist'}));
  assert.match(html,/data-neural-map-ssr/);
  assert.doesNotMatch(html,/data-map-frame-clip/);
  assert.match(html,/aria-label="Invalid projection"/);
});

test('dense point layers defer glyphs while preserving server-side geography', async () => {
  const {preparePointLayer}=await import('@neural-maps/web');
  const dense=preparePointLayer(Array.from({length:20001},(_,i)=>({
    id:'p-'+i,coordinate:[0.5+(i%100)/1000,0.5+(i%50)/1000]
  })),{id:'dense',maxPoints:21000});
  assert.equal(dense.status,'ok');
  const html=renderToString(map({pointLayers:[dense.value],pointRenderer:'canvas'}));
  assert.match(html,/data-feature="West"/);
  assert.match(html,/Point layers will appear when the map becomes interactive/);
  assert.doesNotMatch(html,/data-point="p-20000"/);
});

test('the responsive fallback reserves the requested height',async()=>{
 const markup=await renderToString(map({title:'Responsive',height:320}));
 assert.match(markup,/height:320px/);
});
