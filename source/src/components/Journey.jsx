import { useScroll, useSpring, useTransform, m, useReducedMotion } from 'framer-motion';

// The "ride": a thin line down the left edge. The orange part grows and a glowing dot travels down as you scroll.
export default function Journey() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.4 });
  const p = reduce ? scrollYProgress : smooth;
  const top = useTransform(p, (v) => `calc(${(v * 100).toFixed(2)}% - ${(v * 12).toFixed(2)}px)`);
  return (
    <div aria-hidden="true" className="pointer-events-none fixed bottom-0 left-2 top-0 z-20 w-3 sm:left-6">
      <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-line" />
      <m.div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 origin-top bg-brand" style={{ scaleY: p }} />
      <m.div className="absolute left-0 h-3 w-3 rounded-full bg-brand shadow-[0_0_16px_4px_rgba(255,92,31,.65)]" style={{ top }} />
    </div>
  );
}
