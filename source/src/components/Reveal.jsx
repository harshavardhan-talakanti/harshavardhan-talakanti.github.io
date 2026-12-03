import { m, useReducedMotion } from 'framer-motion';

// Fades and lifts its children in when they scroll into view (no movement if the visitor prefers reduced motion).
export default function Reveal({ children, delay = 0, as = 'div', className = '' }) {
  const reduce = useReducedMotion();
  const Comp = m[as];
  return (
    <Comp className={className} initial={reduce ? false : { opacity: 0, y: 36 }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }} transition={{ duration: 0.7, delay, ease: [0.2, 0.7, 0.2, 1] }}>
      {children}
    </Comp>
  );
}
