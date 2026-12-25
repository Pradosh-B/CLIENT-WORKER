// Interactive 3D Architectural House Model (Three.js + Raycasting + Exploded Floors + Projected Pins)
import { statusSymbol } from '../icons.js';

const STATUS_HEX = {
  confirmed: 0x10b981,
  unclear: 0xf59e0b,
  missing: 0xef4444,
};

function makeMat(hex, opacity = 0.92, emissiveBoost = 0.25) {
  return new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: emissiveBoost,
    roughness: 0.42,
    metalness: 0.14,
    transparent: opacity < 1,
    opacity,
  });
}

export function renderHouse3DWorkspace({ host, controls, project, selectedId, onSelect }) {
  if (typeof THREE === 'undefined') {
    host.innerHTML = `<div style="padding:32px;text-align:center;color:var(--text-muted)">3D engine unavailable. Please reload the page.</div>`;
    return () => {};
  }

  const map = {};
  for (const r of project.requirements || []) map[r.component_id] = r;
  const statusOf = (id) => map[id]?.status || 'missing';
  const colorOf = (id) => STATUS_HEX[statusOf(id)] || STATUS_HEX.missing;

  let explode = parseFloat(host.dataset.explode || '0');
  let autoRotate = host.dataset.autoRotate !== 'false';
  let nightMode = host.dataset.nightMode === 'true';

  controls.innerHTML = `
    <label class="ctrl-range">Explode <input type="range" id="h3d-explode" min="0" max="1" step="0.02" value="${explode}" /></label>
    <button type="button" class="ctrl-btn ${autoRotate ? 'active' : ''}" id="h3d-rotate">Auto-Orbit</button>
    <button type="button" class="ctrl-btn ${nightMode ? 'active' : ''}" id="h3d-light">${nightMode ? 'Night' : 'Day'}</button>
  `;

  host.innerHTML = `
    <div class="three-host" id="house-three-host">
      <div class="three-overlay-labels" id="house-pins"></div>
      <div class="three-hud">Drag to orbit • Scroll to zoom • Slide “Explode” to peek inside • Click any zone or pin</div>
    </div>
  `;

  const container = host.querySelector('#house-three-host');
  const pinsLayer = host.querySelector('#house-pins');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(nightMode ? 0x050914 : 0x0f1f38);
  scene.fog = new THREE.FogExp2(nightMode ? 0x050914 : 0x0f1f38, 0.024);

  const w = container.clientWidth || 720;
  const h = container.clientHeight || 500;
  const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 120);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  container.insertBefore(renderer.domElement, pinsLayer);

  // Lighting
  const hemi = new THREE.HemisphereLight(nightMode ? 0x4f6ba8 : 0xdbeafe, 0x0a0f1c, nightMode ? 0.65 : 1.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(nightMode ? 0x818cf8 : 0xfff7ed, nightMode ? 0.75 : 1.35);
  sun.position.set(14, 22, 14);
  sun.castShadow = true;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x38bdf8, 0.55);
  rim.position.set(-14, 10, -10);
  scene.add(rim);

  // Ground architectural grid & plot
  const grid = new THREE.GridHelper(32, 32, 0x334155, 0x1e293b);
  grid.position.y = -0.02;
  scene.add(grid);

  const pickables = [];
  const register = (mesh, compId) => {
    mesh.userData.compId = compId;
    pickables.push(mesh);
    return mesh;
  };

  // Groups for smooth explosion animation
  const groundGroup = new THREE.Group();
  const upperGroup = new THREE.Group();
  const roofGroup = new THREE.Group();
  scene.add(groundGroup, upperGroup, roofGroup);

  const boost = (id) => (selectedId === id ? 0.58 : statusOf(id) === 'missing' ? 0.34 : 0.2);

  // Plot / Exterior lawn & boundary plinth
  const plot = register(
    new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.28, 11.2), makeMat(colorOf('exterior'), 0.42, boost('exterior'))),
    'exterior'
  );
  plot.position.set(0, 0.14, 0);
  plot.receiveShadow = true;
  scene.add(plot);

  const lawnStrip = register(
    new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.1, 2.2), makeMat(colorOf('exterior'), 0.65, boost('exterior') * 0.8)),
    'exterior'
  );
  lawnStrip.position.set(0, 0.31, 4.2);
  scene.add(lawnStrip);

  // Parking / Garage carport
  const parkingPad = register(
    new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 5.4), makeMat(colorOf('parking'), 0.78, boost('parking'))),
    'parking'
  );
  parkingPad.position.set(-4.6, 0.34, 0.5);
  scene.add(parkingPad);
  const carportRoof = register(
    new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.26, 5.6), makeMat(colorOf('parking'), 0.7, boost('parking'))),
    'parking'
  );
  carportRoof.position.set(-4.6, 3.1, 0.5);
  groundGroup.add(carportRoof);
  [[-6.6, -1.9], [-2.6, -1.9], [-6.6, 2.9], [-2.6, 2.9]].forEach(([px, pz]) => {
    const col = register(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.75, 10), makeMat(0x94a3b8, 0.9, 0.1)), 'parking');
    col.position.set(px, 1.72, pz);
    groundGroup.add(col);
  });
  // Two minimalist stylized cars
  [[-5.45, 0.5], [-3.75, 0.5]].forEach(([cx, cz]) => {
    const car = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 2.5), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.6 }));
    car.position.set(cx, 0.72, cz);
    groundGroup.add(car);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.4, 1.2), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.2, metalness: 0.7 }));
    cabin.position.set(cx, 1.15, cz - 0.1);
    groundGroup.add(cabin);
  });

  // Ground floor slab ("floors")
  const floorSlab = register(
    new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.34, 6.8), makeMat(colorOf('floors'), 0.92, boost('floors'))),
    'floors'
  );
  floorSlab.position.set(2.1, 0.45, -0.4);
  groundGroup.add(floorSlab);

  // Living Room (ground front-left)
  const living = register(
    new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.45, 3.8), makeMat(colorOf('living_room'), 0.78, boost('living_room'))),
    'living_room'
  );
  living.position.set(0.1, 1.85, 0.9);
  groundGroup.add(living);

  // Kitchen & Dining (ground back-right)
  const kitchen = register(
    new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.45, 3.1), makeMat(colorOf('kitchen'), 0.82, boost('kitchen'))),
    'kitchen'
  );
  kitchen.position.set(4.5, 1.85, -2.0);
  groundGroup.add(kitchen);

  // Bathrooms (ground back-left + upper)
  const bath1 = register(
    new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.3, 2.4), makeMat(colorOf('bathrooms'), 0.86, boost('bathrooms'))),
    'bathrooms'
  );
  bath1.position.set(-0.4, 1.78, -2.3);
  groundGroup.add(bath1);

  // Windows & Doors facade glazing
  const win1 = register(
    new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.65, 0.16), makeMat(colorOf('windows_doors'), 0.62, boost('windows_doors') + 0.18)),
    'windows_doors'
  );
  win1.position.set(0.1, 1.9, 2.86);
  groundGroup.add(win1);

  const mainDoor = register(
    new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.05, 0.2), makeMat(colorOf('windows_doors'), 0.9, boost('windows_doors'))),
    'windows_doors'
  );
  mainDoor.position.set(4.1, 1.65, 2.86);
  groundGroup.add(mainDoor);

  // Upper floor slab
  const upperSlab = register(
    new THREE.Mesh(new THREE.BoxGeometry(9.1, 0.3, 7.1), makeMat(colorOf('floors'), 0.92, boost('floors'))),
    'floors'
  );
  upperSlab.position.set(2.1, 3.22, -0.4);
  upperGroup.add(upperSlab);

  // Bedrooms volume (upper floor)
  const bedroomMain = register(
    new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.35, 5.8), makeMat(colorOf('bedrooms'), 0.84, boost('bedrooms'))),
    'bedrooms'
  );
  bedroomMain.position.set(0.7, 4.55, -0.5);
  upperGroup.add(bedroomMain);

  const bedroomWing = register(
    new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.35, 3.5), makeMat(colorOf('bedrooms'), 0.82, boost('bedrooms'))),
    'bedrooms'
  );
  bedroomWing.position.set(4.95, 4.55, -1.6);
  upperGroup.add(bedroomWing);

  // Upper balcony glass window
  const upperWin = register(
    new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.5, 0.16), makeMat(colorOf('windows_doors'), 0.62, boost('windows_doors') + 0.18)),
    'windows_doors'
  );
  upperWin.position.set(0.7, 4.6, 2.48);
  upperGroup.add(upperWin);

  // Upper bath
  const bath2 = register(
    new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.25, 2.0), makeMat(colorOf('bathrooms'), 0.86, boost('bathrooms'))),
    'bathrooms'
  );
  bath2.position.set(4.95, 4.5, 1.4);
  upperGroup.add(bath2);

  // Crisp architectural wireframe edges for every pickable box
  pickables.forEach((m) => {
    if (m.geometry.type === 'BoxGeometry') {
      const edges = new THREE.EdgesGeometry(m.geometry);
      const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.25 }));
      m.add(line);
    }
  });

  // Roof deck / modern slab
  const roofSlab = register(
    new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.42, 7.6), makeMat(colorOf('roof'), 0.9, boost('roof'))),
    'roof'
  );
  roofSlab.position.set(2.1, 5.95, -0.4);
  roofGroup.add(roofSlab);

  const roofParapet = register(
    new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.3, 0.25), makeMat(colorOf('roof'), 0.95, boost('roof'))),
    'roof'
  );
  roofParapet.position.set(2.1, 6.3, 3.25);
  roofGroup.add(roofParapet);

  // Projected floating pin anchors
  const pinDefs = [
    { id: 'roof', label: 'Roof', pos: new THREE.Vector3(2.1, 6.65, -0.4), group: roofGroup },
    { id: 'bedrooms', label: 'Bedrooms', pos: new THREE.Vector3(0.4, 5.8, -0.5), group: upperGroup },
    { id: 'bathrooms', label: 'Bathrooms', pos: new THREE.Vector3(5.2, 5.6, 1.6), group: upperGroup },
    { id: 'living_room', label: 'Living Room', pos: new THREE.Vector3(0.1, 2.9, 1.2), group: groundGroup },
    { id: 'kitchen', label: 'Kitchen', pos: new THREE.Vector3(5.0, 2.9, -2.0), group: groundGroup },
    { id: 'windows_doors', label: 'Windows & Doors', pos: new THREE.Vector3(2.4, 2.3, 3.15), group: groundGroup },
    { id: 'parking', label: 'Parking (2 cars)', pos: new THREE.Vector3(-4.6, 3.6, 0.8), group: groundGroup },
    { id: 'floors', label: '2 Floors', pos: new THREE.Vector3(6.6, 3.25, 2.9), group: upperGroup },
    { id: 'exterior', label: 'Exterior / Plot', pos: new THREE.Vector3(0, 0.6, 4.9), group: scene },
  ];

  const pinEls = pinDefs.map((def) => {
    const st = statusOf(def.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `three-pin ${st} ${selectedId === def.id ? 'is-selected' : ''}`;
    btn.textContent = `${statusSymbol(st)} ${def.label}`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelect(def.id);
    });
    pinsLayer.appendChild(btn);
    return { ...def, el: btn };
  });

  // Smooth custom orbit camera
  let theta = 0.68;
  let phi = 1.06;
  let radius = 19.5;
  let target = new THREE.Vector3(0.3, 2.4, 0.0);
  let dragging = false;
  let moved = false;
  let lastX = 0;
  let lastY = 0;

  const updateCamera = () => {
    camera.position.set(
      target.x + radius * Math.sin(phi) * Math.sin(theta),
      target.y + radius * Math.cos(phi),
      target.z + radius * Math.sin(phi) * Math.cos(theta)
    );
    camera.lookAt(target);
  };
  updateCamera();

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  const onPointerDown = (e) => {
    dragging = true;
    moved = false;
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onPointerMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (Math.hypot(dx, dy) > 4) moved = true;
    theta -= dx * 0.008;
    phi = Math.max(0.28, Math.min(1.42, phi - dy * 0.007));
    lastX = e.clientX;
    lastY = e.clientY;
    updateCamera();
  };
  const onPointerUp = (e) => {
    dragging = false;
    if (moved) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    if (hits.length && hits[0].object.userData.compId) {
      onSelect(hits[0].object.userData.compId);
    }
  };
  const onWheel = (e) => {
    e.preventDefault();
    radius = Math.max(11, Math.min(34, radius + e.deltaY * 0.012));
    updateCamera();
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

  // Toolbar controls
  controls.querySelector('#h3d-explode').addEventListener('input', (e) => {
    explode = parseFloat(e.target.value);
    host.dataset.explode = String(explode);
  });
  controls.querySelector('#h3d-rotate').addEventListener('click', (e) => {
    autoRotate = !autoRotate;
    host.dataset.autoRotate = String(autoRotate);
    e.currentTarget.classList.toggle('active', autoRotate);
  });
  controls.querySelector('#h3d-light').addEventListener('click', (e) => {
    nightMode = !nightMode;
    host.dataset.nightMode = String(nightMode);
    scene.background = new THREE.Color(nightMode ? 0x050914 : 0x0f1f38);
    scene.fog.color = scene.background;
    hemi.intensity = nightMode ? 0.65 : 1.05;
    sun.intensity = nightMode ? 0.75 : 1.35;
    e.currentTarget.textContent = nightMode ? 'Night' : 'Day';
    e.currentTarget.classList.toggle('active', nightMode);
  });

  const tempVec = new THREE.Vector3();
  const onResize = () => {
    const nw = container.clientWidth || 720;
    const nh = container.clientHeight || 500;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
  };
  window.addEventListener('resize', onResize);

  let raf = 0;
  let dead = false;
  const animate = () => {
    if (dead) return;
    raf = requestAnimationFrame(animate);
    if (autoRotate && !dragging && !document.body.classList.contains('motion-paused')) {
      theta += 0.0022;
      updateCamera();
    }
    upperGroup.position.y += (explode * 2.5 - upperGroup.position.y) * 0.14;
    roofGroup.position.y += (explode * 4.8 - roofGroup.position.y) * 0.14;

    renderer.render(scene, camera);

    const cw = container.clientWidth;
    const ch = container.clientHeight;
    for (const p of pinEls) {
      tempVec.copy(p.pos);
      if (p.group === upperGroup) tempVec.y += upperGroup.position.y;
      if (p.group === roofGroup) tempVec.y += roofGroup.position.y;
      tempVec.project(camera);
      if (tempVec.z > 1) {
        p.el.style.opacity = '0';
      } else {
        const px = (tempVec.x * 0.5 + 0.5) * cw;
        const py = (-tempVec.y * 0.5 + 0.5) * ch;
        p.el.style.opacity = '1';
        p.el.style.left = `${px}px`;
        p.el.style.top = `${py}px`;
      }
    }
  };
  animate();

  return () => {
    dead = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('resize', onResize);
    renderer.dispose();
  };
}
