// Interactive Event Venue Floorplan Workspace
import { statusSymbol, statusLabel } from '../icons.js';

const COLOR = {
  confirmed: { fill: 'rgba(16,185,129,0.18)', stroke: '#10b981', text: '#a7f3d0' },
  unclear: { fill: 'rgba(245,158,11,0.18)', stroke: '#f59e0b', text: '#fde68a' },
  missing: { fill: 'rgba(239,68,68,0.18)', stroke: '#ef4444', text: '#fecaca' },
};

export function renderEventWorkspace({ host, controls, project, selectedId, onSelect }) {
  const map = {};
  for (const r of project.requirements || []) map[r.component_id] = r;
  controls.innerHTML = `<span class="ctrl-btn active">Venue Floorplan &amp; Run-of-Show</span>`;

  const zones = [
    { id: 'stage', x: 215, y: 48, w: 390, h: 92, title: 'Main Stage & Program', sub: 'Keynotes • Panel • Backdrop' },
    { id: 'av', x: 34, y: 48, w: 162, h: 118, title: 'AV & Tech', sub: 'Mics • LED • Stream' },
    { id: 'lighting', x: 624, y: 48, w: 162, h: 118, title: 'Lighting & Decor', sub: 'Wash • Signage • Florals' },
    { id: 'seating', x: 185, y: 170, w: 450, h: 148, title: 'Seating & Guest Capacity', sub: 'Banquet rounds • VIP • Fire aisles' },
    { id: 'catering', x: 34, y: 200, w: 134, h: 164, title: 'Catering & Bar', sub: 'Menu • Dietary • Staff' },
    { id: 'schedule', x: 652, y: 200, w: 134, h: 164, title: 'Schedule', sub: 'Load-in • Agenda • End' },
    { id: 'checkin', x: 185, y: 344, w: 295, h: 94, title: 'Registration & Check-In', sub: 'QR scanning • Badges • Welcome' },
    { id: 'budget', x: 498, y: 344, w: 288, h: 94, title: 'Budget & Vendors', sub: 'Spend cap • Direct contracts' },
  ];

  host.innerHTML = `
    <div class="svg-blueprint-wrap">
      <svg viewBox="0 0 820 475" role="img" aria-label="Interactive event venue floorplan">
        <defs>
          <radialGradient id="spotGlow" cx="50%" cy="18%" r="55%">
            <stop offset="0%" stop-color="rgba(56,189,248,0.22)" />
            <stop offset="100%" stop-color="rgba(56,189,248,0)" />
          </radialGradient>
        </defs>
        <rect x="8" y="8" width="804" height="459" rx="18" fill="#090e1c" stroke="rgba(251,191,36,0.28)" />
        <rect x="8" y="8" width="804" height="459" rx="18" fill="url(#spotGlow)" />
        <text x="34" y="32" fill="#fde68a" font-family="JetBrains Mono, monospace" font-size="11" letter-spacing="1.4">VENUE FLOORPLAN • CLICK ANY ZONE TO INSPECT</text>

        <!-- Decorative round tables inside seating zone -->
        ${[255, 345, 435, 525].map((cx) => [252, 290].map((cy) =>
          `<circle cx="${cx}" cy="${cy}" r="14" fill="rgba(148,163,184,0.12)" stroke="rgba(148,163,184,0.28)" stroke-width="1"/>`
        ).join('')).join('')}

        ${zones.map((z) => {
          const st = map[z.id]?.status || 'missing';
          const c = COLOR[st];
          const sel = selectedId === z.id;
          return `
            <g class="bp-node" data-comp="${z.id}" role="button" tabindex="0">
              <rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="14"
                    fill="${c.fill}" stroke="${sel ? '#fef3c7' : c.stroke}" stroke-width="${sel ? 3 : 1.8}" />
              <text x="${z.x + 12}" y="${z.y + 21}" fill="${c.text}" font-family="JetBrains Mono, monospace" font-size="9.2" font-weight="700">
                ${statusSymbol(st)} ${statusLabel(st).toUpperCase()}
              </text>
              <text x="${z.x + 12}" y="${z.y + 44}" fill="#f8fafc" font-family="Space Grotesk, sans-serif" font-size="13.5" font-weight="700">${z.title}</text>
              <text x="${z.x + 12}" y="${z.y + 62}" fill="#cbd5e1" font-family="Inter, sans-serif" font-size="10.4">${z.sub}</text>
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
