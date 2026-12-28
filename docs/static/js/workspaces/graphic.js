// Interactive Graphic Design Artboard Workspace
import { statusSymbol, statusLabel } from '../icons.js';

function reqMap(requirements) {
  const m = {};
  for (const r of requirements) m[r.component_id] = r;
  return m;
}

function zoneCls(req, selectedId, extra = '') {
  const s = req?.status || 'missing';
  const sel = req && req.component_id === selectedId ? 'is-selected' : '';
  return `br-comp ab-zone is-${s} ${sel} ${extra}`.trim();
}

function badge(req) {
  const s = req?.status || 'missing';
  return `<span class="comp-tag ${s}">${statusSymbol(s)} ${statusLabel(s)}</span>`;
}

export function renderGraphicWorkspace({ host, controls, project, selectedId, onSelect }) {
  const map = reqMap(project.requirements || []);
  let mode = host.dataset.printMode || 'CMYK';

  controls.innerHTML = `
    <button type="button" class="ctrl-btn ${mode === 'CMYK' ? 'active' : ''}" data-pm="CMYK">Print (CMYK)</button>
    <button type="button" class="ctrl-btn ${mode === 'RGB' ? 'active' : ''}" data-pm="RGB">Digital (RGB)</button>
  `;
  controls.querySelectorAll('[data-pm]').forEach((b) => {
    b.addEventListener('click', () => {
      mode = b.dataset.pm;
      host.dataset.printMode = mode;
      const lbl = host.querySelector('#ab-mode-badge');
      if (lbl) lbl.textContent = mode === 'CMYK' ? '300 DPI • 3mm Bleed • CMYK' : 'sRGB • 1080×1350 • Digital';
      controls.querySelectorAll('[data-pm]').forEach((x) => x.classList.toggle('active', x === b));
    });
  });

  host.innerHTML = `
    <div class="graphic-studio">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;font-family:var(--font-mono);font-size:0.72rem;color:var(--text-muted)">
        <span>ARTBOARD — 01_MASTER_LAYOUT</span>
        <span id="ab-mode-badge">${mode === 'CMYK' ? '300 DPI • 3mm Bleed • CMYK' : 'sRGB • 1080×1350 • Digital'}</span>
      </div>
      <div class="artboard-frame">
        <div class="artboard-grid">
          <div class="${zoneCls(map.logo, selectedId)}" data-comp="logo" role="button" tabindex="0">
            <div style="display:flex;align-items:center;gap:10px;margin-top:8px">
              <div style="width:42px;height:42px;border-radius:10px;background:rgba(244,114,182,0.18);border:1px solid rgba(244,114,182,0.5);display:grid;place-items:center;font-weight:800">✦</div>
              <div>
                <strong>Logo &amp; Brand Mark</strong>
                <div style="font-size:0.74rem;color:var(--text-muted)">Vector SVG / light &amp; dark variants</div>
              </div>
            </div>
            ${badge(map.logo)}
          </div>

          <div class="${zoneCls(map.dimensions, selectedId)}" data-comp="dimensions" role="button" tabindex="0">
            <strong style="display:block;margin-top:6px">Dimensions &amp; Bleed</strong>
            <div style="font-family:var(--font-mono);font-size:0.78rem;color:var(--accent-cyan);margin-top:8px">W × H • Safe Margin • Aspect</div>
            <div style="font-size:0.72rem;color:var(--text-muted);margin-top:4px">Poster / Social / Banner specs</div>
            ${badge(map.dimensions)}
          </div>

          <div class="${zoneCls(map.typography, selectedId, 'ab-full')}" data-comp="typography" role="button" tabindex="0">
            <div style="font-family:var(--font-display);font-size:1.55rem;font-weight:700;letter-spacing:-0.03em;margin-top:8px">Aa Bb — Display Headline</div>
            <div style="font-size:0.78rem;color:var(--text-muted);margin-top:4px">Typography hierarchy, licensed fonts, body copy &amp; event metadata</div>
            ${badge(map.typography)}
          </div>

          <div class="${zoneCls(map.images, selectedId)}" data-comp="images" role="button" tabindex="0">
            <strong style="display:block;margin-top:6px">Imagery &amp; Illustrations</strong>
            <div style="margin-top:10px;height:64px;border-radius:8px;background:linear-gradient(135deg,rgba(244,114,182,0.2),rgba(56,189,248,0.16));border:1px dashed rgba(148,163,184,0.35);display:grid;place-items:center;font-size:0.72rem;color:var(--text-secondary)">
              High-Res Photography / Artwork Slot
            </div>
            ${badge(map.images)}
          </div>

          <div class="${zoneCls(map.colors, selectedId)}" data-comp="colors" role="button" tabindex="0">
            <strong style="display:block;margin-top:6px">Colour Palette</strong>
            <div class="ab-swatches" aria-hidden="true">
              <span style="background:#3e2723"></span>
              <span style="background:#d97706"></span>
              <span style="background:#fef3c7"></span>
              <span style="background:#111827"></span>
            </div>
            <div style="font-size:0.72rem;color:var(--text-muted);margin-top:6px">HEX / CMYK / Pantone precision</div>
            ${badge(map.colors)}
          </div>

          <div class="${zoneCls(map.output_format, selectedId, 'ab-full')}" data-comp="output_format" role="button" tabindex="0">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:4px">
              <div>
                <strong>Output Formats &amp; Source File Delivery</strong>
                <div style="font-size:0.74rem;color:var(--text-muted)">Print-ready PDF, PNG/JPG web exports, editable AI / PSD / Figma</div>
              </div>
              <div style="display:flex;gap:6px;font-family:var(--font-mono);font-size:0.7rem">
                <span class="ctrl-btn">.PDF</span><span class="ctrl-btn">.SVG</span><span class="ctrl-btn">.AI/.FIG</span>
              </div>
            </div>
            ${badge(map.output_format)}
          </div>
        </div>
      </div>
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
