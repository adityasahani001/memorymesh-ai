import React, { useEffect, useRef, useState } from "react";
import { useTheme } from "../context/ThemeContext";

export const AnimatedNumber: React.FC<{ value: number; durationMs?: number }> = ({
  value,
  durationMs = 450,
}) => {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  const { reducedMotion } = useTheme();

  useEffect(() => {
    if (reducedMotion || prevRef.current === value) {
      prevRef.current = value;
      setDisplay(value);
      return;
    }
    const start = prevRef.current;
    const diff = value - start;
    const startTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTs) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + diff * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        prevRef.current = value;
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, durationMs, reducedMotion]);

  return <>{display.toLocaleString()}</>;
};
