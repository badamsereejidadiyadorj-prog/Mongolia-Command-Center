import { useState, useCallback } from 'react';
import type { LayerId, LayerConfig, MapViewState, ChatMessage, SelectedFeature } from '../types';
import { DEFAULT_LAYERS, INITIAL_VIEW_STATE } from '../lib/constants';
import { generateId } from '../lib/utils';

export interface MapStore {
  layers: Record<LayerId, LayerConfig>;
  viewState: MapViewState;
  selectedFeature: SelectedFeature | null;
  chatMessages: ChatMessage[];
  showOverlap: boolean;
  hoveredFeatureId: string | null;
  setLayerVisible: (id: LayerId, visible: boolean) => void;
  setLayerOpacity: (id: LayerId, opacity: number) => void;
  setViewState: (vs: MapViewState) => void;
  setSelectedFeature: (f: SelectedFeature | null) => void;
  addChatMessage: (role: 'user' | 'assistant', content: string) => void;
  setShowOverlap: (show: boolean) => void;
  setHoveredFeatureId: (id: string | null) => void;
  toggleAllLayers: (visible: boolean) => void;
}

export function useMapStore(): MapStore {
  const [layers, setLayers] = useState<Record<LayerId, LayerConfig>>(
    DEFAULT_LAYERS as Record<LayerId, LayerConfig>
  );
  const [viewState, setViewState] = useState<MapViewState>(INITIAL_VIEW_STATE);
  const [selectedFeature, setSelectedFeature] = useState<SelectedFeature | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: generateId(),
      role: 'assistant',
      content: 'Монголын газарзүйн мэдээллийн системд тавтай морил. Би таны GIS туслах AI. Командаа Монголоор өгнө үү.\n\nЖишээ: "Өмнөговь руу оч", "Лиценз харуул", "Давхцал харуул"',
      timestamp: new Date(),
    },
  ]);
  const [showOverlap, setShowOverlap] = useState(false);
  const [hoveredFeatureId, setHoveredFeatureId] = useState<string | null>(null);

  const setLayerVisible = useCallback((id: LayerId, visible: boolean) => {
    setLayers(prev => ({
      ...prev,
      [id]: { ...prev[id], visible },
    }));
  }, []);

  const setLayerOpacity = useCallback((id: LayerId, opacity: number) => {
    setLayers(prev => ({
      ...prev,
      [id]: { ...prev[id], opacity },
    }));
  }, []);

  const addChatMessage = useCallback((role: 'user' | 'assistant', content: string) => {
    setChatMessages(prev => [
      ...prev,
      { id: generateId(), role, content, timestamp: new Date() },
    ]);
  }, []);

  const toggleAllLayers = useCallback((visible: boolean) => {
    setLayers(prev => {
      const next = { ...prev };
      for (const id in next) {
        next[id as LayerId] = { ...next[id as LayerId], visible };
      }
      return next;
    });
  }, []);

  return {
    layers,
    viewState,
    selectedFeature,
    chatMessages,
    showOverlap,
    hoveredFeatureId,
    setLayerVisible,
    setLayerOpacity,
    setViewState,
    setSelectedFeature,
    addChatMessage,
    setShowOverlap,
    setHoveredFeatureId,
    toggleAllLayers,
  };
}
