import { useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowLeft, Camera, KeyRound, Plus, QrCode, ShieldAlert } from 'lucide-react';
import type { Group } from '../types/models';
import { QrCodeCanvas } from '../components/QrCodeCanvas';

interface CreateGroupScreenProps {
  onBack: () => void;
  onCreate: (payload: { name: string; description: string; area: string; photoUrl?: string }) => Group | Promise<Group | null>;
}

export function CreateGroupScreen({ onBack, onCreate }: CreateGroupScreenProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [area, setArea] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdGroup, setCreatedGroup] = useState<Group | null>(null);

  const handlePhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Ukuran foto group maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !description.trim() || !area.trim()) {
      setError('Nama group, deskripsi, dan wilayah / lokasi group wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      const grp = await onCreate({
        name: name.trim(),
        description: description.trim(),
        area: area.trim(),
        photoUrl,
      });
      if (grp) {
        setCreatedGroup(grp);
      } else {
        setError('Gagal membuat group. Silakan coba lagi.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat group.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdGroup) {
    return (
      <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] px-4 py-8">
        <div className="max-w-lg mx-auto bg-[#13171C] border border-[#252C35] rounded-3xl p-6 sm:p-8 text-center">
          <h1 className="text-2xl font-bold text-white">Group Berhasil Dibuat</h1>
          <p className="mt-1.5 text-sm text-[#9BA5B4]">
            Anda otomatis menjadi <strong className="text-emerald-400">Admin Group / Pusat</strong> di{' '}
            {createdGroup.name}.
          </p>

          <div className="mt-6 flex justify-center">
            <QrCodeCanvas value={`SIAGATALKIE:${createdGroup.inviteCode}`} size={196} />
          </div>

          <div className="mt-5">
            <p className="text-xs text-[#9BA5B4]">Kode Undangan Unik</p>
            <p className="mt-1 text-3xl font-mono font-bold tracking-[0.2em] text-emerald-400">
              {createdGroup.inviteCode}
            </p>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="mt-8 w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm cursor-pointer"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] px-4 py-6 sm:py-10">
      <div className="max-w-xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#13171C] border border-[#252C35] hover:bg-[#1A2027] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">Buat Group Pusat</h1>
            <p className="text-xs text-[#9BA5B4]">Otomatis mendapat Kode Undangan 6 karakter & QR Code</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-[#13171C] border border-[#252C35] rounded-3xl p-5 sm:p-7 space-y-5"
        >
          <div className="flex items-center gap-4 pb-5 border-b border-[#252C35]">
            <div className="h-16 w-24 rounded-2xl bg-[#1A2027] overflow-hidden border border-[#2A333E] shrink-0 flex items-center justify-center">
              {photoUrl ? (
                <img src={photoUrl} alt="Foto group" className="w-full h-full object-cover" />
              ) : (
                <Camera className="w-6 h-6 text-[#5B6675]" />
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Foto Group (Opsional)</p>
              <label className="mt-2 inline-flex items-center gap-2 min-h-[38px] px-3.5 rounded-xl bg-[#1A2027] hover:bg-[#222A33] text-xs font-semibold text-white cursor-pointer">
                <Camera className="w-4 h-4 text-emerald-400" />
                <span>{photoUrl ? 'Ganti Foto' : 'Upload Foto'}</span>
                <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="grp-name" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
              Nama Group *
            </label>
            <input
              id="grp-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Pos Ronda RT 02 Harmoni"
              className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] focus:outline-none focus:border-emerald-500 text-base"
            />
          </div>

          <div>
            <label htmlFor="grp-area" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
              Wilayah / Lokasi Group *
            </label>
            <input
              id="grp-area"
              type="text"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="Contoh: RW 02 Kelurahan Sukamaju, Depok"
              className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] focus:outline-none focus:border-emerald-500 text-base"
            />
          </div>

          <div>
            <label htmlFor="grp-desc" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
              Deskripsi Group *
            </label>
            <textarea
              id="grp-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Koordinasi patroli malam, laporan warga mencurigakan, dan kondisi darurat lingkungan."
              className="w-full px-4 py-3 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] focus:outline-none focus:border-emerald-500 text-sm resize-none"
            />
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-sm flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-13 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-5 h-5" />
            <span>{submitting ? 'Membuat Group...' : 'Buat Group Pusat'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

interface JoinGroupScreenProps {
  availableGroups: Group[];
  onBack: () => void;
  onJoinByCode: (code: string) => { ok: boolean; message: string } | Promise<{ ok: boolean; message: string }>;
}

export function JoinGroupScreen({
  availableGroups,
  onBack,
  onJoinByCode,
}: JoinGroupScreenProps) {
  const [code, setCode] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = code.replace(/^SIAGATALKIE:/i, '').trim().toUpperCase();
    if (cleaned.length !== 6) {
      setFeedback({ ok: false, message: 'Kode undangan harus tepat 6 karakter.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await onJoinByCode(cleaned);
      setFeedback(res);
      if (res.ok) setCode('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] px-4 py-6 sm:py-10">
      <div className="max-w-xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#13171C] border border-[#252C35] hover:bg-[#1A2027] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">Gabung Group</h1>
            <p className="text-xs text-[#9BA5B4]">Masukkan kode undangan 6 karakter atau scan QR</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-[#13171C] border border-[#252C35] rounded-3xl p-5 sm:p-7 space-y-5"
        >
          <div>
            <label htmlFor="join-code" className="block text-sm font-medium text-[#CBD5E1] mb-2">
              Kode Undangan Group
            </label>
            <input
              id="join-code"
              type="text"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="MLT05A"
              className="w-full h-14 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] text-center font-mono text-2xl font-bold tracking-[0.3em] uppercase focus:outline-none focus:border-emerald-500"
            />
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-sm ${
                feedback.ok
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                  : 'bg-red-500/15 border-red-500/40 text-red-200'
              }`}
            >
              {feedback.message}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-13 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <KeyRound className="w-5 h-5" />
            <span>{submitting ? 'Mengirim Permintaan...' : 'Kirim Permintaan Bergabung'}</span>
          </button>

          {availableGroups.length > 0 && (
            <button
              type="button"
              onClick={() => setShowScanner((v) => !v)}
              className="w-full h-12 rounded-xl bg-[#1A2027] hover:bg-[#222A33] border border-[#2A333E] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <QrCode className="w-5 h-5 text-amber-400" />
              <span>{showScanner ? 'Tutup Simulasi Scan QR' : 'Scan QR Code Undangan'}</span>
            </button>
          )}

          {showScanner && (
            <div className="p-4 rounded-2xl bg-[#0B0D10] border border-[#252C35] space-y-3">
              <p className="text-xs text-[#9BA5B4] leading-relaxed">
                Pilih kode QR group untuk simulasi scan cepat:
              </p>
              <div className="grid grid-cols-1 gap-2">
                {availableGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={async () => {
                      setCode(g.inviteCode);
                      setShowScanner(false);
                      const res = await onJoinByCode(g.inviteCode);
                      setFeedback(res);
                    }}
                    className="p-3 rounded-xl bg-[#13171C] hover:bg-[#1A2027] border border-[#252C35] text-left flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{g.name}</p>
                      <p className="text-xs text-[#9BA5B4] truncate">{g.area}</p>
                    </div>
                    <span className="font-mono text-sm font-bold text-emerald-400 shrink-0">
                      {g.inviteCode}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
