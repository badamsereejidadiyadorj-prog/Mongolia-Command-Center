import { useState } from 'react';

const LEGEND_ITEMS = [
  { color: '#dc3232', label: 'Уул уурхайн лиценз', shape: 'square' },
  { color: '#32c864', label: 'Тусгай хамгаалалттай бүс', shape: 'square' },
  { color: '#3264dc', label: 'Усны ай сав', shape: 'square' },
  { color: '#ff8c00', label: 'Компани / Объект', shape: 'circle' },
  { color: '#7882a0', label: 'Аймгийн хил', shape: 'line' },
  { color: '#ff3232', label: 'Эрсдэлийн бүс', shape: 'square' },
  { color: '#ffc832', label: 'Ордын нөөц (3D)', shape: 'tower' },
  { color: '#ff00c8', label: 'Давхцалын бүс', shape: 'glow' },
];

export function Legend() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="absolute bottom-6 left-4 z-20 gis-panel rounded-xl overflow-hidden">
      <button
        className="flex items-center gap-2 px-3 py-2 w-full border-b border-white/5 hover:bg-white/5 transition-colors"
        onClick={() => setCollapsed(!collapsed)}
      >
        <span className="text-[10px] font-bold tracking-widest text-slate-400 uppercase flex-1 text-left">Тайлбар</span>
        <span className="text-slate-600 text-xs">{collapsed ? '▲' : '▼'}</span>
      </button>

      {!collapsed && (
        <div className="p-3 space-y-1.5">
          {LEGEND_ITEMS.map(item => (
            <div key={item.label} className="flex items-center gap-2">
              <LegendShape color={item.color} shape={item.shape} />
              <span className="text-[10px] text-slate-400">{item.label}</span>
            </div>
          ))}
          <div className="mt-2 pt-2 border-t border-white/5">
            <div className="text-[9px] text-slate-600 space-y-1">
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-1.5 bg-gradient-to-r from-yellow-600 to-yellow-400 rounded" />
                <span>Том нөөц = өндөр баганы харагдац</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-1.5 bg-gradient-to-r from-pink-800 to-pink-400 rounded" />
                <span>Давхцал = тусгай анхааруулга</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LegendShape({ color, shape }: { color: string; shape: string }) {
  if (shape === 'circle') {
    return (
      <div
        className="w-3 h-3 rounded-full flex-shrink-0"
        style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}80` }}
      />
    );
  }
  if (shape === 'line') {
    return (
      <div className="w-4 h-0.5 flex-shrink-0 rounded" style={{ backgroundColor: color }} />
    );
  }
  if (shape === 'tower') {
    return (
      <div className="flex flex-col items-center gap-0 flex-shrink-0 w-3">
        <div className="w-1 h-2 rounded-t" style={{ backgroundColor: color, boxShadow: `0 0 4px ${color}` }} />
        <div className="w-3 h-1 rounded" style={{ backgroundColor: color + '80' }} />
      </div>
    );
  }
  if (shape === 'glow') {
    return (
      <div
        className="w-3 h-3 rounded-sm flex-shrink-0 animate-pulse"
        style={{ backgroundColor: color + '60', border: `1px solid ${color}`, boxShadow: `0 0 6px ${color}` }}
      />
    );
  }
  return (
    <div
      className="w-3 h-3 rounded-sm flex-shrink-0"
      style={{ backgroundColor: color + '80', border: `1px solid ${color}` }}
    />
  );
}
