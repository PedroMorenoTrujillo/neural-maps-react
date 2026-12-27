# Neural Maps React

Interactive maps for React 19 powered by Neural Maps Web 1.0.3. The component handles mounting, data updates and cleanup.

[Maps showcase](https://maps.neuralui.org/mapas/world?lang=en&integration=react) · [Integration guide](https://maps.neuralui.org/docs/integracion?lang=en&integration=react) · [Adapter API](https://maps.neuralui.org/docs/api?lang=en&integration=react) · [Web engine API](https://maps.neuralui.org/docs/api?lang=en&integration=javascript) · [Español](./README.es.md)

## Install

```sh
npm install @neural-maps/react
```

React 19 is the supported peer. There is no separate map renderer or CSS framework to install. Web supplies the matching Core.

## Create a map

This example uses fictional districts, has no external data request, and can render on both server and client.

```tsx
import { useMemo, useRef, useState } from 'react';
import { NeuralMap } from '@neural-maps/react';
import type { MapHandle, MapOptions, PreparedMap } from '@neural-maps/react';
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
```

## Component API

| Prop | Description |
| --- | --- |
| `data: PreparedMap` | Required prepared source from the Web engine. |
| `options?: MapOptions` | Full Web map options; defaults to an empty options object. |
| `ref?: Ref<MapHandle>` | Access the mounted controller through `getController()`. |
| `id`, `className`, `style` | Applied to the React-owned outer element. |
| `onMapReady` | Receives the controller after successful mounting. |
| `onDiagnostic` | Receives the structured diagnostic from a rejected create or update. |
| `onMapEvent` | Receives the typed Web interaction event stream. |

Interaction callback props: `onFeatureSelect`, `onHover`, `onCameraChange`, `onInsetCameraChange`, `onMarkerSelect`, `onPointSelect`, `onClusterSelect`, `onRouteSelect`, `onAreaSelect`, `onTileSelect`, `onAnnotationSelect`, `onLayerVisibilityChange`, `onColorLegendPageChange`, `onColorClassVisibilityChange`, `onRasterTileEvent`, `onPointRendererFallback` and `onEventError`.

Annotations are focusable/selectable only when the annotation itself is interactive and an `onAnnotationSelect` callback is supplied (either in options or as a React prop). Adding/removing that callback updates the existing controller without remounting.

Props and callbacks in `options` can coexist. Each receives the corresponding event. Returning `false` from either cluster selection callback cancels the engine's default cluster action. Inset-camera and legend-page props receive an object, while the corresponding Web callbacks retain their original two arguments.

The component is also exported as `Map`. All public Web map types are re-exported by the adapter. Import functions for data preparation, rendering extensions, source loading, accessibility, composition, and export from the official Web entry points.

## React lifecycle and SSR

- Keep prepared data and options stable between renders; replace them immutably when they change. The adapter updates the same controller, rather than destroying it on every render. The options prop replaces the previous configuration. Omitting a key releases control of that setting. Compatible camera and selection state can persist. Set `selectedId: null` to clear a selection or call `resetView()` to reset an uncontrolled camera. Use `controller.updateOptions` only for deliberate imperative patches.
- Pass different map components to create independent controllers. No process-global map instance is shared.
- Access the controller after `onMapReady`, or through the mounted ref. The controller provides camera, selections, focus, layer visibility, snapshot, export and extension methods. It is destroyed automatically on unmount.
- The initial server HTML contains a static SVG produced by the Web engine. IDs are scoped using React's `useId` so multiple map instances in the same root do not collide. For independently server-rendered React roots on the same page, set a distinct matching `identifierPrefix` when rendering and hydrating each root. The Web engine mounts after hydration and the React-owned fallback is then removed. Dense point layers or unavailable image resources may render as a base-geometry fallback until the interactive engine is ready.
- In React Server Components, create a client component to prepare the raw, serializable GeoJSON and render the map. Do not rely on serializing a prepared engine model across an RSC boundary.
- Set `touchInteraction: 'page'` when a map is embedded in a vertically scrolling mobile page; use `'map'` for independent gesture-driven map views.
- For UI requiring custom tooltip content, use the Web engine's typed `tooltip` options. Do not inject arbitrary untrusted HTML.

The adapter does not fork or duplicate map rendering logic. All render options, optional modules, coordinate spaces and supported geometries are governed by the matching Web engine contract.

## License

MIT © Pedro Moreno Trujillo. Map sources and geographic datasets retain their own attribution and license requirements.

## Maintainer verification

```sh
npm ci
npx playwright-core install chromium
npm run check
```

Set `CHROMIUM_PATH` to an existing Chromium/Chrome executable if preferred. The checks include compilation, typed README examples, server SVG, hydration, actual mouse/touch interaction in Chromium, controller update and teardown, and package inspection.

Keep references stable, especially for large datasets. Filter `render` events before writing parent state. Equivalent plain options can reuse the current scene. Component and option callbacks run independently. Synchronous exceptions reach `onEventError` and cancel automatic cluster zoom. The ready callback runs once the interactive surface is visible. With automatic width, the initial SVG reserves the configured height.

[Source](https://github.com/PedroMorenoTrujillo/neural-maps-react) · [Issues](https://github.com/PedroMorenoTrujillo/neural-maps-react/issues) · [MIT license](./LICENSE)
