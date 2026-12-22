// Donutly home page. No dependencies. The page is complete without this file.
(() => {
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  // Amounts are integers in minor units, as in the app.
  const symbol = root.dataset.symbol;
  const money = (minor) =>
    (minor < 0 ? '−' : '') + symbol +
    (Math.abs(minor) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // App Store link for the visitor's storefront. The HTML default is a working link.
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const store = { 'Asia/Taipei': 'tw', 'Asia/Hong_Kong': 'hk', 'Europe/London': 'gb' }[zone];
  if (store) $$('[data-store]').forEach((a) => { a.href = a.href.replace(/\/(gb|hk|tw)\//, `/${store}/`); });

  // One-time reveals
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }, { rootMargin: '0px 0px -12% 0px' });
  $$('.reveal, .close .ring').forEach((el) => seen.observe(el));

  /* A day with the ring: scroll position moves through four states. */
  const day = $('.day');
  const stage = $('.stage');
  const steps = $$('.steps li');
  const { allowance, tomorrow, spends } = JSON.parse(stage.dataset.day);
  const night = spends.at(-1);
  const small = spends.slice(0, -1).reduce((a, b) => a + b, 0);
  const lefts = [allowance, allowance - small, allowance - small - night, tomorrow];
  const el = { arc: $('.arc', stage), amount: $('.read b', stage), label: $('.lbl', stage), total: $('.tot', stage), pill: $('.pill', stage), log: $$('.log li', stage) };
  const words = stage.dataset;

  const mix = (f) => {
    const i = Math.min(Math.floor(f), 2);
    return lefts[i] + (lefts[i + 1] - lefts[i]) * (f - i);
  };
  const draw = (f) => {
    const nextDay = f > 2.5;
    const total = nextDay ? tomorrow : allowance;
    const left = Math.round(mix(f));
    const over = left < 0;
    const share = clamp(left / total, 0, 1);
    el.arc.style.strokeDasharray = `${share} 2`;
    el.arc.style.opacity = share > 0.002 ? 1 : 0;
    el.amount.textContent = money(left);
    el.label.textContent = over ? words.over : words.left;
    el.total.textContent = words.of.replace('{x}', money(total));
    el.pill.textContent = over ? words.overBy.replace('{x}', money(-left)) : words.ok;
    stage.classList.toggle('over', over);
    let sum = 0;
    spends.forEach((s, i) => { sum += s; el.log[i].classList.toggle('on', !nextDay && allowance - left >= sum - s * 0.4); });
  };
  const target = () => {
    const box = stage.getBoundingClientRect();
    const stacked = getComputedStyle($('.day-grid')).display === 'block';
    const line = stacked ? box.bottom + (innerHeight - box.bottom) / 2 : innerHeight / 2;
    const mids = steps.map((s) => { const r = s.getBoundingClientRect(); return r.top + r.height / 2; });
    if (line <= mids[0]) return 0;
    for (let i = 0; i < 3; i++) {
      if (line < mids[i + 1]) {
        // Hold each state around its own text, move in between.
        const t = clamp(((line - mids[i]) / (mids[i + 1] - mids[i]) - 0.25) / 0.5, 0, 1);
        return i + t * t * (3 - 2 * t);
      }
    }
    return 3;
  };

  /* One frame loop for everything tied to scroll. It stops when values settle. */
  const nav = $('.nav');
  const halo = $('.halo');
  const drift = $$('[data-drift]');
  const lines = $$('.w');
  let f = 0, spin = 0, last = 0, frame = 0;
  const near = (node) => { const r = node.getBoundingClientRect(); return r.bottom > -200 && r.top < innerHeight + 200 ? r : null; };

  const tick = (now) => {
    const calm = reduce.matches;
    const k = calm ? 1 : 1 - Math.exp(-Math.min(now - last || 16, 64) / 85);
    last = now;
    let moving = false;

    nav.classList.toggle('scrolled', scrollY > 24);

    if (near(day)) {
      const goal = calm ? Math.round(target()) : target();
      f = Math.abs(goal - f) < 0.0008 ? goal : f + (goal - f) * k;
      moving ||= f !== goal;
      draw(f);
      steps.forEach((s, i) => s.classList.toggle('on', i === Math.round(f)));
    }
    if (!calm) {
      if (near(halo)) {
        spin = Math.abs(scrollY - spin) < 0.4 ? scrollY : spin + (scrollY - spin) * k;
        moving ||= spin !== scrollY;
        halo.style.rotate = `${(spin * 0.045).toFixed(2)}deg`;
      }
      for (const d of drift) {
        const r = near(d.parentElement);
        if (r) d.style.translate = `0 ${((r.top + r.height / 2 - innerHeight / 2) * d.dataset.drift).toFixed(1)}px`;
      }
      if (lines.length && near(lines[0].parentElement)) {
        for (const w of lines) if (w.getBoundingClientRect().top < innerHeight * 0.72) w.classList.add('lit');
      }
    }
    if (moving) frame = requestAnimationFrame(tick); else { frame = 0; last = 0; }
  };
  const wake = () => { frame ||= requestAnimationFrame(tick); };
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', wake);
  reduce.addEventListener('change', () => {
    halo.style.rotate = '';
    drift.forEach((d) => { d.style.translate = ''; });
    wake();
  });
  f = Math.round(target());
  wake();

  /* Gallery arrows. Touch and trackpad use native scrolling. */
  const rail = $('.rail-x');
  const arrows = $('.arrows');
  const [prev, next] = $$('button', arrows);
  const sync = () => {
    const max = rail.scrollWidth - rail.clientWidth;
    arrows.hidden = max < 8;
    prev.disabled = rail.scrollLeft < 8;
    next.disabled = rail.scrollLeft > max - 8;
  };
  const go = (dir) => rail.scrollBy({ left: dir * ($('.card', rail).offsetWidth + 20), behavior: reduce.matches ? 'auto' : 'smooth' });
  prev.onclick = () => go(-1);
  next.onclick = () => go(1);
  rail.addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', sync);
  sync();

  /* Daily amount calculator. Rounds down, like the app. */
  const form = $('.calc form');
  const range = $('input[type=range]', form);
  const out = $('.answer output');
  const have = $('.have', form);
  const per = $('.per');
  const dots = $('.days');
  const max = Math.max(...$$('input[type=radio]', form).map((r) => +r.value));
  for (let i = 0; i < max; i++) dots.append(document.createElement('i'));
  let shown = 0, run = 0;
  const count = (to) => {
    cancelAnimationFrame(run);
    const from = shown, start = performance.now();
    if (reduce.matches || !from) { shown = to; out.textContent = money(to); return; }
    const step = (now) => {
      const t = clamp((now - start) / 300, 0, 1); // 300ms ease-out, the app's own timing
      shown = Math.round(from + (to - from) * (1 - (1 - t) ** 3));
      out.textContent = money(shown);
      if (t < 1) run = requestAnimationFrame(step);
    };
    run = requestAnimationFrame(step);
  };
  const calc = () => {
    const amount = +range.value;
    const days = +form.elements.cycle.value;
    const text = symbol + amount.toLocaleString('en-GB');
    have.textContent = text;
    range.setAttribute('aria-valuetext', text);
    range.style.setProperty('--fill', `${((amount - range.min) / (range.max - range.min)) * 100}%`);
    per.textContent = per.dataset.text.replace('{n}', days);
    [...dots.children].forEach((d, i) => {
      d.style.transitionDelay = i < days ? `${(i % 14) * 12}ms` : '0ms';
      d.classList.toggle('on', i < days);
    });
    count(Math.floor((amount * 100) / days));
  };
  form.addEventListener('input', calc);
  form.addEventListener('submit', (e) => e.preventDefault());
  calc();

  root.dataset.ready = '';
})();
