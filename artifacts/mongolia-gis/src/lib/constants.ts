import type { LayerConfig, MapViewState } from '../types';

export const MONGOLIA_BOUNDS = {
  west: 87.76,
  east: 119.93,
  south: 41.58,
  north: 52.15,
} as const;

export const MONGOLIA_CENTER: [number, number] = [103.84, 46.86];

export const INITIAL_VIEW_STATE: MapViewState = {
  longitude: 103.84,
  latitude: 46.86,
  zoom: 4.8,
  pitch: 45,
  bearing: 0,
};

export const MAX_ZOOM = 14;
export const MIN_ZOOM = 4;

export const AIMAG_DESTINATIONS: Record<string, MapViewState> = {
  'Өмнөговь': { longitude: 104.5, latitude: 43.5, zoom: 6.5, pitch: 45, bearing: 0 },
  'Дорнод': { longitude: 115.5, latitude: 48.0, zoom: 6.2, pitch: 45, bearing: 0 },
  'Хөвсгөл': { longitude: 100.2, latitude: 50.5, zoom: 6.5, pitch: 45, bearing: 0 },
  'Баян-Өлгий': { longitude: 89.5, latitude: 48.0, zoom: 6.5, pitch: 45, bearing: 0 },
  'Архангай': { longitude: 100.7, latitude: 47.9, zoom: 6.5, pitch: 45, bearing: 0 },
  'Хэнтий': { longitude: 110.5, latitude: 48.5, zoom: 6.5, pitch: 45, bearing: 0 },
  'Говь-Алтай': { longitude: 96.5, latitude: 45.8, zoom: 6.5, pitch: 45, bearing: 0 },
  'Завхан': { longitude: 96.0, latitude: 48.5, zoom: 6.5, pitch: 45, bearing: 0 },
  'Сэлэнгэ': { longitude: 104.0, latitude: 50.0, zoom: 6.5, pitch: 45, bearing: 0 },
  'Увс': { longitude: 91.5, latitude: 50.0, zoom: 6.5, pitch: 45, bearing: 0 },
  'Уулбаян': { longitude: 107.5, latitude: 46.5, zoom: 7.0, pitch: 45, bearing: 0 },
};

export const MAP_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

export const LAYER_COLORS = {
  miningLicenses: [220, 50, 50],
  protectedAreas: [50, 200, 100],
  watersheds: [50, 100, 220],
  companies: [255, 140, 0],
  aimagBorders: [120, 130, 160],
  riskZones: [255, 50, 50],
  mineralReserves: [255, 200, 50],
  overlap: [255, 0, 200],
} as const;

export const DEFAULT_LAYERS: Record<string, LayerConfig> = {
  miningLicenses: {
    id: 'miningLicenses',
    label: 'Уул уурхайн лиценз',
    color: '#dc3232',
    visible: true,
    opacity: 0.8,
    description: 'Уул уурхайн лиценз олгогдсон газрууд',
  },
  protectedAreas: {
    id: 'protectedAreas',
    label: 'Тусгай хамгаалалттай бүс',
    color: '#32c864',
    visible: true,
    opacity: 0.6,
    description: 'Байгалийн тусгай хамгаалалттай бүс нутаг',
  },
  watersheds: {
    id: 'watersheds',
    label: 'Усны ай сав',
    color: '#3264dc',
    visible: true,
    opacity: 0.6,
    description: 'Гол, нуурын ай савын газрууд',
  },
  companies: {
    id: 'companies',
    label: 'Компани / Объект',
    color: '#ff8c00',
    visible: true,
    opacity: 1.0,
    description: 'Уул уурхайн компани, боловсруулах үйлдвэрүүд',
  },
  aimagBorders: {
    id: 'aimagBorders',
    label: 'Аймаг / Сумын хил',
    color: '#7882a0',
    visible: true,
    opacity: 0.8,
    description: 'Аймаг, сумын захиргааны хил',
  },
  riskZones: {
    id: 'riskZones',
    label: 'Эрсдэлийн бүс',
    color: '#ff3232',
    visible: false,
    opacity: 0.7,
    description: 'Байгалийн болон хүний гаралтай эрсдэлийн бүс',
  },
  mineralReserves: {
    id: 'mineralReserves',
    label: 'Ордын нөөц',
    color: '#ffc832',
    visible: true,
    opacity: 0.9,
    description: 'Ашигт малтмалын ордын нөөцийн харагдац',
  },
  overlap: {
    id: 'overlap',
    label: 'Давхцалын бүс',
    color: '#ff00c8',
    visible: false,
    opacity: 0.8,
    description: 'Хамгаалалттай бүс болон уул уурхайн давхцал',
  },
};
