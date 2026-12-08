import React from 'react';

export const TitleCrestSvg: React.FC<{ className?: string }> = ({ className = 'w-16 h-16 shrink-0' }) => (
  <svg viewBox="0 0 110 120" fill="none" className={className} aria-hidden="true">
    <path
      d="M55 6 L100 28 L92 84 L55 114 L18 84 L10 28 Z"
      fill="#130e1a"
      stroke="#e11d48"
      strokeWidth="4"
    />
    <path
      d="M55 17 L88 34 L81 78 L55 102 L29 78 L22 34 Z"
      fill="#1e1526"
      stroke="#fbbf24"
      strokeWidth="1.8"
      strokeOpacity="0.7"
    />
    {/* Five-petal Anti-Magic Emblem + Greatsword */}
    <circle cx="55" cy="52" r="14" fill="none" stroke="#f43f5e" strokeWidth="3" />
    <path d="M51 24 L59 24 L61 74 L55 84 L49 74 Z" fill="#e2e8f0" stroke="#0b0810" strokeWidth="1.6" />
    <rect x="38" y="72" width="34" height="6" rx="2" fill="#fbbf24" stroke="#0b0810" strokeWidth="1.5" />
  </svg>
);

export const SwordIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path d="M19 3L14 5L6 13L8.5 15.5L16.5 7.5L19 3Z" fill="#e2e8f0" stroke="#0f0b14" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M5 12L9 16" stroke="#f43f5e" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M6.5 14.5L3.5 17.5L5.5 19.5L8.5 16.5" fill="#fbbf24" stroke="#0f0b14" strokeWidth="1.5" />
  </svg>
);

export const ParryIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path
      d="M12 3L4 6.5V12C4 16.8 7.4 20.6 12 22C16.6 20.6 20 16.8 20 12V6.5L12 3Z"
      fill="#1e1528"
      stroke="#f43f5e"
      strokeWidth="2"
    />
    <path d="M9 12L11.5 14.5L16 9.5" stroke="#fbbf24" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const DashIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path d="M4 12H16M16 12L12 8M16 12L12 16" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M3 7H10M5 17H11" stroke="#e2e8f0" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const ZoneIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <circle cx="12" cy="12" r="8" fill="#2a101d" stroke="#f43f5e" strokeWidth="2" />
    <circle cx="12" cy="12" r="4" fill="#fb7185" stroke="#0f0b14" strokeWidth="1.4" />
    <path d="M12 2V5M12 19V22M2 12H5M19 12H22" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const WingIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path
      d="M4 17C5 10 10 5 20 4C18 8 15 10 12 11C15 11 18 12 20 14C16 15 13 15 10 15C12 16.5 14 18 15 20C10 20 6 19 4 17Z"
      fill="#e11d48"
      stroke="#0f0b14"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

export const CoinIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <circle cx="12" cy="12" r="9" fill="#f59e0b" stroke="#0f0b14" strokeWidth="2" />
    <circle cx="12" cy="12" r="5.5" fill="#fbbf24" stroke="#92400e" strokeWidth="1.3" />
  </svg>
);

export const MuteIcon: React.FC<{ muted: boolean; className?: string }> = ({ muted, className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path d="M11 5L6 9H3V15H6L11 19V5Z" fill="#f8f5f0" stroke="#0f0b14" strokeWidth="1.5" strokeLinejoin="round" />
    {muted ? (
      <path d="M16 9L21 15M21 9L16 15" stroke="#f43f5e" strokeWidth="2.4" strokeLinecap="round" />
    ) : (
      <path d="M15.5 8.5C17 10 17 14 15.5 15.5M18.5 6C21 9 21 15 18.5 18" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
    )}
  </svg>
);

export const PauseIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <rect x="6" y="5" width="4.5" height="14" rx="1" fill="#f8f5f0" stroke="#0f0b14" strokeWidth="1.5" />
    <rect x="13.5" y="5" width="4.5" height="14" rx="1" fill="#f8f5f0" stroke="#0f0b14" strokeWidth="1.5" />
  </svg>
);

export const RestartIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path d="M4 12A8 8 0 1 1 6.5 17.8" stroke="#f8f5f0" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M4 7V12.5H9.5" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
