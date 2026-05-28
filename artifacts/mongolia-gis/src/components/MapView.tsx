import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LayerConfig, LayerId, SelectedFeature, MapViewState } from '../types';
import { MONGOLIA_BOUNDS, MONGOLIA_CENTER, INITIAL_VIEW_STATE, MIN_ZOOM, MAX_ZOOM } from '../lib/constants';
import {
  miningLicenses, protectedAreas, watersheds,
  companies, aimagBorders, riskZones, mineralReserves,
} from '../mock-data';

export interface MapViewHandle {
  flyTo: (vs: MapViewState) => void;
}

interface MapViewProps {
  layers: Record<LayerId, LayerConfig>;
  showOverlap: boolean;
  hoveredFeatureId: string | null;
  onFeatureClick: (feature: SelectedFeature | null) => void;
  onFeatureHover: (featureId: string | null) => void;
}

// ── CARTO dark basemap (no WebGL, pure Canvas) ────────────────────────────────
const TILE_URL   = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
const TILE_ATTR  = '&copy; <a href="https://www.openstreetmap.org/">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>';

// ── Layer visual styles ────────────────────────────────────────────────────────
const BASE: L.PathOptions = { weight: 1.5, opacity: 1 };

const STYLES: Record<string, L.PathOptions> = {
  aimag:     { ...BASE, color: '#7896d2', fillColor: '#1a2a4a', fillOpacity: 0.22, weight: 1.2, dashArray: '4 3' },
  protected: { ...BASE, color: '#50f082', fillColor: '#32c864', fillOpacity: 0.38, weight: 1.5 },
  watershed: { ...BASE, color: '#5096ff', fillColor: '#3264dc', fillOpacity: 0.38, weight: 1.5 },
  risk_critical: { ...BASE, color: '#ff2020', fillColor: '#ff0000', fillOpacity: 0.52, weight: 2 },
  risk_high:     { ...BASE, color: '#ff5020', fillColor: '#ff5000', fillOpacity: 0.48, weight: 2 },
  risk_medium:   { ...BASE, color: '#ffb020', fillColor: '#ffa000', fillOpacity: 0.42, weight: 1.5 },
  risk_low:      { ...BASE, color: '#ddc820', fillColor: '#ddc800', fillOpacity: 0.36, weight: 1.5 },
  mining:    { ...BASE, color: '#ff5050', fillColor: '#dc3232', fillOpacity: 0.60, weight: 2 },
  reserve:   { ...BASE, color: '#dca028', fillColor: '#ffc832', fillOpacity: 0.82, weight: 2.5 },
  overlap:   { ...BASE, color: '#ff00c8', fillColor: '#ff00c8', fillOpacity: 0.40, weight: 2.5, dashArray: '6 3' },
};

// ── GeoJSON builders ───────────────────────────────────────────────────────────
type RawFeature = { id: string; coordinates: number[][][] | number[][]; properties: Record<string, unknown> };

function toFC(features: RawFeature[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: features.map(f => ({
      type: 'Feature',
      id: f.id,
      geometry: { type: 'Polygon', coordinates: f.coordinates as number[][][] } as GeoJSON.Polygon,
      properties: { ...f.properties, _id: f.id },
    })),
  };
}

function buildOverlaps(): RawFeature[] {
  const out: RawFeature[] = [];
  miningLicenses.forEach(ml => {
    const mlC = ml.coordinates[0] as number[][];
    const mlB = { n: Math.max(...mlC.map(c => c[1])), s: Math.min(...mlC.map(c => c[1])), e: Math.max(...mlC.map(c => c[0])), w: Math.min(...mlC.map(c => c[0])) };
    protectedAreas.forEach(pa => {
      const paC = pa.coordinates[0] as number[][];
      const paB = { n: Math.max(...paC.map(c => c[1])), s: Math.min(...paC.map(c => c[1])), e: Math.max(...paC.map(c => c[0])), w: Math.min(...paC.map(c => c[0])) };
      const [w2,e2,s2,n2] = [Math.max(mlB.w,paB.w), Math.min(mlB.e,paB.e), Math.max(mlB.s,paB.s), Math.min(mlB.n,paB.n)];
      if (w2 < e2 && s2 < n2) out.push({ id: `ov-pa-${ml.id}-${pa.id}`, coordinates: [[[w2,s2],[e2,s2],[e2,n2],[w2,n2],[w2,s2]]], properties: { _id: `ov-pa-${ml.id}-${pa.id}`, type: 'mining_protected', severity: 'critical', name: `${String(ml.properties.name)} / ${String(pa.properties.name)}` } });
    });
    watersheds.forEach(ws => {
      const wsC = ws.coordinates[0] as number[][];
      const wsB = { n: Math.max(...wsC.map(c => c[1])), s: Math.min(...wsC.map(c => c[1])), e: Math.max(...wsC.map(c => c[0])), w: Math.min(...wsC.map(c => c[0])) };
      const [w2,e2,s2,n2] = [Math.max(mlB.w,wsB.w), Math.min(mlB.e,wsB.e), Math.max(mlB.s,wsB.s), Math.min(mlB.n,wsB.n)];
      if (w2 < e2 && s2 < n2) out.push({ id: `ov-ws-${ml.id}-${ws.id}`, coordinates: [[[w2,s2],[e2,s2],[e2,n2],[w2,n2],[w2,s2]]], properties: { _id: `ov-ws-${ml.id}-${ws.id}`, type: 'mining_watershed', severity: 'high', name: `${String(ml.properties.name)} / ${String(ws.properties.name)}` } });
    });
  });
  return out;
}

const GEOJSON = {
  aimagBorders:    toFC(aimagBorders as RawFeature[]),
  protectedAreas:  toFC(protectedAreas as RawFeature[]),
  watersheds:      toFC(watersheds as RawFeature[]),
  riskZones:       toFC(riskZones as RawFeature[]),
  miningLicenses:  toFC(miningLicenses as RawFeature[]),
  mineralReserves: toFC(mineralReserves as RawFeature[]),
  companies: {
    type: 'FeatureCollection' as const,
    features: companies.map(c => ({
      type: 'Feature' as const, id: c.id,
      geometry: { type: 'Point' as const, coordinates: [c.properties.lng, c.properties.lat] },
      properties: { ...c.properties, _id: c.id },
    })),
  } as GeoJSON.FeatureCollection,
  overlap: toFC(buildOverlaps()),
};

// ── Component ──────────────────────────────────────────────────────────────────
export const MapView = forwardRef<MapViewHandle, MapViewProps>(({
  layers, showOverlap, hoveredFeatureId, onFeatureClick, onFeatureHover,
}, ref) => {
  const containerRef  = useRef<HTMLDivElement>(null);
  const mapRef        = useRef<L.Map | null>(null);
  const glGroupsRef   = useRef<Partial<Record<LayerId, L.GeoJSON>>>({});
  const hoveredRef    = useRef<L.Path | null>(null);
  const prevHovRef    = useRef<string | null>(null);

  // ── flyTo imperative handle ────────────────────────────────────────────────
  useImperativeHandle(ref, () => ({
    flyTo: (vs: MapViewState) => {
      mapRef.current?.flyTo(
        [vs.latitude, vs.longitude],
        vs.zoom,
        { duration: 2.0, easeLinearity: 0.35 },
      );
    },
  }));

  // ── Init map once ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center:             [MONGOLIA_CENTER[1], MONGOLIA_CENTER[0]],
      zoom:               INITIAL_VIEW_STATE.zoom,
      minZoom:            MIN_ZOOM,
      maxZoom:            MAX_ZOOM,
      maxBounds:          L.latLngBounds(
        [MONGOLIA_BOUNDS.south - 4, MONGOLIA_BOUNDS.west - 4],
        [MONGOLIA_BOUNDS.north + 4, MONGOLIA_BOUNDS.east + 4],
      ),
      maxBoundsViscosity: 0.85,
      zoomControl:        false,
      attributionControl: false,
    });

    // CARTO dark basemap — no WebGL needed
    L.tileLayer(TILE_URL, { attribution: TILE_ATTR, maxZoom: 19 }).addTo(map);

    // Attribution in bottom-right corner (minimal)
    L.control.attribution({ prefix: false, position: 'bottomright' }).addTo(map);

    // ── 1. Aimag borders ───────────────────────────────────────────────────
    const aimagGroup = L.geoJSON(GEOJSON.aimagBorders, {
      style: () => ({ ...STYLES.aimag, fillOpacity: (layers.aimagBorders?.opacity ?? 0.8) * 0.22 }),
      onEachFeature: bindEvents('aimagBorders', onFeatureClick, onFeatureHover),
    });
    glGroupsRef.current.aimagBorders = aimagGroup;
    if (layers.aimagBorders?.visible) aimagGroup.addTo(map);

    // ── 2. Protected areas ─────────────────────────────────────────────────
    const paGroup = L.geoJSON(GEOJSON.protectedAreas, {
      style: () => ({ ...STYLES.protected, fillOpacity: (layers.protectedAreas?.opacity ?? 0.6) * 0.38 }),
      onEachFeature: bindEvents('protectedAreas', onFeatureClick, onFeatureHover),
    });
    glGroupsRef.current.protectedAreas = paGroup;
    if (layers.protectedAreas?.visible) paGroup.addTo(map);

    // ── 3. Watersheds ──────────────────────────────────────────────────────
    const wsGroup = L.geoJSON(GEOJSON.watersheds, {
      style: () => ({ ...STYLES.watershed, fillOpacity: (layers.watersheds?.opacity ?? 0.6) * 0.38 }),
      onEachFeature: bindEvents('watersheds', onFeatureClick, onFeatureHover),
    });
    glGroupsRef.current.watersheds = wsGroup;
    if (layers.watersheds?.visible) wsGroup.addTo(map);

    // ── 4. Risk zones (color by severity) ─────────────────────────────────
    const rzGroup = L.geoJSON(GEOJSON.riskZones, {
      style: (feature) => {
        const rl = (feature?.properties as Record<string,string>)?.risk_level ?? 'low';
        const key = `risk_${rl}` as keyof typeof STYLES;
        return { ...(STYLES[key] ?? STYLES.risk_low), fillOpacity: (layers.riskZones?.opacity ?? 0.7) * 0.52 };
      },
      onEachFeature: bindEvents('riskZones', onFeatureClick, onFeatureHover),
    });
    glGroupsRef.current.riskZones = rzGroup;
    if (layers.riskZones?.visible) rzGroup.addTo(map);

    // ── 5. Mining licenses ─────────────────────────────────────────────────
    const mlGroup = L.geoJSON(GEOJSON.miningLicenses, {
      style: () => ({ ...STYLES.mining, fillOpacity: (layers.miningLicenses?.opacity ?? 0.8) * 0.60 }),
      onEachFeature: bindEvents('miningLicenses', onFeatureClick, onFeatureHover),
    });
    glGroupsRef.current.miningLicenses = mlGroup;
    if (layers.miningLicenses?.visible) mlGroup.addTo(map);

    // ── 6. Mineral reserves (scaled border = pseudo-3D) ───────────────────
    const maxMT = Math.max(...mineralReserves.map(r => Number(r.properties.reserve_mt) || 1));
    const mrGroup = L.geoJSON(GEOJSON.mineralReserves, {
      style: (feature) => {
        const mt = Number((feature?.properties as Record<string, unknown>)?.reserve_mt ?? 0);
        const scale = 0.3 + (mt / maxMT) * 0.7;
        const status = String((feature?.properties as Record<string, unknown>)?.status ?? '');
        const fill = status === 'proven' ? '#ffc832' : status === 'probable' ? '#dca028' : '#b47820';
        return {
          ...STYLES.reserve,
          fillColor: fill,
          fillOpacity: (layers.mineralReserves?.opacity ?? 0.9) * (0.55 + scale * 0.3),
          weight: 1.5 + scale * 3.5,
          color: fill,
        };
      },
      onEachFeature: bindEvents('mineralReserves', onFeatureClick, onFeatureHover),
    });
    glGroupsRef.current.mineralReserves = mrGroup;
    if (layers.mineralReserves?.visible) mrGroup.addTo(map);

    // ── 7. Companies (glowing circles) ────────────────────────────────────
    const coGroup = L.geoJSON(GEOJSON.companies, {
      pointToLayer: (_feature, latlng) =>
        L.circleMarker(latlng, {
          radius: 7,
          fillColor: '#ff8c00',
          color: '#ffc864',
          weight: 2,
          opacity: layers.companies?.opacity ?? 1,
          fillOpacity: layers.companies?.opacity ?? 1,
        }),
      onEachFeature: bindEvents('companies', onFeatureClick, onFeatureHover),
    });
    glGroupsRef.current.companies = coGroup;
    if (layers.companies?.visible) coGroup.addTo(map);

    // ── 8. Overlap ─────────────────────────────────────────────────────────
    const ovGroup = L.geoJSON(GEOJSON.overlap, {
      style: () => ({ ...STYLES.overlap }),
      onEachFeature: bindEvents('overlap', onFeatureClick, onFeatureHover),
    });
    glGroupsRef.current.overlap = ovGroup;
    if (showOverlap && layers.overlap?.visible) ovGroup.addTo(map);

    map.on('click', (e) => {
      const originalEvent = e.originalEvent;
      if (originalEvent) {
        // If click lands on the map canvas (not a feature), deselect
        const target = originalEvent.target as HTMLElement;
        if (target.classList.contains('leaflet-container') || target.tagName === 'CANVAS') {
          onFeatureClick(null);
        }
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      glGroupsRef.current = {};
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sync visibility & opacity ──────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const maxMT = Math.max(...mineralReserves.map(r => Number(r.properties.reserve_mt) || 1));

    Object.entries(layers).forEach(([id, cfg]) => {
      const layerId = id as LayerId;
      const group = glGroupsRef.current[layerId];
      if (!group) return;

      // Special case: overlap layer visibility depends on showOverlap flag too
      const shouldShow = cfg.visible && (layerId !== 'overlap' || showOverlap);

      if (shouldShow && !map.hasLayer(group)) group.addTo(map);
      if (!shouldShow && map.hasLayer(group)) map.removeLayer(group);

      // Update opacity via setStyle
      if (map.hasLayer(group)) {
        group.setStyle((feature) => {
          if (layerId === 'riskZones') {
            const rl = (feature?.properties as Record<string,string>)?.risk_level ?? 'low';
            const key = `risk_${rl}` as keyof typeof STYLES;
            return { ...(STYLES[key] ?? STYLES.risk_low), fillOpacity: cfg.opacity * 0.52 };
          }
          if (layerId === 'mineralReserves') {
            const mt = Number((feature?.properties as Record<string, unknown>)?.reserve_mt ?? 0);
            const scale = 0.3 + (mt / maxMT) * 0.7;
            const status = String((feature?.properties as Record<string, unknown>)?.status ?? '');
            const fill = status === 'proven' ? '#ffc832' : status === 'probable' ? '#dca028' : '#b47820';
            return { ...STYLES.reserve, fillColor: fill, color: fill, fillOpacity: cfg.opacity * (0.55 + scale * 0.3), weight: 1.5 + scale * 3.5 };
          }
          const styleMap: Record<LayerId, string> = {
            aimagBorders: 'aimag', protectedAreas: 'protected', watersheds: 'watershed',
            miningLicenses: 'mining', mineralReserves: 'reserve', companies: 'aimag',
            riskZones: 'risk_low', overlap: 'overlap',
          };
          const key = styleMap[layerId] ?? 'aimag';
          return { ...STYLES[key], fillOpacity: cfg.opacity * Number(STYLES[key].fillOpacity ?? 0.4) };
        });
        // Update circle markers separately (setStyle doesn't work for them)
        if (layerId === 'companies') {
          group.eachLayer(l => {
            if (l instanceof L.CircleMarker) {
              l.setStyle({ opacity: cfg.opacity, fillOpacity: cfg.opacity });
            }
          });
        }
      }
    });
  }, [layers, showOverlap]);

  // ── Hover highlight ────────────────────────────────────────────────────────
  useEffect(() => {
    if (prevHovRef.current === hoveredFeatureId) return;
    prevHovRef.current = hoveredFeatureId;

    // Un-highlight previous
    if (hoveredRef.current) {
      try { hoveredRef.current.setStyle({ weight: undefined }); } catch (_) { /* ignore */ }
      hoveredRef.current = null;
    }

    if (!hoveredFeatureId || !mapRef.current) return;

    // Find and highlight new
    Object.values(glGroupsRef.current).forEach(group => {
      group?.eachLayer(layer => {
        const f = (layer as L.GeoJSON & { feature?: GeoJSON.Feature }).feature;
        if (f?.properties?._id === hoveredFeatureId && layer instanceof L.Path) {
          layer.setStyle({ weight: 4, opacity: 1 });
          hoveredRef.current = layer;
        }
      });
    });
  }, [hoveredFeatureId]);

  return (
    <>
      <style>{`
        .leaflet-container { background: #040810 !important; }
        .leaflet-tile-pane { filter: brightness(0.92) saturate(1.1); }
        .leaflet-control-attribution {
          background: rgba(4,8,16,0.7) !important;
          color: #334155 !important;
          font-size: 9px !important;
          border-radius: 6px 0 0 0 !important;
        }
        .leaflet-control-attribution a { color: #475569 !important; }
      `}</style>
      <div ref={containerRef} className="absolute inset-0" />
    </>
  );
});

MapView.displayName = 'MapView';

// ── Helper: bind Leaflet hover/click events to GeoJSON features ───────────────
function bindEvents(
  layerId: LayerId,
  onFeatureClick: (f: SelectedFeature | null) => void,
  onFeatureHover: (id: string | null) => void,
) {
  return (_feature: GeoJSON.Feature, layer: L.Layer) => {
    layer.on({
      mouseover() {
        const fid = (_feature.properties?._id as string) ?? '';
        onFeatureHover(fid);
        if (layer instanceof L.Path) layer.bringToFront();
      },
      mouseout() { onFeatureHover(null); },
      click(e: L.LeafletMouseEvent) {
        L.DomEvent.stopPropagation(e);
        const props = _feature.properties as Record<string, unknown>;
        const fid = String(props?._id ?? '');
        onFeatureClick({
          id: fid,
          layerId,
          properties: props,
          lngLat: [e.latlng.lng, e.latlng.lat],
        });
      },
    });
  };
}
