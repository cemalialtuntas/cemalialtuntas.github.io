/* First Fresnel zones around a GNSS antenna on an OpenStreetMap base map.

   Used in blog posts as:
     <div class="fresnel-map" data-lat="40.0" data-lon="29.0" data-h="4.37"></div>
   Optional: data-az-from, data-az-to, data-az-step (degrees, clockwise from north).
   The map and its tiles load only when the block comes near the screen. */
(() => {
  'use strict';

  const WAVELENGTH = 0.1903;  // GPS L1, m
  const ELEVATIONS = [
    [5, '#ff7a6b'],
    [10, '#e8b04a'],
    [15, '#d9dee4'],
    [20, '#7fd1c7'],
    [25, '#8fb4ff'],
  ];
  const M_PER_DEG = 111320;

  // centre distance, semi-major and semi-minor axis of the first Fresnel zone, metres
  function zone(h, elevation) {
    const e = elevation * Math.PI / 180;
    const d = WAVELENGTH / 2;
    const s = Math.sin(e);
    const b = Math.sqrt(2 * d * h / s + (d / s) ** 2);
    return { centre: h / Math.tan(e) + d * Math.cos(e) / (s * s), a: b / s, b };
  }

  function ellipse(lat, lon, h, elevation, azimuth) {
    const { centre, a, b } = zone(h, elevation);
    const az = azimuth * Math.PI / 180;
    const mLon = M_PER_DEG * Math.cos(lat * Math.PI / 180);
    const points = [];
    for (let i = 0; i < 64; i += 1) {
      const t = (i / 64) * 2 * Math.PI;
      const along = centre + a * Math.cos(t);
      const across = b * Math.sin(t);
      const east = along * Math.sin(az) + across * Math.cos(az);
      const north = along * Math.cos(az) - across * Math.sin(az);
      points.push([lat + north / M_PER_DEG, lon + east / mLon]);
    }
    return points;
  }

  function build(el) {
    const L = window.L;
    const lat = parseFloat(el.dataset.lat);
    const lon = parseFloat(el.dataset.lon);
    const from = parseFloat(el.dataset.azFrom || '0');
    const to = parseFloat(el.dataset.azTo || '360');
    const step = parseFloat(el.dataset.azStep || '20');
    let h = parseFloat(el.dataset.h || '4.37');
    const azimuths = [];
    for (let az = from; az < to - 1e-9; az += step) azimuths.push(az);

    const legend = ELEVATIONS.map(([e, c]) => `<span><i style="background:${c}"></i>${e}°</span>`).join('');
    el.innerHTML = `
      <div class="fm-map" role="img" aria-label="Map of the first Fresnel zones around the antenna"></div>
      <div class="fm-controls mono">
        <label>reflector height <input type="range" min="1" max="30" step="0.5" value="${h}"> <output>${h.toFixed(1)} m</output></label>
        <span class="fm-legend">${legend}</span>
      </div>`;
    const input = el.querySelector('input');
    const output = el.querySelector('output');

    const map = L.map(el.querySelector('.fm-map'), { scrollWheelZoom: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    const zones = ELEVATIONS.map(([e, colour]) => azimuths.map((az) => L.polygon(ellipse(lat, lon, h, e, az), {
      color: colour, weight: 1.2, fillColor: colour, fillOpacity: 0.12, interactive: false,
    }).addTo(map)));
    L.circleMarker([lat, lon], {
      radius: 5, color: '#0d1014', weight: 2, fillColor: '#ffffff', fillOpacity: 1, interactive: false,
    }).addTo(map);

    const fit = () => {
      const bounds = L.latLngBounds([[lat, lon]]);
      zones[0].forEach((p) => bounds.extend(p.getBounds()));  // 5 degrees reaches furthest
      map.fitBounds(bounds, { padding: [16, 16] });
    };
    input.addEventListener('input', () => {
      h = parseFloat(input.value);
      output.textContent = `${h.toFixed(1)} m`;
      ELEVATIONS.forEach(([e], i) => zones[i].forEach((p, j) => p.setLatLngs(ellipse(lat, lon, h, e, azimuths[j]))));
    });
    input.addEventListener('change', fit);
    fit();
  }

  function init() {
    const blocks = document.querySelectorAll('.fresnel-map');
    if (!blocks.length || !window.L) return;
    if (!('IntersectionObserver' in window)) { blocks.forEach(build); return; }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        build(entry.target);
      });
    }, { rootMargin: '300px 0px' });
    blocks.forEach((b) => observer.observe(b));
  }

  document.addEventListener('DOMContentLoaded', init);
})();
