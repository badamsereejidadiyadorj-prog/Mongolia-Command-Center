import { useEffect, useRef, forwardRef, useImperativeHandle, useCallback, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { MapboxOverlay } from '@deck.gl/mapbox';
import { GeoJsonLayer, ScatterplotLayer } from '@deck.gl/layers';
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

function isWebGLSupported(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!ctx) return false;
    return true;
  } catch {
    return false;
  }
}

function toGeoJson(features: { id: string; coordinates: number[][][] | number[][]; properties: Record<string, unknown> }[]) {
  return {
    type: 'FeatureCollection' as const,
    features: features.map(f => ({
      type: 'Feature' as const,
      id: f.id,
      geometry: { type: 'Polygon' as const, coordinates: f.coordinates as number[][][] },
      properties: f.properties,
    })),
  };
}

function buildOverlapPolygons() {
  const overlaps: { id: string; coordinates: number[][][]; properties: Record<string, unknown> }[] = [];
  miningLicenses.forEach(ml => {
    const mlCoords = ml.coordinates[0] as number[][];
    const mlBB = { minLng: Math.min(...mlCoords.map(c => c[0])), maxLng: Math.max(...mlCoords.map(c => c[0])), minLat: Math.min(...mlCoords.map(c => c[1])), maxLat: Math.max(...mlCoords.map(c => c[1])) };

    protectedAreas.forEach(pa => {
      const paCoords = pa.coordinates[0] as number[][];
      const paBB = { minLng: Math.min(...paCoords.map(c => c[0])), maxLng: Math.max(...paCoords.map(c => c[0])), minLat: Math.min(...paCoords.map(c => c[1])), maxLat: Math.max(...paCoords.map(c => c[1])) };
      const oMinLng = Math.max(mlBB.minLng, paBB.minLng), oMaxLng = Math.min(mlBB.maxLng, paBB.maxLng);
      const oMinLat = Math.max(mlBB.minLat, paBB.minLat), oMaxLat = Math.min(mlBB.maxLat, paBB.maxLat);
      if (oMinLng < oMaxLng && oMinLat < oMaxLat) {
        overlaps.push({ id: `ov-ml-pa-${ml.id}-${pa.id}`, coordinates: [[[oMinLng, oMinLat],[oMaxLng, oMinLat],[oMaxLng, oMaxLat],[oMinLng, oMaxLat],[oMinLng, oMinLat]]], properties: { type: 'mining_protected', severity: 'critical', name: `${ml.properties.name} / ${pa.properties.name}` } });
      }
    });

    watersheds.forEach(ws => {
      const wsCoords = ws.coordinates[0] as number[][];
      const wsBB = { minLng: Math.min(...wsCoords.map(c => c[0])), maxLng: Math.max(...wsCoords.map(c => c[0])), minLat: Math.min(...wsCoords.map(c => c[1])), maxLat: Math.max(...wsCoords.map(c => c[1])) };
      const oMinLng = Math.max(mlBB.minLng, wsBB.minLng), oMaxLng = Math.min(mlBB.maxLng, wsBB.maxLng);
      const oMinLat = Math.max(mlBB.minLat, wsBB.minLat), oMaxLat = Math.min(mlBB.maxLat, wsBB.maxLat);
      if (oMinLng < oMaxLng && oMinLat < oMaxLat) {
        overlaps.push({ id: `ov-ml-ws-${ml.id}-${ws.id}`, coordinates: [[[oMinLng, oMinLat],[oMaxLng, oMinLat],[oMaxLng, oMaxLat],[oMinLng, oMaxLat],[oMinLng, oMinLat]]], properties: { type: 'mining_watershed', severity: 'high', name: `${ml.properties.name} / ${ws.properties.name}` } });
      }
    });
  });
  return overlaps;
}

const OVERLAPS = buildOverlapPolygons();

function buildDeckLayers(
  layers: Record<LayerId, LayerConfig>,
  showOverlap: boolean,
  hoveredId: string | null,
  onHover: (info: {object?: {id?: string; properties?: Record<string, unknown>}; x?: number; y?: number}) => void,
  onClick: (info: {object?: Record<string, unknown>; x?: number; y?: number}, layerId: LayerId) => void,
) {
  const result = [];

  if (layers.aimagBorders?.visible) {
    result.push(new GeoJsonLayer({
      id: 'aimag-borders',
      data: toGeoJson(aimagBorders as Parameters<typeof toGeoJson>[0]),
      pickable: true,
      filled: true,
      stroked: true,
      getFillColor: [15, 25, 45, 40],
      getLineColor: [120, 140, 200, 140],
      lineWidthMinPixels: 1,
      lineWidthMaxPixels: 2,
      opacity: layers.aimagBorders.opacity,
      onHover,
      onClick: (info) => onClick(info as Parameters<typeof onClick>[0], 'aimagBorders'),
    }));
  }

  if (layers.protectedAreas?.visible) {
    result.push(new GeoJsonLayer({
      id: 'protected-areas',
      data: toGeoJson(protectedAreas as Parameters<typeof toGeoJson>[0]),
      pickable: true,
      filled: true,
      stroked: true,
      getFillColor: (d: {id?: string}) => d.id === hoveredId ? [50, 255, 120, 200] : [50, 200, 100, Math.round(layers.protectedAreas.opacity * 130)],
      getLineColor: [50, 255, 120, 220],
      lineWidthMinPixels: 1,
      updateTriggers: { getFillColor: [hoveredId] },
      onHover,
      onClick: (info) => onClick(info as Parameters<typeof onClick>[0], 'protectedAreas'),
    }));
  }

  if (layers.watersheds?.visible) {
    result.push(new GeoJsonLayer({
      id: 'watersheds',
      data: toGeoJson(watersheds as Parameters<typeof toGeoJson>[0]),
      pickable: true,
      filled: true,
      stroked: true,
      getFillColor: (d: {id?: string}) => d.id === hoveredId ? [100, 180, 255, 200] : [50, 100, 220, Math.round(layers.watersheds.opacity * 130)],
      getLineColor: [100, 160, 255, 200],
      lineWidthMinPixels: 1,
      updateTriggers: { getFillColor: [hoveredId] },
      onHover,
      onClick: (info) => onClick(info as Parameters<typeof onClick>[0], 'watersheds'),
    }));
  }

  if (layers.riskZones?.visible) {
    result.push(new GeoJsonLayer({
      id: 'risk-zones',
      data: toGeoJson(riskZones as Parameters<typeof toGeoJson>[0]),
      pickable: true,
      filled: true,
      stroked: true,
      getFillColor: (d: {id?: string; properties?: {risk_level?: string}}) => {
        const level = d.properties?.risk_level;
        const base = level === 'critical' ? [255, 0, 0] : level === 'high' ? [255, 80, 0] : level === 'medium' ? [255, 160, 0] : [220, 220, 0];
        return [...base, d.id === hoveredId ? 200 : Math.round(layers.riskZones.opacity * 160)] as [number, number, number, number];
      },
      getLineColor: [255, 60, 60, 255],
      lineWidthMinPixels: 2,
      updateTriggers: { getFillColor: [hoveredId, layers.riskZones.opacity] },
      onHover,
      onClick: (info) => onClick(info as Parameters<typeof onClick>[0], 'riskZones'),
    }));
  }

  if (layers.miningLicenses?.visible) {
    result.push(new GeoJsonLayer({
      id: 'mining-licenses',
      data: toGeoJson(miningLicenses as Parameters<typeof toGeoJson>[0]),
      pickable: true,
      filled: true,
      extruded: true,
      stroked: true,
      wireframe: false,
      getFillColor: (d: {id?: string}) => d.id === hoveredId ? [255, 120, 120, 230] : [220, 50, 50, Math.round(layers.miningLicenses.opacity * 200)],
      getLineColor: [255, 80, 80, 255],
      getElevation: (d: {properties?: {extrusion_height?: number}}) => (d.properties?.extrusion_height ?? 0) * 0.4,
      elevationScale: 1,
      lineWidthMinPixels: 1,
      updateTriggers: { getFillColor: [hoveredId] },
      onHover,
      onClick: (info) => onClick(info as Parameters<typeof onClick>[0], 'miningLicenses'),
    }));
  }

  if (layers.mineralReserves?.visible) {
    result.push(new GeoJsonLayer({
      id: 'mineral-reserves',
      data: toGeoJson(mineralReserves as Parameters<typeof toGeoJson>[0]),
      pickable: true,
      filled: true,
      extruded: true,
      stroked: true,
      wireframe: true,
      getFillColor: (d: {id?: string; properties?: {status?: string}}) => {
        const alpha = d.id === hoveredId ? 255 : Math.round(layers.mineralReserves.opacity * 200);
        const status = d.properties?.status;
        if (status === 'proven') return [255, 200, 50, alpha];
        if (status === 'probable') return [220, 160, 40, alpha];
        if (status === 'inferred') return [180, 130, 30, alpha];
        return [140, 100, 20, alpha];
      },
      getLineColor: [255, 220, 80, 255],
      getElevation: (d: {properties?: {extrusion_height?: number}}) => (d.properties?.extrusion_height ?? 0) * 0.35,
      elevationScale: 1,
      lineWidthMinPixels: 1,
      updateTriggers: { getFillColor: [hoveredId] },
      onHover,
      onClick: (info) => onClick(info as Parameters<typeof onClick>[0], 'mineralReserves'),
    }));
  }

  if (layers.companies?.visible) {
    const companyPoints = companies.map(c => ({
      position: [c.properties.lng, c.properties.lat, 0] as [number, number, number],
      ...c.properties,
      id: c.id,
    }));

    result.push(new ScatterplotLayer({
      id: 'companies-glow',
      data: companyPoints,
      pickable: false,
      filled: true,
      radiusScale: 3,
      radiusMinPixels: 12,
      radiusMaxPixels: 40,
      getPosition: (d: {position: [number, number, number]}) => d.position,
      getFillColor: [255, 140, 0, 35],
      getRadius: (d: {employees: number}) => Math.sqrt(d.employees) * 80,
      opacity: layers.companies.opacity,
    }));

    result.push(new ScatterplotLayer({
      id: 'companies',
      data: companyPoints,
      pickable: true,
      filled: true,
      stroked: true,
      radiusScale: 1,
      radiusMinPixels: 5,
      radiusMaxPixels: 18,
      getPosition: (d: {position: [number, number, number]}) => d.position,
      getFillColor: (d: {id: string}) => d.id === hoveredId ? [255, 200, 80, 255] : [255, 140, 0, 230],
      getLineColor: [255, 200, 100, 255],
      lineWidthMinPixels: 1.5,
      getRadius: (d: {employees: number}) => Math.sqrt(d.employees) * 30,
      opacity: layers.companies.opacity,
      updateTriggers: { getFillColor: [hoveredId] },
      onHover,
      onClick: (info) => onClick(info as Parameters<typeof onClick>[0], 'companies'),
    }));
  }

  if (showOverlap && layers.overlap?.visible) {
    result.push(new GeoJsonLayer({
      id: 'overlap',
      data: toGeoJson(OVERLAPS),
      pickable: true,
      filled: true,
      stroked: true,
      getFillColor: [255, 0, 200, 120],
      getLineColor: [255, 0, 200, 255],
      lineWidthMinPixels: 2,
      onHover,
      onClick: (info) => onClick(info as Parameters<typeof onClick>[0], 'overlap'),
    }));
  }

  return result;
}

function WebGLFallback() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-[#040810]">
      <div className="relative w-full h-full overflow-hidden">
        <svg
          viewBox="85.76 39.58 36.17 14.57"
          className="absolute inset-0 w-full h-full opacity-60"
          style={{ filter: 'drop-shadow(0 0 20px rgba(0,200,255,0.3))' }}
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <radialGradient id="glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#00c8ff" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#00c8ff" stopOpacity="0" />
            </radialGradient>
            <filter id="blur">
              <feGaussianBlur stdDeviation="0.3" />
            </filter>
          </defs>
          <rect x="85.76" y="39.58" width="36.17" height="14.57" fill="#040810" />
          <ellipse cx="103.84" cy="46.86" rx="16" ry="6" fill="url(#glow)" />
          <path
            d="M87 44 L92 41 L97 40.5 L103 40 L108 41 L113 42 L118 43 L121 45 L120 48 L117 51 L113 53 L108 53.5 L103 53 L97 52 L92 50 L88 48 Z"
            fill="none"
            stroke="#00c8ff"
            strokeWidth="0.15"
            strokeOpacity="0.8"
          />
          {miningLicenses.slice(0, 6).map(ml => {
            const coords = ml.coordinates[0] as number[][];
            const cx = coords.reduce((s, c) => s + c[0], 0) / coords.length;
            const cy = coords.reduce((s, c) => s + c[1], 0) / coords.length;
            return <circle key={ml.id} cx={cx} cy={cy} r="0.3" fill="#dc3232" fillOpacity="0.9" />;
          })}
          {protectedAreas.slice(0, 4).map(pa => {
            const coords = pa.coordinates[0] as number[][];
            const cx = coords.reduce((s, c) => s + c[0], 0) / coords.length;
            const cy = coords.reduce((s, c) => s + c[1], 0) / coords.length;
            return <circle key={pa.id} cx={cx} cy={cy} r="0.4" fill="#32c864" fillOpacity="0.7" />;
          })}
          {companies.slice(0, 6).map(c => (
            <circle key={c.id} cx={c.properties.lng} cy={c.properties.lat} r="0.2" fill="#ff8c00" fillOpacity="0.9" />
          ))}
        </svg>

        <div className="absolute inset-0 flex items-center justify-center">
          <div className="gis-panel rounded-2xl p-8 max-w-md text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-700/20 border border-cyan-500/30 flex items-center justify-center mx-auto mb-4">
              <span className="text-3xl">🗺</span>
            </div>
            <div className="text-cyan-300 font-bold text-lg mb-2">Монгол GIS Платформ</div>
            <div className="text-slate-400 text-sm mb-4">
              3D интерактив газрын зураг ажиллуулахын тулд <strong className="text-cyan-400">WebGL</strong> дэмжигдсэн хөтчөөр нээнэ үү.
            </div>
            <div className="text-slate-500 text-xs space-y-1">
              <div>Chrome · Firefox · Edge · Safari дэмждэг</div>
              <div className="text-cyan-600 font-mono text-[10px] mt-2">
                WebGL context creation failed in sandboxed preview
              </div>
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3">
              {[
                { v: '12', l: 'Лиценз', c: '#dc3232' },
                { v: '8', l: 'Хамгаалал', c: '#32c864' },
                { v: '15', l: 'Компани', c: '#ff8c00' },
              ].map(s => (
                <div key={s.l} className="bg-white/5 rounded-xl p-3 border border-white/10">
                  <div className="text-xl font-bold font-mono" style={{ color: s.c }}>{s.v}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{s.l}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div
          className="absolute inset-0 pointer-events-none opacity-5"
          style={{
            backgroundImage: 'linear-gradient(rgba(0,200,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(0,200,255,0.3) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
      </div>
    </div>
  );
}

export const MapView = forwardRef<MapViewHandle, MapViewProps>(({
  layers, showOverlap, hoveredFeatureId, onFeatureClick, onFeatureHover,
}, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const handleHover = useCallback((info: {object?: {id?: string; properties?: Record<string, unknown>}}) => {
    onFeatureHover(info.object?.id ?? info.object?.properties?.id as string ?? null);
  }, [onFeatureHover]);

  const handleClick = useCallback((info: {object?: Record<string, unknown>; x?: number; y?: number}, layerId: LayerId) => {
    if (!info.object) {
      onFeatureClick(null);
      return;
    }
    onFeatureClick({
      layerId,
      feature: info.object as Parameters<typeof onFeatureClick>[0] extends null ? never : NonNullable<Parameters<typeof onFeatureClick>[0]>['feature'],
      screenX: info.x ?? 0,
      screenY: info.y ?? 0,
    });
  }, [onFeatureClick]);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!isWebGLSupported()) {
      setWebglFailed(true);
      return;
    }

    let map: maplibregl.Map | null = null;

    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: MAP_STYLE,
        center: MONGOLIA_CENTER,
        zoom: INITIAL_VIEW_STATE.zoom,
        pitch: INITIAL_VIEW_STATE.pitch,
        bearing: INITIAL_VIEW_STATE.bearing,
        maxBounds: [
          [MONGOLIA_BOUNDS.west - 2, MONGOLIA_BOUNDS.south - 2],
          [MONGOLIA_BOUNDS.east + 2, MONGOLIA_BOUNDS.north + 2],
        ],
        minZoom: MIN_ZOOM,
        maxZoom: MAX_ZOOM,
        antialias: true,
        failIfMajorPerformanceCaveat: false,
      });

      map.on('error', (e) => {
        if (String(e.error?.message ?? '').toLowerCase().includes('webgl')) {
          setWebglFailed(true);
        }
      });

      map.on('load', () => {
        if (!map) return;
        mapRef.current = map;
        try {
          const overlay = new MapboxOverlay({
            interleaved: false,
            layers: buildDeckLayers(layers, showOverlap, hoveredFeatureId, handleHover, handleClick),
          });
          (map as maplibregl.Map).addControl(overlay as unknown as maplibregl.IControl);
          overlayRef.current = overlay;
        } catch {
          setWebglFailed(true);
        }
      });
    } catch {
      setWebglFailed(true);
    }

    return () => {
      try { map?.remove(); } catch { /* ignore */ }
      mapRef.current = null;
      overlayRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (webglFailed) return;
    try {
      overlayRef.current?.setProps({
        layers: buildDeckLayers(layers, showOverlap, hoveredFeatureId, handleHover, handleClick),
      });
    } catch { /* ignore */ }
  }, [layers, showOverlap, hoveredFeatureId, handleHover, handleClick, webglFailed]);

  useImperativeHandle(ref, () => ({
    flyTo: (vs: MapViewState) => {
      try {
        mapRef.current?.flyTo({
          center: [vs.longitude, vs.latitude],
          zoom: vs.zoom,
          pitch: vs.pitch,
          bearing: vs.bearing,
          duration: 2800,
          easing: (t: number) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
        });
      } catch { /* ignore */ }
    },
  }));

  if (webglFailed) {
    return <WebGLFallback />;
  }

  return <div ref={containerRef} className="w-full h-full" />;
});

MapView.displayName = 'MapView';
