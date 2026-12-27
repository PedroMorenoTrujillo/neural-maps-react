import React from 'react';
import {NeuralMap} from '../dist/index.js';
import {prepare} from './fixture.mjs';
export const data=prepare();
export const opts=[
  {title:'Rounded districts',projection:'equalEarth',width:600,height:350,appearance:{border:{radius:18}}},
  {title:'Inset districts',projection:'equalEarth',width:600,height:350,insets:[{id:'east-inset',name:'East inset',featureIds:['East'],viewport:{x:70,y:65,width:25,height:30,units:'percent'},shape:'ellipse'}]}
];
export function app(handlers=[{},{}]){
  return React.createElement(React.Fragment,null,...opts.map((options,i)=>React.createElement(NeuralMap,{key:i,id:'map-'+i,data,options,...handlers[i]})));
}
