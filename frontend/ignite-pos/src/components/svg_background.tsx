import { useTheme } from 'next-themes';

/**
 * GSM OS - The IMEI & Sales Engine Hero Visual
 * Pure SVG, zero external dependencies, highly optimized for SaaS landing pages.
 * Used as a fixed background layer on the landing page.
 * Theme-aware: adapts all colors for dark and light mode.
 */
const GSMOSHero = () => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== 'light';

  /* ── Theme-adaptive palette ── */
  const t = {
    phoneFill:        isDark ? '#0A0A0A'                : '#FFFFFF',
    innerStroke:      isDark ? 'rgba(255,255,255,0.1)'  : 'rgba(0,0,0,0.08)',
    innerFill:        isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)',
    uiStroke:         isDark ? 'rgba(255,255,255,0.2)'  : 'rgba(0,0,0,0.15)',
    uiAccentFill:     isDark ? 'rgba(255,255,255,0.4)'  : 'rgba(0,0,0,0.3)',
    uiSubtleFill:     isDark ? 'rgba(255,255,255,0.1)'  : 'rgba(0,0,0,0.08)',
    uiGhostFill:      isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
    scannerBeam:      isDark ? '#FFFFFF'                 : '#1E293B',
    gridStroke:       isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)',
    connectorStroke:  isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)',
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center opacity-20 dark:opacity-15">
      <div className="w-[120%] max-w-[1800px] aspect-video relative">
        <svg
          viewBox="0 0 800 500"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-2xl"
        >
          {/* --- CSS Animations & Scoped Styles --- */}
          <style>
            {`
              @keyframes gridPan {
                0% { transform: translateY(0); }
                100% { transform: translateY(40px); }
              }
              @keyframes phonePulse {
                0%, 100% { filter: drop-shadow(0 0 4px rgba(139, 92, 246, 0.2)); }
                50% { filter: drop-shadow(0 0 16px rgba(139, 92, 246, 0.6)); }
              }
              @keyframes scanBeam {
                0%, 100% { transform: translateY(0px); opacity: 0; }
                10%, 90% { opacity: 1; }
                50% { transform: translateY(200px); opacity: 1; }
              }
              @keyframes packetFlow {
                0% { offset-distance: 0%; opacity: 0; transform: scale(0.5); }
                10% { opacity: 1; transform: scale(1); }
                90% { opacity: 1; transform: scale(1); }
                100% { offset-distance: 100%; opacity: 0; transform: scale(0.5); }
              }
              @keyframes floatServer {
                0%, 100% { transform: translateY(0px); }
                50% { transform: translateY(-6px); }
              }
              .animate-pulse-device { animation: phonePulse 4s ease-in-out infinite; }
              .animate-scanner { animation: scanBeam 3s cubic-bezier(0.4, 0, 0.2, 1) infinite; }
              .server-float { animation: floatServer 6s ease-in-out infinite; }
              .path-1 { offset-path: path('M 300 180 C 400 180, 450 150, 556 150'); }
              .path-2 { offset-path: path('M 300 250 C 380 235, 460 265, 556 250'); }
              .path-3 { offset-path: path('M 300 320 C 400 320, 450 350, 556 350'); }
              .packet { animation: packetFlow 2.5s linear infinite; }
              .delay-1 { animation-delay: 0.8s; }
              .delay-2 { animation-delay: 1.6s; }
              .delay-3 { animation-delay: 0.4s; }
              .delay-4 { animation-delay: 1.2s; }
              .delay-5 { animation-delay: 2.0s; }
            `}
          </style>

          {/* --- Defs: Gradients, Filters, Patterns --- */}
          <defs>
            <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="6" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <filter id="intense-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>

            <linearGradient id="gradBlue" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="gradPurple" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="gradCyan" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </linearGradient>

            <linearGradient id="scannerGradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
              <stop offset="50%" stopColor="#38bdf8" stopOpacity="1" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </linearGradient>

            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke={t.gridStroke} strokeWidth="1" />
            </pattern>
          </defs>

          {/* Background Grid */}
          <rect width="100%" height="100%" fill="url(#grid)" />

          {/* --- SMARTPHONE / POS DEVICE (Left) --- */}
          <g transform="translate(140, 100)">
            <rect
              className="animate-pulse-device"
              x="0" y="0" width="160" height="300" rx="20"
              stroke="#8B5CF6" strokeWidth="1.5" strokeOpacity="0.6"
              fill={t.phoneFill}
            />
            <rect
              x="8" y="8" width="144" height="284" rx="14"
              stroke={t.innerStroke} strokeWidth="1"
              fill={t.innerFill}
            />

            {/* --- Centered UI Content --- */}
            <g transform="translate(32, 40)" stroke={t.uiStroke} strokeWidth="1.5">
              <rect x="28" y="0" width="40" height="4" rx="2" fill={t.uiAccentFill} stroke="none" />
              <rect x="0" y="12" width="96" height="2" rx="1" fill={t.uiSubtleFill} stroke="none" />

              <g transform="translate(0, 40)">
                {[0, 8, 16, 26, 34, 48, 62, 70, 80, 88, 96].map((x, i) => (
                  <line
                    key={i}
                    x1={x} y1="0" x2={x} y2="48"
                    strokeWidth={x === 48 || x === 0 || x === 96 ? 3 : 1}
                    strokeOpacity={0.6}
                  />
                ))}
              </g>

              <g transform="translate(0, 110)">
                <line x1="0" y1="0" x2="96" y2="0" strokeDasharray="16 4 8 4 24 4 12 4" strokeWidth="2" strokeOpacity="0.8" />
                <line x1="8" y1="12" x2="88" y2="12" strokeDasharray="8 4 24 4 8 4 16 4" strokeWidth="2" strokeOpacity="0.4" />
              </g>

              <g transform="translate(0, 150)">
                <rect x="0" y="0" width="28" height="28" rx="4" fill="rgba(139, 92, 246, 0.1)" stroke="#8B5CF6" strokeOpacity="0.3" strokeWidth="1" />
                <rect x="36" y="0" width="60" height="10" rx="2" fill={t.uiSubtleFill} />
                <rect x="36" y="16" width="40" height="8" rx="2" fill={t.uiGhostFill} />
              </g>
            </g>

            {/* --- Optically Centered Scanner --- */}
            <g className="animate-scanner" transform="translate(16, 40)">
              <rect x="0" y="0" width="128" height="2" fill="url(#scannerGradient)" filter="url(#intense-glow)" />
              <rect x="16" y="0" width="96" height="1" fill={t.scannerBeam} opacity="0.9" filter="url(#glow)" />
              <rect x="0" y="-24" width="128" height="24" fill="url(#scannerGradient)" opacity="0.15" />
            </g>
          </g>

          {/* --- WAVY PATHS (Phone to Right Containers) --- */}
          <g strokeWidth="1.5" strokeDasharray="4 4" fill="none">
            <path d="M 300 180 C 400 180, 450 150, 556 150" stroke="url(#gradBlue)" />
            <path d="M 300 250 C 380 235, 460 265, 556 250" stroke="url(#gradPurple)" />
            <path d="M 300 320 C 400 320, 450 350, 556 350" stroke="url(#gradCyan)" />
          </g>

          {/* --- RIGHT CONTAINERS (Servers / Databases) --- */}
          <g className="server-float">
            <line x1="676" y1="150" x2="676" y2="350" stroke={t.connectorStroke} strokeWidth="1" />

            {/* Container 1 (Blue) */}
            <g transform="translate(540, 132)">
              <rect x="0" y="0" width="120" height="36" rx="4" stroke="#3B82F6" strokeWidth="1" strokeOpacity="0.5" fill="#3B82F6" fillOpacity="0.05" />
              <circle cx="16" cy="18" r="4" fill="#3B82F6" filter="url(#intense-glow)" />
              <line x1="16" y1="18" x2="96" y2="18" stroke="#3B82F6" strokeWidth="1" strokeOpacity="0.4" strokeDasharray="2 2" />
              <rect x="96" y="14" width="8" height="8" rx="2" fill="#3B82F6" opacity="0.8" />
              <line x1="120" y1="18" x2="136" y2="18" stroke={t.connectorStroke} strokeWidth="1" />
            </g>

            {/* Container 2 (Purple) */}
            <g transform="translate(540, 232)">
              <rect x="0" y="0" width="120" height="36" rx="4" stroke="#8B5CF6" strokeWidth="1" strokeOpacity="0.5" fill="#8B5CF6" fillOpacity="0.05" />
              <circle cx="16" cy="18" r="4" fill="#8B5CF6" filter="url(#intense-glow)" />
              <line x1="16" y1="18" x2="96" y2="18" stroke="#8B5CF6" strokeWidth="1" strokeOpacity="0.4" strokeDasharray="2 2" />
              <rect x="96" y="14" width="8" height="8" rx="2" fill="#8B5CF6" opacity="0.8" />
              <line x1="120" y1="18" x2="136" y2="18" stroke={t.connectorStroke} strokeWidth="1" />
            </g>

            {/* Container 3 (Cyan) */}
            <g transform="translate(540, 332)">
              <rect x="0" y="0" width="120" height="36" rx="4" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.4" fill="#38bdf8" fillOpacity="0.05" />
              <circle cx="16" cy="18" r="4" fill="#38bdf8" filter="url(#intense-glow)" />
              <line x1="16" y1="18" x2="96" y2="18" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.4" strokeDasharray="2 2" />
              <rect x="96" y="14" width="8" height="8" rx="2" fill="#38bdf8" opacity="0.8" />
              <line x1="120" y1="18" x2="136" y2="18" stroke={t.connectorStroke} strokeWidth="1" />
            </g>
          </g>

          {/* --- ANIMATED DATA FLOW PACKETS --- */}
          <circle className="packet path-1 delay-1" r="2.5" fill="#3B82F6" filter="url(#glow)" />
          <circle className="packet path-1 delay-3" r="1.5" fill="#3B82F6" />
          <circle className="packet path-2 delay-2" r="3" fill="#8B5CF6" filter="url(#intense-glow)" />
          <circle className="packet path-2 delay-4" r="2" fill="#8B5CF6" />
          <circle className="packet path-3 delay-3" r="2.5" fill="#38bdf8" filter="url(#glow)" />
          <circle className="packet path-3 delay-5" r="1.5" fill="#38bdf8" />

          {/* Connection Nodes on Phone (Left side of paths) */}
          <circle cx="300" cy="180" r="1.5" fill="#3B82F6" />
          <circle cx="300" cy="250" r="1.5" fill="#8B5CF6" />
          <circle cx="300" cy="320" r="1.5" fill="#38bdf8" />
        </svg>

        {/* Optional Ambient Background Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3/4 h-3/4 bg-blue-600/10 blur-[100px] rounded-full pointer-events-none -z-10" />
      </div>
    </div>
  );
};

export default GSMOSHero;