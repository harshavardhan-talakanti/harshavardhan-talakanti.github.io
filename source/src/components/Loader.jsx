import { useEffect, useState } from 'react';
import { m, AnimatePresence } from 'framer-motion';

// 0 -> 100 counter. It waits for the heading font so the first thing you see is not a font swap.
export default function Loader({ onDone }) {
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(true);
  useEffect(() => {
    let raf, start = performance.now(), fontsReady = false, finished = false;
    (document.fonts?.load('1em Anton') ?? Promise.resolve()).catch(() => {}).then(() => { fontsReady = true; });
    const DURATION = 1700;
    const tick = (now) => {
      let p = Math.min(1, (now - start) / DURATION);
      p = 1 - Math.pow(1 - p, 2.2);                       // ease-out
      let v = Math.round(p * 100);
      if (!fontsReady && v > 90) v = 90;                    // hold at 90 until the font is ready
      setN(v);
      if (v >= 100 && !finished) { finished = true; setTimeout(() => setOpen(false), 250); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <AnimatePresence onExitComplete={onDone}>
      {open && (
        <m.div key="loader" role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={n}
          className="fixed inset-0 z-[100] flex flex-col justify-between bg-ink p-6 sm:p-10"
          exit={{ opacity: 0, transition: { duration: 0.6 } }}>
          <p className="eyebrow">Harshavardhan Talakanti</p>
          <div className="flex items-end justify-between">
            <span className="display text-[34vw] sm:text-[24vw] leading-[0.8] text-white tabular-nums">{String(n).padStart(2, '0')}</span>
            <span className="display text-5xl sm:text-7xl text-brand pb-2">%</span>
          </div>
          <div className="h-1 w-full bg-line overflow-hidden rounded"><div className="h-full bg-brand" style={{ width: n + '%' }} /></div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
