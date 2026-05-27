import { useEffect, useState } from 'react';

interface StatusBarProps {
  layerCount: number;
  visibleLayerCount: number;
  showOverlap: boolean;
  onToggleOverlap: () => void;
}

export function StatusBar({ layerCount, visibleLayerCount, showOverlap, onToggleOverlap }: StatusBarProps) {
  const [time, setTime] = useState(new Date());
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    const t = setInterval(() => {
      setTime(new Date());
      setPulse(p => !p);
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const timeStr = time.toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dateStr = time.toLocaleDateString('mn-MN', { year: 'numeric', month: 'short', day: 'numeric' });

  return (
    <div className="absolute top-0 left-0 right-0 z-30 gis-topbar h-14 flex items-center px-5 gap-4">
      <div className="flex items-center gap-3 flex-shrink-0">
        <div className="relative">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-700 flex items-center justify-center shadow-lg shadow-cyan-500/30">
            <span className="text-white text-xs font-black">MN</span>
          </div>
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/80" />
        </div>
        <div>
          <div className="text-xs font-black tracking-widest text-cyan-300 uppercase leading-none">Монгол GIS</div>
          <div className="text-[9px] text-slate-500 tracking-wider uppercase">Intelligence Platform</div>
        </div>
      </div>

      <div className="w-px h-6 bg-white/10 flex-shrink-0" />

      <div className="flex items-center gap-4 flex-1 overflow-x-auto scrollbar-none">
        <Stat label="Давхарга" value={`${visibleLayerCount}/${layerCount}`} color="cyan" />
        <Stat label="Лиценз" value="12" color="red" />
        <Stat label="Хамгаалал" value="8" color="green" />
        <Stat label="Компани" value="15" color="orange" />
        <Stat label="Нөөц" value="12" color="gold" />

        <button
          onClick={onToggleOverlap}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border flex-shrink-0 ${
            showOverlap
              ? 'bg-pink-500/20 text-pink-300 border-pink-500/40 shadow-sm shadow-pink-500/20'
              : 'bg-white/5 text-slate-500 border-white/10 hover:text-slate-300 hover:border-white/20'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${showOverlap ? 'bg-pink-400 animate-pulse' : 'bg-slate-600'}`} />
          Давхцал
        </button>
      </div>

      <div className="flex items-center gap-3 flex-shrink-0 ml-auto">
        <div className="flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full ${pulse ? 'bg-emerald-400' : 'bg-emerald-600'} transition-colors`} />
          <span className="text-[10px] text-emerald-400 font-mono">LIVE</span>
        </div>
        <div className="text-right">
          <div className="text-xs font-mono text-slate-300">{timeStr}</div>
          <div className="text-[9px] text-slate-600">{dateStr}</div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  const colors: Record<string, string> = {
    cyan: 'text-cyan-400',
    red: 'text-red-400',
    green: 'text-emerald-400',
    orange: 'text-orange-400',
    gold: 'text-yellow-400',
    pink: 'text-pink-400',
  };
  return (
    <div className="flex flex-col items-center flex-shrink-0">
      <span className={`text-sm font-bold font-mono ${colors[color] ?? 'text-slate-300'}`}>{value}</span>
      <span className="text-[9px] text-slate-600 uppercase tracking-wider leading-none">{label}</span>
    </div>
  );
}
