import React, { useId } from 'react';

interface BrandLogoProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
}

export default function BrandLogo({ className = "w-10 h-10", ...props }: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="210 75 380 310"
      className={className}
      {...props}
    >
      <defs>
        {/* Squircle container */}
        <radialGradient id={`${uid}-bg`} cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#0F2847" />
          <stop offset="100%" stopColor="#0B1120" />
        </radialGradient>

        {/* Gradients */}
        <linearGradient id={`${uid}-roof-l`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#FDE047" />
        </linearGradient>
        <linearGradient id={`${uid}-roof-r`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#9A3412" />
        </linearGradient>

        <linearGradient id={`${uid}-tb-l`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id={`${uid}-tb-r`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>

        <linearGradient id={`${uid}-pl-l`} x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#1E3A8A" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
        <linearGradient id={`${uid}-pl-r`} x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#172554" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>

        <linearGradient id={`${uid}-dl`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2DD4BF" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
        <linearGradient id={`${uid}-dr`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>

        {/* Filters */}
        <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#000" floodOpacity="0.5" />
        </filter>
        <filter id={`${uid}-gl`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {/* Data flow paths */}
        <path id={`${uid}-f1`} d="M 270,360 L 270,180 L 370,300 L 430,300 L 530,180 L 530,360" fill="none" />
        <path id={`${uid}-f2`} d="M 340,360 L 340,180 L 400,100 L 460,180 L 460,360" fill="none" />

        <style>{`
          @keyframes ${uid}-pulse {
            0%, 100% { opacity: 0.3; }
            50% { opacity: 0.85; }
          }
          @keyframes ${uid}-dash {
            0% { stroke-dashoffset: 40; }
            100% { stroke-dashoffset: 0; }
          }
          .${uid}-cg { animation: ${uid}-pulse 4s ease-in-out infinite; }
          .${uid}-fl { animation: ${uid}-dash 2s linear infinite; }
        `}</style>
      </defs>

      {/* Squircle container */}
      <rect x="215" y="80" width="370" height="300" rx="48" ry="48" fill={`url(#${uid}-bg)`} />
      <rect x="216" y="81" width="368" height="298" rx="47" ry="47" fill="none" stroke="#1E293B" strokeWidth="1.5" strokeOpacity="0.6" />

      {/* Central Tower Base */}
      <polygon points="340,360 400,360 400,180 340,180" fill={`url(#${uid}-tb-l)`} />
      <polygon points="400,360 460,360 460,180 400,180" fill={`url(#${uid}-tb-r)`} />

      {/* Golden Roof */}
      <g filter={`url(#${uid}-sh)`}>
        <polygon points="340,180 400,100 400,180" fill={`url(#${uid}-roof-l)`} />
        <polygon points="400,100 460,180 400,180" fill={`url(#${uid}-roof-r)`} />
      </g>
      {/* Apex glow */}
      <polygon points="400,100 390,115 410,115" fill="#FEF08A" filter={`url(#${uid}-gl)`} className={`${uid}-cg`} />

      {/* Outer Pillars */}
      <g filter={`url(#${uid}-sh)`}>
        <polygon points="240,360 300,360 300,180 240,180" fill={`url(#${uid}-pl-l)`} />
        <polygon points="500,360 560,360 560,180 500,180" fill={`url(#${uid}-pl-r)`} />
      </g>

      {/* Inner Diagonals */}
      <g filter={`url(#${uid}-sh)`}>
        <polygon points="240,180 300,180 400,300 340,300" fill={`url(#${uid}-dl)`} />
        <polygon points="560,180 500,180 400,300 460,300" fill={`url(#${uid}-dr)`} />
      </g>

      {/* Data flow lines */}
      <use href={`#${uid}-f1`} stroke="#38BDF8" strokeWidth="2" strokeOpacity="0.15" />
      <use href={`#${uid}-f2`} stroke="#FDE047" strokeWidth="2" strokeOpacity="0.15" />
      <use href={`#${uid}-f1`} stroke="#38BDF8" strokeWidth="2" strokeDasharray="10 30" className={`${uid}-fl`} opacity="0.5" />
      <use href={`#${uid}-f2`} stroke="#FDE047" strokeWidth="2" strokeDasharray="10 30" className={`${uid}-fl`} opacity="0.5" />

      {/* Core node */}
      <circle cx="400" cy="300" r="8" fill="#FFFFFF" filter={`url(#${uid}-gl)`} className={`${uid}-cg`} />
      <circle cx="400" cy="300" r="4" fill="#0EA5E9" />

      {/* Base node connectors */}
      <circle cx="270" cy="360" r="4" fill="#38BDF8" filter={`url(#${uid}-gl)`} opacity="0.7" />
      <circle cx="530" cy="360" r="4" fill="#38BDF8" filter={`url(#${uid}-gl)`} opacity="0.7" />
      <circle cx="340" cy="360" r="3" fill="#FDE047" opacity="0.7" />
      <circle cx="460" cy="360" r="3" fill="#FDE047" opacity="0.7" />

      {/* Animated data packets — flow 1 */}
      <circle r="3.5" fill="#FFFFFF" filter={`url(#${uid}-gl)`}>
        <animateMotion dur="4s" repeatCount="indefinite" begin="0s">
          <mpath href={`#${uid}-f1`} />
        </animateMotion>
      </circle>
      <circle r="3.5" fill="#FFFFFF" filter={`url(#${uid}-gl)`}>
        <animateMotion dur="4s" repeatCount="indefinite" begin="1.33s">
          <mpath href={`#${uid}-f1`} />
        </animateMotion>
      </circle>
      <circle r="3.5" fill="#FFFFFF" filter={`url(#${uid}-gl)`}>
        <animateMotion dur="4s" repeatCount="indefinite" begin="2.66s">
          <mpath href={`#${uid}-f1`} />
        </animateMotion>
      </circle>

      {/* Animated data packets — flow 2 */}
      <circle r="2.5" fill="#FEF08A" filter={`url(#${uid}-gl)`}>
        <animateMotion dur="3s" repeatCount="indefinite" begin="0.5s">
          <mpath href={`#${uid}-f2`} />
        </animateMotion>
      </circle>
      <circle r="2.5" fill="#FEF08A" filter={`url(#${uid}-gl)`}>
        <animateMotion dur="3s" repeatCount="indefinite" begin="2s">
          <mpath href={`#${uid}-f2`} />
        </animateMotion>
      </circle>
    </svg>
  );
}