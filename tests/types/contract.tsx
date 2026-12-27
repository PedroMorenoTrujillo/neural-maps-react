import { createRef } from 'react';
import { NeuralMap } from '../../dist/index.js';
import type { MapHandle, MapProps, PreparedMap, MapOptions, MapDiagnostic, MapController } from '../../dist/index.js';

declare const data: PreparedMap;
declare const options: MapOptions;
const ref = createRef<MapHandle>();
const props: MapProps = {
  ref, data, options,
  onMapReady: (controller: MapController) => controller.resetView(),
  onDiagnostic: (diagnostic: MapDiagnostic) => console.log(diagnostic.code),
  onFeatureSelect: region => console.log(region?.id),
  onHover: context => console.log(context),
  onInsetCameraChange: event => console.log(event.id, event.camera.zoom),
  onCameraChange: camera => console.log(camera.zoom),
  onColorLegendPageChange: event => console.log(event.context, event.page),
  onColorClassVisibilityChange: event => console.log(event),
  onPointRendererFallback: (diagnostic, viewId) => console.log(diagnostic, viewId),
  onEventError: diagnostic => console.log(diagnostic),
  onClusterSelect: () => false,
};
export const Example = <NeuralMap {...props} />;
// @ts-expect-error data must be PreparedMap
export const Invalid = <NeuralMap data="invalid" />;
// @ts-expect-error onCameraChange receives a typed camera
export const InvalidCallback = <NeuralMap data={data} onCameraChange={(x: string) => console.log(x)} />;
