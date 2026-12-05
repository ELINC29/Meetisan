/* ============================================================
   MEETISAN — Animation Engine v2 · Cinema Grade
   MEEKY'S TECH · 2026
   Zero dependencies · Vanilla JS
   ============================================================ */

'use strict';

/* ── Utilities ──────────────────────────────────────── */
const qs  = (sel, ctx = document) => ctx.querySelector(sel);
const qsa = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── Page Loader ──────────────────────────────────── */
function initLoader() {
  const loader  = qs('#page-loader');
  const paths   = qsa('.draw-path', loader);
  const fill    = qs('.loader-bar-fill', loader);
  if (!loader) return;

  document.body.classList.add('no-scroll');

  /* Draw paths */
  setTimeout(() => {
    paths.forEach(p => p.classList.add('drawn'));
  }, 100);

  /* Progress bar fake fill */
  let pct = 0;
  const tick = setInterval(() => {
    pct = Math.min(pct + Math.random() * 18, 95);
    if (fill) fill.style.width = pct + '%';
  }, 90);

  /* Dismiss */
  const dismiss = () => {
    clearInterval(tick);
    if (fill) fill.style.width = '100%';
    setTimeout(() => {
      loader.classList.add('loader-out');
      document.body.classList.remove('no-scroll');
      loader.addEventListener('transitionend', () => loader.remove(), { once: true });
    }, 200);
  };

  /* Minimum 1800ms, then wait for fonts */
  document.fonts.ready.then(() => {
    setTimeout(dismiss, reduced ? 0 : 1600);
  });
}

/* ── Custom Cursor (desktop only) ────────────────── */
function initCursor() {
  if (window.matchMedia('(pointer: coarse)').matches) return;
  const dot  = qs('#cursor-dot');
  const ring = qs('#cursor-ring');
  if (!dot || !ring) return;

  document.documentElement.classList.add('has-cursor');

  let mx = window.innerWidth / 2;
  let my = window.innerHeight / 2;
  let rx = mx, ry = my;

  const onMove = (e) => { mx = e.clientX; my = e.clientY; };
  document.addEventListener('mousemove', onMove, { passive: true });

  /* Lerp ring toward cursor */
  const rafLoop = () => {
    rx = lerp(rx, mx, 0.14);
    ry = lerp(ry, my, 0.14);
    dot.style.transform  = `translate(${mx}px,${my}px)`;
    ring.style.transform = `translate(${rx}px,${ry}px)`;
    requestAnimationFrame(rafLoop);
  };
  requestAnimationFrame(rafLoop);

  /* Hover states */
  document.addEventListener('mouseover', (e) => {
    const t = e.target.closest('a,button,[data-magnetic],[data-tilt]');
    ring.classList.toggle('ring-hover', !!t);
  });
}

/* ── Scroll Progress Bar ──────────────────────────── */
function initScrollProgress() {
  const bar = qs('#scroll-progress');
  if (!bar) return;
  const update = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  };
  window.addEventListener('scroll', update, { passive: true });
  update();
}

/* ── Navbar ───────────────────────────────────────── */
function initNavbar() {
  const nav = qs('#navbar');
  const burger = qs('#hamburger');
  const menu = qs('#mobile-menu');
  const overlay = qs('.mobile-menu-overlay');
  if (!nav) return;

  /* Scroll state */
  const setScrolled = () => nav.classList.toggle('scrolled', scrollY > 40);
  window.addEventListener('scroll', setScrolled, { passive: true });
  setScrolled();

  /* Hamburger */
  if (burger && menu) {
    const toggle = (open) => {
      burger.classList.toggle('open', open);
      menu.classList.toggle('open', open);
      overlay?.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('no-scroll', open);
    };

    burger.addEventListener('click', () => toggle(!burger.classList.contains('open')));
    overlay?.addEventListener('click', () => toggle(false));
    qsa('.mob-link', menu).forEach(l => l.addEventListener('click', () => toggle(false)));
  }

  /* Active link on scroll */
  const links = qsa('.nav-link[href^="#"]');
  const sections = links.map(l => qs(l.getAttribute('href'))).filter(Boolean);

  const setActive = () => {
    let active = sections[0];
    for (const s of sections) {
      if (s.getBoundingClientRect().top <= 100) active = s;
    }
    links.forEach(l => l.classList.toggle('active', l.getAttribute('href') === '#' + active?.id));
  };

  window.addEventListener('scroll', setActive, { passive: true });
  setActive();

  /* Smooth scroll on nav links */
  links.forEach(l => {
    l.addEventListener('click', (e) => {
      e.preventDefault();
      qs(l.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth' });
    });
  });
}

/* ── Scroll Reveal (IntersectionObserver) ─────────── */
function initReveal() {
  if (reduced) {
    qsa('[data-reveal],[data-stagger],[data-split]').forEach(el => {
      el.classList.add('revealed');
    });
    return;
  }

  const opts = { rootMargin: '0px 0px -80px 0px', threshold: 0.08 };
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('revealed');
        io.unobserve(e.target);
      }
    });
  }, opts);

  qsa('[data-reveal],[data-stagger],[data-split]').forEach(el => io.observe(el));
}

/* ── Split Text ───────────────────────────────────── */
function initSplitText() {
  qsa('[data-split]').forEach(el => {
    /* Skip if already processed */
    if (el.querySelector('.st-char')) return;
    const text = el.textContent.trim();
    el.innerHTML = text
      .split('')
      .map((ch, i) =>
        ch === ' '
          ? '<span class="st-space">&nbsp;</span>'
          : `<span class="st-char" style="--i:${i}" aria-hidden="true">${ch}</span>`
      )
      .join('');
    el.setAttribute('aria-label', text);
  });
}

/* ── Number Counters ──────────────────────────────── */
function initCounters() {
  const easeOutQuart = t => 1 - Math.pow(1 - t, 4);
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      const target = parseFloat(el.dataset.target || el.textContent.replace(/[^0-9.]/g, ''));
      const suffix = el.dataset.suffix || (el.textContent.includes('+') ? '+' : '') || (el.textContent.includes('%') ? '%' : '');
      const decimals = String(target).includes('.') ? 1 : 0;
      const dur = 1800;
      let start = null;

      const step = (ts) => {
        if (!start) start = ts;
        const p = Math.min((ts - start) / dur, 1);
        const v = target * easeOutQuart(p);
        el.textContent = v.toFixed(decimals) + suffix;
        if (p < 1) requestAnimationFrame(step);
        else {
          el.textContent = target.toFixed(decimals) + suffix;
          el.classList.add('counted');
          setTimeout(() => el.classList.remove('counted'), 400);
        }
      };
      requestAnimationFrame(step);
      io.unobserve(el);
    });
  }, { threshold: 0.4 });

  qsa('[data-count]').forEach(el => io.observe(el));
}

/* ── Marquee Duplication ──────────────────────────── */
function initMarquee() {
  qsa('.marquee-track').forEach(track => {
    if (track.dataset.duped) return;
    track.innerHTML += track.innerHTML;
    track.dataset.duped = '1';
  });
}

/* ── 3D Tilt Cards ────────────────────────────────── */
function initTilt() {
  if (reduced || window.matchMedia('(pointer: coarse)').matches) return;

  qsa('[data-tilt]').forEach(card => {
    const strength = parseFloat(card.dataset.tilt || 10);

    card.addEventListener('mousemove', (e) => {
      const r = card.getBoundingClientRect();
      const cx = r.left + r.width  / 2;
      const cy = r.top  + r.height / 2;
      const dx = (e.clientX - cx) / (r.width  / 2);
      const dy = (e.clientY - cy) / (r.height / 2);
      card.style.transform = `perspective(900px) rotateY(${dx * strength}deg) rotateX(${-dy * strength}deg) scale(1.02)`;
    });

    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
    });
  });
}

/* ── Magnetic Buttons ─────────────────────────────── */
function initMagnetic() {
  if (reduced || window.matchMedia('(pointer: coarse)').matches) return;

  qsa('[data-magnetic]').forEach(btn => {
    const strength = parseFloat(btn.dataset.magnetic || 0.4);

    btn.addEventListener('mousemove', (e) => {
      const r = btn.getBoundingClientRect();
      const cx = r.left + r.width  / 2;
      const cy = r.top  + r.height / 2;
      const dx = (e.clientX - cx) * strength;
      const dy = (e.clientY - cy) * strength;
      btn.style.transform = `translate(${dx}px,${dy}px)`;
    });

    btn.addEventListener('mouseleave', () => {
      btn.style.transform = '';
      btn.style.transition = 'transform 400ms cubic-bezier(0.19,1,0.22,1)';
      setTimeout(() => btn.style.transition = '', 400);
    });
  });
}

/* ── Ripple Effect ────────────────────────────────── */
function initRipple() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn');
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2;
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.style.cssText = `
      width:${size}px;height:${size}px;
      left:${e.clientX - r.left - size/2}px;
      top:${e.clientY - r.top  - size/2}px;
    `;
    btn.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
  });
}

/* ── Parallax (RAF loop) ──────────────────────────── */
function initParallax() {
  if (reduced) return;
  const els = qsa('[data-parallax]');
  if (!els.length) return;

  let raf;
  const update = () => {
    els.forEach(el => {
      const speed = parseFloat(el.dataset.parallax || 0.3);
      const r = el.getBoundingClientRect();
      const center = window.innerHeight / 2;
      const offset = (r.top + r.height / 2 - center) * speed;
      el.style.transform = `translateY(${offset}px)`;
    });
    raf = requestAnimationFrame(update);
  };

  const io = new IntersectionObserver((entries) => {
    const visible = entries.some(e => e.isIntersecting);
    if (visible) { if (!raf) raf = requestAnimationFrame(update); }
    else          { if (raf)  { cancelAnimationFrame(raf); raf = null; } }
  });

  els.forEach(el => io.observe(el));
}

/* ── Hero Particles ───────────────────────────────── */
function initParticles() {
  if (reduced) return;
  const wrap = qs('.hero-particles');
  if (!wrap) return;

  const count = 18;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'particle';
    p.style.cssText = `
      left: ${Math.random() * 100}%;
      --dur:  ${5 + Math.random() * 7}s;
      --delay:${Math.random() * 10}s;
      --tx:   ${(Math.random() - 0.5) * 60}px;
    `;
    wrap.appendChild(p);
  }
}

/* ── SVG Hero Emblem (simple draw) ───────────────── */
function initHeroEmblem() {
  const paths = qsa('#hero-emblem-svg .draw-path');
  if (!paths.length) return;
  setTimeout(() => {
    paths.forEach(p => p.classList.add('drawn'));
  }, 1700);
}

/* ── FAQ Accordion ────────────────────────────────── */
function initFAQ() {
  qsa('.faq-item').forEach(item => {
    const btn = qs('.faq-question', item);
    if (!btn) return;

    btn.addEventListener('click', () => {
      const open = item.classList.contains('open');
      /* Close all */
      qsa('.faq-item.open').forEach(o => {
        o.classList.remove('open');
        qs('.faq-question', o)?.setAttribute('aria-expanded', 'false');
      });
      /* Toggle clicked */
      if (!open) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });
}

/* ── Smooth Scroll for all #hash links ────────────── */
function initSmoothScroll() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const target = qs(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

/* ── Stagger children index ───────────────────────── */
function assignStaggerIndex() {
  qsa('[data-stagger]').forEach(parent => {
    [...parent.children].forEach((child, i) => {
      child.style.setProperty('--i', String(i));
    });
  });
}

/* ── Init ─────────────────────────────────────────── */
function init() {
  initLoader();
  initCursor();
  initScrollProgress();
  initNavbar();
  initSplitText();
  assignStaggerIndex();
  initReveal();
  initCounters();
  initMarquee();
  initTilt();
  initMagnetic();
  initRipple();
  initParallax();
  initParticles();
  initHeroEmblem();
  initFAQ();
  initSmoothScroll();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
