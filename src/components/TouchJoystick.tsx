import React, { useCallback, useRef, useState } from 'react';

export interface JoystickVector {
  x: number;
  y: number;
  active: boolean;
  magnitude: number;
}

interface TouchJoystickProps {
  onChange: (vec: JoystickVector) => void;
  size?: number;
}

/**
 * Smooth 360-degree analog touch joystick for mobile & tablet play.
 * Uses Pointer Capture so dragging smoothly beyond the outer ring still tracks direction.
 */
export const TouchJoystick: React.FC<TouchJoystickProps> = ({
  onChange,
  size = 136,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [active, setActive] = useState(false);
  const [sprinting, setSprinting] = useState(false);

  const maxRadius = size * 0.34;
  const knobSize = Math.round(size * 0.42);

  const updateFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const rawDx = clientX - centerX;
      const rawDy = clientY - centerY;
      const dist = Math.hypot(rawDx, rawDy);
      const clampedDist = Math.min(dist, maxRadius);
      const angle = Math.atan2(rawDy, rawDx);

      const clampedX = dist > 0.001 ? Math.cos(angle) * clampedDist : 0;
      const clampedY = dist > 0.001 ? Math.sin(angle) * clampedDist : 0;

      const normMag = clampedDist / maxRadius;
      const normX = clampedX / maxRadius;
      const normY = clampedY / maxRadius;

      setKnobOffset({ x: clampedX, y: clampedY });
      setSprinting(normMag >= 0.8);

      onChange({
        x: normX,
        y: normY,
        active: true,
        magnitude: normMag,
      });
    },
    [maxRadius, onChange]
  );

  const resetStick = useCallback(() => {
    pointerIdRef.current = null;
    setActive(false);
    setSprinting(false);
    setKnobOffset({ x: 0, y: 0 });
    onChange({ x: 0, y: 0, active: false, magnitude: 0 });
  }, [onChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture is unsupported
    }
    setActive(true);
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    resetStick();
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Joystick táctil de movimiento"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onLostPointerCapture={resetStick}
      style={{ width: size, height: size }}
      className={`relative rounded-full touch-none select-none flex items-center justify-center transition-colors ${
        sprinting
          ? 'bg-[#121924]/75 border-2 border-amber-400/85 shadow-[0_0_24px_rgba(245,158,11,0.35)]'
          : active
          ? 'bg-[#121924]/75 border-2 border-sky-400/75 shadow-[0_0_20px_rgba(56,189,248,0.28)]'
          : 'bg-[#121924]/60 border-2 border-slate-400/35 shadow-xl'
      } backdrop-blur-xs`}
    >
      {/* Subtle inner guide ring (no arrows) */}
      <div
        className="rounded-full border border-dashed border-slate-400/25 pointer-events-none"
        style={{
          width: Math.round(size * 0.62),
          height: Math.round(size * 0.62),
        }}
      />

      {/* Sprint status badge on outer rim when pushed fully */}
      {sprinting && (
        <span className="absolute -top-5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-amber-500/90 text-[10px] font-bold tracking-wide text-slate-950 uppercase pointer-events-none whitespace-nowrap">
          Corriendo
        </span>
      )}

      {/* Draggable tactile thumb knob */}
      <div
        style={{
          width: knobSize,
          height: knobSize,
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className={`absolute rounded-full pointer-events-none flex items-center justify-center transition-shadow ${
          sprinting
            ? 'bg-gradient-to-br from-amber-300 to-amber-500 border-2 border-white shadow-[0_0_16px_rgba(251,191,36,0.75)]'
            : active
            ? 'bg-gradient-to-br from-sky-300 to-sky-500 border-2 border-white/95 shadow-[0_0_14px_rgba(56,189,248,0.7)]'
            : 'bg-gradient-to-br from-slate-200/90 to-slate-400/85 border-2 border-white/70 shadow-lg'
        }`}
      >
        <div className="w-3.5 h-3.5 rounded-full bg-white/45" />
      </div>
    </div>
  );
};
