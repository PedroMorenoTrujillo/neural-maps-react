'use client';

import { useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { CSSProperties, Ref } from 'react';
import { createMap } from '@neural-maps/web/map';
import type {
  MapController, MapOptions, PreparedMap, MapDiagnostic, MapRegion, MapEvent,
  MapColorLegendContext, MapCamera,
} from '@neural-maps/web';
import { bindMapCallbacks, equivalentMapOptions, revealMapHost } from '@neural-maps/web/adapter';
import { fallbackNode } from './ssr.js';

export interface MapHandle {
  getController(): MapController | undefined;
}

export interface MapProps {
  readonly data: PreparedMap;
  readonly options?: MapOptions;
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly id?: string;
  readonly ref?: Ref<MapHandle>;
  readonly onMapReady?: (controller: MapController) => void;
  readonly onDiagnostic?: (diagnostic: MapDiagnostic) => void;
  readonly onMapEvent?: (event: MapEvent) => void;
  readonly onFeatureSelect?: (region: MapRegion | undefined) => void;
  readonly onHover?: MapOptions['onHover'];
  readonly onInsetCameraChange?: (event: Readonly<{ id: string; camera: MapCamera }>) => void;
  readonly onCameraChange?: MapOptions['onCameraChange'];
  readonly onColorLegendPageChange?: (event: Readonly<{ context: MapColorLegendContext; page: number }>) => void;
  readonly onColorClassVisibilityChange?: MapOptions['onColorClassVisibilityChange'];
  readonly onRasterTileEvent?: MapOptions['onRasterTileEvent'];
  readonly onMarkerSelect?: MapOptions['onMarkerSelect'];
  readonly onPointSelect?: MapOptions['onPointSelect'];
  readonly onClusterSelect?: MapOptions['onClusterSelect'];
  readonly onRouteSelect?: MapOptions['onRouteSelect'];
  readonly onAreaSelect?: MapOptions['onAreaSelect'];
  readonly onTileSelect?: MapOptions['onTileSelect'];
  readonly onAnnotationSelect?: MapOptions['onAnnotationSelect'];
  readonly onLayerVisibilityChange?: MapOptions['onLayerVisibilityChange'];
  readonly onPointRendererFallback?: MapOptions['onPointRendererFallback'];
  readonly onEventError?: MapOptions['onEventError'];
}

const emptyOptions: MapOptions = Object.freeze({});
interface MountedMap {
  readonly controller: MapController;
  data: PreparedMap;
  options: MapOptions;
  annotationSelectEnabled: boolean;
  refresh: (options:MapOptions) => void;
}

/** React owns the outer host and static fallback. Only the Web SDK owns
 * the interactive host; options/data changes update its existing controller. */
export function NeuralMap(props: MapProps) {
  const { data, options = emptyOptions } = props;
  const instanceId = useId();
  const annotationSelectEnabled = Boolean(props.onAnnotationSelect || options.onAnnotationSelect);
  const host = useRef<HTMLDivElement>(null);
  const mounted = useRef<MountedMap | undefined>(undefined);
  const callbacks = useRef(props);
  const [interactive, setInteractive] = useState(false);
  const fallback = useMemo(() => interactive ? undefined : fallbackNode(data,
    annotationSelectEnabled && !options.onAnnotationSelect ? {...options, onAnnotationSelect: () => {}} : options,
    instanceId), [interactive, data, options, instanceId, annotationSelectEnabled]);

  useEffect(() => { callbacks.current = props; }, [props]);
  useEffect(() => () => {
    mounted.current?.controller.destroy();
    mounted.current = undefined;
  }, []);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const existing = mounted.current;
    if (existing && existing.data === data && existing.annotationSelectEnabled === annotationSelectEnabled &&
        equivalentMapOptions(existing.options,options)) {
      existing.refresh(options);
      existing.options=options;
      return;
    }
    const {bound:resolved,refresh} = bindMapCallbacks(options, () => callbacks.current, annotationSelectEnabled);
    if (!existing) {
      const result = createMap(element, data, resolved);
      if (result.status === 'invalid') {
        callbacks.current.onDiagnostic?.(result.diagnostic);
        return;
      }
      mounted.current = { controller: result.value, data, options, annotationSelectEnabled, refresh };
      revealMapHost(element);
      setInteractive(true);
      callbacks.current.onMapReady?.(result.value);
      return;
    }
    // Props represent a complete declarative snapshot. updateOptions merges
    // partial patches and would retain keys removed from the props.
    const result = existing.controller.update(data, resolved);
    if (result.status === 'invalid') {
      callbacks.current.onDiagnostic?.(result.diagnostic);
      return;
    }
    existing.refresh = refresh;
    existing.data = data;
    existing.options = options;
    existing.annotationSelectEnabled = annotationSelectEnabled;
  }, [data, options, annotationSelectEnabled]);

  useImperativeHandle(props.ref, () => ({
    getController: () => mounted.current?.controller,
  }), []);

  return <div id={props.id} className={props.className} style={{ display: 'block', minWidth: 0, position: 'relative', ...props.style }} data-neural-map-react="">
    <div ref={host} data-neural-map-host="" style={interactive ? undefined : { position: 'absolute', inset: 0, visibility: 'hidden' }} />
    {!interactive && (fallback
      ? <div data-neural-map-ssr="">{fallback}</div>
      : <div data-neural-map-ssr="" role="img" aria-label={options.title ?? 'Neural Maps'} />)}
  </div>;
}

export { NeuralMap as Map };
export type * from '@neural-maps/web';
