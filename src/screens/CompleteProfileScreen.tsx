import { useState, type FormEvent } from 'react';
import { LogOut, Save, ShieldAlert } from 'lucide-react';
import type { UserRole } from '../types/models';
import { isValidIndonesianPhone, normalizeIndonesianPhone } from '../utils/validators';
import { Avatar } from '../components/Avatar';

const USER_ROLES: UserRole[] = ['Warga', 'Satpam', 'Ketua RT', 'Admin', 'Lainnya'];

interface CompleteProfileScreenProps {
  defaultName: string;
  email: string;
  photoUrl?: string;
  saving: boolean;
  onSave: (payload: {
    fullName: string;
    callsign: string;
    whatsapp: string;
    address: string;
    area: string;
    role: UserRole;
  }) => Promise<string | null>;
  onLogout: () => void;
}

export function CompleteProfileScreen({
  defaultName,
  email,
  photoUrl,
  saving,
  onSave,
  onLogout,
}: CompleteProfileScreenProps) {
  const [fullName, setFullName] = useState(defaultName);
  const [callsign, setCallsign] = useState(
    (defaultName.split(/\s+/)[0] || 'WARGA').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) + '-01'
  );
  const [whatsapp, setWhatsapp] = useState('');
  const [address, setAddress] = useState('');
  const [area, setArea] = useState('');
  const [role, setRole] = useState<UserRole>('Warga');
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim() || !callsign.trim() || !whatsapp.trim() || !address.trim() || !area.trim()) {
      setError('Semua kolom wajib diisi agar anggota lain mudah mengenali Anda.');
      return;
    }
    if (!isValidIndonesianPhone(whatsapp)) {
      setError('Nomor HP WhatsApp harus format Indonesia (contoh: 081234567890).');
      return;
    }
    const err = await onSave({
      fullName: fullName.trim(),
      callsign: callsign.trim().toUpperCase(),
      whatsapp: normalizeIndonesianPhone(whatsapp),
      address: address.trim(),
      area: area.trim(),
      role,
    });
    if (err) setError(err);
  };

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] px-4 py-8 flex items-center justify-center">
      <div className="max-w-xl w-full bg-[#13171C] border border-[#252C35] rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar name={fullName || email} src={photoUrl} size="lg" />
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-white">Lengkapi Profil Online</h1>
              <p className="text-xs text-[#9BA5B4] truncate">{email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Keluar"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1A2027] hover:bg-[#222A33] flex items-center justify-center text-[#9BA5B4] cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#9BA5B4] leading-relaxed">
          Data ini disimpan aman di Firebase. Nomor HP WhatsApp, email, dan alamat rumah Anda dirahasiakan dan hanya bisa dilihat oleh Anda sendiri.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="onb-name" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Nama Lengkap *
              </label>
              <input
                id="onb-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white focus:outline-none focus:border-emerald-500 text-base"
              />
            </div>
            <div>
              <label htmlFor="onb-call" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Callsign / Panggilan *
              </label>
              <input
                id="onb-call"
                type="text"
                value={callsign}
                onChange={(e) => setCallsign(e.target.value.toUpperCase())}
                placeholder="ELANG-01"
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white font-mono text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="onb-wa" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
              Nomor HP WhatsApp *
            </label>
            <input
              id="onb-wa"
              type="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="0812xxxxxxxx"
              className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white font-mono text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="onb-addr" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                Alamat / Blok Rumah *
              </label>
              <input
                id="onb-addr"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Blok A2 No. 14"
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white focus:outline-none focus:border-emerald-500 text-base"
              />
            </div>
            <div>
              <label htmlFor="onb-area" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                RT/RW atau Wilayah *
              </label>
              <input
                id="onb-area"
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="RT 03 / RW 05 Melati"
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white focus:outline-none focus:border-emerald-500 text-base"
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
            disabled={saving}
            className="w-full h-13 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Save className="w-5 h-5" />
            <span>{saving ? 'Menyimpan...' : 'Simpan & Mulai Siaga Talkie'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
