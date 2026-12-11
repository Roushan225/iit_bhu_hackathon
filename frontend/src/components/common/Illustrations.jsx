export function ProcurePilotMark({ className = 'h-9 w-9' }) {
  return (
    <svg
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pp-mark-bg" x1="2" y1="2" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#124133" />
          <stop offset="52%" stopColor="#175240" />
          <stop offset="100%" stopColor="#217A5E" />
        </linearGradient>
        <radialGradient id="pp-mark-glow" cx="28%" cy="22%" r="68%">
          <stop offset="0%" stopColor="#CBE8DC" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pp-mark-stroke" x1="6" y1="4" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#A7D7C5" stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="40" height="40" rx="12" fill="url(#pp-mark-bg)" />
      <rect x="2" y="2" width="40" height="40" rx="12" fill="url(#pp-mark-glow)" />
      <rect x="2.75" y="2.75" width="38.5" height="38.5" rx="11.25" stroke="url(#pp-mark-stroke)" strokeWidth="1.25" />

      <path
        d="M14.5 29.5V15.5C14.5 14.1193 15.6193 13 17 13H24.2C27.5137 13 30.2 15.6863 30.2 19C30.2 22.3137 27.5137 25 24.2 25H19"
        stroke="#FFFFFF"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="14.5" cy="30.2" r="2.5" fill="#BEE3D4" />
      <circle cx="28.5" cy="30.2" r="2.5" fill="#FFFFFF" />
      <path
        d="M19.2 30.2H23.8"
        stroke="#A7D7C5"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeDasharray="2 2.5"
      />
    </svg>
  );
}

export function ProcurementHeroIllustration({ className = 'w-full h-auto' }) {
  return (
    <svg
      viewBox="0 0 420 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="pp-hero-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#175240" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#175240" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pp-hero-shield-l" x1="178" y1="86" x2="210" y2="162" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#268064" />
          <stop offset="100%" stopColor="#175240" />
        </linearGradient>
        <linearGradient id="pp-hero-shield-r" x1="210" y1="86" x2="242" y2="162" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1B5E4A" />
          <stop offset="100%" stopColor="#113D30" />
        </linearGradient>
        <filter id="pp-soft-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#15221D" floodOpacity="0.12" />
        </filter>
      </defs>

      {/* Concentric isometric grid / orbital plane */}
      <ellipse cx="210" cy="144" rx="164" ry="86" stroke="#D1DDD7" strokeWidth="1" />
      <ellipse cx="210" cy="144" rx="120" ry="62" stroke="#D6E2DC" strokeWidth="1" strokeDasharray="4 4" />
      <ellipse cx="210" cy="144" rx="76" ry="39" fill="url(#pp-hero-halo)" stroke="#C6D8CF" strokeWidth="1" />

      {/* Connecting telemetry lines from center hub to satellite nodes */}
      <path d="M210 144L108 112" stroke="#BCCDC4" strokeWidth="1.25" strokeDasharray="3 3" />
      <path d="M210 144L306 96" stroke="#BCCDC4" strokeWidth="1.25" strokeDasharray="3 3" />
      <path d="M210 144L118 190" stroke="#BCCDC4" strokeWidth="1.25" strokeDasharray="3 3" />
      <path d="M210 144L304 186" stroke="#BCCDC4" strokeWidth="1.25" strokeDasharray="3 3" />

      {/* Top-left Satellite: Supplier Quote Card */}
      <g filter="url(#pp-soft-shadow)">
        <rect x="74" y="88" width="60" height="42" rx="9" fill="#FFFFFF" stroke="#D8E3DD" strokeWidth="1.2" />
        <rect x="82" y="97" width="22" height="4" rx="2" fill="#175240" />
        <rect x="82" y="106" width="42" height="3" rx="1.5" fill="#CBD7D1" />
        <rect x="82" y="113" width="32" height="3" rx="1.5" fill="#DCE5E0" />
        <circle cx="122" cy="116" r="5" fill="#EAF3EF" stroke="#175240" strokeWidth="1.2" />
        <path d="M120 116L121.4 117.4L124.2 114.6" stroke="#175240" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Top-right Satellite: Laptop / Portal Node */}
      <g filter="url(#pp-soft-shadow)">
        <path d="M276 74L322 58L334 90L288 106L276 74Z" fill="#253630" stroke="#15221D" strokeWidth="1.2" />
        <path d="M281 76L319 63L329 88L291 101L281 76Z" fill="#EAF3EF" />
        <path d="M288 106L334 90L348 104L302 120L288 106Z" fill="#FFFFFF" stroke="#D1DCD6" strokeWidth="1.2" />
      </g>

      {/* Bottom-left Satellite: Compliance Policy Doc */}
      <g filter="url(#pp-soft-shadow)">
        <rect x="88" y="166" width="54" height="42" rx="9" fill="#FFFFFF" stroke="#D8E3DD" strokeWidth="1.2" />
        <circle cx="101" cy="180" r="6" fill="#EAF3EF" />
        <path d="M98.5 180L100.3 181.8L103.5 178.4" stroke="#175240" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="112" y="177" width="21" height="3.5" rx="1.75" fill="#16231E" />
        <rect x="96" y="193" width="36" height="3" rx="1.5" fill="#CBD7D1" />
        <rect x="96" y="199" width="26" height="3" rx="1.5" fill="#DCE5E0" />
      </g>

      {/* Bottom-right Satellite: Split Fulfillment / Inventory Box */}
      <g filter="url(#pp-soft-shadow)">
        <rect x="278" y="162" width="56" height="44" rx="9" fill="#FFFFFF" stroke="#D8E3DD" strokeWidth="1.2" />
        <rect x="288" y="172" width="36" height="6" rx="3" fill="#EAF3EF" />
        <rect x="288" y="172" width="22" height="6" rx="3" fill="#175240" />
        <rect x="288" y="184" width="36" height="6" rx="3" fill="#EAF3EF" />
        <rect x="288" y="184" width="14" height="6" rx="3" fill="#217A5E" />
        <rect x="288" y="195" width="24" height="3" rx="1.5" fill="#CBD7D1" />
      </g>

      {/* Orbital Anchor Pucks */}
      <circle cx="164" cy="116" r="5" fill="#FFFFFF" stroke="#CBE0D6" strokeWidth="1.5" />
      <circle cx="260" cy="126" r="5" fill="#FFFFFF" stroke="#CBE0D6" strokeWidth="1.5" />
      <circle cx="160" cy="172" r="4.5" fill="#FFFFFF" stroke="#CBE0D6" strokeWidth="1.5" />
      <circle cx="256" cy="169" r="4.5" fill="#FFFFFF" stroke="#CBE0D6" strokeWidth="1.5" />

      {/* Center Pedestal Shadow + Shield Emblem */}
      <ellipse cx="210" cy="166" rx="34" ry="12" fill="#15221D" fillOpacity="0.12" />
      <g filter="url(#pp-soft-shadow)">
        <path
          d="M210 78L175 93V122C175 144.5 190 160 210 167V78Z"
          fill="url(#pp-hero-shield-l)"
        />
        <path
          d="M210 78L245 93V122C245 144.5 230 160 210 167V78Z"
          fill="url(#pp-hero-shield-r)"
        />
        <path
          d="M210 83.5L180.5 96V122C180.5 141.5 193 155 210 161.2C227 155 239.5 141.5 239.5 122V96L210 83.5Z"
          stroke="#A8D8C5"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        {/* Checkmark / route emblem on shield */}
        <path
          d="M198 122.5L206.5 131L223 113.5"
          stroke="#FFFFFF"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

export function IntakeAssistantMark({ className = 'h-10 w-10' }) {
  return (
    <svg
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pp-intake-bg" x1="2" y1="2" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#124133" />
          <stop offset="52%" stopColor="#175240" />
          <stop offset="100%" stopColor="#217A5E" />
        </linearGradient>
        <radialGradient id="pp-intake-sheen" cx="30%" cy="20%" r="70%">
          <stop offset="0%" stopColor="#EAF3EF" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pp-intake-arc" x1="10" y1="12" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EAF3EF" />
          <stop offset="100%" stopColor="#9ED4BE" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="40" height="40" rx="12" fill="url(#pp-intake-bg)" />
      <rect x="2" y="2" width="40" height="40" rx="12" fill="url(#pp-intake-sheen)" />
      <rect x="2.75" y="2.75" width="38.5" height="38.5" rx="11.25" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1.25" />

      <path
        d="M11.5 26.5C13.6 31.2 18.8 33.8 24 32.8C29.7 31.7 33.8 26.6 33.5 20.8"
        stroke="url(#pp-intake-arc)"
        strokeOpacity="0.72"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M22 10.5L24.9 19.1L33.5 22L24.9 24.9L22 33.5L19.1 24.9L10.5 22L19.1 19.1L22 10.5Z"
        fill="#FFFFFF"
      />
      <circle cx="22" cy="22" r="2.7" fill="#175240" />
      <circle cx="31.5" cy="12.5" r="2.1" fill="#BEE3D4" />
    </svg>
  );
}

export function KnowledgeChatMark({ className = 'h-10 w-10' }) {
  return (
    <svg
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pp-rag-bg" x1="2" y1="2" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#124133" />
          <stop offset="55%" stopColor="#175240" />
          <stop offset="100%" stopColor="#217A5E" />
        </linearGradient>
        <radialGradient id="pp-rag-glow" cx="72%" cy="22%" r="65%">
          <stop offset="0%" stopColor="#CBE8DC" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="2" y="2" width="40" height="40" rx="12" fill="url(#pp-rag-bg)" />
      <rect x="2" y="2" width="40" height="40" rx="12" fill="url(#pp-rag-glow)" />
      <rect x="2.75" y="2.75" width="38.5" height="38.5" rx="11.25" stroke="#FFFFFF" strokeOpacity="0.26" strokeWidth="1.25" />

      <rect x="16" y="10.5" width="16" height="19" rx="3.5" fill="#BEE3D4" fillOpacity="0.34" stroke="#DCEFE7" strokeOpacity="0.55" strokeWidth="1" />
      <rect x="11.5" y="13.5" width="17" height="20" rx="4" fill="#FFFFFF" fillOpacity="0.96" />
      <rect x="15" y="18" width="10" height="2.2" rx="1.1" fill="#175240" />
      <rect x="15" y="22.2" width="8.2" height="1.9" rx="0.95" fill="#90C7B0" />
      <rect x="15" y="26.2" width="6.5" height="1.9" rx="0.95" fill="#CBD5E1" />

      <circle cx="30" cy="28" r="6" fill="#175240" stroke="#FFFFFF" strokeWidth="1.5" />
      <path
        d="M30 24.4L30.95 27.05L33.6 28L30.95 28.95L30 31.6L29.05 28.95L26.4 28L29.05 27.05L30 24.4Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function AgentCoreEmblem({ className = 'h-16 w-16' }) {
  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pp-core-tile" x1="8" y1="6" x2="72" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#124133" />
          <stop offset="50%" stopColor="#175240" />
          <stop offset="100%" stopColor="#217A5E" />
        </linearGradient>
        <linearGradient id="pp-core-ring" x1="20" y1="18" x2="60" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D6EFE5" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#9ED4BE" stopOpacity="0.9" />
        </linearGradient>
        <radialGradient id="pp-core-glow" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="6" y="6" width="68" height="68" rx="20" fill="url(#pp-core-tile)" />
      <rect x="6" y="6" width="68" height="68" rx="20" fill="url(#pp-core-glow)" />
      <rect x="6.75" y="6.75" width="66.5" height="66.5" rx="19.25" stroke="#FFFFFF" strokeOpacity="0.24" strokeWidth="1.5" />

      <ellipse
        cx="40"
        cy="40"
        rx="21"
        ry="11"
        transform="rotate(-24 40 40)"
        stroke="url(#pp-core-ring)"
        strokeWidth="1.75"
        strokeDasharray="4 3"
      />
      <path
        d="M40 22L44.6 35.4L58 40L44.6 44.6L40 58L35.4 44.6L22 40L35.4 35.4L40 22Z"
        fill="#FFFFFF"
        fillOpacity="0.96"
      />
      <circle cx="40" cy="40" r="4.2" fill="#175240" />
      <circle cx="57" cy="24" r="3" fill="#CBE8DC" />
      <circle cx="23" cy="55" r="2.2" fill="#9ED4BE" />
    </svg>
  );
}

export function LaptopIllustration({ className = 'w-full h-full' }) {
  return (
    <svg viewBox="0 0 220 110" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ill-laptop-bg" x1="0" y1="0" x2="220" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#123C2F" />
          <stop offset="55%" stopColor="#175240" />
          <stop offset="100%" stopColor="#217A5E" />
        </linearGradient>
      </defs>
      <rect width="220" height="110" rx="12" fill="url(#ill-laptop-bg)" />
      <circle cx="185" cy="22" r="38" fill="#A7D7C5" fillOpacity="0.16" />
      <circle cx="40" cy="95" r="30" fill="#CBE8DC" fillOpacity="0.12" />
      <rect x="64" y="24" width="92" height="54" rx="6" fill="#0F261F" stroke="#BEE3D4" strokeOpacity="0.5" strokeWidth="1.5" />
      <rect x="70" y="30" width="80" height="42" rx="3" fill="#152E26" />
      <rect x="76" y="37" width="38" height="4.5" rx="2.25" fill="#9ED4BE" />
      <rect x="76" y="46" width="54" height="3.5" rx="1.75" fill="#CBE8DC" fillOpacity="0.45" />
      <rect x="76" y="53" width="44" height="3.5" rx="1.75" fill="#E3F2EC" fillOpacity="0.7" />
      <rect x="76" y="61" width="22" height="6" rx="3" fill="#217A5E" />
      <path d="M52 80H168L174 86C174 87.6569 172.657 89 171 89H49C47.3431 89 46 87.6569 46 86L52 80Z" fill="#E2EAE6" />
      <rect x="96" y="81.5" width="28" height="2.5" rx="1.25" fill="#5E6D67" />
    </svg>
  );
}

export function MonitorIllustration({ className = 'w-full h-full' }) {
  return (
    <svg viewBox="0 0 220 110" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ill-mon-bg" x1="0" y1="0" x2="220" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10221C" />
          <stop offset="60%" stopColor="#163229" />
          <stop offset="100%" stopColor="#175240" />
        </linearGradient>
      </defs>
      <rect width="220" height="110" rx="12" fill="url(#ill-mon-bg)" />
      <circle cx="190" cy="88" r="40" fill="#9ED4BE" fillOpacity="0.16" />
      <rect x="54" y="18" width="112" height="62" rx="7" fill="#0B1814" stroke="#BEE3D4" strokeOpacity="0.5" strokeWidth="1.5" />
      <rect x="60" y="24" width="100" height="50" rx="3.5" fill="#152E26" />
      <path d="M68 62L84 48L98 54L118 35L136 42L152 30" stroke="#9ED4BE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="118" cy="35" r="3" fill="#FFFFFF" />
      <circle cx="152" cy="30" r="3" fill="#CBE8DC" />
      <rect x="103" y="80" width="14" height="10" fill="#CBD5E1" />
      <rect x="86" y="89" width="48" height="4.5" rx="2.25" fill="#FFFFFF" fillOpacity="0.92" />
    </svg>
  );
}

export function DockIllustration({ className = 'w-full h-full' }) {
  return (
    <svg viewBox="0 0 220 110" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ill-dock-bg" x1="0" y1="0" x2="220" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F3F7F5" />
          <stop offset="100%" stopColor="#E6EFEA" />
        </linearGradient>
      </defs>
      <rect width="220" height="110" rx="12" fill="url(#ill-dock-bg)" />
      <circle cx="184" cy="24" r="34" fill="#175240" fillOpacity="0.09" />
      <rect x="46" y="42" width="128" height="32" rx="9" fill="#16231E" stroke="#BEE3D4" strokeWidth="1.5" />
      <rect x="58" y="54" width="16" height="8" rx="2.5" fill="#217A5E" />
      <rect x="82" y="54" width="16" height="8" rx="2.5" fill="#175240" />
      <rect x="106" y="54" width="16" height="8" rx="2.5" fill="#64748B" />
      <rect x="132" y="55" width="20" height="6" rx="3" fill="#284339" />
      <circle cx="161" cy="58" r="2.5" fill="#CBE8DC" />
      <path d="M66 42V32C66 28.6863 68.6863 26 72 26H90" stroke="#175240" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M90 42V35C90 31.6863 92.6863 29 96 29H122" stroke="#217A5E" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function CustomRequestIllustration({ className = 'w-full h-full' }) {
  return (
    <svg viewBox="0 0 220 110" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ill-custom-bg" x1="0" y1="0" x2="220" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F6F9F7" />
          <stop offset="55%" stopColor="#ECF3EF" />
          <stop offset="100%" stopColor="#E4EEE9" />
        </linearGradient>
      </defs>
      <rect width="220" height="110" rx="12" fill="url(#ill-custom-bg)" />
      <rect x="64" y="18" width="92" height="74" rx="10" fill="#FFFFFF" stroke="#CFE0D7" strokeWidth="1.25" />
      <rect x="76" y="30" width="38" height="5" rx="2.5" fill="#175240" />
      <rect x="76" y="42" width="66" height="4" rx="2" fill="#CBD5E1" />
      <rect x="76" y="51" width="52" height="4" rx="2" fill="#E2E8F0" />
      <rect x="76" y="60" width="60" height="4" rx="2" fill="#E2E8F0" />
      <circle cx="152" cy="76" r="14" fill="#175240" />
      <path d="M146.5 76L150.2 79.7L157.5 72.3" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function EmptyQueueIllustration({ className = 'h-16 w-16' }) {
  return (
    <svg viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="pp-empty-bg" x1="8" y1="8" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EAF3EF" />
          <stop offset="100%" stopColor="#E1ECE6" />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="60" height="60" rx="18" fill="url(#pp-empty-bg)" stroke="#CEE2D8" strokeWidth="1.5" />
      <rect x="20" y="22" width="32" height="28" rx="6" fill="#FFFFFF" stroke="#B6D2C5" strokeWidth="1.5" />
      <path d="M20 38H28L31 42H41L44 38H52" stroke="#175240" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="48" cy="24" r="5" fill="#175240" />
      <path d="M46 24L47.5 25.5L50.5 22.5" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
