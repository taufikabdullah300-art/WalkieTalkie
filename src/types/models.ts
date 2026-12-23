export type UserRole = 'Warga' | 'Satpam' | 'Ketua RT' | 'Admin' | 'Lainnya';

export type GroupMemberRole = 'admin' | 'member';

export type AlertLevel = 'HIJAU' | 'KUNING' | 'MERAH';

export type ScreenName =
  | 'splash'
  | 'login'
  | 'register'
  | 'home'
  | 'create-group'
  | 'join-group'
  | 'group-main'
  | 'group-members'
  | 'group-invite'
  | 'voice-history'
  | 'alert-history'
  | 'profile'
  | 'settings';

export interface User {
  id: string;
  fullName: string;
  callsign: string;
  whatsapp: string;
  email: string;
  /** Hanya dipakai untuk autentikasi lokal Mode Demo. Pada produksi wajib diganti Firebase Auth. */
  passwordLocal?: string;
  address: string;
  area: string;
  photoUrl?: string;
  role: UserRole;
  createdAt: string;
}

export interface Group {
  id: string;
  name: string;
  description: string;
  area: string;
  photoUrl?: string;
  inviteCode: string;
  createdBy: string;
  createdAt: string;
  currentStatus: AlertLevel;
  activeAlertId?: string;
}

export interface GroupMember {
  id: string;
  groupId: string;
  userId: string;
  role: GroupMemberRole;
  joinedAt: string;
  isOnline: boolean;
  lastSeenAt: string;
  lastAlertLevel?: AlertLevel;
}

export interface VoiceBroadcast {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  senderCallsign: string;
  senderPhotoUrl?: string;
  durationSec: number;
  createdAt: string;
  /** URL data audio hasil rekaman mikrofon lokal. */
  audioDataUrl?: string;
  /** URL download Firebase Storage untuk siaran suara online antar HP. */
  audioUrl?: string;
  /** Label penanda jika rekaman disimulasikan karena mikrofon diblokir atau data awal demo. */
  note?: string;
  isSimulated?: boolean;
}

export interface Alert {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  senderCallsign: string;
  senderPhotoUrl?: string;
  level: AlertLevel;
  note: string;
  latitude?: number;
  longitude?: number;
  locationLabel?: string;
  createdAt: string;
  status: 'AKTIF' | 'DITANGANI';
  resolvedBy?: string;
  resolvedByName?: string;
  resolvedAt?: string;
}

export interface JoinRequest {
  id: string;
  groupId: string;
  userId: string;
  userName: string;
  userCallsign: string;
  userPhone: string;
  userRole: UserRole;
  userPhotoUrl?: string;
  requestedAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export interface PhoneInvite {
  id: string;
  groupId: string;
  phone: string;
  invitedByName: string;
  createdAt: string;
  status: 'DIUNDANG' | 'BERGABUNG';
}

export interface AppSettings {
  beepEnabled: boolean;
  vibrateEnabled: boolean;
  backgroundAudioEnabled: boolean;
  speakerVolume: number; // 0 - 100
}

export interface ActiveSpeakerState {
  groupId: string;
  userId: string;
  userName: string;
  userCallsign: string;
  startedAt: number;
  isDemoSimulated?: boolean;
}

export interface SiagaStoreState {
  users: User[];
  groups: Group[];
  members: GroupMember[];
  voiceBroadcasts: VoiceBroadcast[];
  alerts: Alert[];
  joinRequests: JoinRequest[];
  phoneInvites: PhoneInvite[];
  settings: AppSettings;
  currentUserId: string | null;
  activeGroupId: string | null;
}
