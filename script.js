// Small vanilla JS file. Three jobs: reveal on scroll, highlight side numbers, show optional photo.
(function () {
  'use strict';
  document.documentElement.classList.add('js'); // lets CSS hide .reveal items only when JS runs

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1) Fade-in on scroll: add class "in" when an element becomes visible
  var revealEls = document.querySelectorAll('.reveal');
  revealEls.forEach(function (el, i) {
    el.style.setProperty('--delay', (i % 6) * 0.08 + 's'); // small stagger
  });
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  // 2) Side indicator: mark the number of the section currently in the middle of the screen
  var links = document.querySelectorAll('.side a');
  var sections = document.querySelectorAll('[data-section]');
  if ('IntersectionObserver' in window) {
    var so = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) {
          a.classList.toggle('is-active', a.dataset.target === e.target.id);
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (s) { so.observe(s); });
  }

  // 3) Optional photo: if assets/photo.png exists, show it instead of the HT monogram
  var photo = document.getElementById('photo');
  var monogram = document.getElementById('monogram');
  var probe = new Image();
  probe.onload = function () {
    photo.src = probe.src;
    photo.hidden = false;
    monogram.style.display = 'none';
  };
  probe.src = 'assets/photo.png'; // a missing file just triggers onerror, which we ignore
})();
