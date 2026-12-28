// Final Project Brief Studio — Editable document, Copy plain text, and PDF Export
import { statusSymbol } from './icons.js';

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildDefaultDeliverables(project) {
  return (project.requirements || [])
    .map((r) => `- [ ] ${r.component_name} — ${r.status === 'confirmed' ? 'Confirmed' : 'To be confirmed'}`)
    .join('\n');
}

export function buildDefaultQuestions(project) {
  const open = (project.requirements || []).filter((r) => r.status !== 'confirmed');
  if (!open.length) return 'No open clarification questions — all requirements confirmed.';
  return open.map((r, i) => `${i + 1}. [${r.component_name}] ${r.suggested_question}`).join('\n');
}

export function renderBriefStudio({ host, project }) {
  const ov = project.brief_overrides || {};
  const reqs = project.requirements || [];
  const confirmed = reqs.filter((r) => r.status === 'confirmed');
  const unclear = reqs.filter((r) => r.status === 'unclear');
  const missing = reqs.filter((r) => r.status === 'missing');
  const sum = project.summary || {};

  host.innerHTML = `
    <div class="brief-card glass-panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
        <div>
          <span class="eyebrow">${esc(project.category_name)}</span>
          <h2 style="margin-bottom:2px">${esc(project.title)}</h2>
          <div class="muted-note">${project.client_name ? `Client: ${esc(project.client_name)} • ` : ''}Brief Clarity: <strong>${sum.completeness_percent || 0}%</strong> (${sum.confirmed || 0} confirmed / ${sum.unclear || 0} unclear / ${sum.missing || 0} missing)</div>
        </div>
        <span class="analysis-mode-tag ${project.analysis_mode}">${project.analysis_mode === 'gemini' ? 'Gemini AI Verified' : 'Demo Mode'}</span>
      </div>
    </div>

    <div class="brief-card glass-panel">
      <h2>1. Project Overview <small class="muted-note">(Editable)</small></h2>
      <textarea class="brief-editable" id="br-edit-overview">${esc(ov.project_overview ?? project.project_overview ?? '')}</textarea>
    </div>

    <div class="brief-card glass-panel">
      <h2><span class="text-confirmed">✓</span> 2. Confirmed Requirements (${confirmed.length})</h2>
      <div class="brief-req-list">
        ${confirmed.length
          ? confirmed.map((r) => `
              <div class="brief-req-row confirmed">
                <strong>${esc(r.requirement_id)} • ${esc(r.component_name)}</strong>
                <div style="color:var(--text-secondary);margin-top:3px">${esc(r.ai_interpretation)}</div>
                ${r.original_statement ? `<div style="font-size:0.78rem;color:#6ee7b7;margin-top:4px"><em>Evidence: “${esc(r.original_statement)}”</em></div>` : ''}
              </div>
            `).join('')
          : `<p class="muted-note">No requirements are fully confirmed yet. Clarify items in the workspace to lock agreed scope.</p>`
        }
      </div>
    </div>

    <div class="brief-card glass-panel">
      <h2><span class="text-unclear">▲</span> 3. Unclear Requirements — To Be Confirmed (${unclear.length})</h2>
      <div class="brief-req-list">
        ${unclear.length
          ? unclear.map((r) => `
              <div class="brief-req-row unclear">
                <strong>${esc(r.requirement_id)} • ${esc(r.component_name)}</strong>
                <div style="color:var(--text-secondary);margin-top:3px">To be confirmed: ${esc(r.missing_information)}</div>
                ${r.original_statement ? `<div style="font-size:0.78rem;color:#fde68a;margin-top:4px"><em>Ambiguous phrase: “${esc(r.original_statement)}”</em></div>` : ''}
              </div>
            `).join('')
          : `<p class="muted-note">No unclear items remaining.</p>`
        }
      </div>
    </div>

    <div class="brief-card glass-panel">
      <h2><span class="text-missing">✕</span> 4. Missing Requirements — To Be Confirmed (${missing.length})</h2>
      <div class="brief-req-list">
        ${missing.length
          ? missing.map((r) => `
              <div class="brief-req-row missing">
                <strong>${esc(r.requirement_id)} • ${esc(r.component_name)}</strong>
                <div style="color:var(--text-secondary);margin-top:3px">Not mentioned by client — To be confirmed: ${esc(r.missing_information)}</div>
              </div>
            `).join('')
          : `<p class="muted-note">No missing items remaining.</p>`
        }
      </div>
    </div>

    <div class="brief-card glass-panel">
      <h2>5. Deliverables Checklist <small class="muted-note">(Editable)</small></h2>
      <textarea class="brief-editable" id="br-edit-deliverables" rows="7">${esc(ov.deliverables ?? buildDefaultDeliverables(project))}</textarea>
    </div>

    <div class="brief-card glass-panel">
      <h2>6. Client Clarification Questions <small class="muted-note">(Editable)</small></h2>
      <textarea class="brief-editable" id="br-edit-questions" rows="7">${esc(ov.questions ?? buildDefaultQuestions(project))}</textarea>
    </div>

    <div class="brief-card glass-panel" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px">
      <div>
        <h2>7. Deadlines &amp; Constraints</h2>
        <textarea class="brief-editable" id="br-edit-deadlines" rows="4">${esc(ov.deadlines_constraints ?? project.deadlines_constraints ?? 'To be confirmed.')}</textarea>
      </div>
      <div>
        <h2>8. Responsibilities</h2>
        <textarea class="brief-editable" id="br-edit-responsibilities" rows="4">${esc(ov.responsibilities ?? project.responsibilities ?? 'To be confirmed.')}</textarea>
      </div>
    </div>
  `;
}

export function collectBriefEdits() {
  return {
    project_overview: document.getElementById('br-edit-overview')?.value ?? '',
    deliverables: document.getElementById('br-edit-deliverables')?.value ?? '',
    questions: document.getElementById('br-edit-questions')?.value ?? '',
    deadlines_constraints: document.getElementById('br-edit-deadlines')?.value ?? '',
    responsibilities: document.getElementById('br-edit-responsibilities')?.value ?? '',
  };
}

export function buildBriefPlainText(project) {
  const edits = collectBriefEdits();
  const reqs = project.requirements || [];
  const line = (r) => `- ${statusSymbol(r.status)} ${r.requirement_id} ${r.component_name} [${r.status.toUpperCase()}]: ${r.status === 'confirmed' ? r.ai_interpretation : `To be confirmed — ${r.missing_information}`}`;
  return [
    `BRIEFREADY PROJECT BRIEF: ${project.title}`,
    `Category: ${project.category_name}`,
    project.client_name ? `Client: ${project.client_name}` : '',
    `Brief Clarity: ${project.summary?.completeness_percent || 0}% (requirement completeness, not project completion)`,
    '',
    '1. PROJECT OVERVIEW',
    edits.project_overview,
    '',
    '2. REQUIREMENTS BREAKDOWN',
    ...reqs.map(line),
    '',
    '3. DELIVERABLES CHECKLIST',
    edits.deliverables,
    '',
    '4. CLIENT CLARIFICATION QUESTIONS',
    edits.questions,
    '',
    '5. DEADLINES & CONSTRAINTS',
    edits.deadlines_constraints,
    '',
    '6. RESPONSIBILITIES',
    edits.responsibilities,
  ].filter(Boolean).join('\n');
}
