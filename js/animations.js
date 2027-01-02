/* Stage 5/6: S-curve process timeline animation (vanilla JS, reduced-motion safe) */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const curve = document.querySelector('.process-s-curve');
  if (!curve) return;

  function setupPath(pathId, dotId, markerSelector) {
    const path = document.getElementById(pathId);
    const dot = document.getElementById(dotId);
    const svg = path ? path.closest('svg') : null;
    if (!path || !dot || !svg) return null;
    const length = path.getTotalLength();
    path.style.strokeDasharray = String(length);
    path.style.strokeDashoffset = String(length);
    const markers = [...svg.querySelectorAll(markerSelector || '.process-marker')].map((marker) => {
      const circle = marker.querySelector('.process-s-node');
      if (!circle) return null;
      const cx = parseFloat(circle.getAttribute('cx') || '0');
      const cy = parseFloat(circle.getAttribute('cy') || '0');
      // Find length along path closest to marker center
      let best = { len: 0, dist: Infinity };
      const samples = Math.max(120, Math.round(length / 4));
      for (let i = 0; i <= samples; i++) {
        const len = (length * i) / samples;
        const pt = path.getPointAtLength(len);
        const dist = Math.hypot(pt.x - cx, pt.y - cy);
        if (dist < best.dist) best = { len, dist };
      }
      return { marker, circle, threshold: best.len / length, step: marker.getAttribute('data-step') };
    }).filter(Boolean);
    return { path, dot, svg, length, markers };
  }

  const desktop = setupPath('processPathDesktop', 'processDotDesktop');
  const mobile = setupPath('processPathMobile', 'processDotMobile');

  function visiblePair() {
    const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
    return isDesktop ? desktop : mobile;
  }

  function setProgress(pair, progress) {
    if (!pair) return;
    const p = Math.min(1, Math.max(0, progress));
    pair.path.style.strokeDashoffset = String(pair.length * (1 - p));
    const pt = pair.path.getPointAtLength(pair.length * p);
    pair.dot.setAttribute('cx', pt.x.toFixed(2));
    pair.dot.setAttribute('cy', pt.y.toFixed(2));
    pair.dot.style.opacity = p <= 0 ? '0.5' : '1';

    pair.markers.forEach(({ marker, threshold }) => {
      const active = p >= Math.max(0, threshold - 0.03);
      marker.classList.toggle('is-active', active);
    });

    // also highlight corresponding cards
    const steps = curve.querySelectorAll('.process-step[data-step]');
    steps.forEach((step) => {
      const stepNum = Number(step.getAttribute('data-step'));
      const marker = pair.markers.find(m => Number(m.step) === stepNum);
      if (!marker) return;
      step.classList.toggle('is-active', p >= Math.max(0, marker.threshold - 0.03));
    });
  }

  function render() {
    const pair = visiblePair();
    const other = pair === desktop ? mobile : desktop;
    if (reduce.matches) {
      if (pair) setProgress(pair, 1);
      if (other) setProgress(other, 1);
      curve.querySelectorAll('.process-step').forEach(s => s.classList.add('is-active'));
      return;
    }
    const rect = curve.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    const total = rect.height + vh * 0.35;
    const progressed = (vh * 0.78) - rect.top;
    const progress = progressed / total;
    if (pair) setProgress(pair, progress);
    if (other) {
      // keep other hidden/inactive
      other.path.style.strokeDashoffset = String(other.length);
      other.dot.style.opacity = '0';
      other.markers.forEach(({ marker }) => marker.classList.remove('is-active'));
    }
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      render();
      ticking = false;
    });
  }

  render();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  if (reduce.addEventListener) reduce.addEventListener('change', render);
  else if (reduce.addListener) reduce.addListener(render);
})();
