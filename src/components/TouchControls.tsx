import React, { useRef, useState } from 'react';
import type { Timeline } from '../game/types';

interface TouchControlsProps {
  timeline: Timeline;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onJump: (down: boolean) => void;
  onShift: () => void;
}

const JOYSTICK_RADIUS = 46;

export const TouchControls: React.FC<TouchControlsProps> = ({
  timeline,
  onMove,
  onLook,
  onJump,
  onShift,
}) => {
  const isPast = timeline === 'past';
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    joyPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (clientX: number, clientY: number) => {
    const dx = clientX - joyOrigin.current.x;
    const dy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, JOYSTICK_RADIUS);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;
    setKnobOffset({ x: ox, y: oy });
    onMove(ox / JOYSTICK_RADIUS, -oy / JOYSTICK_RADIUS);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    e.stopPropagation();
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    onLook(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    e.stopPropagation();
    lookPointerId.current = null;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-15">
      {/* Right half touch-drag surface for smooth camera look */}
      <div
        className="pointer-events-auto fixed top-16 right-0 bottom-0 left-1/2 touch-none"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        aria-label="Camera look area"
      />

      {/* Bottom-Left: Virtual Thumb Joystick */}
      <div
        className="pointer-events-auto fixed bottom-6 left-6 flex h-32 w-32 touch-none items-center justify-center rounded-full border-2"
        style={{
          backgroundColor: 'rgba(14, 24, 38, 0.42)',
          borderColor: isPast ? 'rgba(245, 193, 86, 0.45)' : 'rgba(104, 222, 240, 0.42)',
        }}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        aria-label="Movement joystick"
      >
        <div
          className="h-12 w-12 rounded-full border transition-transform duration-75"
          style={{
            backgroundColor: isPast ? 'rgba(245, 193, 86, 0.65)' : 'rgba(104, 222, 240, 0.62)',
            borderColor: isPast ? '#ffe6a3' : '#ccf6ff',
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Bottom-Right: Ergonomic Jump & Time Shift Action Buttons */}
      <div className="pointer-events-auto fixed right-6 bottom-7 flex items-end gap-3.5">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onShift();
          }}
          aria-label="Time Shift"
          className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-full border-2 text-[11px] font-bold tracking-wider uppercase active:scale-95"
          style={{
            backgroundColor: isPast ? 'rgba(66, 44, 14, 0.72)' : 'rgba(16, 40, 58, 0.72)',
            borderColor: isPast ? '#f5c156' : '#58dcf0',
            color: isPast ? '#fae3a5' : '#cff7ff',
          }}
        >
          <span>Time</span>
          <span>Shift</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onJump(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            onJump(false);
          }}
          onPointerCancel={(e) => {
            e.stopPropagation();
            onJump(false);
          }}
          onPointerLeave={() => onJump(false)}
          aria-label="Jump"
          className="flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border-2 border-[#c8d8eb]/75 bg-[#1a293d]/68 text-xs font-bold tracking-wider text-[#eef4fc] uppercase active:scale-95"
        >
          Jump
        </button>
      </div>
    </div>
  );
};
