import { Component, type ReactNode } from 'react';

interface Props { children: ReactNode }
interface State { failed: boolean; message: string }

export class MapErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { failed: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { failed: true, message: error?.message ?? 'Unknown error' };
  }

  override render() {
    if (this.state.failed) {
      return (
        <div className="absolute inset-0 bg-[#040810] flex items-center justify-center">
          <div className="gis-panel rounded-2xl p-8 max-w-md text-center mx-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-700/20 border border-cyan-500/30 flex items-center justify-center mx-auto mb-5">
              <span className="text-3xl">🗺</span>
            </div>
            <div className="text-cyan-300 font-bold text-lg mb-2">Монгол GIS Платформ</div>
            <p className="text-slate-400 text-sm mb-5">
              Газрын зургийг ажиллуулахын тулд <span className="text-cyan-400 font-semibold">WebGL</span> дэмжигдсэн хөтчөөр нээнэ үү.
            </p>
            <p className="text-[10px] text-slate-600 font-mono">
              {this.state.message.slice(0, 120)}
            </p>
            <div className="mt-6 grid grid-cols-3 gap-3">
              {[['12','Лиценз','#dc3232'],['8','Хамгаалал','#32c864'],['15','Компани','#ff8c00']].map(([v,l,c]) => (
                <div key={l} className="bg-white/5 rounded-xl p-3 border border-white/10">
                  <div className="text-xl font-bold font-mono" style={{color:c}}>{v}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{l}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
