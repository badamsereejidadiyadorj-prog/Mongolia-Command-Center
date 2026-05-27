import { useState } from 'react';
import type { LayerConfig, LayerId } from '../types';
import { cn } from '../lib/utils';

interface LayerPanelProps {
  layers: Record<LayerId, LayerConfig>;
  onVisibilityChange: (id: LayerId, visible: boolean) => void;
  onOpacityChange: (id: LayerId, opacity: number) => void;
}

const LAYER_ICONS: Record<LayerId, string> = {
  miningLicenses: '⬡',
  protectedAreas: '◈',
  watersheds: '≋',
  companies: '◉',
  aimagBorders: '▭',
  riskZones: '⚠',
  mineralReserves: '◆',
  overlap: '✦',
};

export function LayerPanel({ layers, onVisibilityChange, onOpacityChange }: LayerPanelProps) {
  const [expanded, setExpanded] = useState<LayerId | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  if (collapsed) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        className="absolute left-4 top-20 z-20 gis-panel p-3 rounded-xl cursor-pointer hover:border-cyan-400/60 transition-all"
        aria-label="Open layers panel"
      >
        <span className="text-cyan-400 text-lg">⊞</span>
      </button>
    );
  }

  return (
    <div className="absolute left-4 top-16 z-20 w-72 gis-panel rounded-2xl overflow-hidden flex flex-col max-h-[calc(100vh-88px)]">
      <div className="flex items-center justify-between px-4 py-3 border-b border-cyan-500/20">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          <span className="text-xs font-bold tracking-widest text-cyan-300 uppercase">Давхаргууд</span>
        </div>
        <button
          onClick={() => setCollapsed(true)}
          className="text-slate-500 hover:text-cyan-400 transition-colors text-xs"
          aria-label="Collapse panel"
        >
          ◀
        </button>
      </div>

      <div className="overflow-y-auto flex-1 scrollbar-thin">
        {(Object.values(layers) as LayerConfig[]).map(layer => (
          <div key={layer.id} className="border-b border-white/5 last:border-0">
            <div
              className={cn(
                'flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-white/5 transition-colors group',
                expanded === layer.id && 'bg-white/5',
              )}
              onClick={() => setExpanded(expanded === layer.id ? null : layer.id as LayerId)}
            >
              <span
                className="text-base transition-all duration-300"
                style={{ color: layer.visible ? layer.color : '#4a5568' }}
              >
                {LAYER_ICONS[layer.id as LayerId]}
              </span>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={cn(
                    'text-xs font-medium truncate transition-colors',
                    layer.visible ? 'text-slate-200' : 'text-slate-500',
                  )}>
                    {layer.label}
                  </span>
                  {layer.visible && (
                    <span
                      className="w-1.5 h-1.5 rounded-full flex-shrink-0 animate-pulse"
                      style={{ backgroundColor: layer.color }}
                    />
                  )}
                </div>
              </div>

              <button
                onClick={(e) => { e.stopPropagation(); onVisibilityChange(layer.id as LayerId, !layer.visible); }}
                className={cn(
                  'w-9 h-5 rounded-full relative transition-all duration-300 flex-shrink-0',
                  layer.visible ? 'bg-cyan-500/80' : 'bg-slate-700',
                )}
                aria-label={layer.visible ? 'Hide layer' : 'Show layer'}
              >
                <span
                  className={cn(
                    'absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all duration-300',
                    layer.visible ? 'left-4' : 'left-0.5',
                  )}
                />
              </button>
            </div>

            {expanded === layer.id && (
              <div className="px-4 pb-3 bg-black/20">
                <p className="text-xs text-slate-500 mb-2">{layer.description}</p>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 w-14">Харагдац</span>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={layer.opacity}
                    onChange={(e) => onOpacityChange(layer.id as LayerId, Number(e.target.value))}
                    className="flex-1 h-1 gis-slider"
                    style={{ accentColor: layer.color }}
                  />
                  <span className="text-xs text-slate-400 w-8 text-right">
                    {Math.round(layer.opacity * 100)}%
                  </span>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="px-4 py-2 border-t border-white/5 flex gap-2">
        <button
          onClick={() => Object.keys(layers).forEach(id => onVisibilityChange(id as LayerId, true))}
          className="flex-1 text-xs py-1.5 rounded-lg bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20 transition-all border border-cyan-500/20"
        >
          Бүгд харуул
        </button>
        <button
          onClick={() => Object.keys(layers).forEach(id => onVisibilityChange(id as LayerId, false))}
          className="flex-1 text-xs py-1.5 rounded-lg bg-slate-700/50 text-slate-400 hover:bg-slate-600/50 transition-all border border-slate-600/20"
        >
          Бүгд нуух
        </button>
      </div>
    </div>
  );
}
