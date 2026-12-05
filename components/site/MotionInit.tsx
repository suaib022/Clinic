'use client';

import { useEffect } from 'react';

// Selectors that fade/slide in once as they enter the viewport.
const REVEAL = '.md-head, .md-about > *, .md-feature, .md-svc, .md-screen, .md-doc, .md-step, .md-value, .md-quote, .md-faq > *, .md-scope > *, .md-cta-inner, .md-story > *, .md-lead, .md-detail > *, .md-numbers-grid > div:first-child';
const COUNT = '.md-stats strong, .md-stats-row strong';

export default function MotionInit() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

    document.querySelectorAll<HTMLElement>(REVEAL).forEach((el) => {
      // Stagger siblings that sit in the same grid/row.
      const i = Array.prototype.indexOf.call(el.parentElement?.children ?? [], el);
      el.style.setProperty('--md-d', `${Math.min(i, 5) * 70}ms`);
      el.classList.add('md-rv');
      io.observe(el);
    });

    const counter = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        counter.unobserve(el);
        const m = (el.dataset.final ?? '').match(/^(\d[\d,]*)(\+|%)?$/);
        if (!m) continue;
        const end = Number(m[1].replace(/,/g, ''));
        const start = performance.now();
        const dur = 1600;
        const tick = (t: number) => {
          const p = Math.min((t - start) / dur, 1);
          const v = Math.round(end * (1 - Math.pow(1 - p, 4))); // easeOutQuart
          el.textContent = v.toLocaleString('en-US') + (m[2] ?? '');
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
    }, { threshold: 0.6 });

    document.querySelectorAll<HTMLElement>(COUNT).forEach((el) => {
      el.dataset.final ??= (el.textContent ?? '').trim(); // ??= survives the dev double-mount
      if (/^(\d[\d,]*)(\+|%)?$/.test(el.dataset.final)) el.textContent = '0' + (el.dataset.final.match(/(\+|%)$/)?.[0] ?? '');
      counter.observe(el);
    });

    return () => { io.disconnect(); counter.disconnect(); };
  }, []);

  return null;
}
