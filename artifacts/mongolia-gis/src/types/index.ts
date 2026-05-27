export type LayerId =
  | 'miningLicenses'
  | 'protectedAreas'
  | 'watersheds'
  | 'companies'
  | 'aimagBorders'
  | 'riskZones'
  | 'mineralReserves'
  | 'overlap';

export interface LayerConfig {
  id: LayerId;
  label: string;
  color: string;
  visible: boolean;
  opacity: number;
  description: string;
}

export interface GeoFeature {
  id: string;
  type: 'polygon' | 'point' | 'line';
  coordinates: number[][] | number[][][];
  properties: Record<string, unknown>;
}

export interface MiningLicense extends GeoFeature {
  type: 'polygon';
  properties: {
    id: string;
    name: string;
    company: string;
    area_km2: number;
    granted: string;
    expires: string;
    status: 'active' | 'suspended' | 'expired';
    mineral: string;
    extrusion_height: number;
  };
}

export interface ProtectedArea extends GeoFeature {
  type: 'polygon';
  properties: {
    id: string;
    name: string;
    category: 'national_park' | 'nature_reserve' | 'buffer_zone';
    area_km2: number;
    established: number;
  };
}

export interface Watershed extends GeoFeature {
  type: 'polygon';
  properties: {
    id: string;
    name: string;
    river: string;
    area_km2: number;
    flow_rate: number;
  };
}

export interface Company extends GeoFeature {
  type: 'point';
  properties: {
    id: string;
    name: string;
    type: 'mining' | 'exploration' | 'processing' | 'office';
    employees: number;
    license_count: number;
    lng: number;
    lat: number;
  };
}

export interface AimagBorder extends GeoFeature {
  type: 'polygon';
  properties: {
    id: string;
    name: string;
    name_mn: string;
    population: number;
    area_km2: number;
    capital: string;
  };
}

export interface RiskZone extends GeoFeature {
  type: 'polygon';
  properties: {
    id: string;
    name: string;
    risk_level: 'low' | 'medium' | 'high' | 'critical';
    type: 'flood' | 'landslide' | 'desertification' | 'pollution';
    affected_area_km2: number;
  };
}

export interface MineralReserve extends GeoFeature {
  type: 'polygon';
  properties: {
    id: string;
    name: string;
    mineral: string;
    reserve_mt: number;
    grade: string;
    status: 'proven' | 'probable' | 'inferred' | 'exploration';
    extrusion_height: number;
    center: [number, number];
  };
}

export interface OverlapFeature {
  id: string;
  type: 'mining_protected' | 'mining_watershed' | 'risk_intersection';
  severity: 'low' | 'medium' | 'high' | 'critical';
  coordinates: number[][][];
  description: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export interface MapViewState {
  longitude: number;
  latitude: number;
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface SelectedFeature {
  layerId: LayerId;
  feature: GeoFeature | Company;
  screenX: number;
  screenY: number;
}

export interface AppState {
  layers: Record<LayerId, LayerConfig>;
  viewState: MapViewState;
  selectedFeature: SelectedFeature | null;
  chatMessages: ChatMessage[];
  showOverlap: boolean;
  isLoading: boolean;
  hoveredFeatureId: string | null;
}
