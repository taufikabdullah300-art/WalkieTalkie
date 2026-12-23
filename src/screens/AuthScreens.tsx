import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Camera,
  Eye,
  EyeOff,
  LogIn,
  ShieldAlert,
  UserPlus,
  Radio,
} from 'lucide-react';
import type { User, UserRole } from '../types/models';
import { ASSET_IMAGES } from '../data/demoSeed';
import { isValidEmail, isValidIndonesianPhone, normalizeIndonesianPhone } from '../utils/validators';
import { Avatar } from '../components/Avatar';

const USER_ROLES: UserRole[] = ['Warga', 'Satpam', 'Ketua RT', 'Admin', 'Lainnya'];

interface LoginScreenProps {
  demoUsers: User[];
  onGoogleLogin: () => Promise<string | null>;
  onLogin: (email: string, password: string) => string | null;
  onQuickDemoLogin: (userId: string) => void;
  onGoRegister: () => void;
}

export function LoginScreen({
  demoUsers,
  onGoogleLogin,
  onLogin,
  onQuickDemoLogin,
  onGoRegister,
}: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const handleGoogleClick = async () => {
    setError('');
    setGoogleLoading(true);
    const err = await onGoogleLogin();
    setGoogleLoading(false);
    if (err) setError(err);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Mohon isi email dan password Anda.');
      return;
    }
    const err = onLogin(email.trim(), password);
    if (err) setError(err);
  };

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] flex items-center justify-center px-4 py-8 lg:px-10">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        {/* Left column: Online Firebase Sign-In & Brand */}
        <section className="lg:col-span-6 bg-[#13171C] border border-[#252C35] rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3.5">
              {!logoFailed ? (
                <img
                  src={ASSET_IMAGES.logo}
                  alt="Siaga Talkie"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="w-12 h-12 rounded-2xl object-cover ring-1 ring-white/10"
                />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-[#1A2027] flex items-center justify-center">
                  <Radio className="w-6 h-6 text-emerald-400" />
                </div>
              )}
              <div>
                <h1 className="text-xl font-bold tracking-tight text-white">Siaga Talkie</h1>
                <p className="text-xs text-emerald-400">Online Firebase · Multi-HP Real-Time</p>
              </div>
            </div>

            <h2 className="mt-7 text-2xl sm:text-3xl font-bold leading-tight text-white text-balance">
              Satu tombol untuk koordinasi aman seluruh lingkungan.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#9BA5B4] leading-relaxed">
              Masuk dengan akun Google untuk terhubung online antar HP: buat Group Pusat, undang warga lewat kode/QR, bicara PTT, dan kirim peringatan Hijau, Kuning, serta Merah secara real-time.
            </p>

            <button
              type="button"
              onClick={handleGoogleClick}
              disabled={googleLoading}
              className="mt-6 w-full h-13 px-5 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-60 active:scale-[0.98] text-[#0B0D10] font-bold text-base flex items-center justify-center gap-3 transition-all cursor-pointer shadow-lg"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
              </svg>
              <span>{googleLoading ? 'Menghubungkan...' : 'Masuk Online dengan Google'}</span>
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-[#252C35]">
            <p className="text-xs font-medium text-[#9BA5B4] mb-3">
              Atau coba cepat Mode Demo Lokal (tanpa internet antar HP):
            </p>
            <div className="grid grid-cols-1 gap-2.5">
              {demoUsers.slice(0, 3).map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onQuickDemoLogin(u.id)}
                  className="w-full min-h-[54px] px-3.5 py-2 rounded-2xl bg-[#1A2027] hover:bg-[#222A33] border border-[#2A333E] flex items-center gap-3 text-left transition-colors cursor-pointer"
                >
                  <Avatar name={u.fullName} src={u.photoUrl} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{u.fullName}</p>
                    <p className="text-xs text-[#9BA5B4] truncate">
                      <span className="font-mono text-emerald-400">{u.callsign}</span>
                      {' · '}
                      {u.role}
                      {' · Mode Demo'}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#CBD5E1] shrink-0">Uji</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right column: Local Demo Email/Password form */}
        <section className="lg:col-span-6 bg-[#13171C] border border-[#252C35] rounded-3xl p-6 sm:p-8 flex flex-col justify-center">
          <div>
            <h2 className="text-2xl font-bold text-white">Login Email (Mode Demo)</h2>
            <p className="mt-1.5 text-sm text-[#9BA5B4]">
              Untuk undang anggota antar HP secara online, gunakan tombol <strong>Masuk Online dengan Google</strong> di sebelah kiri/atas.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contoh: hendra@siagatalkie.demo"
                autoComplete="email"
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] focus:outline-none focus:border-emerald-500 transition-colors text-base"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  autoComplete="current-password"
                  className="w-full h-12 pl-4 pr-12 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] focus:outline-none focus:border-emerald-500 transition-colors text-base"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-1.5 top-1.5 h-9 w-9 flex items-center justify-center rounded-lg text-[#9BA5B4] hover:text-white"
                >
                  {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-sm flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full h-13 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-semibold text-base flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <LogIn className="w-5 h-5" />
              <span>Masuk Mode Demo</span>
            </button>
          </form>

          <p className="mt-4 text-xs text-[#7D8898] leading-relaxed">
            Info: password default akun Mode Demo adalah <span className="font-mono text-[#CBD5E1]">demo123</span>.
          </p>

          <div className="mt-6 pt-5 border-t border-[#252C35] flex items-center justify-between gap-4">
            <span className="text-sm text-[#9BA5B4]">Ingin daftar akun demo lokal?</span>
            <button
              type="button"
              onClick={onGoRegister}
              className="min-h-[44px] px-4 rounded-xl bg-[#1A2027] hover:bg-[#222A33] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-emerald-400" />
              <span>Daftar Demo</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

interface RegisterScreenProps {
  onRegister: (payload: Omit<User, 'id' | 'createdAt'> & { passwordLocal: string }) => string | null;
  onBackToLogin: () => void;
}

export function RegisterScreen({ onRegister, onBackToLogin }: RegisterScreenProps) {
  const [fullName, setFullName] = useState('');
  const [callsign, setCallsign] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [address, setAddress] = useState('');
  const [area, setArea] = useState('');
  const [role, setRole] = useState<UserRole>('Warga');
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Ukuran foto profil maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (
      !fullName.trim() ||
      !callsign.trim() ||
      !whatsapp.trim() ||
      !email.trim() ||
      !password ||
      !confirmPassword ||
      !address.trim() ||
      !area.trim()
    ) {
      setError('Semua kolom wajib (kecuali foto profil) harus diisi.');
      return;
    }

    if (!isValidIndonesianPhone(whatsapp)) {
      setError('Nomor HP WhatsApp harus format Indonesia yang valid (contoh: 081234567890 atau +6281234567890).');
      return;
    }

    if (!isValidEmail(email)) {
      setError('Format email tidak valid.');
      return;
    }

    if (password.length < 6) {
      setError('Password minimal 6 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Konfirmasi password tidak sama dengan password.');
      return;
    }

    const err = onRegister({
      fullName: fullName.trim(),
      callsign: callsign.trim().toUpperCase(),
      whatsapp: normalizeIndonesianPhone(whatsapp),
      email: email.trim().toLowerCase(),
      passwordLocal: password,
      address: address.trim(),
      area: area.trim(),
      photoUrl,
      role,
    });
    if (err) setError(err);
  };

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] px-4 py-6 sm:py-10">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <button
            type="button"
            onClick={onBackToLogin}
            aria-label="Kembali ke Login"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#13171C] border border-[#252C35] hover:bg-[#1A2027] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">Daftar Akun Baru</h1>
            <p className="text-xs text-[#9BA5B4]">Mode Demo Lokal · Disimpan di perangkat ini</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-[#13171C] border border-[#252C35] rounded-3xl p-5 sm:p-7 space-y-5"
        >
          {/* Optional Photo */}
          <div className="flex items-center gap-4 pb-5 border-b border-[#252C35]">
            <Avatar name={fullName || 'Warga Baru'} src={photoUrl} size="lg" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-white">Foto Profil (Opsional)</p>
              <p className="text-xs text-[#9BA5B4] mt-0.5">Maksimal 2 MB agar mudah dikenali anggota lain.</p>
              <label className="mt-2.5 inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl bg-[#1A2027] hover:bg-[#222A33] text-xs font-semibold text-white cursor-pointer transition-colors">
                <Camera className="w-4 h-4 text-emerald-400" />
                <span>{photoUrl ? 'Ganti Foto' : 'Pilih Foto'}</span>
                <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-name" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Nama Lengkap *
              </label>
              <input
                id="reg-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Agus Setiawan"
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] focus:outline-none focus:border-emerald-500 text-base"
              />
            </div>
            <div>
              <label htmlFor="reg-callsign" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Nama Panggilan / Callsign *
              </label>
              <input
                id="reg-callsign"
                type="text"
                value={callsign}
                onChange={(e) => setCallsign(e.target.value.toUpperCase())}
                placeholder="Contoh: KOMANDO-08"
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] focus:outline-none focus:border-emerald-500 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-wa" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Nomor HP WhatsApp *
              </label>
              <input
                id="reg-wa"
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] focus:outline-none focus:border-emerald-500 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Email *
              </label>
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] focus:outline-none focus:border-emerald-500 text-base"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-pass" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Password * (min. 6 karakter)
              </label>
              <div className="relative">
                <input
                  id="reg-pass"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full h-12 pl-4 pr-11 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] focus:outline-none focus:border-emerald-500 text-base"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Lihat password"
                  className="absolute right-1.5 top-1.5 h-9 w-9 flex items-center justify-center text-[#9BA5B4] hover:text-white"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="reg-confirm" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Konfirmasi Password *
              </label>
              <input
                id="reg-confirm"
                type={showPass ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi password"
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] focus:outline-none focus:border-emerald-500 text-base"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-address" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Alamat / Blok Rumah *
              </label>
              <input
                id="reg-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Contoh: Blok C4 No. 12"
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] focus:outline-none focus:border-emerald-500 text-base"
              />
            </div>
            <div>
              <label htmlFor="reg-area" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                RT/RW atau Wilayah *
              </label>
              <input
                id="reg-area"
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Contoh: RT 03 / RW 05 Melati"
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] focus:outline-none focus:border-emerald-500 text-base"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-[#CBD5E1] mb-2">Peran di Lingkungan *</span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {USER_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`min-h-[44px] px-2 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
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
            <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-sm flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full h-13 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-semibold text-base flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <UserPlus className="w-5 h-5" />
            <span>Daftar & Masuk ke Beranda</span>
          </button>
        </form>
      </div>
    </div>
  );
}
