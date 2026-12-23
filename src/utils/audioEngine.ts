import type { AlertLevel } from '../types/models';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => undefined);
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function gainLevel(volumePercent: number, multiplier = 0.25): number {
  const clamped = Math.max(0, Math.min(100, volumePercent)) / 100;
  return clamped * multiplier;
}

/** Bunyi "beep" pendek saat mulai tekan tombol bicara (PTT start). */
export function playStartBeep(enabled: boolean, volumePercent: number): void {
  if (!enabled || volumePercent <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(980, now);
  osc.frequency.exponentialRampToValueAtTime(1320, now + 0.065);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(gainLevel(volumePercent, 0.24), now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}

/** Bunyi "roger beep" khas walkie talkie saat selesai bicara. */
export function playEndBeep(enabled: boolean, volumePercent: number): void {
  if (!enabled || volumePercent <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const tones = [
    { f: 1180, start: 0, dur: 0.07 },
    { f: 860, start: 0.085, dur: 0.11 },
  ];
  tones.forEach((t) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(t.f, now + t.start);
    gain.gain.setValueAtTime(0.001, now + t.start);
    gain.gain.linearRampToValueAtTime(gainLevel(volumePercent, 0.22), now + t.start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + t.start + t.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + t.start);
    osc.stop(now + t.start + t.dur + 0.01);
  });
}

/** Bunyi peringatan sesuai tingkat alert (sirine pendek untuk MERAH). */
export function playAlertSound(level: AlertLevel, volumePercent: number): void {
  if (volumePercent <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (level === 'MERAH') {
    // Sirine darurat pendek 3 gelombang
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.linearRampToValueAtTime(1180, now + 0.22);
    osc.frequency.linearRampToValueAtTime(660, now + 0.44);
    osc.frequency.linearRampToValueAtTime(1240, now + 0.66);
    osc.frequency.linearRampToValueAtTime(680, now + 0.88);
    osc.frequency.linearRampToValueAtTime(1220, now + 1.1);
    osc.frequency.linearRampToValueAtTime(660, now + 1.32);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainLevel(volumePercent, 0.22), now + 0.04);
    gain.gain.setValueAtTime(gainLevel(volumePercent, 0.22), now + 1.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.48);
    return;
  }

  if (level === 'KUNING') {
    [0, 0.22].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(740, now + offset);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(gainLevel(volumePercent, 0.14), now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    });
    return;
  }

  // HIJAU - nadanya tenang naik
  [523.25, 659.25].forEach((freq, idx) => {
    const start = now + idx * 0.11;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(gainLevel(volumePercent, 0.16), start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.28);
  });
}

/** Memutar sinyal radio singkat saat replay item riwayat demo yang belum memiliki file audio rekaman. */
export function playSimulatedRadioPlayback(
  durationSec: number,
  volumePercent: number,
  onDone?: () => void
): () => void {
  const ctx = getAudioContext();
  if (!ctx || volumePercent <= 0) {
    const t = window.setTimeout(() => onDone?.(), Math.min(durationSec, 3) * 1000);
    return () => window.clearTimeout(t);
  }
  const playDur = Math.max(1.2, Math.min(durationSec, 3.5));
  const now = ctx.currentTime;

  // Squelch noise lembut khas radio HT
  const bufferSize = Math.floor(ctx.sampleRate * playDur);
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = (Math.random() * 2 - 1) * 0.04;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1200;
  filter.Q.value = 0.8;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(gainLevel(volumePercent, 0.45), now + 0.05);
  gain.gain.setValueAtTime(gainLevel(volumePercent, 0.35), now + playDur - 0.1);
  gain.gain.exponentialRampToValueAtTime(0.001, now + playDur);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + playDur);

  const timer = window.setTimeout(() => {
    playEndBeep(true, volumePercent);
    onDone?.();
  }, playDur * 1000);

  return () => {
    window.clearTimeout(timer);
    try {
      noise.stop();
    } catch {
      // already stopped
    }
  };
}

export function triggerVibration(pattern: number | number[], enabled: boolean): void {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Vibration API not supported
  }
}

export function speakIndonesianTTS(text: string, volumePercent: number): void {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || volumePercent <= 0) {
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'id-ID';
    utter.rate = 1.05;
    utter.volume = Math.max(0.1, Math.min(1, volumePercent / 100));
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech errors
  }
}
