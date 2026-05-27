import { useRef, useCallback } from 'react';
import { MapView, type MapViewHandle } from './components/MapView';
import { MapErrorBoundary } from './components/MapErrorBoundary';
import { LayerPanel } from './components/LayerPanel';
import { AIChatPanel } from './components/AIChatPanel';
import { StatusBar } from './components/StatusBar';
import { Legend } from './components/Legend';
import { FeaturePopup } from './components/FeaturePopup';
import { useMapStore } from './hooks/useMapStore';
import { parseCommand } from './services/aiCommandParser';
import type { LayerId, SelectedFeature } from './types';

export default function App() {
  const mapRef = useRef<MapViewHandle>(null);
  const store = useMapStore();

  const visibleCount = Object.values(store.layers).filter(l => l.visible).length;
  const totalCount = Object.keys(store.layers).length;

  const handleSendMessage = useCallback((text: string) => {
    store.addChatMessage('user', text);

    setTimeout(() => {
      const result = parseCommand(text);
      store.addChatMessage('assistant', result.response);

      if (result.type === 'fly' && result.target) {
        mapRef.current?.flyTo(result.target);
      } else if (result.type === 'reset' && result.target) {
        mapRef.current?.flyTo(result.target);
      } else if (result.type === 'layer_show' && result.layerId) {
        store.setLayerVisible(result.layerId, true);
      } else if (result.type === 'layer_hide' && result.layerId) {
        store.setLayerVisible(result.layerId, false);
      } else if (result.type === 'show_overlap') {
        const visible = result.visible ?? true;
        store.setShowOverlap(visible);
        store.setLayerVisible('overlap', visible);
        if (visible) {
          setTimeout(() => mapRef.current?.flyTo({ longitude: 103.84, latitude: 46.86, zoom: 5.5, pitch: 50, bearing: 0 }), 300);
        }
      }
    }, 400);
  }, [store]);

  const handleFeatureClick = useCallback((feature: SelectedFeature | null) => {
    store.setSelectedFeature(feature);
  }, [store]);

  const handleFeatureHover = useCallback((id: string | null) => {
    store.setHoveredFeatureId(id);
  }, [store]);

  const handleToggleOverlap = useCallback(() => {
    const next = !store.showOverlap;
    store.setShowOverlap(next);
    store.setLayerVisible('overlap', next);
  }, [store]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#040810]">
      <div className="absolute inset-0">
        <MapErrorBoundary>
          <MapView
            ref={mapRef}
            layers={store.layers}
            showOverlap={store.showOverlap}
            hoveredFeatureId={store.hoveredFeatureId}
            onFeatureClick={handleFeatureClick}
            onFeatureHover={handleFeatureHover}
          />
        </MapErrorBoundary>
      </div>

      <div className="absolute inset-0 pointer-events-none">
        <div className="pointer-events-auto">
          <StatusBar
            layerCount={totalCount}
            visibleLayerCount={visibleCount}
            showOverlap={store.showOverlap}
            onToggleOverlap={handleToggleOverlap}
          />
        </div>

        <div className="pointer-events-auto">
          <LayerPanel
            layers={store.layers}
            onVisibilityChange={(id: LayerId, visible: boolean) => store.setLayerVisible(id, visible)}
            onOpacityChange={(id: LayerId, opacity: number) => store.setLayerOpacity(id, opacity)}
          />
        </div>

        <div className="pointer-events-auto">
          <AIChatPanel
            messages={store.chatMessages}
            onSendMessage={handleSendMessage}
          />
        </div>

        <div className="pointer-events-auto">
          <Legend />
        </div>

        {store.selectedFeature && (
          <div className="pointer-events-auto">
            <FeaturePopup
              feature={store.selectedFeature}
              onClose={() => store.setSelectedFeature(null)}
            />
          </div>
        )}
      </div>

      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#040810]/60 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#040810]/40 to-transparent" />
        <div className="absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-[#040810]/30 to-transparent" />
        <div className="absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-[#040810]/30 to-transparent" />
      </div>
    </div>
  );
}
