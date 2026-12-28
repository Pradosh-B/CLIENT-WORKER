// Interactive Construction Site & Engineering Blueprint
import { statusSymbol, statusLabel } from '../icons.js';

const COLOR = {
  confirmed: { fill: 'rgba(16,185,129,0.18)', stroke: '#10b981', text: '#a7f3d0' },
  unclear: { fill: 'rgba(245,158,11,0.18)', stroke: '#f59e0b', text: '#fde68a' },
  missing: { fill: 'rgba(239,68,68,0.18)', stroke: '#ef4444', text: '#fecaca' },
};

export function renderConstructionWorkspace({ host, controls, project, selectedId, onSelect }) {
  const map = {};
  for (const r of project.requirements || []) map[r.component_id] = r;
  controls.innerHTML = `<span class="ctrl-btn active">Structural &amp; Site Elevation</span>`;

  const blocks = [
    { id: 'permits', x: 34, y: 46, w: 180, h: 78, title: 'Permits & Zoning', sub: 'City approvals & inspections' },
    { id: 'timeline', x: 230, y: 46, w: 360, h: 78, title: 'Timeline & Critical Path', sub: 'Ground-break → Framing → Handover' },
    { id: 'budget', x: 606, y: 46, w: 180, h: 78, title: 'Budget & Terms', sub: 'Contract model & contingency' },
    { id: 'structure', x: 110, y: 152, w: 420, h: 120, title: 'Superstructure & Framing', sub: 'Steel / concrete frame, span & mezzanine' },
    { id: 'materials', x: 548, y: 152, w: 238, h: 120, title: 'Materials & Specs', sub: 'Panels, R-value, finishes' },
    { id: 'mep', x: 110, y: 286, w: 676, h: 70, title: 'MEP Systems — Plumbing • HVAC • Electrical • Fire', sub: 'Coordinated routing & service load' },
    { id: 'foundation', x: 70, y: 372, w: 500, h: 72, title: 'Site Prep & Foundation Slab', sub: 'Soil test • Excavation • Rebar & load rating' },
    { id: 'safety', x: 586, y: 372, w: 200, h: 72, title: 'Safety & Logistics', sub: 'Fencing • Waste • OSHA' },
  ];

  host.innerHTML = `
    <div class="svg-blueprint-wrap">
      <svg viewBox="0 0 820 475" role="img" aria-label="Interactive construction site blueprint">
        <defs>
          <pattern id="cGrid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(251,146,60,0.08)" stroke-width="1"/>
          </pattern>
        </defs>
        <rect x="8" y="8" width="804" height="459" rx="18" fill="#0b111d" stroke="rgba(251,146,60,0.28)" />
        <rect x="8" y="8" width="804" height="459" rx="18" fill="url(#cGrid)" />
        <text x="34" y="32" fill="#fdba74" font-family="JetBrains Mono, monospace" font-size="11" letter-spacing="1.4">CONSTRUCTION SECTION &amp; PLANNING SHEET • CLICK ANY LAYER</text>
        <line x1="34" y1="364" x2="786" y2="364" stroke="rgba(251,146,60,0.45)" stroke-dasharray="6 5" />

        ${blocks.map((b) => {
          const st = map[b.id]?.status || 'missing';
          const c = COLOR[st];
          const sel = selectedId === b.id;
          return `
            <g class="bp-node" data-comp="${b.id}" role="button" tabindex="0">
              <rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="12"
                    fill="${c.fill}" stroke="${sel ? '#fef3c7' : c.stroke}" stroke-width="${sel ? 3 : 1.8}" />
              <text x="${b.x + 14}" y="${b.y + 22}" fill="${c.text}" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700">
                ${statusSymbol(st)} ${statusLabel(st).toUpperCase()}
              </text>
              <text x="${b.x + 14}" y="${b.y + 44}" fill="#f8fafc" font-family="Space Grotesk, sans-serif" font-size="14" font-weight="700">${b.title}</text>
              <text x="${b.x + 14}" y="${b.y + 62}" fill="#cbd5e1" font-family="Inter, sans-serif" font-size="10.8">${b.sub}</text>
            </g>
          `;
        }).join('')}
      </svg>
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
