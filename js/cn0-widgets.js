/* Interactive figures for the C/N0 blog post.

   Used in posts as <div class="cn0-widget" data-widget="NAME"></div>, where NAME is
   bandwidth, link-budget, estimator or phasor. Animated parts run only while the
   figure is on screen and stay still when the reader prefers reduced motion. */
(() => {
  'use strict';

  const COL = {
    line: '#26313d', axis: '#3a4654', text: '#d9dee4', dim: '#5f6f80', muted: '#8592a0',
    teal: '#7fd1c7', amber: '#e8b04a', coral: '#ff7a6b', blue: '#8fb4ff',
  };
  const NS = 'http://www.w3.org/2000/svg';
  const REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const K_BOLTZMANN_DB = 10 * Math.log10(1.380649e-23);   // dBW/K/Hz, about -228.6
  const WAVELENGTH = 0.1903;                                // GPS L1, m

  const db = (x) => 10 * Math.log10(x);
  const num = (x, d = 1) => x.toFixed(d).replace('-', '−');

  function node(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v));
    if (parent) parent.appendChild(e);
    return e;
  }

  function label(parent, x, y, s, attrs) {
    const t = node('text', Object.assign({ x, y, fill: COL.muted, 'font-size': 13 }, attrs || {}), parent);
    t.textContent = s;
    return t;
  }

  function frame(el, w, h, aria) {
    el.innerHTML = '';
    const wrap = document.createElement('div');   // scrolls sideways on narrow screens
    wrap.className = 'widget-figure';
    el.appendChild(wrap);
    return node('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': aria,
      'font-family': 'ui-monospace, Consolas, Menlo, monospace' }, wrap);
  }

  function controls(el, html) {
    const d = document.createElement('div');
    d.className = 'widget-controls mono';
    d.innerHTML = html;
    el.appendChild(d);
    return d;
  }

  const slider = (key, text, min, max, step, value) =>
    `<label>${text} <input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${value}"> <output data-o="${key}"></output></label>`;

  function inputs(box) {
    const get = (k) => parseFloat(box.querySelector(`[data-k="${k}"]`).value);
    const put = (k, s) => { box.querySelector(`[data-o="${k}"]`).textContent = s; };
    return { get, put };
  }

  const path = (pts) => 'M' + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L');

  // Runs `tick` with requestAnimationFrame only while the element is visible.
  function animate(el, tick) {
    if (REDUCE) return;
    let raf = 0;
    let last = 0;
    const loop = (t) => { tick(last ? (t - last) / 1000 : 0); last = t; raf = requestAnimationFrame(loop); };
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !raf) { last = 0; raf = requestAnimationFrame(loop); }
      if (!entry.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; }
    });
    io.observe(el);
  }

  // A simple antenna gain pattern for illustration: low at the horizon, highest at the zenith.
  const antennaGain = (elevation) => -4 + 8 * (1 - Math.exp(-elevation / 25));

  /* ---------------------------------------------------------------- bandwidth */
  function bandwidth(el) {
    const W = 760, H = 250, x0 = 190, x1 = 720;
    const svg = frame(el, W, H, 'Signal power and noise power in a chosen bandwidth, in decibels');
    const box = controls(el,
      slider('cn0', 'C/N0', 25, 55, 0.5, 45) +
      slider('bw', 'bandwidth', 0, 7.3, 0.01, Math.log10(2e6)) +
      '<span class="widget-buttons"><button data-bw="6.301">front end, 2 MHz</button><button data-bw="3">1 ms correlation, 1 kHz</button><button data-bw="0">1 Hz</button></span>');
    const { get, put } = inputs(box);
    const X = (v) => x0 + (v + 30) / 110 * (x1 - x0);   // -30..80 dB
    for (let v = -30; v <= 80; v += 10) {
      node('line', { x1: X(v), y1: 40, x2: X(v), y2: 200, stroke: COL.line }, svg);
      label(svg, X(v), 222, num(v, 0), { 'text-anchor': 'middle', fill: COL.dim });
    }
    label(svg, x1, 244, 'dB relative to the noise in 1 Hz', { 'text-anchor': 'end', fill: COL.dim });
    node('line', { x1: X(0), y1: 34, x2: X(0), y2: 204, stroke: COL.axis, 'stroke-width': 1.5 }, svg);
    label(svg, 20, 75, 'signal  C', { fill: COL.text });
    label(svg, 20, 125, 'noise   N = N0·B', { fill: COL.text });
    label(svg, 20, 175, 'SNR = C / N', { fill: COL.text });
    const barC = node('rect', { y: 58, height: 26, fill: COL.teal, 'fill-opacity': 0.75 }, svg);
    const barN = node('rect', { y: 108, height: 26, fill: COL.muted, 'fill-opacity': 0.6 }, svg);
    const gap = node('rect', { y: 158, height: 26, fill: COL.amber, 'fill-opacity': 0.75 }, svg);
    const tSNR = label(svg, 0, 177, '', { fill: COL.amber, 'font-size': 14 });
    const update = () => {
      const cn0 = get('cn0');
      const lb = get('bw');
      const snr = cn0 - 10 * lb;
      const B = 10 ** lb;
      const bwText = B >= 1e6 ? `${num(B / 1e6, 2)} MHz` : B >= 1e3 ? `${num(B / 1e3, 1)} kHz` : `${num(B, B < 10 ? 1 : 0)} Hz`;
      put('cn0', `${num(cn0)} dB-Hz`);
      put('bw', bwText);
      barC.setAttribute('x', X(0)); barC.setAttribute('width', Math.max(0, X(cn0) - X(0)));
      barN.setAttribute('x', X(0)); barN.setAttribute('width', Math.max(1, X(10 * lb) - X(0)));
      const a = Math.min(X(cn0), X(10 * lb));
      gap.setAttribute('x', a); gap.setAttribute('width', Math.abs(X(cn0) - X(10 * lb)));
      tSNR.textContent = `${num(snr)} dB`;
      tSNR.setAttribute('x', Math.max(X(cn0), X(10 * lb)) + 10);
    };
    box.addEventListener('input', update);
    box.querySelectorAll('[data-bw]').forEach((b) => b.addEventListener('click', () => {
      box.querySelector('[data-k="bw"]').value = b.dataset.bw;
      update();
    }));
    update();
  }

  /* ---------------------------------------------------------------- link budget */
  function linkBudget(el) {
    const W = 760, H = 300, px0 = 70, px1 = 730, py0 = 30, py1 = 250;
    const svg = frame(el, W, H, 'C/N0 against satellite elevation for a chosen signal power and noise temperature');
    const box = controls(el,
      slider('p', 'signal power', -140, -120, 0.5, -130) +
      slider('t', 'noise temperature', 100, 1000, 10, 290) +
      slider('e', 'elevation', 5, 90, 1, 30) +
      '<span class="widget-readout" data-o="sum"></span>');
    const { get, put } = inputs(box);
    const X = (e) => px0 + e / 90 * (px1 - px0);
    const Y = (v) => py1 - (v - 25) / 35 * (py1 - py0);  // 25..60 dB-Hz
    for (let v = 25; v <= 60; v += 5) {
      node('line', { x1: px0, y1: Y(v), x2: px1, y2: Y(v), stroke: COL.line }, svg);
      label(svg, px0 - 10, Y(v) + 4, v, { 'text-anchor': 'end', fill: COL.dim });
    }
    for (let e = 0; e <= 90; e += 15) label(svg, X(e), py1 + 20, `${e}°`, { 'text-anchor': 'middle', fill: COL.dim });
    label(svg, px1, py1 + 42, 'satellite elevation', { 'text-anchor': 'end', fill: COL.dim });
    label(svg, px0, py0 - 10, 'C/N0 (dB-Hz)', { fill: COL.dim });
    node('rect', { x: px0, y: Y(30), width: px1 - px0, height: Y(25) - Y(30), fill: COL.coral, 'fill-opacity': 0.07 }, svg);
    label(svg, px1 - 8, Y(25) - 8, 'tracking gets hard below about 30 dB-Hz', { 'text-anchor': 'end', fill: COL.coral, 'font-size': 12 });
    const curve = node('path', { fill: 'none', stroke: COL.teal, 'stroke-width': 2 }, svg);
    const dot = node('circle', { r: 6, fill: COL.amber }, svg);
    const dotText = label(svg, 0, 0, '', { fill: COL.amber, 'font-size': 14 });
    const update = () => {
      const p = get('p'), t = get('t'), e = get('e');
      const n0 = K_BOLTZMANN_DB + db(t) + 30;            // dBm/Hz
      const cn0 = (el2) => p + antennaGain(el2) - n0;
      const pts = [];
      for (let k = 1; k <= 90; k += 1) pts.push([X(k), Y(Math.max(25, Math.min(60, cn0(k))))]);
      curve.setAttribute('d', path(pts));
      const v = cn0(e);
      dot.setAttribute('cx', X(e)); dot.setAttribute('cy', Y(Math.max(25, Math.min(60, v))));
      dotText.textContent = `${num(v)} dB-Hz`;
      dotText.setAttribute('x', X(e) + (e > 70 ? -12 : 12)); dotText.setAttribute('y', Y(Math.max(25, Math.min(60, v))) - 12);
      dotText.setAttribute('text-anchor', e > 70 ? 'end' : 'start');
      put('p', `${num(p)} dBm`); put('t', `${num(t, 0)} K`); put('e', `${num(e, 0)}°`);
      const g = antennaGain(e);
      put('sum', `C = ${num(p)} ${g < 0 ? '−' : '+'} ${num(Math.abs(g))} dB gain = ${num(p + g)} dBm · N0 = kT = ${num(n0)} dBm/Hz · C/N0 = ${num(v)} dB-Hz`);
    };
    box.addEventListener('input', update);
    update();
  }

  /* ---------------------------------------------------------------- estimator */
  function gauss() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function estimator(el) {
    const W = 760, H = 330, M = 20, T = 0.001;
    const svg = frame(el, W, H, 'Prompt correlator samples in the I/Q plane and the C/N0 estimated from them');
    const box = controls(el,
      slider('cn0', 'true C/N0', 25, 55, 0.5, 40) +
      '<label>average over <select data-k="k"><option value="10">0.2 s</option><option value="50" selected>1 s</option></select></label>' +
      '<span class="widget-readout" data-o="est"></span>');
    const get = (k) => parseFloat(box.querySelector(`[data-k="${k}"]`).value);
    const put = (k, s) => { box.querySelector(`[data-o="${k}"]`).textContent = s; };

    // left: I/Q plane
    const cx = 160, cy = 165, R = 130;
    node('rect', { x: cx - R, y: cy - R, width: 2 * R, height: 2 * R, fill: 'none', stroke: COL.axis }, svg);
    node('line', { x1: cx - R, y1: cy, x2: cx + R, y2: cy, stroke: COL.line }, svg);
    node('line', { x1: cx, y1: cy - R, x2: cx, y2: cy + R, stroke: COL.line }, svg);
    label(svg, cx + R - 4, cy - 6, 'I', { 'text-anchor': 'end', fill: COL.dim });
    label(svg, cx + 6, cy - R + 16, 'Q', { fill: COL.dim });
    label(svg, cx - R, cy - R - 10, 'prompt correlator, 1 ms samples', { fill: COL.dim, 'font-size': 12 });
    const dots = node('g', { fill: COL.teal, 'fill-opacity': 0.55 }, svg);
    const pool = [];
    for (let i = 0; i < 400; i += 1) pool.push(node('circle', { r: 2, cx: -10, cy: -10 }, dots));

    // right: estimates over time
    const px0 = 380, px1 = 730, py0 = 35, py1 = 295;
    node('rect', { x: px0, y: py0, width: px1 - px0, height: py1 - py0, fill: 'none', stroke: COL.axis }, svg);
    label(svg, px0, py0 - 10, 'NWPR estimate (dB-Hz)', { fill: COL.dim, 'font-size': 12 });
    const yTicks = node('g', {}, svg);
    const truth = node('line', { x1: px0, x2: px1, stroke: COL.amber, 'stroke-dasharray': '5 5' }, svg);
    const est = node('path', { fill: 'none', stroke: COL.teal, 'stroke-width': 1.8 }, svg);
    const estDots = node('g', { fill: COL.teal }, svg);
    label(svg, px1, py1 + 22, 'time →', { 'text-anchor': 'end', fill: COL.dim, 'font-size': 12 });

    let samples = [];     // [I, Q] of the latest prompt samples
    let history = [];     // latest estimates
    let block = [];       // samples of the estimate being collected
    let lo = 0;

    function scaleFor(cn0) { return 1 / (Math.sqrt(2 * 10 ** (cn0 / 10) * T) + 3.5); }

    function drawAxes(cn0) {
      yTicks.innerHTML = '';
      lo = Math.round(cn0) - 6;
      for (let v = lo; v <= lo + 12; v += 2) {
        const y = py1 - (v - lo) / 12 * (py1 - py0);
        node('line', { x1: px0, y1: y, x2: px1, y2: y, stroke: COL.line }, yTicks);
        label(yTicks, px0 - 8, y + 4, v, { 'text-anchor': 'end', fill: COL.dim, 'font-size': 12 });
      }
      const y = py1 - (cn0 - lo) / 12 * (py1 - py0);
      truth.setAttribute('y1', y); truth.setAttribute('y2', y);
    }

    // one 20 ms data bit: 20 samples with the same sign
    function makeBit(cn0) {
      const a = Math.sqrt(2 * 10 ** (cn0 / 10) * T);
      const bit = Math.random() < 0.5 ? -1 : 1;
      const out = [];
      for (let i = 0; i < M; i += 1) out.push([a * bit + gauss(), gauss()]);
      return out;
    }

    function nwpr(blocks) {
      let mu = 0;
      blocks.forEach((b) => {
        let si = 0, sq = 0, wb = 0;
        b.forEach(([i, q]) => { si += i; sq += q; wb += i * i + q * q; });
        mu += (si * si + sq * sq) / wb;
      });
      mu /= blocks.length;
      return db((mu - 1) / (M - mu) / T);
    }

    function draw() {
      const cn0 = get('cn0');
      const s = scaleFor(cn0) * R;
      samples.slice(-pool.length).forEach(([i, q], k) => {
        pool[k].setAttribute('cx', cx + Math.max(-R, Math.min(R, i * s)));
        pool[k].setAttribute('cy', cy - Math.max(-R, Math.min(R, q * s)));
      });
      const n = 30;
      const pts = history.slice(-n).map((v, k, arr) => [px1 - (arr.length - 1 - k) / (n - 1) * (px1 - px0),
        py1 - (Math.max(lo, Math.min(lo + 12, v)) - lo) / 12 * (py1 - py0)]);
      est.setAttribute('d', pts.length ? path(pts) : '');
      estDots.innerHTML = '';
      pts.forEach(([x, y]) => node('circle', { cx: x, cy: y, r: 2.5 }, estDots));
      if (history.length) put('est', `latest estimate ${num(history[history.length - 1])} dB-Hz · true ${num(cn0)} dB-Hz`);
    }

    function step(bits) {
      const cn0 = get('cn0');
      const k = get('k');
      for (let b = 0; b < bits; b += 1) {
        const bit = makeBit(cn0);
        samples = samples.concat(bit).slice(-pool.length);
        block.push(bit);
        if (block.length >= k) { history.push(nwpr(block)); history = history.slice(-30); block = []; }
      }
    }

    function reset() {
      const cn0 = get('cn0');
      put('cn0', `${num(cn0)} dB-Hz`);
      drawAxes(cn0);
      samples = []; history = []; block = [];
      if (REDUCE) step(get('k') * 30);   // a still picture: thirty finished estimates
      else step(20);
      draw();
    }

    box.addEventListener('input', reset);
    box.addEventListener('change', reset);
    reset();
    let acc = 0;
    animate(el, (dt) => {
      acc += dt;
      const bits = Math.floor(acc / 0.02);   // real time: one data bit per 20 ms
      if (bits > 0) { acc -= bits * 0.02; step(Math.min(bits, 10)); draw(); }
    });
  }

  /* ---------------------------------------------------------------- phasor */
  function phasor(el) {
    const W = 760, H = 380, h = 4.37;
    const svg = frame(el, W, H, 'Direct and reflected signal phasors and the C/N0 they produce as a satellite rises');
    const box = controls(el,
      slider('a', 'reflected / direct', 0.05, 0.8, 0.01, 0.3) +
      '<span class="widget-readout" data-o="swing"></span>');
    const { get, put } = inputs(box);

    const ex = Array.from({ length: 700 }, (_, k) => 5 + 20 * k / 699);   // elevation, degrees
    const sx = ex.map((e) => Math.sin(e * Math.PI / 180));
    const psi = (x) => 4 * Math.PI * h / WAVELENGTH * x;
    const alphaAt = (a0, e) => a0 * Math.exp(-(e - 5) / 25);    // the antenna suppresses reflections as e grows
    const direct = (e) => 40 + antennaGain(e);                   // dB-Hz of the direct signal alone

    function model(a0) {
      const s = ex.map((e, k) => {
        const a = alphaAt(a0, e);
        const p = psi(sx[k]);
        return direct(e) + 20 * Math.log10(Math.hypot(1 + a * Math.cos(p), a * Math.sin(p)));
      });
      const lin = s.map((v) => 10 ** (v / 20));
      // remove a second-order polynomial in sin(e), as GNSS-IR does
      const n = sx.length;
      const S = [0, 0, 0, 0, 0], Ty = [0, 0, 0];
      sx.forEach((x, k) => { let p = 1; for (let j = 0; j < 5; j += 1) { S[j] += p; if (j < 3) Ty[j] += p * lin[k]; p *= x; } });
      const A = [[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]];
      const c = solve3(A, Ty);
      const det = lin.map((v, k) => v - (c[0] + c[1] * sx[k] + c[2] * sx[k] * sx[k]));
      return { s, det, n };
    }

    function solve3(A, b) {
      const m = A.map((r, i) => r.concat([b[i]]));
      for (let i = 0; i < 3; i += 1) {
        let p = i;
        for (let r = i + 1; r < 3; r += 1) if (Math.abs(m[r][i]) > Math.abs(m[p][i])) p = r;
        [m[i], m[p]] = [m[p], m[i]];
        for (let r = 0; r < 3; r += 1) {
          if (r === i) continue;
          const f = m[r][i] / m[i][i];
          for (let k = i; k < 4; k += 1) m[r][k] -= f * m[i][k];
        }
      }
      return [m[0][3] / m[0][0], m[1][3] / m[1][1], m[2][3] / m[2][2]];
    }

    // phasor panel
    const cx = 110, cy = 200, U = 110;
    label(svg, 20, 34, 'phasors', { fill: COL.dim, 'font-size': 12 });
    node('circle', { cx, cy, r: 3, fill: COL.text }, svg);
    const ring = node('circle', { fill: 'none', stroke: COL.line, 'stroke-dasharray': '3 4' }, svg);
    const vd = node('line', { x1: cx, y1: cy, y2: cy, stroke: COL.text, 'stroke-width': 2.5 }, svg);
    const vr = node('line', { stroke: COL.coral, 'stroke-width': 2.5 }, svg);
    const vs = node('line', { x1: cx, y1: cy, stroke: COL.teal, 'stroke-width': 2.5 }, svg);
    label(svg, 20, 330, 'direct', { fill: COL.text, 'font-size': 12 });
    label(svg, 80, 330, 'reflected', { fill: COL.coral, 'font-size': 12 });
    label(svg, 160, 330, 'sum', { fill: COL.teal, 'font-size': 12 });
    const eText = label(svg, 20, 354, '', { fill: COL.muted, 'font-size': 12 });

    // plots
    const px0 = 300, px1 = 740;
    const plots = [{ y0: 30, y1: 170, title: 'C/N0 as recorded (dB-Hz)' }, { y0: 215, y1: 345, title: 'linear units, polynomial removed (V/V)' }];
    plots.forEach((p) => {
      node('rect', { x: px0, y: p.y0, width: px1 - px0, height: p.y1 - p.y0, fill: 'none', stroke: COL.axis }, svg);
      label(svg, px0, p.y0 - 8, p.title, { fill: COL.dim, 'font-size': 12 });
    });
    label(svg, px1, 368, 'sin(elevation), 5° to 25°', { 'text-anchor': 'end', fill: COL.dim, 'font-size': 12 });
    const curves = plots.map(() => node('path', { fill: 'none', stroke: COL.teal, 'stroke-width': 1.4 }, svg));
    const marks = plots.map(() => node('circle', { r: 4.5, fill: COL.amber }, svg));
    const yLabels = node('g', {}, svg);
    const X = (x) => px0 + (x - sx[0]) / (sx[sx.length - 1] - sx[0]) * (px1 - px0);
    let current = model(get('a'));
    let range = [];

    function drawCurves() {
      const a0 = get('a');
      current = model(a0);
      yLabels.innerHTML = '';
      range = [current.s, current.det].map((arr, i) => {
        const lo = Math.min(...arr), hi = Math.max(...arr);
        const pad = (hi - lo) * 0.08 || 1;
        const r = [lo - pad, hi + pad];
        const p = plots[i];
        const Y = (v) => p.y1 - (v - r[0]) / (r[1] - r[0]) * (p.y1 - p.y0);
        curves[i].setAttribute('d', path(arr.map((v, k) => [X(sx[k]), Y(v)])));
        label(yLabels, px0 - 6, p.y0 + 12, num(r[1], i ? 0 : 1), { 'text-anchor': 'end', fill: COL.dim, 'font-size': 11 });
        label(yLabels, px0 - 6, p.y1, num(r[0], i ? 0 : 1), { 'text-anchor': 'end', fill: COL.dim, 'font-size': 11 });
        return { r, Y };
      });
      put('a', num(a0, 2));
      const up = 20 * Math.log10(1 + a0), down = 20 * Math.log10(1 - a0);
      put('swing', `at 5°: up ${num(up)} dB, down ${num(down)} dB`);
      ring.setAttribute('r', a0 * U);
    }

    function drawAt(k) {
      const e = ex[k];
      const a = alphaAt(get('a'), e);
      const p = psi(sx[k]);
      const tipX = cx + U, tipY = cy;
      const rx = tipX + a * U * Math.cos(p), ry = tipY - a * U * Math.sin(p);
      vd.setAttribute('x2', tipX);
      vr.setAttribute('x1', tipX); vr.setAttribute('y1', tipY); vr.setAttribute('x2', rx); vr.setAttribute('y2', ry);
      vs.setAttribute('x2', rx); vs.setAttribute('y2', ry);
      ring.setAttribute('cx', tipX); ring.setAttribute('cy', tipY); ring.setAttribute('r', a * U);
      [current.s, current.det].forEach((arr, i) => {
        marks[i].setAttribute('cx', X(sx[k]));
        marks[i].setAttribute('cy', range[i].Y(arr[k]));
      });
      eText.textContent = `elevation ${num(e)}°`;
    }

    // t runs up through the samples and back down, so the loop has no jump
    let t = REDUCE ? 120 : 0;
    const index = () => {
      const k = t < ex.length ? Math.floor(t) : 2 * ex.length - 2 - Math.floor(t);
      return Math.max(0, Math.min(ex.length - 1, k));
    };
    box.addEventListener('input', () => { drawCurves(); drawAt(index()); });
    drawCurves();
    drawAt(index());
    animate(el, (dt) => {
      t = (t + dt * 40) % (2 * ex.length - 2);        // 700 steps in about 17 s, then back down
      drawAt(index());
    });
  }

  const WIDGETS = { bandwidth, 'link-budget': linkBudget, estimator, phasor };

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.cn0-widget').forEach((el) => {
      const make = WIDGETS[el.dataset.widget];
      if (make) make(el);
    });
  });
})();
