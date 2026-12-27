import { useMemo, useRef, useState } from 'react';
import { NeuralMap } from '../../dist/index.js';
import type { MapHandle, MapOptions, PreparedMap } from '../../dist/index.js';
import { prepareMap } from '@neural-maps/web';

const regions = {
  type: 'FeatureCollection' as const,
  features: ['West', 'East'].map((name, i) => ({
    type: 'Feature' as const, id: name, properties: { name },
    geometry: {
      type: 'Polygon' as const,
      coordinates: [[[i, 0], [i + 1, 0], [i + 1, 1], [i, 1], [i, 0]]],
    },
  })),
};

function prepareDistricts(): PreparedMap {
  const result = prepareMap(regions, {
    source: {
      title: 'Two districts', version: '1', url: 'local:',
      license: 'MIT', attribution: 'Neural Maps example',
    },
  });
  if (result.status !== 'ok') throw new Error(result.diagnostic.message);
  return result.value;
}

export function DistrictMap() {
  const mapRef = useRef<MapHandle>(null);
  const data = useMemo(prepareDistricts, []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const options = useMemo<MapOptions>(() => ({
    title: 'District boundaries',
    height: 320,
    projection: 'equalEarth',
    selectedId,
    showControls: true,
    touchInteraction: 'page',
  }), [selectedId]);

  return (
    <>
      <button onClick={() => mapRef.current?.getController()?.resetView()}>
        Reset view
      </button>
      <NeuralMap
        ref={mapRef}
        data={data}
        options={options}
        onFeatureSelect={region => setSelectedId(region?.id ?? null)}
        onDiagnostic={diagnostic => console.error(diagnostic.message)}
      />
    </>
  );
}
