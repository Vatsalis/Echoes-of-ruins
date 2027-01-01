import React from 'react';
import { Pause, Smartphone, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface HudProps {
  hud: HudSnapshot;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleTouch: () => void;
  onReopenAnchor: () => void;
}

export const Hud: React.FC<HudProps> = ({
  hud,
  onPause,
  onToggleMute,
  onToggleTouch,
  onReopenAnchor,
}) => {
  const isPast = hud.timeline === 'past';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Brief screen flash on Timeline Switch */}
      {hud.shiftFlashKey > 0 && (
        <div
          key={`shift-${hud.shiftFlashKey}`}
          className="animate-shift-flash pointer-events-none fixed inset-0"
          style={{
            background:
              hud.shiftTargetTimeline === 'past'
                ? 'radial-gradient(circle, rgba(245,193,86,0.45) 0%, rgba(245,193,86,0.12) 100%)'
                : 'radial-gradient(circle, rgba(76,216,238,0.42) 0%, rgba(22,38,60,0.22) 100%)',
          }}
        />
      )}

      {/* Top-Left: Timeline indicator & Chamber name */}
      <div className="fixed top-4 left-4 flex flex-col gap-1.5 sm:top-5 sm:left-6">
        <div
          className="inline-flex items-center gap-2.5 border px-3 py-1.5"
          style={{
            backgroundColor: isPast ? 'rgba(54, 38, 16, 0.86)' : 'rgba(18, 28, 44, 0.86)',
            borderColor: isPast ? 'rgba(240, 192, 92, 0.65)' : 'rgba(84, 188, 224, 0.55)',
          }}
        >
          {/* World-matched timeline icon */}
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
            {isPast ? (
              <>
                <circle cx="12" cy="12" r="5" fill="#f5c156" />
                <path
                  d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"
                  stroke="#f5c156"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </>
            ) : (
              <>
                <polygon
                  points="12,2 19,12 12,22 5,12"
                  fill="rgba(76,216,238,0.25)"
                  stroke="#68def0"
                  strokeWidth="1.8"
                />
                <line x1="12" y1="6" x2="12" y2="18" stroke="#68def0" strokeWidth="1.2" />
              </>
            )}
          </svg>
          <span
            className="whitespace-nowrap text-xs font-semibold tracking-wider uppercase"
            style={{ color: isPast ? '#fae0a2' : '#cbeaf5' }}
          >
            {isPast ? 'Golden Past' : 'Collapsed Present'}
          </span>
        </div>

        <div
          className="flex items-center gap-2 text-xs tracking-wide text-[#dce6f2]"
          style={{ textShadow: '0 1px 6px rgba(0,0,0,0.9)' }}
        >
          <span className="font-display font-semibold text-[#e8c675]">
            Chamber {hud.chamberNumeral}
          </span>
          <span aria-hidden="true" className="text-[#8ba1bd]">·</span>
          <span>{hud.chamberName}</span>
        </div>
      </div>

      {/* Top-Right: Compact Utility Icon Controls */}
      <div className="pointer-events-auto fixed top-4 right-4 flex items-center gap-2 sm:top-5 sm:right-6">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            onToggleMute();
            e.currentTarget.blur();
          }}
          aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
          title={hud.muted ? 'Unmute [M]' : 'Mute [M]'}
          className="flex h-10 w-10 cursor-pointer items-center justify-center border border-[#566e8f]/60 bg-[#142030]/85 text-[#dbe6f4] transition-colors hover:border-[#e5ba61] hover:text-[#f7d88a]"
        >
          {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            onToggleTouch();
            e.currentTarget.blur();
          }}
          aria-label={hud.showTouchControls ? 'Hide touch controls' : 'Show touch controls'}
          title="Toggle Mobile Touch Controls"
          className={`flex h-10 w-10 cursor-pointer items-center justify-center border transition-colors ${
            hud.showTouchControls
              ? 'border-[#e5ba61] bg-[#362812]/90 text-[#f7d88a]'
              : 'border-[#566e8f]/60 bg-[#142030]/85 text-[#dbe6f4] hover:border-[#e5ba61] hover:text-[#f7d88a]'
          }`}
        >
          <Smartphone className="h-4 w-4" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            onPause();
            e.currentTarget.blur();
          }}
          aria-label="Pause game"
          title="Pause [Esc]"
          className="flex h-10 w-10 cursor-pointer items-center justify-center border border-[#566e8f]/60 bg-[#142030]/85 text-[#dbe6f4] transition-colors hover:border-[#e5ba61] hover:text-[#f7d88a]"
        >
          <Pause className="h-4 w-4" />
        </button>
      </div>

      {/* Chamber Title Fade-In Banner */}
      {hud.phase === 'playing' && (
        <div
          key={`chamber-${hud.chamberBannerKey}`}
          className="animate-chamber-banner pointer-events-none fixed top-24 left-1/2 flex -translate-x-1/2 flex-col items-center text-center"
        >
          <span
            className="font-display text-2xl font-semibold tracking-wider text-[#f3e6c6] sm:text-3xl"
            style={{ textShadow: '0 2px 16px rgba(0,0,0,0.85)' }}
          >
            {hud.chamberName}
          </span>
          <span
            className="mt-1 text-xs tracking-wide text-[#c8d6e8]"
            style={{ textShadow: '0 1px 10px rgba(0,0,0,0.9)' }}
          >
            {hud.chamberSubtitle}
          </span>
        </div>
      )}

      {/* Minimal Center Crosshair */}
      {hud.phase === 'playing' && (
        <div className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            <circle
              cx="12"
              cy="12"
              r="2.2"
              fill={isPast ? '#f5c156' : '#68def0'}
              fillOpacity="0.9"
            />
            <circle
              cx="12"
              cy="12"
              r="7.5"
              fill="none"
              stroke={isPast ? 'rgba(245,193,86,0.45)' : 'rgba(104,222,240,0.45)'}
              strokeWidth="1"
            />
          </svg>
        </div>
      )}

      {/* Blocked in Other Timeline Warning */}
      {hud.blockedWarningKey > 0 && (
        <div
          key={`blocked-${hud.blockedWarningKey}`}
          className="animate-blocked-shake pointer-events-none fixed top-[58%] left-1/2 -translate-x-1/2 border border-[#e36b5b]/80 bg-[#2d1619]/92 px-4 py-2 text-xs font-semibold tracking-wider text-[#ffd3cc] uppercase"
          role="status"
          aria-live="polite"
        >
          Blocked in other timeline
        </div>
      )}

      {/* Subtle Lore Echo Inscription when near a glowing mural */}
      {hud.activeEcho && hud.phase === 'playing' && (
        <div
          className="pointer-events-none fixed bottom-20 left-1/2 w-[min(90vw,540px)] -translate-x-1/2 border px-5 py-3.5 text-center sm:bottom-12"
          style={{
            backgroundColor: isPast ? 'rgba(42, 30, 14, 0.9)' : 'rgba(15, 25, 39, 0.9)',
            borderColor: isPast ? 'rgba(235, 185, 86, 0.55)' : 'rgba(76, 210, 232, 0.5)',
          }}
        >
          <div
            className="font-display text-sm font-semibold tracking-wide"
            style={{ color: isPast ? '#f7d88a' : '#80e5f5' }}
          >
            {hud.activeEcho.title}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#e6edf6] sm:text-sm">
            “{hud.activeEcho.text}”
          </p>
        </div>
      )}

      {/* Optional button to reopen Time Anchor decision if player backed out */}
      {hud.phase === 'playing' && hud.nearAnchor && (
        <div className="pointer-events-auto fixed bottom-28 left-1/2 -translate-x-1/2">
          <button
            type="button"
            onClick={onReopenAnchor}
            className="cursor-pointer whitespace-nowrap border border-[#e5ba61] bg-[#2a1f10]/92 px-5 py-2.5 text-xs font-semibold tracking-widest text-[#fae2a5] uppercase transition-colors hover:bg-[#e5ba61] hover:text-[#161b24]"
          >
            Touch Time Anchor
          </button>
        </div>
      )}

      {/* Quiet bottom-left desktop key hint when touch controls are hidden */}
      {hud.phase === 'playing' && !hud.showTouchControls && (
        <div
          className="pointer-events-none fixed bottom-4 left-5 hidden bg-[#0d1522]/72 px-3 py-1.5 text-[11px] tracking-wide text-[#dce7f5] sm:block"
        >
          WASD Move · Space Jump · E / Right-Click Shift · Echoes{' '}
          <span className="tabular-nums text-[#f5d27e]">
            {hud.stats.echoesFound}/{hud.stats.totalEchoes}
          </span>
        </div>
      )}
    </div>
  );
};
