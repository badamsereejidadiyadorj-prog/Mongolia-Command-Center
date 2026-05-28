import { useEffect, useRef, useState, forwardRef, useImperativeHandle } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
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

// ── Inline MapLibre style — no external JSON fetch needed ─────────────────────
// Uses CARTO dark raster tiles as the basemap. This avoids any network
// dependency on loading an external style.json that can fail in iframe contexts.
const INLINE_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
  sources: {
    'carto-dark': {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
      ],
      tileSize: 256,
      attribution: '©OpenStreetMap contributors ©CARTO',
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#040810' },
    },
    {
      id: 'basemap',
      type: 'raster',
      source: 'carto-dark',
      paint: { 'raster-opacity': 0.9 },
    },
  ],
};

// ── GeoJSON helpers ───────────────────────────────────────────────────────────
type RawFeature = { id: string; coordinates: number[][][] | number[][]; properties: Record<string, unknown> };

function toGeoJson(features: RawFeature[]): GeoJSON.FeatureCollection {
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
  aimagBorders:    toGeoJson(aimagBorders as RawFeature[]),
  protectedAreas:  toGeoJson(protectedAreas as RawFeature[]),
  watersheds:      toGeoJson(watersheds as RawFeature[]),
  riskZones:       toGeoJson(riskZones as RawFeature[]),
  miningLicenses:  toGeoJson(miningLicenses as RawFeature[]),
  mineralReserves: toGeoJson(mineralReserves as RawFeature[]),
  companies: {
    type: 'FeatureCollection' as const,
    features: companies.map(c => ({
      type: 'Feature' as const,
      id: c.id,
      geometry: { type: 'Point' as const, coordinates: [c.properties.lng, c.properties.lat] },
      properties: { ...c.properties, _id: c.id },
    })),
  } as GeoJSON.FeatureCollection,
  overlap: toGeoJson(buildOverlaps()),
};

// ── Layer helpers ─────────────────────────────────────────────────────────────
function visibility(v: boolean): 'visible' | 'none' { return v ? 'visible' : 'none'; }

// ── Clickable / hover layer IDs ───────────────────────────────────────────────
const CLICKABLE_LAYERS = [
  'mining-fill', 'protected-fill', 'watersheds-fill',
  'risk-fill', 'companies-dot', 'reserves-extrusion', 'aimag-fill', 'overlap-fill',
];
const HOVER_LAYERS = [
  'mining-licenses-hover', 'protected-areas-hover', 'watersheds-hover',
  'companies-hover', 'mineral-reserves-hover',
];
const LAYER_TO_ID: Record<string, LayerId> = {
  'mining-fill':        'miningLicenses',
  'protected-fill':     'protectedAreas',
  'watersheds-fill':    'watersheds',
  'risk-fill':          'riskZones',
  'companies-dot':      'companies',
  'reserves-extrusion': 'mineralReserves',
  'aimag-fill':         'aimagBorders',
  'overlap-fill':       'overlap',
};

// ── Fallback UI ───────────────────────────────────────────────────────────────
function MapFallback() {
  return (
    <div className="absolute inset-0 bg-[#040810] flex items-center justify-center">
      <div className="gis-panel rounded-2xl p-8 max-w-md text-center mx-4">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-700/20 border border-cyan-500/30 flex items-center justify-center mx-auto mb-5 text-3xl">🗺</div>
        <div className="text-cyan-300 font-bold text-lg mb-2">Монгол GIS Платформ</div>
        <p className="text-slate-400 text-sm mb-5">
          Газрын зургийг ажиллуулахын тулд <span className="text-cyan-400 font-semibold">WebGL</span>{' '}
          дэмжигдсэн хөтчөөр нээнэ үү (Chrome / Firefox / Edge).
        </p>
        <div className="grid grid-cols-3 gap-3 mt-4">
          {([['12','Лиценз','#dc3232'],['8','Хамгаалал','#32c864'],['15','Компани','#ff8c00']] as const).map(([v,l,c]) => (
            <div key={l} className="bg-white/5 rounded-xl p-3 border border-white/10">
              <div className="text-xl font-bold font-mono" style={{color:c}}>{v}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">{l}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────
export const MapView = forwardRef<MapViewHandle, MapViewProps>(({
  layers, showOverlap, hoveredFeatureId, onFeatureClick, onFeatureHover,
}, ref) => {
  const containerRef  = useRef<HTMLDivElement>(null);
  const mapRef        = useRef<maplibregl.Map | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  // Capture latest callbacks without re-running map init effect
  const onClickRef = useRef(onFeatureClick);
  const onHoverRef = useRef(onFeatureHover);
  useEffect(() => { onClickRef.current = onFeatureClick; }, [onFeatureClick]);
  useEffect(() => { onHoverRef.current = onFeatureHover; }, [onFeatureHover]);

  // ── flyTo imperative handle ────────────────────────────────────────────────
  useImperativeHandle(ref, () => ({
    flyTo: (vs: MapViewState) => {
      mapRef.current?.flyTo({
        center:   [vs.longitude, vs.latitude],
        zoom:     vs.zoom,
        pitch:    vs.pitch,
        bearing:  vs.bearing,
        duration: 2200,
        easing:   (t: number) => t < 0.5 ? 2*t*t : -1+(4-2*t)*t,
      });
    },
  }));

  // ── Init map once ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current) return;
    // Already has a live map — don't double-init
    if (mapRef.current) return;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container:  containerRef.current,
        style:      INLINE_STYLE,
        center:     MONGOLIA_CENTER,
        zoom:       INITIAL_VIEW_STATE.zoom,
        pitch:      INITIAL_VIEW_STATE.pitch,
        bearing:    INITIAL_VIEW_STATE.bearing,
        maxBounds: [
          [MONGOLIA_BOUNDS.west - 4, MONGOLIA_BOUNDS.south - 4],
          [MONGOLIA_BOUNDS.east + 4, MONGOLIA_BOUNDS.north + 4],
        ],
        minZoom:    MIN_ZOOM,
        maxZoom:    MAX_ZOOM,
        antialias:  false,
        fadeDuration: 150,
        trackResize:  true,
      });
    } catch (_err) {
      setStatus('error');
      return;
    }

    map.on('error', (e) => {
      const msg = (e.error as Error | undefined)?.message ?? '';
      // Only treat WebGL init failures as fatal — tile 404s etc. are non-fatal
      if (msg.includes('WebGL') || msg.includes('Failed to initialize') || msg.includes('GL error')) {
        setStatus('error');
      }
    });

    map.on('load', () => {
      mapRef.current = map;
      setStatus('ready');
      addSources(map);
      addLayers(map, layers, showOverlap);
      setupInteractions(map, onClickRef, onHoverRef);
    });

    return () => {
      // Only remove if cleanup is needed, but don't re-init
      if (mapRef.current) {
        try { mapRef.current.remove(); } catch (_) { /* ignore */ }
        mapRef.current = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sync layer visibility / opacity ───────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    updateLayers(map, layers, showOverlap);
  }, [layers, showOverlap]);

  // ── Hover highlight ────────────────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    HOVER_LAYERS.forEach(id => {
      if (map.getLayer(id)) {
        map.setFilter(id, hoveredFeatureId
          ? ['==', ['get', '_id'], hoveredFeatureId]
          : ['==', '1', '2']);
      }
    });
  }, [hoveredFeatureId]);

  if (status === 'error') return <MapFallback />;

  return <div ref={containerRef} className="absolute inset-0" />;
});

MapView.displayName = 'MapView';

// ── Add GeoJSON sources ───────────────────────────────────────────────────────
function addSources(map: maplibregl.Map) {
  const add = (id: string, data: GeoJSON.FeatureCollection) =>
    map.addSource(id, { type: 'geojson', data, generateId: true });
  add('src-aimag',      GEOJSON.aimagBorders);
  add('src-protected',  GEOJSON.protectedAreas);
  add('src-watersheds', GEOJSON.watersheds);
  add('src-risk',       GEOJSON.riskZones);
  add('src-mining',     GEOJSON.miningLicenses);
  add('src-reserves',   GEOJSON.mineralReserves);
  add('src-companies',  GEOJSON.companies);
  add('src-overlap',    GEOJSON.overlap);
}

// ── Add visual layers ─────────────────────────────────────────────────────────
function addLayers(
  map: maplibregl.Map,
  layers: Record<LayerId, LayerConfig>,
  showOverlap: boolean,
) {
  const vis = (id: LayerId) => visibility(layers[id]?.visible ?? false);
  const opa = (id: LayerId): maplibregl.ExpressionSpecification =>
    ['literal', layers[id]?.opacity ?? 1] as unknown as maplibregl.ExpressionSpecification;

  // 1 – Aimag borders
  map.addLayer({ id: 'aimag-fill', type: 'fill', source: 'src-aimag',
    layout: { visibility: vis('aimagBorders') },
    paint: { 'fill-color': '#1a2a4a', 'fill-opacity': 0.22 } });
  map.addLayer({ id: 'aimag-line', type: 'line', source: 'src-aimag',
    layout: { visibility: vis('aimagBorders') },
    paint: { 'line-color': '#7896d2', 'line-width': 1.5, 'line-opacity': opa('aimagBorders'), 'line-dasharray': [4, 3] } });

  // 2 – Protected areas
  map.addLayer({ id: 'protected-fill', type: 'fill', source: 'src-protected',
    layout: { visibility: vis('protectedAreas') },
    paint: { 'fill-color': '#32c864', 'fill-opacity': ['*', opa('protectedAreas'), 0.38] } });
  map.addLayer({ id: 'protected-areas-hover', type: 'fill', source: 'src-protected',
    layout: { visibility: vis('protectedAreas') },
    paint: { 'fill-color': '#80ff8c', 'fill-opacity': 0.65 }, filter: ['==', '1', '2'] });
  map.addLayer({ id: 'protected-line', type: 'line', source: 'src-protected',
    layout: { visibility: vis('protectedAreas') },
    paint: { 'line-color': '#50f082', 'line-width': 1.5, 'line-opacity': 0.9 } });

  // 3 – Watersheds
  map.addLayer({ id: 'watersheds-fill', type: 'fill', source: 'src-watersheds',
    layout: { visibility: vis('watersheds') },
    paint: { 'fill-color': '#3264dc', 'fill-opacity': ['*', opa('watersheds'), 0.38] } });
  map.addLayer({ id: 'watersheds-hover', type: 'fill', source: 'src-watersheds',
    layout: { visibility: vis('watersheds') },
    paint: { 'fill-color': '#80b4ff', 'fill-opacity': 0.65 }, filter: ['==', '1', '2'] });
  map.addLayer({ id: 'watersheds-line', type: 'line', source: 'src-watersheds',
    layout: { visibility: vis('watersheds') },
    paint: { 'line-color': '#5096ff', 'line-width': 1.5, 'line-opacity': 0.9 } });

  // 4 – Risk zones
  map.addLayer({ id: 'risk-fill', type: 'fill', source: 'src-risk',
    layout: { visibility: vis('riskZones') },
    paint: {
      'fill-color': ['match', ['get', 'risk_level'],
        'critical', '#ff0000', 'high', '#ff5000', 'medium', '#ffa000', '#ddc800'],
      'fill-opacity': ['*', opa('riskZones'), 0.5],
    } });
  map.addLayer({ id: 'risk-line', type: 'line', source: 'src-risk',
    layout: { visibility: vis('riskZones') },
    paint: { 'line-color': '#ff3c3c', 'line-width': 2, 'line-opacity': 0.9 } });

  // 5 – Mining licenses
  map.addLayer({ id: 'mining-fill', type: 'fill', source: 'src-mining',
    layout: { visibility: vis('miningLicenses') },
    paint: { 'fill-color': '#dc3232', 'fill-opacity': ['*', opa('miningLicenses'), 0.58] } });
  map.addLayer({ id: 'mining-licenses-hover', type: 'fill', source: 'src-mining',
    layout: { visibility: vis('miningLicenses') },
    paint: { 'fill-color': '#ff8080', 'fill-opacity': 0.8 }, filter: ['==', '1', '2'] });
  map.addLayer({ id: 'mining-line', type: 'line', source: 'src-mining',
    layout: { visibility: vis('miningLicenses') },
    paint: { 'line-color': '#ff5050', 'line-width': 2, 'line-opacity': 1 } });

  // 6 – Mineral reserves (3D extrusion)
  map.addLayer({
    id: 'reserves-extrusion', type: 'fill-extrusion', source: 'src-reserves',
    layout: { visibility: vis('mineralReserves') },
    paint: {
      'fill-extrusion-color': ['match', ['get', 'status'],
        'proven', '#ffc832', 'probable', '#dca028', 'inferred', '#b47820', '#905000'],
      'fill-extrusion-height': ['*', ['coalesce', ['get', 'extrusion_height'], 0], 0.3],
      'fill-extrusion-base': 0,
      'fill-extrusion-opacity': ['*', opa('mineralReserves'), 0.85],
    },
  });
  map.addLayer({ id: 'mineral-reserves-hover', type: 'fill-extrusion', source: 'src-reserves',
    layout: { visibility: vis('mineralReserves') },
    paint: {
      'fill-extrusion-color': '#ffe87a',
      'fill-extrusion-height': ['*', ['coalesce', ['get', 'extrusion_height'], 0], 0.3],
      'fill-extrusion-base': 0,
      'fill-extrusion-opacity': 1,
    }, filter: ['==', '1', '2'] });

  // 7 – Companies
  map.addLayer({ id: 'companies-glow', type: 'circle', source: 'src-companies',
    layout: { visibility: vis('companies') },
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 14, 10, 40],
      'circle-color': '#ff8c00', 'circle-opacity': 0.1, 'circle-blur': 1,
    } });
  map.addLayer({ id: 'companies-dot', type: 'circle', source: 'src-companies',
    layout: { visibility: vis('companies') },
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 5, 10, 14],
      'circle-color': '#ff8c00', 'circle-opacity': opa('companies'),
      'circle-stroke-color': '#ffc864', 'circle-stroke-width': 1.5,
    } });
  map.addLayer({ id: 'companies-hover', type: 'circle', source: 'src-companies',
    layout: { visibility: vis('companies') },
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 7, 10, 18],
      'circle-color': '#ffd264', 'circle-opacity': 1,
      'circle-stroke-color': '#fff', 'circle-stroke-width': 2,
    }, filter: ['==', '1', '2'] });

  // 8 – Overlap
  const ovVis = visibility(showOverlap && (layers.overlap?.visible ?? false));
  map.addLayer({ id: 'overlap-fill', type: 'fill', source: 'src-overlap',
    layout: { visibility: ovVis },
    paint: { 'fill-color': '#ff00c8', 'fill-opacity': 0.38 } });
  map.addLayer({ id: 'overlap-line', type: 'line', source: 'src-overlap',
    layout: { visibility: ovVis },
    paint: { 'line-color': '#ff00c8', 'line-width': 2.5, 'line-opacity': 0.95, 'line-dasharray': [5, 3] } });
}

// ── Update visibility / opacity ───────────────────────────────────────────────
function updateLayers(
  map: maplibregl.Map,
  layers: Record<LayerId, LayerConfig>,
  showOverlap: boolean,
) {
  const setVis = (ids: string[], v: boolean) =>
    ids.forEach(id => { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visibility(v)); });
  const setPaint = (lid: string, prop: string, val: unknown) => {
    if (map.getLayer(lid)) map.setPaintProperty(lid, prop, val);
  };
  const v = (id: LayerId) => layers[id]?.visible ?? false;
  const o = (id: LayerId) => layers[id]?.opacity ?? 1;

  setVis(['aimag-fill', 'aimag-line'], v('aimagBorders'));
  setPaint('aimag-line', 'line-opacity', o('aimagBorders'));

  setVis(['protected-fill', 'protected-areas-hover', 'protected-line'], v('protectedAreas'));
  setPaint('protected-fill', 'fill-opacity', o('protectedAreas') * 0.38);

  setVis(['watersheds-fill', 'watersheds-hover', 'watersheds-line'], v('watersheds'));
  setPaint('watersheds-fill', 'fill-opacity', o('watersheds') * 0.38);

  setVis(['risk-fill', 'risk-line'], v('riskZones'));
  setPaint('risk-fill', 'fill-opacity', o('riskZones') * 0.5);

  setVis(['mining-fill', 'mining-licenses-hover', 'mining-line'], v('miningLicenses'));
  setPaint('mining-fill', 'fill-opacity', o('miningLicenses') * 0.58);

  setVis(['reserves-extrusion', 'mineral-reserves-hover'], v('mineralReserves'));
  setPaint('reserves-extrusion', 'fill-extrusion-opacity', o('mineralReserves') * 0.85);

  setVis(['companies-glow', 'companies-dot', 'companies-hover'], v('companies'));
  setPaint('companies-dot', 'circle-opacity', o('companies'));

  setVis(['overlap-fill', 'overlap-line'], showOverlap && v('overlap'));
}

// ── Click / hover interactions ────────────────────────────────────────────────
function setupInteractions(
  map: maplibregl.Map,
  onClickRef: React.MutableRefObject<(f: SelectedFeature | null) => void>,
  onHoverRef: React.MutableRefObject<(id: string | null) => void>,
) {
  map.on('mousemove', (e) => {
    const features = map.queryRenderedFeatures(e.point, { layers: CLICKABLE_LAYERS });
    if (features.length) {
      map.getCanvas().style.cursor = 'pointer';
      const id = String(features[0].properties?._id ?? features[0].id ?? '');
      onHoverRef.current(id || null);
    } else {
      map.getCanvas().style.cursor = '';
      onHoverRef.current(null);
    }
  });

  map.on('mouseleave', () => {
    map.getCanvas().style.cursor = '';
    onHoverRef.current(null);
  });

  map.on('click', (e) => {
    const features = map.queryRenderedFeatures(e.point, { layers: CLICKABLE_LAYERS });
    if (!features.length) { onClickRef.current(null); return; }

    const f      = features[0];
    const layerId = LAYER_TO_ID[f.layer.id] ?? 'miningLicenses';
    const props   = (f.properties ?? {}) as Record<string, unknown>;

    // Build a GeoFeature-shaped object so FeaturePopup can read .feature.properties
    onClickRef.current({
      layerId,
      feature: {
        id:          String(props._id ?? f.id ?? ''),
        type:        'polygon',
        coordinates: [],
        properties:  props,
      },
      screenX: e.point.x,
      screenY: e.point.y,
    });
  });
}
