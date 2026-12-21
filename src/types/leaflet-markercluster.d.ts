/**
 * Type augmentation for leaflet.markercluster.
 *
 * @types/leaflet.markercluster declares `markerClusterGroup` as a named
 * export function inside `declare module "leaflet"`, but the runtime plugin
 * attaches it as a property on the `L` default export. The code calls
 * `L.markerClusterGroup(...)`, so we augment the global `L` namespace to
 * expose it as a property. The option/return types come from
 * @types/leaflet.markercluster via the `leaflet` module.
 */
import type { MarkerClusterGroup, MarkerClusterGroupOptions } from 'leaflet';

declare global {
  namespace L {
    function markerClusterGroup(options?: MarkerClusterGroupOptions): MarkerClusterGroup;
  }
}

export {};
