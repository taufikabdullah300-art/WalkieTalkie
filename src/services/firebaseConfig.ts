/**
 * ============================================================================
 * KONFIGURASI & BLUEPRINT FIREBASE — SIAGA TALKIE
 * ============================================================================
 *
 * Saat ini aplikasi berjalan dalam **MODE DEMO LOKAL** menggunakan:
 * - localStorage (penyimpanan lokal per browser)
 * - BroadcastChannel API (simulasi real-time antar tab browser)
 * - MediaRecorder + Web Audio API (rekam/putar suara & efek beep/sirine nyata)
 *
 * UNTUK MENGHUBUNGKAN KE FIREBASE ASLI (multi-HP & real-time internet):
 * 1. Buat proyek baru di https://console.firebase.google.com
 * 2. Aktifkan layanan:
 *    - Firebase Authentication (Email/Password)
 *    - Cloud Firestore (database real-time)
 *    - Firebase Storage (file rekaman suara .m4a / .webm & foto profil/group)
 *    - Firebase Cloud Messaging / FCM (notifikasi darurat & wake-up background)
 * 3. Isi objek `firebaseConfig` di bawah (atau lewat environment variable VITE_FIREBASE_*)
 * 4. Ubah `IS_FIREBASE_CONNECTED` menjadi `true` setelah adapter Firebase diaktifkan.
 */

export const IS_FIREBASE_CONNECTED = false;

export const firebaseConfig = {
  // GANTI DENGAN KONFIGURASI PROYEK FIREBASE ANDA
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'ISI_API_KEY_FIREBASE_ANDA',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'siaga-talkie-anda.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'siaga-talkie-anda',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'siaga-talkie-anda.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '000000000000',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:000000000000:web:xxxxxxxxxxxx',
};

/**
 * Koleksi Cloud Firestore yang direkomendasikan:
 * - /users/{userId}
 * - /groups/{groupId}
 * - /groups/{groupId}/members/{userId}
 * - /groups/{groupId}/voiceBroadcasts/{broadcastId}
 * - /groups/{groupId}/alerts/{alertId}
 * - /groups/{groupId}/joinRequests/{requestId}
 * - /groups/{groupId}/phoneInvites/{inviteId}
 *
 * Kunci Mutex PTT real-time (agar tidak tabrakan suara antar HP):
 * - Simpan field `activeSpeaker: { userId, userName, userCallsign, expiresAt }` di /groups/{groupId}
 *   menggunakan `runTransaction` Firestore agar hanya 1 anggota yang dapat memegang kanal bicara.
 */

export const FIRESTORE_RULES_TEMPLATE = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }
    function isGroupMember(groupId) {
      return isSignedIn() && exists(/databases/$(database)/documents/groups/$(groupId)/members/$(request.auth.uid));
    }
    function isGroupAdmin(groupId) {
      return isGroupMember(groupId) &&
        get(/databases/$(database)/documents/groups/$(groupId)/members/$(request.auth.uid)).data.role == 'admin';
    }

    match /users/{userId} {
      allow read: if isSignedIn();
      allow write: if isSignedIn() && request.auth.uid == userId;
    }

    match /groups/{groupId} {
      allow read: if isGroupMember(groupId);
      allow create: if isSignedIn();
      allow update: if isGroupMember(groupId); // Batasi field status alert & activeSpeaker di produksi
      allow delete: if isGroupAdmin(groupId);

      match /members/{memberId} {
        allow read: if isGroupMember(groupId);
        allow create: if isSignedIn() && (request.auth.uid == memberId || isGroupAdmin(groupId));
        allow update, delete: if isGroupAdmin(groupId);
      }

      match /voiceBroadcasts/{broadcastId} {
        allow read: if isGroupMember(groupId);
        allow create: if isGroupMember(groupId);
      }

      match /alerts/{alertId} {
        allow read: if isGroupMember(groupId);
        allow create: if isGroupMember(groupId);
        allow update: if isGroupAdmin(groupId);
      }
    }
  }
}`;

export const KOTLIN_FOREGROUND_SERVICE_SNIPPET = `// Android Native Kotlin: Foreground Service untuk menerima suara di background
// Simpan google-services.json di folder app/google-services.json
// Tambahkan izin di AndroidManifest.xml:
//   RECORD_AUDIO, INTERNET, FOREGROUND_SERVICE, FOREGROUND_SERVICE_MICROPHONE,
//   FOREGROUND_SERVICE_MEDIA_PLAYBACK, POST_NOTIFICATIONS, VIBRATE, ACCESS_FINE_LOCATION

class SiagaTalkieService : Service() {
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val groupName = intent?.getStringExtra("GROUP_NAME") ?: "Group Siaga"
    val notification = NotificationCompat.Builder(this, CHANNEL_ID)
      .setContentTitle("Siaga Talkie aktif di group $groupName")
      .setContentText("Siap menerima siaran suara & peringatan darurat")
      .setSmallIcon(R.drawable.ic_siaga_radio)
      .setOngoing(true)
      .build()
    startForeground(NOTIF_ID, notification)
    // Hubungkan Firestore SnapshotListener ke groups/{groupId}/voiceBroadcasts
    return START_STICKY
  }
}`;
