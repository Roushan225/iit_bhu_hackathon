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
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="50%" stopColor="#4338CA" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
        <radialGradient id="pp-mark-glow" cx="28%" cy="22%" r="68%">
          <stop offset="0%" stopColor="#DDD6FE" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pp-mark-stroke" x1="6" y1="4" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#C4B5FD" stopOpacity="0.12" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="40" height="40" rx="13" fill="url(#pp-mark-bg)" />
      <rect x="2" y="2" width="40" height="40" rx="13" fill="url(#pp-mark-glow)" />
      <rect x="2.75" y="2.75" width="38.5" height="38.5" rx="12.25" stroke="url(#pp-mark-stroke)" strokeWidth="1.25" />

      {/* Layered shield/route monogram */}
      <path
        d="M14.5 29.5V15.5C14.5 14.1193 15.6193 13 17 13H24.2C27.5137 13 30.2 15.6863 30.2 19C30.2 22.3137 27.5137 25 24.2 25H19"
        stroke="#FFFFFF"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="14.5" cy="30.2" r="2.5" fill="#DDD6FE" />
      <circle cx="28.5" cy="30.2" r="2.5" fill="#FFFFFF" />
      <path
        d="M19.2 30.2H23.8"
        stroke="#C4B5FD"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeDasharray="2 2.5"
      />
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
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="52%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
        <radialGradient id="pp-intake-sheen" cx="30%" cy="20%" r="70%">
          <stop offset="0%" stopColor="#F5F3FF" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pp-intake-arc" x1="10" y1="12" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EDE9FE" />
          <stop offset="100%" stopColor="#A5B4FC" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="40" height="40" rx="13" fill="url(#pp-intake-bg)" />
      <rect x="2" y="2" width="40" height="40" rx="13" fill="url(#pp-intake-sheen)" />
      <rect x="2.75" y="2.75" width="38.5" height="38.5" rx="12.25" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1.25" />

      {/* Precision compass/intake spark + orbital arc */}
      <path
        d="M11.5 26.5C13.6 31.2 18.8 33.8 24 32.8C29.7 31.7 33.8 26.6 33.5 20.8"
        stroke="url(#pp-intake-arc)"
        strokeOpacity="0.7"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M22 10.5L24.9 19.1L33.5 22L24.9 24.9L22 33.5L19.1 24.9L10.5 22L19.1 19.1L22 10.5Z"
        fill="#FFFFFF"
      />
      <circle cx="22" cy="22" r="2.7" fill="#5B21B6" />
      <circle cx="31.5" cy="12.5" r="2.1" fill="#DDD6FE" />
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
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="55%" stopColor="#5B21B6" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
        <radialGradient id="pp-rag-glow" cx="72%" cy="22%" r="65%">
          <stop offset="0%" stopColor="#DDD6FE" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="2" y="2" width="40" height="40" rx="13" fill="url(#pp-rag-bg)" />
      <rect x="2" y="2" width="40" height="40" rx="13" fill="url(#pp-rag-glow)" />
      <rect x="2.75" y="2.75" width="38.5" height="38.5" rx="12.25" stroke="#FFFFFF" strokeOpacity="0.26" strokeWidth="1.25" />

      {/* Back stacked document sheet */}
      <rect x="16" y="10.5" width="16" height="19" rx="3.5" fill="#C4B5FD" fillOpacity="0.34" stroke="#DDD6FE" strokeOpacity="0.5" strokeWidth="1" />
      {/* Front document card */}
      <rect x="11.5" y="13.5" width="17" height="20" rx="4" fill="#FFFFFF" fillOpacity="0.96" />
      <rect x="15" y="18" width="10" height="2.2" rx="1.1" fill="#4338CA" />
      <rect x="15" y="22.2" width="8.2" height="1.9" rx="0.95" fill="#A5B4FC" />
      <rect x="15" y="26.2" width="6.5" height="1.9" rx="0.95" fill="#CBD5E1" />

      {/* Grounded intelligence star badge */}
      <circle cx="30" cy="28" r="6" fill="#4F46E5" stroke="#FFFFFF" strokeWidth="1.5" />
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
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="50%" stopColor="#4338CA" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
        <linearGradient id="pp-core-ring" x1="20" y1="18" x2="60" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E9D5FF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#A5B4FC" stopOpacity="0.9" />
        </linearGradient>
        <radialGradient id="pp-core-glow" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="6" y="6" width="68" height="68" rx="22" fill="url(#pp-core-tile)" />
      <rect x="6" y="6" width="68" height="68" rx="22" fill="url(#pp-core-glow)" />
      <rect x="6.75" y="6.75" width="66.5" height="66.5" rx="21.25" stroke="#FFFFFF" strokeOpacity="0.24" strokeWidth="1.5" />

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
      <circle cx="40" cy="40" r="4.2" fill="#5B21B6" />
      <circle cx="57" cy="24" r="3" fill="#DDD6FE" />
      <circle cx="23" cy="55" r="2.2" fill="#C4B5FD" />
    </svg>
  );
}

export function LaptopIllustration({ className = 'w-full h-full' }) {
  return (
    <svg viewBox="0 0 220 110" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ill-laptop-bg" x1="0" y1="0" x2="220" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="55%" stopColor="#312E81" />
          <stop offset="100%" stopColor="#5B21B6" />
        </linearGradient>
      </defs>
      <rect width="220" height="110" rx="12" fill="url(#ill-laptop-bg)" />
      <circle cx="185" cy="22" r="38" fill="#A78BFA" fillOpacity="0.18" />
      <circle cx="40" cy="95" r="30" fill="#818CF8" fillOpacity="0.16" />
      <rect x="64" y="24" width="92" height="54" rx="6" fill="#0F0E26" stroke="#C4B5FD" strokeOpacity="0.55" strokeWidth="1.5" />
      <rect x="70" y="30" width="80" height="42" rx="3" fill="#1E1B4B" />
      <rect x="76" y="37" width="38" height="4.5" rx="2.25" fill="#A78BFA" />
      <rect x="76" y="46" width="54" height="3.5" rx="1.75" fill="#C4B5FD" fillOpacity="0.45" />
      <rect x="76" y="53" width="44" height="3.5" rx="1.75" fill="#DDD6FE" fillOpacity="0.7" />
      <rect x="76" y="61" width="22" height="6" rx="3" fill="#7C3AED" />
      <path d="M52 80H168L174 86C174 87.6569 172.657 89 171 89H49C47.3431 89 46 87.6569 46 86L52 80Z" fill="#E2E8F0" />
      <rect x="96" y="81.5" width="28" height="2.5" rx="1.25" fill="#64748B" />
    </svg>
  );
}

export function MonitorIllustration({ className = 'w-full h-full' }) {
  return (
    <svg viewBox="0 0 220 110" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ill-mon-bg" x1="0" y1="0" x2="220" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="60%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#3730A3" />
        </linearGradient>
      </defs>
      <rect width="220" height="110" rx="12" fill="url(#ill-mon-bg)" />
      <circle cx="190" cy="88" r="40" fill="#8B5CF6" fillOpacity="0.18" />
      <rect x="54" y="18" width="112" height="62" rx="7" fill="#090D16" stroke="#C7D2FE" strokeOpacity="0.55" strokeWidth="1.5" />
      <rect x="60" y="24" width="100" height="50" rx="3.5" fill="#1E1B4B" />
      <path d="M68 62L84 48L98 54L118 35L136 42L152 30" stroke="#C4B5FD" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="118" cy="35" r="3" fill="#FFFFFF" />
      <circle cx="152" cy="30" r="3" fill="#DDD6FE" />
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
          <stop offset="0%" stopColor="#F5F3FF" />
          <stop offset="100%" stopColor="#EDE9FE" />
        </linearGradient>
      </defs>
      <rect width="220" height="110" rx="12" fill="url(#ill-dock-bg)" />
      <circle cx="184" cy="24" r="34" fill="#6D28D9" fillOpacity="0.1" />
      <rect x="46" y="42" width="128" height="32" rx="9" fill="#1E1B4B" stroke="#C4B5FD" strokeWidth="1.5" />
      <rect x="58" y="54" width="16" height="8" rx="2.5" fill="#6D28D9" />
      <rect x="82" y="54" width="16" height="8" rx="2.5" fill="#4F46E5" />
      <rect x="106" y="54" width="16" height="8" rx="2.5" fill="#64748B" />
      <rect x="132" y="55" width="20" height="6" rx="3" fill="#312E81" />
      <circle cx="161" cy="58" r="2.5" fill="#DDD6FE" />
      <path d="M66 42V32C66 28.6863 68.6863 26 72 26H90" stroke="#5B21B6" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M90 42V35C90 31.6863 92.6863 29 96 29H122" stroke="#4F46E5" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function CustomRequestIllustration({ className = 'w-full h-full' }) {
  return (
    <svg viewBox="0 0 220 110" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ill-custom-bg" x1="0" y1="0" x2="220" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FAF8FF" />
          <stop offset="55%" stopColor="#F3F0FF" />
          <stop offset="100%" stopColor="#EEF2FF" />
        </linearGradient>
      </defs>
      <rect width="220" height="110" rx="12" fill="url(#ill-custom-bg)" />
      <rect x="64" y="18" width="92" height="74" rx="10" fill="#FFFFFF" stroke="#D8D4F2" strokeWidth="1.25" />
      <rect x="76" y="30" width="38" height="5" rx="2.5" fill="#5B21B6" />
      <rect x="76" y="42" width="66" height="4" rx="2" fill="#CBD5E1" />
      <rect x="76" y="51" width="52" height="4" rx="2" fill="#E2E8F0" />
      <rect x="76" y="60" width="60" height="4" rx="2" fill="#E2E8F0" />
      <circle cx="152" cy="76" r="14" fill="#4338CA" />
      <path d="M146.5 76L150.2 79.7L157.5 72.3" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function EmptyQueueIllustration({ className = 'h-16 w-16' }) {
  return (
    <svg viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="pp-empty-bg" x1="8" y1="8" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F3F0FF" />
          <stop offset="100%" stopColor="#EEF2FF" />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="60" height="60" rx="18" fill="url(#pp-empty-bg)" stroke="#DDD6FE" strokeWidth="1.5" />
      <rect x="20" y="22" width="32" height="28" rx="6" fill="#FFFFFF" stroke="#C4B5FD" strokeWidth="1.5" />
      <path d="M20 38H28L31 42H41L44 38H52" stroke="#5B21B6" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="48" cy="24" r="5" fill="#4F46E5" />
      <path d="M46 24L47.5 25.5L50.5 22.5" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
