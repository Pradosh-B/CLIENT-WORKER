// Flexible Modular Requirement Matrix for Other / Custom Professional Services
import { statusSymbol, statusLabel } from '../icons.js';

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function renderCustomWorkspace({ host, controls, project, selectedId, onSelect }) {
  const reqs = project.requirements || [];
  controls.innerHTML = `<span class="ctrl-btn active">Adaptive Modular Matrix</span>`;

  host.innerHTML = `
    <div class="custom-matrix">
      ${reqs.map((r) => {
        const sel = r.component_id === selectedId ? 'is-selected' : '';
        return `
          <div class="br-comp matrix-card is-${r.status} ${sel}" data-comp="${esc(r.component_id)}" role="button" tabindex="0">
            <span class="comp-tag ${r.status}">${statusSymbol(r.status)} ${statusLabel(r.status)}</span>
            <h4>${esc(r.component_name)}</h4>
            <div style="font-family:var(--font-mono);font-size:0.68rem;color:var(--accent-cyan)">${esc(r.requirement_id)} • ${esc(r.group || 'Core')}</div>
            <p>${esc(r.ai_interpretation)}</p>
          </div>
        `;
      }).join('')}
    </div>
  `;

  host.querySelectorAll('[data-comp]').forEach((el) => {
    const pick = () => onSelect(el.dataset.comp);
    el.addEventListener('click', pick);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); }
    });
  });

  return () => {};
}
