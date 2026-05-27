import type { Watershed } from '../types';

export const watersheds: Watershed[] = [
  {
    id: 'ws-001', type: 'polygon',
    coordinates: [[[99.0,50.0],[103.5,50.0],[103.5,52.1],[99.0,52.1],[99.0,50.0]]],
    properties: { id: 'ws-001', name: 'Хөвсгөл нуурын ай сав', river: 'Эгийн гол', area_km2: 49200, flow_rate: 42.5 },
  },
  {
    id: 'ws-002', type: 'polygon',
    coordinates: [[[101.0,47.5],[105.5,47.5],[105.5,50.5],[101.0,50.5],[101.0,47.5]]],
    properties: { id: 'ws-002', name: 'Орхоны ай сав', river: 'Орхон гол', area_km2: 132800, flow_rate: 125.4 },
  },
  {
    id: 'ws-003', type: 'polygon',
    coordinates: [[[103.5,48.0],[108.5,48.0],[108.5,51.5],[103.5,51.5],[103.5,48.0]]],
    properties: { id: 'ws-003', name: 'Сэлэнгийн ай сав', river: 'Сэлэнгэ гол', area_km2: 280000, flow_rate: 315.2 },
  },
  {
    id: 'ws-004', type: 'polygon',
    coordinates: [[[107.5,47.0],[113.5,47.0],[113.5,51.5],[107.5,51.5],[107.5,47.0]]],
    properties: { id: 'ws-004', name: 'Онон-Хэрлэний ай сав', river: 'Онон гол', area_km2: 95400, flow_rate: 83.1 },
  },
  {
    id: 'ws-005', type: 'polygon',
    coordinates: [[[88.0,47.0],[93.0,47.0],[93.0,51.0],[88.0,51.0],[88.0,47.0]]],
    properties: { id: 'ws-005', name: 'Ховд-Буянтын ай сав', river: 'Ховд гол', area_km2: 51200, flow_rate: 28.6 },
  },
  {
    id: 'ws-006', type: 'polygon',
    coordinates: [[[90.5,48.5],[97.5,48.5],[97.5,51.8],[90.5,51.8],[90.5,48.5]]],
    properties: { id: 'ws-006', name: 'Увсын ай сав', river: 'Тэс гол', area_km2: 68900, flow_rate: 18.4 },
  },
  {
    id: 'ws-007', type: 'polygon',
    coordinates: [[[113.5,46.5],[119.5,46.5],[119.5,50.0],[113.5,50.0],[113.5,46.5]]],
    properties: { id: 'ws-007', name: 'Халх голын ай сав', river: 'Халх гол', area_km2: 22400, flow_rate: 12.9 },
  },
];
