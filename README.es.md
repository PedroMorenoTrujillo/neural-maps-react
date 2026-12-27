# Neural Maps React

Mapas interactivos para React 19 con Neural Maps Web 1.0.3. El componente gestiona el montaje, la actualización de datos y la limpieza de recursos.

[Showcase](https://maps.neuralui.org/mapas/world?lang=es&integration=react) · [Guía de integración](https://maps.neuralui.org/docs/integracion?lang=es&integration=react) · [API del adaptador](https://maps.neuralui.org/docs/api?lang=es&integration=react) · [API Web](https://maps.neuralui.org/docs/api?lang=es&integration=javascript) · [README y ejemplo completo en inglés](./README.md)

```sh
npm install @neural-maps/react
```

```tsx
import { useMemo } from 'react';
import { NeuralMap } from '@neural-maps/react';
import type { MapOptions, PreparedMap } from '@neural-maps/react';

export function Example({ data }: { data: PreparedMap }) {
  const options = useMemo<MapOptions>(() => ({
    title: 'Mapa',
    projection: 'equalEarth',
    showControls: true,
    touchInteraction: 'page',
  }), []);
  return <NeuralMap data={data} options={options} />;
}
```

Prepara la fuente con `prepareMap` de `@neural-maps/web`. Las opciones de Web se conservan íntegramente. Usa `onMapReady` o una referencia `MapHandle` para acceder al controlador compartido y `onDiagnostic` para errores de preparación o actualización. Para cambios de datos y configuración utiliza nuevas referencias inmutables: el componente actualiza el controlador existente y lo libera al desmontarse.

El HTML de servidor incluye un SVG estático con identificadores de instancia. Tras la hidratación se activa el controlador Web. Cuando una capa de puntos supera el límite vectorial o faltan recursos de imagen, el SVG inicial puede mostrar solo la geometría base hasta que el navegador complete el mapa.

MIT © Pedro Moreno Trujillo.

Las anotaciones interactivas reciben foco y selección solo si se proporciona `onAnnotationSelect` como propiedad de React o dentro de `options`. Añadir o quitar el callback actualiza el mapa existente sin volver a montarlo.

Las opciones sustituyen la configuración anterior. Al omitir una propiedad, el motor recupera su control y puede conservar la cámara y la selección si son compatibles. Para borrar la selección, usa `selectedId: null`. Para restablecer una cámara no controlada, llama a `resetView()`. Usa `controller.updateOptions` solo para actualizaciones parciales imperativas.

Si la página contiene varias raíces SSR de React independientes, configura un `identifierPrefix` distinto por raíz, igual en el servidor y en la hidratación.

Conserva referencias estables para los datos y las opciones. Filtra los eventos `render` antes de actualizar el estado del componente padre. Los callbacks del componente y de las opciones se ejecutan independientemente. Las excepciones síncronas se notifican mediante `onEventError` y cancelan el zoom automático de un clúster.

[Repositorio](https://github.com/PedroMorenoTrujillo/neural-maps-react) · [Incidencias](https://github.com/PedroMorenoTrujillo/neural-maps-react/issues) · [Licencia MIT](./LICENSE)
