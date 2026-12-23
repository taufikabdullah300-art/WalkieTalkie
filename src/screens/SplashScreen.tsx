import { useEffect, useState } from 'react';
import { Radio, ShieldCheck, ArrowRight } from 'lucide-react';
import { ASSET_IMAGES } from '../data/demoSeed';

interface SplashScreenProps {
  hasSession: boolean;
  onFinish: () => void;
}

export function SplashScreen({ hasSession, onFinish }: SplashScreenProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      onFinish();
    }, 1700);
    return () => window.clearTimeout(t);
  }, [onFinish]);

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] flex flex-col items-center justify-center px-6 py-12 relative overflow-hidden">
      <div className="w-full max-w-md flex flex-col items-center text-center">
        {!logoFailed ? (
          <img
            src={ASSET_IMAGES.logo}
            alt="Logo Siaga Talkie"
            referrerPolicy="no-referrer"
            onError={() => setLogoFailed(true)}
            className="w-28 h-28 rounded-3xl object-cover ring-1 ring-white/10 shadow-2xl mb-7"
          />
        ) : (
          <div className="w-28 h-28 rounded-3xl bg-[#13171C] ring-1 ring-emerald-500/30 flex items-center justify-center mb-7">
            <Radio className="w-12 h-12 text-emerald-400" />
          </div>
        )}

        <h1 className="text-4xl font-bold tracking-tight text-white text-balance">
          Siaga Talkie
        </h1>
        <p className="mt-3 text-base text-[#9BA5B4] leading-relaxed max-w-xs">
          Komunikasi suara cepat dan peringatan darurat untuk keamanan lingkungan Anda.
        </p>

        <div className="mt-8 flex items-center justify-center gap-2 text-xs text-[#7D8898]">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Mode Demo Lokal</span>
          <span aria-hidden="true">·</span>
          <span>Siap Terhubung Firebase</span>
        </div>

        <button
          type="button"
          onClick={onFinish}
          className="mt-10 h-12 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-semibold text-sm inline-flex items-center gap-2 transition-all cursor-pointer"
        >
          <span>{hasSession ? 'Lanjut ke Beranda' : 'Mulai Sekarang'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
