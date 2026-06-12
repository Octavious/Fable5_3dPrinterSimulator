/** Analysis report panel: stats table, printability checks, action buttons. */
import { state, on, emit } from '../app/state.js';
import { BUILD_VOLUME } from '../core/mesh-analysis.js';
import { formatDuration } from '../core/toolpath.js';

const fmt = (v, digits = 1) => v.toLocaleString('en-US', { maximumFractionDigits: digits });

export function initReportPanel() {
  const el = (id) => document.getElementById(id);
  const empty = el('report-empty');
  const content = el('report-content');
  const checks = el('checks');
  const btnCenter = el('btn-center');
  const btnSlice = el('btn-slice');

  btnCenter.addEventListener('click', () => emit('center-requested'));
  btnSlice.addEventListener('click', () => emit('slice-requested'));

  on('analysis-ready', () => {
    const a = state.analysis;
    empty.hidden = true;
    content.hidden = false;

    el('stat-file').textContent = state.fileName ?? '–';
    el('stat-dims').textContent =
      `${fmt(a.bbox.size[0])} × ${fmt(a.bbox.size[1])} × ${fmt(a.bbox.size[2])} mm`;
    el('stat-tris').textContent = a.triangleCount.toLocaleString('en-US');
    el('stat-volume').textContent =
      `${fmt(a.volume / 1000, 2)} cm³${a.manifold.watertight ? '' : ' (approx.)'}`;
    el('stat-area').textContent = `${fmt(a.surfaceArea / 100, 1)} cm²`;
    el('stat-material').textContent =
      `≈ ${fmt(a.material.grams, 1)} g PLA (${Math.round(state.infill * 100)}% infill)`;
    el('stat-layers').textContent = `${a.layerCount} @ ${state.layerHeight} mm`;
    el('stat-time').textContent = 'slice to estimate';

    renderChecks(a);
    btnCenter.hidden = !a.needsCentering;
    btnSlice.disabled = false;
    btnSlice.textContent = 'Slice & Prepare Print ▸';
  });

  on('slice-ready', () => {
    const est = state.timeEstimate;
    if (est) {
      el('stat-time').textContent =
        `≈ ${formatDuration(est.totalTime)} (${formatDuration(est.perimeterTime)} walls + ${formatDuration(est.infillTime)} infill)`;
    }
    btnSlice.textContent = '✓ Sliced — ready to print';
    btnSlice.disabled = true;
  });

  on('slice-stale', () => {
    if (!state.analysis) return;
    el('stat-time').textContent = 'slice to estimate';
    el('stat-layers').textContent =
      `${Math.max(1, Math.ceil(state.analysis.bbox.size[2] / state.layerHeight))} @ ${state.layerHeight} mm`;
    btnSlice.textContent = 'Slice & Prepare Print ▸';
    btnSlice.disabled = false;
  });

  function renderChecks(a) {
    checks.innerHTML = '';
    const add = (cls, text) => {
      const li = document.createElement('li');
      li.className = cls;
      li.textContent = text;
      checks.appendChild(li);
    };

    if (a.fits) {
      add('ok', `Fits build volume (${BUILD_VOLUME.x}×${BUILD_VOLUME.y}×${BUILD_VOLUME.z} mm)`);
    } else {
      const over = ['x', 'y', 'z'].filter((ax) => !a.fitsBuildVolume[ax]).join(', ').toUpperCase();
      add('bad', `Exceeds build volume on ${over}`);
    }

    if (a.manifold.watertight) {
      add('ok', 'Watertight, manifold mesh');
    } else {
      const parts = [];
      if (a.manifold.boundaryEdges) parts.push(`${a.manifold.boundaryEdges} boundary edges`);
      if (a.manifold.nonManifoldEdges) parts.push(`${a.manifold.nonManifoldEdges} non-manifold edges`);
      if (a.manifold.inconsistentEdges) parts.push(`${a.manifold.inconsistentEdges} flipped faces`);
      add('bad', `Not watertight (${parts.join(', ') || 'unknown defects'}) — print may have gaps`);
    }

    if (a.needsCentering) {
      add('warn', 'Model is not centered on the bed at Z=0');
    } else {
      add('ok', 'Centered on bed at Z=0');
    }
  }
}
