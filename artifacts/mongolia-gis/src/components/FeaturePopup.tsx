import type { SelectedFeature } from '../types';
import { formatNumber } from '../lib/utils';

const LAYER_TITLES: Record<string, string> = {
  miningLicenses: 'Уул уурхайн лиценз',
  protectedAreas: 'Тусгай хамгаалалттай бүс',
  watersheds: 'Усны ай сав',
  companies: 'Компани / Объект',
  aimagBorders: 'Аймаг',
  riskZones: 'Эрсдэлийн бүс',
  mineralReserves: 'Ордын нөөц',
  overlap: 'Давхцалын бүс',
};

interface FeaturePopupProps {
  feature: SelectedFeature;
  onClose: () => void;
}

export function FeaturePopup({ feature, onClose }: FeaturePopupProps) {
  const { layerId, screenX, screenY } = feature;
  const props = (feature.feature as {properties?: Record<string, unknown>}).properties ?? {};

  const popupX = Math.min(screenX + 12, window.innerWidth - 280);
  const popupY = Math.min(screenY - 20, window.innerHeight - 300);

  return (
    <div
      className="absolute z-40 w-64 gis-panel rounded-xl overflow-hidden shadow-2xl"
      style={{ left: popupX, top: popupY, pointerEvents: 'auto' }}
    >
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/5 bg-white/5">
        <div>
          <div className="text-[9px] text-slate-500 uppercase tracking-widest">{LAYER_TITLES[layerId] ?? layerId}</div>
          <div className="text-sm font-semibold text-slate-100">{String(props.name ?? '')}</div>
        </div>
        <button
          onClick={onClose}
          className="text-slate-500 hover:text-slate-300 transition-colors text-xs w-5 h-5 flex items-center justify-center rounded hover:bg-white/10"
          aria-label="Close popup"
        >
          ✕
        </button>
      </div>

      <div className="p-4 space-y-2">
        {layerId === 'miningLicenses' && (
          <>
            <Row label="Компани" value={String(props.company ?? '')} />
            <Row label="Ашигт малтмал" value={String(props.mineral ?? '')} />
            <Row label="Талбай" value={`${formatNumber(Number(props.area_km2 ?? 0))} км²`} />
            <Row label="Олгосон" value={String(props.granted ?? '')} />
            <Row label="Дуусах" value={String(props.expires ?? '')} />
            <StatusBadge status={String(props.status ?? '')} />
          </>
        )}
        {layerId === 'mineralReserves' && (
          <>
            <Row label="Ашигт малтмал" value={String(props.mineral ?? '')} />
            <Row label="Нөөц" value={`${formatNumber(Number(props.reserve_mt ?? 0))} сая тонн`} />
            <Row label="Хэмжүүр" value={String(props.grade ?? '')} />
            <Row label="Нөөцийн зэрэг" value={String(props.status ?? '')} />
          </>
        )}
        {layerId === 'protectedAreas' && (
          <>
            <Row label="Ангилал" value={formatCategory(String(props.category ?? ''))} />
            <Row label="Талбай" value={`${formatNumber(Number(props.area_km2 ?? 0))} км²`} />
            <Row label="Байгуулсан" value={String(props.established ?? '')} />
          </>
        )}
        {layerId === 'watersheds' && (
          <>
            <Row label="Гол" value={String(props.river ?? '')} />
            <Row label="Талбай" value={`${formatNumber(Number(props.area_km2 ?? 0))} км²`} />
            <Row label="Урсац" value={`${Number(props.flow_rate ?? 0).toFixed(1)} м³/с`} />
          </>
        )}
        {layerId === 'companies' && (
          <>
            <Row label="Төрөл" value={formatCompanyType(String(props.type ?? ''))} />
            <Row label="Ажилчид" value={`${formatNumber(Number(props.employees ?? 0))} хүн`} />
            <Row label="Лицензийн тоо" value={String(props.license_count ?? '')} />
          </>
        )}
        {layerId === 'aimagBorders' && (
          <>
            <Row label="Монгол нэр" value={String(props.name_mn ?? '')} />
            <Row label="Хүн ам" value={`${formatNumber(Number(props.population ?? 0))} хүн`} />
            <Row label="Талбай" value={`${formatNumber(Number(props.area_km2 ?? 0))} км²`} />
            <Row label="Төв" value={String(props.capital ?? '')} />
          </>
        )}
        {layerId === 'riskZones' && (
          <>
            <Row label="Эрсдэлийн төрөл" value={formatRiskType(String(props.type ?? ''))} />
            <Row label="Эрсдэлийн түвшин" value={formatRiskLevel(String(props.risk_level ?? ''))} />
            <Row label="Нөлөөлсөн талбай" value={`${formatNumber(Number(props.affected_area_km2 ?? 0))} км²`} />
          </>
        )}
        {layerId === 'overlap' && (
          <>
            <Row label="Давхцлын төрөл" value={formatOverlapType(String(props.type ?? ''))} />
            <Row label="Ноцтой байдал" value={formatRiskLevel(String(props.severity ?? ''))} />
          </>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-start gap-2">
      <span className="text-[10px] text-slate-500 flex-shrink-0">{label}</span>
      <span className="text-xs text-slate-300 text-right">{value}</span>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string }> = {
    active: { label: 'Идэвхтэй', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
    suspended: { label: 'Түдгэлзсэн', color: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' },
    expired: { label: 'Хугацаа дууссан', color: 'bg-red-500/20 text-red-400 border-red-500/30' },
  };
  const s = map[status] ?? { label: status, color: 'bg-slate-700 text-slate-400 border-slate-600' };
  return (
    <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] border ${s.color}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {s.label}
    </div>
  );
}

function formatCategory(cat: string) {
  const map: Record<string, string> = { national_park: 'Үндэсний цэцэрлэгт хүрээлэн', nature_reserve: 'Дархан цаазат газар', buffer_zone: 'Буфер бүс' };
  return map[cat] ?? cat;
}

function formatCompanyType(t: string) {
  const map: Record<string, string> = { mining: 'Уул уурхай', exploration: 'Хайгуул', processing: 'Боловсруулалт', office: 'Оффис' };
  return map[t] ?? t;
}

function formatRiskType(t: string) {
  const map: Record<string, string> = { flood: 'Үер', landslide: 'Нуралт', desertification: 'Цөлжилт', pollution: 'Бохирдол' };
  return map[t] ?? t;
}

function formatRiskLevel(l: string) {
  const map: Record<string, string> = { critical: 'Маш өндөр', high: 'Өндөр', medium: 'Дунд', low: 'Бага' };
  return map[l] ?? l;
}

function formatOverlapType(t: string) {
  const map: Record<string, string> = { mining_protected: 'Уурхай + Хамгаалал', mining_watershed: 'Уурхай + Усны ай сав', risk_intersection: 'Эрсдэлийн огтлолц' };
  return map[t] ?? t;
}
