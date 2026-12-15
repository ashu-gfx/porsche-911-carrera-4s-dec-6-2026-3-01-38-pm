import React from 'react';

interface PorscheCrestProps {
  className?: string;
}

export const PorscheCrest: React.FC<PorscheCrestProps> = ({ className = 'w-12 h-16' }) => {
  return (
    <svg
      viewBox="0 0 120 156"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Porsche Crest"
    >
      <defs>
        <linearGradient id="crestGold" x1="15" y1="8" x2="105" y2="148" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EBD584" />
          <stop offset="45%" stopColor="#D3B152" />
          <stop offset="100%" stopColor="#B89033" />
        </linearGradient>
        <linearGradient id="crestGoldDark" x1="0" y1="0" x2="120" y2="156" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9D7825" />
          <stop offset="100%" stopColor="#725517" />
        </linearGradient>
        <clipPath id="shieldInnerClip">
          <path d="M16 32 H104 V88 C104 118 60 140 60 140 C60 140 16 118 16 88 V32 Z" />
        </clipPath>
      </defs>

      {/* Outer shield border */}
      <path
        d="M8 15 C38 6 82 6 112 15 V89 C112 125 60 150 60 150 C60 150 8 125 8 89 V15 Z"
        fill="url(#crestGold)"
        stroke="#4A3810"
        strokeWidth="2.5"
      />

      {/* Inner recessed ridge */}
      <path
        d="M12 19 C39 11 81 11 108 19 V88 C108 121 60 144.5 60 144.5 C60 144.5 12 121 12 88 V19 Z"
        fill="url(#crestGold)"
        stroke="#7D5E19"
        strokeWidth="1.5"
      />

      {/* PORSCHE top header text */}
      <text
        x="60"
        y="25.5"
        textAnchor="middle"
        fill="#1E180B"
        fontSize="10.2"
        fontWeight="800"
        letterSpacing="2.4"
        fontFamily="Montserrat, sans-serif"
      >
        PORSCHE
      </text>

      {/* Quadrant field clipped to inner shield */}
      <g clipPath="url(#shieldInnerClip)">
        {/* Top-left & bottom-right gold quarters */}
        <rect x="16" y="32" width="44" height="54" fill="url(#crestGold)" />
        <rect x="60" y="86" width="44" height="56" fill="url(#crestGold)" />

        {/* Top-right red & black stripes */}
        <rect x="60" y="32" width="44" height="13.5" fill="#9E1A1E" />
        <rect x="60" y="45.5" width="44" height="13.5" fill="#181818" />
        <rect x="60" y="59" width="44" height="13.5" fill="#9E1A1E" />
        <rect x="60" y="72.5" width="44" height="13.5" fill="#181818" />

        {/* Bottom-left red & black stripes */}
        <rect x="16" y="86" width="44" height="13.5" fill="#9E1A1E" />
        <rect x="16" y="99.5" width="44" height="13.5" fill="#181818" />
        <rect x="16" y="113" width="44" height="13.5" fill="#9E1A1E" />
        <rect x="16" y="126.5" width="44" height="14" fill="#181818" />

        {/* Württemberg antlers in top-left */}
        <g stroke="#181818" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M22 44 C32 43 44 41 53 39" />
          <path d="M29 43 L31 37 M37 42 L39 36 M45 40 L47 35" />
          <path d="M22 57 C32 56 44 54 53 52" />
          <path d="M29 56 L31 50 M37 55 L39 49 M45 53 L47 48" />
          <path d="M22 70 C32 69 44 67 53 65" />
          <path d="M29 69 L31 63 M37 68 L39 62 M45 66 L47 61" />
        </g>

        {/* Württemberg antlers in bottom-right */}
        <g stroke="#181818" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M67 98 C77 97 88 95 97 93" />
          <path d="M74 97 L76 91 M82 96 L84 90 M90 94 L92 89" />
          <path d="M67 111 C77 110 88 108 97 106" />
          <path d="M74 110 L76 104 M82 109 L84 103 M90 107 L92 102" />
          <path d="M67 124 C77 123 88 121 97 119" />
          <path d="M74 123 L76 117 M82 122 L84 116 M90 120 L92 115" />
        </g>

        {/* Quadrant dividing borders */}
        <line x1="60" y1="32" x2="60" y2="140" stroke="#5A4212" strokeWidth="1.8" />
        <line x1="16" y1="86" x2="104" y2="86" stroke="#5A4212" strokeWidth="1.8" />
      </g>

      {/* Inner shield border stroke */}
      <path
        d="M16 32 H104 V88 C104 118 60 140 60 140 C60 140 16 118 16 88 V32 Z"
        fill="none"
        stroke="#5A4212"
        strokeWidth="2"
      />

      {/* Central Stuttgart Escutcheon */}
      <path
        d="M42 57 H78 V88 C78 102 60 112 60 112 C60 112 42 102 42 88 V57 Z"
        fill="url(#crestGold)"
        stroke="#4A3810"
        strokeWidth="2"
      />
      <line x1="42" y1="68" x2="78" y2="68" stroke="#5A4212" strokeWidth="1.4" />
      <text
        x="60"
        y="65"
        textAnchor="middle"
        fill="#181818"
        fontSize="5.6"
        fontWeight="800"
        letterSpacing="0.8"
        fontFamily="Montserrat, sans-serif"
      >
        STUTTGART
      </text>

      {/* Rearing Black Horse silhouette */}
      <path
        d="M65 73 C67 72 69 74 68 77 C66 78 65 80 65 82 C67 84 68 88 66 93 C67 96 69 99 70 103 L67 104 C65 100 64 97 62 95 C59 95 57 96 55 98 L53 104 L50 103 L52 96 C50 93 49 89 51 86 C49 84 48 80 51 77 C54 75 58 77 60 75 C61 73 63 72 65 73 Z"
        fill="#141414"
      />
      {/* Horse raised forelegs & tail */}
      <path
        d="M52 82 L47 86 L49 88 L54 84 M54 84 L48 90 L50 92 L56 86 M66 86 C71 86 73 91 71 95"
        stroke="#141414"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
};
