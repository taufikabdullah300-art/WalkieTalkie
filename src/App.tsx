import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ActiveSpeakerState,
  Alert,
  AlertLevel,
  AppSettings,
  Group,
  GroupMember,
  JoinRequest,
  PhoneInvite,
  ScreenName,
  SiagaStoreState,
  User,
  VoiceBroadcast,
} from './types/models';
import { createInitialDemoState } from './data/demoSeed';
import { generateInviteCode, getAlertMeta } from './utils/validators';
import {
  playAlertSound,
  playEndBeep,
  playSimulatedRadioPlayback,
  playStartBeep,
  triggerVibration,
} from './utils/audioEngine';
import { SplashScreen } from './screens/SplashScreen';
import { LoginScreen, RegisterScreen } from './screens/AuthScreens';
import { HomeScreen } from './screens/HomeScreen';
import { CreateGroupScreen, JoinGroupScreen } from './screens/CreateJoinGroupScreens';
import { GroupMainScreen } from './screens/GroupMainScreen';
import {
  GroupMembersScreen,
  InviteMembersScreen,
} from './screens/GroupMembersInviteScreens';
import { AlertHistoryScreen, VoiceHistoryScreen } from './screens/HistoryScreens';
import { ProfileScreen, SettingsScreen } from './screens/ProfileSettingsScreens';
import { ToastBanner, type ToastMessage } from './components/ToastBanner';
import { OfflineIndicator } from './components/OfflineIndicator';

const STORAGE_KEY = 'siaga_talkie_demo_state_v1';
const CHANNEL_NAME = 'siaga_talkie_sync_v1';

type SyncMessage =
  | { type: 'STATE_UPDATE'; state: SiagaStoreState; senderTabId: string }
  | { type: 'SPEAKER_START'; payload: ActiveSpeakerState; senderTabId: string }
  | { type: 'SPEAKER_STOP'; groupId: string; userId: string; senderTabId: string }
  | { type: 'ALERT_SENT'; alert: Alert; groupName: string; senderTabId: string };

function loadInitialState(): SiagaStoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialDemoState();
    const parsed = JSON.parse(raw) as SiagaStoreState;
    if (!Array.isArray(parsed.users) || !Array.isArray(parsed.groups)) {
      return createInitialDemoState();
    }
    return parsed;
  } catch {
    return createInitialDemoState();
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function App() {
  const [store, setStore] = useState<SiagaStoreState>(loadInitialState);
  const [screen, setScreen] = useState<ScreenName>('splash');
  const [activeSpeaker, setActiveSpeaker] = useState<ActiveSpeakerState | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const tabIdRef = useRef<string>(makeId('tab'));
  const channelRef = useRef<BroadcastChannel | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const simTimerRef = useRef<number | null>(null);
  const stopSimAudioRef = useRef<(() => void) | null>(null);

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    setToast({ id: makeId('toast'), type, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // ignore quota errors
    }
  }, [store]);

  // Cross-tab BroadcastChannel for live Mode Demo sync (PTT lock & emergency alert across tabs)
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(CHANNEL_NAME);
    channelRef.current = ch;

    ch.onmessage = (event: MessageEvent<SyncMessage>) => {
      const msg = event.data;
      if (!msg || msg.senderTabId === tabIdRef.current) return;

      if (msg.type === 'STATE_UPDATE') {
        setStore((prev) => ({
          ...msg.state,
          // Keep each tab's own logged-in user and active group view independent
          currentUserId: prev.currentUserId,
          activeGroupId: prev.activeGroupId,
          settings: prev.settings,
        }));
      } else if (msg.type === 'SPEAKER_START') {
        setActiveSpeaker(msg.payload);
        setStore((cur) => {
          if (cur.settings.backgroundAudioEnabled && cur.currentUserId) {
            playStartBeep(cur.settings.beepEnabled, cur.settings.speakerVolume);
          }
          return cur;
        });
      } else if (msg.type === 'SPEAKER_STOP') {
        setActiveSpeaker((prev) =>
          prev && prev.groupId === msg.groupId && prev.userId === msg.userId ? null : prev
        );
      } else if (msg.type === 'ALERT_SENT') {
        setStore((cur) => {
          const isMember = cur.members.some(
            (m) => m.groupId === msg.alert.groupId && m.userId === cur.currentUserId
          );
          if (isMember) {
            playAlertSound(msg.alert.level, cur.settings.speakerVolume);
            triggerVibration(
              msg.alert.level === 'MERAH' ? [250, 100, 250, 100, 300] : [120, 60, 120],
              cur.settings.vibrateEnabled
            );
            const meta = getAlertMeta(msg.alert.level);
            showToast(
              msg.alert.level === 'MERAH'
                ? 'danger'
                : msg.alert.level === 'KUNING'
                  ? 'warning'
                  : 'success',
              `${meta.label} dari ${msg.alert.senderName} (${msg.alert.senderCallsign}) di ${msg.groupName}`
            );
          }
          return cur;
        });
      }
    };

    return () => {
      ch.close();
      channelRef.current = null;
      if (simTimerRef.current) window.clearTimeout(simTimerRef.current);
      stopSimAudioRef.current?.();
    };
  }, [showToast]);

  const commitStore = useCallback(
    (updater: (prev: SiagaStoreState) => SiagaStoreState, broadcast = true) => {
      setStore((prev) => {
        const next = updater(prev);
        if (broadcast && channelRef.current) {
          channelRef.current.postMessage({
            type: 'STATE_UPDATE',
            state: next,
            senderTabId: tabIdRef.current,
          } satisfies SyncMessage);
        }
        return next;
      });
    },
    []
  );

  const currentUser = store.users.find((u) => u.id === store.currentUserId) || null;
  const activeGroup = store.groups.find((g) => g.id === store.activeGroupId) || null;
  const isMemberOfActiveGroup = Boolean(
    currentUser &&
      activeGroup &&
      store.members.some((m) => m.groupId === activeGroup.id && m.userId === currentUser.id)
  );
  const isAdminOfActiveGroup = Boolean(
    currentUser &&
      activeGroup &&
      store.members.some(
        (m) =>
          m.groupId === activeGroup.id &&
          m.userId === currentUser.id &&
          m.role === 'admin'
      )
  );

  const handleCopyText = useCallback(
    (text: string, label: string) => {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard
          .writeText(text)
          .then(() => showToast('success', label))
          .catch(() => showToast('info', `Salin manual: ${text}`));
      } else {
        showToast('info', `Salin manual: ${text}`);
      }
    },
    [showToast]
  );

  // Auth handlers
  const handleLogin = (email: string, password: string): string | null => {
    const found = store.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (!found) return 'Email belum terdaftar di Mode Demo ini.';
    if (found.passwordLocal && found.passwordLocal !== password) {
      return 'Password tidak cocok. (Password default demo: demo123)';
    }
    commitStore((prev) => ({
      ...prev,
      currentUserId: found.id,
      members: prev.members.map((m) =>
        m.userId === found.id ? { ...m, isOnline: true, lastSeenAt: new Date().toISOString() } : m
      ),
    }));
    showToast('success', `Selamat datang kembali, ${found.fullName}`);
    setScreen('home');
    return null;
  };

  const handleQuickDemoLogin = (userId: string) => {
    const found = store.users.find((u) => u.id === userId);
    if (!found) return;
    commitStore((prev) => ({
      ...prev,
      currentUserId: found.id,
      members: prev.members.map((m) =>
        m.userId === found.id ? { ...m, isOnline: true, lastSeenAt: new Date().toISOString() } : m
      ),
    }));
    showToast('info', `Masuk sebagai ${found.fullName} (Mode Demo)`);
    setScreen('home');
  };

  const handleRegister = (
    payload: Omit<User, 'id' | 'createdAt'> & { passwordLocal: string }
  ): string | null => {
    const exists = store.users.some((u) => u.email.toLowerCase() === payload.email.toLowerCase());
    if (exists) return 'Email sudah terdaftar. Silakan gunakan email lain atau masuk.';

    const newUser: User = {
      ...payload,
      id: makeId('usr'),
      createdAt: new Date().toISOString(),
    };
    // Auto-join default demo group? Better: stay clean on home with option to create or join,
    // so new user experiences the real flow cleanly.
    commitStore((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      currentUserId: newUser.id,
    }));
    showToast('success', `Akun ${newUser.callsign} berhasil dibuat!`);
    setScreen('home');
    return null;
  };

  const handleLogout = () => {
    const uid = store.currentUserId;
    commitStore((prev) => ({
      ...prev,
      currentUserId: null,
      members: uid
        ? prev.members.map((m) =>
            m.userId === uid ? { ...m, isOnline: false, lastSeenAt: new Date().toISOString() } : m
          )
        : prev.members,
    }));
    setActiveSpeaker(null);
    setScreen('login');
    showToast('info', 'Anda telah keluar dari akun.');
  };

  const handleSaveProfile = (updates: Partial<User>) => {
    if (!currentUser) return;
    commitStore((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, ...updates } : u)),
    }));
    showToast('success', 'Profil berhasil diperbarui.');
    setScreen('home');
  };

  // Group handlers
  const handleCreateGroup = (payload: {
    name: string;
    description: string;
    area: string;
    photoUrl?: string;
  }): Group => {
    const existingCodes = new Set(store.groups.map((g) => g.inviteCode));
    let inviteCode = generateInviteCode(6);
    while (existingCodes.has(inviteCode)) {
      inviteCode = generateInviteCode(6);
    }

    const newGroup: Group = {
      id: makeId('grp'),
      name: payload.name,
      description: payload.description,
      area: payload.area,
      photoUrl: payload.photoUrl,
      inviteCode,
      createdBy: currentUser!.id,
      createdAt: new Date().toISOString(),
      currentStatus: 'HIJAU',
    };

    const newMember: GroupMember = {
      id: makeId('mem'),
      groupId: newGroup.id,
      userId: currentUser!.id,
      role: 'admin',
      joinedAt: new Date().toISOString(),
      isOnline: true,
      lastSeenAt: new Date().toISOString(),
      lastAlertLevel: 'HIJAU',
    };

    commitStore((prev) => ({
      ...prev,
      groups: [newGroup, ...prev.groups],
      members: [...prev.members, newMember],
      activeGroupId: newGroup.id,
    }));

    showToast('success', `Group "${newGroup.name}" berhasil dibuat!`);
    return newGroup;
  };

  const handleJoinByCode = (code: string): { ok: boolean; message: string } => {
    if (!currentUser) return { ok: false, message: 'Silakan masuk terlebih dahulu.' };
    const targetGroup = store.groups.find((g) => g.inviteCode.toUpperCase() === code.toUpperCase());
    if (!targetGroup) {
      return { ok: false, message: `Kode undangan "${code}" tidak ditemukan.` };
    }
    const alreadyMember = store.members.some(
      (m) => m.groupId === targetGroup.id && m.userId === currentUser.id
    );
    if (alreadyMember) {
      return { ok: false, message: `Anda sudah menjadi anggota di ${targetGroup.name}.` };
    }
    const alreadyRequested = store.joinRequests.some(
      (r) => r.groupId === targetGroup.id && r.userId === currentUser.id && r.status === 'PENDING'
    );
    if (alreadyRequested) {
      return {
        ok: false,
        message: 'Permintaan bergabung Anda masih menunggu persetujuan Admin Group.',
      };
    }

    const req: JoinRequest = {
      id: makeId('req'),
      groupId: targetGroup.id,
      userId: currentUser.id,
      userName: currentUser.fullName,
      userCallsign: currentUser.callsign,
      userPhone: currentUser.whatsapp,
      userRole: currentUser.role,
      userPhotoUrl: currentUser.photoUrl,
      requestedAt: new Date().toISOString(),
      status: 'PENDING',
    };

    commitStore((prev) => ({
      ...prev,
      joinRequests: [req, ...prev.joinRequests],
    }));

    showToast('success', `Permintaan bergabung ke ${targetGroup.name} terkirim.`);
    return {
      ok: true,
      message: `Permintaan bergabung ke "${targetGroup.name}" berhasil dikirim. Menunggu persetujuan Admin Group (bisa disetujui dari akun Admin di Mode Demo).`,
    };
  };

  const handleApproveRequest = (requestId: string) => {
    const req = store.joinRequests.find((r) => r.id === requestId);
    if (!req) return;
    commitStore((prev) => {
      const userExists = prev.users.some((u) => u.id === req.userId);
      const nextUsers = userExists
        ? prev.users
        : [
            ...prev.users,
            {
              id: req.userId,
              fullName: req.userName,
              callsign: req.userCallsign,
              whatsapp: req.userPhone,
              email: `${req.userCallsign.toLowerCase()}@siagatalkie.demo`,
              passwordLocal: 'demo123',
              address: 'Warga Terdaftar',
              area: activeGroup?.area || 'Lingkungan',
              photoUrl: req.userPhotoUrl,
              role: req.userRole,
              createdAt: new Date().toISOString(),
            },
          ];

      const alreadyMember = prev.members.some(
        (m) => m.groupId === req.groupId && m.userId === req.userId
      );
      const nextMembers = alreadyMember
        ? prev.members
        : [
            ...prev.members,
            {
              id: makeId('mem'),
              groupId: req.groupId,
              userId: req.userId,
              role: 'member' as const,
              joinedAt: new Date().toISOString(),
              isOnline: true,
              lastSeenAt: new Date().toISOString(),
              lastAlertLevel: 'HIJAU' as const,
            },
          ];

      return {
        ...prev,
        users: nextUsers,
        members: nextMembers,
        joinRequests: prev.joinRequests.map((r) =>
          r.id === requestId ? { ...r, status: 'APPROVED' } : r
        ),
      };
    });
    showToast('success', `${req.userName} telah disetujui masuk ke group.`);
  };

  const handleRejectRequest = (requestId: string) => {
    const req = store.joinRequests.find((r) => r.id === requestId);
    commitStore((prev) => ({
      ...prev,
      joinRequests: prev.joinRequests.map((r) =>
        r.id === requestId ? { ...r, status: 'REJECTED' } : r
      ),
    }));
    if (req) showToast('info', `Permintaan ${req.userName} ditolak.`);
  };

  const handleToggleAdmin = (memberId: string) => {
    commitStore((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.id === memberId ? { ...m, role: m.role === 'admin' ? 'member' : 'admin' } : m
      ),
    }));
    showToast('success', 'Peran anggota di group diperbarui.');
  };

  const handleRemoveMember = (memberId: string) => {
    commitStore((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== memberId),
    }));
    showToast('info', 'Anggota telah dikeluarkan dari group.');
  };

  const handleInviteByPhone = (phone: string): { ok: boolean; message: string } => {
    if (!activeGroup || !currentUser) return { ok: false, message: 'Group tidak ditemukan.' };
    const dup = store.phoneInvites.some(
      (i) => i.groupId === activeGroup.id && i.phone === phone
    );
    if (dup) {
      return { ok: false, message: 'Nomor HP ini sudah pernah diundang ke group ini.' };
    }
    const inv: PhoneInvite = {
      id: makeId('inv'),
      groupId: activeGroup.id,
      phone,
      invitedByName: currentUser.fullName,
      createdAt: new Date().toISOString(),
      status: 'DIUNDANG',
    };
    commitStore((prev) => ({
      ...prev,
      phoneInvites: [inv, ...prev.phoneInvites],
    }));
    showToast('success', `Undangan dicatat untuk ${phone}.`);
    return {
      ok: true,
      message: `Undangan Mode Demo berhasil dicatat untuk ${phone}. Kirim kode ${activeGroup.inviteCode} lewat WhatsApp.`,
    };
  };

  // PTT Walkie Talkie handlers
  const handleStartSpeaking = (): boolean => {
    if (!activeGroup || !currentUser) return false;
    if (activeSpeaker && activeSpeaker.groupId === activeGroup.id && activeSpeaker.userId !== currentUser.id) {
      return false;
    }
    const nextSpeaker: ActiveSpeakerState = {
      groupId: activeGroup.id,
      userId: currentUser.id,
      userName: currentUser.fullName,
      userCallsign: currentUser.callsign,
      startedAt: Date.now(),
    };
    setActiveSpeaker(nextSpeaker);
    channelRef.current?.postMessage({
      type: 'SPEAKER_START',
      payload: nextSpeaker,
      senderTabId: tabIdRef.current,
    } satisfies SyncMessage);
    return true;
  };

  const handleStopSpeaking = (payload: {
    durationSec: number;
    audioDataUrl?: string;
    isSimulated: boolean;
    note?: string;
  }) => {
    if (!activeGroup || !currentUser) return;
    setActiveSpeaker(null);
    channelRef.current?.postMessage({
      type: 'SPEAKER_STOP',
      groupId: activeGroup.id,
      userId: currentUser.id,
      senderTabId: tabIdRef.current,
    } satisfies SyncMessage);

    const newBroadcast: VoiceBroadcast = {
      id: makeId('vc'),
      groupId: activeGroup.id,
      senderId: currentUser.id,
      senderName: currentUser.fullName,
      senderCallsign: currentUser.callsign,
      senderPhotoUrl: currentUser.photoUrl,
      durationSec: payload.durationSec,
      createdAt: new Date().toISOString(),
      audioDataUrl: payload.audioDataUrl,
      isSimulated: payload.isSimulated,
      note: payload.note,
    };

    commitStore((prev) => ({
      ...prev,
      voiceBroadcasts: [newBroadcast, ...prev.voiceBroadcasts],
    }));

    showToast('success', `Siaran suara (${payload.durationSec} dtk) terkirim ke ${activeGroup.name}.`);
  };

  const handleSimulateMemberSpeaking = () => {
    if (!activeGroup || !currentUser) return;
    const otherMember = store.members.find(
      (m) => m.groupId === activeGroup.id && m.userId !== currentUser.id
    );
    const speakerUser =
      (otherMember && store.users.find((u) => u.id === otherMember.userId)) ||
      store.users.find((u) => u.id !== currentUser.id) ||
      currentUser;

    const simState: ActiveSpeakerState = {
      groupId: activeGroup.id,
      userId: speakerUser.id === currentUser.id ? 'sim-petugas' : speakerUser.id,
      userName: speakerUser.id === currentUser.id ? 'Budi Santoso' : speakerUser.fullName,
      userCallsign: speakerUser.id === currentUser.id ? 'GARUDA-02' : speakerUser.callsign,
      startedAt: Date.now(),
      isDemoSimulated: true,
    };

    setActiveSpeaker(simState);
    playStartBeep(store.settings.beepEnabled, store.settings.speakerVolume);
    triggerVibration(70, store.settings.vibrateEnabled);
    showToast('warning', `${simState.userName} sedang bicara — tombol PTT terkunci sementara.`);

    stopSimAudioRef.current?.();
    stopSimAudioRef.current = playSimulatedRadioPlayback(3, store.settings.speakerVolume);

    if (simTimerRef.current) window.clearTimeout(simTimerRef.current);
    simTimerRef.current = window.setTimeout(() => {
      setActiveSpeaker(null);
      playEndBeep(store.settings.beepEnabled, store.settings.speakerVolume);
      const vc: VoiceBroadcast = {
        id: makeId('vc'),
        groupId: activeGroup.id,
        senderId: simState.userId,
        senderName: simState.userName,
        senderCallsign: simState.userCallsign,
        senderPhotoUrl: speakerUser.id === currentUser.id ? undefined : speakerUser.photoUrl,
        durationSec: 3,
        createdAt: new Date().toISOString(),
        isSimulated: true,
        note: 'Simulasi laporan masuk: situasi depan pos ronda terpantau aman.',
      };
      commitStore((prev) => ({
        ...prev,
        voiceBroadcasts: [vc, ...prev.voiceBroadcasts],
      }));
    }, 3200);
  };

  // Alert handlers
  const handleSendAlert = (payload: {
    level: AlertLevel;
    note: string;
    latitude?: number;
    longitude?: number;
    locationLabel?: string;
  }) => {
    if (!activeGroup || !currentUser) return;
    const newAlert: Alert = {
      id: makeId('alrt'),
      groupId: activeGroup.id,
      senderId: currentUser.id,
      senderName: currentUser.fullName,
      senderCallsign: currentUser.callsign,
      senderPhotoUrl: currentUser.photoUrl,
      level: payload.level,
      note: payload.note,
      latitude: payload.latitude,
      longitude: payload.longitude,
      locationLabel: payload.locationLabel,
      createdAt: new Date().toISOString(),
      status: 'AKTIF',
    };

    commitStore((prev) => ({
      ...prev,
      alerts: [newAlert, ...prev.alerts],
      groups: prev.groups.map((g) =>
        g.id === activeGroup.id
          ? { ...g, currentStatus: payload.level, activeAlertId: newAlert.id }
          : g
      ),
      members: prev.members.map((m) =>
        m.groupId === activeGroup.id && m.userId === currentUser.id
          ? { ...m, lastAlertLevel: payload.level, lastSeenAt: new Date().toISOString() }
          : m
      ),
    }));

    playAlertSound(payload.level, store.settings.speakerVolume);
    triggerVibration(
      payload.level === 'MERAH' ? [250, 90, 250, 90, 300] : [120, 60, 120],
      store.settings.vibrateEnabled
    );

    channelRef.current?.postMessage({
      type: 'ALERT_SENT',
      alert: newAlert,
      groupName: activeGroup.name,
      senderTabId: tabIdRef.current,
    } satisfies SyncMessage);

    const meta = getAlertMeta(payload.level);
    showToast(
      payload.level === 'MERAH'
        ? 'danger'
        : payload.level === 'KUNING'
          ? 'warning'
          : 'success',
      `Alert ${meta.shortLabel} (${meta.label}) dikirim ke seluruh anggota ${activeGroup.name}.`
    );
  };

  const handleResolveAlert = (alertId: string) => {
    if (!activeGroup || !currentUser || !isAdminOfActiveGroup) return;
    commitStore((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) =>
        a.id === alertId
          ? {
              ...a,
              status: 'DITANGANI',
              resolvedBy: currentUser.id,
              resolvedByName: currentUser.fullName,
              resolvedAt: new Date().toISOString(),
            }
          : a
      ),
      groups: prev.groups.map((g) =>
        g.id === activeGroup.id
          ? { ...g, currentStatus: 'HIJAU', activeAlertId: undefined }
          : g
      ),
    }));
    playAlertSound('HIJAU', store.settings.speakerVolume);
    showToast('success', 'Alert ditandai Sudah Ditangani. Status group kembali HIJAU (AMAN).');
  };

  const handleUpdateSettings = (next: AppSettings) => {
    commitStore((prev) => ({ ...prev, settings: next }), false);
  };

  const handleResetDemoData = () => {
    const fresh = createInitialDemoState();
    fresh.currentUserId = store.currentUserId;
    const validUser = fresh.users.some((u) => u.id === fresh.currentUserId);
    if (!validUser) fresh.currentUserId = fresh.users[0].id;
    commitStore(() => fresh);
    showToast('success', 'Data Mode Demo telah dikembalikan ke awal.');
    setScreen('home');
  };

  // Screen router
  const renderScreen = () => {
    if (screen === 'splash') {
      return (
        <SplashScreen
          hasSession={Boolean(currentUser)}
          onFinish={() => setScreen(currentUser ? 'home' : 'login')}
        />
      );
    }

    if (screen === 'register') {
      return (
        <RegisterScreen
          onRegister={handleRegister}
          onBackToLogin={() => setScreen('login')}
        />
      );
    }

    if (!currentUser || screen === 'login') {
      return (
        <LoginScreen
          demoUsers={store.users}
          onLogin={handleLogin}
          onQuickDemoLogin={handleQuickDemoLogin}
          onGoRegister={() => setScreen('register')}
        />
      );
    }

    if (screen === 'create-group') {
      return (
        <CreateGroupScreen
          onBack={() => setScreen('home')}
          onCreate={handleCreateGroup}
        />
      );
    }

    if (screen === 'join-group') {
      return (
        <JoinGroupScreen
          availableGroups={store.groups}
          onBack={() => setScreen('home')}
          onJoinByCode={handleJoinByCode}
        />
      );
    }

    if (screen === 'profile') {
      return (
        <ProfileScreen
          user={currentUser}
          onBack={() => setScreen('home')}
          onSaveProfile={handleSaveProfile}
          onLogout={handleLogout}
        />
      );
    }

    if (screen === 'settings') {
      return (
        <SettingsScreen
          settings={store.settings}
          onBack={() => setScreen(activeGroup && isMemberOfActiveGroup ? 'home' : 'home')}
          onUpdateSettings={handleUpdateSettings}
          onResetDemoData={handleResetDemoData}
          onCopyText={handleCopyText}
        />
      );
    }

    // Group-scoped screens require valid group membership
    if (activeGroup && isMemberOfActiveGroup) {
      if (screen === 'group-members') {
        return (
          <GroupMembersScreen
            group={activeGroup}
            currentUser={currentUser}
            members={store.members}
            users={store.users}
            joinRequests={store.joinRequests}
            onBack={() => setScreen('group-main')}
            onOpenInvite={() => setScreen('group-invite')}
            onApproveRequest={handleApproveRequest}
            onRejectRequest={handleRejectRequest}
            onToggleAdmin={handleToggleAdmin}
            onRemoveMember={handleRemoveMember}
          />
        );
      }

      if (screen === 'group-invite') {
        return (
          <InviteMembersScreen
            group={activeGroup}
            isAdmin={isAdminOfActiveGroup}
            phoneInvites={store.phoneInvites}
            onBack={() => setScreen('group-main')}
            onInviteByPhone={handleInviteByPhone}
            onCopyText={handleCopyText}
          />
        );
      }

      if (screen === 'voice-history') {
        return (
          <VoiceHistoryScreen
            group={activeGroup}
            voiceBroadcasts={store.voiceBroadcasts}
            settings={store.settings}
            onBack={() => setScreen('group-main')}
          />
        );
      }

      if (screen === 'alert-history') {
        return (
          <AlertHistoryScreen
            group={activeGroup}
            alerts={store.alerts}
            isAdmin={isAdminOfActiveGroup}
            onBack={() => setScreen('group-main')}
            onResolveAlert={handleResolveAlert}
          />
        );
      }

      if (screen === 'group-main') {
        const pendingRequestCount = store.joinRequests.filter(
          (r) => r.groupId === activeGroup.id && r.status === 'PENDING'
        ).length;

        return (
          <GroupMainScreen
            group={activeGroup}
            currentUser={currentUser}
            members={store.members}
            users={store.users}
            voiceBroadcasts={store.voiceBroadcasts}
            alerts={store.alerts}
            settings={store.settings}
            activeSpeaker={activeSpeaker}
            pendingRequestCount={pendingRequestCount}
            onBackHome={() => setScreen('home')}
            onOpenMembers={() => setScreen('group-members')}
            onOpenInvite={() => setScreen('group-invite')}
            onOpenVoiceHistory={() => setScreen('voice-history')}
            onOpenAlertHistory={() => setScreen('alert-history')}
            onStartSpeaking={handleStartSpeaking}
            onStopSpeaking={handleStopSpeaking}
            onSendAlert={handleSendAlert}
            onResolveAlert={handleResolveAlert}
            onSimulateMemberSpeaking={handleSimulateMemberSpeaking}
            onNotify={showToast}
          />
        );
      }
    }

    return (
      <HomeScreen
        currentUser={currentUser}
        groups={store.groups}
        members={store.members}
        alerts={store.alerts}
        onOpenGroup={(groupId) => {
          commitStore((prev) => ({ ...prev, activeGroupId: groupId }), false);
          setScreen('group-main');
        }}
        onCreateGroup={() => setScreen('create-group')}
        onJoinGroup={() => setScreen('join-group')}
        onOpenProfile={() => setScreen('profile')}
        onOpenSettings={() => setScreen('settings')}
      />
    );
  };

  return (
    <>
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      {renderScreen()}
      <OfflineIndicator />
    </>
  );
}
