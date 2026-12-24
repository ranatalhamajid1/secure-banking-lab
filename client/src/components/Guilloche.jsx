import { useEffect, useRef } from 'react';
import { animate, useMotionValue, useReducedMotion } from 'motion/react';
import { drawGuilloche, patternFrom } from '../lib/guilloche';
import { useTheme } from '../context/ThemeContext';

/**
 * Draws only when something changes: on first view, on a new seed, on resize,
 * on a theme change, or while the parent moves `jolt`. Nothing loops at rest.
 */
export default function Guilloche({ seed, field = false, cx = 0.5, cy = 0.5, size = 0.48, jolt, phase, weight, engrave = true, className = '' }) {
  const canvasRef = useRef(null);
  const pattern = useRef(patternFrom(seed));
  const shownSeed = useRef(seed);
  const still = useReducedMotion();
  const { theme } = useTheme();
  const drawn = useMotionValue(engrave && !still ? 0 : 1);
  const bloom = useMotionValue(1);
  const paint = useRef(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(canvas);
    const inks = ['--engrave-1', '--engrave-2', '--engrave-3'].map((v) => css.getPropertyValue(v).trim());
    let frame = 0;

    const render = () => {
      frame = 0;
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawGuilloche(ctx, w, h, pattern.current, {
        drawn: drawn.get(), bloom: bloom.get(), jolt: jolt?.get() ?? 0, phase: phase?.get() ?? 0,
        cx, cy, size, field, inks, weight,
      });
    };
    const ask = () => { frame ||= requestAnimationFrame(render); };
    paint.current = ask;
    ask();

    const stops = [drawn, bloom, jolt, phase].filter(Boolean).map((v) => v.on('change', ask));
    const observer = new ResizeObserver(ask);
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      stops.forEach((stop) => stop());
      observer.disconnect();
    };
  }, [theme, cx, cy, size, field, weight, jolt, phase, drawn, bloom]);

  // Engrave once, when it first comes into view
  useEffect(() => {
    if (drawn.get() === 1) return undefined;
    if (still) { drawn.set(1); return undefined; }
    let run;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      run = animate(drawn, 1, { duration: 1.5, ease: [0.22, 0.7, 0.2, 1] });
    }, { threshold: 0.2 });
    seen.observe(canvasRef.current);
    return () => { seen.disconnect(); run?.stop(); };
  }, [drawn, still]);

  // A new seed folds the old pattern shut and opens the new one
  useEffect(() => {
    if (shownSeed.current === seed) return undefined;
    shownSeed.current = seed;
    const swap = () => { pattern.current = patternFrom(seed); paint.current(); };
    if (still) { swap(); return undefined; }
    let opening;
    const closing = animate(bloom, 0, { duration: 0.14, ease: 'easeIn' });
    closing.then(() => {
      swap();
      opening = animate(bloom, 1, { type: 'spring', stiffness: 170, damping: 15 });
    });
    return () => {
      closing.stop();
      opening?.stop();
      pattern.current = patternFrom(seed);
      bloom.set(1);
    };
  }, [seed, still, bloom]);

  return <canvas ref={canvasRef} className={`guilloche ${className}`} aria-hidden="true" />;
}
