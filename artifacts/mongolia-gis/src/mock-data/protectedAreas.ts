import type { ProtectedArea } from '../types';

export const protectedAreas: ProtectedArea[] = [
  {
    id: 'pa-001', type: 'polygon',
    coordinates: [[[99.5,50.5],[102.8,50.5],[102.8,52.1],[99.5,52.1],[99.5,50.5]]],
    properties: { id: 'pa-001', name: 'Хөвсгөл нуурын байгалийн цогцолбор газар', category: 'national_park', area_km2: 838000, established: 1992 },
  },
  {
    id: 'pa-002', type: 'polygon',
    coordinates: [[[87.8,48.5],[92.0,48.5],[92.0,51.5],[87.8,51.5],[87.8,48.5]]],
    properties: { id: 'pa-002', name: 'Монгол Алтайн Нуруу дархан цаазат газар', category: 'nature_reserve', area_km2: 2073800, established: 1996 },
  },
  {
    id: 'pa-003', type: 'polygon',
    coordinates: [[[104.5,43.5],[107.5,43.5],[107.5,45.0],[104.5,45.0],[104.5,43.5]]],
    properties: { id: 'pa-003', name: 'Говийн гурван сайхан цогцолбор газар', category: 'national_park', area_km2: 2700000, established: 1993 },
  },
  {
    id: 'pa-004', type: 'polygon',
    coordinates: [[[104.0,47.5],[107.0,47.5],[107.0,49.5],[104.0,49.5],[104.0,47.5]]],
    properties: { id: 'pa-004', name: 'Хан Хэнтийн дархан цаазат газар', category: 'nature_reserve', area_km2: 1231900, established: 1992 },
  },
  {
    id: 'pa-005', type: 'polygon',
    coordinates: [[[114.0,47.2],[117.5,47.2],[117.5,49.5],[114.0,49.5],[114.0,47.2]]],
    properties: { id: 'pa-005', name: 'Номрог дархан цаазат газар', category: 'nature_reserve', area_km2: 311200, established: 1992 },
  },
  {
    id: 'pa-006', type: 'polygon',
    coordinates: [[[92.0,44.8],[95.5,44.8],[95.5,47.5],[92.0,47.5],[92.0,44.8]]],
    properties: { id: 'pa-006', name: 'Говь-Алтайн тусгай хамгаалалт', category: 'buffer_zone', area_km2: 920000, established: 2000 },
  },
  {
    id: 'pa-007', type: 'polygon',
    coordinates: [[[102.5,48.5],[104.5,48.5],[104.5,50.0],[102.5,50.0],[102.5,48.5]]],
    properties: { id: 'pa-007', name: 'Орхоны хөндийн тусгай хамгаалалт', category: 'national_park', area_km2: 121967, established: 2004 },
  },
  {
    id: 'pa-008', type: 'polygon',
    coordinates: [[[115.5,46.5],[119.0,46.5],[119.0,48.0],[115.5,48.0],[115.5,46.5]]],
    properties: { id: 'pa-008', name: 'Дагуур байгалийн цогцолбор газар', category: 'nature_reserve', area_km2: 142700, established: 1992 },
  },
];
