import { useEffect, useRef, useState, forwardRef, useImperativeHandle } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { LayerConfig, LayerId, SelectedFeature, MapViewState } from '../types';
import { MAP_STYLE, MONGOLIA_BOUNDS, MONGOLIA_CENTER, INITIAL_VIEW_STATE, MIN_ZOOM, MAX_ZOOM } from '../lib/constants';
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

// ── GeoJSON builders ───────────────────────────────────────────────────────────

type RawFeature = {
  id: string;
  coordinates: number[][][] | number[][];
  properties: Record<string, unknown>;
};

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

// ── Layer config helpers ───────────────────────────────────────────────────────

function visibility(v: boolean): 'visible' | 'none' { return v ? 'visible' : 'none'; }

// ── WebGL check ───────────────────────────────────────────────────────────────

function supportsWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') ?? c.getContext('webgl') ?? c.getContext('experimental-webgl'));
  } catch { return false; }
}

// ── No-WebGL fallback UI ──────────────────────────────────────────────────────

function NoWebGLFallback({ onRef }: { onRef: React.Ref<MapViewHandle> }) {
  useImperativeHandle(onRef, () => ({ flyTo: () => {} }));
  return (
    <div className="absolute inset-0 bg-[#040810] flex items-center justify-center">
      <div className="gis-panel rounded-2xl p-8 max-w-md text-center mx-4">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-700/20 border border-cyan-500/30 flex items-center justify-center mx-auto mb-5">
          <span className="text-3xl">🗺</span>
        </div>
        <div className="text-cyan-300 font-bold text-lg mb-2">Монгол GIS Платформ</div>
        <p className="text-slate-400 text-sm mb-5">
          Газрын зургийг ажиллуулахын тулд <span className="text-cyan-400 font-semibold">WebGL</span> дэмжигдсэн хөтчөөр нээнэ үү.
        </p>
        <div className="mt-4 grid grid-cols-3 gap-3">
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

// ── Component ──────────────────────────────────────────────────────────────────

export const MapView = forwardRef<MapViewHandle, MapViewProps>(({
  layers, showOverlap, hoveredFeatureId, onFeatureClick, onFeatureHover,
}, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef       = useRef<maplibregl.Map | null>(null);
  const [hasWebGL]   = useState(() => supportsWebGL());

  // ── All hooks declared unconditionally (Rules of Hooks) ───────────────────
  useImperativeHandle(ref, () => ({
    flyTo: (vs: MapViewState) => {
      mapRef.current?.flyTo({
        center: [vs.longitude, vs.latitude],
        zoom: vs.zoom, pitch: vs.pitch, bearing: vs.bearing,
        duration: 2800,
        easing: t => t < 0.5 ? 2*t*t : -1+(4-2*t)*t,
      });
    },
  }));

  // ── Init map once (no-op when WebGL unavailable) ─────────────────────────
  useEffect(() => {
    if (!hasWebGL || !containerRef.current) return;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: MAP_STYLE,
        center: MONGOLIA_CENTER,
        zoom: INITIAL_VIEW_STATE.zoom,
        pitch: INITIAL_VIEW_STATE.pitch,
        bearing: INITIAL_VIEW_STATE.bearing,
        maxBounds: [
          [MONGOLIA_BOUNDS.west - 4, MONGOLIA_BOUNDS.south - 4],
          [MONGOLIA_BOUNDS.east + 4, MONGOLIA_BOUNDS.north + 4],
        ],
        minZoom: MIN_ZOOM,
        maxZoom: MAX_ZOOM,
        antialias: true,
        fadeDuration: 0,
      });
    } catch (err) {
      console.warn('[MapView] MapLibre init failed:', err);
      return;
    }

    map.on('load', () => {
      mapRef.current = map;
      addSources(map);
      addLayers(map, layers, showOverlap);
      setupInteractions(map, onFeatureClick, onFeatureHover);
    });

    map.on('error', (e) => {
      console.warn('[MapView] MapLibre error:', e.error);
    });

    return () => { try { map.remove(); } catch(_) {/* ignore */} mapRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasWebGL]);

  // ── Sync layer visibility / opacity ─────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    updateLayers(map, layers, showOverlap);
  }, [layers, showOverlap]);

  // ── Hover highlight ─────────────────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    HOVER_LAYERS.forEach(id => {
      if (map.getLayer(id)) {
        map.setFilter(id, hoveredFeatureId ? ['==', ['get', '_id'], hoveredFeatureId] : ['==', '1', '2']);
      }
    });
  }, [hoveredFeatureId]);

  // ── Render ─────────────────────────────────────────────────────────────────
  if (!hasWebGL) {
    return (
      <div className="absolute inset-0 bg-[#040810] flex items-center justify-center">
        <div className="gis-panel rounded-2xl p-8 max-w-md text-center mx-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-700/20 border border-cyan-500/30 flex items-center justify-center mx-auto mb-5">
            <span className="text-3xl">🗺</span>
          </div>
          <div className="text-cyan-300 font-bold text-lg mb-2">Монгол GIS Платформ</div>
          <p className="text-slate-400 text-sm mb-5">
            Газрын зургийг ажиллуулахын тулд <span className="text-cyan-400 font-semibold">WebGL</span> дэмжигдсэн хөтчөөр нээнэ үү.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-3">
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

  return <div ref={containerRef} className="absolute inset-0" />;
});

MapView.displayName = 'MapView';

// ── Layer IDs that show hover highlight ───────────────────────────────────────
const HOVER_LAYERS = [
  'mining-licenses-hover',
  'protected-areas-hover',
  'watersheds-hover',
  'mineral-reserves-hover',
  'companies-hover',
];

// ── Add all GeoJSON sources ────────────────────────────────────────────────────
function addSources(map: maplibregl.Map) {
  const add = (id: string, data: GeoJSON.FeatureCollection) =>
    map.addSource(id, { type: 'geojson', data, generateId: true });

  add('src-aimag',    GEOJSON.aimagBorders);
  add('src-protected', GEOJSON.protectedAreas);
  add('src-watersheds', GEOJSON.watersheds);
  add('src-risk',     GEOJSON.riskZones);
  add('src-mining',   GEOJSON.miningLicenses);
  add('src-reserves', GEOJSON.mineralReserves);
  add('src-companies', GEOJSON.companies);
  add('src-overlap',  GEOJSON.overlap);
}

// ── Add all visual layers ──────────────────────────────────────────────────────
function addLayers(
  map: maplibregl.Map,
  layers: Record<LayerId, LayerConfig>,
  showOverlap: boolean,
) {
  const vis = (id: LayerId) => visibility(layers[id]?.visible ?? false);
  const opa = (id: LayerId) => layers[id]?.opacity ?? 1;

  // 1 – Aimag borders
  map.addLayer({ id: 'aimag-fill', type: 'fill', source: 'src-aimag', layout: { visibility: vis('aimagBorders') }, paint: { 'fill-color': '#1a2a4a', 'fill-opacity': 0.3 } });
  map.addLayer({ id: 'aimag-line', type: 'line', source: 'src-aimag', layout: { visibility: vis('aimagBorders') }, paint: { 'line-color': '#7896d2', 'line-width': 1.5, 'line-opacity': opa('aimagBorders') } });

  // 2 – Protected areas
  map.addLayer({ id: 'protected-fill', type: 'fill', source: 'src-protected', layout: { visibility: vis('protectedAreas') }, paint: { 'fill-color': '#32c864', 'fill-opacity': ['*', opa('protectedAreas'), 0.45] } });
  map.addLayer({ id: 'protected-areas-hover', type: 'fill', source: 'src-protected', layout: { visibility: vis('protectedAreas') }, paint: { 'fill-color': '#80ff8c', 'fill-opacity': 0.7 }, filter: ['==', '1', '2'] });
  map.addLayer({ id: 'protected-line', type: 'line', source: 'src-protected', layout: { visibility: vis('protectedAreas') }, paint: { 'line-color': '#50f082', 'line-width': 1.5, 'line-opacity': 0.9 } });

  // 3 – Watersheds
  map.addLayer({ id: 'watersheds-fill', type: 'fill', source: 'src-watersheds', layout: { visibility: vis('watersheds') }, paint: { 'fill-color': '#3264dc', 'fill-opacity': ['*', opa('watersheds'), 0.45] } });
  map.addLayer({ id: 'watersheds-hover', type: 'fill', source: 'src-watersheds', layout: { visibility: vis('watersheds') }, paint: { 'fill-color': '#80b4ff', 'fill-opacity': 0.7 }, filter: ['==', '1', '2'] });
  map.addLayer({ id: 'watersheds-line', type: 'line', source: 'src-watersheds', layout: { visibility: vis('watersheds') }, paint: { 'line-color': '#5096ff', 'line-width': 1.5, 'line-opacity': 0.9 } });

  // 4 – Risk zones
  map.addLayer({ id: 'risk-fill', type: 'fill', source: 'src-risk', layout: { visibility: vis('riskZones') }, paint: { 'fill-color': ['match', ['get', 'risk_level'], 'critical', '#ff0000', 'high', '#ff5000', 'medium', '#ffa000', '#ddc800'], 'fill-opacity': ['*', opa('riskZones'), 0.5] } });
  map.addLayer({ id: 'risk-line', type: 'line', source: 'src-risk', layout: { visibility: vis('riskZones') }, paint: { 'line-color': '#ff3c3c', 'line-width': 2, 'line-opacity': 0.9 } });

  // 5 – Mining licenses (fill-extrusion for 3D effect)
  map.addLayer({ id: 'mining-fill', type: 'fill', source: 'src-mining', layout: { visibility: vis('miningLicenses') }, paint: { 'fill-color': '#dc3232', 'fill-opacity': ['*', opa('miningLicenses'), 0.65] } });
  map.addLayer({ id: 'mining-licenses-hover', type: 'fill', source: 'src-mining', layout: { visibility: vis('miningLicenses') }, paint: { 'fill-color': '#ff8080', 'fill-opacity': 0.8 }, filter: ['==', '1', '2'] });
  map.addLayer({ id: 'mining-line', type: 'line', source: 'src-mining', layout: { visibility: vis('miningLicenses') }, paint: { 'line-color': '#ff5050', 'line-width': 2, 'line-opacity': 1 } });

  // 6 – Mineral reserves (3D extrusion)
  map.addLayer({
    id: 'reserves-extrusion',
    type: 'fill-extrusion',
    source: 'src-reserves',
    layout: { visibility: vis('mineralReserves') },
    paint: {
      'fill-extrusion-color': ['match', ['get', 'status'], 'proven', '#ffc832', 'probable', '#dca028', 'inferred', '#b47820', '#905000'],
      'fill-extrusion-height': ['*', ['coalesce', ['get', 'extrusion_height'], 0], 0.35],
      'fill-extrusion-base': 0,
      'fill-extrusion-opacity': ['*', opa('mineralReserves'), 0.85],
    },
  });
  map.addLayer({ id: 'mineral-reserves-hover', type: 'fill-extrusion', source: 'src-reserves', layout: { visibility: vis('mineralReserves') }, paint: { 'fill-extrusion-color': '#ffe87a', 'fill-extrusion-height': ['*', ['coalesce', ['get', 'extrusion_height'], 0], 0.35], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 1 }, filter: ['==', '1', '2'] });

  // 7 – Companies (circles)
  map.addLayer({
    id: 'companies-glow', type: 'circle', source: 'src-companies',
    layout: { visibility: vis('companies') },
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 12, 10, 35], 'circle-color': '#ff8c00', 'circle-opacity': 0.12, 'circle-blur': 1 },
  });
  map.addLayer({
    id: 'companies-dot', type: 'circle', source: 'src-companies',
    layout: { visibility: vis('companies') },
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 5, 10, 14], 'circle-color': '#ff8c00', 'circle-opacity': opa('companies'), 'circle-stroke-color': '#ffc864', 'circle-stroke-width': 1.5 },
  });
  map.addLayer({ id: 'companies-hover', type: 'circle', source: 'src-companies', layout: { visibility: vis('companies') }, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 7, 10, 18], 'circle-color': '#ffd264', 'circle-opacity': 1, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 }, filter: ['==', '1', '2'] });

  // 8 – Overlap
  map.addLayer({ id: 'overlap-fill', type: 'fill', source: 'src-overlap', layout: { visibility: visibility(showOverlap && (layers.overlap?.visible ?? false)) }, paint: { 'fill-color': '#ff00c8', 'fill-opacity': 0.4 } });
  map.addLayer({ id: 'overlap-line', type: 'line', source: 'src-overlap', layout: { visibility: visibility(showOverlap && (layers.overlap?.visible ?? false)) }, paint: { 'line-color': '#ff00c8', 'line-width': 2.5, 'line-opacity': 0.95 } });
}

// ── Update visibility and opacity after initial render ─────────────────────────
function updateLayers(
  map: maplibregl.Map,
  layers: Record<LayerId, LayerConfig>,
  showOverlap: boolean,
) {
  const setVis = (ids: string[], v: boolean) => ids.forEach(id => { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visibility(v)); });
  const setOpa = (layerPaintPairs: [string, string, number][]) => layerPaintPairs.forEach(([lid, prop, val]) => { if (map.getLayer(lid)) map.setPaintProperty(lid, prop, val); });

  const v = (id: LayerId) => layers[id]?.visible ?? false;
  const o = (id: LayerId) => layers[id]?.opacity ?? 1;

  setVis(['aimag-fill', 'aimag-line'], v('aimagBorders'));
  setOpa([['aimag-line', 'line-opacity', o('aimagBorders')]]);

  setVis(['protected-fill', 'protected-areas-hover', 'protected-line'], v('protectedAreas'));
  setOpa([['protected-fill', 'fill-opacity', o('protectedAreas') * 0.45]]);

  setVis(['watersheds-fill', 'watersheds-hover', 'watersheds-line'], v('watersheds'));
  setOpa([['watersheds-fill', 'fill-opacity', o('watersheds') * 0.45]]);

  setVis(['risk-fill', 'risk-line'], v('riskZones'));
  setOpa([['risk-fill', 'fill-opacity', o('riskZones') * 0.5]]);

  setVis(['mining-fill', 'mining-licenses-hover', 'mining-line'], v('miningLicenses'));
  setOpa([['mining-fill', 'fill-opacity', o('miningLicenses') * 0.65]]);

  setVis(['reserves-extrusion', 'mineral-reserves-hover'], v('mineralReserves'));
  setOpa([['reserves-extrusion', 'fill-extrusion-opacity', o('mineralReserves') * 0.85]]);

  setVis(['companies-glow', 'companies-dot', 'companies-hover'], v('companies'));
  setOpa([['companies-dot', 'circle-opacity', o('companies')]]);

  const ovVis = showOverlap && v('overlap');
  setVis(['overlap-fill', 'overlap-line'], ovVis);
}

// ── Click and hover event wiring ───────────────────────────────────────────────
const CLICKABLE_LAYERS = [
  'mining-fill', 'protected-fill', 'watersheds-fill',
  'risk-fill', 'companies-dot',
  'reserves-extrusion', 'aimag-fill', 'overlap-fill',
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

function setupInteractions(
  map: maplibregl.Map,
  onFeatureClick: (f: SelectedFeature | null) => void,
  onFeatureHover: (id: string | null) => void,
) {
  // Hover
  map.on('mousemove', (e) => {
    const features = map.queryRenderedFeatures(e.point, { layers: CLICKABLE_LAYERS });
    map.getCanvas().style.cursor = features.length ? 'pointer' : '';
    const id = (features[0]?.properties?._id as string | undefined) ?? null;
    onFeatureHover(id);
  });

  map.on('mouseleave', () => {
    map.getCanvas().style.cursor = '';
    onFeatureHover(null);
  });

  // Click
  map.on('click', (e) => {
    const features = map.queryRenderedFeatures(e.point, { layers: CLICKABLE_LAYERS });
    if (!features.length) { onFeatureClick(null); return; }
    const f = features[0];
    const layerId = LAYER_TO_ID[f.layer.id] ?? 'miningLicenses';
    onFeatureClick({
      layerId,
      feature: { properties: f.properties } as NonNullable<SelectedFeature>['feature'],
      screenX: e.point.x,
      screenY: e.point.y,
    });
  });
}
