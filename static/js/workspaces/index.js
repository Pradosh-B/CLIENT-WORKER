// Dispatcher mapping workspace_type -> interactive visual renderer
import { renderWebsiteWorkspace } from './website.js';
import { renderHouse3DWorkspace } from './house3d.js';
import { renderInterior3DWorkspace } from './interior3d.js';
import { renderGraphicWorkspace } from './graphic.js';
import { renderSoftwareWorkspace } from './software.js';
import { renderConstructionWorkspace } from './construction.js';
import { renderEventWorkspace } from './event.js';
import { renderCustomWorkspace } from './custom.js';

const RENDERERS = {
  website: { fn: renderWebsiteWorkspace, label: 'Interactive Website Browser Mockup' },
  house3d: { fn: renderHouse3DWorkspace, label: 'Interactive 3D Architectural House Model' },
  interior3d: { fn: renderInterior3DWorkspace, label: 'Interactive 3D Interior Room Model' },
  graphic: { fn: renderGraphicWorkspace, label: 'Interactive Graphic Design Artboard' },
  software: { fn: renderSoftwareWorkspace, label: 'Interactive Software Architecture Blueprint' },
  construction: { fn: renderConstructionWorkspace, label: 'Interactive Construction Site Blueprint' },
  event: { fn: renderEventWorkspace, label: 'Interactive Event Venue Floorplan' },
  custom: { fn: renderCustomWorkspace, label: 'Adaptive Modular Requirement Matrix' },
};

let activeCleanup = null;

export function mountWorkspace(opts) {
  if (typeof activeCleanup === 'function') {
    activeCleanup();
    activeCleanup = null;
  }
  const entry = RENDERERS[opts.project.workspace_type] || RENDERERS.custom;
  const titleEl = document.getElementById('ws-visual-title');
  if (titleEl) titleEl.textContent = entry.label;
  activeCleanup = entry.fn(opts) || null;
}

export function unmountWorkspace() {
  if (typeof activeCleanup === 'function') {
    activeCleanup();
    activeCleanup = null;
  }
}
