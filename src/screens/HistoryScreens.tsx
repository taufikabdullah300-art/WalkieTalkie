import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Play,
  ShieldCheck,
  Square,
  Volume2,
} from 'lucide-react';
import type { Alert, AlertLevel, AppSettings, Group, VoiceBroadcast } from '../types/models';
import {
  buildGoogleMapsUrl,
  formatDateTimeID,
  formatDuration,
  getAlertMeta,
} from '../utils/validators';
import { playEndBeep, playSimulatedRadioPlayback } from '../utils/audioEngine';
import { Avatar } from '../components/Avatar';

interface VoiceHistoryScreenProps {
  group: Group;
  voiceBroadcasts: VoiceBroadcast[];
  settings: AppSettings;
  onBack: () => void;
}

export function VoiceHistoryScreen({
  group,
  voiceBroadcasts,
  settings,
  onBack,
}: VoiceHistoryScreenProps) {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  const items = voiceBroadcasts
    .filter((v) => v.groupId === group.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const handleTogglePlay = (vc: VoiceBroadcast) => {
    if (playingId === vc.id) {
      stopRef.current?.();
      stopRef.current = null;
      setPlayingId(null);
      return;
    }
    stopRef.current?.();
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
        stopRef.current = playSimulatedRadioPlayback(vc.durationSec, settings.speakerVolume, () =>
          setPlayingId(null)
        );
      });
      stopRef.current = () => {
        audio.pause();
        audio.currentTime = 0;
      };
      return;
    }

    stopRef.current = playSimulatedRadioPlayback(vc.durationSec, settings.speakerVolume, () =>
      setPlayingId(null)
    );
  };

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
              <h1 className="text-lg font-bold text-white truncate">Riwayat Siaran Suara</h1>
              <p className="text-xs text-[#9BA5B4] truncate">
                {group.name} · {items.length} rekaman
              </p>
            </div>
          </div>

          <span className="text-xs font-mono text-[#9BA5B4] inline-flex items-center gap-1 tabular-nums shrink-0">
            <Volume2 className="w-4 h-4" />
            {settings.speakerVolume}%
          </span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        {items.length === 0 ? (
          <div className="bg-[#13171C] border border-[#252C35] rounded-3xl p-8 text-center">
            <p className="text-sm text-[#9BA5B4]">Belum ada riwayat siaran suara di group ini.</p>
          </div>
        ) : (
          <ul className="bg-[#13171C] border border-[#252C35] rounded-3xl divide-y divide-[#222A33] px-5">
            {items.map((vc) => {
              const isPlaying = playingId === vc.id;
              return (
                <li key={vc.id} className="py-4 flex items-center gap-3.5">
                  <Avatar name={vc.senderName} src={vc.senderPhotoUrl} size="md" />
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-semibold text-white truncate">{vc.senderName}</p>
                    <p className="text-xs text-[#9BA5B4] mt-0.5 flex flex-wrap items-center gap-x-1.5">
                      <span className="font-mono text-emerald-400">{vc.senderCallsign}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateTimeID(vc.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums text-[#CBD5E1]">
                        {formatDuration(vc.durationSec)}
                      </span>
                      {vc.isSimulated && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#7D8898]">Audio simulasi demo</span>
                        </>
                      )}
                    </p>
                    {vc.note && <p className="text-xs text-[#7D8898] mt-1">{vc.note}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTogglePlay(vc)}
                    className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors ${
                      isPlaying
                        ? 'bg-red-600 text-white'
                        : 'bg-[#1A2027] hover:bg-[#222A33] text-emerald-400'
                    }`}
                  >
                    {isPlaying ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Berhenti</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Putar</span>
                      </>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}

interface AlertHistoryScreenProps {
  group: Group;
  alerts: Alert[];
  isAdmin: boolean;
  onBack: () => void;
  onResolveAlert: (alertId: string) => void;
}

export function AlertHistoryScreen({
  group,
  alerts,
  isAdmin,
  onBack,
  onResolveAlert,
}: AlertHistoryScreenProps) {
  const [filter, setFilter] = useState<'SEMUA' | AlertLevel>('SEMUA');

  const items = alerts
    .filter((a) => a.groupId === group.id)
    .filter((a) => (filter === 'SEMUA' ? true : a.level === filter))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const tabs: Array<{ id: 'SEMUA' | AlertLevel; label: string }> = [
    { id: 'SEMUA', label: 'Semua' },
    { id: 'MERAH', label: 'Merah' },
    { id: 'KUNING', label: 'Kuning' },
    { id: 'HIJAU', label: 'Hijau' },
  ];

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
            <h1 className="text-lg font-bold text-white truncate">Riwayat Alert</h1>
            <p className="text-xs text-[#9BA5B4] truncate">{group.name}</p>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-5">
        {/* Filter segmented control */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#13171C] border border-[#252C35] w-fit">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-[#222A33] text-white'
                  : 'text-[#9BA5B4] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {items.length === 0 ? (
          <div className="bg-[#13171C] border border-[#252C35] rounded-3xl p-8 text-center">
            <p className="text-sm text-[#9BA5B4]">Tidak ada riwayat alert pada filter ini.</p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {items.map((alert) => {
              const meta = getAlertMeta(alert.level);
              return (
                <article
                  key={alert.id}
                  className={`bg-[#13171C] border rounded-3xl p-5 space-y-3 ${
                    alert.status === 'AKTIF' && alert.level === 'MERAH'
                      ? 'border-red-500/60'
                      : 'border-[#252C35]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`h-10 w-10 rounded-xl ${meta.bg} ${meta.solidText} flex items-center justify-center shrink-0`}
                      >
                        {alert.level === 'HIJAU' ? (
                          <ShieldCheck className="w-5 h-5" />
                        ) : (
                          <AlertTriangle className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-white">
                          <span className={meta.text}>
                            {meta.shortLabel} — {meta.label}
                          </span>
                          {' · '}
                          <span className="text-sm font-medium text-[#CBD5E1]">
                            {alert.status === 'DITANGANI' ? 'Sudah Ditangani' : 'Aktif'}
                          </span>
                        </h2>
                        <p className="text-xs text-[#9BA5B4] mt-0.5">
                          {alert.senderName} ({alert.senderCallsign}) ·{' '}
                          {formatDateTimeID(alert.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {(alert.latitude || alert.locationLabel) && (
                        <a
                          href={buildGoogleMapsUrl(
                            alert.latitude,
                            alert.longitude,
                            alert.locationLabel
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[38px] px-3.5 rounded-xl bg-[#1A2027] hover:bg-[#222A33] border border-[#2A333E] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Lihat Lokasi</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {isAdmin && alert.status === 'AKTIF' && alert.level !== 'HIJAU' && (
                        <button
                          type="button"
                          onClick={() => onResolveAlert(alert.id)}
                          className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Sudah Ditangani</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-[#E2E8F0] leading-relaxed">{alert.note}</p>

                  <div className="text-xs text-[#7D8898] flex flex-wrap gap-x-2 gap-y-1">
                    {alert.locationLabel && <span>Lokasi: {alert.locationLabel}</span>}
                    {typeof alert.latitude === 'number' && typeof alert.longitude === 'number' && (
                      <span className="font-mono tabular-nums">
                        ({alert.latitude}, {alert.longitude})
                      </span>
                    )}
                    {alert.status === 'DITANGANI' && alert.resolvedByName && (
                      <span className="text-emerald-400">
                        · Ditangani oleh {alert.resolvedByName}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
