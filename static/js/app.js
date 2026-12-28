// BRIRE Main SPA Controller
import { initAmbientCanvas } from './ambient.js';
import { getIcon, statusSymbol, statusLabel } from './icons.js';
import { mountWorkspace, unmountWorkspace } from './workspaces/index.js';
import { renderInspector } from './inspector.js';
import { renderBriefStudio, collectBriefEdits, buildBriefPlainText } from './brief.js';

const state = {
  categories: [],
  projects: [],
  engine: { gemini_configured: false, mode: 'demo', model: 'demo-heuristic-v1' },
  selectedCategoryId: null,
  currentProject: null,
  selectedComponentId: null,
  activeFilter: 'all',
  uploadMeta: { source_file_type: 'PASTE', source_file_name: '' },
};

const views = {
  home: document.getElementById('view-home'),
  categories: document.getElementById('view-categories'),
  input: document.getElementById('view-input'),
  workspace: document.getElementById('view-workspace'),
  brief: document.getElementById('view-brief'),
};

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toast(message, type = 'info') {
  const host = document.getElementById('toast-host');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const sym = type === 'success' ? '✓' : type === 'error' ? '✕' : type === 'warn' ? '▲' : '●';
  el.innerHTML = `<span aria-hidden="true">${sym}</span><span>${esc(message)}</span>`;
  host.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(10px)';
    el.style.transition = 'opacity 0.25s, transform 0.25s';
    setTimeout(() => el.remove(), 260);
  }, 3400);
}

async function api(path, options = {}) {
  const apiBaseUrl = String(window.BRIRE_API_BASE_URL || '').replace(/\/+$/, '');
  if (apiBaseUrl) {
    const url = `${apiBaseUrl}${path}`;
    const res = await fetch(url, options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }
  if (window.location.hostname.endsWith('.github.io')) {
    return staticApi(path, options);
  }
  const res = await fetch(path, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

const STATIC_PROJECTS_KEY = 'briefready-static-projects';

function staticProjects() {
  const saved = localStorage.getItem(STATIC_PROJECTS_KEY);
  if (saved) return JSON.parse(saved);
  return [];
}

function saveStaticProjects(projects) {
  localStorage.setItem(STATIC_PROJECTS_KEY, JSON.stringify(projects));
}

async function staticApi(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();

  if (path === '/api/health') {
    return { ok: true, engine: { gemini_configured: false, mode: 'demo', model: 'demo-heuristic-v1' } };
  }

  if (path === '/api/categories') {
    const response = await fetch('./data/categories.json');
    const data = await response.json();
    return { categories: data };
  }

  if (path === '/api/projects' && method === 'GET') {
    if (!localStorage.getItem(STATIC_PROJECTS_KEY)) {
      try {
        const response = await fetch('./data/projects.json');
        saveStaticProjects(await response.json());
      } catch (_) {
        saveStaticProjects([]);
      }
    }
    return { projects: staticProjects() };
  }

  if (/^\/api\/projects\/[^/]+$/.test(path) && method === 'GET') {
    const projectId = path.split('/').pop();
    const project = staticProjects().find((item) => item.id === projectId);
    if (!project) throw new Error('Project not found.');
    return { project };
  }

  if (path === '/api/analyze' && method === 'POST') {
    const payload = JSON.parse(options.body || '{}');
    const categories = await staticApi('/api/categories');
    const category = categories.categories.find((item) => item.id === payload.category_id);
    if (!category) throw new Error('Please select a valid category.');
    const project = {
      id: `proj_${Date.now().toString(36)}`,
      title: payload.title || `${category.short_name} Brief`,
      client_name: payload.client_name || '',
      category_id: category.id,
      category_name: category.name,
      workspace_type: category.workspace_type,
      original_request: payload.original_request,
      source_file_type: payload.source_file_type || 'PASTE',
      source_file_name: payload.source_file_name || '',
      analysis_mode: 'demo',
      analysis_model: 'demo-heuristic-v1',
      analysis_note: 'Static demonstration mode for GitHub Pages.',
      project_overview: category.description,
      deadlines_constraints: 'Review the original request and confirm deadlines.',
      responsibilities: 'Client responsibilities and approvals remain to be confirmed.',
      requirements: category.components.map((component) => {
        const quoted = payload.original_request.toLowerCase();
        const mentioned = quoted.includes(component.name.toLowerCase());
        return {
          requirement_id: `req_${component.id}`,
          component_id: component.id,
          component_name: component.name,
          group: component.group,
          status: mentioned ? 'confirmed' : 'missing',
          ai_interpretation: mentioned ? 'Mentioned in the client request.' : 'Not clearly identified in the client request.',
          missing_information: mentioned ? '' : 'Clarify this requirement with the client.',
          evidence_quote: mentioned ? payload.original_request : '',
        };
      }),
      clarifications: [],
      updated_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };
    saveStaticProjects([project, ...staticProjects()]);
    return { ok: true, project };
  }

  if (path === '/api/upload' && method === 'POST') {
    throw new Error('File uploads require the local Flask server. Paste or load a sample brief on GitHub Pages.');
  }

  if (/^\/api\/projects\/[^/]+\/reanalyze$/.test(path) && method === 'POST') {
    const projectId = path.split('/')[3];
    const projects = staticProjects();
    const project = projects.find((item) => item.id === projectId);
    if (!project) throw new Error('Project not found.');
    project.analysis_mode = 'demo';
    project.analysis_model = 'demo-heuristic-v1';
    project.analysis_note = 'Static demonstration mode for GitHub Pages.';
    saveStaticProjects(projects);
    return { ok: true, project };
  }

  if (/^\/api\/projects\/[^/]+$/.test(path) && method === 'DELETE') {
    const projectId = path.split('/').pop();
    saveStaticProjects(staticProjects().filter((item) => item.id !== projectId));
    return { ok: true };
  }

  if (/^\/api\/projects\/[^/]+\/clarifications$/.test(path) && method === 'POST') {
    const projectId = path.split('/')[3];
    const payload = JSON.parse(options.body || '{}');
    const projects = staticProjects();
    const project = projects.find((item) => item.id === projectId);
    if (!project) throw new Error('Project not found.');
    const requirement = project.requirements?.find((item) =>
      item.requirement_id === payload.requirement_id || item.component_id === payload.component_id
    );
    if (requirement) requirement.status = payload.new_status || 'confirmed';
    saveStaticProjects(projects);
    return { ok: true, project };
  }

  if (/^\/api\/projects\/[^/]+\/requirements\/[^/]+\/status$/.test(path) && method === 'PATCH') {
    const parts = path.split('/');
    const projectId = parts[3];
    const componentId = parts[5];
    const payload = JSON.parse(options.body || '{}');
    const projects = staticProjects();
    const project = projects.find((item) => item.id === projectId);
    if (!project) throw new Error('Project not found.');
    const requirement = project.requirements?.find((item) =>
      item.component_id === componentId || item.requirement_id === componentId
    );
    if (!requirement) throw new Error('Component not found.');
    requirement.status = payload.status;
    saveStaticProjects(projects);
    return { ok: true, project };
  }

  if (/^\/api\/projects\/[^/]+\/brief$/.test(path) && ['PUT', 'POST'].includes(method)) {
    const projectId = path.split('/')[3];
    const payload = JSON.parse(options.body || '{}');
    const projects = staticProjects();
    const project = projects.find((item) => item.id === projectId);
    if (!project) throw new Error('Project not found.');
    project.brief_overrides = { ...(project.brief_overrides || {}), ...payload };
    saveStaticProjects(projects);
    return { ok: true, project };
  }

  throw new Error(`Static demo mode does not support ${method} ${path}`);
}

function navigateTo(viewName, focusSelector = null) {
  const apply = () => {
    Object.entries(views).forEach(([k, el]) => {
      const show = k === viewName;
      el.hidden = !show;
      el.classList.toggle('active', show);
    });

    document.querySelectorAll('.topnav .nav-link').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    if (viewName !== 'workspace') {
      unmountWorkspace();
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const focusTarget = () => {
    const sel = focusSelector || `#view-${viewName} h1`;
    document.querySelector(sel)?.focus();
  };

  if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const vt = document.startViewTransition(apply);
    vt.finished.finally(focusTarget);
  } else {
    apply();
    focusTarget();
  }
}

// ---------------- ENGINE STATUS ----------------
function renderEngineStatus() {
  const pill = document.getElementById('engine-pill');
  const txt = document.getElementById('engine-pill-text');
  const hint = document.getElementById('input-mode-hint');
  const live = state.engine.gemini_configured;
  pill.classList.toggle('is-live', live);
  pill.classList.toggle('is-demo', !live);
  txt.textContent = live ? `Gemini Live • ${state.engine.model}` : 'Demo Mode (No API Key)';
  if (hint) {
    hint.textContent = live
      ? `Live AI: ${state.engine.model}`
      : 'Demo Mode active — set GEMINI_API_KEY in .env for live AI';
  }
}

// ---------------- INTERACTIVE SPECULAR GLOW FOR CARDS ----------------
function bindCardGlow(container) {
  container.querySelectorAll('.cat-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      card.style.setProperty('--mx', `${x}%`);
      card.style.setProperty('--my', `${y}%`);
    });
  });
}

// ---------------- CATEGORIES ----------------
function renderHomeCategories() {
  const grid = document.getElementById('home-categories-grid');
  grid.innerHTML = state.categories.map((cat) => `
    <button type="button" class="cat-card" style="--cat-accent:${cat.accent}" data-quick-cat="${esc(cat.id)}">
      <div class="cat-card-top">
        <span class="cat-icon">${getIcon(cat.icon)}</span>
        <span class="cat-badge">${cat.components.length} checkpoints</span>
      </div>
      <h3>${esc(cat.short_name)}</h3>
      <p>${esc(cat.description)}</p>
      <div class="cat-meta">
        <span>${cat.workspace_type.toUpperCase()}</span>
        <span>Start →</span>
      </div>
    </button>
  `).join('');
  bindCardGlow(grid);
  grid.querySelectorAll('[data-quick-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectCategory(btn.dataset.quickCat);
      openInputView();
    });
  });
}

function renderSelectCategories() {
  const grid = document.getElementById('category-select-grid');
  grid.innerHTML = state.categories.map((cat) => {
    const sel = state.selectedCategoryId === cat.id;
    return `
      <button type="button" class="cat-card ${sel ? 'selected' : ''}" style="--cat-accent:${cat.accent}" data-cat-id="${esc(cat.id)}" aria-pressed="${sel}">
        <div class="cat-card-top">
          <span class="cat-icon">${getIcon(cat.icon)}</span>
          <span class="cat-badge">${sel ? '✓ Selected' : `${cat.components.length} checkpoints`}</span>
        </div>
        <h3>${esc(cat.name)}</h3>
        <p>${esc(cat.description)}</p>
        <div class="cat-meta">
          <span>Model: ${esc(cat.workspace_type)}</span>
          <span>${sel ? 'Ready' : 'Click to select'}</span>
        </div>
      </button>
    `;
  }).join('');
  bindCardGlow(grid);
  grid.querySelectorAll('[data-cat-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectCategory(btn.dataset.catId);
    });
  });
  updateCategoryFooter();
}

function selectCategory(catId) {
  state.selectedCategoryId = catId;
  renderSelectCategories();
}

function updateCategoryFooter() {
  const btn = document.getElementById('continue-to-input-btn');
  const hint = document.getElementById('category-selection-hint');
  const cat = state.categories.find((c) => c.id === state.selectedCategoryId);
  btn.disabled = !cat;
  hint.textContent = cat ? `Selected: ${cat.name}` : 'Choose a category card to continue.';
}

function openInputView() {
  const cat = state.categories.find((c) => c.id === state.selectedCategoryId);
  if (!cat) {
    navigateTo('categories');
    return;
  }
  const banner = document.getElementById('selected-cat-banner');
  banner.innerHTML = `<span style="color:${cat.accent}">${getIcon(cat.icon)}</span><span>${esc(cat.name)}</span>`;
  state.uploadMeta = { source_file_type: 'PASTE', source_file_name: '' };
  document.getElementById('upload-status-text').textContent = 'Extracts raw text verbatim up to 15 MB';
  navigateTo('input');
}

// ---------------- RECENT PROJECTS DASHBOARD ----------------
function renderProjectsDashboard() {
  const grid = document.getElementById('recent-projects-grid');
  if (!state.projects.length) {
    grid.innerHTML = `
      <div class="empty-projects">
        <h3>No projects verified yet</h3>
        <p>Start your first BRIRE analysis to see interactive visual models and track requirement clarity.</p>
        <button type="button" class="btn btn-primary" id="empty-start-btn">Start New Project →</button>
      </div>
    `;
    grid.querySelector('#empty-start-btn')?.addEventListener('click', () => navigateTo('categories'));
    return;
  }

  grid.innerHTML = state.projects.map((p) => {
    const s = p.summary || {};
    const total = s.total || 1;
    const cPct = ((s.confirmed || 0) / total) * 100;
    const uPct = ((s.unclear || 0) / total) * 100;
    const updated = (p.updated_at || '').slice(0, 10);
    return `
      <article class="project-card">
        <div class="project-card-head">
          <div>
            <h3>${esc(p.title)}</h3>
            <div class="project-card-cat">${esc(p.category_name)}</div>
          </div>
          <span class="analysis-mode-tag ${esc(p.analysis_mode)}">${p.analysis_mode === 'gemini' ? 'Gemini' : 'Demo'}</span>
        </div>
        <div class="project-card-bar" aria-label="Brief clarity breakdown">
          <div class="bar-seg-confirmed" style="width:${cPct}%"></div>
          <div class="bar-seg-unclear" style="width:${uPct}%"></div>
        </div>
        <div class="project-card-stats">
          <span class="text-confirmed">✓ ${s.confirmed || 0}</span>
          <span class="text-unclear">▲ ${s.unclear || 0}</span>
          <span class="text-missing">✕ ${s.missing || 0}</span>
          <span style="margin-left:auto;color:var(--accent-cyan)">${s.completeness_percent || 0}% clear</span>
        </div>
        <div class="project-card-foot">
          <span>Updated ${esc(updated)}</span>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn btn-ghost btn-xs" data-del-proj="${esc(p.id)}" title="Delete project">Delete</button>
            <button type="button" class="btn btn-glass btn-xs" data-open-proj="${esc(p.id)}">Open →</button>
          </div>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('[data-open-proj]').forEach((b) => {
    b.addEventListener('click', () => openProject(b.dataset.openProj));
  });
  grid.querySelectorAll('[data-del-proj]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!confirm('Delete this project permanently?')) return;
      try {
        await api(`/api/projects/${b.dataset.delProj}`, { method: 'DELETE' });
        toast('Project deleted.', 'info');
        await refreshProjects();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}

async function refreshProjects() {
  const data = await api('/api/projects');
  state.projects = data.projects || [];
  renderProjectsDashboard();
}

async function openProject(projectId) {
  try {
    const data = await api(`/api/projects/${projectId}`);
    state.currentProject = data.project;
    state.selectedComponentId = data.project.requirements?.[0]?.component_id || null;
    state.activeFilter = 'all';
    document.getElementById('nav-workspace-btn').hidden = false;
    document.getElementById('nav-brief-btn').hidden = false;
    renderWorkspace();
    navigateTo('workspace');
  } catch (err) {
    toast(err.message, 'error');
  }
}

// ---------------- SCANNING OVERLAY ----------------
function showScanner(show, label = 'Analysing Client Requirements…') {
  const ov = document.getElementById('scan-overlay');
  ov.hidden = !show;
  if (show) {
    document.getElementById('scan-title').textContent = label;
    const s1 = document.getElementById('scan-s1');
    const s2 = document.getElementById('scan-s2');
    const s3 = document.getElementById('scan-s3');
    [s1, s2, s3].forEach((el) => { el.className = 's-step'; });
    s1.classList.add('active');
    setTimeout(() => { s1.className = 's-step done'; s2.classList.add('active'); }, 450);
    setTimeout(() => { s2.className = 's-step done'; s3.classList.add('active'); }, 950);
  }
}

// ---------------- WORKSPACE RENDERING ----------------
function renderWorkspace() {
  const p = state.currentProject;
  if (!p) return;

  document.getElementById('ws-project-title').textContent = p.title;
  document.getElementById('ws-category-label').textContent = p.category_name;

  const modeTag = document.getElementById('ws-mode-tag');
  modeTag.className = `analysis-mode-tag ${p.analysis_mode}`;
  modeTag.textContent = p.analysis_mode === 'gemini' ? `Gemini AI (${p.analysis_model})` : 'Demonstration Mode';

  const notice = document.getElementById('ws-mode-notice');
  if (p.analysis_note) {
    notice.hidden = false;
    notice.className = `mode-notice ${p.analysis_mode === 'gemini' ? 'live' : ''}`;
    notice.innerHTML = `<span>${esc(p.analysis_note)}</span>`;
  } else {
    notice.hidden = true;
  }

  // KPI summary
  const s = p.summary || {};
  const total = s.total || (p.requirements?.length || 0);
  document.getElementById('kpi-total').textContent = total;
  document.getElementById('kpi-confirmed').textContent = s.confirmed || 0;
  document.getElementById('kpi-unclear').textContent = s.unclear || 0;
  document.getElementById('kpi-missing').textContent = s.missing || 0;
  document.getElementById('kpi-percent').textContent = `${s.completeness_percent || 0}%`;

  const denom = total || 1;
  document.getElementById('clarity-fill-confirmed').style.width = `${((s.confirmed || 0) / denom) * 100}%`;
  document.getElementById('clarity-fill-unclear').style.width = `${((s.unclear || 0) / denom) * 100}%`;

  document.querySelectorAll('[data-filter]').forEach((b) => {
    b.classList.toggle('active', b.dataset.filter === state.activeFilter);
  });
  document.getElementById('rail-reset-filter').hidden = state.activeFilter === 'all';

  renderChecklistRail();

  const host = document.getElementById('ws-canvas-host');
  const controls = document.getElementById('ws-visual-controls');
  mountWorkspace({
    host,
    controls,
    project: p,
    selectedId: state.selectedComponentId,
    onSelect: (compId) => {
      state.selectedComponentId = compId;
      renderWorkspace();
    },
  });

  renderActiveInspector();
}

function renderChecklistRail() {
  const p = state.currentProject;
  const list = document.getElementById('ws-component-list');
  const filtered = (p.requirements || []).filter((r) =>
    state.activeFilter === 'all' ? true : r.status === state.activeFilter
  );

  if (!filtered.length) {
    list.innerHTML = `<li style="padding:12px;font-size:0.8rem;color:var(--text-muted)">No items match this filter.</li>`;
    return;
  }

  list.innerHTML = filtered.map((r) => {
    const sel = r.component_id === state.selectedComponentId ? 'is-selected' : '';
    return `
      <li>
        <button type="button" class="rail-item status-${r.status} ${sel}" data-rail-comp="${esc(r.component_id)}">
          <span class="rail-sym" aria-hidden="true">${statusSymbol(r.status)}</span>
          <span class="rail-info">
            <span class="rail-name">${esc(r.component_name)}</span>
            <span class="rail-meta">${esc(r.requirement_id)} • ${statusLabel(r.status)}</span>
          </span>
        </button>
      </li>
    `;
  }).join('');

  list.querySelectorAll('[data-rail-comp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedComponentId = btn.dataset.railComp;
      renderWorkspace();
    });
  });
}

function renderActiveInspector() {
  const p = state.currentProject;
  const req = (p.requirements || []).find((r) => r.component_id === state.selectedComponentId) || null;
  renderInspector({
    project: p,
    requirement: req,
    onCopyQuestion: async (q) => {
      try {
        await navigator.clipboard.writeText(q);
        toast('Question copied — ready to send to your client!', 'success');
      } catch {
        toast('Clipboard unavailable — please select and copy manually.', 'warn');
      }
    },
    onQuickStatus: async (componentId, newStatus) => {
      try {
        const res = await api(`/api/projects/${p.id}/requirements/${componentId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus }),
        });
        state.currentProject = res.project;
        renderWorkspace();
        refreshProjects();
        toast(`Status updated to ${statusLabel(newStatus)}.`, 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    },
    onSaveClarification: async (payload) => {
      try {
        const res = await api(`/api/projects/${p.id}/clarifications`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        state.currentProject = res.project;
        renderWorkspace();
        refreshProjects();
        toast('Clarification recorded & visual status updated!', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    },
  });
}

// ---------------- EVENT BINDINGS ----------------
function bindEvents() {
  // Motion pause toggle (WCAG 2.2.2)
  const ambient = initAmbientCanvas();
  const motionBtn = document.getElementById('motion-toggle');
  const motionIcon = document.getElementById('motion-toggle-icon');
  const syncMotionBtn = () => {
    const p = ambient.isPaused();
    motionIcon.textContent = p ? '▶' : '❚❚';
    motionBtn.title = p ? 'Resume ambient motion' : 'Pause ambient motion';
    motionBtn.setAttribute('aria-label', motionBtn.title);
  };
  syncMotionBtn();
  motionBtn.addEventListener('click', () => {
    ambient.setPaused(!ambient.isPaused());
    syncMotionBtn();
  });

  // Top nav & brand
  document.getElementById('nav-brand').addEventListener('click', () => navigateTo('home'));
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.view;
      if (target === 'workspace' && state.currentProject) {
        renderWorkspace();
      } else if (target === 'brief' && state.currentProject) {
        renderBriefStudio({ host: document.getElementById('brief-content-host'), project: state.currentProject });
      }
      navigateTo(target);
    });
  });

  // Landing CTAs
  ['topbar-start-btn', 'hero-start-btn', 'home-explore-cats-btn', 'dashboard-new-btn'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => navigateTo('categories'));
  });
  document.getElementById('hero-how-btn').addEventListener('click', () => {
    document.getElementById('how-it-works-section').scrollIntoView({ behavior: 'smooth' });
  });
  const stage = document.getElementById('hero-stage');
  stage.addEventListener('click', () => navigateTo('categories'));
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigateTo('categories'); }
  });

  // Wizard flow
  document.getElementById('continue-to-input-btn').addEventListener('click', openInputView);
  document.getElementById('back-to-categories-btn').addEventListener('click', () => navigateTo('categories'));

  // File Upload Dropzone
  const dropzone = document.getElementById('upload-dropzone');
  const fileInput = document.getElementById('file-upload-input');
  const msgEl = document.getElementById('input-client-message');
  const charEl = document.getElementById('input-char-count');
  const statusEl = document.getElementById('upload-status-text');

  const updateChars = () => {
    charEl.textContent = `${msgEl.value.length.toLocaleString()} characters`;
  };
  msgEl.addEventListener('input', updateChars);

  const handleFile = async (file) => {
    if (!file) return;
    statusEl.textContent = `Parsing ${file.name}…`;
    const form = new FormData();
    form.append('file', file);
    try {
      const data = await api('/api/upload', { method: 'POST', body: form });
      msgEl.value = data.text;
      updateChars();
      state.uploadMeta = { source_file_type: data.file_type, source_file_name: data.filename };
      statusEl.textContent = `Loaded ${data.file_type}: ${data.filename} (${data.char_count.toLocaleString()} chars)`;
      toast(`Extracted verbatim text from ${data.filename}.`, 'success');
    } catch (err) {
      statusEl.textContent = 'Upload failed — please try TXT, PDF, or DOCX.';
      toast(err.message, 'error');
    }
  };

  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
  });
  fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));
  dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('is-dragging'); });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragging'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-dragging');
    handleFile(e.dataTransfer.files[0]);
  });

  // Load sample & clear
  document.getElementById('load-sample-btn').addEventListener('click', () => {
    const cat = state.categories.find((c) => c.id === state.selectedCategoryId);
    if (!cat) return;
    msgEl.value = cat.sample_request;
    const titleEl = document.getElementById('input-project-title');
    if (!titleEl.value.trim()) titleEl.value = `${cat.short_name} — Sample Client Brief`;
    state.uploadMeta = { source_file_type: 'SAMPLE', source_file_name: '' };
    updateChars();
    toast(`Loaded realistic ${cat.short_name} sample brief.`, 'info');
  });

  document.getElementById('clear-message-btn').addEventListener('click', () => {
    msgEl.value = '';
    state.uploadMeta = { source_file_type: 'PASTE', source_file_name: '' };
    statusEl.textContent = 'Extracts raw text verbatim up to 15 MB';
    updateChars();
  });

  // Analyse Requirements
  document.getElementById('analyze-btn').addEventListener('click', async () => {
    const text = msgEl.value.trim();
    if (!state.selectedCategoryId) {
      toast('Please select a category first.', 'warn');
      return;
    }
    if (text.length < 12) {
      toast('Please paste or upload a client request (at least 12 characters).', 'warn');
      msgEl.focus();
      return;
    }

    showScanner(true, state.engine.gemini_configured ? 'Running Gemini AI Verification…' : 'Running Demonstration Analysis…');
    try {
      const [res] = await Promise.all([
        api('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category_id: state.selectedCategoryId,
            original_request: text,
            title: document.getElementById('input-project-title').value.trim(),
            client_name: document.getElementById('input-client-name').value.trim(),
            ...state.uploadMeta,
          }),
        }),
        new Promise((r) => setTimeout(r, 1250)),
      ]);
      state.currentProject = res.project;
      state.selectedComponentId = res.project.requirements?.[0]?.component_id || null;
      state.activeFilter = 'all';
      document.getElementById('nav-workspace-btn').hidden = false;
      document.getElementById('nav-brief-btn').hidden = false;
      await refreshProjects();
      renderWorkspace();
      navigateTo('workspace');
      toast(
        res.project.analysis_mode === 'gemini'
          ? 'Gemini AI analysis complete!'
          : 'Demo Mode analysis complete — click any highlighted component!',
        'success'
      );
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      showScanner(false);
    }
  });

  // Workspace filters
  document.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      state.activeFilter = state.activeFilter === f ? 'all' : f;
      document.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('active', b.dataset.filter === state.activeFilter));
      document.getElementById('rail-reset-filter').hidden = state.activeFilter === 'all';
      renderChecklistRail();
    });
  });
  document.getElementById('rail-reset-filter').addEventListener('click', () => {
    state.activeFilter = 'all';
    document.querySelectorAll('[data-filter]').forEach((b) => b.classList.remove('active'));
    document.getElementById('rail-reset-filter').hidden = true;
    renderChecklistRail();
  });

  // Original Request Dialog (with light dismiss)
  const origDialog = document.getElementById('original-request-dialog');
  document.getElementById('ws-view-original-btn').addEventListener('click', () => {
    const p = state.currentProject;
    if (!p) return;
    document.getElementById('orig-dialog-meta').textContent =
      `Source: ${p.source_file_type || 'PASTE'}${p.source_file_name ? ` (${p.source_file_name})` : ''}  •  Preserved verbatim without edits`;
    document.getElementById('orig-dialog-text').textContent = p.original_request;
    origDialog.showModal();
  });
  document.getElementById('close-orig-dialog').addEventListener('click', () => origDialog.close());
  origDialog.addEventListener('click', (e) => {
    if (e.target === origDialog) origDialog.close();
  });

  // Re-analyse
  document.getElementById('ws-reanalyze-btn').addEventListener('click', async () => {
    const p = state.currentProject;
    if (!p) return;
    showScanner(true, 'Re-analysing Original Client Brief…');
    try {
      const res = await api(`/api/projects/${p.id}/reanalyze`, { method: 'POST' });
      state.currentProject = res.project;
      renderWorkspace();
      await refreshProjects();
      toast('Analysis refreshed from original brief.', 'success');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      showScanner(false);
    }
  });

  // Project Brief Studio
  document.getElementById('ws-open-brief-btn').addEventListener('click', () => {
    if (!state.currentProject) return;
    renderBriefStudio({ host: document.getElementById('brief-content-host'), project: state.currentProject });
    navigateTo('brief');
  });
  document.getElementById('brief-back-ws-btn').addEventListener('click', () => {
    if (!state.currentProject) return;
    renderWorkspace();
    navigateTo('workspace');
  });
  document.getElementById('brief-save-btn').addEventListener('click', async () => {
    const p = state.currentProject;
    if (!p) return;
    try {
      const edits = collectBriefEdits();
      const res = await api(`/api/projects/${p.id}/brief`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(edits),
      });
      state.currentProject = res.project;
      toast('Project brief edits saved!', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });
  document.getElementById('brief-copy-btn').addEventListener('click', async () => {
    if (!state.currentProject) return;
    try {
      await navigator.clipboard.writeText(buildBriefPlainText(state.currentProject));
      toast('Full project brief copied to clipboard!', 'success');
    } catch {
      toast('Clipboard access blocked.', 'warn');
    }
  });
  document.getElementById('brief-pdf-btn').addEventListener('click', async () => {
    const p = state.currentProject;
    if (!p) return;
    // Save latest edits before exporting PDF
    try {
      const edits = collectBriefEdits();
      await api(`/api/projects/${p.id}/brief`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(edits),
      });
      if (window.location.hostname.endsWith('.github.io')) {
        toast('Opening printable PDF view…', 'success');
        window.print();
      } else {
        window.location.href = `/api/projects/${p.id}/export-pdf`;
        toast('Generating & downloading PDF brief…', 'success');
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  });
}

// ---------------- BOOTSTRAP ----------------
async function init() {
  bindEvents();
  try {
    const [health, cats, projs] = await Promise.all([
      api('/api/health'),
      api('/api/categories'),
      api('/api/projects'),
    ]);
    state.engine = health.engine || state.engine;
    state.categories = cats.categories || [];
    state.projects = projs.projects || [];
    renderEngineStatus();
    renderHomeCategories();
    renderSelectCategories();
    renderProjectsDashboard();
  } catch (err) {
    toast(`Failed to load BRIRE backend: ${err.message}`, 'error');
  }
}

init();
