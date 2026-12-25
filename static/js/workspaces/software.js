// Interactive Software Architecture Blueprint with animated data-flow beams
import { statusSymbol, statusLabel } from '../icons.js';

const COLOR = {
  confirmed: { fill: 'rgba(16,185,129,0.16)', stroke: '#10b981', text: '#a7f3d0' },
  unclear: { fill: 'rgba(245,158,11,0.16)', stroke: '#f59e0b', text: '#fde68a' },
  missing: { fill: 'rgba(239,68,68,0.17)', stroke: '#ef4444', text: '#fecaca' },
};

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function renderSoftwareWorkspace({ host, controls, project, selectedId, onSelect }) {
  const map = {};
  for (const r of project.requirements || []) map[r.component_id] = r;

  controls.innerHTML = `<span class="ctrl-btn active">Live Data-Flow Blueprint</span>`;

  const nodes = [
    { id: 'dashboard', x: 60, y: 185, w: 185, h: 110, title: 'Dashboard & UI', sub: 'Views • Alerts • Exports' },
    { id: 'authentication', x: 315, y: 48, w: 185, h: 98, title: 'Authentication', sub: 'Roles • SSO • MFA' },
    { id: 'apis', x: 315, y: 190, w: 185, h: 100, title: 'APIs & Sync', sub: 'REST • Webhooks • Shopify' },
    { id: 'security', x: 315, y: 332, w: 185, h: 98, title: 'Security & Audit', sub: 'Encryption • Compliance' },
    { id: 'database', x: 575, y: 100, w: 185, h: 105, title: 'Database & Store', sub: 'Schema • Backups • Retention' },
    { id: 'deployment', x: 575, y: 268, w: 185, h: 105, title: 'Deployment & Cloud', sub: 'CI/CD • Monitoring • SLA' },
  ];

  const edges = [
    ['M 245 220 C 280 220, 280 97, 315 97', '#38bdf8'],
    ['M 245 240 L 315 240', '#2dd4bf'],
    ['M 245 260 C 280 260, 280 381, 315 381', '#818cf8'],
    ['M 500 225 C 538 225, 538 152, 575 152', '#10b981'],
    ['M 500 255 C 538 255, 538 320, 575 320', '#38bdf8'],
    ['M 500 97 C 538 97, 538 135, 575 135', '#f59e0b'],
  ];

  host.innerHTML = `
    <div class="svg-blueprint-wrap">
      <svg viewBox="0 0 820 475" role="img" aria-label="Interactive software architecture blueprint">
        <defs>
          <pattern id="swGrid" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M 28 0 L 0 0 0 28" fill="none" stroke="rgba(148,163,184,0.08)" stroke-width="1"/>
          </pattern>
        </defs>
        <rect x="8" y="8" width="804" height="459" rx="18" fill="#09101f" stroke="rgba(148,163,184,0.2)" />
        <rect x="8" y="8" width="804" height="459" rx="18" fill="url(#swGrid)" />

        <text x="30" y="34" fill="#64748b" font-family="JetBrains Mono, monospace" font-size="11" letter-spacing="1.4">SYSTEM ARCHITECTURE • CLICK ANY MODULE</text>

        <!-- Animated connection beams -->
        ${edges.map(([d, col]) => `
          <path d="${d}" fill="none" stroke="rgba(148,163,184,0.2)" stroke-width="2" />
          <path d="${d}" fill="none" stroke="${col}" stroke-width="2.2" class="flow-line" opacity="0.85" />
        `).join('')}

        ${nodes.map((n) => {
          const req = map[n.id];
          const st = req?.status || 'missing';
          const c = COLOR[st];
          const sel = selectedId === n.id;
          return `
            <g class="bp-node" data-comp="${n.id}" role="button" tabindex="0" aria-label="${esc(n.title)} — ${statusLabel(st)}">
              <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="14"
                    fill="${c.fill}" stroke="${sel ? '#e0f2fe' : c.stroke}" stroke-width="${sel ? 3 : 1.8}" />
              <rect x="${n.x + 14}" y="${n.y + 13}" width="84" height="20" rx="10"
                    fill="rgba(5,8,17,0.75)" stroke="${c.stroke}" stroke-width="1" />
              <text x="${n.x + 24}" y="${n.y + 27}" fill="${c.text}" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700">
                ${statusSymbol(st)} ${statusLabel(st).toUpperCase()}
              </text>
              <text x="${n.x + 14}" y="${n.y + 58}" fill="#f1f5f9" font-family="Space Grotesk, sans-serif" font-size="15" font-weight="700">${esc(n.title)}</text>
              <text x="${n.x + 14}" y="${n.y + 79}" fill="#94a3b8" font-family="Inter, sans-serif" font-size="11.5">${esc(n.sub)}</text>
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
