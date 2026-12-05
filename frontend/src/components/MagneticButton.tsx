import React, { useRef } from "react";
import { useTheme } from "../context/ThemeContext";

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  strength?: number;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  className = "",
  strength = 0.22,
  disabled,
  onPointerMove,
  onPointerLeave,
  ...rest
}) => {
  const ref = useRef<HTMLButtonElement | null>(null);
  const { reducedMotion } = useTheme();

  const handleMove = (ev: React.PointerEvent<HTMLButtonElement>) => {
    if (!reducedMotion && !disabled && ref.current && ev.pointerType === "mouse") {
      const rect = ref.current.getBoundingClientRect();
      const dx = (ev.clientX - (rect.left + rect.width / 2)) * strength;
      const dy = (ev.clientY - (rect.top + rect.height / 2)) * strength;
      const clampedX = Math.max(-5, Math.min(5, dx));
      const clampedY = Math.max(-4, Math.min(4, dy));
      ref.current.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0)`;
    }
    onPointerMove?.(ev);
  };

  const handleLeave = (ev: React.PointerEvent<HTMLButtonElement>) => {
    if (ref.current) {
      ref.current.style.transform = "translate3d(0, 0, 0)";
    }
    onPointerLeave?.(ev);
  };

  return (
    <button
      ref={ref}
      disabled={disabled}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`mm-btn-primary inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};
