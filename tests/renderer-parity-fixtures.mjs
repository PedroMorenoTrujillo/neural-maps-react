import worldTopology from 'world-atlas/countries-110m.json' with {type:'json'};
import {prepareMap, preparePointLayer, prepareRegionBubbleLayer, prepareRouteLayer, prepareTileLayer, prepareGeoHeatmapLayer, prepareAnnotationLayer} from '@neural-maps/web';
export const checked = result => {
  if(result.status !== 'ok') throw new Error(result.diagnostic.code+': '+result.diagnostic.message);
  return result.value;
};
const source = {title:'World Atlas 110m',url:'https://maps.neuralui.org/data/world-110m.topo.json',license:'ISC',version:'110m',attribution:'Natural Earth / World Atlas'};
const sampleSource = {title:'Synthetic examples',url:'local:',license:'MIT',version:'1',attribution:'Neural Maps test data'};
const world=checked(prepareMap(worldTopology,{source,objectName:'countries',idProperty:'name'}));
const values=world.features.map((feature,i)=>({featureId:feature.id,value:i%9===0?null:i%100}));
const points=[{id:'madrid',name:'Madrid',coordinate:[-3.7,40.4],value:20,symbol:'square'},{id:'paris',name:'Paris',coordinate:[2.35,48.86],value:50,symbol:'diamond'},{id:'tokyo',name:'Tokyo',coordinate:[139.69,35.67],value:90,symbol:'circle'},{id:'ny',name:'New York',coordinate:[-74,40.7],value:70,symbol:'triangle'}];
const tileData=Array.from({length:12},(_,i)=>({id:'s'+i,name:'Seat '+i,x:i%4,y:Math.floor(i/4),value:i}));
const routes=[{id:'atlantic',coordinates:[[-74,40.7],[-3.7,40.4]],value:8},{id:'pacific',coordinates:[[139.69,35.67],[-122.4,37.78]],value:22}];
const cityPoints=Array.from({length:70},(_,i)=>({id:'p'+i,coordinate:[-3.7+(i%10)*0.1,40.4+Math.floor(i/10)*0.1],value:i}));
const cells=Array.from({length:12},(_,i)=>({id:'cell'+i,coordinate:[-20+i%4*10,30+Math.floor(i/4)*10],value:i}));
const base={width:640,height:360,showControls:true,touchInteraction:'map',title:'Map'};
const make=(id,options={},data=world,activate)=>({id,data,options:{...base,title:id,...options},activate});
export function scenes(){
  return [
    ...['equalEarth','mercator','orthographic','equirectangular','miller'].map(projection=>make(projection,{projection,showLabels:projection==='equalEarth'},world,{kind:'region',id:'Spain'})),
    make('choropleth',{data:values,colorScale:{domain:[0,100],colors:['#e8f4ff','#174ab4']},colorLegend:{enabled:true}},world,{kind:'region',id:'Spain'}),
    make('color-class-legend',{data:values,colorScale:{classes:[{to:50,color:'#35a3bd'},{from:50,color:'#f9a132'}]},colorLegend:{enabled:true,classToggle:'automatic',indicator:true}},world,{kind:'region',id:'Spain'}),
    make('markers',{markers:points.map(({id,name,coordinate,value})=>({id,name,coordinate,value}))},world,{kind:'marker',id:'madrid'}),
    make('symbols',{pointLayers:[checked(preparePointLayer(points,{id:'symbols',radius:8}))]},world,{kind:'point',layerId:'symbols',id:'madrid'}),
    make('bubbles',{pointLayers:[checked(preparePointLayer(points,{id:'bubble',type:'bubble',minRadius:4,maxRadius:20}))],bubbleLegend:{enabled:true}},world,{kind:'bubble',layerId:'bubble',id:'paris'}),
    make('clusters',{pointLayers:[checked(preparePointLayer(cityPoints,{id:'cluster',cluster:{enabled:true,cellSize:45}}))]}),
    make('lines',{routeLayers:[checked(prepareRouteLayer(routes,{id:'routes',arrow:true,width:3}))]},world,{kind:'route',layerId:'routes',id:'atlantic'}),
    make('flows',{routeLayers:[checked(prepareRouteLayer(routes,{id:'flow',type:'flow',minWidth:3,maxWidth:12,arrow:true,curvature:'auto'}))]},world,{kind:'route',layerId:'flow',id:'atlantic'}),
    ...['square','hexagon','circle','diamond'].map(shape=>make('tiles-'+shape,{tileLayers:[checked(prepareTileLayer(tileData,{id:'seats',source:sampleSource,shape,gap:4}))],appearance:{tileHover:{}}},world,{kind:'tile',layerId:'seats',id:'s5'})),
    make('geo-heatmap',{areaLayers:[checked(prepareGeoHeatmapLayer(cells,{id:'heat',source:sampleSource,colSize:10,rowSize:10,colorScale:{colors:['#ffe9b6','#c4423f']}}))]},world,{kind:'area',layerId:'heat',id:'cell5'}),
    make('annotations',{annotationLayers:[checked(prepareAnnotationLayer([{id:'note',kind:'label',text:'Madrid',anchor:{type:'coordinate',coordinate:[-3.7,40.4]},interactive:true}],{id:'notes'}))]}),
    make('inset',{appearance:{border:{radius:16}},insets:[{id:'island',featureIds:['Japan'],viewport:{x:70,y:55,width:26,height:40,units:'percent'},shape:'ellipse',borderWidth:1}]}),
    make('planar',{showLabels:true},checked(prepareMap({type:'FeatureCollection',features:[{type:'Feature',id:'room',properties:{name:'Room'},geometry:{type:'Polygon',coordinates:[[[0,0],[400,0],[400,240],[0,240],[0,0]]]}}]},{source:sampleSource,coordinateSpace:'planar'})),{kind:'region',id:'room'}),
    make('canvas-points',{pointRenderer:'canvas',pointLayers:[checked(preparePointLayer(cityPoints,{id:'canvas',radius:4}))]},world,{kind:'point',layerId:'canvas',id:'p15'}),
    make('layer-visibility',{pointLayers:[checked(preparePointLayer(points,{id:'symbols'}))],routeLayers:[checked(prepareRouteLayer(routes,{id:'r'}))],showLegend:true,hiddenLayers:['r']},world,{kind:'point',layerId:'symbols',id:'ny'}),
  ];
}
