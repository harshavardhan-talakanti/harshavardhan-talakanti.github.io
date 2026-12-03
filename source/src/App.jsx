import { useState } from 'react';
import { LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion';
import { config } from './config.js';
import { person, projects, experience, skills, education } from './data.js';
import Loader from './components/Loader.jsx';
import CursorGlow from './components/CursorGlow.jsx';
import Journey from './components/Journey.jsx';
import Nav from './components/Nav.jsx';
import Reveal from './components/Reveal.jsx';

/* __HAS_RESUME__ / __HAS_PHOTO__ are set at build time (vite.config.js) by checking the files exist. */
const hasResume = __HAS_RESUME__;
const hasPhoto = __HAS_PHOTO__;

function ResumeButton({ className = '' }) {
  return hasResume ? (
    <a href={'./' + config.resumeFile} download className={`btn border-2 border-white/80 text-white hover:-translate-y-0.5 hover:border-brand hover:text-brand ${className}`}>Download Resume</a>
  ) : (
    <span role="link" aria-disabled="true" title="The resume file has not been added yet" className={`btn cursor-not-allowed border-2 border-dashed border-white/35 text-white/60 ${className}`}>Resume coming soon</span>
  );
}

function Portrait() {
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative mx-auto aspect-[4/5] w-48 sm:w-72 lg:w-full">
      <div className="absolute -inset-3 rounded-[2rem] border border-brand/60" aria-hidden="true" />
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[1.6rem] bg-card">
        {hasPhoto && !failed ? (
          <img src={'./' + config.photoFile} alt={`Portrait of ${person.name}`} width="352" height="440" className="h-full w-full object-cover" onError={() => setFailed(true)} />
        ) : (
          <span role="img" aria-label="HT monogram" className="display text-[7.5rem] text-brand sm:text-[11rem]">HT</span>
        )}
      </div>
    </div>
  );
}

function Section({ id, eyebrow, title, children }) {
  return (
    <section id={id} aria-labelledby={id + '-title'} className="mx-auto max-w-6xl px-4 py-20 pl-10 sm:px-8 sm:pl-16 sm:py-28">
      <Reveal><p className="eyebrow">{eyebrow}</p>
        <h2 id={id + '-title'} className="display mt-3 text-[clamp(3.2rem,11vw,8rem)]">{title}</h2></Reveal>
      <div className="mt-10 sm:mt-14">{children}</div>
    </section>
  );
}

export default function App() {
  const reduce = useReducedMotion();
  const [ready, setReady] = useState(!!reduce);   // reduced motion: skip the loading counter
  return (
    <LazyMotion features={domAnimation} strict={false}>
      <a href="#work" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded focus:bg-brand focus:px-4 focus:py-2 focus:text-ink">Skip to content</a>
      {!reduce && !ready && <Loader onDone={() => setReady(true)} />}
      <CursorGlow active={ready && !reduce} />
      <Journey />
      <Nav />
      <main id="top" className="relative z-10">
        {/* HERO */}
        <section aria-label="Introduction" className="relative flex min-h-[100svh] items-center overflow-hidden pt-14">
          <p aria-hidden="true" className="display outline-text pointer-events-none absolute -left-[2vw] top-[10svh] select-none whitespace-nowrap text-[20.5vw] leading-none text-white/[0.14] sm:top-[6svh] sm:text-[24vw]">Portfolio</p>
          <div className="relative mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-14 pl-10 sm:px-8 sm:pl-16 lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
            <m.div initial={ready ? { opacity: 0, y: 30 } : false} animate={ready ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }} className="order-2 min-w-0 lg:order-1">
              <p className="eyebrow">Based in {person.location}</p>
              <h1 className="display mt-4 text-[clamp(3rem,12vw,4.6rem)] sm:text-[clamp(4.4rem,10vw,7rem)] lg:text-[clamp(4rem,5.8vw,6.6rem)]">Harshavardhan{' '}<br /><span className="text-brand">Talakanti</span></h1>
              <p className="display mt-5 text-[clamp(1.6rem,4.2vw,3rem)] text-white">{person.role}</p>
              <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/80 sm:text-xl">{person.line}</p>
              <div className="mt-8 flex flex-wrap gap-3 sm:gap-4">
                <a href="#work" className="btn bg-brand text-ink hover:-translate-y-0.5">View Work</a>
                <ResumeButton />
              </div>
            </m.div>
            <div className="order-1 lg:order-2"><Portrait /></div>
          </div>
        </section>

        {/* WORK */}
        <Section id="work" eyebrow="Work that ships" title="Selected work">
          <ol className="grid gap-5 lg:grid-cols-3">
            {projects.map((p, i) => (
              <Reveal as="li" key={p.no} delay={i * 0.08} className="group relative flex flex-col rounded-2xl border border-line bg-card p-6 transition-colors hover:border-brand sm:p-8">
                <span className="display outline-text text-8xl text-brand/90 sm:text-9xl" aria-hidden="true">{p.no}</span>
                <h3 className="display mt-2 text-4xl sm:text-5xl"><span className="sr-only">Project {p.no}: </span>{p.company}</h3>
                <p className="mt-2 text-lg font-semibold text-brand">{p.title}</p>
                <p className="mt-1 text-sm uppercase tracking-wider text-mute">{p.dates}</p>
                <ul className="mt-5 space-y-3 text-base leading-relaxed text-white/85">
                  {p.points.map((x) => (<li key={x} className="flex gap-3"><span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" /><span>{x}</span></li>))}
                </ul>
              </Reveal>
            ))}
          </ol>
        </Section>

        {/* EXPERIENCE */}
        <Section id="experience" eyebrow="Where I've worked" title="Experience">
          <ol className="relative border-l-2 border-line pl-6 sm:pl-10">
            {experience.map((e, i) => (
              <Reveal as="li" key={e.company} delay={i * 0.08} className="relative pb-12 last:pb-0">
                <span aria-hidden="true" className="absolute -left-[33px] top-3 h-4 w-4 rounded-full border-4 border-ink bg-brand sm:-left-[49px]" />
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand">{e.dates}</p>
                <h3 className="display mt-1 text-4xl sm:text-6xl">{e.company}</h3>
                <p className="mt-1 text-lg text-white/85 sm:text-xl">{e.role}</p>
                <p className="text-mute">{e.place}</p>
              </Reveal>
            ))}
          </ol>
        </Section>

        {/* SKILLS */}
        <Section id="skills" eyebrow="What I work with" title="Skills">
          <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2">
            {skills.map(([group, list], i) => (
              <Reveal key={group} delay={(i % 2) * 0.08}>
                <h3 className="display border-b border-line pb-3 text-2xl text-brand sm:text-3xl">{group}</h3>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {list.map((s) => (<li key={s} className="rounded-full border border-white/20 px-3.5 py-1.5 text-sm font-medium text-white/90 sm:text-base">{s}</li>))}
                </ul>
              </Reveal>
            ))}
          </div>
        </Section>

        {/* ABOUT + EDUCATION */}
        <Section id="about" eyebrow="About" title="About me">
          <Reveal><p className="max-w-3xl text-2xl font-medium leading-snug sm:text-4xl">
            <span className="text-brand">{person.role}.</span> {person.line}</p></Reveal>
          <h3 className="display mt-14 text-3xl text-brand sm:text-4xl">Education</h3>
          <ul className="mt-5 grid gap-5 md:grid-cols-2">
            {education.map((e, i) => (
              <Reveal as="li" key={e.degree} delay={i * 0.08} className="rounded-2xl border border-line bg-card p-6 sm:p-8">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand">{e.dates}</p>
                <p className="display mt-2 text-2xl sm:text-3xl">{e.degree}</p>
                <p className="mt-1 text-mute">{e.school}</p>
              </Reveal>
            ))}
          </ul>
        </Section>

        {/* CONTACT */}
        <section id="contact" aria-labelledby="contact-title" className="mx-auto max-w-6xl px-4 py-20 pl-10 sm:px-8 sm:pl-16 sm:py-28">
          <Reveal>
            <p className="eyebrow">Contact</p>
            <h2 id="contact-title" className="display mt-3 text-[clamp(3.2rem,12vw,9.5rem)]">Let's work <span className="text-brand">together</span></h2>
          </Reveal>
          <Reveal delay={0.1} className="mt-10">
            <dl className="divide-y divide-line border-y border-line text-lg sm:text-2xl">
              <div className="flex flex-col gap-1 py-5 sm:flex-row sm:items-center sm:gap-10"><dt className="w-32 text-sm font-semibold uppercase tracking-[0.18em] text-mute">Email</dt>
                <dd><a className="break-all underline decoration-brand decoration-2 underline-offset-4 hover:text-brand" href={`mailto:${config.email}`}>{config.email}</a></dd></div>
              <div className="flex flex-col gap-1 py-5 sm:flex-row sm:items-center sm:gap-10"><dt className="w-32 text-sm font-semibold uppercase tracking-[0.18em] text-mute">Phone</dt>
                <dd><a className="underline decoration-brand decoration-2 underline-offset-4 hover:text-brand" href={`tel:${config.phoneHref}`}>{config.phone}</a></dd></div>
              <div className="flex flex-col gap-1 py-5 sm:flex-row sm:items-center sm:gap-10"><dt className="w-32 text-sm font-semibold uppercase tracking-[0.18em] text-mute">LinkedIn</dt>
                <dd>{config.linkedin ? (<a className="break-all underline decoration-brand decoration-2 underline-offset-4 hover:text-brand" href={config.linkedin}>{config.linkedin}</a>) : (
                  <span className="rounded border border-dashed border-white/40 px-3 py-1 text-base text-white/70">[YOUR LINKEDIN URL] <span className="text-mute">— placeholder, not added yet</span></span>)}</dd></div>
              <div className="flex flex-col gap-1 py-5 sm:flex-row sm:items-center sm:gap-10"><dt className="w-32 text-sm font-semibold uppercase tracking-[0.18em] text-mute">GitHub</dt>
                <dd><a className="break-all underline decoration-brand decoration-2 underline-offset-4 hover:text-brand" href={config.github} rel="noopener">github.com/harshavardhan-talakanti</a></dd></div>
            </dl>
            <div className="mt-10"><ResumeButton /></div>
          </Reveal>
        </section>
      </main>
      <footer className="relative z-10 border-t border-line px-4 py-10 pl-10 text-center sm:pl-16">
        <p className="display text-3xl sm:text-5xl">Thank you <span className="text-brand">for visiting</span></p>
      </footer>
    </LazyMotion>
  );
}
