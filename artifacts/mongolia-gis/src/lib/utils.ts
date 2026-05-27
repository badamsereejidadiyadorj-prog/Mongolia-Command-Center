import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { MONGOLIA_BOUNDS } from './constants';
import type { MapViewState } from '../types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function clampViewState(viewState: MapViewState): MapViewState {
  const { west, east, south, north } = MONGOLIA_BOUNDS;
  return {
    ...viewState,
    longitude: Math.max(west, Math.min(east, viewState.longitude)),
    latitude: Math.max(south, Math.min(north, viewState.latitude)),
    zoom: Math.max(4, Math.min(14, viewState.zoom)),
  };
}

export function logScale(value: number, min: number, max: number, outMin: number, outMax: number): number {
  if (value <= 0) return outMin;
  const logMin = Math.log(min + 1);
  const logMax = Math.log(max + 1);
  const logVal = Math.log(value + 1);
  return outMin + ((logVal - logMin) / (logMax - logMin)) * (outMax - outMin);
}

export function hexToRgb(hex: string): [number, number, number] {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
    : [255, 255, 255];
}

export function generateId(): string {
  return Math.random().toString(36).substr(2, 9);
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

export function debounce<T extends (...args: unknown[]) => unknown>(fn: T, delay: number): T {
  let timer: ReturnType<typeof setTimeout>;
  return ((...args: unknown[]) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  }) as T;
}

export function getRiskColor(level: string): [number, number, number, number] {
  switch (level) {
    case 'critical': return [255, 0, 0, 200];
    case 'high': return [255, 80, 0, 180];
    case 'medium': return [255, 160, 0, 160];
    case 'low': return [255, 220, 0, 120];
    default: return [255, 50, 50, 150];
  }
}
