import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeCanvasProps {
  value: string;
  size?: number;
  className?: string;
}

export function QrCodeCanvas({ value, size = 200, className = '' }: QrCodeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setError(false);
    QRCode.toCanvas(
      canvas,
      value,
      {
        width: size,
        margin: 2,
        color: {
          dark: '#0B0D10',
          light: '#F8FAFC',
        },
        errorCorrectionLevel: 'M',
      },
      (err) => {
        if (err) setError(true);
      }
    );
  }, [value, size]);

  if (error) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-2xl bg-[#1A2027] border border-[#252C35] flex items-center justify-center text-xs text-[#9BA5B4] text-center p-4 ${className}`}
      >
        Kode QR gagal dibuat: {value}
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={`rounded-2xl bg-slate-50 p-2 ${className}`}
      aria-label={`QR Code undangan ${value}`}
    />
  );
}
