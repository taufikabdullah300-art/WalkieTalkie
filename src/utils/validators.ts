import type { AlertLevel } from '../types/models';

export function normalizeIndonesianPhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-().]/g, '');
  if (cleaned.startsWith('+62')) return '0' + cleaned.slice(3);
  if (cleaned.startsWith('62')) return '0' + cleaned.slice(2);
  return cleaned;
}

export function isValidIndonesianPhone(raw: string): boolean {
  const cleaned = raw.replace(/[\s\-().]/g, '');
  return /^(\+62|62|0)8[1-9][0-9]{6,11}$/.test(cleaned);
}

export function formatIndonesianPhone(raw: string): string {
  const norm = normalizeIndonesianPhone(raw);
  if (norm.length >= 10) {
    return `${norm.slice(0, 4)}-${norm.slice(4, 8)}-${norm.slice(8)}`;
  }
  return norm;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function generateInviteCode(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTimeWIB(isoDate: string): string {
  try {
    const date = new Date(isoDate);
    return (
      date.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }) + ' WIB'
    );
  } catch {
    return '-';
  }
}

export function formatDateTimeID(isoDate: string): string {
  try {
    const date = new Date(isoDate);
    return date.toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return '-';
  }
}

export function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 45) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay} hari lalu`;
}

export function getAlertMeta(level: AlertLevel) {
  switch (level) {
    case 'MERAH':
      return {
        label: 'DARURAT',
        shortLabel: 'MERAH',
        desc: 'Ada maling atau kejadian berbahaya / tidak terduga.',
        bg: 'bg-red-600',
        softBg: 'bg-red-500/15',
        border: 'border-red-500/40',
        text: 'text-red-400',
        solidText: 'text-white',
      };
    case 'KUNING':
      return {
        label: 'WASPADA',
        shortLabel: 'KUNING',
        desc: 'Ada orang atau aktivitas mencurigakan di sekitar.',
        bg: 'bg-amber-500',
        softBg: 'bg-amber-500/15',
        border: 'border-amber-500/40',
        text: 'text-amber-400',
        solidText: 'text-[#0B0D10]',
      };
    default:
      return {
        label: 'AMAN',
        shortLabel: 'HIJAU',
        desc: 'Kondisi lingkungan aman dan terkendali.',
        bg: 'bg-emerald-600',
        softBg: 'bg-emerald-500/15',
        border: 'border-emerald-500/40',
        text: 'text-emerald-400',
        solidText: 'text-white',
      };
  }
}

export function buildGoogleMapsUrl(lat?: number, lng?: number, label?: string): string {
  if (typeof lat === 'number' && typeof lng === 'number') {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  const q = encodeURIComponent(label || 'Pos Ronda');
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
