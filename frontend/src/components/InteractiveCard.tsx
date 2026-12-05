import React, { useRef } from "react";
import { useTheme } from "../context/ThemeContext";

interface InteractiveCardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  children: React.ReactNode;
}

export const InteractiveCard: React.FC<InteractiveCardProps> = ({
  interactive = true,
  className = "",
  children,
  onPointerMove,
  ...rest
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const { reducedMotion } = useTheme();

  const handlePointerMove = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (!reducedMotion && interactive && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      ref.current.style.setProperty("--card-x", `${ev.clientX - rect.left}px`);
      ref.current.style.setProperty("--card-y", `${ev.clientY - rect.top}px`);
    }
    onPointerMove?.(ev);
  };

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      className={`mm-card ${interactive ? "mm-card-interactive" : ""} rounded-[10px] ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};
