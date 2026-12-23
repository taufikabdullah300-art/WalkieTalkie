import { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error) {
    console.error('Siaga Talkie ErrorBoundary:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#13171C] border border-[#252C35] rounded-3xl p-6 text-center space-y-4">
          <div className="h-12 w-12 rounded-2xl bg-red-500/20 text-red-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-white">Terjadi Kendala</h1>
          <p className="text-xs text-[#9BA5B4] leading-relaxed break-words">
            {this.state.message || 'Gagal memuat halaman. Silakan muat ulang aplikasi.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Muat Ulang Aplikasi</span>
          </button>
        </div>
      </div>
    );
  }
}
