import { useEffect, useRef } from 'react';

// A soft orange glow that follows the cursor for a few seconds after the page opens, then fades out for good.
export default function CursorGlow({ active }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!active) return;
    const el = ref.current;
    if (!el || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let x = innerWidth / 2, y = innerHeight / 3, raf = 0;
    const draw = () => { el.style.transform = `translate3d(${x - 300}px, ${y - 300}px, 0)`; raf = 0; };
    const move = (e) => { x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(draw); };
    draw(); el.style.opacity = '1';
    addEventListener('pointermove', move, { passive: true });
    const t = setTimeout(() => { el.style.opacity = '0'; removeEventListener('pointermove', move); }, 6000);
    return () => { clearTimeout(t); removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, [active]);
  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none fixed left-0 top-0 z-0 h-[600px] w-[600px] rounded-full opacity-0"
      style={{ background: 'radial-gradient(closest-side, rgba(255,92,31,.28), rgba(255,92,31,0))', transition: 'opacity 1.5s ease', willChange: 'transform' }} />
  );
}
