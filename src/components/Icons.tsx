import React from 'react';
import { CropId, FertilizerId, ProductId } from '../game/types';

export function SunnyvaleLogo({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 460 158"
      className={className}
      role="img"
      aria-label="Sunnyvale Farm 3D ฟาร์มสุขใจ"
    >
      <defs>
        <linearGradient id="svWood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9c6132" />
          <stop offset="100%" stopColor="#693c1b" />
        </linearGradient>
        <linearGradient id="svGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff2a6" />
          <stop offset="52%" stopColor="#ffca3a" />
          <stop offset="100%" stopColor="#e89417" />
        </linearGradient>
        <filter id="svDrop" x="-10%" y="-10%" width="120%" height="140%">
          <feDropShadow dx="0" dy="5" stdDeviation="3" floodColor="#3d220e" floodOpacity="0.45" />
        </filter>
      </defs>

      {/* Sunburst rays behind ribbon */}
      <g transform="translate(230, 56)" opacity="0.92">
        <path
          d="M-54 0 A54 54 0 0 1 54 0 Z"
          fill="#ffdf6e"
          stroke="#6b3e1d"
          strokeWidth="3.5"
        />
        <path
          d="M-40 0 A40 40 0 0 1 40 0 Z"
          fill="#fff3b0"
        />
        {/* Cute mini barn silhouette */}
        <path
          d="M-24 0 L-24 -22 L-12 -34 L0 -40 L12 -34 L24 -22 L24 0 Z"
          fill="#c94036"
          stroke="#4d2814"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <rect x="-8" y="-17" width="16" height="17" fill="#fbf7ee" stroke="#4d2814" strokeWidth="2.5" />
        <path d="M-8 -17 L8 0 M8 -17 L-8 0" stroke="#c94036" strokeWidth="2" />
      </g>

      {/* Wooden plaque banner */}
      <g filter="url(#svDrop)">
        <rect
          x="28"
          y="54"
          width="404"
          height="66"
          rx="20"
          fill="url(#svWood)"
          stroke="#3d220e"
          strokeWidth="5"
        />
        <rect
          x="36"
          y="61"
          width="388"
          height="52"
          rx="15"
          fill="none"
          stroke="#d99f62"
          strokeWidth="2.5"
          opacity="0.7"
        />
      </g>

      {/* Decorative wheat sprigs flanking */}
      <g fill="#f6c945" stroke="#4d2814" strokeWidth="2">
        <ellipse cx="52" cy="87" rx="8" ry="15" transform="rotate(-24 52 87)" />
        <ellipse cx="408" cy="87" rx="8" ry="15" transform="rotate(24 408 87)" />
      </g>

      {/* Main Title */}
      <text
        x="230"
        y="99"
        textAnchor="middle"
        fontFamily="Fredoka, sans-serif"
        fontWeight="700"
        fontSize="41"
        letterSpacing="1"
        fill="url(#svGold)"
        stroke="#3d220e"
        strokeWidth="6"
        paintOrder="stroke fill"
      >
        SUNNYVALE 3D
      </text>

      {/* Thai Subtitle ribbon */}
      <rect
        x="118"
        y="112"
        width="224"
        height="34"
        rx="12"
        fill="#f7ecd4"
        stroke="#5c3518"
        strokeWidth="3.5"
      />
      <text
        x="230"
        y="136"
        textAnchor="middle"
        fontFamily="Noto Sans Thai, Fredoka, sans-serif"
        fontWeight="700"
        fontSize="18"
        fill="#5c3518"
      >
        ฟาร์มสุขใจ · Cozy Farm
      </text>
    </svg>
  );
}

export function CoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#f5b62b" stroke="#5a3610" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="6.8" fill="#ffe169" stroke="#d48c10" strokeWidth="1.2" />
      <path d="M12 7.5v9M9.5 10c0-1.2 1.1-2 2.5-2s2.5.8 2.5 2-1.1 1.7-2.5 2-2.5.8-2.5 2 1.1 2 2.5 2 2.5-.8 2.5-2" fill="none" stroke="#9e6208" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function StarIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.5z"
        fill="#4cc9f0"
        stroke="#1d4d6b"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M12 5.4l1.7 3.4 3.8.5" fill="none" stroke="#ccf3ff" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function DiamondIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M6.5 4h11l4 5.5L12 21 2.5 9.5 6.5 4z"
        fill="#3cc9f5"
        stroke="#164b6b"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M2.5 9.5h19M7.8 9.5L12 21l4.2-11.5M6.5 4l1.3 5.5L12 4l4.2 5.5L17.5 4"
        fill="none"
        stroke="#c9f4ff"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M7.8 9.5L12 4l4.2 5.5z" fill="#7be0ff" opacity="0.7" />
    </svg>
  );
}

export function MaterialIcon({ id, className = 'w-6 h-6' }: { id: import('../game/types').MaterialId; className?: string }) {
  switch (id) {
    case 'nail':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="7" y="4" width="10" height="3.2" rx="1.2" fill="#94a3b8" stroke="#334155" strokeWidth="1.6" />
          <path d="M10.5 7.2h3v10.5l-1.5 3-1.5-3V7.2z" fill="#cbd5e1" stroke="#334155" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'screw':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="6" y="4" width="12" height="5" rx="2" fill="#a8b5c2" stroke="#3c4b59" strokeWidth="1.8" />
          <path d="M9 9v10l3 2 3-2V9z" fill="#cfd8e3" stroke="#3c4b59" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M9 12l6-1.5M9 15.5l6-1.5" stroke="#53687a" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'wood_panel':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="4" y="5" width="16" height="14" rx="2" fill="#b4743f" stroke="#5c3314" strokeWidth="1.8" />
          <path d="M4 10h16M4 14.5h16" stroke="#7c471e" strokeWidth="1.5" />
          <circle cx="7" cy="7.5" r="0.9" fill="#4a260c" />
          <circle cx="17" cy="17" r="0.9" fill="#4a260c" />
        </svg>
      );
    case 'bolt':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon points="12,3 19,7 19,17 12,21 5,17 5,7" fill="#64748b" stroke="#1e293b" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="4" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.6" />
        </svg>
      );
    case 'plank':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="3" y="7" width="18" height="10" rx="2" fill="#c98549" stroke="#5c3314" strokeWidth="1.8" />
          <path d="M5 10.5h9M10 13.8h9" stroke="#8f5120" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="6.2" cy="12" r="1" fill="#5c3314" />
          <circle cx="17.8" cy="12" r="1" fill="#5c3314" />
        </svg>
      );
    case 'tape':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#e6d3a3" stroke="#6b562b" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="4" fill="#fff8ea" stroke="#6b562b" strokeWidth="1.6" />
          <path d="M12 18.5h8.5" stroke="#e6d3a3" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    case 'land_deed':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="5" y="3.5" width="14" height="17" rx="2" fill="#fef3c7" stroke="#92400e" strokeWidth="1.7" />
          <path d="M8 8h8M8 11.5h8M8 15h4.5" stroke="#b45309" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="15.5" cy="16" r="2.3" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
        </svg>
      );
    case 'mallet':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M6 19l8-8" stroke="#9e6232" strokeWidth="3.4" strokeLinecap="round" />
          <rect x="10" y="3.5" width="10" height="7" rx="2" transform="rotate(42 15 7)" fill="#c27a3e" stroke="#5c3314" strokeWidth="1.7" />
        </svg>
      );
    case 'marker_stake':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M10 4h4v12l-2 5-2-5V4z" fill="#b08968" stroke="#5c3314" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M9.5 6.5h9l-2 2.4 2 2.4h-9z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case 'expansion_permit':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="6" y="4.5" width="12" height="15" rx="2" fill="#fde68a" stroke="#92400e" strokeWidth="1.6" />
          <rect x="4" y="3" width="16" height="3.2" rx="1.6" fill="#f59e0b" stroke="#78350f" strokeWidth="1.4" />
          <rect x="4" y="17.8" width="16" height="3.2" rx="1.6" fill="#f59e0b" stroke="#78350f" strokeWidth="1.4" />
          <path d="M9 10h6M9 13h4" stroke="#92400e" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="15" cy="14.5" r="2.2" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.1" />
        </svg>
      );
    case 'axe':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M6 19L16 9" stroke="#9e6232" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M12.5 5.5c3.5-.5 6.5 1.5 7 5l-4.5 2-4.5-4.5 2-2.5z" fill="#c4ced6" stroke="#3c4b59" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M16.5 6.2c1.4.6 2.4 2.1 2.7 3.8" stroke="#d9534f" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'saw':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M4 13l12-6 2 3-11 8-3-5z" fill="#d0dae3" stroke="#3c4b59" strokeWidth="1.7" strokeLinejoin="round" />
          <rect x="14.5" y="6" width="6" height="6" rx="1.8" transform="rotate(-24 17.5 9)" fill="#5b8ec4" stroke="#243e59" strokeWidth="1.7" />
        </svg>
      );
    case 'dynamite':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="6" y="7" width="4.5" height="13" rx="1.4" fill="#d94e3b" stroke="#5e1b13" strokeWidth="1.5" />
          <rect x="10.2" y="7" width="4.5" height="13" rx="1.4" fill="#eb624e" stroke="#5e1b13" strokeWidth="1.5" />
          <rect x="14" y="7" width="4" height="13" rx="1.4" fill="#c94030" stroke="#5e1b13" strokeWidth="1.5" />
          <rect x="5.5" y="11" width="13" height="2.4" fill="#3a332e" />
          <path d="M12 7c0-2.5 2-3.5 3.5-3.5" fill="none" stroke="#5c4938" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="16.5" cy="3.5" r="2" fill="#ffd94a" />
        </svg>
      );
    case 'tnt':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="5" y="4.5" width="14" height="15" rx="3" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.7" />
          <rect x="4.5" y="9" width="15" height="6" fill="#fef08a" stroke="#7f1d1d" strokeWidth="1.2" />
          <text x="12" y="13.8" textAnchor="middle" fontSize="5.4" fontWeight="bold" fill="#7f1d1d">TNT</text>
        </svg>
      );
    case 'shovel':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M7 17L16.5 7.5" stroke="#9e6232" strokeWidth="3" strokeLinecap="round" />
          <path d="M15 5l4 4" stroke="#5c3314" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M4.5 19.5c0-3 1.8-4.5 3.5-4.5l2 2c0 1.7-1.5 3.5-4.5 3.5h-1v-1z" fill="#94a3b8" stroke="#334155" strokeWidth="1.5" />
        </svg>
      );
    case 'pickaxe':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M6 19L15.5 9.5" stroke="#9e6232" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M10 4.5c4.5-1 8 2.5 9.5 7.5l-2.8-1c-1.4-2.8-3.5-4.4-6.2-4.6L10 4.5z" fill="#64748b" stroke="#1e293b" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
  }
}


export function ProductIcon({ id, className = 'w-6 h-6' }: { id: ProductId | CropId; className?: string }) {
  switch (id) {
    case 'wheat':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 21V5" stroke="#8f5d14" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="9" cy="14" rx="2.6" ry="4" transform="rotate(-32 9 14)" fill="#f5c242" stroke="#5e3a0c" strokeWidth="1.4" />
          <ellipse cx="15" cy="14" rx="2.6" ry="4" transform="rotate(32 15 14)" fill="#f5c242" stroke="#5e3a0c" strokeWidth="1.4" />
          <ellipse cx="9.2" cy="9" rx="2.4" ry="3.8" transform="rotate(-30 9.2 9)" fill="#ffd866" stroke="#5e3a0c" strokeWidth="1.4" />
          <ellipse cx="14.8" cy="9" rx="2.4" ry="3.8" transform="rotate(30 14.8 9)" fill="#ffd866" stroke="#5e3a0c" strokeWidth="1.4" />
          <ellipse cx="12" cy="5.2" rx="2.2" ry="3.4" fill="#ffe58c" stroke="#5e3a0c" strokeWidth="1.4" />
        </svg>
      );
    case 'corn':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <ellipse cx="12" cy="11" rx="4.6" ry="7.2" fill="#ffd447" stroke="#5e3e08" strokeWidth="1.8" />
          <path d="M12 4v14M8.5 8h7M8 11.5h8M8.8 15h6.4" stroke="#d49312" strokeWidth="1.2" />
          <path d="M12 19c-4.5-1-6.5-4.5-6.5-7.5 2.5 1 4.5 3.5 6.5 7.5z" fill="#5da636" stroke="#2d5717" strokeWidth="1.5" />
          <path d="M12 19c4.5-1 6.5-4.5 6.5-7.5-2.5 1-4.5 3.5-6.5 7.5z" fill="#70bf45" stroke="#2d5717" strokeWidth="1.5" />
        </svg>
      );
    case 'carrot':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 6c-1.5-2.5-4-3-4-3s1 3 3 4M12 6c1.5-2.5 4-3 4-3s-1 3-3 4M12 6V2.5" stroke="#3d8225" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M8 8.5c0-2.2 1.8-3 4-3s4 .8 4 3L12.6 20.5a.7.7 0 0 1-1.2 0L8 8.5z" fill="#f47b27" stroke="#6b2e08" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M10 11h3M11 14.5h2" stroke="#ffb06b" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'sugarcane':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M9 20L15 5" stroke="#7cb83e" strokeWidth="5" strokeLinecap="round" />
          <path d="M9 20L15 5" stroke="#b6e37b" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M8 14l4 1.5M10.5 9l4 1.5" stroke="#3d6919" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M15 5c2.5-.8 4.5-.2 5.5 1-2 .8-3.8.5-5.5-1z" fill="#5da636" stroke="#2f5c18" strokeWidth="1.2" />
        </svg>
      );
    case 'egg':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 3.5c3.8 0 6.8 5.2 6.8 9.8 0 4.2-3 7.2-6.8 7.2s-6.8-3-6.8-7.2c0-4.6 3-9.8 6.8-9.8z" fill="#fff7e6" stroke="#6e5032" strokeWidth="1.9" />
          <ellipse cx="9.8" cy="10" rx="1.5" ry="2.6" transform="rotate(16 9.8 10)" fill="#ffffff" />
        </svg>
      );
    case 'milk':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M9 4h6v3l2.2 3.5V19a2 2 0 0 1-2 2H8.8a2 2 0 0 1-2-2v-8.5L9 7V4z" fill="#f0f8ff" stroke="#3b5d7a" strokeWidth="1.9" strokeLinejoin="round" />
          <rect x="8.2" y="3" width="7.6" height="2.4" rx="1" fill="#5fa0d4" stroke="#2f4d66" strokeWidth="1.5" />
          <rect x="7.8" y="12.5" width="8.4" height="4.5" fill="#82bdf0" />
        </svg>
      );
    case 'bacon':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M4 15c2-4 5-1 8-5s6-2 8-4v4c-2 2-5 0-8 4s-6 1-8 5v-4z" fill="#d95b5b" stroke="#5e1f1f" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M5 14c2-3 5-.5 7.5-3.5s5-1.5 6.5-3" fill="none" stroke="#ffd8d1" strokeWidth="1.8" />
        </svg>
      );
    case 'bread':
    case 'cornbread':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="3.5" y="9" width="17" height="10.5" rx="5" fill={id === 'cornbread' ? '#f2ba49' : '#d98c42'} stroke="#5c3413" strokeWidth="1.9" />
          <path d="M7.5 11.5l1.5 3.5M12 11.2l1.2 3.8M16.2 11.8l1 3.2" stroke="#854b1b" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'cheese':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M3.5 12L17 5l3.5 7v7h-17v-7z" fill="#ffc93c" stroke="#6b4508" strokeWidth="1.9" strokeLinejoin="round" />
          <circle cx="9.5" cy="15.5" r="1.8" fill="#d99416" />
          <circle cx="15" cy="14" r="1.3" fill="#d99416" />
        </svg>
      );
    case 'butter':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="3.5" y="13.5" width="17" height="4.5" rx="2" fill="#e6edf2" stroke="#475c6e" strokeWidth="1.7" />
          <rect x="6" y="7.5" width="12" height="7" rx="1.8" fill="#ffe675" stroke="#7d5e10" strokeWidth="1.8" />
        </svg>
      );
    case 'apple':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 7c2.5-2.5 7-1 7 4.2 0 4.8-3 8.8-5.3 8.8-.8 0-1.2-.5-1.7-.5s-.9.5-1.7.5C8 20 5 16 5 11.2 5 6 9.5 4.5 12 7z" fill="#e63932" stroke="#661410" strokeWidth="1.7" />
          <path d="M12 6.8V3.5" stroke="#5e3a16" strokeWidth="1.9" strokeLinecap="round" />
          <ellipse cx="15" cy="4.4" rx="2.6" ry="1.3" transform="rotate(-24 15 4.4)" fill="#59a838" stroke="#244f12" strokeWidth="1.1" />
          <circle cx="9.2" cy="10.8" r="1.4" fill="#ff8f8a" opacity="0.7" />
        </svg>
      );
    case 'orange':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="13" r="7.5" fill="#f78c1e" stroke="#6e3500" strokeWidth="1.8" />
          <ellipse cx="14.5" cy="4.8" rx="2.8" ry="1.4" transform="rotate(-20 14.5 4.8)" fill="#59a838" stroke="#244f12" strokeWidth="1.1" />
          <path d="M12 5.8V4" stroke="#5e3a16" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="9" cy="10.5" r="1.4" fill="#ffd28c" opacity="0.75" />
        </svg>
      );
    case 'strawberry':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 21c-4.8-3-7-7-7-10.5C5 7 7.8 5.5 12 6.5c4.2-1 7 .5 7 4 0 3.5-2.2 7.5-7 10.5z" fill="#f03262" stroke="#690e26" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M7.5 6.8l2-2 2.5 1.8 2.5-1.8 2 2-4.5 2z" fill="#4fa331" stroke="#204a10" strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="9.8" cy="12" r="0.8" fill="#ffe066" />
          <circle cx="14.2" cy="12" r="0.8" fill="#ffe066" />
          <circle cx="12" cy="15.5" r="0.8" fill="#ffe066" />
        </svg>
      );
    case 'apple_juice':
    case 'orange_juice':
    case 'berry_juice': {
      const col = id === 'orange_juice' ? '#ffa236' : id === 'berry_juice' ? '#e64980' : '#f2b84b';
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M7 7h10l-1.2 13H8.2L7 7z" fill="#eef9ff" stroke="#3c5e70" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M7.8 11h8.4l-.8 8.2H8.6L7.8 11z" fill={col} />
          <path d="M14 7l2.5-4" stroke="#d9483b" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="6" y="6" width="12" height="2" rx="1" fill="#ffffff" stroke="#3c5e70" strokeWidth="1.2" />
        </svg>
      );
    }
    case 'strawberry_cake':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M4 13l8-5 8 5v6H4v-6z" fill="#ffe8c2" stroke="#6b3e1a" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M4 13h16v2.2H4z" fill="#ff7aa8" />
          <path d="M4 13l8-5 8 5H4z" fill="#fff8f0" stroke="#6b3e1a" strokeWidth="1.3" strokeLinejoin="round" />
          <circle cx="12" cy="7.5" r="2.2" fill="#e62e58" stroke="#690e26" strokeWidth="1.1" />
        </svg>
      );
    case 'apple_pie':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <ellipse cx="12" cy="15.5" rx="8.5" ry="4" fill="#d9893d" stroke="#5e320b" strokeWidth="1.7" />
          <ellipse cx="12" cy="13.5" rx="7.5" ry="3.6" fill="#f0b367" stroke="#5e320b" strokeWidth="1.5" />
          <path d="M7.5 12l9 3M16.5 12l-9 3" stroke="#995216" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'golden_wheat':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 21V5" stroke="#a66f08" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="8.8" cy="14" rx="2.7" ry="4" transform="rotate(-32 8.8 14)" fill="#ffcf38" stroke="#6b4400" strokeWidth="1.4" />
          <ellipse cx="15.2" cy="14" rx="2.7" ry="4" transform="rotate(32 15.2 14)" fill="#ffcf38" stroke="#6b4400" strokeWidth="1.4" />
          <ellipse cx="9" cy="8.8" rx="2.5" ry="3.8" transform="rotate(-30 9 8.8)" fill="#ffe97d" stroke="#6b4400" strokeWidth="1.4" />
          <ellipse cx="15" cy="8.8" rx="2.5" ry="3.8" transform="rotate(30 15 8.8)" fill="#ffe97d" stroke="#6b4400" strokeWidth="1.4" />
          <ellipse cx="12" cy="5.2" rx="2.3" ry="3.4" fill="#fff6b8" stroke="#6b4400" strokeWidth="1.4" />
          <path d="M18.5 4l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="#fff399" />
        </svg>
      );
    case 'truffle':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M5.5 14c-.6-4.4 2.5-8.5 6.8-8.5s7.1 3.6 6.5 8.1c-.5 3.6-3.3 5.9-7 5.9s-5.7-2-6.3-5.5z" fill="#5b3929" stroke="#2c170d" strokeWidth="1.8" />
          <path d="M8.5 10.5c2 1.2 4.6 1 7-.4M7.8 14.5c2.2 1.5 5.4 1.6 8.2-.2" stroke="#f0c76e" strokeWidth="1.4" strokeLinecap="round" fill="none" />
          <circle cx="15" cy="9" r="1.2" fill="#ffe69e" />
        </svg>
      );
    case 'crystal_melon':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon points="12,3 19,7.5 19.8,15.5 12,21 4.2,15.5 5,7.5" fill="#29c5f2" stroke="#0c5270" strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="12,3 16.5,8.5 12,21 7.5,8.5" fill="#7be5ff" opacity="0.72" />
          <path d="M12 3v18M5 7.5l7 4 7-4" stroke="#e0faff" strokeWidth="1.2" fill="none" />
          <path d="M18.5 3.5l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" fill="#e6fcff" />
        </svg>
      );
    case 'pumpkin':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 6c0-2 1.2-3 2.5-3" stroke="#4d7c2b" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <ellipse cx="8.5" cy="13.5" rx="4.2" ry="6" fill="#e66b18" stroke="#6b2e07" strokeWidth="1.5" />
          <ellipse cx="15.5" cy="13.5" rx="4.2" ry="6" fill="#e66b18" stroke="#6b2e07" strokeWidth="1.5" />
          <ellipse cx="12" cy="13.5" rx="4.6" ry="6.4" fill="#f78928" stroke="#6b2e07" strokeWidth="1.6" />
          <path d="M10.5 10c-.6 2.2-.6 4.8 0 7" stroke="#ffbd73" strokeWidth="1.2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'mushroom':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="9" y="13" width="6" height="7" rx="2.4" fill="#fff1db" stroke="#6b4226" strokeWidth="1.6" />
          <path d="M4.5 13.5C4.5 7.8 8 4.5 12 4.5s7.5 3.3 7.5 9c0 1-1 1.6-2 1.6h-11c-1 0-2-.6-2-1.6z" fill="#e0534f" stroke="#6e1e1c" strokeWidth="1.6" />
          <circle cx="9.2" cy="9.4" r="1.4" fill="#fff5e6" />
          <circle cx="14.8" cy="10.2" r="1.2" fill="#fff5e6" />
          <circle cx="12" cy="7.2" r="1" fill="#fff5e6" />
        </svg>
      );
    case 'watermelon':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#3c9d4e" stroke="#1c4f26" strokeWidth="1.8" />
          <path d="M6.8 5.8c2.2 3.8 2.2 8.6 0 12.4M12 3.8v16.4M17.2 5.8c-2.2 3.8-2.2 8.6 0 12.4" stroke="#1c4f26" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          <path d="M8.5 7.5a6.2 6.2 0 0 1 5-1.6" stroke="#85e08f" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'wool':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="8.5" cy="13.5" r="4.5" fill="#fafaf5" stroke="#64748b" strokeWidth="1.6" />
          <circle cx="15.5" cy="13.5" r="4.5" fill="#fafaf5" stroke="#64748b" strokeWidth="1.6" />
          <circle cx="12" cy="9.5" r="5" fill="#ffffff" stroke="#64748b" strokeWidth="1.6" />
          <circle cx="12" cy="13.5" r="4.6" fill="#f8fafc" />
          <path d="M9.5 11.5c1.2-.8 2.5-.2 3 .8M13.5 14c1 .6 2 .2 2.4-.6" stroke="#cbd5e1" strokeWidth="1.3" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'turkey_egg':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 3.2c4.1 0 7.2 5.4 7.2 10.2 0 4.3-3.2 7.4-7.2 7.4s-7.2-3.1-7.2-7.4C4.8 8.6 7.9 3.2 12 3.2z" fill="#f2dfc4" stroke="#6b4423" strokeWidth="1.8" />
          <circle cx="9.5" cy="11.5" r="1.1" fill="#8b5a2b" opacity="0.7" />
          <circle cx="14.2" cy="9.8" r="0.9" fill="#8b5a2b" opacity="0.7" />
          <circle cx="13.8" cy="15.2" r="1.2" fill="#8b5a2b" opacity="0.65" />
          <circle cx="10.2" cy="16.2" r="0.8" fill="#8b5a2b" opacity="0.65" />
          <ellipse cx="9.6" cy="8.8" rx="1.2" ry="2.2" transform="rotate(18 9.6 8.8)" fill="#ffffff" opacity="0.75" />
        </svg>
      );
    case 'fish':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M18 12l4-4v8l-4-4z" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M3 12c2.5-4.5 7-6 11-4.5 2.4.9 4 2.5 4.8 4.5-.8 2-2.4 3.6-4.8 4.5-4 1.5-8.5 0-11-4.5z" fill="#7dd3fc" stroke="#0c4a6e" strokeWidth="1.7" strokeLinejoin="round" />
          <circle cx="7.2" cy="11.2" r="1.2" fill="#0f172a" />
          <path d="M11.5 9.2c-.8 1.8-.8 3.8 0 5.6" stroke="#0284c7" strokeWidth="1.3" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'sugar_loaf':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M5 18l3-10c.5-1.8 2-3 4-3s3.5 1.2 4 3l3 10a1.6 1.6 0 0 1-1.5 2H6.5A1.6 1.6 0 0 1 5 18z" fill="#fef3c7" stroke="#92400e" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M8.5 14h7M9.5 10.5h5" stroke="#d97706" strokeWidth="1.3" strokeLinecap="round" />
          <ellipse cx="10.2" cy="9.2" rx="1" ry="2" transform="rotate(14 10.2 9.2)" fill="#ffffff" opacity="0.8" />
        </svg>
      );
    case 'feed_chicken':
    case 'feed_cow':
    case 'feed_pig':
    case 'feed_sheep':
    case 'feed_turkey':
    case 'feed_fish': {
      const bagColor =
        id === 'feed_chicken' ? '#facc15' :
        id === 'feed_cow' ? '#38bdf8' :
        id === 'feed_pig' ? '#fb7185' :
        id === 'feed_sheep' ? '#a3e635' :
        id === 'feed_turkey' ? '#fb923c' :
        '#2dd4bf';
      const emblemColor =
        id === 'feed_chicken' ? '#b45309' :
        id === 'feed_cow' ? '#075985' :
        id === 'feed_pig' ? '#881337' :
        id === 'feed_sheep' ? '#365314' :
        id === 'feed_turkey' ? '#7c2d12' :
        '#115e59';
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M7.5 6.5l1.6-3h5.8l1.6 3H7.5z" fill="#fde68a" stroke="#5c3a14" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M6 7h12l1.2 12a2 2 0 0 1-2 2.2H6.8a2 2 0 0 1-2-2.2L6 7z" fill={bagColor} stroke="#5c3a14" strokeWidth="1.7" strokeLinejoin="round" />
          <circle cx="12" cy="14" r="3.6" fill="#fffbeb" stroke={emblemColor} strokeWidth="1.3" />
          <circle cx="12" cy="14" r="1.4" fill={emblemColor} />
        </svg>
      );
    }
    case 'brown_sugar':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M5 18l3-10c.5-1.8 2-3 4-3s3.5 1.2 4 3l3 10a1.6 1.6 0 0 1-1.5 2H6.5A1.6 1.6 0 0 1 5 18z" fill="#c97d3b" stroke="#613610" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M8.5 14h7M9.5 10.5h5" stroke="#7c4516" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="10.5" cy="16.5" r="0.9" fill="#ffe2a8" />
          <circle cx="13.5" cy="12" r="0.8" fill="#ffe2a8" />
        </svg>
      );
    case 'syrup':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="9" y="3.5" width="6" height="3.2" rx="1" fill="#8b5a2b" stroke="#47280d" strokeWidth="1.4" />
          <path d="M8 7h8l1.6 5.2v6.6A2.2 2.2 0 0 1 15.4 21H8.6a2.2 2.2 0 0 1-2.2-2.2v-6.6L8 7z" fill="#d97706" stroke="#613205" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M8.5 13h7v5.2a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V13z" fill="#f59e0b" />
          <ellipse cx="10.5" cy="10.8" rx="1.1" ry="2.2" fill="#fde68a" opacity="0.7" />
        </svg>
      );
    case 'honey_bread':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="3.5" y="9" width="17" height="10.5" rx="5" fill="#d98c42" stroke="#5c3413" strokeWidth="1.9" />
          <path d="M6.5 9.2c1.2 4 3 1.2 4.5 4.2 1.2 2.4 3-.8 4.5 2 1-2.5 2-2.2 2.5-5.6" fill="none" stroke="#f5b82e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'berry_smoothie':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M7 7h10l-1.4 13H8.4L7 7z" fill="#ffe3ed" stroke="#6b1d3d" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M7.6 10.5h8.8l-.9 8.6H8.5l-.9-8.6z" fill="#e64980" />
          <path d="M6.5 7.2c1.2-2.6 9.8-2.6 11 0" fill="#fff8f0" stroke="#6b1d3d" strokeWidth="1.5" />
          <circle cx="12" cy="5" r="1.7" fill="#f03262" />
          <path d="M14.5 7l2.5-4" stroke="#f59e0b" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'glazed_cake':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M4 13l8-5 8 5v6H4v-6z" fill="#ffe0b2" stroke="#6b3e1a" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M4 13l8-5 8 5c-1.5 2.4-2.8-.2-4 1.8-1.4 2.2-2.6-.5-4 1.5-1.3-2-2.7.5-4-1.5C6.7 13 5.5 15 4 13z" fill="#d97706" stroke="#7c3e05" strokeWidth="1.3" strokeLinejoin="round" />
          <circle cx="12" cy="7" r="2.1" fill="#e62e58" stroke="#690e26" strokeWidth="1.1" />
        </svg>
      );
    case 'yarn':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="11.5" cy="12" r="7.5" fill="#d8b4fe" stroke="#581c87" strokeWidth="1.8" />
          <path d="M6 10c3.5-1.5 8-.8 11.5 2M5.5 14c3.5 1 8 .5 11.5-2M9 5.5c.8 4 1.8 8.5 5 12" fill="none" stroke="#7e22ce" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M17 17.5c1.6 1.2 3 .8 4 0" fill="none" stroke="#7e22ce" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'scarf':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="4" y="6" width="16" height="5.5" rx="2.5" fill="#e85d75" stroke="#691225" strokeWidth="1.7" />
          <path d="M13 11.5h4.2l1.2 8.2h-4.4L13 11.5z" fill="#e85d75" stroke="#691225" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M8 6.3v4.9M12 6.3v4.9M14.2 15h3.8M14 19.7v1.8M16.2 19.7v1.8M18 19.7v1.8" stroke="#ffe3e8" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'sweater':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M8.5 4.5h7l4.5 3.5-2 3.8-2.2-1.2V19.5H8.2v-8.9L6 11.8 4 8l4.5-3.5z" fill="#4a90d9" stroke="#1e3a5f" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M9.5 4.8a2.5 2.5 0 0 0 5 0" fill="#dbeafe" stroke="#1e3a5f" strokeWidth="1.3" />
          <path d="M8.5 13h7M8.5 16h7" stroke="#bae6fd" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'bacon_and_eggs':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <ellipse cx="12" cy="12.5" rx="9" ry="7.2" fill="#f1f5f9" stroke="#475569" strokeWidth="1.7" />
          <path d="M6.5 13c1-2.5 3.5-4 5.5-2.8 1.5.9 1.8 3.2.3 4.8-1.4 1.5-5 1.2-5.8-2z" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.2" />
          <circle cx="10.2" cy="12.8" r="2.1" fill="#f59e0b" />
          <path d="M13 8c1.5 1.2 1.2 3 2.5 4.5s2.5 1.2 2.8 3" fill="none" stroke="#c94036" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M13 8c1.5 1.2 1.2 3 2.5 4.5s2.5 1.2 2.8 3" fill="none" stroke="#ffd8d1" strokeWidth="1" strokeLinecap="round" />
        </svg>
      );
    case 'grilled_corn':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <ellipse cx="12" cy="12" rx="8.2" ry="4.2" transform="rotate(-28 12 12)" fill="#f5b82e" stroke="#7c4508" strokeWidth="1.7" />
          <path d="M7.5 14l1.5 2M10.5 11.8l1.6 2.2M13.5 9.8l1.6 2.2" stroke="#5c2805" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="10.2" y="9" width="3.8" height="2.8" rx="0.8" fill="#fff3b0" stroke="#b45309" strokeWidth="1.1" />
        </svg>
      );
    case 'grilled_pumpkin':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M4.5 15.5A8 8 0 0 1 19.5 15.5z" fill="#e87822" stroke="#6b2e07" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M6.8 14.5h10.4" stroke="#5c2405" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M9 11l.8 4.2M12 10.2v5M15 11l-.8 4.2" stroke="#7c2d08" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M9 6.5c.6 1 .2 1.8 0 2.5M12.5 5.8c.6 1 .2 1.8 0 2.5M15.8 6.8c.5.9.2 1.6 0 2.2" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#e8c166" stroke="#5e3f14" strokeWidth="2" />
          <circle cx="12" cy="12" r="4" fill="#fff0be" />
        </svg>
      );
  }
}

export function FertilizerIcon({ id, className = 'w-6 h-6' }: { id: FertilizerId; className?: string }) {
  const palette =
    id === 'golden_fertilizer'
      ? { bag: '#f2b824', fold: '#ffe382', rim: '#784e00', badge: '#fff6c2' }
      : id === 'super_bloom'
        ? { bag: '#2ea4e6', fold: '#8ce0ff', rim: '#0e496e', badge: '#e3f7ff' }
        : { bag: '#41a84e', fold: '#9de89e', rim: '#1a4f1f', badge: '#e6fce3' };
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M7.5 6.5l1.8-3h5.4l1.8 3H7.5z" fill={palette.fold} stroke={palette.rim} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M6 7h12l1.2 12.2a2 2 0 0 1-2 2.2H6.8a2 2 0 0 1-2-2.2L6 7z" fill={palette.bag} stroke={palette.rim} strokeWidth="1.7" strokeLinejoin="round" />
      <rect x="7" y="6.2" width="10" height="2" rx="1" fill={palette.rim} opacity="0.28" />
      <circle cx="12" cy="14" r="3.6" fill={palette.badge} stroke={palette.rim} strokeWidth="1.2" />
      <path d="M12 11.4l.7 1.8 1.8.8-1.8.8-.7 1.8-.7-1.8-1.8-.8 1.8-.8z" fill={palette.bag} />
    </svg>
  );
}
