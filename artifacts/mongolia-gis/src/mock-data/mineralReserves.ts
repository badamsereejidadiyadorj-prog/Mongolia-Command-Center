import type { MineralReserve } from '../types';
import { logScale } from '../lib/utils';

const reserves_raw = [
  { id: 'mr-001', name: 'Оюу Толгой', mineral: 'Зэс, Алт', reserve_mt: 6200, grade: '0.44% Cu, 0.14g/t Au', status: 'proven' as const, center: [106.92, 43.31] as [number, number], poly: [[106.7,43.1],[107.2,43.1],[107.2,43.5],[106.7,43.5],[106.7,43.1]] },
  { id: 'mr-002', name: 'Тавантолгой', mineral: 'Нүүрс', reserve_mt: 5400, grade: 'Коксжих чанартай', status: 'proven' as const, center: [105.9, 43.6] as [number, number], poly: [[105.6,43.3],[106.3,43.3],[106.3,43.9],[105.6,43.9],[105.6,43.3]] },
  { id: 'mr-003', name: 'Эрдэнэт', mineral: 'Зэс, Молибден', reserve_mt: 1800, grade: '0.58% Cu', status: 'proven' as const, center: [102.78, 49.03] as [number, number], poly: [[102.5,48.8],[103.1,48.8],[103.1,49.2],[102.5,49.2],[102.5,48.8]] },
  { id: 'mr-004', name: 'Нарийн Сухайт', mineral: 'Нүүрс', reserve_mt: 1200, grade: 'Коксжих', status: 'proven' as const, center: [114.2, 47.9] as [number, number], poly: [[114.0,47.7],[114.5,47.7],[114.5,48.1],[114.0,48.1],[114.0,47.7]] },
  { id: 'mr-005', name: 'Тэвшийн Говь', mineral: 'Нүүрс', reserve_mt: 860, grade: 'Коксжих', status: 'proven' as const, center: [111.9, 45.0] as [number, number], poly: [[111.6,44.7],[112.2,44.7],[112.2,45.2],[111.6,45.2],[111.6,44.7]] },
  { id: 'mr-006', name: 'Цагаан Суварга', mineral: 'Зэс, Молибден', reserve_mt: 640, grade: '0.51% Cu', status: 'probable' as const, center: [108.5, 44.2] as [number, number], poly: [[108.2,44.0],[108.9,44.0],[108.9,44.4],[108.2,44.4],[108.2,44.0]] },
  { id: 'mr-007', name: 'Хаврын Их Нуур', mineral: 'Уран', reserve_mt: 320, grade: '0.05% U3O8', status: 'probable' as const, center: [99.2, 45.8] as [number, number], poly: [[99.0,45.6],[99.5,45.6],[99.5,46.0],[99.0,46.0],[99.0,45.6]] },
  { id: 'mr-008', name: 'Дорнодын Уран', mineral: 'Уран', reserve_mt: 280, grade: '0.055% U3O8', status: 'proven' as const, center: [116.8, 47.5] as [number, number], poly: [[116.5,47.2],[117.2,47.2],[117.2,47.8],[116.5,47.8],[116.5,47.2]] },
  { id: 'mr-009', name: 'Асгат', mineral: 'Мөнгө', reserve_mt: 95, grade: '1200g/t Ag', status: 'proven' as const, center: [90.5, 47.8] as [number, number], poly: [[90.2,47.5],[90.8,47.5],[90.8,48.1],[90.2,48.1],[90.2,47.5]] },
  { id: 'mr-010', name: 'Мөнхийн уул', mineral: 'Алт', reserve_mt: 45, grade: '3.2g/t Au', status: 'inferred' as const, center: [93.8, 45.4] as [number, number], poly: [[93.6,45.2],[94.0,45.2],[94.0,45.6],[93.6,45.6],[93.6,45.2]] },
  { id: 'mr-011', name: 'Гашуун Сухайт', mineral: 'Нүүрс', reserve_mt: 1560, grade: 'Коксжих', status: 'proven' as const, center: [107.2, 43.7] as [number, number], poly: [[106.9,43.4],[107.6,43.4],[107.6,43.9],[106.9,43.9],[106.9,43.4]] },
  { id: 'mr-012', name: 'Хяргас', mineral: 'Зэс', reserve_mt: 420, grade: '0.39% Cu', status: 'exploration' as const, center: [93.2, 49.6] as [number, number], poly: [[93.0,49.3],[93.5,49.3],[93.5,49.9],[93.0,49.9],[93.0,49.3]] },
];

const maxReserve = Math.max(...reserves_raw.map(r => r.reserve_mt));
const minReserve = Math.min(...reserves_raw.map(r => r.reserve_mt));

export const mineralReserves: MineralReserve[] = reserves_raw.map(r => ({
  id: r.id,
  type: 'polygon' as const,
  coordinates: [r.poly],
  properties: {
    id: r.id,
    name: r.name,
    mineral: r.mineral,
    reserve_mt: r.reserve_mt,
    grade: r.grade,
    status: r.status,
    extrusion_height: Math.round(logScale(r.reserve_mt, minReserve, maxReserve, 5000, 90000)),
    center: r.center,
  },
}));
