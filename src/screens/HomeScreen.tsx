import {
  AlertTriangle,
  ChevronRight,
  KeyRound,
  Plus,
  Radio,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { Alert, Group, GroupMember, User } from '../types/models';
import { formatRelativeTime, getAlertMeta } from '../utils/validators';
import { Avatar } from '../components/Avatar';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface HomeScreenProps {
  currentUser: User;
  isOnlineMode?: boolean;
  groups: Group[];
  members: GroupMember[];
  alerts: Alert[];
  onOpenGroup: (groupId: string) => void;
  onCreateGroup: () => void;
  onJoinGroup: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
}

export function HomeScreen({
  currentUser,
  isOnlineMode = false,
  groups,
  members,
  alerts,
  onOpenGroup,
  onCreateGroup,
  onJoinGroup,
  onOpenProfile,
  onOpenSettings,
}: HomeScreenProps) {
  const myGroups = groups.filter((g) =>
    members.some((m) => m.groupId === g.id && m.userId === currentUser.id)
  );

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] pb-24 lg:pb-12">
      {/* Compact top bar */}
      <header className="sticky top-0 z-30 bg-[#0B0D10]/92 backdrop-blur-md border-b border-[#1E252D] pt-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Radio className="w-6 h-6 text-emerald-400 shrink-0" />
            <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              Siaga Talkie
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Pengaturan"
              className="min-h-[44px] px-3 rounded-xl bg-[#13171C] border border-[#252C35] hover:bg-[#1A2027] text-sm text-[#CBD5E1] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">Pengaturan</span>
            </button>
            <button
              type="button"
              onClick={onOpenProfile}
              aria-label="Buka Profil"
              className="min-h-[44px] pl-1.5 pr-3 rounded-xl bg-[#13171C] border border-[#252C35] hover:bg-[#1A2027] inline-flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Avatar name={currentUser.fullName} src={currentUser.photoUrl} size="sm" />
              <span className="hidden sm:inline text-sm font-semibold text-white truncate max-w-[140px]">
                {currentUser.callsign}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-7">
        {/* Welcome + action buttons */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#1E252D]">
          <div>
            <p className={`text-xs ${isOnlineMode ? 'text-emerald-400' : 'text-amber-300'}`}>
              {isOnlineMode ? 'Online Firebase' : 'Mode Demo Lokal'} · {currentUser.role} · {currentUser.area}
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold text-white text-balance">
              Halo, {currentUser.fullName}
            </h1>
            <p className="mt-1 text-sm text-[#9BA5B4]">
              Pilih Group Pusat untuk mulai komunikasi suara atau pantau status keamanan.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0 w-full md:w-auto">
            <button
              type="button"
              onClick={onCreateGroup}
              className="h-12 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-5 h-5" />
              <span>Buat Group</span>
            </button>
            <button
              type="button"
              onClick={onJoinGroup}
              className="h-12 px-5 rounded-xl bg-[#1A2027] hover:bg-[#222A33] border border-[#2A333E] active:scale-[0.98] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
            >
              <KeyRound className="w-4 h-4 text-amber-400" />
              <span>Gabung Group</span>
            </button>
          </div>
        </section>

        {/* Groups list */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-white">Group Pusat Anda</h2>
            <span className="text-xs text-[#9BA5B4] tabular-nums">{myGroups.length} group</span>
          </div>

          {myGroups.length === 0 ? (
            <div className="bg-[#13171C] border border-[#252C35] rounded-3xl p-8 text-center">
              <Radio className="w-10 h-10 text-[#5B6675] mx-auto mb-3" />
              <h3 className="text-base font-semibold text-white">Belum ada group yang diikuti</h3>
              <p className="mt-1.5 text-sm text-[#9BA5B4] max-w-md mx-auto">
                Buat Group Pusat baru untuk lingkungan RT/RW Anda, atau gabung memakai kode undangan 6 karakter.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onCreateGroup}
                  className="h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer"
                >
                  Buat Group Baru
                </button>
                <button
                  type="button"
                  onClick={onJoinGroup}
                  className="h-11 px-5 rounded-xl bg-[#1A2027] hover:bg-[#222A33] border border-[#2A333E] text-white text-sm font-semibold cursor-pointer"
                >
                  Masukkan Kode Undangan
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {myGroups.map((group) => {
                const groupMembers = members.filter((m) => m.groupId === group.id);
                const onlineCount = groupMembers.filter((m) => m.isOnline).length;
                const myMembership = groupMembers.find((m) => m.userId === currentUser.id);
                const meta = getAlertMeta(group.currentStatus);
                const latestAlert = alerts
                  .filter((a) => a.groupId === group.id)
                  .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => onOpenGroup(group.id)}
                    className="group text-left bg-[#13171C] hover:bg-[#171C23] border border-[#252C35] hover:border-[#374250] rounded-3xl overflow-hidden transition-all flex flex-col cursor-pointer"
                  >
                    <div className="relative h-40 w-full bg-[#1A2027] overflow-hidden">
                      {group.photoUrl ? (
                        <img
                          src={group.photoUrl}
                          alt={group.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#1A2027] to-[#11151A]">
                          <Radio className="w-10 h-10 text-emerald-500/40" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#13171C] via-[#13171C]/30 to-transparent" />
                      <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-lg font-bold text-white truncate">{group.name}</h3>
                          <p className="text-xs text-[#CBD5E1] truncate">{group.area}</p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 inline-flex items-center gap-1.5 ${meta.bg} ${meta.solidText}`}
                        >
                          {group.currentStatus === 'HIJAU' ? (
                            <ShieldCheck className="w-3.5 h-3.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          )}
                          {meta.label}
                        </span>
                      </div>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <p className="text-sm text-[#9BA5B4] line-clamp-2">{group.description}</p>

                      <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#222A33] text-xs text-[#9BA5B4]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 text-[#CBD5E1] tabular-nums">
                            <Users className="w-3.5 h-3.5 text-emerald-400" />
                            {onlineCount}/{groupMembers.length} online
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{myMembership?.role === 'admin' ? 'Admin Group' : 'Anggota'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[#CBD5E1]">{group.inviteCode}</span>
                        </div>
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-400 shrink-0">
                          Masuk
                          <ChevronRight className="w-4 h-4" />
                        </span>
                      </div>

                      {latestAlert && (
                        <p className="text-xs text-[#7D8898] truncate">
                          Info terakhir: {latestAlert.senderName} ({formatRelativeTime(latestAlert.createdAt)}) — {latestAlert.note}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Quiet demo note */}
        <section className="bg-[#13171C] border border-[#252C35] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-[#9BA5B4]">
            Ingin menguji suara & alert real-time antar dua pengguna? Buka aplikasi ini di tab browser kedua dengan akun demo berbeda, lalu masuk ke group yang sama.
          </p>
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[40px] px-4 rounded-xl bg-[#1A2027] hover:bg-[#222A33] text-sm font-semibold text-white shrink-0 cursor-pointer whitespace-nowrap"
          >
            Panduan Firebase
          </button>
        </section>
      </main>
    </div>
  );
}
