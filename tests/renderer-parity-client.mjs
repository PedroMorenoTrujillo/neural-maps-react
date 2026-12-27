import React from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {NeuralMap} from '../dist/index.js';
import {createMap} from '@neural-maps/web/map';
import {getColorLegends} from '@neural-maps/web';
import {scenes} from './renderer-parity-fixtures.mjs';
let controller, root, events=[], diagnostics=[], scene, reactOptions, ready=0, annotationHits=[];
let engineCallbacks=[],propCallbacks=[],propEvents=[],engineCancels=true,propCancels=true;
const eventContract = {
  onSelect:['onFeatureSelect',region=>region?.id??null],
  onMarkerSelect:['onMarkerSelect',id=>id],
  onPointSelect:['onPointSelect',point=>point.id],
  onClusterSelect:['onClusterSelect',point=>point.id],
  onRouteSelect:['onRouteSelect',route=>route.id],
  onTileSelect:['onTileSelect',tile=>tile.id],
  onAreaSelect:['onAreaSelect',hit=>hit?.feature.id??null],
  onCameraChange:['onCameraChange',camera=>camera.zoom],
  onLayerVisibilityChange:['onLayerVisibilityChange',hidden=>[...hidden]],
};
const typedEngine=()=>({...Object.fromEntries(Object.entries(eventContract).map(([key,[prop,read]])=>[key,value=>{engineCallbacks.push([key,read(value)]);if(key==='onClusterSelect')return !engineCancels;}])) ,onInsetCameraChange:(id,camera)=>engineCallbacks.push(['onInsetCameraChange',id,camera.zoom]),onColorClassVisibilityChange:e=>engineCallbacks.push(['onColorClassVisibilityChange',e.classIndex,e.visible])});
const typedProps=()=>({...Object.fromEntries(Object.entries(eventContract).map(([key,[prop,read]])=>[prop,value=>{propCallbacks.push([key,read(value)]);if(key==='onClusterSelect')return !propCancels;}])) ,onInsetCameraChange:e=>propCallbacks.push(['onInsetCameraChange',e.id,e.camera.zoom]),onColorClassVisibilityChange:e=>propCallbacks.push(['onColorClassVisibilityChange',e.classIndex,e.visible]),onMapEvent:event=>propEvents.push(event.type)});

const cases=scenes();
const host=document.getElementById('host');
const normal=value=>value.replace(/nm-map-\d+/g,'nm-map-scoped');
const clear=()=>{
  if(root){root.unmount();root=undefined;}
  else controller?.destroy();
  controller=undefined;
  host.replaceChildren();
};
window.parity={
  cases:cases.map(x=>x.id),
  mount(index,implementation,cancelFrom='props'){
    clear();events=[];diagnostics=[];ready=0;annotationHits=[];engineCallbacks=[];propCallbacks=[];scene=cases[index];
    engineCancels=implementation==='web'||cancelFrom==='engine';propCancels=cancelFrom==='props';
    const options={...scene.options,...typedEngine(), onEvent:event=>events.push(event.type)};
    if(implementation==='web'){
      const result=createMap(host,scene.data,options);
      if(result.status!=='ok')throw new Error(JSON.stringify(result.diagnostic));
      controller=result.value;
    }else{
      root=createRoot(host);reactOptions=options;
      flushSync(()=>root.render(React.createElement(NeuralMap,{data:scene.data,options,...typedProps(),onMapReady:c=>{controller=c;ready++;},onDiagnostic:d=>diagnostics.push(d)})));
      if(!controller)throw new Error('React not ready: '+JSON.stringify(diagnostics));
    }
    return true;
  },
  snapshot(){
    const frame=controller.getFrame();
    const bounds=controller.getElement().getBoundingClientRect();
    return {svg:normal(controller.exportSvg()),regions:controller.exportCsv(),points:controller.exportPointsCsv(),routes:controller.exportRoutesCsv(),areas:controller.exportAreasCsv(),tiles:controller.exportTilesCsv(),camera:frame.camera,bounds:{width:bounds.width,height:bounds.height},diagnostics};
  },
  interact(){
    const before=controller.getFrame().camera;
    const eventStart=events.length;engineCallbacks=[];propCallbacks=[];propEvents=[];
    const activated=scene.activate?controller.activateItem(scene.activate):null;
    if(scene.id==='clusters'){
      const point=controller.getFrame().pointLayers[0].points.find(p=>p.count>1);
      if(!point)throw Error('Missing fixture cluster');
      const result=controller.activateItem({kind:'cluster',id:point.id,layerId:point.layerId});
      if(result.status!=='ok')throw Error('Failed to activate fixture cluster');
      if(controller.getFrame().camera.zoom!==before.zoom)throw Error('Cluster callback failed to cancel default zoom');
    }
    if(scene.id==='inset'){
      if(controller.setInsetCamera('island',{zoom:1.5,panX:0,panY:0}).status!=='ok')throw Error('Inset callback fixture failed');
    }
    if(scene.id==='layer-visibility'){
      if(controller.setLayerVisibility('r',true).status!=='ok')throw Error('Layer visibility fixture failed');
    }
    if(scene.id==='color-class-legend'){
      const panels=getColorLegends(controller.getFrame(),controller.captureState().options);
      if(panels.status!=='ok'||!panels.value.panels.length)throw Error('Color legend fixture failed');
      if(controller.setColorClassVisibility(panels.value.panels[0].id,0,false).status!=='ok')throw Error('Color class fixture failed');
    }
    controller.zoomBy(1.2,undefined,false);
    const zoom=controller.getFrame().camera.zoom;
    controller.resetView(undefined,false);
    const after=controller.getFrame().camera;
    return {activation:activated?.status,activationId:activated?.value?.id,activationDiagnostic:activated?.diagnostic?.code,zoom,before,after,events:events.slice(eventStart)};
  },
  toggleAnnotation(enable){
    const previous=controller;
    flushSync(()=>root.render(React.createElement(NeuralMap,{data:scene.data,options:reactOptions,...typedProps(),onMapReady:c=>{controller=c;ready++;},onAnnotationSelect:enable?hit=>annotationHits.push(hit.id):undefined})));
    return {same:controller===previous,ready,role:host.querySelector('[data-annotation="note"]')?.getAttribute('role')};
  },
  callbackAudit:()=>({engine:engineCallbacks,props:propCallbacks,events:propEvents}),
  annotationHits:()=>annotationHits,
  clear,
};
