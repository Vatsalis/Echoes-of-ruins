/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useRef, useState } from 'react';
import { Hud } from './components/Hud';
import { AnchorChoiceModal, EndingScreen, PauseModal } from './components/Modals';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { RuinsEngine } from './game/engine';
import { CHAMBERS, TOTAL_ECHOES } from './game/levels';
import type { HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  timeline: 'present',
  chamberIndex: 0,
  chamberNumeral: CHAMBERS[0].numeral,
  chamberName: CHAMBERS[0].name,
  chamberSubtitle: CHAMBERS[0].subtitle,
  chamberBannerKey: 0,
  activeEcho: null,
  blockedWarningKey: 0,
  shiftFlashKey: 0,
  shiftTargetTimeline: 'present',
  pointerLocked: false,
  isTouchDevice: false,
  showTouchControls: false,
  muted: false,
  nearAnchor: false,
  ending: null,
  stats: {
    elapsedSeconds: 0,
    shiftsCount: 0,
    echoesFound: 0,
    totalEchoes: TOTAL_ECHOES,
    fallsCount: 0,
  },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RuinsEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new RuinsEngine(el, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startGame();
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0e1726]">
      {/* Isolated WebGL canvas host */}
      <div
        ref={mountRef}
        data-testid="game-canvas-host"
        className="absolute inset-0 h-full w-full"
      />

      {hud.phase === 'title' && (
        <TitleScreen onStart={() => engineRef.current?.startGame()} />
      )}

      {hud.phase !== 'title' && hud.phase !== 'ending' && (
        <Hud
          hud={hud}
          onPause={() => engineRef.current?.pauseGame()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleTouch={() => engineRef.current?.toggleTouchControls()}
          onReopenAnchor={() => engineRef.current?.reopenAnchorChoice()}
        />
      )}

      {hud.phase === 'playing' && hud.showTouchControls && (
        <TouchControls
          timeline={hud.timeline}
          onMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onLook={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
          onJump={(down) => engineRef.current?.setTouchJump(down)}
          onShift={() => engineRef.current?.triggerShift()}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={() => engineRef.current?.restartChamber()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {hud.phase === 'choice' && (
        <AnchorChoiceModal
          onChoose={(ending) => engineRef.current?.chooseEnding(ending)}
          onCancel={() => {
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
          }}
        />
      )}

      {hud.phase === 'ending' && hud.ending && (
        <EndingScreen
          ending={hud.ending}
          hud={hud}
          onPlayAgain={() => engineRef.current?.startGame()}
        />
      )}

      {/* Creator watermark */}
      <div
        className="pointer-events-none fixed bottom-1.5 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap text-[11px] font-medium tracking-wider text-[#e8eef7]/70 sm:right-5 sm:bottom-4 sm:left-auto sm:translate-x-0"
        style={{ textShadow: '0 1px 6px rgba(0, 0, 0, 0.9)' }}
      >
        @Egoist_Real_11
      </div>
    </main>
  );
}
