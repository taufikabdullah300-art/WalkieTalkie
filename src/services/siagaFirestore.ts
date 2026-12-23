import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { signInWithPopup, signOut } from 'firebase/auth';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  storage,
} from '../lib/firebase';
import type {
  Alert,
  AlertLevel,
  Group,
  GroupMember,
  JoinRequest,
  PhoneInvite,
  User,
  UserRole,
  VoiceBroadcast,
} from '../types/models';
import { generateInviteCode } from '../utils/validators';

export interface OnlineMembershipItem {
  groupId: string;
  userId: string;
  groupName: string;
  groupArea: string;
  role: 'admin' | 'member';
  joinedAt: string;
  updatedAt: string;
}

function safeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function sanitizePhotoUrl(url?: string): string | undefined {
  if (!url) return undefined;
  // Firestore blueprint limits photoUrl to 1000 chars (avoid base64 blobs in Firestore docs).
  if (url.startsWith('data:')) return undefined;
  return url.slice(0, 1000);
}

export async function signInWithGoogleOnline() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutOnline() {
  return signOut(auth);
}

export async function loadUserProfileOnline(uid: string): Promise<User | null> {
  const pubPath = `users/${uid}`;
  const privPath = `users/${uid}/private/info`;
  try {
    const pubSnap = await getDoc(doc(db, 'users', uid));
    if (!pubSnap.exists()) return null;
    const pub = pubSnap.data();

    const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    const priv = privSnap.exists() ? privSnap.data() : {};

    return {
      id: uid,
      fullName: String(pub.fullName || ''),
      callsign: String(pub.callsign || 'WARGA-01'),
      role: (pub.role as UserRole) || 'Warga',
      area: String(pub.area || ''),
      photoUrl: typeof pub.photoUrl === 'string' ? pub.photoUrl : undefined,
      email: String(priv.email || auth.currentUser?.email || ''),
      whatsapp: String(priv.whatsapp || ''),
      address: String(priv.address || ''),
      createdAt: tsToIso(pub.createdAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, pubPath + ' | ' + privPath);
  }
}

export async function saveUserProfileOnline(
  uid: string,
  profile: {
    fullName: string;
    callsign: string;
    role: UserRole;
    area: string;
    whatsapp: string;
    address: string;
    email: string;
    photoUrl?: string;
  },
  isNew: boolean
): Promise<void> {
  const batch = writeBatch(db);
  const pubRef = doc(db, 'users', uid);
  const privRef = doc(db, 'users', uid, 'private', 'info');
  const cleanPhoto = sanitizePhotoUrl(profile.photoUrl);

  const pubData: Record<string, unknown> = {
    userId: uid,
    fullName: profile.fullName.trim().slice(0, 100),
    callsign: profile.callsign.trim().toUpperCase().slice(0, 32),
    role: profile.role,
    area: profile.area.trim().slice(0, 120),
    updatedAt: serverTimestamp(),
  };
  if (cleanPhoto) pubData.photoUrl = cleanPhoto;

  const privData: Record<string, unknown> = {
    userId: uid,
    whatsapp: profile.whatsapp.trim().slice(0, 20),
    address: profile.address.trim().slice(0, 200),
    updatedAt: serverTimestamp(),
  };

  if (isNew) {
    pubData.createdAt = serverTimestamp();
    privData.email = profile.email.trim().slice(0, 160);
    privData.createdAt = serverTimestamp();
    batch.set(pubRef, pubData);
    batch.set(privRef, privData);
  } else {
    batch.update(pubRef, pubData);
    batch.update(privRef, privData);
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `users/${uid}`);
  }
}

export function subscribeMyMembershipsOnline(
  uid: string,
  onData: (items: OnlineMembershipItem[]) => void
): Unsubscribe {
  const colPath = `users/${uid}/memberships`;
  const q = query(collection(db, colPath), where('userId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items: OnlineMembershipItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          groupId: String(data.groupId || d.id),
          userId: String(data.userId || uid),
          groupName: String(data.groupName || 'Group Siaga'),
          groupArea: String(data.groupArea || ''),
          role: data.role === 'admin' ? 'admin' : 'member',
          joinedAt: tsToIso(data.joinedAt),
          updatedAt: tsToIso(data.updatedAt),
        };
      });
      onData(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  );
}

export function subscribeGroupOnline(
  groupId: string,
  onData: (group: Group | null, speaker: { id: string; name: string; callsign: string; until: number } | null) => void
): Unsubscribe {
  const docPath = `groups/${groupId}`;
  return onSnapshot(
    doc(db, 'groups', groupId),
    (snap) => {
      if (!snap.exists()) {
        onData(null, null);
        return;
      }
      const d = snap.data();
      const group: Group = {
        id: String(d.groupId || snap.id),
        name: String(d.name || ''),
        description: String(d.description || ''),
        area: String(d.area || ''),
        photoUrl: typeof d.photoUrl === 'string' ? d.photoUrl : undefined,
        inviteCode: String(d.inviteCode || ''),
        createdBy: String(d.createdBy || ''),
        createdAt: tsToIso(d.createdAt),
        currentStatus: (d.currentStatus as AlertLevel) || 'HIJAU',
        activeAlertId: typeof d.activeAlertId === 'string' ? d.activeAlertId : undefined,
      };
      const until = typeof d.activeSpeakerUntil === 'number' ? d.activeSpeakerUntil : 0;
      const speaker =
        typeof d.activeSpeakerId === 'string' && d.activeSpeakerId && until > Date.now()
          ? {
              id: d.activeSpeakerId,
              name: String(d.activeSpeakerName || 'Anggota'),
              callsign: String(d.activeSpeakerCallsign || 'SIAGA'),
              until,
            }
          : null;
      onData(group, speaker);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, docPath);
    }
  );
}

export function subscribeGroupMembersOnline(
  groupId: string,
  onData: (members: GroupMember[], users: User[]) => void
): Unsubscribe {
  const colPath = `groups/${groupId}/members`;
  const q = query(collection(db, colPath), where('groupId', '==', groupId), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const members: GroupMember[] = [];
      const users: User[] = [];
      snap.docs.forEach((d) => {
        const data = d.data();
        const uid = String(data.userId || d.id);
        members.push({
          id: uid,
          groupId,
          userId: uid,
          role: data.role === 'admin' ? 'admin' : 'member',
          joinedAt: tsToIso(data.joinedAt),
          isOnline: Boolean(data.isOnline),
          lastSeenAt: tsToIso(data.lastSeenAt),
          lastAlertLevel: (data.lastAlertLevel as AlertLevel) || 'HIJAU',
        });
        users.push({
          id: uid,
          fullName: String(data.fullName || 'Anggota'),
          callsign: String(data.callsign || 'SIAGA'),
          role: (data.userRole as UserRole) || 'Warga',
          photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : undefined,
          whatsapp: '',
          email: '',
          address: '',
          area: '',
          createdAt: tsToIso(data.joinedAt),
        });
      });
      onData(members, users);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  );
}

export function subscribeJoinRequestsOnline(
  groupId: string,
  onData: (requests: JoinRequest[]) => void
): Unsubscribe {
  const colPath = `groups/${groupId}/joinRequests`;
  const q = query(collection(db, colPath), where('groupId', '==', groupId), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: JoinRequest[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.requestId || d.id),
          groupId,
          userId: String(data.userId || d.id),
          userName: String(data.userName || 'Warga'),
          userCallsign: String(data.userCallsign || 'SIAGA'),
          userPhone: '-',
          userRole: (data.userRole as UserRole) || 'Warga',
          userPhotoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : undefined,
          requestedAt: tsToIso(data.requestedAt),
          status: (data.status as 'PENDING' | 'APPROVED' | 'REJECTED') || 'PENDING',
        };
      });
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  );
}

export function subscribePhoneInvitesOnline(
  groupId: string,
  onData: (invites: PhoneInvite[]) => void
): Unsubscribe {
  const colPath = `groups/${groupId}/phoneInvites`;
  const q = query(collection(db, colPath), where('groupId', '==', groupId), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: PhoneInvite[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.inviteId || d.id),
          groupId,
          phone: String(data.phone || ''),
          invitedByName: String(data.invitedByName || 'Admin'),
          createdAt: tsToIso(data.createdAt),
          status: data.status === 'BERGABUNG' ? 'BERGABUNG' : 'DIUNDANG',
        };
      });
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  );
}

export function subscribeVoiceBroadcastsOnline(
  groupId: string,
  onData: (items: VoiceBroadcast[]) => void
): Unsubscribe {
  const colPath = `groups/${groupId}/voiceBroadcasts`;
  const q = query(collection(db, colPath), where('groupId', '==', groupId), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: VoiceBroadcast[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.broadcastId || d.id),
            groupId,
            senderId: String(data.senderId || ''),
            senderName: String(data.senderName || 'Anggota'),
            senderCallsign: String(data.senderCallsign || 'SIAGA'),
            senderPhotoUrl: typeof data.senderPhotoUrl === 'string' ? data.senderPhotoUrl : undefined,
            durationSec: typeof data.durationSec === 'number' ? data.durationSec : 1,
            audioUrl: typeof data.audioUrl === 'string' ? data.audioUrl : undefined,
            note: typeof data.note === 'string' ? data.note : undefined,
            isSimulated: Boolean(data.isSimulated),
            createdAt: tsToIso(data.createdAt),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  );
}

export function subscribeAlertsOnline(
  groupId: string,
  onData: (items: Alert[]) => void
): Unsubscribe {
  const colPath = `groups/${groupId}/alerts`;
  const q = query(collection(db, colPath), where('groupId', '==', groupId), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: Alert[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.alertId || d.id),
            groupId,
            senderId: String(data.senderId || ''),
            senderName: String(data.senderName || 'Anggota'),
            senderCallsign: String(data.senderCallsign || 'SIAGA'),
            senderPhotoUrl: typeof data.senderPhotoUrl === 'string' ? data.senderPhotoUrl : undefined,
            level: (data.level as AlertLevel) || 'HIJAU',
            note: String(data.note || ''),
            latitude: typeof data.latitude === 'number' ? data.latitude : undefined,
            longitude: typeof data.longitude === 'number' ? data.longitude : undefined,
            locationLabel: typeof data.locationLabel === 'string' ? data.locationLabel : undefined,
            status: (data.status === 'DITANGANI' ? 'DITANGANI' : 'AKTIF') as Alert['status'],
            resolvedBy: typeof data.resolvedBy === 'string' ? data.resolvedBy : undefined,
            resolvedByName: typeof data.resolvedByName === 'string' ? data.resolvedByName : undefined,
            resolvedAt: data.resolvedAt ? tsToIso(data.resolvedAt) : undefined,
            createdAt: tsToIso(data.createdAt),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  );
}

export async function createGroupOnline(
  creator: User,
  payload: { name: string; description: string; area: string; photoUrl?: string }
): Promise<Group> {
  const groupId = safeId('grp');
  let inviteCode = generateInviteCode(6);
  // Ensure unique invite code
  for (let i = 0; i < 4; i++) {
    const existing = await getDoc(doc(db, 'inviteCodes', inviteCode));
    if (!existing.exists()) break;
    inviteCode = generateInviteCode(6);
  }

  const cleanPhoto = sanitizePhotoUrl(payload.photoUrl);
  const batch = writeBatch(db);

  const groupData: Record<string, unknown> = {
    groupId,
    name: payload.name.trim().slice(0, 100),
    description: payload.description.trim().slice(0, 400),
    area: payload.area.trim().slice(0, 120),
    inviteCode,
    createdBy: creator.id,
    currentStatus: 'HIJAU',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanPhoto) groupData.photoUrl = cleanPhoto;

  const memberData: Record<string, unknown> = {
    memberId: creator.id,
    groupId,
    userId: creator.id,
    fullName: creator.fullName.slice(0, 100),
    callsign: creator.callsign.slice(0, 32),
    userRole: creator.role,
    role: 'admin',
    isOnline: true,
    lastAlertLevel: 'HIJAU',
    lastSeenAt: serverTimestamp(),
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const creatorPhoto = sanitizePhotoUrl(creator.photoUrl);
  if (creatorPhoto) memberData.photoUrl = creatorPhoto;

  batch.set(doc(db, 'groups', groupId), groupData);
  batch.set(doc(db, 'inviteCodes', inviteCode), {
    inviteCode,
    groupId,
    groupName: payload.name.trim().slice(0, 100),
    groupArea: payload.area.trim().slice(0, 120),
    createdBy: creator.id,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'groups', groupId, 'members', creator.id), memberData);
  batch.set(doc(db, 'users', creator.id, 'memberships', groupId), {
    groupId,
    userId: creator.id,
    groupName: payload.name.trim().slice(0, 100),
    groupArea: payload.area.trim().slice(0, 120),
    role: 'admin',
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      id: groupId,
      name: payload.name.trim(),
      description: payload.description.trim(),
      area: payload.area.trim(),
      photoUrl: cleanPhoto,
      inviteCode,
      createdBy: creator.id,
      createdAt: new Date().toISOString(),
      currentStatus: 'HIJAU',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `groups/${groupId}`);
  }
}

export async function requestJoinByInviteCodeOnline(
  user: User,
  rawCode: string
): Promise<{ ok: boolean; message: string }> {
  const code = rawCode.replace(/^SIAGATALKIE:/i, '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) {
    return { ok: false, message: 'Kode undangan harus 6 karakter huruf besar/angka.' };
  }
  try {
    const codeSnap = await getDoc(doc(db, 'inviteCodes', code));
    if (!codeSnap.exists()) {
      return { ok: false, message: `Kode undangan "${code}" tidak ditemukan di server.` };
    }
    const info = codeSnap.data();
    const groupId = String(info.groupId);
    const groupName = String(info.groupName || 'Group Siaga');

    // Check if already a member
    const memSnap = await getDoc(doc(db, 'users', user.id, 'memberships', groupId));
    if (memSnap.exists()) {
      return { ok: false, message: `Anda sudah menjadi anggota di "${groupName}".` };
    }

    const reqRef = doc(db, 'groups', groupId, 'joinRequests', user.id);
    const existingReq = await getDoc(reqRef);
    if (existingReq.exists()) {
      const st = existingReq.data().status;
      if (st === 'PENDING') {
        return {
          ok: false,
          message: `Permintaan Anda ke "${groupName}" sudah terkirim. Tunggu persetujuan Admin Group.`,
        };
      }
      // Allow re-request after rejection by deleting old doc first
      await deleteDoc(reqRef);
    }

    const reqData: Record<string, unknown> = {
      requestId: user.id,
      groupId,
      userId: user.id,
      userName: user.fullName.slice(0, 100),
      userCallsign: user.callsign.slice(0, 32),
      userRole: user.role,
      inviteCode: code,
      status: 'PENDING',
      requestedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const photo = sanitizePhotoUrl(user.photoUrl);
    if (photo) reqData.photoUrl = photo;

    await setDoc(reqRef, reqData);
    return {
      ok: true,
      message: `Permintaan bergabung ke "${groupName}" berhasil dikirim online! Minta Admin Group membuka menu Anggota → Setujui.`,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `inviteCodes/${code}`);
  }
}

export async function approveJoinRequestOnline(group: Group, req: JoinRequest): Promise<void> {
  const batch = writeBatch(db);
  const memberData: Record<string, unknown> = {
    memberId: req.userId,
    groupId: group.id,
    userId: req.userId,
    fullName: req.userName.slice(0, 100),
    callsign: req.userCallsign.slice(0, 32),
    userRole: req.userRole,
    role: 'member',
    isOnline: true,
    lastAlertLevel: 'HIJAU',
    lastSeenAt: serverTimestamp(),
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const photo = sanitizePhotoUrl(req.userPhotoUrl);
  if (photo) memberData.photoUrl = photo;

  batch.update(doc(db, 'groups', group.id, 'joinRequests', req.id), {
    status: 'APPROVED',
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'groups', group.id, 'members', req.userId), memberData);
  batch.set(doc(db, 'users', req.userId, 'memberships', group.id), {
    groupId: group.id,
    userId: req.userId,
    groupName: group.name.slice(0, 100),
    groupArea: group.area.slice(0, 120),
    role: 'member',
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `groups/${group.id}/joinRequests/${req.id}`);
  }
}

export async function rejectJoinRequestOnline(groupId: string, requestId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'groups', groupId, 'joinRequests', requestId), {
      status: 'REJECTED',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${groupId}/joinRequests/${requestId}`);
  }
}

export async function toggleMemberAdminOnline(
  group: Group,
  memberId: string,
  nextRole: 'admin' | 'member'
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'groups', group.id, 'members', memberId), {
    role: nextRole,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', memberId, 'memberships', group.id), {
    role: nextRole,
    groupName: group.name.slice(0, 100),
    groupArea: group.area.slice(0, 120),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${group.id}/members/${memberId}`);
  }
}

export async function removeMemberOnline(groupId: string, memberId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'groups', groupId, 'members', memberId));
  batch.delete(doc(db, 'users', memberId, 'memberships', groupId));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `groups/${groupId}/members/${memberId}`);
  }
}

export async function createPhoneInviteOnline(
  groupId: string,
  inviter: User,
  phone: string
): Promise<void> {
  const inviteId = safeId('inv');
  try {
    await setDoc(doc(db, 'groups', groupId, 'phoneInvites', inviteId), {
      inviteId,
      groupId,
      phone,
      invitedBy: inviter.id,
      invitedByName: inviter.fullName.slice(0, 100),
      status: 'DIUNDANG',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `groups/${groupId}/phoneInvites/${inviteId}`);
  }
}

export async function acquireSpeakerLockOnline(groupId: string, user: User): Promise<boolean> {
  const groupRef = doc(db, 'groups', groupId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(groupRef);
      if (!snap.exists()) return false;
      const data = snap.data();
      const now = Date.now();
      const currentUntil = typeof data.activeSpeakerUntil === 'number' ? data.activeSpeakerUntil : 0;
      const currentId = typeof data.activeSpeakerId === 'string' ? data.activeSpeakerId : '';
      if (currentId && currentId !== user.id && currentUntil > now) {
        return false;
      }
      tx.update(groupRef, {
        activeSpeakerId: user.id,
        activeSpeakerName: user.fullName.slice(0, 100),
        activeSpeakerCallsign: user.callsign.slice(0, 32),
        activeSpeakerUntil: now + 65_000,
        updatedAt: serverTimestamp(),
      });
      return true;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${groupId}`);
  }
}

export async function releaseSpeakerLockOnline(groupId: string, userId: string): Promise<void> {
  const groupRef = doc(db, 'groups', groupId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(groupRef);
      if (!snap.exists()) return;
      if (snap.data().activeSpeakerId === userId) {
        tx.update(groupRef, {
          activeSpeakerId: '',
          activeSpeakerName: '',
          activeSpeakerCallsign: '',
          activeSpeakerUntil: 0,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    console.warn('releaseSpeakerLockOnline warning:', err);
  }
}

export async function sendVoiceBroadcastOnline(
  groupId: string,
  sender: User,
  payload: { durationSec: number; audioBlob?: Blob; isSimulated: boolean; note?: string }
): Promise<void> {
  const broadcastId = safeId('vc');
  let audioUrl: string | undefined;

  if (payload.audioBlob && !payload.isSimulated) {
    try {
      const ext = payload.audioBlob.type.includes('mp4') ? 'm4a' : 'webm';
      const storageRef = ref(storage, `groups/${groupId}/voices/${broadcastId}.${ext}`);
      await uploadBytes(storageRef, payload.audioBlob);
      audioUrl = await getDownloadURL(storageRef);
    } catch {
      // If Firebase Storage isn't enabled on the bucket yet, save broadcast metadata cleanly
      audioUrl = undefined;
    }
  }

  const data: Record<string, unknown> = {
    broadcastId,
    groupId,
    senderId: sender.id,
    senderName: sender.fullName.slice(0, 100),
    senderCallsign: sender.callsign.slice(0, 32),
    durationSec: Math.min(300, Math.max(1, Math.round(payload.durationSec))),
    isSimulated: payload.isSimulated || !audioUrl,
    createdAt: serverTimestamp(),
  };
  const photo = sanitizePhotoUrl(sender.photoUrl);
  if (photo) data.senderPhotoUrl = photo;
  if (audioUrl) data.audioUrl = audioUrl.slice(0, 1000);
  if (payload.note) data.note = payload.note.slice(0, 300);

  try {
    await setDoc(doc(db, 'groups', groupId, 'voiceBroadcasts', broadcastId), data);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `groups/${groupId}/voiceBroadcasts/${broadcastId}`);
  }
}

export async function sendAlertOnline(
  groupId: string,
  sender: User,
  payload: {
    level: AlertLevel;
    note: string;
    latitude?: number;
    longitude?: number;
    locationLabel?: string;
  }
): Promise<void> {
  const alertId = safeId('alrt');
  const batch = writeBatch(db);

  const alertData: Record<string, unknown> = {
    alertId,
    groupId,
    senderId: sender.id,
    senderName: sender.fullName.slice(0, 100),
    senderCallsign: sender.callsign.slice(0, 32),
    level: payload.level,
    note: payload.note.trim().slice(0, 400),
    status: 'AKTIF',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const photo = sanitizePhotoUrl(sender.photoUrl);
  if (photo) alertData.senderPhotoUrl = photo;
  if (typeof payload.latitude === 'number') alertData.latitude = payload.latitude;
  if (typeof payload.longitude === 'number') alertData.longitude = payload.longitude;
  if (payload.locationLabel) alertData.locationLabel = payload.locationLabel.slice(0, 200);

  batch.set(doc(db, 'groups', groupId, 'alerts', alertId), alertData);
  batch.update(doc(db, 'groups', groupId), {
    currentStatus: payload.level,
    activeAlertId: alertId,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'groups', groupId, 'members', sender.id), {
    lastAlertLevel: payload.level,
    lastSeenAt: serverTimestamp(),
    isOnline: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `groups/${groupId}/alerts/${alertId}`);
  }
}

export async function resolveAlertOnline(
  groupId: string,
  adminUser: User,
  alertId: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'groups', groupId, 'alerts', alertId), {
    status: 'DITANGANI',
    resolvedBy: adminUser.id,
    resolvedByName: adminUser.fullName.slice(0, 100),
    resolvedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'groups', groupId), {
    currentStatus: 'HIJAU',
    activeAlertId: '',
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${groupId}/alerts/${alertId}`);
  }
}

export async function updateMemberPresenceOnline(
  groupId: string,
  userId: string,
  isOnline: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'groups', groupId, 'members', userId), {
      isOnline,
      lastSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal presence error
  }
}
