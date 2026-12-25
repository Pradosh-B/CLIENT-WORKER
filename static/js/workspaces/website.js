// Interactive Browser Mockup Workspace for Website Designing / Development
import { statusSymbol, statusLabel } from '../icons.js';

function reqMap(requirements) {
  const m = {};
  for (const r of requirements) m[r.component_id] = r;
  return m;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function badge(req) {
  const s = req?.status || 'missing';
  return `<span class="comp-tag ${s}">${statusSymbol(s)} ${statusLabel(s)}</span>`;
}

function cls(req, selectedId, extra = '') {
  const s = req?.status || 'missing';
  const sel = req && req.component_id === selectedId ? 'is-selected' : '';
  return `br-comp wm-block is-${s} ${sel} ${extra}`.trim();
}

export function renderWebsiteWorkspace({ host, controls, project, selectedId, onSelect }) {
  let viewport = host.dataset.viewport || 'desktop';
  const map = reqMap(project.requirements || []);
  const slug = (project.title || 'project').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 20) || 'client-site';

  controls.innerHTML = `
    <button type="button" class="ctrl-btn ${viewport === 'desktop' ? 'active' : ''}" data-vp="desktop">Desktop</button>
    <button type="button" class="ctrl-btn ${viewport === 'tablet' ? 'active' : ''}" data-vp="tablet">Tablet</button>
    <button type="button" class="ctrl-btn ${viewport === 'mobile' ? 'active' : ''}" data-vp="mobile">Mobile</button>
  `;

  controls.querySelectorAll('[data-vp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewport = btn.dataset.vp;
      host.dataset.viewport = viewport;
      const wrap = host.querySelector('.web-mockup-wrap');
      if (wrap) wrap.className = `web-mockup-wrap vp-${viewport}`;
      controls.querySelectorAll('[data-vp]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  const extraReqs = (project.requirements || []).filter((r) => r.is_extra);

  host.innerHTML = `
    <div class="web-mockup-wrap vp-${viewport}">
      <div class="browser-frame">
        <div class="browser-chrome">
          <div class="chrome-dots"><span></span><span></span><span></span></div>
          <div class="browser-url">https://${escapeHtml(slug)}.com</div>
          <button type="button" class="ctrl-btn br-comp is-${map.responsive?.status || 'missing'} ${selectedId === 'responsive' ? 'is-selected' : ''}" data-comp="responsive">
            ${statusSymbol(map.responsive?.status || 'missing')} Responsive
          </button>
        </div>

        <div class="browser-viewport">
          <!-- Design Direction Strip -->
          <div class="${cls(map.design_direction, selectedId, 'wm-design-strip')}" data-comp="design_direction" role="button" tabindex="0">
            <div>
              <strong>Design Direction &amp; Visual Theme</strong>
              <div style="font-size:0.72rem;color:var(--text-muted)">Typography, colour palette, mood references</div>
            </div>
            <div class="wm-swatches" aria-hidden="true">
              <i style="background:#0f172a"></i>
              <i style="background:#38bdf8"></i>
              <i style="background:#10b981"></i>
              <i style="background:#f1f5f9"></i>
            </div>
            ${badge(map.design_direction)}
          </div>

          <!-- Header / Navigation / Login -->
          <div class="wm-row-header">
            <div class="${cls(map.header, selectedId, 'wm-header')}" data-comp="header" role="button" tabindex="0">
              <span>◆</span>
              <span>Header &amp; Logo</span>
              ${badge(map.header)}
            </div>
            <div class="${cls(map.navigation, selectedId, 'wm-nav')}" data-comp="navigation" role="button" tabindex="0">
              <span>Home</span><span>Shop</span><span>About</span><span>Contact</span>
              ${badge(map.navigation)}
            </div>
            <div class="${cls(map.login, selectedId, 'wm-login')}" data-comp="login" role="button" tabindex="0">
              <span>● Login / Account</span>
              ${badge(map.login)}
            </div>
          </div>

          <!-- Hero -->
          <div class="${cls(map.hero, selectedId, 'wm-hero')}" data-comp="hero" role="button" tabindex="0">
            <h4>Hero Section — Primary Value Proposition</h4>
            <p>Above-the-fold headline, featured visual or banner media, and main call-to-action button.</p>
            <span class="wm-cta-mock">Primary CTA Button →</span>
            ${badge(map.hero)}
          </div>

          <!-- Homepage Content + About -->
          <div class="wm-row-2">
            <div class="${cls(map.homepage, selectedId)}" data-comp="homepage" role="button" tabindex="0">
              <strong>Homepage Sections</strong>
              <div class="wm-skeleton-lines">
                <i style="width:88%"></i>
                <i style="width:72%"></i>
                <i style="width:60%"></i>
              </div>
              ${badge(map.homepage)}
            </div>
            <div class="${cls(map.about, selectedId)}" data-comp="about" role="button" tabindex="0">
              <strong>About Section</strong>
              <div class="wm-skeleton-lines">
                <i style="width:90%"></i>
                <i style="width:64%"></i>
              </div>
              ${badge(map.about)}
            </div>
          </div>

          <!-- Products + Payment Gateway -->
          <div class="wm-row-3">
            <div class="${cls(map.products, selectedId)}" data-comp="products" role="button" tabindex="0">
              <strong>Product / Catalog Section</strong>
              <div class="wm-product-grid">
                <div class="wm-prod-card">SKU #01</div>
                <div class="wm-prod-card">SKU #02</div>
                <div class="wm-prod-card">SKU #03</div>
              </div>
              ${badge(map.products)}
            </div>
            <div class="${cls(map.payment, selectedId, 'wm-payment-box')}" data-comp="payment" role="button" tabindex="0">
              <strong>Payment Gateway &amp; Checkout</strong>
              <div style="font-size:0.72rem;color:var(--text-muted)">Provider, currencies, tax &amp; refunds</div>
              <div class="wm-card-chips">
                <span>Stripe?</span><span>PayPal?</span><span>Apple Pay?</span>
              </div>
              ${badge(map.payment)}
            </div>
          </div>

          <!-- Contact + Footer -->
          <div class="wm-row-2">
            <div class="${cls(map.contact, selectedId)}" data-comp="contact" role="button" tabindex="0">
              <strong>Contact &amp; Lead Form</strong>
              <div style="font-size:0.72rem;color:var(--text-muted);margin-top:4px">Name • Email • Message → CRM / Inbox</div>
              ${badge(map.contact)}
            </div>
            <div class="${cls(map.footer, selectedId)}" data-comp="footer" role="button" tabindex="0">
              <strong>Footer &amp; Legal Links</strong>
              <div style="font-size:0.72rem;color:var(--text-muted);margin-top:4px">Privacy • Terms • Social • Newsletter</div>
              ${badge(map.footer)}
            </div>
          </div>

          ${extraReqs.length ? `
            <div class="wm-row-2" style="margin-top:4px">
              ${extraReqs.map((er) => `
                <div class="${cls(er, selectedId)}" data-comp="${escapeHtml(er.component_id)}" role="button" tabindex="0">
                  <strong>${escapeHtml(er.component_name)}</strong>
                  <div style="font-size:0.72rem;color:var(--text-muted)">Additional requirement extracted</div>
                  ${badge(er)}
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      </div>
    </div>
  `;

  host.querySelectorAll('[data-comp]').forEach((el) => {
    const pick = () => onSelect(el.dataset.comp);
    el.addEventListener('click', pick);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        pick();
      }
    });
  });

  return () => {};
}
