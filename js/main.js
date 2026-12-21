(() => {
  'use strict';

  /* ---------- hero: figures and lead text rotate together ---------- */
  function initCarousel() {
    const root = document.querySelector('[data-carousel]');
    if (!root) return;
    const figs = Array.from(root.querySelectorAll('.fig'));
    const tabs = Array.from(root.querySelectorAll('.fig-tab'));
    const leads = Array.from(document.querySelectorAll('.lead'));
    const duration = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--slide-ms'), 10) || 7000;
    let current = 0;
    let timer = null;
    let paused = false;

    const show = (index) => {
      const next = (index + figs.length) % figs.length;
      figs.forEach((fig, i) => {
        fig.classList.toggle('is-leaving', i === current && i !== next);
        fig.classList.toggle('is-active', i === next);
        fig.classList.remove('is-drawing');
      });
      // restart the draw-in animation on the incoming figure
      void figs[next].offsetWidth;
      figs[next].classList.add('is-drawing');

      leads.forEach((p, i) => p.classList.toggle('is-active', i === next));
      tabs.forEach((tab, i) => {
        const active = i === next;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
        // restart the progress bar
        if (active) { tab.classList.remove('is-active'); void tab.offsetWidth; tab.classList.add('is-active'); }
      });
      current = next;
    };

    const schedule = () => {
      clearTimeout(timer);
      if (paused) return;
      timer = setTimeout(() => { show(current + 1); schedule(); }, duration);
    };

    tabs.forEach((tab, i) => tab.addEventListener('click', () => { show(i); schedule(); }));

    const setPaused = (value) => {
      paused = value;
      root.classList.toggle('is-paused', value);
      if (value) clearTimeout(timer); else schedule();
    };
    // Rotation keeps running on hover; it only rests while the tab is in the background.
    document.addEventListener('visibilitychange', () => setPaused(document.hidden));

    show(0);
    schedule();
  }

  /* ---------- top bar ---------- */
  function initMenu() {
    const toggle = document.querySelector('.menu-toggle');
    const menu = document.getElementById('menu');
    if (!toggle || !menu) return;
    const setOpen = (open) => {
      menu.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    toggle.addEventListener('click', () => setOpen(!menu.classList.contains('is-open')));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });

    const links = Array.from(menu.querySelectorAll('a'));
    const sections = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === '#' + entry.target.id));
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    sections.forEach((s) => observer.observe(s));
  }

  /* ---------- publications: tabs and search over pre-rendered rows ---------- */
  function initPublications() {
    const list = document.querySelector('.pubs');
    if (!list) return;
    const tabs = Array.from(document.querySelectorAll('.tab'));
    const search = document.querySelector('.search');
    const empty = document.querySelector('.pub-empty');
    const rows = Array.from(list.querySelectorAll('.pub'));
    const years = Array.from(list.querySelectorAll('.pub-year'));
    rows.forEach((row) => { row.dataset.text = row.textContent.toLocaleLowerCase('tr'); });

    const apply = () => {
      const type = list.dataset.active;
      const q = (search.value || '').trim().toLocaleLowerCase('tr');
      let visible = 0;
      rows.forEach((row) => {
        const hit = !q || row.dataset.text.includes(q);
        row.classList.toggle('is-filtered', !hit);
        if (hit && row.dataset.type === type) visible++;
      });
      // hide year headings whose rows are all filtered out
      years.forEach((year) => {
        let el = year.nextElementSibling;
        let any = false;
        while (el && !el.classList.contains('pub-year')) {
          if (!el.classList.contains('is-filtered')) { any = true; break; }
          el = el.nextElementSibling;
        }
        year.classList.toggle('is-filtered', !any);
      });
      empty.hidden = visible > 0;
    };

    tabs.forEach((tab) => tab.addEventListener('click', () => {
      list.dataset.active = tab.dataset.type;
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      apply();
    }));
    let debounce;
    search.addEventListener('input', () => { clearTimeout(debounce); debounce = setTimeout(apply, 120); });
  }

  /* ---------- videos: swap the thumbnail for the player on click ---------- */
  function initVideos() {
    document.querySelectorAll('.vid[data-video]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        const player = document.createElement('iframe');
        player.src = 'https://www.youtube-nocookie.com/embed/' + card.dataset.video + '?autoplay=1&rel=0';
        player.title = card.querySelector('.vid-title').textContent;
        player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        player.allowFullscreen = true;
        card.querySelector('.vid-frame').replaceChildren(player);
        // the player cannot sit inside a link, so the card becomes a plain block
        const playing = document.createElement('div');
        playing.className = 'vid is-playing';
        playing.append(...card.childNodes);
        card.replaceWith(playing);
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initCarousel();
    initMenu();
    initPublications();
    initVideos();
    const year = document.getElementById('year');
    if (year) year.textContent = new Date().getFullYear();
  });
})();
