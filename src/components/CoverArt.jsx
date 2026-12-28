import React, { useState } from 'react';

/**
 * Renders live store artwork URLs (Steam / Epic / CheapShark / RAWG),
 * local generated .jpg covers, and bespoke SVG fallback illustrations.
 */
export default function CoverArt({ cover, alt = '', className = '' }) {
  const [imgError, setImgError] = useState(false);

  const isUrl =
    cover &&
    (cover.startsWith('http://') ||
      cover.startsWith('https://') ||
      cover.endsWith('.jpg') ||
      cover.endsWith('.png') ||
      cover.endsWith('.webp'));

  if (isUrl && !imgError) {
    return (
      <img
        src={cover}
        alt={alt}
        className={className}
        loading="lazy"
        onError={() => setImgError(true)}
      />
    );
  }

  if (cover === 'svg:desert') {
    return (
      <svg
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid slice"
        className={className}
        aria-label={alt}
        role="img"
      >
        <defs>
          <linearGradient id="ds-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#07122b" />
            <stop offset="52%" stopColor="#123a73" />
            <stop offset="100%" stopColor="#1d6fa5" />
          </linearGradient>
          <radialGradient id="ds-moon" cx="68%" cy="28%" r="28%">
            <stop offset="0%" stopColor="#a7f3ff" stopOpacity="0.95" />
            <stop offset="45%" stopColor="#38bdf8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#07122b" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ds-dune1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c28e5c" />
            <stop offset="100%" stopColor="#1c2740" />
          </linearGradient>
          <linearGradient id="ds-dune2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0b1c36" />
            <stop offset="100%" stopColor="#030814" />
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#ds-sky)" />
        <rect width="400" height="300" fill="url(#ds-moon)" />
        <circle cx="272" cy="84" r="34" fill="#d9f4ff" opacity="0.88" />
        <g fill="#e0f2fe" opacity="0.7">
          <circle cx="48" cy="36" r="1.4" /><circle cx="110" cy="24" r="1" />
          <circle cx="164" cy="52" r="1.6" /><circle cx="212" cy="28" r="1.1" />
          <circle cx="332" cy="40" r="1.5" /><circle cx="368" cy="78" r="1.2" />
          <circle cx="76" cy="82" r="1" />
        </g>
        <polygon points="150,74 166,54 182,74 166,136" fill="#0d2247" stroke="#59d0ff" strokeOpacity="0.45" />
        <polygon points="198,92 210,76 222,92 210,126" fill="#0a1b3b" stroke="#59d0ff" strokeOpacity="0.35" />
        <polygon points="118,108 128,95 138,108 128,132" fill="#0c1f40" stroke="#38bdf8" strokeOpacity="0.3" />
        <path d="M0 198 Q120 142 250 186 T400 170 L400 300 L0 300 Z" fill="url(#ds-dune1)" opacity="0.85" />
        <path d="M136 184 L136 154 L148 154 L148 136 L160 120 L172 136 L172 154 L184 154 L184 184 Z" fill="#081429" />
        <path d="M0 236 Q140 192 285 232 T400 218 L400 300 L0 300 Z" fill="url(#ds-dune2)" />
        <g transform="translate(278,196)">
          <circle cx="8" cy="6" r="4.5" fill="#040914" />
          <path d="M8 11 L2 36 L14 36 Z" fill="#040914" />
          <path d="M11 13 Q26 16 32 28 Q20 26 10 22 Z" fill="#0070d1" opacity="0.8" />
          <line x1="15" y1="2" x2="21" y2="38" stroke="#67d1ff" strokeWidth="1.5" />
        </g>
      </svg>
    );
  }

  if (cover === 'svg:racing') {
    return (
      <svg
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid slice"
        className={className}
        aria-label={alt}
        role="img"
      >
        <defs>
          <linearGradient id="rc-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#040814" />
            <stop offset="55%" stopColor="#0b1f4a" />
            <stop offset="100%" stopColor="#040914" />
          </linearGradient>
          <linearGradient id="rc-beam" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
            <stop offset="50%" stopColor="#59d0ff" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#0070d1" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#rc-bg)" />
        <g fill="#081633">
          <rect x="20" y="70" width="38" height="120" />
          <rect x="68" y="45" width="46" height="145" />
          <rect x="124" y="82" width="30" height="108" />
          <rect x="242" y="55" width="42" height="135" />
          <rect x="294" y="76" width="52" height="114" />
          <rect x="354" y="40" width="36" height="150" />
        </g>
        <g fill="#2e9aff" opacity="0.65">
          <rect x="76" y="62" width="30" height="3" />
          <rect x="76" y="82" width="22" height="3" />
          <rect x="252" y="74" width="24" height="3" fill="#59d0ff" />
          <rect x="304" y="96" width="32" height="3" />
          <rect x="30" y="94" width="18" height="3" fill="#f43f5e" />
        </g>
        <polygon points="0,300 170,165 230,165 400,300" fill="#071326" />
        <line x1="200" y1="168" x2="200" y2="300" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="16 14" opacity="0.7" />
        <path d="M18 268 Q120 225 190 198" stroke="#0070d1" strokeWidth="4" fill="none" opacity="0.8" />
        <path d="M385 272 Q285 228 212 198" stroke="#f43f5e" strokeWidth="3.5" fill="none" opacity="0.85" />
        <path d="M0 242 Q110 212 184 190" stroke="#67d1ff" strokeWidth="2" fill="none" opacity="0.9" />
        <g transform="translate(106,184)">
          <ellipse cx="94" cy="58" rx="88" ry="12" fill="#0070d1" opacity="0.32" />
          <path d="M14 48 L36 22 Q78 8 128 16 L168 34 L182 46 L176 54 L12 54 Z" fill="#040914" stroke="#59d0ff" strokeWidth="1.5" />
          <path d="M48 24 Q84 14 122 20 L142 32 L46 32 Z" fill="#173d7a" />
          <ellipse cx="44" cy="52" rx="14" ry="14" fill="#070d1a" stroke="#38bdf8" strokeWidth="2.5" />
          <ellipse cx="146" cy="52" rx="14" ry="14" fill="#070d1a" stroke="#38bdf8" strokeWidth="2.5" />
          <rect x="14" y="38" width="20" height="4" rx="2" fill="#f43f5e" />
          <rect x="160" y="38" width="18" height="4" rx="2" fill="#a7f3ff" />
        </g>
        <rect x="0" y="294" width="400" height="6" fill="url(#rc-beam)" opacity="0.5" />
      </svg>
    );
  }

  if (cover === 'svg:space') {
    return (
      <svg
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid slice"
        className={className}
        aria-label={alt}
        role="img"
      >
        <defs>
          <linearGradient id="sp-sky" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#020612" />
            <stop offset="55%" stopColor="#091f48" />
            <stop offset="100%" stopColor="#0d4e8c" />
          </linearGradient>
          <radialGradient id="sp-planet" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="45%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#081633" />
          </radialGradient>
        </defs>
        <rect width="400" height="300" fill="url(#sp-sky)" />
        <g fill="#f0f9ff" opacity="0.8">
          <circle cx="42" cy="40" r="1.4" /><circle cx="94" cy="70" r="1" />
          <circle cx="150" cy="30" r="1.6" /><circle cx="315" cy="42" r="1.2" />
          <circle cx="362" cy="96" r="1.5" /><circle cx="62" cy="148" r="1.1" />
          <circle cx="295" cy="128" r="1" /><circle cx="348" cy="24" r="1" />
        </g>
        <circle cx="222" cy="108" r="66" fill="url(#sp-planet)" />
        <ellipse
          cx="222" cy="108" rx="124" ry="22"
          fill="none" stroke="#93e2ff" strokeWidth="7" strokeOpacity="0.45"
          transform="rotate(-14 222 108)"
        />
        <ellipse
          cx="222" cy="108" rx="104" ry="16"
          fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeOpacity="0.7"
          transform="rotate(-14 222 108)"
        />
        <path d="M0 228 L88 188 L156 218 L244 252 L400 220 L400 300 L0 300 Z" fill="#06142e" />
        <path d="M0 228 L88 188 L156 218 L92 250 L0 268 Z" fill="#0e2f5c" opacity="0.7" />
        <polygon points="34,218 46,164 58,214" fill="#38bdf8" opacity="0.7" />
        <polygon points="52,220 62,184 72,216" fill="#a7f3ff" opacity="0.65" />
        <g transform="translate(88,154)">
          <circle cx="8" cy="6" r="5" fill="#e0f2fe" />
          <rect x="3" y="12" width="10" height="16" rx="4" fill="#cbd5e1" />
          <rect x="0" y="14" width="4" height="10" rx="2" fill="#0070d1" />
          <line x1="6" y1="28" x2="5" y2="38" stroke="#e2e8f0" strokeWidth="3" />
          <line x1="10" y1="28" x2="12" y2="38" stroke="#e2e8f0" strokeWidth="3" />
        </g>
        <g transform="translate(308,162) rotate(-18)">
          <polygon points="0,8 28,2 14,14" fill="#e0f2fe" />
          <line x1="-18" y1="11" x2="0" y2="8" stroke="#59d0ff" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  // Fallback ocean-blue gradient SVG
  return (
    <svg
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-label={alt}
      role="img"
    >
      <defs>
        <linearGradient id="cz-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#091a3d" />
          <stop offset="55%" stopColor="#0e4a7c" />
          <stop offset="100%" stopColor="#1fa2c8" />
        </linearGradient>
        <radialGradient id="cz-glow" cx="52%" cy="48%" r="32%">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#f59e0b" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#0e4a7c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="300" fill="url(#cz-sky)" />
      <rect width="400" height="300" fill="url(#cz-glow)" />
      <g fill="#bae6fd" opacity="0.3">
        <ellipse cx="76" cy="240" rx="84" ry="26" />
        <ellipse cx="220" cy="260" rx="110" ry="30" />
        <ellipse cx="350" cy="236" rx="80" ry="26" />
      </g>
      <g>
        <path d="M52 178 Q94 162 136 178 L112 224 L94 238 L74 220 Z" fill="#0d2645" />
        <ellipse cx="94" cy="178" rx="42" ry="12" fill="#10b981" />
        <path d="M258 158 Q304 140 350 158 L324 212 L302 228 L280 208 Z" fill="#0d2645" />
        <ellipse cx="304" cy="158" rx="46" ry="13" fill="#059669" />
      </g>
      <rect x="292" y="168" width="16" height="132" fill="#7dd3fc" opacity="0.48" rx="6" />
      <path d="M126 176 Q198 198 266 158" stroke="#67e8f9" strokeWidth="5" fill="none" />
      <path d="M126 170 Q198 192 266 152" stroke="#fef3c7" strokeWidth="1.8" strokeDasharray="6 6" fill="none" />
      <g transform="translate(192,158)">
        <circle cx="8" cy="6" r="5" fill="#0b1930" />
        <path d="M8 11 L2 26 L14 26 Z" fill="#1d4ed8" />
        <circle cx="19" cy="16" r="5" fill="#fef08a" />
        <circle cx="19" cy="16" r="11" fill="#fde047" opacity="0.32" />
      </g>
    </svg>
  );
}
