import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseAuthUser } from 'firebase/auth';
import { auth, getFirebaseErrorMessage } from './lib/firebase';
import {
  acquireSpeakerLockOnline,
  approveJoinRequestOnline,
  createGroupOnline,
  createPhoneInviteOnline,
  loadUserProfileOnline,
  rejectJoinRequestOnline,
  releaseSpeakerLockOnline,
  removeMemberOnline,
  requestJoinByInviteCodeOnline,
  resolveAlertOnline,
  saveUserProfileOnline,
  sendAlertOnline,
  sendVoiceBroadcastOnline,
  signInWithGoogleOnline,
  signOutOnline,
  subscribeAlertsOnline,
  subscribeGroupMembersOnline,
  subscribeGroupOnline,
  subscribeJoinRequestsOnline,
  subscribeMyMembershipsOnline,
  subscribePhoneInvitesOnline,
  subscribeVoiceBroadcastsOnline,
  toggleMemberAdminOnline,
  updateMemberPresenceOnline,
  type OnlineMembershipItem,
} from './services/siagaFirestore';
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
  UserRole,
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
import { CompleteProfileScreen } from './screens/CompleteProfileScreen';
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
import { ErrorBoundary } from './components/ErrorBoundary';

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

function SiagaTalkieApp() {
  // Local Demo store
  const [store, setStore] = useState<SiagaStoreState>(loadInitialState);
  const [screen, setScreen] = useState<ScreenName>('splash');
  const [activeSpeaker, setActiveSpeaker] = useState<ActiveSpeakerState | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Firebase Online state
  const [fbReady, setFbReady] = useState(false);
  const [fbAuthUser, setFbAuthUser] = useState<FirebaseAuthUser | null>(null);
  const [fbProfile, setFbProfile] = useState<User | null>(null);
  const [fbNeedsOnboarding, setFbNeedsOnboarding] = useState(false);
  const [fbSavingProfile, setFbSavingProfile] = useState(false);

  const [fbMemberships, setFbMemberships] = useState<OnlineMembershipItem[]>([]);
  const [fbActiveGroupId, setFbActiveGroupId] = useState<string | null>(null);
  const [fbActiveGroup, setFbActiveGroup] = useState<Group | null>(null);
  const [fbGroupMembers, setFbGroupMembers] = useState<GroupMember[]>([]);
  const [fbGroupUsers, setFbGroupUsers] = useState<User[]>([]);
  const [fbJoinRequests, setFbJoinRequests] = useState<JoinRequest[]>([]);
  const [fbPhoneInvites, setFbPhoneInvites] = useState<PhoneInvite[]>([]);
  const [fbVoiceBroadcasts, setFbVoiceBroadcasts] = useState<VoiceBroadcast[]>([]);
  const [fbAlerts, setFbAlerts] = useState<Alert[]>([]);
  const [fbSpeaker, setFbSpeaker] = useState<ActiveSpeakerState | null>(null);

  const isOnlineMode = Boolean(fbAuthUser);

  const tabIdRef = useRef<string>(makeId('tab'));
  const channelRef = useRef<BroadcastChannel | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const simTimerRef = useRef<number | null>(null);
  const stopSimAudioRef = useRef<(() => void) | null>(null);
  const lastOnlineAlertIdRef = useRef<string | null>(null);

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    setToast({ id: makeId('toast'), type, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4600);
  }, []);

  // Persist local demo state & settings
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // ignore quota errors
    }
  }, [store]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbAuthUser(user);
      if (!user) {
        setFbProfile(null);
        setFbNeedsOnboarding(false);
        setFbMemberships([]);
        setFbActiveGroupId(null);
        setFbActiveGroup(null);
        setFbReady(true);
        return;
      }
      try {
        const profile = await loadUserProfileOnline(user.uid);
        if (profile) {
          setFbProfile(profile);
          setFbNeedsOnboarding(false);
        } else {
          setFbProfile(null);
          setFbNeedsOnboarding(true);
        }
      } catch (err) {
        showToast('warning', getFirebaseErrorMessage(err));
      } finally {
        setFbReady(true);
      }
    });
    return unsub;
  }, [showToast]);

  // Subscribe to current user's joined groups (memberships mirror)
  const fbUid = fbAuthUser?.uid || null;
  useEffect(() => {
    if (!fbReady || !fbUid || !fbProfile) {
      setFbMemberships([]);
      return;
    }
    const unsub = subscribeMyMembershipsOnline(fbUid, (items) => {
      setFbMemberships(items);
    });
    return unsub;
  }, [fbReady, fbUid, fbProfile]);

  // Subscribe to active group real-time streams (status, members, voices, alerts, invites)
  const isOnlineAdmin = Boolean(
    fbUid &&
      fbGroupMembers.some((m) => m.userId === fbUid && m.role === 'admin')
  );

  useEffect(() => {
    if (!fbReady || !fbUid || !fbProfile || !fbActiveGroupId) {
      setFbActiveGroup(null);
      setFbGroupMembers([]);
      setFbGroupUsers([]);
      setFbVoiceBroadcasts([]);
      setFbAlerts([]);
      setFbSpeaker(null);
      return;
    }

    // Mark presence online
    void updateMemberPresenceOnline(fbActiveGroupId, fbUid, true);

    const unsubGroup = subscribeGroupOnline(fbActiveGroupId, (grp, speaker) => {
      setFbActiveGroup(grp);
      if (speaker && grp) {
        setFbSpeaker({
          groupId: grp.id,
          userId: speaker.id,
          userName: speaker.name,
          userCallsign: speaker.callsign,
          startedAt: Date.now(),
        });
      } else {
        setFbSpeaker(null);
      }
    });

    const unsubMembers = subscribeGroupMembersOnline(fbActiveGroupId, (members, users) => {
      setFbGroupMembers(members);
      setFbGroupUsers(users);
    });

    const unsubVoices = subscribeVoiceBroadcastsOnline(fbActiveGroupId, (items) => {
      setFbVoiceBroadcasts(items);
    });

    const unsubAlerts = subscribeAlertsOnline(fbActiveGroupId, (items) => {
      setFbAlerts(items);
      const newest = items[0];
      if (
        newest &&
        newest.status === 'AKTIF' &&
        newest.senderId !== fbUid &&
        lastOnlineAlertIdRef.current &&
        lastOnlineAlertIdRef.current !== newest.id
      ) {
        setStore((cur) => {
          playAlertSound(newest.level, cur.settings.speakerVolume);
          triggerVibration(
            newest.level === 'MERAH' ? [250, 100, 250, 100, 300] : [120, 60, 120],
            cur.settings.vibrateEnabled
          );
          return cur;
        });
        const meta = getAlertMeta(newest.level);
        showToast(
          newest.level === 'MERAH'
            ? 'danger'
            : newest.level === 'KUNING'
              ? 'warning'
              : 'success',
          `${meta.label} dari ${newest.senderName} (${newest.senderCallsign}): ${newest.note}`
        );
      }
      if (newest) {
        lastOnlineAlertIdRef.current = newest.id;
      }
    });

    return () => {
      lastOnlineAlertIdRef.current = null;
      void updateMemberPresenceOnline(fbActiveGroupId, fbUid, false);
      unsubGroup();
      unsubMembers();
      unsubVoices();
      unsubAlerts();
    };
  }, [fbReady, fbUid, fbProfile, fbActiveGroupId, showToast]);

  // Subscribe to Admin-only subcollections (joinRequests & phoneInvites)
  useEffect(() => {
    if (!fbReady || !fbUid || !fbActiveGroupId || !isOnlineAdmin) {
      setFbJoinRequests([]);
      setFbPhoneInvites([]);
      return;
    }
    const unsubReq = subscribeJoinRequestsOnline(fbActiveGroupId, setFbJoinRequests);
    const unsubInv = subscribePhoneInvitesOnline(fbActiveGroupId, setFbPhoneInvites);
    return () => {
      unsubReq();
      unsubInv();
    };
  }, [fbReady, fbUid, fbActiveGroupId, isOnlineAdmin]);

  // Cross-tab BroadcastChannel ONLY for Mode Demo local simulation
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(CHANNEL_NAME);
    channelRef.current = ch;

    ch.onmessage = (event: MessageEvent<SyncMessage>) => {
      const msg = event.data;
      if (!msg || msg.senderTabId === tabIdRef.current || isOnlineMode) return;

      if (msg.type === 'STATE_UPDATE') {
        setStore((prev) => ({
          ...msg.state,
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
  }, [showToast, isOnlineMode]);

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

  // Build home group summaries for online memberships
  const fbHomeGroups: Group[] = fbMemberships.map((m) => ({
    id: m.groupId,
    name: m.groupName,
    description: `Group keamanan online (${m.role === 'admin' ? 'Admin' : 'Anggota'})`,
    area: m.groupArea,
    inviteCode: fbActiveGroup?.id === m.groupId ? fbActiveGroup.inviteCode : 'ONLINE',
    createdBy: '',
    createdAt: m.joinedAt,
    currentStatus: fbActiveGroup?.id === m.groupId ? fbActiveGroup.currentStatus : 'HIJAU',
  }));

  const fbHomeMembers: GroupMember[] = fbMemberships.map((m) => ({
    id: `${m.groupId}-${m.userId}`,
    groupId: m.groupId,
    userId: m.userId,
    role: m.role,
    joinedAt: m.joinedAt,
    isOnline: true,
    lastSeenAt: m.updatedAt,
    lastAlertLevel: 'HIJAU',
  }));

  const currentUser = isOnlineMode
    ? fbProfile
    : store.users.find((u) => u.id === store.currentUserId) || null;

  const activeGroup = isOnlineMode
    ? fbActiveGroup
    : store.groups.find((g) => g.id === store.activeGroupId) || null;

  const activeMembers = isOnlineMode ? fbGroupMembers : store.members;
  const activeUsers = isOnlineMode ? fbGroupUsers : store.users;
  const activeVoices = isOnlineMode ? fbVoiceBroadcasts : store.voiceBroadcasts;
  const activeAlerts = isOnlineMode ? fbAlerts : store.alerts;
  const activeJoinRequests = isOnlineMode ? fbJoinRequests : store.joinRequests;
  const activePhoneInvites = isOnlineMode ? fbPhoneInvites : store.phoneInvites;
  const currentSpeaker = isOnlineMode ? fbSpeaker : activeSpeaker;

  const isMemberOfActiveGroup = Boolean(
    currentUser &&
      activeGroup &&
      activeMembers.some((m) => m.groupId === activeGroup.id && m.userId === currentUser.id)
  );
  const isAdminOfActiveGroup = Boolean(
    currentUser &&
      activeGroup &&
      activeMembers.some(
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

  // ---------- Auth Handlers ----------
  const handleGoogleLogin = async (): Promise<string | null> => {
    try {
      const cred = await signInWithGoogleOnline();
      const profile = await loadUserProfileOnline(cred.user.uid);
      if (profile) {
        setFbProfile(profile);
        setFbNeedsOnboarding(false);
        showToast('success', `Terhubung online sebagai ${profile.fullName}`);
        setScreen('home');
      } else {
        setFbNeedsOnboarding(true);
        showToast('info', 'Login berhasil! Lengkapi profil singkat Anda.');
      }
      return null;
    } catch (err) {
      return getFirebaseErrorMessage(err);
    }
  };

  const handleCompleteOnboarding = async (payload: {
    fullName: string;
    callsign: string;
    whatsapp: string;
    address: string;
    area: string;
    role: UserRole;
  }): Promise<string | null> => {
    if (!fbAuthUser) return 'Sesi login tidak ditemukan.';
    setFbSavingProfile(true);
    try {
      await saveUserProfileOnline(
        fbAuthUser.uid,
        {
          ...payload,
          email: fbAuthUser.email || '',
          photoUrl: fbAuthUser.photoURL || undefined,
        },
        true
      );
      const profile = await loadUserProfileOnline(fbAuthUser.uid);
      setFbProfile(profile);
      setFbNeedsOnboarding(false);
      showToast('success', 'Profil online berhasil disimpan!');
      setScreen('home');
      return null;
    } catch (err) {
      return getFirebaseErrorMessage(err);
    } finally {
      setFbSavingProfile(false);
    }
  };

  const handleLoginDemo = (email: string, password: string): string | null => {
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
    showToast('info', `Masuk Mode Demo sebagai ${found.fullName}`);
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
    showToast('info', `Masuk sebagai ${found.fullName} (Mode Demo Lokal)`);
    setScreen('home');
  };

  const handleRegisterDemo = (
    payload: Omit<User, 'id' | 'createdAt'> & { passwordLocal: string }
  ): string | null => {
    const exists = store.users.some((u) => u.email.toLowerCase() === payload.email.toLowerCase());
    if (exists) return 'Email sudah terdaftar. Silakan gunakan email lain atau masuk.';
    const newUser: User = {
      ...payload,
      id: makeId('usr'),
      createdAt: new Date().toISOString(),
    };
    commitStore((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      currentUserId: newUser.id,
    }));
    showToast('success', `Akun demo ${newUser.callsign} berhasil dibuat!`);
    setScreen('home');
    return null;
  };

  const handleLogout = async () => {
    if (isOnlineMode) {
      if (fbActiveGroupId && fbUid) {
        await updateMemberPresenceOnline(fbActiveGroupId, fbUid, false);
      }
      await signOutOnline();
      setFbProfile(null);
      setFbActiveGroupId(null);
      setFbActiveGroup(null);
      setScreen('login');
      showToast('info', 'Anda telah keluar dari akun Google.');
      return;
    }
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

  const handleSaveProfile = async (updates: Partial<User>) => {
    if (!currentUser) return;
    if (isOnlineMode && fbAuthUser) {
      try {
        await saveUserProfileOnline(
          fbAuthUser.uid,
          {
            fullName: updates.fullName || currentUser.fullName,
            callsign: updates.callsign || currentUser.callsign,
            role: updates.role || currentUser.role,
            area: updates.area || currentUser.area,
            whatsapp: updates.whatsapp || currentUser.whatsapp,
            address: updates.address || currentUser.address,
            email: currentUser.email,
            photoUrl: updates.photoUrl ?? currentUser.photoUrl,
          },
          false
        );
        const refreshed = await loadUserProfileOnline(fbAuthUser.uid);
        if (refreshed) setFbProfile(refreshed);
        showToast('success', 'Profil online berhasil diperbarui.');
        setScreen('home');
      } catch (err) {
        showToast('danger', getFirebaseErrorMessage(err));
      }
      return;
    }
    commitStore((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, ...updates } : u)),
    }));
    showToast('success', 'Profil berhasil diperbarui.');
    setScreen('home');
  };

  // ---------- Group Handlers ----------
  const handleCreateGroup = async (payload: {
    name: string;
    description: string;
    area: string;
    photoUrl?: string;
  }): Promise<Group | null> => {
    if (!currentUser) return null;
    if (isOnlineMode) {
      try {
        const grp = await createGroupOnline(currentUser, payload);
        setFbActiveGroupId(grp.id);
        showToast('success', `Group online "${grp.name}" berhasil dibuat!`);
        return grp;
      } catch (err) {
        showToast('danger', getFirebaseErrorMessage(err));
        return null;
      }
    }

    const existingCodes = new Set(store.groups.map((g) => g.inviteCode));
    let inviteCode = generateInviteCode(6);
    while (existingCodes.has(inviteCode)) inviteCode = generateInviteCode(6);

    const newGroup: Group = {
      id: makeId('grp'),
      name: payload.name,
      description: payload.description,
      area: payload.area,
      photoUrl: payload.photoUrl,
      inviteCode,
      createdBy: currentUser.id,
      createdAt: new Date().toISOString(),
      currentStatus: 'HIJAU',
    };

    const newMember: GroupMember = {
      id: makeId('mem'),
      groupId: newGroup.id,
      userId: currentUser.id,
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

  const handleJoinByCode = async (code: string): Promise<{ ok: boolean; message: string }> => {
    if (!currentUser) return { ok: false, message: 'Silakan masuk terlebih dahulu.' };
    if (isOnlineMode) {
      try {
        const res = await requestJoinByInviteCodeOnline(currentUser, code);
        showToast(res.ok ? 'success' : 'warning', res.message);
        return res;
      } catch (err) {
        const msg = getFirebaseErrorMessage(err);
        showToast('danger', msg);
        return { ok: false, message: msg };
      }
    }

    const targetGroup = store.groups.find((g) => g.inviteCode.toUpperCase() === code.toUpperCase());
    if (!targetGroup) return { ok: false, message: `Kode undangan "${code}" tidak ditemukan.` };
    const alreadyMember = store.members.some(
      (m) => m.groupId === targetGroup.id && m.userId === currentUser.id
    );
    if (alreadyMember) return { ok: false, message: `Anda sudah menjadi anggota di ${targetGroup.name}.` };
    const alreadyRequested = store.joinRequests.some(
      (r) => r.groupId === targetGroup.id && r.userId === currentUser.id && r.status === 'PENDING'
    );
    if (alreadyRequested) return { ok: false, message: 'Permintaan Anda masih menunggu persetujuan Admin.' };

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
    commitStore((prev) => ({ ...prev, joinRequests: [req, ...prev.joinRequests] }));
    showToast('success', `Permintaan bergabung ke ${targetGroup.name} terkirim.`);
    return {
      ok: true,
      message: `Permintaan bergabung ke "${targetGroup.name}" berhasil dikirim (Mode Demo).`,
    };
  };

  const handleApproveRequest = async (requestId: string) => {
    const req = activeJoinRequests.find((r) => r.id === requestId);
    if (!req || !activeGroup) return;
    if (isOnlineMode) {
      try {
        await approveJoinRequestOnline(activeGroup, req);
        showToast('success', `${req.userName} disetujui masuk ke ${activeGroup.name}.`);
      } catch (err) {
        showToast('danger', getFirebaseErrorMessage(err));
      }
      return;
    }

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
              area: activeGroup.area,
              photoUrl: req.userPhotoUrl,
              role: req.userRole,
              createdAt: new Date().toISOString(),
            },
          ];
      const alreadyMember = prev.members.some(
        (m) => m.groupId === req.groupId && m.userId === req.userId
      );
      return {
        ...prev,
        users: nextUsers,
        members: alreadyMember
          ? prev.members
          : [
              ...prev.members,
              {
                id: makeId('mem'),
                groupId: req.groupId,
                userId: req.userId,
                role: 'member',
                joinedAt: new Date().toISOString(),
                isOnline: true,
                lastSeenAt: new Date().toISOString(),
                lastAlertLevel: 'HIJAU',
              },
            ],
        joinRequests: prev.joinRequests.map((r) =>
          r.id === requestId ? { ...r, status: 'APPROVED' } : r
        ),
      };
    });
    showToast('success', `${req.userName} telah disetujui masuk ke group.`);
  };

  const handleRejectRequest = async (requestId: string) => {
    const req = activeJoinRequests.find((r) => r.id === requestId);
    if (isOnlineMode && activeGroup) {
      try {
        await rejectJoinRequestOnline(activeGroup.id, requestId);
        if (req) showToast('info', `Permintaan ${req.userName} ditolak.`);
      } catch (err) {
        showToast('danger', getFirebaseErrorMessage(err));
      }
      return;
    }
    commitStore((prev) => ({
      ...prev,
      joinRequests: prev.joinRequests.map((r) =>
        r.id === requestId ? { ...r, status: 'REJECTED' } : r
      ),
    }));
    if (req) showToast('info', `Permintaan ${req.userName} ditolak.`);
  };

  const handleToggleAdmin = async (memberId: string) => {
    if (isOnlineMode && activeGroup) {
      const target = fbGroupMembers.find((m) => m.id === memberId);
      if (!target) return;
      try {
        await toggleMemberAdminOnline(
          activeGroup,
          target.userId,
          target.role === 'admin' ? 'member' : 'admin'
        );
        showToast('success', 'Peran anggota di group diperbarui.');
      } catch (err) {
        showToast('danger', getFirebaseErrorMessage(err));
      }
      return;
    }
    commitStore((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.id === memberId ? { ...m, role: m.role === 'admin' ? 'member' : 'admin' } : m
      ),
    }));
    showToast('success', 'Peran anggota di group diperbarui.');
  };

  const handleRemoveMember = async (memberId: string) => {
    if (isOnlineMode && activeGroup) {
      try {
        await removeMemberOnline(activeGroup.id, memberId);
        showToast('info', 'Anggota telah dikeluarkan dari group.');
      } catch (err) {
        showToast('danger', getFirebaseErrorMessage(err));
      }
      return;
    }
    commitStore((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== memberId),
    }));
    showToast('info', 'Anggota telah dikeluarkan dari group.');
  };

  const handleInviteByPhone = async (phone: string): Promise<{ ok: boolean; message: string }> => {
    if (!activeGroup || !currentUser) return { ok: false, message: 'Group tidak ditemukan.' };
    if (isOnlineMode) {
      try {
        await createPhoneInviteOnline(activeGroup.id, currentUser, phone);
        showToast('success', `Undangan online dicatat untuk ${phone}.`);
        return {
          ok: true,
          message: `Undangan tersimpan! Bagikan kode ${activeGroup.inviteCode} atau QR Code ke WhatsApp ${phone}.`,
        };
      } catch (err) {
        return { ok: false, message: getFirebaseErrorMessage(err) };
      }
    }
    const dup = store.phoneInvites.some((i) => i.groupId === activeGroup.id && i.phone === phone);
    if (dup) return { ok: false, message: 'Nomor HP ini sudah pernah diundang.' };
    const inv: PhoneInvite = {
      id: makeId('inv'),
      groupId: activeGroup.id,
      phone,
      invitedByName: currentUser.fullName,
      createdAt: new Date().toISOString(),
      status: 'DIUNDANG',
    };
    commitStore((prev) => ({ ...prev, phoneInvites: [inv, ...prev.phoneInvites] }));
    showToast('success', `Undangan dicatat untuk ${phone}.`);
    return {
      ok: true,
      message: `Undangan Mode Demo dicatat untuk ${phone}. Kirim kode ${activeGroup.inviteCode} lewat WhatsApp.`,
    };
  };

  // ---------- PTT Walkie Talkie Handlers ----------
  const handleStartSpeaking = async (): Promise<boolean> => {
    if (!activeGroup || !currentUser) return false;
    if (isOnlineMode) {
      try {
        const ok = await acquireSpeakerLockOnline(activeGroup.id, currentUser);
        if (!ok) {
          showToast('warning', 'Kanal sedang dipakai anggota lain, tunggu sebentar.');
        }
        return ok;
      } catch (err) {
        showToast('danger', getFirebaseErrorMessage(err));
        return false;
      }
    }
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
    audioBlob?: Blob;
    isSimulated: boolean;
    note?: string;
  }) => {
    if (!activeGroup || !currentUser) return;
    if (isOnlineMode) {
      void releaseSpeakerLockOnline(activeGroup.id, currentUser.id);
      void sendVoiceBroadcastOnline(activeGroup.id, currentUser, {
        durationSec: payload.durationSec,
        audioBlob: payload.audioBlob,
        isSimulated: payload.isSimulated,
        note: payload.note,
      })
        .then(() => {
          showToast('success', `Siaran suara (${payload.durationSec} dtk) terkirim online.`);
        })
        .catch((err) => {
          showToast('danger', getFirebaseErrorMessage(err));
        });
      return;
    }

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
    if (isOnlineMode) {
      showToast('info', 'Dalam mode Online Firebase, anggota lain bisa langsung menekan PTT dari HP mereka.');
      return;
    }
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

  // ---------- Alert Handlers ----------
  const handleSendAlert = (payload: {
    level: AlertLevel;
    note: string;
    latitude?: number;
    longitude?: number;
    locationLabel?: string;
  }) => {
    if (!activeGroup || !currentUser) return;
    playAlertSound(payload.level, store.settings.speakerVolume);
    triggerVibration(
      payload.level === 'MERAH' ? [250, 90, 250, 90, 300] : [120, 60, 120],
      store.settings.vibrateEnabled
    );

    if (isOnlineMode) {
      void sendAlertOnline(activeGroup.id, currentUser, payload)
        .then(() => {
          const meta = getAlertMeta(payload.level);
          showToast(
            payload.level === 'MERAH'
              ? 'danger'
              : payload.level === 'KUNING'
                ? 'warning'
                : 'success',
            `Alert online ${meta.shortLabel} (${meta.label}) terkirim ke seluruh anggota ${activeGroup.name}.`
          );
        })
        .catch((err) => {
          showToast('danger', getFirebaseErrorMessage(err));
        });
      return;
    }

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
    if (isOnlineMode) {
      void resolveAlertOnline(activeGroup.id, currentUser, alertId)
        .then(() => {
          playAlertSound('HIJAU', store.settings.speakerVolume);
          showToast('success', 'Alert ditandai Sudah Ditangani. Status group kembali HIJAU.');
        })
        .catch((err) => {
          showToast('danger', getFirebaseErrorMessage(err));
        });
      return;
    }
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
    if (!isOnlineMode) setScreen('home');
  };

  // ---------- Render Router ----------
  const renderScreen = () => {
    if (screen === 'splash') {
      return (
        <SplashScreen
          hasSession={Boolean(currentUser)}
          onFinish={() => setScreen(currentUser ? 'home' : 'login')}
        />
      );
    }

    if (fbAuthUser && fbNeedsOnboarding) {
      return (
        <CompleteProfileScreen
          defaultName={fbAuthUser.displayName || 'Warga'}
          email={fbAuthUser.email || ''}
          photoUrl={fbAuthUser.photoURL || undefined}
          saving={fbSavingProfile}
          onSave={handleCompleteOnboarding}
          onLogout={handleLogout}
        />
      );
    }

    if (screen === 'register' && !isOnlineMode) {
      return (
        <RegisterScreen
          onRegister={handleRegisterDemo}
          onBackToLogin={() => setScreen('login')}
        />
      );
    }

    if (!currentUser || screen === 'login') {
      return (
        <LoginScreen
          demoUsers={store.users}
          onGoogleLogin={handleGoogleLogin}
          onLogin={handleLoginDemo}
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
          availableGroups={isOnlineMode ? [] : store.groups}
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
          onBack={() => setScreen('home')}
          onUpdateSettings={handleUpdateSettings}
          onResetDemoData={handleResetDemoData}
          onCopyText={handleCopyText}
        />
      );
    }

    const isGroupRoute =
      screen === 'group-main' ||
      screen === 'group-members' ||
      screen === 'group-invite' ||
      screen === 'voice-history' ||
      screen === 'alert-history';

    if (isOnlineMode && isGroupRoute && fbActiveGroupId && !fbActiveGroup) {
      return (
        <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-[#13171C] border border-[#252C35] rounded-3xl p-6 text-center space-y-4">
            <div className="w-10 h-10 rounded-full border-2 border-emerald-500/30 border-t-emerald-400 animate-spin mx-auto" />
            <div className="space-y-1">
              <p className="text-base font-semibold text-white">Membuka Kanal Group...</p>
              <p className="text-sm text-[#9BA5B4]">Menghubungkan data real-time dari Firebase.</p>
            </div>
            <button
              type="button"
              onClick={() => setScreen('home')}
              className="w-full min-h-[44px] rounded-xl bg-[#1A2027] hover:bg-[#222A33] text-sm font-medium text-[#CBD5E1] cursor-pointer"
            >
              Kembali ke Beranda
            </button>
          </div>
        </div>
      );
    }

    if (activeGroup && (isOnlineMode ? Boolean(fbActiveGroup) : isMemberOfActiveGroup)) {
      if (screen === 'group-members') {
        return (
          <GroupMembersScreen
            group={activeGroup}
            currentUser={currentUser}
            members={activeMembers}
            users={activeUsers}
            joinRequests={activeJoinRequests}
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
            phoneInvites={activePhoneInvites}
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
            voiceBroadcasts={activeVoices}
            settings={store.settings}
            onBack={() => setScreen('group-main')}
          />
        );
      }

      if (screen === 'alert-history') {
        return (
          <AlertHistoryScreen
            group={activeGroup}
            alerts={activeAlerts}
            isAdmin={isAdminOfActiveGroup}
            onBack={() => setScreen('group-main')}
            onResolveAlert={handleResolveAlert}
          />
        );
      }

      if (screen === 'group-main') {
        const pendingRequestCount = activeJoinRequests.filter(
          (r) => r.groupId === activeGroup.id && r.status === 'PENDING'
        ).length;

        return (
          <GroupMainScreen
            group={activeGroup}
            currentUser={currentUser}
            isOnlineMode={isOnlineMode}
            members={activeMembers}
            users={activeUsers}
            voiceBroadcasts={activeVoices}
            alerts={activeAlerts}
            settings={store.settings}
            activeSpeaker={currentSpeaker}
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
        isOnlineMode={isOnlineMode}
        groups={isOnlineMode ? fbHomeGroups : store.groups}
        members={isOnlineMode ? fbHomeMembers : store.members}
        alerts={activeAlerts}
        onOpenGroup={(groupId) => {
          if (isOnlineMode) {
            setFbActiveGroupId(groupId);
          } else {
            commitStore((prev) => ({ ...prev, activeGroupId: groupId }), false);
          }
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

export default function App() {
  return (
    <ErrorBoundary>
      <SiagaTalkieApp />
    </ErrorBoundary>
  );
}
