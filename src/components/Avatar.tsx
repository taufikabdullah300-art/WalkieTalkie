import { useState } from 'react';
import { getInitials } from '../utils/validators';

interface AvatarProps {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-24 w-24 text-2xl',
};

export function Avatar({ name, src, size = 'md', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_MAP[size]} shrink-0 rounded-full object-cover bg-[#1A2027] ring-1 ring-white/10 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${SIZE_MAP[size]} shrink-0 rounded-full bg-[#1E2630] ring-1 ring-white/10 flex items-center justify-center font-semibold text-emerald-300 tracking-wide ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
