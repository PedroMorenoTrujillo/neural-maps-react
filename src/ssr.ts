import {createElement, type ReactElement} from 'react';
import {mapFallback} from '@neural-maps/web/adapter';
import type {MapOptions,PreparedMap} from '@neural-maps/web';

const camel=(name:string)=>name.replace(/-([a-z])/g,(_,letter:string)=>letter.toUpperCase());
const names:Record<string,string>={class:'className',tabindex:'tabIndex',crossorigin:'crossOrigin','xlink:href':'xlinkHref'};
function svgNode(tag:string,attrs:Record<string,string>,children:Array<string|ReactElement>,key:number):ReactElement{
  const props:Record<string,unknown>={key};
  for(const name in attrs){
    const value=attrs[name]!;
    if(name==='style'){
      const style:Record<string,string>={};
      for(const pair of value.split(';')){
        const sep=pair.indexOf(':');
        if(sep<1)continue;
        const property=pair.slice(0,sep).trim();
        style[property.startsWith('--')?property:camel(property)]=pair.slice(sep+1).trim();
      }
      props.style=style;
    }else props[names[name]??(/^(data|aria)-/.test(name)?name:camel(name))]=value;
  }
  return createElement(tag,props,children.length===1?children[0]:children);
}
export function fallbackNode(data:PreparedMap,options:MapOptions,id:string){
  return mapFallback<ReactElement>(data,options,'react-'+id,svgNode);
}
