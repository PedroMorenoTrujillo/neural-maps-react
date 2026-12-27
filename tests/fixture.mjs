import { prepareMap } from '@neural-maps/web';
export const districts = {
  type: 'FeatureCollection',
  features: ['West', 'East'].map((name, i) => ({
    type: 'Feature', id: name, properties: { name },
    geometry: { type: 'Polygon', coordinates: [[[i,0],[i+1,0],[i+1,1],[i,1],[i,0]]] }
  }))
};
export function prepare(input = districts) {
  const result = prepareMap(input, {source: { title: 'Two districts', version:'1', url:'local:', license:'MIT', attribution:'Neural Maps example' }});
  if (result.status !== 'ok') throw new Error(result.diagnostic.message);
  return result.value;
}
