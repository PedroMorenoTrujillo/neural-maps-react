import {hydrateRoot} from 'react-dom/client';
import {app} from './multi-map-fixture.mjs';
const logs=[],errors=[],ready=[];
window.result={logs,errors,ready};
hydrateRoot(document.getElementById('root'),app([0,1].map(i=>({onMapReady:()=>ready.push(i),onFeatureSelect:r=>logs.push([i,r?.id])}))),{onRecoverableError:e=>errors.push(e.message)});
