import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  ExternalLink,
  History,
  Lock,
  MapPin,
  Mic,
  MicOff,
  Play,
  QrCode,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Square,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ActiveSpeakerState,
  Alert,
  AlertLevel,
  AppSettings,
  Group,
  GroupMember,
  User,
  VoiceBroadcast,
} from '../types/models';
import {
  buildGoogleMapsUrl,
  formatDuration,
  formatRelativeTime,
  formatTimeWIB,
  getAlertMeta,
} from '../utils/validators';
import {
  playEndBeep,
  playSimulatedRadioPlayback,
  playStartBeep,
  triggerVibration,
} from '../utils/audioEngine';
import { Avatar } from '../components/Avatar';

interface GroupMainScreenProps {
  group: Group;
  currentUser: User;
  isOnlineMode?: boolean;
  members: GroupMember[];
  users: User[];
  voiceBroadcasts: VoiceBroadcast[];
  alerts: Alert[];
  settings: AppSettings;
  activeSpeaker: ActiveSpeakerState | null;
  pendingRequestCount: number;
  onBackHome: () => void;
  onOpenMembers: () => void;
  onOpenInvite: () => void;
  onOpenVoiceHistory: () => void;
  onOpenAlertHistory: () => void;
  onStartSpeaking: () => boolean | Promise<boolean>;
  onStopSpeaking: (payload: {
    durationSec: number;
    audioDataUrl?: string;
    audioBlob?: Blob;
    isSimulated: boolean;
    note?: string;
  }) => void;
  onSendAlert: (payload: {
    level: AlertLevel;
    note: string;
    latitude?: number;
    longitude?: number;
    locationLabel?: string;
  }) => void;
  onResolveAlert: (alertId: string) => void;
  onSimulateMemberSpeaking: () => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'danger', text: string) => void;
}

const WAVE_BARS = [0.45, 0.8, 0.55, 1, 0.72, 0.9, 0.5, 0.82, 0.6, 0.95, 0.68, 0.42];

export function GroupMainScreen({
  group,
  currentUser,
  isOnlineMode = false,
  members,
  users,
  voiceBroadcasts,
  alerts,
  settings,
  activeSpeaker,
  pendingRequestCount,
  onBackHome,
  onOpenMembers,
  onOpenInvite,
  onOpenVoiceHistory,
  onOpenAlertHistory,
  onStartSpeaking,
  onStopSpeaking,
  onSendAlert,
  onResolveAlert,
  onSimulateMemberSpeaking,
  onNotify,
}: GroupMainScreenProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [waveLevels, setWaveLevels] = useState<number[]>(WAVE_BARS);
  const [micPermissionState, setMicPermissionState] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [showMicModal, setShowMicModal] = useState(false);

  // Alert confirmation modal state
  const [pendingAlertLevel, setPendingAlertLevel] = useState<AlertLevel | null>(null);
  const [alertNote, setAlertNote] = useState('');
  const [includeLocation, setIncludeLocation] = useState(true);
  const [isLocating, setIsLocating] = useState(false);

  // Playback state
  const [playingId, setPlayingId] = useState<string | null>(null);
  const stopAudioRef = useRef<(() => void) | null>(null);

  // Recording refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const isHoldingRef = useRef<boolean>(false);
  const usingSimulatedMicRef = useRef<boolean>(false);

  const myMembership = members.find((m) => m.groupId === group.id && m.userId === currentUser.id);
  const isAdmin = myMembership?.role === 'admin';
  const statusMeta = getAlertMeta(group.currentStatus);

  const groupAlerts = alerts
    .filter((a) => a.groupId === group.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const activeRedAlert = groupAlerts.find((a) => a.level === 'MERAH' && a.status === 'AKTIF');
  const latestActiveAlert = groupAlerts.find((a) => a.status === 'AKTIF') || groupAlerts[0];

  const groupVoices = voiceBroadcasts
    .filter((v) => v.groupId === group.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  const groupMemberRows = members
    .filter((m) => m.groupId === group.id)
    .map((m) => ({
      member: m,
      user: users.find((u) => u.id === m.userId),
    }))
    .filter((item): item is { member: GroupMember; user: User } => Boolean(item.user));

  const otherSpeaker =
    activeSpeaker && activeSpeaker.groupId === group.id && activeSpeaker.userId !== currentUser.id
      ? activeSpeaker
      : null;

  const isLockedByOther = Boolean(otherSpeaker);

  // Clean up media resources on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => undefined);
      }
      stopAudioRef.current?.();
    };
  }, []);

  // Spacebar hold-to-talk support on desktop
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || showMicModal || pendingAlertLevel) return;
      if (isTyping(e.target)) return;
      e.preventDefault();
      beginRecording();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !isHoldingRef.current) return;
      e.preventDefault();
      finishRecording();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  });

  // Synthetic wave animation when recording in simulated mode or other speaker speaking
  useEffect(() => {
    if (!isRecording && !otherSpeaker) return;
    if (isRecording && !usingSimulatedMicRef.current) return;
    const id = window.setInterval(() => {
      setWaveLevels(WAVE_BARS.map(() => 0.25 + Math.random() * 0.75));
    }, 120);
    return () => window.clearInterval(id);
  }, [isRecording, otherSpeaker]);

  const finishRecording = (overrideSim = false) => {
    if (!isHoldingRef.current && !isRecording) return;
    isHoldingRef.current = false;

    const elapsedSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    setIsRecording(false);
    setRecordSeconds(0);
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    playEndBeep(settings.beepEnabled, settings.speakerVolume);
    triggerVibration(40, settings.vibrateEnabled);

    const recorder = mediaRecorderRef.current;
    const wasSimulated = overrideSim || usingSimulatedMicRef.current || !recorder;

    if (wasSimulated) {
      onStopSpeaking({
        durationSec: elapsedSec,
        isSimulated: true,
        note: 'Siaran suara Mode Demo (mikrofon browser tidak aktif).',
      });
      return;
    }

    try {
      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        audioChunksRef.current = [];
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        }
        if (audioCtxRef.current) {
          audioCtxRef.current.close().catch(() => undefined);
          audioCtxRef.current = null;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          onStopSpeaking({
            durationSec: elapsedSec,
            audioDataUrl: typeof reader.result === 'string' ? reader.result : undefined,
            audioBlob: blob,
            isSimulated: false,
          });
        };
        reader.readAsDataURL(blob);
      };
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    } catch {
      onStopSpeaking({
        durationSec: elapsedSec,
        isSimulated: true,
      });
    }
  };

  const beginRecording = async () => {
    if (isLockedByOther) {
      triggerVibration([60, 40, 60], settings.vibrateEnabled);
      onNotify('warning', `Tunggu, ${otherSpeaker?.userName} sedang bicara.`);
      return;
    }
    if (isRecording) return;

    if (micPermissionState === 'unknown') {
      setShowMicModal(true);
      return;
    }

    const acquired = await onStartSpeaking();
    if (!acquired) return;

    isHoldingRef.current = true;
    startTimeRef.current = Date.now();
    setIsRecording(true);
    setRecordSeconds(0);
    playStartBeep(settings.beepEnabled, settings.speakerVolume);
    triggerVibration(50, settings.vibrateEnabled);

    timerRef.current = window.setInterval(() => {
      setRecordSeconds(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 250);

    if (micPermissionState === 'denied' || !navigator.mediaDevices?.getUserMedia) {
      usingSimulatedMicRef.current = true;
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!isHoldingRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      mediaStreamRef.current = stream;
      usingSimulatedMicRef.current = false;

      // Setup real waveform analyser
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const audioCtx = new AudioCtx();
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const updateWave = () => {
          if (!isHoldingRef.current) return;
          analyser.getByteFrequencyData(data);
          const next = WAVE_BARS.map((_, i) => {
            const val = data[(i * 2) % data.length] || 0;
            return Math.max(0.22, Math.min(1, val / 190));
          });
          setWaveLevels(next);
          rafRef.current = requestAnimationFrame(updateWave);
        };
        rafRef.current = requestAnimationFrame(updateWave);
      } catch {
        usingSimulatedMicRef.current = true;
      }

      if (typeof MediaRecorder !== 'undefined') {
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        audioChunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.start();
      } else {
        usingSimulatedMicRef.current = true;
      }
    } catch {
      setMicPermissionState('denied');
      usingSimulatedMicRef.current = true;
      onNotify('info', 'Mikrofon tidak diizinkan. Rekaman dilanjutkan dalam Mode Demo simulasi.');
    }
  };

  const handleConfirmMicPermission = async (allowRealMic: boolean) => {
    setShowMicModal(false);
    if (!allowRealMic) {
      setMicPermissionState('denied');
      onNotify('info', 'Siap! Anda dapat menekan dan menahan tombol PTT dalam Mode Demo simulasi.');
      return;
    }
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
        setMicPermissionState('granted');
        onNotify('success', 'Izin mikrofon aktif. Tekan dan tahan tombol PTT untuk bicara.');
      } else {
        setMicPermissionState('denied');
        onNotify('info', 'Browser ini tidak mendukung mikrofon langsung. Menggunakan Mode Demo.');
      }
    } catch {
      setMicPermissionState('denied');
      onNotify('warning', 'Akses mikrofon ditolak. Tombol PTT tetap bisa diuji dalam Mode Demo.');
    }
  };

  const handlePlayVoice = (vc: VoiceBroadcast) => {
    if (playingId === vc.id) {
      stopAudioRef.current?.();
      stopAudioRef.current = null;
      setPlayingId(null);
      return;
    }

    stopAudioRef.current?.();
    setPlayingId(vc.id);

    const playbackSrc = vc.audioUrl || vc.audioDataUrl;
    if (playbackSrc) {
      const audio = new Audio(playbackSrc);
      audio.volume = Math.max(0, Math.min(1, settings.speakerVolume / 100));
      audio.onended = () => {
        playEndBeep(settings.beepEnabled, settings.speakerVolume);
        setPlayingId(null);
      };
      audio.onerror = () => setPlayingId(null);
      audio.play().catch(() => {
        const stop = playSimulatedRadioPlayback(vc.durationSec, settings.speakerVolume, () =>
          setPlayingId(null)
        );
        stopAudioRef.current = stop;
      });
      stopAudioRef.current = () => {
        audio.pause();
        audio.currentTime = 0;
      };
      return;
    }

    const stop = playSimulatedRadioPlayback(vc.durationSec, settings.speakerVolume, () =>
      setPlayingId(null)
    );
    stopAudioRef.current = stop;
  };

  const openAlertConfirm = (level: AlertLevel) => {
    setPendingAlertLevel(level);
    setAlertNote('');
    setIncludeLocation(true);
  };

  const submitAlert = () => {
    if (!pendingAlertLevel) return;
    const defaultNotes: Record<AlertLevel, string> = {
      HIJAU: 'Situasi lingkungan terpantau aman terkendali.',
      KUNING: 'Ada orang atau aktivitas mencurigakan, mohon waspada.',
      MERAH: 'DARURAT! Mohon bantuan segera ke lokasi!',
    };
    const finalNote = alertNote.trim() || defaultNotes[pendingAlertLevel];

    const sendWithCoords = (lat?: number, lng?: number, label?: string) => {
      setIsLocating(false);
      onSendAlert({
        level: pendingAlertLevel,
        note: finalNote,
        latitude: lat,
        longitude: lng,
        locationLabel: label,
      });
      setPendingAlertLevel(null);
      setAlertNote('');
    };

    if (!includeLocation) {
      sendWithCoords();
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      setIsLocating(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          sendWithCoords(
            Number(pos.coords.latitude.toFixed(6)),
            Number(pos.coords.longitude.toFixed(6)),
            `${currentUser.address}, ${currentUser.area}`
          );
        },
        () => {
          // Fallback to approximate neighborhood coordinates clearly labeled as group area
          sendWithCoords(-6.2415, 106.9924, `Lokasi sekitar ${group.area} (GPS tidak aktif)`);
        },
        { timeout: 3500 }
      );
    } else {
      sendWithCoords(-6.2415, 106.9924, `Lokasi sekitar ${group.area}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F3F6F9] flex flex-col">
      {/* Compact sticky top bar */}
      <header className="sticky top-0 z-30 bg-[#0B0D10]/95 backdrop-blur-md border-b border-[#1E252D] pt-safe">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              aria-label="Kembali ke Beranda"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#1A2027] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-white truncate">{group.name}</h1>
              <p className="text-[11px] text-[#9BA5B4] truncate">
                <span className={isOnlineMode ? 'text-emerald-400' : 'text-amber-300'}>
                  {isOnlineMode ? 'Online Firebase' : 'Mode Demo'}
                </span>
                {' · '}
                {groupMemberRows.filter((r) => r.member.isOnline).length}/{groupMemberRows.length} online
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenInvite}
              aria-label="Undang Anggota"
              className="min-h-[42px] px-3 rounded-xl bg-[#13171C] border border-[#252C35] hover:bg-[#1A2027] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-4 h-4 text-emerald-400" />
              <span className="hidden sm:inline">Undang</span>
            </button>
            <button
              type="button"
              onClick={onOpenMembers}
              aria-label="Anggota Group"
              className="min-h-[42px] px-3 rounded-xl bg-[#13171C] border border-[#252C35] hover:bg-[#1A2027] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap relative"
            >
              <Users className="w-4 h-4 text-[#CBD5E1]" />
              <span className="hidden sm:inline">Anggota</span>
              {isAdmin && pendingRequestCount > 0 && (
                <span className="ml-0.5 font-mono text-[11px] text-amber-400 tabular-nums">
                  ({pendingRequestCount})
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Emergency RED full-width banner */}
      {activeRedAlert && (
        <div className="bg-red-600 text-white px-4 py-3.5 border-b border-red-400/50 animate-siren-flash">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <AlertTriangle className="w-7 h-7 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-base sm:text-lg font-bold tracking-tight uppercase">
                  DARURAT DARI {activeRedAlert.senderName.toUpperCase()}
                </p>
                <p className="text-xs sm:text-sm text-red-50 mt-0.5">
                  {activeRedAlert.senderCallsign} · {formatTimeWIB(activeRedAlert.createdAt)} — {activeRedAlert.note}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <a
                href={buildGoogleMapsUrl(
                  activeRedAlert.latitude,
                  activeRedAlert.longitude,
                  activeRedAlert.locationLabel
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-4 rounded-xl bg-white text-red-700 hover:bg-red-50 font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <MapPin className="w-4 h-4" />
                <span>Lihat Lokasi</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onResolveAlert(activeRedAlert.id)}
                  className="min-h-[42px] px-4 rounded-xl bg-black/30 hover:bg-black/45 border border-white/30 text-white font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Sudah Ditangani</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* PRIMARY WALKIE TALKIE COLUMN */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4 sm:gap-5">
          {/* Large Security Status Card */}
          <section
            className={`rounded-3xl p-4 sm:p-5 border transition-colors ${statusMeta.softBg} ${statusMeta.border}`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className={`h-12 w-12 rounded-2xl ${statusMeta.bg} ${statusMeta.solidText} flex items-center justify-center shrink-0`}
                >
                  {group.currentStatus === 'HIJAU' ? (
                    <ShieldCheck className="w-7 h-7" />
                  ) : (
                    <AlertTriangle className="w-7 h-7" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#CBD5E1]">Status Keamanan Group Saat Ini</p>
                  <h2 className={`text-2xl sm:text-3xl font-bold tracking-tight ${statusMeta.text}`}>
                    {statusMeta.shortLabel} — {statusMeta.label}
                  </h2>
                  {latestActiveAlert && (
                    <p className="text-xs sm:text-sm text-[#E2E8F0] mt-1 line-clamp-2">
                      {latestActiveAlert.senderName} ({latestActiveAlert.senderCallsign}) ·{' '}
                      {formatTimeWIB(latestActiveAlert.createdAt)} — {latestActiveAlert.note}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {latestActiveAlert && group.currentStatus !== 'HIJAU' && (
                  <a
                    href={buildGoogleMapsUrl(
                      latestActiveAlert.latitude,
                      latestActiveAlert.longitude,
                      latestActiveAlert.locationLabel
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0B0D10]/70 hover:bg-[#0B0D10] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Lihat Lokasi</span>
                  </a>
                )}
                {isAdmin && group.currentStatus !== 'HIJAU' && latestActiveAlert && (
                  <button
                    type="button"
                    onClick={() => onResolveAlert(latestActiveAlert.id)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Sudah Ditangani</span>
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Foreground service notice */}
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-[#13171C] border border-[#222A33] text-xs text-[#9BA5B4]">
            <div className="flex items-center gap-2 min-w-0">
              <Bell
                className={`w-4 h-4 shrink-0 ${
                  settings.backgroundAudioEnabled ? 'text-emerald-400' : 'text-[#5B6675]'
                }`}
              />
              <span className="truncate">
                {settings.backgroundAudioEnabled
                  ? `Siaga Talkie aktif di group ${group.name}`
                  : 'Penerimaan suara di background sedang nonaktif'}
              </span>
            </div>
            <span className="font-mono text-[#CBD5E1] shrink-0 tabular-nums inline-flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5" />
              {settings.speakerVolume}%
            </span>
          </div>

          {/* 3 LARGE ALERT BUTTONS */}
          <section>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-sm font-semibold text-[#CBD5E1]">Kirim Peringatan Cepat</h3>
              <button
                type="button"
                onClick={onOpenAlertHistory}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                <span>Riwayat Alert</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => openAlertConfirm('HIJAU')}
                className="min-h-[76px] sm:min-h-[84px] px-2 py-3 rounded-2xl bg-emerald-600/20 hover:bg-emerald-600/30 active:scale-[0.97] border border-emerald-500/50 text-emerald-200 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer"
              >
                <ShieldCheck className="w-6 h-6 text-emerald-400" />
                <span className="text-xs sm:text-sm font-bold tracking-wide text-white">HIJAU</span>
                <span className="text-[11px] font-medium text-emerald-200">AMAN</span>
              </button>

              <button
                type="button"
                onClick={() => openAlertConfirm('KUNING')}
                className="min-h-[76px] sm:min-h-[84px] px-2 py-3 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 active:scale-[0.97] border border-amber-500/50 text-amber-200 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer"
              >
                <AlertTriangle className="w-6 h-6 text-amber-400" />
                <span className="text-xs sm:text-sm font-bold tracking-wide text-white">KUNING</span>
                <span className="text-[11px] font-medium text-amber-200">WASPADA</span>
              </button>

              <button
                type="button"
                onClick={() => openAlertConfirm('MERAH')}
                className="min-h-[76px] sm:min-h-[84px] px-2 py-3 rounded-2xl bg-red-600/25 hover:bg-red-600/35 active:scale-[0.97] border border-red-500/60 text-red-100 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer"
              >
                <ShieldAlert className="w-6 h-6 text-red-400" />
                <span className="text-xs sm:text-sm font-bold tracking-wide text-white">MERAH</span>
                <span className="text-[11px] font-medium text-red-200">DARURAT</span>
              </button>
            </div>
          </section>

          {/* GIANT PTT WALKIE TALKIE CONSOLE */}
          <section className="bg-[#13171C] border border-[#252C35] rounded-3xl px-5 py-7 sm:py-10 flex flex-col items-center text-center select-none">
            {/* Speaker indicator */}
            <div className="min-h-[48px] flex flex-col items-center justify-center mb-4">
              {isRecording ? (
                <>
                  <p className="text-base sm:text-lg font-bold text-red-400 tracking-wide">
                    ANDA SEDANG BICARA...
                  </p>
                  <p className="text-sm font-mono text-white tabular-nums mt-0.5">
                    {formatDuration(recordSeconds)}
                  </p>
                </>
              ) : otherSpeaker ? (
                <>
                  <p className="text-base sm:text-lg font-bold text-amber-400">
                    {otherSpeaker.userName} ({otherSpeaker.userCallsign})
                  </p>
                  <p className="text-xs text-[#CBD5E1] mt-0.5">Sedang mengirim siaran suara...</p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-[#CBD5E1]">Kanal Suara Siaga</p>
                  <p className="text-xs text-[#7D8898] mt-0.5">
                    Tekan & tahan tombol (atau tahan tombol Spasi) untuk bicara
                  </p>
                </>
              )}
            </div>

            {/* Waveform */}
            <div className="h-12 flex items-center justify-center gap-1.5 mb-6" aria-hidden="true">
              {waveLevels.map((lvl, idx) => (
                <span
                  key={idx}
                  className={`w-1.5 rounded-full transition-transform duration-100 ${
                    isRecording
                      ? 'bg-red-500'
                      : otherSpeaker
                        ? 'bg-amber-400'
                        : 'bg-[#2A333E]'
                  }`}
                  style={{
                    height: '44px',
                    transform: `scaleY(${isRecording || otherSpeaker ? lvl : 0.22})`,
                  }}
                />
              ))}
            </div>

            {/* HUGE PTT BUTTON */}
            <div className="relative flex items-center justify-center">
              {(isRecording || otherSpeaker) && (
                <span
                  className={`absolute inset-0 rounded-full animate-ptt-ring ${
                    isRecording ? 'bg-red-500/35' : 'bg-amber-400/25'
                  }`}
                />
              )}
              <button
                type="button"
                aria-label={
                  isLockedByOther
                    ? `Tunggu, ${otherSpeaker?.userName} sedang bicara`
                    : isRecording
                      ? 'Anda sedang bicara, lepas untuk mengirim'
                      : 'Tahan untuk bicara'
                }
                disabled={isLockedByOther}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  beginRecording();
                }}
                onPointerUp={() => finishRecording()}
                onPointerCancel={() => finishRecording()}
                onContextMenu={(e) => e.preventDefault()}
                className={`relative z-10 w-56 h-56 sm:w-64 sm:h-64 rounded-full flex flex-col items-center justify-center gap-2.5 px-6 text-center transition-all duration-150 shadow-2xl touch-none ${
                  isLockedByOther
                    ? 'bg-[#1D232B] border-4 border-amber-500/50 text-amber-200 cursor-not-allowed'
                    : isRecording
                      ? 'bg-red-600 border-4 border-red-300 text-white scale-[0.96] cursor-grabbing'
                      : 'bg-emerald-600 hover:bg-emerald-500 active:scale-[0.96] border-4 border-emerald-300/40 text-white cursor-pointer'
                }`}
              >
                {isLockedByOther ? (
                  <Lock className="w-12 h-12 text-amber-400" />
                ) : isRecording ? (
                  <Radio className="w-14 h-14 text-white" />
                ) : (
                  <Mic className="w-14 h-14 text-white" />
                )}
                <span className="text-lg sm:text-xl font-bold leading-tight tracking-tight">
                  {isLockedByOther
                    ? `TUNGGU, ${otherSpeaker?.userName.toUpperCase()} SEDANG BICARA`
                    : isRecording
                      ? 'ANDA SEDANG BICARA...'
                      : 'TAHAN UNTUK BICARA'}
                </span>
                <span className="text-xs font-medium opacity-90">
                  {isLockedByOther
                    ? 'Saluran sedang dipakai'
                    : isRecording
                      ? 'Lepas tombol untuk mengirim'
                      : `${currentUser.callsign}`}
                </span>
              </button>
            </div>

            {/* Secondary Mode Demo test trigger */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onSimulateMemberSpeaking}
                disabled={isRecording || isLockedByOther}
                className="min-h-[42px] px-4 rounded-xl bg-[#1A2027] hover:bg-[#222A33] disabled:opacity-50 border border-[#2A333E] text-xs font-semibold text-[#CBD5E1] cursor-pointer transition-colors"
              >
                Simulasi Anggota Bicara (Mode Demo)
              </button>
              <button
                type="button"
                onClick={() => setShowMicModal(true)}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#0B0D10] hover:bg-[#1A2027] border border-[#252C35] text-xs font-medium text-[#9BA5B4] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {micPermissionState === 'granted' ? (
                  <Mic className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <MicOff className="w-3.5 h-3.5 text-[#7D8898]" />
                )}
                <span>
                  {micPermissionState === 'granted'
                    ? 'Mikrofon Aktif'
                    : micPermissionState === 'denied'
                      ? 'Mode Simulasi Suara'
                      : 'Izin Mikrofon'}
                </span>
              </button>
            </div>
          </section>
        </div>

        {/* RIGHT SIDEBAR COLUMN: Recent Voice & Quick Members */}
        <aside className="lg:col-span-5 xl:col-span-4 flex flex-col gap-5">
          {/* Recent Voice Broadcasts */}
          <section className="bg-[#13171C] border border-[#252C35] rounded-3xl p-5">
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-base font-bold text-white">Siaran Suara Terakhir</h3>
              <button
                type="button"
                onClick={onOpenVoiceHistory}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                Semua
              </button>
            </div>

            {groupVoices.length === 0 ? (
              <p className="text-sm text-[#7D8898] py-4 text-center">
                Belum ada siaran suara di group ini.
              </p>
            ) : (
              <ul className="divide-y divide-[#222A33]">
                {groupVoices.map((vc) => {
                  const isPlaying = playingId === vc.id;
                  return (
                    <li key={vc.id} className="py-3 first:pt-0 last:pb-0 flex items-center gap-3">
                      <Avatar name={vc.senderName} src={vc.senderPhotoUrl} size="sm" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{vc.senderName}</p>
                        <p className="text-xs text-[#9BA5B4] truncate">
                          <span className="font-mono text-emerald-400">{vc.senderCallsign}</span>
                          {' · '}
                          {formatTimeWIB(vc.createdAt)}
                          {' · '}
                          <span className="tabular-nums">{formatDuration(vc.durationSec)}</span>
                        </p>
                        {vc.note && (
                          <p className="text-xs text-[#7D8898] truncate mt-0.5">{vc.note}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePlayVoice(vc)}
                        aria-label={isPlaying ? 'Hentikan putar ulang' : `Putar suara ${vc.senderName}`}
                        className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                          isPlaying
                            ? 'bg-red-600 text-white'
                            : 'bg-[#1A2027] hover:bg-[#222A33] text-emerald-400'
                        }`}
                      >
                        {isPlaying ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Members Quick List */}
          <section className="bg-[#13171C] border border-[#252C35] rounded-3xl p-5">
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-base font-bold text-white">Anggota Group</h3>
              <button
                type="button"
                onClick={onOpenMembers}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                Kelola
              </button>
            </div>
            <ul className="divide-y divide-[#222A33]">
              {groupMemberRows.slice(0, 5).map(({ member, user }) => {
                const alertMeta = getAlertMeta(member.lastAlertLevel || 'HIJAU');
                return (
                  <li key={member.id} className="py-3 first:pt-0 last:pb-0 flex items-center gap-3">
                    <Avatar name={user.fullName} src={user.photoUrl} size="sm" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{user.fullName}</p>
                      <p className="text-xs text-[#9BA5B4] truncate">
                        <span className="font-mono text-[#CBD5E1]">{user.callsign}</span>
                        {' · '}
                        {member.role === 'admin' ? 'Admin' : user.role}
                        {' · '}
                        <span className={member.isOnline ? 'text-emerald-400' : 'text-[#7D8898]'}>
                          {member.isOnline ? 'Online' : formatRelativeTime(member.lastSeenAt)}
                        </span>
                      </p>
                    </div>
                    <span className={`text-[11px] font-semibold shrink-0 ${alertMeta.text}`}>
                      {alertMeta.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden sticky bottom-0 z-30 bg-[#0B0D10]/95 backdrop-blur-md border-t border-[#1E252D] pb-safe">
        <div className="grid grid-cols-4 h-16">
          <button
            type="button"
            onClick={onOpenVoiceHistory}
            className="flex flex-col items-center justify-center gap-1 text-[#9BA5B4] hover:text-white cursor-pointer"
          >
            <History className="w-5 h-5" />
            <span className="text-[11px] font-medium">Suara</span>
          </button>
          <button
            type="button"
            onClick={onOpenAlertHistory}
            className="flex flex-col items-center justify-center gap-1 text-[#9BA5B4] hover:text-white cursor-pointer"
          >
            <AlertTriangle className="w-5 h-5" />
            <span className="text-[11px] font-medium">Alert</span>
          </button>
          <button
            type="button"
            onClick={onOpenMembers}
            className="flex flex-col items-center justify-center gap-1 text-[#9BA5B4] hover:text-white cursor-pointer"
          >
            <Users className="w-5 h-5" />
            <span className="text-[11px] font-medium">Anggota</span>
          </button>
          <button
            type="button"
            onClick={onOpenInvite}
            className="flex flex-col items-center justify-center gap-1 text-[#9BA5B4] hover:text-white cursor-pointer"
          >
            <QrCode className="w-5 h-5" />
            <span className="text-[11px] font-medium">Undang</span>
          </button>
        </div>
      </nav>

      {/* Microphone Permission Explanation Modal */}
      {showMicModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#13171C] border border-[#2A333E] rounded-3xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="h-12 w-12 rounded-2xl bg-emerald-600/20 flex items-center justify-center text-emerald-400">
                <Mic className="w-6 h-6" />
              </div>
              <button
                type="button"
                onClick={() => setShowMicModal(false)}
                aria-label="Tutup"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-[#1A2027]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <h3 className="text-xl font-bold text-white">Izin Mikrofon Diperlukan</h3>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              Siaga Talkie membutuhkan akses mikrofon hanya saat Anda menekan dan menahan tombol <strong>TAHAN UNTUK BICARA</strong> untuk mengirim pesan suara ke anggota group.
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => handleConfirmMicPermission(true)}
                className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm cursor-pointer"
              >
                Izinkan Mikrofon Asli
              </button>
              <button
                type="button"
                onClick={() => handleConfirmMicPermission(false)}
                className="w-full h-12 rounded-xl bg-[#1A2027] hover:bg-[#222A33] text-[#CBD5E1] font-semibold text-sm cursor-pointer"
              >
                Gunakan Simulasi Mode Demo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Alert Confirmation Modal */}
      {pendingAlertLevel && (() => {
        const meta = getAlertMeta(pendingAlertLevel);
        return (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#13171C] border border-[#2A333E] rounded-3xl p-6 space-y-5">
              <div className="flex items-start gap-3.5">
                <div className={`h-12 w-12 rounded-2xl ${meta.bg} ${meta.solidText} flex items-center justify-center shrink-0`}>
                  {pendingAlertLevel === 'HIJAU' ? (
                    <ShieldCheck className="w-7 h-7" />
                  ) : (
                    <AlertTriangle className="w-7 h-7" />
                  )}
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-white">
                    Kirim Alert {meta.shortLabel} — {meta.label}?
                  </h3>
                  <p className="text-sm text-[#9BA5B4] mt-1">{meta.desc}</p>
                </div>
              </div>

              {pendingAlertLevel === 'MERAH' && (
                <div className="p-3.5 rounded-2xl bg-red-500/15 border border-red-500/40 text-sm text-red-200 leading-snug">
                  Semua anggota group akan menerima peringatan keras, sirine pendek, getar, dan banner merah darurat. Pastikan bukan kepencet.
                </div>
              )}

              <div>
                <label htmlFor="alert-note" className="block text-sm font-medium text-[#CBD5E1] mb-1.5">
                  Catatan Singkat (Opsional)
                </label>
                <textarea
                  id="alert-note"
                  rows={2}
                  value={alertNote}
                  onChange={(e) => setAlertNote(e.target.value)}
                  placeholder="Contoh: orang asing di depan pos ronda"
                  className="w-full px-4 py-3 rounded-xl bg-[#0B0D10] border border-[#2A333E] text-white placeholder-[#5B6675] focus:outline-none focus:border-emerald-500 text-sm resize-none"
                />
              </div>

              <label className="flex items-center gap-3 p-3 rounded-xl bg-[#0B0D10] border border-[#252C35] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeLocation}
                  onChange={(e) => setIncludeLocation(e.target.checked)}
                  className="w-5 h-5 accent-emerald-500 rounded"
                />
                <span className="text-sm text-[#CBD5E1]">
                  Sertakan lokasi terakhir saya untuk tombol Google Maps
                </span>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPendingAlertLevel(null)}
                  disabled={isLocating}
                  className="h-12 rounded-xl bg-[#1A2027] hover:bg-[#222A33] text-white font-semibold text-sm cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={submitAlert}
                  disabled={isLocating}
                  className={`h-12 rounded-xl font-bold text-sm cursor-pointer transition-colors ${meta.bg} ${meta.solidText} hover:opacity-90`}
                >
                  {isLocating ? 'Mengambil lokasi...' : `Kirim ${meta.label}`}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
