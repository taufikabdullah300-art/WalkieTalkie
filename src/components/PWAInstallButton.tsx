import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Sembunyikan jika sudah berjalan sebagai aplikasi terinstal (standalone)
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'full'
            ? 'w-full h-12 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer'
            : 'min-h-[42px] px-3.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>
          {isInstallable
            ? 'Instal di HP'
            : isIOS
              ? 'Instal di iPhone'
              : isAndroid
                ? 'Pasang di Android'
                : 'Instal Aplikasi'}
        </span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#13171C] border border-[#2A333E] rounded-3xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="h-11 w-11 rounded-2xl bg-emerald-600/20 text-emerald-400 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan instalasi"
                className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-[#1A2027] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <h3 className="text-lg font-bold text-white">
                {isIOS ? 'Pasang Siaga Talkie di iPhone / iPad' : 'Pasang Siaga Talkie di Android'}
              </h3>
              <p className="mt-1 text-xs text-[#9BA5B4]">
                Aplikasi akan tampil layar penuh di layar utama HP dengan ikon Siaga Talkie.
              </p>
            </div>

            {isIOS ? (
              <ol className="text-sm text-[#CBD5E1] space-y-2.5 bg-[#0B0D10] border border-[#252C35] rounded-2xl p-4 list-decimal list-inside">
                <li>Buka aplikasi ini menggunakan browser <strong>Safari</strong>.</li>
                <li>Ketuk tombol <strong>Bagikan (Share)</strong> di bilah bawah.</li>
                <li>Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
                <li>Ketuk <strong>Tambah</strong> di pojok kanan atas.</li>
              </ol>
            ) : (
              <div className="space-y-3">
                <ol className="text-sm text-[#CBD5E1] space-y-2.5 bg-[#0B0D10] border border-[#252C35] rounded-2xl p-4 list-decimal list-inside">
                  <li>Buka link aplikasi ini di <strong>Google Chrome</strong> Android.</li>
                  <li>Ketuk ikon menu titik tiga (<strong>⋮</strong>) di pojok kanan atas.</li>
                  <li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.</li>
                  <li>Ketuk <strong>Instal</strong> untuk membuat ikon aplikasi.</li>
                </ol>
                <p className="text-xs text-[#9BA5B4] leading-relaxed">
                  Butuh file <span className="font-mono text-emerald-400">.apk</span>? Panduan lengkap build APK via <strong>PWABuilder</strong> atau <strong>Capacitor + Android Studio</strong> tersedia di menu <strong>Pengaturan</strong>.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
