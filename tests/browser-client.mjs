import {preparePointLayer,prepareRouteLayer,prepareTileLayer,prepareGeoHeatmapLayer} from '@neural-maps/web';
function layerOptions(base,x){
 const source={title:'Sample',url:'local:',license:'MIT',version:'1',attribution:'Local'};
 const checked=r=>{if(r.status!=='ok')throw Error(r.diagnostic.message);return r.value;};
 return {...base,title:'Layer '+x,showLabels:true,pointRenderer:'svg',
   pointLayers:[checked(preparePointLayer([{id:'p'+x,coordinate:[x,.5]}],{id:'pins',radius:7}))],
   routeLayers:[checked(prepareRouteLayer([{id:'r'+x,coordinates:[[x,.2],[1.4,.8]]}],{id:'routes',width:3}))],
   areaLayers:[checked(prepareGeoHeatmapLayer([{id:'a'+x,coordinate:[x,.5],value:2}],{id:'heat',source,colSize:.1,rowSize:.1,colorScale:{colors:['#ffe9b6','#c4423f']}}))],
   tileLayers:[checked(prepareTileLayer([{id:'t'+x,x:0,y:0,name:'Tile',value:1}],{id:'tiles',source,shape:'hexagon'}))]
 };
}
import React, {StrictMode, createRef} from 'react';
import {hydrateRoot} from 'react-dom/client';
import {NeuralMap} from '../dist/index.js';
import {prepare, districts} from './fixture.mjs';
const data=prepare();
const ref=createRef();
const eventLog=[];
const focused=[];
let renders=0;
let ready=0, controller;
const diagnostics=[], hydrateErrors=[], destroyed=[];
const opts={title:'District map',projection:'equalEarth',width:600,height:350,showControls:true};
const optionsWithClick={...opts,onSelect:region=>eventLog.push(['options',region?.id])};
const props={data,options:optionsWithClick,ref,onMapEvent:e=>{if(e.type==='render')renders++;},onMapReady:c=>{
  const surface=c.getElement().querySelector('.nm-map-surface');
  surface.focus();focused.push(surface===document.activeElement);
  ready++;controller=c;c.onDestroy(()=>destroyed.push(true))},onDiagnostic:d=>diagnostics.push(d),onFeatureSelect:region=>eventLog.push(['first',region?.id]),onCameraChange:cam=>eventLog.push(['camera',cam.zoom])};
const app=props=>React.createElement(StrictMode,null,React.createElement(NeuralMap,props));
const root=hydrateRoot(document.getElementById('root'), app(props),{onRecoverableError:e=>hydrateErrors.push(e.message)});
window.fixture={
 setLayers:x=>root.render(app({...props,options:x?layerOptions(optionsWithClick,x):optionsWithClick})),
 status:()=>({ready,renders,focused, destroyed:destroyed.length, diagnostics, hydrateErrors, eventLog,
  interactive:!!controller&&!controller.isDestroyed(), hasController:ref.current?.getController()===controller,
  selected:controller?.captureState()?.selectedId??null, camera:controller?.getFrame().camera,
  title:controller?.getFrame()?.width, opts:controller?{title:controller.captureState().options.title??null,showControls:controller.captureState().options.showControls??null,tooltip:controller.captureState().options.tooltip??null}:null}),
 equivalent:()=>root.render(app({...props,options:{...optionsWithClick}})),
 callbacks:()=>root.render(app({...props,onFeatureSelect:region=>eventLog.push(['second',region?.id])})),
 update:()=>root.render(app({...props,options:{...optionsWithClick,width:640,title:'Updated'}})),
 dropOptions:()=>root.render(app({...props,options:{width:640,height:350,projection:'equalEarth'},onFeatureSelect:region=>eventLog.push(['removed',region?.id])})),
 invalid:()=>root.render(app({...props,options:{...optionsWithClick,projection:'not-real'}})),
 recover:()=>root.render(app({...props,data:prepare({...districts,features:[districts.features[0]]}),options:{...optionsWithClick,width:620}})),
 select:id=>controller.select(id),
 zoom:()=>controller.zoomBy(1.2,undefined,false),
 hideMap:()=>root.render(null),
 showInvalid:()=>root.render(app({...props,options:{...opts,projection:'not-real'}})),
 showValid:()=>root.render(app(props)),
 unmount:()=>root.unmount()
};
