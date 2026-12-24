import { useEffect } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { money } from '../lib/format';

/** Counts from the old amount to the new one when it changes. */
export default function Amount({ value }) {
  const still = useReducedMotion();
  const n = useMotionValue(value);
  const text = useTransform(n, money);
  useEffect(() => {
    if (still) { n.set(value); return undefined; }
    const run = animate(n, value, { duration: 0.9, ease: [0.2, 0.8, 0.2, 1] });
    return () => run.stop();
  }, [value, still, n]);
  return <motion.span>{text}</motion.span>;
}
