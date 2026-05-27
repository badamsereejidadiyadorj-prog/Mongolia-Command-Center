import type { RiskZone } from '../types';

export const riskZones: RiskZone[] = [
  {
    id: 'rz-001', type: 'polygon',
    coordinates: [[[106.2,43.0],[107.2,43.0],[107.2,43.6],[106.2,43.6],[106.2,43.0]]],
    properties: { id: 'rz-001', name: 'Өмнөговийн бохирдлын бүс', risk_level: 'critical', type: 'pollution', affected_area_km2: 620 },
  },
  {
    id: 'rz-002', type: 'polygon',
    coordinates: [[[105.5,47.2],[106.8,47.2],[106.8,48.2],[105.5,48.2],[105.5,47.2]]],
    properties: { id: 'rz-002', name: 'Эрдэнэтийн орчны бохирдол', risk_level: 'high', type: 'pollution', affected_area_km2: 280 },
  },
  {
    id: 'rz-003', type: 'polygon',
    coordinates: [[[99.0,51.0],[101.5,51.0],[101.5,52.0],[99.0,52.0],[99.0,51.0]]],
    properties: { id: 'rz-003', name: 'Хөвсгөлийн үерийн бүс', risk_level: 'medium', type: 'flood', affected_area_km2: 1200 },
  },
  {
    id: 'rz-004', type: 'polygon',
    coordinates: [[[96.5,44.0],[99.0,44.0],[99.0,45.5],[96.5,45.5],[96.5,44.0]]],
    properties: { id: 'rz-004', name: 'Баянхонгорын цөлжилт', risk_level: 'high', type: 'desertification', affected_area_km2: 4800 },
  },
  {
    id: 'rz-005', type: 'polygon',
    coordinates: [[[113.0,46.5],[115.5,46.5],[115.5,47.5],[113.0,47.5],[113.0,46.5]]],
    properties: { id: 'rz-005', name: 'Дорнодын газар нутгийн гулсалт', risk_level: 'medium', type: 'landslide', affected_area_km2: 380 },
  },
  {
    id: 'rz-006', type: 'polygon',
    coordinates: [[[100.5,43.5],[102.0,43.5],[102.0,44.5],[100.5,44.5],[100.5,43.5]]],
    properties: { id: 'rz-006', name: 'Тавантолгойн уурхайн эрсдэл', risk_level: 'critical', type: 'pollution', affected_area_km2: 1100 },
  },
  {
    id: 'rz-007', type: 'polygon',
    coordinates: [[[88.5,46.5],[91.0,46.5],[91.0,48.0],[88.5,48.0],[88.5,46.5]]],
    properties: { id: 'rz-007', name: 'Алтайн хольдлого', risk_level: 'low', type: 'landslide', affected_area_km2: 890 },
  },
  {
    id: 'rz-008', type: 'polygon',
    coordinates: [[[103.5,47.2],[105.0,47.2],[105.0,48.0],[103.5,48.0],[103.5,47.2]]],
    properties: { id: 'rz-008', name: 'Захааний үерийн бүс', risk_level: 'high', type: 'flood', affected_area_km2: 540 },
  },
];
