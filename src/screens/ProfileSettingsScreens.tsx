import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Bell,
  Camera,
  Check,
  Code2,
  Copy,
  LogOut,
  RotateCcw,
  Save,
  ShieldAlert,
  Smartphone,
  Vibrate,
  Volume2,
} from 'lucide-react';
import type { AppSettings, User, UserRole } from '../types/models';
import { isValidIndonesianPhone, normalizeIndonesianPhone } from '../utils/validators';
import {
  FIRESTORE_RULES_TEMPLATE,
  KOTLIN_FOREGROUND_SERVICE_SNIPPET,
} from '../services/firebaseConfig';
import { playAlertSound, playEndBeep, playStartBeep, triggerVibration } from '../utils/audioEngine';
import { Avatar } from '../components/Avatar';
import { PWAInstallButton } from '../components/PWAInstallButton';

const USER_ROLES: UserRole[] = ['Warga', 'Satpam', 'Ketua RT', 'Admin', 'Lainnya'];

interface ProfileScreenProps {
  user: User;
  onBack: () => void;
  onSaveProfile: (updates: Partial<User>) => void;
  onLogout: () => void;
}

export function ProfileScreen({ user, onBack, onSaveProfile, onLogout }: ProfileScreenProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [callsign, setCallsign] = useState(user.callsign);
  const [whatsapp, setWhatsapp] = useState(user.whatsapp);
  const [address, setAddress] = useState(user.address);
  const [area, setArea] = useState(user.area);
  const [role, setRole] = useState<UserRole>(user.role);
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(user.photoUrl);
  const [error, setError] = useState('');

  const handlePhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Ukuran foto profil maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim() || !callsign.trim() || !whatsapp.trim() || !address.trim() || !area.trim()) {
      setError('Semua kolom wajib harus diisi.');
      return;
    }
    if (!isValidIndonesianPhone(whatsapp)) {
      setError('Nomor HP WhatsApp harus format Indonesia yang valid.');
      return;
    }
    onSaveProfile({
      fullName: fullName.trim(),
      callsign: callsign.trim().toUpperCase(),
      whatsapp: normalizeIndonesianPhone(whatsapp),
      address: address.trim(),
      area: area.trim(),
      role,
      photoUrl,
    });
  };

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] pb-12">
      <header className="sticky top-0 z-30 bg-[#0B0D10]/95 backdrop-blur-md border-b border-[#1E252D] pt-safe">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Kembali"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#1A2027] cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-white">Profil Saya</h1>
              <p className="text-xs text-[#9BA5B4]">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[42px] px-4 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        <form
          onSubmit={handleSubmit}
          className="bg-[#13171C] border border-[#252C35] rounded-3xl p-5 sm:p-7 space-y-5"
        >
          <div className="flex items-center gap-4 pb-5 border-b border-[#252C35]">
            <Avatar name={fullName || user.fullName} src={photoUrl} size="xl" />
            <div>
              <h2 className="text-lg font-bold text-white">{fullName || user.fullName}</h2>
              <p className="text-xs font-mono text-emerald-400">{callsign || user.callsign}</p>
              <label className="mt-3 inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl bg-[#1A2027] hover:bg-[#222A33] text-xs font-semibold text-white cursor-pointer">
                <Camera className="w-4 h-4 text-emerald-400" />
                <span>Ubah Foto Profil</span>
                <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Nama Lengkap
              </label>
              <input
                id="prof-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white focus:outline-none focus:border-emerald-500 text-base"
              />
            </div>
            <div>
              <label htmlFor="prof-call" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Callsign
              </label>
              <input
                id="prof-call"
                type="text"
                value={callsign}
                onChange={(e) => setCallsign(e.target.value.toUpperCase())}
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white font-mono text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prof-wa" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
              Nomor HP WhatsApp
            </label>
            <input
              id="prof-wa"
              type="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white font-mono text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-addr" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Alamat / Blok Rumah
              </label>
              <input
                id="prof-addr"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white focus:outline-none focus:border-emerald-500 text-base"
              />
            </div>
            <div>
              <label htmlFor="prof-area" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                RT/RW atau Wilayah
              </label>
              <input
                id="prof-area"
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white focus:outline-none focus:border-emerald-500 text-base"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-[#CBD5E1] mb-2">Peran di Lingkungan</span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {USER_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`min-h-[42px] px-2 rounded-xl text-sm font-medium border cursor-pointer ${
                    role === r
                      ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                      : 'bg-[#0B0D10] border-[#2A333E] text-[#9BA5B4] hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-sm flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full h-13 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Save className="w-5 h-5" />
            <span>Simpan Perubahan</span>
          </button>
        </form>
      </main>
    </div>
  );
}

interface SettingsScreenProps {
  settings: AppSettings;
  onBack: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onResetDemoData: () => void;
  onCopyText: (text: string, label: string) => void;
}

export function SettingsScreen({
  settings,
  onBack,
  onUpdateSettings,
  onResetDemoData,
  onCopyText,
}: SettingsScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [activeDocTab, setActiveDocTab] = useState<'rules' | 'kotlin'>('rules');
  const [copiedDoc, setCopiedDoc] = useState(false);

  const toggle = (key: 'beepEnabled' | 'vibrateEnabled' | 'backgroundAudioEnabled') => {
    onUpdateSettings({ ...settings, [key]: !settings[key] });
  };

  const docText =
    activeDocTab === 'rules' ? FIRESTORE_RULES_TEMPLATE : KOTLIN_FOREGROUND_SERVICE_SNIPPET;

  const handleCopyDoc = () => {
    onCopyText(docText, 'Kode referensi disalin');
    setCopiedDoc(true);
    window.setTimeout(() => setCopiedDoc(false), 1800);
  };

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] pb-12">
      <header className="sticky top-0 z-30 bg-[#0B0D10]/95 backdrop-blur-md border-b border-[#1E252D] pt-safe">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#1A2027] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-white">Pengaturan</h1>
            <p className="text-xs text-[#9BA5B4]">Audio, getar, background, dan koneksi Firebase</p>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Audio & Alert Preferences */}
        <section className="bg-[#13171C] border border-[#252C35] rounded-3xl p-5 sm:p-6 divide-y divide-[#222A33]">
          <div className="pb-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Volume2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-base font-semibold text-white">Suara Beep Walkie Talkie</p>
                <p className="text-xs text-[#9BA5B4]">
                  Bunyi beep pendek saat mulai dan selesai bicara.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.beepEnabled}
              onClick={() => toggle('beepEnabled')}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                settings.beepEnabled
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#1A2027] text-[#9BA5B4] border border-[#2A333E]'
              }`}
            >
              {settings.beepEnabled ? 'AKTIF' : 'NONAKTIF'}
            </button>
          </div>

          <div className="py-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Vibrate className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-base font-semibold text-white">Getar Saat PTT & Alert</p>
                <p className="text-xs text-[#9BA5B4]">
                  Memberi getaran pada perangkat saat menekan bicara atau menerima alert.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.vibrateEnabled}
              onClick={() => toggle('vibrateEnabled')}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                settings.vibrateEnabled
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#1A2027] text-[#9BA5B4] border border-[#2A333E]'
              }`}
            >
              {settings.vibrateEnabled ? 'AKTIF' : 'NONAKTIF'}
            </button>
          </div>

          <div className="py-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Bell className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-base font-semibold text-white">Terima Suara di Background</p>
                <p className="text-xs text-[#9BA5B4]">
                  Menjalankan notifikasi layanan aktif agar siaran suara tetap terdengar.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.backgroundAudioEnabled}
              onClick={() => toggle('backgroundAudioEnabled')}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                settings.backgroundAudioEnabled
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#1A2027] text-[#9BA5B4] border border-[#2A333E]'
              }`}
            >
              {settings.backgroundAudioEnabled ? 'AKTIF' : 'NONAKTIF'}
            </button>
          </div>

          <div className="pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="vol-slider" className="text-base font-semibold text-white">
                Volume Speaker
              </label>
              <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                {settings.speakerVolume}%
              </span>
            </div>
            <input
              id="vol-slider"
              type="range"
              min={0}
              max={100}
              value={settings.speakerVolume}
              onChange={(e) =>
                onUpdateSettings({ ...settings, speakerVolume: Number(e.target.value) })
              }
              className="w-full accent-emerald-500 h-2 rounded-lg cursor-pointer"
            />
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  playStartBeep(settings.beepEnabled, settings.speakerVolume);
                  window.setTimeout(
                    () => playEndBeep(settings.beepEnabled, settings.speakerVolume),
                    240
                  );
                  triggerVibration(60, settings.vibrateEnabled);
                }}
                className="min-h-[40px] px-4 rounded-xl bg-[#1A2027] hover:bg-[#222A33] text-xs font-semibold text-white cursor-pointer"
              >
                Tes Bunyi Beep
              </button>
              <button
                type="button"
                onClick={() => {
                  playAlertSound('MERAH', settings.speakerVolume);
                  triggerVibration([150, 80, 150, 80, 220], settings.vibrateEnabled);
                }}
                className="min-h-[40px] px-4 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-xs font-semibold text-red-200 cursor-pointer"
              >
                Tes Sirine Alert Merah
              </button>
            </div>
          </div>
        </section>

        {/* Android Install & APK Build Card */}
        <section className="bg-[#13171C] border border-[#252C35] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Smartphone className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-white">Pasang di Android & Build APK</h2>
              <p className="text-xs text-[#9BA5B4] mt-0.5 leading-relaxed">
                Aplikasi ini sudah siap dipasang langsung sebagai aplikasi layar penuh di Android (PWA), atau dibungkus menjadi file <span className="font-mono text-emerald-400">.apk</span> melalui PWABuilder / Capacitor.
              </p>
            </div>
          </div>

          <PWAInstallButton variant="full" />

          <div className="bg-[#0B0D10] border border-[#252C35] rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-white">Perintah Build APK (Capacitor)</p>
              <button
                type="button"
                onClick={() =>
                  onCopyText(
                    'npm install && npm run build && npm install @capacitor/core @capacitor/cli @capacitor/android && npx cap add android && npx cap sync android && npx cap open android',
                    'Perintah build APK disalin'
                  )
                }
                className="min-h-[32px] px-2.5 rounded-lg bg-[#1A2027] hover:bg-[#222A33] text-[11px] font-semibold text-emerald-400 inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Salin</span>
              </button>
            </div>
            <pre className="text-[11px] font-mono text-[#CBD5E1] overflow-x-auto leading-relaxed">
{`npm install && npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android && npx cap sync android
npx cap open android`}
            </pre>
            <p className="text-[11px] text-[#7D8898]">
              File <span className="font-mono text-[#CBD5E1]">capacitor.config.json</span> dan <span className="font-mono text-[#CBD5E1]">ANDROID_BUILD.md</span> sudah disertakan di proyek.
            </p>
          </div>
        </section>

        {/* Firebase & Kotlin Blueprint Reference */}
        <section className="bg-[#13171C] border border-[#252C35] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Code2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-white">Status Koneksi Firebase</h2>
              <p className="text-xs text-[#9BA5B4] mt-0.5 leading-relaxed">
                <strong className="text-emerald-400">Firebase Online Terhubung</strong> — masuk dengan tombol <strong>Masuk Online dengan Google</strong> untuk undang anggota, gabung kode/QR, suara walkie-talkie, dan alert real-time antar HP.
              </p>
            </div>
          </div>

          <div className="text-xs text-[#CBD5E1] space-y-1.5 bg-[#0B0D10] border border-[#252C35] rounded-2xl p-4">
            <p className="font-semibold text-white">Catatan untuk Aplikasi Android (.apk):</p>
            <p>1. Pastikan Anda <strong>push / sync ulang ke GitHub</strong> setelah pembaruan Firebase ini, lalu unduh APK terbaru dari tab <strong>Actions</strong>.</p>
            <p>2. Untuk upload file suara asli antar HP, aktifkan <strong>Firebase Storage</strong> di proyek <span className="font-mono text-emerald-400">strange-element-x4flp</span> pada Firebase Console.</p>
            <p>3. Anda dapat meninjau dan memperkuat aturan keamanan di file <span className="font-mono text-emerald-400">firestore.rules</span> sebelum membagikan aplikasi ke publik luas.</p>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B0D10] border border-[#252C35]">
              <button
                type="button"
                onClick={() => setActiveDocTab('rules')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                  activeDocTab === 'rules' ? 'bg-[#1A2027] text-white' : 'text-[#9BA5B4]'
                }`}
              >
                Firestore Rules
              </button>
              <button
                type="button"
                onClick={() => setActiveDocTab('kotlin')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                  activeDocTab === 'kotlin' ? 'bg-[#1A2027] text-white' : 'text-[#9BA5B4]'
                }`}
              >
                Kotlin Service
              </button>
            </div>
            <button
              type="button"
              onClick={handleCopyDoc}
              className="min-h-[36px] px-3 rounded-lg bg-[#1A2027] hover:bg-[#222A33] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedDoc ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedDoc ? 'Tersalin' : 'Salin'}</span>
            </button>
          </div>

          <pre className="p-4 rounded-2xl bg-[#0B0D10] border border-[#252C35] text-[11px] leading-relaxed font-mono text-[#CBD5E1] overflow-x-auto max-h-60">
            {docText}
          </pre>
        </section>

        {/* Reset Demo Data */}
        <section className="bg-[#13171C] border border-[#252C35] rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-white">Reset Data Mode Demo</p>
            <p className="text-xs text-[#9BA5B4]">
              Kembalikan semua group, anggota, riwayat suara, dan alert ke kondisi awal.
            </p>
          </div>
          {confirmReset ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setConfirmReset(false);
                }}
                className="min-h-[40px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
              >
                Ya, Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[40px] px-3 rounded-xl bg-[#1A2027] text-xs text-[#CBD5E1] cursor-pointer"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[42px] px-4 rounded-xl bg-[#1A2027] hover:bg-[#222A33] border border-[#2A333E] text-xs font-semibold text-[#CBD5E1] inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Demo</span>
            </button>
          )}
        </section>
      </main>
    </div>
  );
}
