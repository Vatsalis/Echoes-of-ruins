import React from 'react';

interface TitleScreenProps {
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStart }) => {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10">
      {/* Subtle atmospheric vignette scrim so title type stays crisp over the live 3D flyover */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 45%, rgba(12,18,28,0.08) 0%, rgba(10,16,26,0.48) 68%, rgba(8,12,20,0.78) 100%)',
        }}
      />

      {/* Top breathing space */}
      <div className="relative z-10 h-4" />

      {/* Centered Emblem & Primary Start Action */}
      <div className="relative z-10 flex flex-col items-center text-center">
        {/* Custom Chrono-Shard Emblem */}
        <svg
          viewBox="0 0 120 120"
          className="mb-4 h-16 w-16 sm:h-20 sm:w-20"
          aria-hidden="true"
        >
          <circle
            cx="60"
            cy="60"
            r="46"
            fill="none"
            stroke="#c99b49"
            strokeWidth="1.5"
            strokeOpacity="0.65"
          />
          <circle
            cx="60"
            cy="60"
            r="36"
            fill="none"
            stroke="#4cd8ee"
            strokeWidth="1.2"
            strokeDasharray="6 6"
            strokeOpacity="0.7"
          />
          <polygon
            points="60,18 82,60 60,102 38,60"
            fill="rgba(22,35,54,0.85)"
            stroke="#f0c568"
            strokeWidth="2.5"
          />
          <polygon points="60,26 74,60 60,60" fill="#f0c568" fillOpacity="0.88" />
          <polygon points="60,94 46,60 60,60" fill="#4cd8ee" fillOpacity="0.85" />
          <line x1="22" y1="60" x2="36" y2="60" stroke="#c99b49" strokeWidth="1.5" />
          <line x1="84" y1="60" x2="98" y2="60" stroke="#4cd8ee" strokeWidth="1.5" />
        </svg>

        <h1
          className="font-display text-4xl font-semibold tracking-wider text-[#f3ead4] sm:text-6xl"
          style={{
            textShadow: '0 4px 28px rgba(0,0,0,0.75)',
            textWrap: 'balance',
          }}
        >
          Echoes of the Ruins
        </h1>

        <p
          className="mt-3 max-w-md text-sm tracking-wide text-[#c7d4e6] sm:text-base"
          style={{ textShadow: '0 2px 12px rgba(0,0,0,0.85)' }}
        >
          Trapped beneath a collapsed temple, shift between golden memory and broken stone to reach the Sundial Core.
        </p>

        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="pointer-events-auto mt-8 cursor-pointer whitespace-nowrap shrink-0 border border-[#e5ba61] bg-[#1e2c40] px-10 py-3.5 text-sm font-semibold tracking-widest text-[#f7ecd2] shadow-[0_10px_30px_rgba(0,0,0,0.5)] transition-colors duration-150 hover:bg-[#c99b49] hover:text-[#111824] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4cd8ee]"
        >
          PLAY
        </button>
      </div>

      {/* Flat borderless inline control hint */}
      <div
        className="relative z-10 text-center text-xs tracking-wide text-[#9db1cc]"
        style={{ textShadow: '0 1px 8px rgba(0,0,0,0.9)' }}
      >
        WASD Move · Mouse Look · Space Jump · E / Right-Click Time Shift · Esc Pause
      </div>
    </div>
  );
};
