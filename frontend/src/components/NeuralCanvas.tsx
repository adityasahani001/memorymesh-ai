import React, { useEffect, useRef } from "react";
import { useTheme } from "../context/ThemeContext";

interface NeuralCanvasProps {
  density?: number;
  className?: string;
}

interface NodeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  violet: boolean;
}

export const NeuralCanvas: React.FC<NeuralCanvasProps> = ({
  density = 28,
  className = "",
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme, reducedMotion } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let lastDraw = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      width = parent ? parent.clientWidth : window.innerWidth;
      height = parent ? parent.clientHeight : window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const nodes: NodeParticle[] = Array.from({ length: density }, (_, idx) => ({
      x: Math.random() * (width || 800),
      y: Math.random() * (height || 600),
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: 1.6 + (idx % 3) * 0.6,
      violet: idx % 3 === 0,
    }));

    const drawFrame = (ts: number) => {
      // Cap around 30fps for low CPU overhead
      if (ts - lastDraw >= 32) {
        lastDraw = ts;
        ctx.clearRect(0, 0, width, height);

        const cyanRGB = theme === "dark" ? "34, 211, 238" : "8, 145, 178";
        const violetRGB = theme === "dark" ? "139, 92, 246" : "124, 58, 237";
        const maxDist = 145;

        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i];
          if (!reducedMotion && !document.hidden) {
            a.x += a.vx;
            a.y += a.vy;
            if (a.x < 0 || a.x > width) a.vx *= -1;
            if (a.y < 0 || a.y > height) a.vy *= -1;
          }

          for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const dist = Math.hypot(dx, dy);
            if (dist < maxDist) {
              const alpha = (1 - dist / maxDist) * (theme === "dark" ? 0.24 : 0.14);
              ctx.strokeStyle = `rgba(${a.violet || b.violet ? violetRGB : cyanRGB}, ${alpha.toFixed(3)})`;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }

          ctx.fillStyle = `rgba(${a.violet ? violetRGB : cyanRGB}, ${theme === "dark" ? 0.65 : 0.45})`;
          ctx.beginPath();
          ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    if (reducedMotion) {
      drawFrame(100);
    } else {
      rafId = window.requestAnimationFrame(drawFrame);
    }

    return () => {
      window.removeEventListener("resize", resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [density, theme, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
};
