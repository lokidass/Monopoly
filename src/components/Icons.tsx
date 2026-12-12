import React from 'react';
import {
  Bolt,
  Cat,
  Crown,
  Flame,
  Gem,
  Ghost,
  Rocket,
  Star,
} from 'lucide-react';
import { PlayerAvatarId } from '@shared/types';

export const AVATAR_OPTIONS: { id: PlayerAvatarId; label: string }[] = [
  { id: 'crown', label: 'Crown' },
  { id: 'rocket', label: 'Rocket' },
  { id: 'gem', label: 'Diamond' },
  { id: 'flame', label: 'Flame' },
  { id: 'ghost', label: 'Ghost' },
  { id: 'star', label: 'Star' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'cat', label: 'Cat' },
];

export function AvatarIcon({
  avatar,
  className = 'w-4 h-4',
}: {
  avatar: PlayerAvatarId;
  className?: string;
}) {
  switch (avatar) {
    case 'crown':
      return <Crown className={className} />;
    case 'rocket':
      return <Rocket className={className} />;
    case 'gem':
      return <Gem className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'ghost':
      return <Ghost className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'bolt':
      return <Bolt className={className} />;
    case 'cat':
      return <Cat className={className} />;
    default:
      return <Crown className={className} />;
  }
}

export function CountryFlag({
  code,
  className = 'w-5 h-3.5 rounded-[2px] shadow-sm shrink-0',
}: {
  code?: string;
  className?: string;
}) {
  if (!code) return null;
  switch (code) {
    case 'BR':
      return (
        <svg viewBox="0 0 24 16" className={className}>
          <rect width="24" height="16" fill="#009c3b" />
          <polygon points="12,2 22,8 12,14 2,8" fill="#ffdf00" />
          <circle cx="12" cy="8" r="3.5" fill="#002776" />
        </svg>
      );
    case 'IL':
      return (
        <svg viewBox="0 0 24 16" className={className}>
          <rect width="24" height="16" fill="#ffffff" />
          <rect y="2" width="24" height="2.2" fill="#0038b8" />
          <rect y="11.8" width="24" height="2.2" fill="#0038b8" />
          <polygon points="12,4.8 14.8,9.8 9.2,9.8" fill="none" stroke="#0038b8" strokeWidth="1" />
          <polygon points="12,11.2 14.8,6.2 9.2,6.2" fill="none" stroke="#0038b8" strokeWidth="1" />
        </svg>
      );
    case 'IT':
      return (
        <svg viewBox="0 0 24 16" className={className}>
          <rect width="8" height="16" x="0" fill="#009246" />
          <rect width="8" height="16" x="8" fill="#ffffff" />
          <rect width="8" height="16" x="16" fill="#ce2b37" />
        </svg>
      );
    case 'DE':
      return (
        <svg viewBox="0 0 24 16" className={className}>
          <rect width="24" height="5.33" y="0" fill="#111827" />
          <rect width="24" height="5.33" y="5.33" fill="#dd0000" />
          <rect width="24" height="5.34" y="10.66" fill="#ffce00" />
        </svg>
      );
    case 'CN':
      return (
        <svg viewBox="0 0 24 16" className={className}>
          <rect width="24" height="16" fill="#de2910" />
          <circle cx="5.5" cy="5" r="2" fill="#ffde00" />
          <circle cx="9" cy="3" r="0.7" fill="#ffde00" />
          <circle cx="10.2" cy="4.8" r="0.7" fill="#ffde00" />
          <circle cx="10.2" cy="7" r="0.7" fill="#ffde00" />
          <circle cx="8.8" cy="8.5" r="0.7" fill="#ffde00" />
        </svg>
      );
    case 'FR':
      return (
        <svg viewBox="0 0 24 16" className={className}>
          <rect width="8" height="16" x="0" fill="#0055a4" />
          <rect width="8" height="16" x="8" fill="#ffffff" />
          <rect width="8" height="16" x="16" fill="#ef4135" />
        </svg>
      );
    case 'GB':
      return (
        <svg viewBox="0 0 24 16" className={className}>
          <rect width="24" height="16" fill="#012169" />
          <path d="M0,0 L24,16 M24,0 L0,16" stroke="#ffffff" strokeWidth="2.8" />
          <path d="M0,0 L24,16 M24,0 L0,16" stroke="#c8102e" strokeWidth="1.4" />
          <path d="M12,0 V16 M0,8 H24" stroke="#ffffff" strokeWidth="4.2" />
          <path d="M12,0 V16 M0,8 H24" stroke="#c8102e" strokeWidth="2.4" />
        </svg>
      );
    case 'US':
      return (
        <svg viewBox="0 0 24 16" className={className}>
          <rect width="24" height="16" fill="#ffffff" />
          {[0, 2, 4, 6, 8, 10, 12, 14].map((y, idx) =>
            idx % 2 === 0 ? <rect key={y} y={y} width="24" height="2" fill="#b22234" /> : null
          )}
          <rect width="11" height="9" fill="#3c3b6e" />
          <circle cx="3" cy="2.5" r="0.7" fill="#fff" />
          <circle cx="6" cy="2.5" r="0.7" fill="#fff" />
          <circle cx="8.5" cy="2.5" r="0.7" fill="#fff" />
          <circle cx="4.5" cy="4.5" r="0.7" fill="#fff" />
          <circle cx="7.5" cy="4.5" r="0.7" fill="#fff" />
          <circle cx="3" cy="6.5" r="0.7" fill="#fff" />
          <circle cx="6" cy="6.5" r="0.7" fill="#fff" />
          <circle cx="8.5" cy="6.5" r="0.7" fill="#fff" />
        </svg>
      );
    default:
      return null;
  }
}
