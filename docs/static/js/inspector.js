// Component Inspection Side Panel + Clarification Management + History
import { statusSymbol, statusLabel } from './icons.js';

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderInspector({ project, requirement, onCopyQuestion, onSaveClarification, onQuickStatus }) {
  const emptyEl = document.getElementById('inspector-empty');
  const contentEl = document.getElementById('inspector-content');

  if (!requirement) {
    emptyEl.hidden = false;
    contentEl.hidden = true;
    contentEl.innerHTML = '';
    return;
  }

  emptyEl.hidden = true;
  contentEl.hidden = false;

  const st = requirement.status || 'missing';
  const hasQuote = Boolean(requirement.original_statement && requirement.original_statement.trim());
  const history = (project.clarifications || []).filter(
    (c) => c.requirement_id === requirement.requirement_id || c.component_id === requirement.component_id
  );

  contentEl.innerHTML = `
    <div class="insp-head">
      <div class="insp-id-row">
        <span class="req-id-badge">${esc(requirement.requirement_id)}</span>
        <span class="status-chip chip-${st}">${statusSymbol(st)} ${statusLabel(st)}</span>
      </div>
      <h2>${esc(requirement.component_name)}</h2>
      <div class="quick-status-row" role="group" aria-label="Update requirement status">
        <button type="button" class="s-confirmed ${st === 'confirmed' ? 'active' : ''}" data-quick-status="confirmed">✓ Confirmed</button>
        <button type="button" class="s-unclear ${st === 'unclear' ? 'active' : ''}" data-quick-status="unclear">▲ Unclear</button>
        <button type="button" class="s-missing ${st === 'missing' ? 'active' : ''}" data-quick-status="missing">✕ Missing</button>
      </div>
    </div>

    <div class="insp-section">
      <span class="insp-label">Original Client Statement</span>
      ${hasQuote
        ? `<blockquote class="insp-quote ${st}">“${esc(requirement.original_statement)}”</blockquote>`
        : `<p class="insp-quote missing">Not mentioned in the client’s original message.</p>`
      }
    </div>

    <div class="insp-section">
      <span class="insp-label">AI Interpretation</span>
      <p class="insp-text">${esc(requirement.ai_interpretation)}</p>
    </div>

    <div class="insp-section">
      <span class="insp-label">What Needs Clarification?</span>
      <p class="insp-text">${esc(requirement.missing_information || 'None — clearly specified.')}</p>
    </div>

    <div class="insp-section">
      <span class="insp-label">Why Is This Important?</span>
      <p class="insp-text">${esc(requirement.why_important)}</p>
    </div>

    <div class="question-box">
      <span class="insp-label" style="color:#7dd3fc">Suggested Client Question</span>
      <p id="insp-question-text">${esc(requirement.suggested_question)}</p>
      <button type="button" class="btn btn-primary btn-sm" id="copy-question-btn" style="width:100%">
        Copy Question for Client
      </button>
    </div>

    <div class="clarification-box">
      <span class="insp-label">Add Clarification from Client</span>
      <form class="clarification-form" id="clarification-form">
        <textarea id="clr-response-input" placeholder="Paste the client's reply here (original brief stays preserved separately)…"></textarea>
        <div style="display:flex;gap:8px;align-items:center">
          <select id="clr-status-select" aria-label="Updated status after clarification" style="flex:1">
            <option value="confirmed" ${st !== 'confirmed' ? 'selected' : ''}>Mark as GREEN — Confirmed</option>
            <option value="unclear">Keep YELLOW — Still Unclear</option>
            <option value="missing">Keep RED — Still Missing</option>
          </select>
          <button type="submit" class="btn btn-glass btn-sm">Save</button>
        </div>
      </form>

      ${history.length ? `
        <div class="history-list">
          <span class="insp-label" style="margin-top:8px">Clarification History (${history.length})</span>
          ${history.map((h) => `
            <div class="history-entry">
              <div class="history-entry-meta">${esc(h.previous_status.toUpperCase())} → ${esc(h.new_status.toUpperCase())} • ${esc((h.recorded_at || '').slice(0, 16).replace('T', ' '))}</div>
              <div>“${esc(h.response)}”</div>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;

  contentEl.querySelector('#copy-question-btn').addEventListener('click', () => {
    onCopyQuestion(requirement.suggested_question);
  });

  contentEl.querySelectorAll('[data-quick-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onQuickStatus(requirement.component_id, btn.dataset.quickStatus);
    });
  });

  contentEl.querySelector('#clarification-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const response = contentEl.querySelector('#clr-response-input').value.trim();
    const newStatus = contentEl.querySelector('#clr-status-select').value;
    if (!response) {
      contentEl.querySelector('#clr-response-input').focus();
      return;
    }
    onSaveClarification({
      requirement_id: requirement.requirement_id,
      component_id: requirement.component_id,
      response,
      new_status: newStatus,
    });
  });
}
