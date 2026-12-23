import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'danger';
  text: string;
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  if (!toast) return null;

  const palette = {
    success: 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100',
    info: 'bg-[#1A2027]/95 border-[#323D4A] text-[#F3F6F9]',
    warning: 'bg-amber-950/95 border-amber-500/40 text-amber-100',
    danger: 'bg-red-950/95 border-red-500/50 text-red-100',
  }[toast.type];

  const Icon =
    toast.type === 'success'
      ? CheckCircle2
      : toast.type === 'warning' || toast.type === 'danger'
        ? AlertTriangle
        : Info;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,460px)] pointer-events-auto">
      <div
        role="status"
        className={`flex items-center gap-3 px-4 py-3 rounded-2xl border shadow-2xl backdrop-blur-md ${palette}`}
      >
        <Icon className="w-5 h-5 shrink-0" />
        <p className="text-sm font-medium leading-snug flex-1">{toast.text}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup notifikasi"
          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
