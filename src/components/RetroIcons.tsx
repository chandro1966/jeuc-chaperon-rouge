import React from 'react';

/** Bespoke retro fairy-tale SVG crest emblem for the Title Screen */
export const TitleEmblem: React.FC = () => (
  <svg
    viewBox="0 0 460 176"
    className="w-full max-w-[460px] h-auto drop-shadow-[0_6px_0_rgba(10,8,7,0.75)]"
    role="img"
    aria-label="Chaperon Rouge 3D — Labyrinthe de la Forêt"
  >
    {/* Wooden banner plaque */}
    <rect x="8" y="28" width="444" height="136" rx="6" fill="#1d1512" stroke="#b6824c" strokeWidth="4" />
    <rect x="16" y="36" width="428" height="120" rx="3" fill="none" stroke="#5c3e26" strokeWidth="2" />

    {/* Retro corner rivets */}
    <rect x="20" y="40" width="6" height="6" fill="#e5b86e" />
    <rect x="434" y="40" width="6" height="6" fill="#e5b86e" />
    <rect x="20" y="146" width="6" height="6" fill="#e5b86e" />
    <rect x="434" y="146" width="6" height="6" fill="#e5b86e" />

    {/* Top centerpiece crest: Crimson Hood + Pine Silhouettes */}
    <g transform="translate(230, 32)">
      <polygon points="-58,10 -42,-16 -26,10" fill="#24532c" stroke="#121c15" strokeWidth="2.5" />
      <polygon points="26,10 42,-16 58,10" fill="#24532c" stroke="#121c15" strokeWidth="2.5" />
      <circle cx="0" cy="-2" r="24" fill="#241a16" stroke="#e8ba71" strokeWidth="3" />
      {/* Little Red Hood pixel silhouette */}
      <path d="M0,-20 L15,6 L11,14 L-11,14 L-15,6 Z" fill="#d92626" stroke="#140b09" strokeWidth="2.5" />
      <rect x="-6" y="-5" width="12" height="11" rx="2" fill="#f7cfa8" />
      <rect x="-4" y="-1" width="2.5" height="2.5" fill="#1c1412" />
      <rect x="1.5" y="-1" width="2.5" height="2.5" fill="#1c1412" />
    </g>

    {/* Pixel apples flanking the title */}
    <g transform="translate(46, 98)">
      <circle cx="0" cy="2" r="11" fill="#e02b2b" stroke="#140b09" strokeWidth="2.5" />
      <rect x="-4" y="-4" width="4" height="4" fill="#ff8f8f" />
      <rect x="-1.5" y="-13" width="3" height="6" fill="#5e3a1c" />
      <polygon points="1,-11 10,-15 8,-7" fill="#4cb944" />
    </g>
    <g transform="translate(414, 98)">
      <circle cx="0" cy="2" r="11" fill="#f2bd32" stroke="#140b09" strokeWidth="2.5" />
      <rect x="-4" y="-4" width="4" height="4" fill="#fff1a8" />
      <rect x="-1.5" y="-13" width="3" height="6" fill="#5e3a1c" />
      <polygon points="1,-11 10,-15 8,-7" fill="#8ee026" />
    </g>

    {/* Crisp retro title lettering */}
    <text
      x="230"
      y="94"
      textAnchor="middle"
      fill="#fff5e0"
      stroke="#140b09"
      strokeWidth="5"
      paintOrder="stroke fill"
      style={{ fontFamily: "'Silkscreen', monospace", fontSize: '26px', fontWeight: 700, letterSpacing: '0.03em' }}
    >
      CHAPERON ROUGE
    </text>
    <text
      x="230"
      y="128"
      textAnchor="middle"
      fill="#f5c66b"
      stroke="#140b09"
      strokeWidth="4"
      paintOrder="stroke fill"
      style={{ fontFamily: "'Silkscreen', monospace", fontSize: '18px', fontWeight: 700, letterSpacing: '0.1em' }}
    >
      LABYRINTHE 3D
    </text>
  </svg>
);

export const PixelHeartIcon: React.FC<{ filled: boolean; className?: string }> = ({
  filled,
  className = 'w-6 h-6',
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M5 4h5v2h4V4h5v2h2v6h-2v2h-2v2h-2v2h-2v2h-2v-2H9v-2H7v-2H5v-2H3V6h2V4z"
      fill={filled ? '#dc2626' : '#261d1a'}
      stroke="#120b09"
      strokeWidth="2"
    />
    {filled && <rect x="6" y="7" width="3" height="3" fill="#ff9e9e" />}
  </svg>
);

export const PixelAppleIcon: React.FC<{ golden?: boolean; className?: string }> = ({
  golden = false,
  className = 'w-5 h-5',
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <rect x="11" y="2" width="2" height="5" fill="#6b4226" />
    <path d="M13 3h5v3h-5z" fill={golden ? '#9ef01a' : '#3fb950'} stroke="#120b09" strokeWidth="1.2" />
    <path
      d="M7 7h10l3 4v6l-4 4H8l-4-4v-6l3-4z"
      fill={golden ? '#f5c23b' : '#e02d2d'}
      stroke="#120b09"
      strokeWidth="2"
    />
    <rect x="7" y="10" width="3" height="3" fill={golden ? '#fff5b8' : '#ff9999'} />
  </svg>
);

export const PixelCottageIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <polygon points="12,3 22,12 2,12" fill="#c74b2b" stroke="#120b09" strokeWidth="1.8" />
    <rect x="5" y="12" width="14" height="9" fill="#efe2c6" stroke="#120b09" strokeWidth="1.8" />
    <rect x="10" y="15" width="4" height="6" fill="#633a1e" />
    <rect x="6.5" y="14" width="2.5" height="2.5" fill="#ffcf5c" />
    <rect x="15" y="14" width="2.5" height="2.5" fill="#ffcf5c" />
  </svg>
);

export const WolfAlertIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <polygon points="4,4 9,9 4,13" fill="#525260" stroke="#120b09" strokeWidth="1.6" />
    <polygon points="20,4 15,9 20,13" fill="#525260" stroke="#120b09" strokeWidth="1.6" />
    <path d="M5 10h14l-2 10H7L5 10z" fill="#464652" stroke="#120b09" strokeWidth="1.8" />
    <rect x="7.5" y="12.5" width="3" height="2.5" fill="#ff9f1c" />
    <rect x="13.5" y="12.5" width="3" height="2.5" fill="#ff9f1c" />
    <rect x="10.5" y="17" width="3" height="2" fill="#181414" />
  </svg>
);

export const SoundIcon: React.FC<{ muted: boolean; className?: string }> = ({
  muted,
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
    <polygon points="4,9 9,9 14,4 14,20 9,15 4,15" fill="currentColor" strokeLinejoin="round" />
    {muted ? (
      <>
        <line x1="17" y1="9" x2="22" y2="15" />
        <line x1="22" y1="9" x2="17" y2="15" />
      </>
    ) : (
      <>
        <path d="M17.5 8.5a5 5 0 0 1 0 7" />
        <path d="M20 5.5a9 9 0 0 1 0 13" />
      </>
    )}
  </svg>
);

export const CameraIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
    <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" fill="currentColor" />
  </svg>
);

export const PauseIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <rect x="6" y="4" width="4.5" height="16" rx="1" />
    <rect x="13.5" y="4" width="4.5" height="16" rx="1" />
  </svg>
);

export const RestartIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <polyline points="3 3 3 8 8 8" />
  </svg>
);

export const TrophyIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M6 4h12v5a6 6 0 0 1-12 0V4Z"
      fill="#f5c23b"
      stroke="#140b09"
      strokeWidth="1.8"
    />
    <path
      d="M6 6H3v3a3 3 0 0 0 3 3M18 6h3v3a3 3 0 0 1-3 3"
      fill="none"
      stroke="#f5c23b"
      strokeWidth="2"
    />
    <rect x="10.5" y="14" width="3" height="4" fill="#d99b26" />
    <rect x="7" y="18" width="10" height="3" rx="1" fill="#f5c23b" stroke="#140b09" strokeWidth="1.5" />
  </svg>
);
