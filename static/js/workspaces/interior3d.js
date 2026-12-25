// Interactive 3D Interior Room Model (Three.js + Raycasting + Day/Night Lighting + Projected Pins)
import { statusSymbol } from '../icons.js';

const STATUS_HEX = {
  confirmed: 0x10b981,
  unclear: 0xf59e0b,
  missing: 0xef4444,
};

function makeMat(hex, opacity = 0.94, emissive = 0.2) {
  return new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: emissive,
    roughness: 0.45,
    metalness: 0.1,
    transparent: opacity < 1,
    opacity,
  });
}

export function renderInterior3DWorkspace({ host, controls, project, selectedId, onSelect }) {
  if (typeof THREE === 'undefined') {
    host.innerHTML = `<div style="padding:32px;text-align:center;color:var(--text-muted)">3D engine unavailable.</div>`;
    return () => {};
  }

  const map = {};
  for (const r of project.requirements || []) map[r.component_id] = r;
  const statusOf = (id) => map[id]?.status || 'missing';
  const colorOf = (id) => STATUS_HEX[statusOf(id)] || STATUS_HEX.missing;
  const boost = (id) => (selectedId === id ? 0.58 : statusOf(id) === 'missing' ? 0.34 : 0.18);

  let autoRotate = host.dataset.autoRotate !== 'false';
  let cozyNight = host.dataset.cozyNight === 'true';

  controls.innerHTML = `
    <button type="button" class="ctrl-btn ${autoRotate ? 'active' : ''}" id="i3d-rotate">Auto-Orbit</button>
    <button type="button" class="ctrl-btn ${cozyNight ? 'active' : ''}" id="i3d-mood">${cozyNight ? 'Movie Night' : 'Daylight'}</button>
  `;

  host.innerHTML = `
    <div class="three-host" id="interior-three-host">
      <div class="three-overlay-labels" id="interior-pins"></div>
      <div class="three-hud">Drag to orbit room • Scroll to zoom • Click furniture, walls, lighting, window or decor</div>
    </div>
  `;

  const container = host.querySelector('#interior-three-host');
  const pinsLayer = host.querySelector('#interior-pins');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(cozyNight ? 0x070a14 : 0x101c31);

  const w = container.clientWidth || 720;
  const h = container.clientHeight || 500;
  const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.insertBefore(renderer.domElement, pinsLayer);

  const hemi = new THREE.HemisphereLight(cozyNight ? 0x818cf8 : 0xffffff, 0x1e293b, cozyNight ? 0.5 : 1.0);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xfff7ed, cozyNight ? 0.45 : 1.1);
  dir.position.set(10, 14, 12);
  scene.add(dir);
  const lampGlow = new THREE.PointLight(0xffd28a, cozyNight ? 2.4 : 0.8, 12);
  lampGlow.position.set(-2.9, 2.5, -1.6);
  scene.add(lampGlow);

  const pickables = [];
  const reg = (m, id) => { m.userData.compId = id; pickables.push(m); return m; };

  // Flooring + Rug
  const floor = reg(new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.28, 6.8), makeMat(colorOf('flooring'), 0.92, boost('flooring'))), 'flooring');
  floor.position.set(0, 0.14, 0);
  scene.add(floor);
  const rug = reg(new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, 3.1), makeMat(0x94a3b8, 0.72, 0.12)), 'flooring');
  rug.position.set(0.2, 0.31, 0.4);
  scene.add(rug);

  // Back Wall (Feature wall design)
  const backWall = reg(new THREE.Mesh(new THREE.BoxGeometry(8.4, 4.1, 0.26), makeMat(colorOf('walls'), 0.9, boost('walls'))), 'walls');
  backWall.position.set(0, 2.33, -3.27);
  scene.add(backWall);

  // Left Wall with Window Opening
  const leftWall = reg(new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.1, 6.8), makeMat(colorOf('walls'), 0.85, boost('walls'))), 'walls');
  leftWall.position.set(-4.07, 2.33, 0);
  scene.add(leftWall);

  // Window Treatments (Curtains + Glass)
  const windowGlass = reg(new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.4, 3.1), makeMat(colorOf('windows'), 0.62, boost('windows') + 0.22)), 'windows');
  windowGlass.position.set(-3.98, 2.35, 0.2);
  scene.add(windowGlass);

  // L-shaped Sofa + Armchair + Coffee Table (Furniture)
  const sofaMain = reg(new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.75, 1.15), makeMat(colorOf('furniture'), 0.95, boost('furniture'))), 'furniture');
  sofaMain.position.set(0.4, 0.68, -1.65);
  scene.add(sofaMain);
  const sofaBack = reg(new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.95, 0.28), makeMat(colorOf('furniture'), 0.95, boost('furniture'))), 'furniture');
  sofaBack.position.set(0.4, 1.25, -2.1);
  scene.add(sofaBack);
  const sofaChaise = reg(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.75, 1.65), makeMat(colorOf('furniture'), 0.95, boost('furniture'))), 'furniture');
  sofaChaise.position.set(1.72, 0.68, -0.35);
  scene.add(sofaChaise);
  const table = reg(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.36, 1.0), makeMat(colorOf('furniture'), 0.9, boost('furniture'))), 'furniture');
  table.position.set(-0.2, 0.52, 0.35);
  scene.add(table);
  const armchair = reg(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.85, 1.0), makeMat(colorOf('furniture'), 0.95, boost('furniture'))), 'furniture');
  armchair.position.set(-2.35, 0.72, 1.1);
  scene.add(armchair);

  // Floor Lamp & Ceiling Pendant (Lighting)
  const lampPole = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.3, 10), makeMat(0xcbd5e1, 0.95, 0.15)), 'lighting');
  lampPole.position.set(-2.85, 1.4, -1.8);
  scene.add(lampPole);
  const lampShade = reg(new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.55, 14), makeMat(colorOf('lighting'), 0.92, boost('lighting') + 0.35)), 'lighting');
  lampShade.position.set(-2.85, 2.65, -1.8);
  scene.add(lampShade);
  const pendant = reg(new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), makeMat(colorOf('lighting'), 0.95, boost('lighting') + 0.45)), 'lighting');
  pendant.position.set(0.3, 3.65, 0.35);
  scene.add(pendant);

  // Decorations (Wall Art + Potted Plant)
  const wallArt = reg(new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.3, 0.12), makeMat(colorOf('decorations'), 0.92, boost('decorations'))), 'decorations');
  wallArt.position.set(0.4, 2.65, -3.08);
  scene.add(wallArt);
  const plantPot = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.52, 12), makeMat(colorOf('decorations'), 0.95, boost('decorations'))), 'decorations');
  plantPot.position.set(3.2, 0.54, -2.2);
  scene.add(plantPot);
  const plantTop = reg(new THREE.Mesh(new THREE.DodecahedronGeometry(0.48), makeMat(colorOf('decorations'), 0.88, boost('decorations'))), 'decorations');
  plantTop.position.set(3.2, 1.25, -2.2);
  scene.add(plantTop);

  // Colour Scheme swatches mounted on right wall board
  const swatchColors = [0xe8dcc8, 0xfaf6f0, 0xd6b588, 0x334155];
  swatchColors.forEach((sc, i) => {
    const sw = reg(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.14), makeMat(colorOf('color_scheme'), 0.92, boost('color_scheme'))), 'color_scheme');
    sw.position.set(2.4 + (i % 2) * 0.65, 2.9 - Math.floor(i / 2) * 0.65, -3.08);
    scene.add(sw);
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.16), new THREE.MeshStandardMaterial({ color: sc }));
    chip.position.copy(sw.position);
    scene.add(chip);
  });

  const pinDefs = [
    { id: 'furniture', label: 'Furniture', pos: new THREE.Vector3(0.4, 1.85, -1.3) },
    { id: 'lighting', label: 'Lighting', pos: new THREE.Vector3(-2.85, 3.1, -1.8) },
    { id: 'flooring', label: 'Flooring', pos: new THREE.Vector3(0.2, 0.5, 2.2) },
    { id: 'walls', label: 'Walls', pos: new THREE.Vector3(-2.2, 3.5, -3.1) },
    { id: 'windows', label: 'Windows / Curtains', pos: new THREE.Vector3(-3.9, 3.4, 0.3) },
    { id: 'decorations', label: 'Decor & Art', pos: new THREE.Vector3(0.4, 3.4, -3.0) },
    { id: 'color_scheme', label: 'Palette', pos: new THREE.Vector3(2.8, 3.4, -3.0) },
  ];

  const pinEls = pinDefs.map((d) => {
    const st = statusOf(d.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `three-pin ${st} ${selectedId === d.id ? 'is-selected' : ''}`;
    btn.textContent = `${statusSymbol(st)} ${d.label}`;
    btn.addEventListener('click', (e) => { e.stopPropagation(); onSelect(d.id); });
    pinsLayer.appendChild(btn);
    return { ...d, el: btn };
  });

  let theta = 0.58;
  let phi = 1.02;
  let radius = 13.8;
  const target = new THREE.Vector3(0, 1.6, -0.4);
  let dragging = false, moved = false, lastX = 0, lastY = 0;

  const updateCam = () => {
    camera.position.set(
      target.x + radius * Math.sin(phi) * Math.sin(theta),
      target.y + radius * Math.cos(phi),
      target.z + radius * Math.sin(phi) * Math.cos(theta)
    );
    camera.lookAt(target);
  };
  updateCam();

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  const onDown = (e) => { dragging = true; moved = false; lastX = e.clientX; lastY = e.clientY; };
  const onMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    if (Math.hypot(dx, dy) > 4) moved = true;
    theta -= dx * 0.008;
    phi = Math.max(0.32, Math.min(1.4, phi - dy * 0.007));
    lastX = e.clientX; lastY = e.clientY;
    updateCam();
  };
  const onUp = (e) => {
    dragging = false;
    if (moved) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    if (hits.length && hits[0].object.userData.compId) onSelect(hits[0].object.userData.compId);
  };
  const onWheel = (e) => { e.preventDefault(); radius = Math.max(8, Math.min(24, radius + e.deltaY * 0.01)); updateCam(); };

  renderer.domElement.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

  controls.querySelector('#i3d-rotate').addEventListener('click', (e) => {
    autoRotate = !autoRotate;
    host.dataset.autoRotate = String(autoRotate);
    e.currentTarget.classList.toggle('active', autoRotate);
  });
  controls.querySelector('#i3d-mood').addEventListener('click', (e) => {
    cozyNight = !cozyNight;
    host.dataset.cozyNight = String(cozyNight);
    scene.background = new THREE.Color(cozyNight ? 0x070a14 : 0x101c31);
    hemi.intensity = cozyNight ? 0.5 : 1.0;
    dir.intensity = cozyNight ? 0.45 : 1.1;
    lampGlow.intensity = cozyNight ? 2.4 : 0.8;
    e.currentTarget.textContent = cozyNight ? 'Movie Night' : 'Daylight';
    e.currentTarget.classList.toggle('active', cozyNight);
  });

  const tv = new THREE.Vector3();
  const onResize = () => {
    const nw = container.clientWidth || 720, nh = container.clientHeight || 500;
    camera.aspect = nw / nh; camera.updateProjectionMatrix(); renderer.setSize(nw, nh);
  };
  window.addEventListener('resize', onResize);

  let raf = 0, dead = false;
  const loop = () => {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (autoRotate && !dragging && !document.body.classList.contains('motion-paused')) {
      theta += 0.002;
      updateCam();
    }
    renderer.render(scene, camera);
    const cw = container.clientWidth, ch = container.clientHeight;
    for (const p of pinEls) {
      tv.copy(p.pos).project(camera);
      if (tv.z > 1) { p.el.style.opacity = '0'; }
      else {
        p.el.style.opacity = '1';
        p.el.style.left = `${(tv.x * 0.5 + 0.5) * cw}px`;
        p.el.style.top = `${(-tv.y * 0.5 + 0.5) * ch}px`;
      }
    }
  };
  loop();

  return () => {
    dead = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('resize', onResize);
    renderer.dispose();
  };
}
