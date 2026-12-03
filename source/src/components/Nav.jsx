import { useEffect, useState } from 'react';

const links = [['work', 'Work'], ['experience', 'Experience'], ['skills', 'Skills'], ['about', 'About'], ['contact', 'Contact']];

export default function Nav() {
  const [current, setCurrent] = useState('');
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setCurrent(e.target.id); }), { rootMargin: '-45% 0px -50% 0px' });
    links.forEach(([id]) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-line bg-ink/90 backdrop-blur">
      <nav aria-label="Main" className="mx-auto flex h-14 max-w-6xl items-center justify-between pl-9 pr-4 sm:pl-14 sm:pr-8">
        <a href="#top" className="display text-2xl text-brand" aria-label="Back to top">HT</a>
        <ul className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider sm:gap-7 sm:text-sm">
          {links.map(([id, label]) => (
            <li key={id}><a href={'#' + id} aria-current={current === id ? 'true' : undefined}
              className="py-2 text-white/75 transition-colors hover:text-brand aria-[current=true]:text-brand">{label}</a></li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
