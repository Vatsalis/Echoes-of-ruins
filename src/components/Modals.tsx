import React from 'react';
import type { EndingType, HudSnapshot } from '../game/types';

function formatTime(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = Math.floor(totalSec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRestart,
  onTitle,
}) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090f18]/78 p-6">
    <div className="w-full max-w-sm border border-[#c99b49]/55 bg-[#141f30] p-7 text-center shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
      <h2 className="font-display text-2xl font-semibold tracking-wider text-[#f3e6c6]">
        Paused
      </h2>
      <p className="mt-1 text-xs tracking-wide text-[#9db2cc]">
        Chamber {hud.chamberNumeral} · {hud.chamberName}
      </p>

      <div className="mt-6 flex flex-col gap-3">
        <button
          type="button"
          onClick={onResume}
          className="cursor-pointer border border-[#e5ba61] bg-[#c99b49] px-5 py-2.5 text-sm font-semibold tracking-wider text-[#111824] uppercase transition-colors hover:bg-[#e5ba61]"
        >
          Resume
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="cursor-pointer border border-[#5a7394] bg-[#1d2b40] px-5 py-2.5 text-sm font-semibold tracking-wider text-[#e2ecf8] uppercase transition-colors hover:border-[#68def0]"
        >
          Restart Chamber
        </button>
        <button
          type="button"
          onClick={onTitle}
          className="cursor-pointer border border-[#3e526e] bg-transparent px-5 py-2 text-xs font-semibold tracking-wider text-[#a9bbd4] uppercase transition-colors hover:text-[#eef4fc]"
        >
          Return to Title
        </button>
      </div>
    </div>
  </div>
);

interface AnchorChoiceModalProps {
  onChoose: (ending: EndingType) => void;
  onCancel: () => void;
}

export const AnchorChoiceModal: React.FC<AnchorChoiceModalProps> = ({
  onChoose,
  onCancel,
}) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090e16]/76 p-6">
    <div className="w-full max-w-xl border border-[#e5ba61]/65 bg-[#152030] p-7 text-center shadow-[0_24px_60px_rgba(0,0,0,0.72)] sm:p-9">
      <div className="text-xs font-semibold tracking-widest text-[#e5ba61] uppercase">
        The Time Anchor
      </div>
      <h2 className="font-display mt-2 text-2xl font-semibold tracking-wide text-[#f7ecd2] sm:text-3xl">
        Two centuries tremble beneath your hand
      </h2>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#c6d5e8]">
        The Sundial Core holds the temple suspended between ruin and sunlight. Only one timeline can endure.
      </p>

      <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onChoose('shatter')}
          className="flex cursor-pointer flex-col items-center border border-[#58d2e8]/70 bg-[#142538] p-5 text-center transition-colors hover:border-[#80eeff] hover:bg-[#1a344f]"
        >
          <span className="font-display text-lg font-semibold text-[#8be8f8]">
            Shatter the Anchor
          </span>
          <span className="mt-2 text-xs leading-relaxed text-[#bdd0e4]">
            Collapse the Past forever to blast open the Present exit and escape alone.
          </span>
        </button>

        <button
          type="button"
          onClick={() => onChoose('stabilize')}
          className="flex cursor-pointer flex-col items-center border border-[#e5ba61]/75 bg-[#2d2211] p-5 text-center transition-colors hover:border-[#ffd985] hover:bg-[#3f2f16]"
        >
          <span className="font-display text-lg font-semibold text-[#f8d784]">
            Stabilize the Core
          </span>
          <span className="mt-2 text-xs leading-relaxed text-[#e8d6b2]">
            Release the trapped echoes and awaken a golden sunlit ascent to the surface.
          </span>
        </button>
      </div>

      <button
        type="button"
        onClick={onCancel}
        className="mt-6 cursor-pointer text-xs tracking-wider text-[#9db2cc] uppercase hover:text-[#eef4fc]"
      >
        Step Back
      </button>
    </div>
  </div>
);

interface EndingScreenProps {
  ending: EndingType;
  hud: HudSnapshot;
  onPlayAgain: () => void;
}

export const EndingScreen: React.FC<EndingScreenProps> = ({
  ending,
  hud,
  onPlayAgain,
}) => {
  const isStabilize = ending === 'stabilize';
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-6"
      style={{
        background: isStabilize
          ? 'radial-gradient(ellipse at center, rgba(66,46,14,0.82) 0%, rgba(16,12,8,0.94) 100%)'
          : 'radial-gradient(ellipse at center, rgba(16,32,52,0.84) 0%, rgba(8,12,18,0.95) 100%)',
      }}
    >
      <div
        className="w-full max-w-lg border p-8 text-center shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
        style={{
          backgroundColor: isStabilize ? '#241a0d' : '#121d2d',
          borderColor: isStabilize ? 'rgba(240,192,92,0.68)' : 'rgba(84,198,230,0.62)',
        }}
      >
        <div
          className="text-xs font-semibold tracking-widest uppercase"
          style={{ color: isStabilize ? '#f5c767' : '#68def0' }}
        >
          {isStabilize ? 'Ending II · Golden Ascent' : 'Ending I · Collapsed Dawn'}
        </div>
        <h2 className="font-display mt-2 text-3xl font-semibold tracking-wide text-[#f7eed8]">
          {isStabilize ? 'The Echoes Wake in Sunlight' : 'The Past Turns to Dust'}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#d3deec]">
          {isStabilize
            ? 'Warm rays pierce the sunken vault as the Chrono-Shard settles into peace. Ancient voices fade upward into open sky, guiding you up the restored stone stairs to freedom.'
            : 'With a deafening chime, the golden century shatters into blue embers. The shockwave blows open the landslide seal ahead—leaving you free beneath cold dawn light, carrying the last shard of silence.'}
        </p>

        {/* Mastery stats */}
        <div className="mt-6 grid grid-cols-3 gap-3 border-y border-white/12 py-4">
          <div>
            <div className="text-[11px] tracking-wider text-[#9db2cc] uppercase">Time</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-[#f5efe0]">
              {formatTime(hud.stats.elapsedSeconds)}
            </div>
          </div>
          <div>
            <div className="text-[11px] tracking-wider text-[#9db2cc] uppercase">Shifts</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-[#f5efe0]">
              {hud.stats.shiftsCount}
            </div>
          </div>
          <div>
            <div className="text-[11px] tracking-wider text-[#9db2cc] uppercase">Echoes</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-[#f5efe0]">
              {hud.stats.echoesFound}/{hud.stats.totalEchoes}
            </div>
          </div>
        </div>

        <button
          type="button"
          data-start="true"
          onClick={onPlayAgain}
          className="mt-7 cursor-pointer border px-9 py-3 text-sm font-semibold tracking-widest uppercase transition-colors"
          style={{
            borderColor: isStabilize ? '#f0c05a' : '#5ad8ee',
            backgroundColor: isStabilize ? '#c99b49' : '#1b5a73',
            color: isStabilize ? '#141008' : '#eefaff',
          }}
        >
          Play Again
        </button>

        <div
          className="mt-5 text-xs font-medium tracking-widest uppercase"
          style={{ color: isStabilize ? 'rgba(245, 210, 130, 0.78)' : 'rgba(155, 215, 238, 0.78)' }}
        >
          Made by Egoist Editz
        </div>
      </div>
    </div>
  );
};
