import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Phone,
  QrCode,
  Shield,
  UserCheck,
  UserMinus,
  UserPlus,
  UserX,
} from 'lucide-react';
import type {
  Group,
  GroupMember,
  JoinRequest,
  PhoneInvite,
  User,
} from '../types/models';
import {
  formatIndonesianPhone,
  formatRelativeTime,
  getAlertMeta,
  isValidIndonesianPhone,
  normalizeIndonesianPhone,
} from '../utils/validators';
import { Avatar } from '../components/Avatar';
import { QrCodeCanvas } from '../components/QrCodeCanvas';

interface GroupMembersScreenProps {
  group: Group;
  currentUser: User;
  members: GroupMember[];
  users: User[];
  joinRequests: JoinRequest[];
  onBack: () => void;
  onOpenInvite: () => void;
  onApproveRequest: (requestId: string) => void;
  onRejectRequest: (requestId: string) => void;
  onToggleAdmin: (memberId: string) => void;
  onRemoveMember: (memberId: string) => void;
}

export function GroupMembersScreen({
  group,
  currentUser,
  members,
  users,
  joinRequests,
  onBack,
  onOpenInvite,
  onApproveRequest,
  onRejectRequest,
  onToggleAdmin,
  onRemoveMember,
}: GroupMembersScreenProps) {
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const groupMembers = members.filter((m) => m.groupId === group.id);
  const myMembership = groupMembers.find((m) => m.userId === currentUser.id);
  const isAdmin = myMembership?.role === 'admin';
  const pendingRequests = joinRequests.filter(
    (r) => r.groupId === group.id && r.status === 'PENDING'
  );

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] pb-12">
      <header className="sticky top-0 z-30 bg-[#0B0D10]/95 backdrop-blur-md border-b border-[#1E252D] pt-safe">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Kembali"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#1A2027] cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-white truncate">Anggota Group</h1>
              <p className="text-xs text-[#9BA5B4] truncate">
                {group.name} · {groupMembers.length} anggota
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenInvite}
            className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <QrCode className="w-4 h-4" />
            <span>Undang</span>
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Pending Join Requests (Admin Only) */}
        {isAdmin && pendingRequests.length > 0 && (
          <section className="bg-[#13171C] border border-amber-500/40 rounded-3xl p-5">
            <h2 className="text-base font-bold text-amber-300 mb-3">
              Permintaan Bergabung ({pendingRequests.length})
            </h2>
            <div className="divide-y divide-[#222A33]">
              {pendingRequests.map((req) => (
                <div
                  key={req.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={req.userName} src={req.userPhotoUrl} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{req.userName}</p>
                      <p className="text-xs text-[#9BA5B4] truncate">
                        <span className="font-mono text-emerald-400">{req.userCallsign}</span>
                        {' · '}
                        {req.userRole}
                        {' · '}
                        {formatIndonesianPhone(req.userPhone)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onApproveRequest(req.id)}
                      className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>Setujui</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRejectRequest(req.id)}
                      className="min-h-[40px] px-4 rounded-xl bg-[#1A2027] hover:bg-red-600/20 border border-[#2A333E] text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserX className="w-4 h-4" />
                      <span>Tolak</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Members List */}
        <section className="bg-[#13171C] border border-[#252C35] rounded-3xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-white">Daftar Anggota Aktif</h2>
            {!isAdmin && (
              <span className="text-xs text-[#7D8898]">
                Hanya Admin yang dapat mengelola anggota
              </span>
            )}
          </div>

          <ul className="divide-y divide-[#222A33]">
            {groupMembers.map((m) => {
              const user = users.find((u) => u.id === m.userId);
              if (!user) return null;
              const isMe = user.id === currentUser.id;
              const alertMeta = getAlertMeta(m.lastAlertLevel || 'HIJAU');

              return (
                <li
                  key={m.id}
                  className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Avatar name={user.fullName} src={user.photoUrl} size="md" />
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-white truncate">
                        {user.fullName} {isMe ? '(Anda)' : ''}
                      </p>
                      <p className="text-xs text-[#9BA5B4] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                        <span className="font-mono text-emerald-400">{user.callsign}</span>
                        <span aria-hidden="true">·</span>
                        <span>{user.role}</span>
                        <span aria-hidden="true">·</span>
                        <span className={m.role === 'admin' ? 'text-amber-300 font-semibold' : ''}>
                          {m.role === 'admin' ? 'Admin Group' : 'Anggota'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={m.isOnline ? 'text-emerald-400' : 'text-[#7D8898]'}>
                          {m.isOnline ? 'Online' : `Offline (${formatRelativeTime(m.lastSeenAt)})`}
                        </span>
                      </p>
                      <p className="text-xs mt-1">
                        <span className="text-[#7D8898]">Alert terakhir: </span>
                        <span className={`font-semibold ${alertMeta.text}`}>
                          {alertMeta.shortLabel} ({alertMeta.label})
                        </span>
                      </p>
                    </div>
                  </div>

                  {isAdmin && !isMe && (
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <button
                        type="button"
                        onClick={() => onToggleAdmin(m.id)}
                        className="min-h-[40px] px-3 rounded-xl bg-[#1A2027] hover:bg-[#222A33] border border-[#2A333E] text-xs font-semibold text-[#CBD5E1] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5 text-amber-400" />
                        <span>{m.role === 'admin' ? 'Turunkan' : 'Jadikan Admin'}</span>
                      </button>

                      {confirmRemoveId === m.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onRemoveMember(m.id);
                              setConfirmRemoveId(null);
                            }}
                            className="min-h-[40px] px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
                          >
                            Ya, Keluarkan
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(null)}
                            className="min-h-[40px] px-3 rounded-xl bg-[#1A2027] text-[#CBD5E1] text-xs font-medium cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(m.id)}
                          className="min-h-[40px] px-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-xs font-semibold text-red-300 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          <span>Keluarkan</span>
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </main>
    </div>
  );
}

interface InviteMembersScreenProps {
  group: Group;
  isAdmin: boolean;
  phoneInvites: PhoneInvite[];
  onBack: () => void;
  onInviteByPhone: (phone: string) => { ok: boolean; message: string } | Promise<{ ok: boolean; message: string }>;
  onCopyText: (text: string, label: string) => void;
}

export function InviteMembersScreen({
  group,
  isAdmin,
  phoneInvites,
  onBack,
  onInviteByPhone,
  onCopyText,
}: InviteMembersScreenProps) {
  const [phone, setPhone] = useState('');
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const groupInvites = phoneInvites.filter((inv) => inv.groupId === group.id);
  const shareMessage = `Ayo gabung ke group keamanan "${group.name}" di aplikasi Siaga Talkie!\nKode Undangan: ${group.inviteCode}\nWilayah: ${group.area}`;

  const handleCopyCode = () => {
    onCopyText(group.inviteCode, 'Kode undangan disalin');
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmitPhone = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidIndonesianPhone(phone)) {
      setFeedback({
        ok: false,
        message: 'Masukkan nomor HP WhatsApp Indonesia yang valid (contoh: 081234567890).',
      });
      return;
    }
    const res = await onInviteByPhone(normalizeIndonesianPhone(phone));
    setFeedback(res);
    if (res.ok) setPhone('');
  };

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] pb-12">
      <header className="sticky top-0 z-30 bg-[#0B0D10]/95 backdrop-blur-md border-b border-[#1E252D] pt-safe">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#1A2027] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-white truncate">Undang Anggota</h1>
            <p className="text-xs text-[#9BA5B4] truncate">{group.name}</p>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {/* QR & Invite Code */}
        <section className="bg-[#13171C] border border-[#252C35] rounded-3xl p-6 flex flex-col items-center text-center">
          <h2 className="text-lg font-bold text-white">QR Code Undangan</h2>
          <p className="text-xs text-[#9BA5B4] mt-1">
            Tunjukkan QR ini kepada tetangga atau petugas ronda untuk bergabung.
          </p>

          <div className="mt-5">
            <QrCodeCanvas value={`SIAGATALKIE:${group.inviteCode}`} size={200} />
          </div>

          <p className="mt-5 text-xs text-[#9BA5B4]">Kode Undangan Unik 6 Karakter</p>
          <p className="mt-1 text-3xl font-mono font-bold tracking-[0.25em] text-emerald-400">
            {group.inviteCode}
          </p>

          <div className="mt-5 w-full grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopyCode}
              className="h-12 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Tersalin' : 'Salin Kode'}</span>
            </button>
            <button
              type="button"
              onClick={() => onCopyText(shareMessage, 'Teks undangan WhatsApp disalin')}
              className="h-12 px-3 rounded-xl bg-[#1A2027] hover:bg-[#222A33] border border-[#2A333E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Phone className="w-4 h-4 text-emerald-400" />
              <span>Salin Pesan</span>
            </button>
          </div>
        </section>

        {/* Invite by WhatsApp Phone Number */}
        <section className="bg-[#13171C] border border-[#252C35] rounded-3xl p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-white">Undang lewat Nomor HP</h2>
            <p className="text-xs text-[#9BA5B4] mt-1">
              {isAdmin
                ? 'Catat nomor HP WhatsApp warga yang diundang ke group ini.'
                : 'Hanya Admin Group yang dapat mengirim undangan langsung melalui nomor HP.'}
            </p>
          </div>

          {isAdmin && (
            <form onSubmit={handleSubmitPhone} className="space-y-3">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full h-12 px-4 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] font-mono text-sm focus:outline-none focus:border-emerald-500"
              />
              {feedback && (
                <p className={`text-xs ${feedback.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                  {feedback.message}
                </p>
              )}
              <button
                type="submit"
                className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Kirim Undangan</span>
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-[#222A33]">
            <h3 className="text-sm font-semibold text-[#CBD5E1] mb-2.5">
              Riwayat Undangan Nomor HP ({groupInvites.length})
            </h3>
            {groupInvites.length === 0 ? (
              <p className="text-xs text-[#7D8898]">Belum ada undangan nomor HP.</p>
            ) : (
              <ul className="divide-y divide-[#222A33]">
                {groupInvites.map((inv) => (
                  <li key={inv.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-mono text-white">
                        {formatIndonesianPhone(inv.phone)}
                      </p>
                      <p className="text-xs text-[#7D8898]">
                        Oleh {inv.invitedByName} · {formatRelativeTime(inv.createdAt)}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-emerald-400">{inv.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
