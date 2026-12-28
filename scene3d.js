/**
 * CapBud XR — Engine Visualisasi 3D VR & WebAR (Three.js + Isometric Fallback)
 *
 * Fitur Utama:
 * 1. Tiga menara proyek arsitektural prosedural yang bentuknya mengikuti sektor GenAI
 *    (Energi Hijau, F&B, Teknologi AI, Logistik Pintar, Manufaktur Modern).
 * 2. Fondasi bawah tanah CF0 (merah-oranye) vs 5 pilar arus kas tahunan (Nominal vs PV)
 *    yang dapat diklik langsung via raycasting.
 * 3. Cincin & papan metrik 3D resolusi tinggi (CanvasTexture) di atas tiap proyek.
 * 4. Pilar Anggaran Capital Rationing 3D dengan indikator batas modal real-time.
 * 5. Dinding Kurva Profil NPV 3D (NPV vs WACC) lengkap dengan bidang WACC bergerak.
 * 6. Efek pencahayaan Kejutan Ekonomi & partikel arus kas hidup.
 * 7. Mode WebAR (background transparan, kontrol skala & rotasi, siap kamera/WebXR).
 * 8. Fallback Kanvas Isometrik 2.5D otomatis jika WebGL / CDN Three.js tidak tersedia.
 */
(function (global) {
  'use strict';

  const CapBudXR = (global.CapBudXR = global.CapBudXR || {});

  const CAMERA_PRESETS = {
    overview: { pos: [0.5, 10.6, 17.8], target: [0, 1.5, -0.4] },
    npvCurve: { pos: [0, 8.2, 13.5], target: [0, 3.0, -5.8] },
    budget: { pos: [12.5, 8.8, 12.0], target: [5.4, 2.2, 0.2] },
    shock: { pos: [-9.5, 9.5, 15.8], target: [0, 1.8, -0.5] },
    topdown: { pos: [0, 21.5, 7.5], target: [0, 0, -0.6] }
  };

  const MOOD_STYLES = {
    calm: { bg: 0x07111f, fog: 0x07111f, hemiSky: 0x9bd6ff, hemiGround: 0x0f172a, key: 0xe0f2fe, rim: 0x22d3ee, grid: 0x1e40af },
    boom: { bg: 0x071a18, fog: 0x071a18, hemiSky: 0xa7f3d0, hemiGround: 0x0d211b, key: 0xfef3c7, rim: 0x10b981, grid: 0x059669 },
    alert: { bg: 0x1a130b, fog: 0x1a130b, hemiSky: 0xfde68a, hemiGround: 0x1f140a, key: 0xfdba74, rim: 0xf59e0b, grid: 0xb45309 },
    storm: { bg: 0x180b13, fog: 0x180b13, hemiSky: 0xfca5a5, hemiGround: 0x1c0b10, key: 0xfecaca, rim: 0xef4444, grid: 0x991b1b }
  };

  const PROJECT_SLOTS = [-5.4, 0, 5.4];

  function createLabelTexture(title, line1, line2, status, accentHex, isPortfolioSelected, isFocused) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 200;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Panel kartu holografik
    const r = 24;
    ctx.beginPath();
    ctx.roundRect(10, 10, 492, 180, r);
    ctx.fillStyle = isFocused ? 'rgba(15, 29, 52, 0.94)' : 'rgba(10, 20, 38, 0.88)';
    ctx.fill();
    ctx.lineWidth = isPortfolioSelected ? 6 : isFocused ? 5 : 3;
    ctx.strokeStyle = isPortfolioSelected ? '#facc15' : accentHex;
    ctx.stroke();

    // Header strip kecil
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(26, 28, 12, 42, 6);
    ctx.fill();

    // Judul proyek
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 31px "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 50, 48);

    // Badge status di kanan atas
    const statusBg = status === 'LAYAK' ? '#10b981' : status === 'TOLAK' ? '#ef4444' : '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(352, 26, 130, 42, 12);
    ctx.fillStyle = statusBg;
    ctx.fill();
    ctx.fillStyle = '#04121d';
    ctx.font = 'bold 21px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(status, 417, 48);

    // Baris metrik NPV
    ctx.textAlign = 'left';
    ctx.fillStyle = status === 'TOLAK' ? '#fca5a5' : '#6ee7b7';
    ctx.font = 'bold 36px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(line1, 30, 108);

    // Baris metrik IRR & PI
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(line2, 30, 154);

    if (isPortfolioSelected) {
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('★ DIPILIH', 480, 154);
    }

    return canvas;
  }

  /**
   * Membangun model arsitektural prosedural berbeda untuk setiap sektor GenAI
   */
  function buildSectorStructure(THREE, sector, baseColorHex, accentHex) {
    const group = new THREE.Group();
    const baseMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(baseColorHex),
      roughness: 0.38,
      metalness: 0.45
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentHex),
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 0.35,
      roughness: 0.15,
      metalness: 0.6,
      transparent: true,
      opacity: 0.88
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.35,
      metalness: 0.7
    });

    const animatedParts = [];

    if (sector === 'energy') {
      // Alas pembangkit + 2 susun panel surya miring + turbin angin mini berputar
      const hall = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 1.8), baseMat);
      hall.position.y = 0.28;
      hall.castShadow = true;
      group.add(hall);

      for (let row = -0.45; row <= 0.45; row += 0.9) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.62), glassMat);
        panel.position.set(-0.08, 0.78, row);
        panel.rotation.x = -0.42;
        panel.castShadow = true;
        group.add(panel);
      }

      // Tiang & baling turbin
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 2.2, 12), frameMat);
      mast.position.set(0.85, 1.1, -0.55);
      group.add(mast);

      const rotor = new THREE.Group();
      rotor.position.set(0.85, 2.15, -0.43);
      for (let i = 0; i < 3; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.85, 0.04), frameMat);
        blade.position.y = 0.42;
        const holder = new THREE.Group();
        holder.rotation.z = (i * Math.PI * 2) / 3;
        holder.add(blade);
        rotor.add(holder);
      }
      group.add(rotor);
      animatedParts.push({ type: 'spinZ', obj: rotor, speed: 2.0 });
    } else if (sector === 'fnb') {
      // Paviliun kafe modern bertingkat dengan kanopi & jendela hangat
      const podium = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 1.75), baseMat);
      podium.position.y = 0.42;
      podium.castShadow = true;
      group.add(podium);

      const upper = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.72, 1.35), frameMat);
      upper.position.set(-0.1, 1.2, -0.05);
      upper.castShadow = true;
      group.add(upper);

      const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.34, 1.42), glassMat);
      glassBand.position.set(-0.1, 1.22, -0.05);
      group.add(glassBand);

      // Kanopi/awning depan
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.12, 0.75), glassMat);
      awning.position.set(0, 0.92, 0.85);
      awning.rotation.x = 0.18;
      group.add(awning);

      // Tanda kubus berputar di atap
      const signCube = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glassMat);
      signCube.position.set(0.55, 1.95, 0.2);
      group.add(signCube);
      animatedParts.push({ type: 'spinY', obj: signCube, speed: 1.4 });
    } else if (sector === 'tech') {
      // Menara server AI futuristik dengan cincin halo melayang
      const core = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.0, 1.35), baseMat);
      core.position.y = 1.0;
      core.castShadow = true;
      group.add(core);

      for (let i = 0; i < 4; i++) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.1, 1.42), glassMat);
        strip.position.y = 0.35 + i * 0.44;
        group.add(strip);
      }

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.055, 12, 32), glassMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.65;
      group.add(ring);
      animatedParts.push({ type: 'hover', obj: ring, baseY: 1.65, amp: 0.16, speed: 2.2 });

      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), frameMat);
      crystal.position.y = 2.42;
      group.add(crystal);
      animatedParts.push({ type: 'spinY', obj: crystal, speed: 1.8 });
    } else if (sector === 'logistics') {
      // Gudang otomasi pintar dengan tumpukan kontainer & crane bergerak
      const warehouse = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.95, 1.55), baseMat);
      warehouse.position.set(0, 0.48, -0.1);
      warehouse.castShadow = true;
      group.add(warehouse);

      const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.1, 1.62), glassMat);
      roofTrim.position.set(0, 0.98, -0.1);
      group.add(roofTrim);

      // Crane portal
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.8, 0.12), frameMat);
      legL.position.set(-0.95, 0.9, 0.72);
      const legR = legL.clone();
      legR.position.x = 0.95;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.16), glassMat);
      beam.position.set(0, 1.78, 0.72);
      group.add(legL, legR, beam);

      const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.3), glassMat);
      trolley.position.set(0, 1.55, 0.72);
      group.add(trolley);
      animatedParts.push({ type: 'slideX', obj: trolley, amp: 0.65, speed: 1.1 });
    } else {
      // Manufaktur modern (atap sawtooth + cerobong pintar)
      const factory = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 1.75), baseMat);
      factory.position.y = 0.48;
      factory.castShadow = true;
      group.add(factory);

      for (let i = -0.6; i <= 0.61; i += 0.6) {
        const saw = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.52, 3), frameMat);
        saw.position.set(i, 1.18, 0);
        saw.rotation.y = Math.PI / 2;
        group.add(saw);
      }

      const stack1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.9, 12), frameMat);
      stack1.position.set(0.75, 1.35, -0.58);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), glassMat);
      beacon.position.set(0.75, 2.34, -0.58);
      group.add(stack1, beacon);
      animatedParts.push({ type: 'pulse', obj: beacon, speed: 2.8 });
    }

    return { group, animatedParts };
  }

  /**
   * Wrapper Scene Three.js utama
   */
  function createThreeScene(container, callbacks) {
    const THREE = global.THREE;
    const width = Math.max(300, container.clientWidth || 800);
    const height = Math.max(300, container.clientHeight || 520);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(MOOD_STYLES.calm.bg, 1);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(MOOD_STYLES.calm.fog, 0.022);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 120);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    // OrbitControls (dengan built-in drag fallback jika OrbitControls tidak termuat)
    let controls = null;
    if (THREE.OrbitControls) {
      controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.maxPolarAngle = Math.PI * 0.49;
      controls.minDistance = 6.5;
      controls.maxDistance = 32;
      controls.target.set(...CAMERA_PRESETS.overview.target);
      controls.update();
    }

    // Pencahayaan studio 3 titik
    const hemiLight = new THREE.HemisphereLight(MOOD_STYLES.calm.hemiSky, MOOD_STYLES.calm.hemiGround, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(MOOD_STYLES.calm.key, 1.35);
    keyLight.position.set(10, 18, 12);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 45;
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 14;
    keyLight.shadow.camera.bottom = -14;
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(MOOD_STYLES.calm.rim, 1.15, 36);
    rimLight.position.set(-12, 8, -8);
    scene.add(rimLight);

    // Root Diorama (dipakai juga saat WebAR scaling & rotation!)
    const diorama = new THREE.Group();
    scene.add(diorama);

    // Panggung / Meja Proyeksi Holografis
    const deckGroup = new THREE.Group();
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x0d1b31,
      roughness: 0.48,
      metalness: 0.55,
      transparent: true,
      opacity: 0.92
    });
    const deckBase = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.42, 12.2), deckMat);
    deckBase.position.set(0.6, -0.22, -0.7);
    deckBase.receiveShadow = true;
    deckGroup.add(deckBase);

    const gridHelper = new THREE.GridHelper(22, 22, 0x22d3ee, 0x1e3a5f);
    gridHelper.position.set(0.6, 0.01, -0.7);
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.36;
    deckGroup.add(gridHelper);

    // Lingkaran dekoratif lantai studio (disembunyikan saat mode AR)
    const studioFloor = new THREE.Mesh(
      new THREE.CircleGeometry(36, 48),
      new THREE.MeshStandardMaterial({ color: 0x040b15, roughness: 0.95, metalness: 0.1 })
    );
    studioFloor.rotation.x = -Math.PI / 2;
    studioFloor.position.y = -2.9;
    scene.add(studioFloor);

    // Bingkai cahaya panggung
    const edgeGlow = new THREE.Mesh(
      new THREE.BoxGeometry(19.72, 0.08, 12.32),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.55 })
    );
    edgeGlow.position.set(0.6, -0.02, -0.7);
    deckGroup.add(edgeGlow);

    diorama.add(deckGroup);

    // Grup proyek (dibangun ulang bila skenario GenAI berubah)
    const projectsGroup = new THREE.Group();
    diorama.add(projectsGroup);

    // Grup Pilar Anggaran Capital Rationing 3D
    const budgetGroup = new THREE.Group();
    budgetGroup.position.set(8.6, 0, 0.5);
    const budgetBg = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.25, 0.35, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 })
    );
    budgetBg.position.y = 0.17;
    budgetGroup.add(budgetBg);

    const budgetGhost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 4.2, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16, wireframe: true })
    );
    budgetGhost.position.y = 2.4;
    budgetGroup.add(budgetGhost);

    const budgetBarMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.4,
      transparent: true,
      opacity: 0.88
    });
    const budgetBar = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1, 24), budgetBarMat);
    budgetBar.position.y = 0.8;
    budgetGroup.add(budgetBar);

    // Cincin batas pagu 100%
    const capRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.065, 12, 36),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    capRing.rotation.x = Math.PI / 2;
    capRing.position.y = 4.35;
    budgetGroup.add(capRing);

    const budgetLabelCanvas = document.createElement('canvas');
    budgetLabelCanvas.width = 360;
    budgetLabelCanvas.height = 140;
    const budgetTex = new THREE.CanvasTexture(budgetLabelCanvas);
    const budgetSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: budgetTex, transparent: true }));
    budgetSprite.scale.set(3.2, 1.24, 1);
    budgetSprite.position.set(0, 5.45, 0);
    budgetGroup.add(budgetSprite);

    diorama.add(budgetGroup);

    // Dinding Kurva Profil NPV 3D di belakang panggung
    const curveWallGroup = new THREE.Group();
    curveWallGroup.position.set(-0.2, 0.4, -5.85);
    const wallBacking = new THREE.Mesh(
      new THREE.BoxGeometry(15.6, 5.2, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x0b1629, roughness: 0.5, metalness: 0.4, transparent: true, opacity: 0.78 })
    );
    wallBacking.position.y = 2.6;
    curveWallGroup.add(wallBacking);

    const wallBorder = new THREE.Mesh(
      new THREE.BoxGeometry(15.72, 5.32, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.25, wireframe: true })
    );
    wallBorder.position.y = 2.6;
    curveWallGroup.add(wallBorder);

    // Garis sumbu nol NPV = 0
    const zeroLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-7.2, 2.2, 0.16),
      new THREE.Vector3(7.2, 2.2, 0.16)
    ]);
    const zeroLine = new THREE.Line(zeroLineGeo, new THREE.LineBasicMaterial({ color: 0x94a3b8 }));
    curveWallGroup.add(zeroLine);

    // Bidang penanda WACC saat ini
    const waccPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 4.6),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    waccPlane.position.set(0, 2.6, 0.2);
    curveWallGroup.add(waccPlane);

    // Label kecil dinding kurva NPV
    const cwCanvas = document.createElement('canvas');
    cwCanvas.width = 768;
    cwCanvas.height = 96;
    const cwCtx = cwCanvas.getContext('2d');
    cwCtx.fillStyle = '#e0f2fe';
    cwCtx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
    cwCtx.textAlign = 'center';
    cwCtx.fillText('KURVA PROFIL NPV 3D (NPV vs WACC 0%–36%)', 384, 56);
    const cwSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cwCanvas), transparent: true })
    );
    cwSprite.scale.set(9.2, 1.15, 1);
    cwSprite.position.set(0, 5.55, 0.1);
    curveWallGroup.add(cwSprite);

    const curveDynamicGroup = new THREE.Group();
    curveWallGroup.add(curveDynamicGroup);

    diorama.add(curveWallGroup);

    // Sistem partikel arus kas atmosferik
    const particleCount = 120;
    const partGeo = new THREE.BufferGeometry();
    const partPos = new Float32Array(particleCount * 3);
    const partSpeeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      partPos[i * 3] = (Math.random() - 0.5) * 18;
      partPos[i * 3 + 1] = Math.random() * 7.5;
      partPos[i * 3 + 2] = (Math.random() - 0.5) * 10;
      partSpeeds[i] = 0.006 + Math.random() * 0.015;
    }
    partGeo.setAttribute('position', new THREE.BufferAttribute(partPos, 3));
    const partMat = new THREE.PointsMaterial({ color: 0x38bdf8, size: 0.13, transparent: true, opacity: 0.65 });
    const particles = new THREE.Points(partGeo, partMat);
    diorama.add(particles);

    // State internal
    let projectNodes = [];
    let interactiveMeshes = [];
    let cameraLerp = null;
    let isARMode = false;
    let currentMood = 'calm';
    let lastScenarioId = null;
    let latestState = null;
    let disposed = false;
    let animFrameId = null;
    let pointerDownPos = null;
    let manualYaw = 0.04;
    let manualPitch = 0.5;
    let manualDist = 20.5;
    let manualDragging = false;
    let hoveredObj = null;

    // Fallback drag handler bila OrbitControls absen
    if (!controls) {
      renderer.domElement.addEventListener('pointerdown', (e) => {
        manualDragging = true;
        pointerDownPos = { x: e.clientX, y: e.clientY };
      });
      renderer.domElement.addEventListener('pointermove', (e) => {
        if (!manualDragging || !pointerDownPos) return;
        manualYaw -= (e.clientX - pointerDownPos.x) * 0.007;
        manualPitch = Math.max(0.18, Math.min(1.25, manualPitch + (e.clientY - pointerDownPos.y) * 0.006));
        pointerDownPos = { x: e.clientX, y: e.clientY };
      });
      window.addEventListener('pointerup', () => (manualDragging = false));
      renderer.domElement.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          manualDist = Math.max(8, Math.min(30, manualDist + e.deltaY * 0.012));
        },
        { passive: false }
      );
    }

    function updateBudgetLabel(totalCost, budget, overBudget) {
      const ctx = budgetLabelCanvas.getContext('2d');
      ctx.clearRect(0, 0, 360, 140);
      ctx.beginPath();
      ctx.roundRect(8, 8, 344, 124, 20);
      ctx.fillStyle = overBudget ? 'rgba(69, 10, 10, 0.92)' : 'rgba(10, 22, 38, 0.9)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = overBudget ? '#ef4444' : '#facc15';
      ctx.stroke();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 21px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ANGGARAN MODAL', 180, 42);

      const pct = budget > 0 ? Math.round((totalCost / budget) * 100) : 0;
      ctx.fillStyle = overBudget ? '#fca5a5' : '#fde047';
      ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${pct}% Terpakai`, 180, 82);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        `${CapBudXR.FinanceEngine.formatIDR(totalCost)} / ${CapBudXR.FinanceEngine.formatIDR(budget)}`,
        180,
        112
      );
      budgetTex.needsUpdate = true;
    }

    function disposeObjectTree(obj) {
      obj.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
      });
    }

    function rebuildProjects(scenario) {
      while (projectsGroup.children.length > 0) {
        const old = projectsGroup.children[0];
        disposeObjectTree(old);
        projectsGroup.remove(old);
      }
      projectNodes = [];
      interactiveMeshes = [];

      scenario.projects.forEach((proj, idx) => {
        const root = new THREE.Group();
        root.position.set(PROJECT_SLOTS[idx], 0, 0.5);

        // Alas pulau proyek
        const padMat = new THREE.MeshStandardMaterial({
          color: 0x11223d,
          roughness: 0.4,
          metalness: 0.55
        });
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 0.24, 32), padMat);
        pad.position.y = 0.12;
        pad.receiveShadow = true;
        pad.userData = { type: 'project', projectId: proj.id };
        root.add(pad);
        interactiveMeshes.push(pad);

        // Cincin status NPV (berubah hijau / kuning / merah)
        const statusRingMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.9 });
        const statusRing = new THREE.Mesh(new THREE.TorusGeometry(2.26, 0.06, 12, 48), statusRingMat);
        statusRing.rotation.x = Math.PI / 2;
        statusRing.position.y = 0.26;
        root.add(statusRing);

        // Cincin seleksi portofolio emas (muncul saat dipilih di Capital Rationing)
        const selectRing = new THREE.Mesh(
          new THREE.TorusGeometry(2.48, 0.09, 12, 48),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.92 })
        );
        selectRing.rotation.x = Math.PI / 2;
        selectRing.position.y = 0.06;
        selectRing.visible = false;
        root.add(selectRing);

        // Bangunan arsitektural sesuai sektor GenAI
        const sectorBuild = buildSectorStructure(THREE, proj.sector, proj.buildingColor, proj.accent);
        sectorBuild.group.position.set(0, 0.24, -0.35);
        sectorBuild.group.traverse((child) => {
          if (child.isMesh) {
            child.userData = { type: 'project', projectId: proj.id };
            interactiveMeshes.push(child);
          }
        });
        root.add(sectorBuild.group);

        // Pilar Fondasi Investasi Awal CF0 (ke bawah panggung, merah-oranye)
        const cf0Bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 1, 0.95),
          new THREE.MeshStandardMaterial({
            color: 0xe11d48,
            emissive: 0x9f1239,
            emissiveIntensity: 0.25,
            roughness: 0.35,
            metalness: 0.3,
            transparent: true,
            opacity: 0.85
          })
        );
        cf0Bar.position.set(0, -0.5, 0.9);
        cf0Bar.userData = { type: 'year', projectId: proj.id, yearIndex: 0 };
        root.add(cf0Bar);
        interactiveMeshes.push(cf0Bar);

        // 5 Pilar Arus Kas Tahun 1–5 (PV solid + Nominal ghost wireframe/translucent)
        const yearBars = [];
        for (let t = 1; t <= 5; t++) {
          const xPos = (t - 3) * 0.72;
          const pvMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(proj.accent),
            emissive: new THREE.Color(proj.accent),
            emissiveIntensity: 0.25,
            roughness: 0.25,
            metalness: 0.35
          });
          const pvMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1, 0.5), pvMat);
          pvMesh.position.set(xPos, 0.5, 1.85);
          pvMesh.castShadow = true;
          pvMesh.userData = { type: 'year', projectId: proj.id, yearIndex: t };
          root.add(pvMesh);
          interactiveMeshes.push(pvMesh);

          const nomMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.56, 1, 0.56),
            new THREE.MeshBasicMaterial({
              color: 0xe0f2fe,
              transparent: true,
              opacity: 0.16,
              wireframe: false
            })
          );
          nomMesh.position.set(xPos, 0.5, 1.85);
          root.add(nomMesh);

          yearBars.push({ year: t, pvMesh, pvMat, nomMesh, targetPvH: 1, targetNomH: 1 });
        }

        // Pilar Indikator NPV 3D (melayang di kanan belakang bangunan)
        const npvBarMat = new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 0.4,
          roughness: 0.2,
          metalness: 0.45
        });
        const npvBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1, 0.42), npvBarMat);
        npvBar.position.set(1.55, 0.8, -0.55);
        root.add(npvBar);

        // Papan Label Metrik 3D (Sprite CanvasTexture)
        const spriteMat = new THREE.SpriteMaterial({ transparent: true, depthTest: false });
        const labelSprite = new THREE.Sprite(spriteMat);
        labelSprite.scale.set(4.1, 1.6, 1);
        labelSprite.position.set(0, 4.35, 0);
        labelSprite.userData = { type: 'project', projectId: proj.id };
        root.add(labelSprite);
        interactiveMeshes.push(labelSprite);

        projectsGroup.add(root);
        projectNodes.push({
          id: proj.id,
          code: proj.code,
          accent: proj.accent,
          root,
          padMat,
          statusRingMat,
          selectRing,
          buildingGroup: sectorBuild.group,
          animatedParts: sectorBuild.animatedParts,
          cf0Bar,
          yearBars,
          npvBar,
          npvBarMat,
          labelSprite,
          spriteMat,
          targetNpvH: 1,
          targetCf0H: 1,
          targetBuildingScale: 1
        });
      });
    }

    function updateNPVCurves3D(evaluations, scenario, effectiveWacc) {
      while (curveDynamicGroup.children.length > 0) {
        const old = curveDynamicGroup.children[0];
        disposeObjectTree(old);
        curveDynamicGroup.remove(old);
      }

      const FE = CapBudXR.FinanceEngine;
      const maxRate = 0.36;
      let maxAbs = 250;
      const profiles = evaluations.map((ev) => {
        const pts = FE.calcNPVProfile(ev.effectiveCF, maxRate, 28);
        pts.forEach((p) => {
          maxAbs = Math.max(maxAbs, Math.abs(p.npv));
        });
        return { ev, pts };
      });
      maxAbs = Math.max(400, maxAbs * 1.15);

      const mapX = (rate) => -7.0 + (rate / maxRate) * 14.0;
      const mapY = (npv) => Math.max(0.35, Math.min(4.85, 2.2 + (npv / maxAbs) * 2.15));

      profiles.forEach((prof, idx) => {
        const color = new THREE.Color(scenario.projects[idx].accent);
        const vecs = prof.pts.map((p) => new THREE.Vector3(mapX(p.rate), mapY(p.npv), 0.22 + idx * 0.04));
        const geo = new THREE.BufferGeometry().setFromPoints(vecs);
        const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, linewidth: 2 }));
        curveDynamicGroup.add(line);

        // Bola penanda posisi WACC sekarang
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 16, 16),
          new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7 })
        );
        dot.position.set(mapX(Math.min(maxRate, effectiveWacc)), mapY(prof.ev.npv), 0.3);
        curveDynamicGroup.add(dot);
      });

      waccPlane.position.x = mapX(Math.min(maxRate, effectiveWacc));
    }

    function applyMood(moodKey) {
      currentMood = MOOD_STYLES[moodKey] ? moodKey : 'calm';
      const m = MOOD_STYLES[currentMood];
      if (!isARMode) {
        renderer.setClearColor(m.bg, 1);
      }
      scene.fog.color.setHex(m.fog);
      hemiLight.color.setHex(m.hemiSky);
      hemiLight.groundColor.setHex(m.hemiGround);
      keyLight.color.setHex(m.key);
      rimLight.color.setHex(m.rim);
      edgeGlow.material.color.setHex(m.rim);
      partMat.color.setHex(m.rim);
    }

    function updateState(state) {
      latestState = state;
      const FE = CapBudXR.FinanceEngine;

      if (state.scenario.id !== lastScenarioId) {
        lastScenarioId = state.scenario.id;
        rebuildProjects(state.scenario);
      }

      const maxCF = Math.max(
        300,
        ...state.evaluations.flatMap((e) => e.effectiveCF.map((v) => Math.abs(v)))
      );
      const maxCapex = Math.max(600, ...state.evaluations.map((e) => e.initialInvestment));
      const maxNpvAbs = Math.max(250, ...state.evaluations.map((e) => Math.abs(e.npv)));

      state.evaluations.forEach((ev, idx) => {
        const node = projectNodes[idx];
        const proj = state.scenario.projects[idx];
        if (!node || !proj) return;

        const isFocused = state.focusedProjectId === ev.projectId;
        const isPortfolioSel = state.portfolioSelectedIds.includes(ev.projectId);

        node.selectRing.visible = isPortfolioSel;
        node.statusRingMat.color.set(ev.statusColor);
        node.padMat.emissive.set(isFocused ? proj.accent : '#000000');
        node.padMat.emissiveIntensity = isFocused ? 0.25 : 0;

        // Skala fondasi CF0 (arah ke bawah panggung)
        const cf0H = Math.max(0.4, (ev.initialInvestment / maxCapex) * 2.2);
        node.targetCf0H = cf0H;
        const isCf0Sel = state.selectedYear?.projectId === ev.projectId && state.selectedYear?.yearIndex === 0;
        node.cf0Bar.material.emissive.set(isCf0Sel ? '#facc15' : '#9f1239');
        node.cf0Bar.material.emissiveIntensity = isCf0Sel ? 0.78 : 0.25;

        // Skala bangunan utama sedikit mengikuti kesehatan NPV
        const npvHealth = Math.max(0.75, Math.min(1.22, 1 + (ev.npv / (ev.initialInvestment * 1.6))));
        node.targetBuildingScale = npvHealth;

        // Skala 5 batang arus kas (PV solid vs Nominal bayangan)
        node.yearBars.forEach((yb) => {
          const pvVal = ev.pvSeries[yb.year] || 0;
          const nomVal = ev.effectiveCF[yb.year] || 0;
          yb.targetPvH = Math.max(0.18, (Math.max(0, pvVal) / maxCF) * 3.1);
          yb.targetNomH = Math.max(0.18, (Math.max(0, nomVal) / maxCF) * 3.1);
          yb.nomMesh.visible = Boolean(state.showNominalGhost);

          const isYearSel = state.selectedYear?.projectId === ev.projectId && state.selectedYear?.yearIndex === yb.year;
          yb.pvMat.emissive.set(isYearSel ? '#facc15' : proj.accent);
          yb.pvMat.emissiveIntensity = isYearSel ? 0.85 : 0.22;
        });

        // Pilar indikator NPV
        node.targetNpvH = Math.max(0.22, (Math.abs(ev.npv) / maxNpvAbs) * 2.9);
        node.npvBarMat.color.set(ev.npv >= 0 ? '#10b981' : '#ef4444');
        node.npvBarMat.emissive.set(ev.npv >= 0 ? '#059669' : '#b91c1c');
        node.npvBar.userData.isNeg = ev.npv < 0;

        // Update label CanvasTexture
        const texCanvas = createLabelTexture(
          `${proj.code} • ${proj.shortName}`,
          `NPV ${FE.formatIDR(ev.npv, true)}`,
          `IRR ${FE.formatPct(ev.irr, 1)}  |  PI ${Number.isFinite(ev.pi) ? ev.pi.toFixed(2) : '—'}`,
          ev.status,
          proj.accent,
          isPortfolioSel,
          isFocused
        );
        if (node.spriteMat.map) node.spriteMat.map.dispose();
        node.spriteMat.map = new THREE.CanvasTexture(texCanvas);
        node.spriteMat.needsUpdate = true;
      });

      // Update Pilar Anggaran 3D
      const totalCost = state.evaluations
        .filter((e) => state.portfolioSelectedIds.includes(e.projectId))
        .reduce((a, e) => a + e.initialInvestment, 0);
      const ratio = state.scenario.budget > 0 ? totalCost / state.scenario.budget : 0;
      const overBudget = totalCost > state.scenario.budget + 0.01;
      const barH = Math.max(0.15, Math.min(5.2, ratio * 4.1));
      budgetBar.scale.y = barH;
      budgetBar.position.y = 0.25 + barH / 2;
      budgetBarMat.color.set(overBudget ? '#ef4444' : ratio > 0.8 ? '#f59e0b' : '#10b981');
      budgetBarMat.emissive.set(overBudget ? '#991b1b' : ratio > 0.8 ? '#b45309' : '#059669');
      updateBudgetLabel(totalCost, state.scenario.budget, overBudget);

      // Update Kurva NPV 3D
      updateNPVCurves3D(state.evaluations, state.scenario, state.evaluations[0]?.effectiveWacc || state.scenario.wacc);

      // Terapkan pencahayaan suasana kejutan ekonomi
      applyMood(state.mood || 'calm');
    }

    function setCameraPreset(presetName) {
      const p = CAMERA_PRESETS[presetName] || CAMERA_PRESETS.overview;
      cameraLerp = {
        pos: new THREE.Vector3(...p.pos),
        target: new THREE.Vector3(...p.target),
        alpha: 0
      };
    }

    function setARMode(enabled) {
      isARMode = Boolean(enabled);
      if (isARMode) {
        renderer.setClearColor(0x000000, 0);
        studioFloor.visible = false;
        scene.fog.density = 0;
        deckMat.opacity = 0.72;
        diorama.scale.setScalar(0.72);
        diorama.position.set(0, -1.2, 0);
      } else {
        renderer.setClearColor(MOOD_STYLES[currentMood].bg, 1);
        studioFloor.visible = true;
        scene.fog.density = 0.022;
        deckMat.opacity = 0.92;
        diorama.scale.setScalar(1);
        diorama.position.set(0, 0, 0);
        diorama.rotation.y = 0;
      }
    }

    function setARTransform(scaleVal, rotDeg) {
      if (!isARMode) return;
      diorama.scale.setScalar(Math.max(0.35, Math.min(1.5, scaleVal)));
      diorama.rotation.y = (rotDeg * Math.PI) / 180;
    }

    // Raycasting untuk klik & hover langsung di objek 3D
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    function getPointerNDC(event) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    }

    renderer.domElement.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });

    renderer.domElement.addEventListener('pointermove', (e) => {
      getPointerNDC(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0) {
        hoveredObj = hits[0].object;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        hoveredObj = null;
        renderer.domElement.style.cursor = 'grab';
      }
    });

    renderer.domElement.addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return; // drag kamera, bukan klik objek
      getPointerNDC(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0) {
        const data = hits[0].object.userData;
        if (data?.type === 'year' && callbacks.onSelectYear) {
          callbacks.onSelectYear(data.projectId, data.yearIndex);
        } else if (data?.type === 'project' && callbacks.onSelectProject) {
          callbacks.onSelectProject(data.projectId);
        }
      }
    });

    // Resize observer
    const onResize = () => {
      if (disposed) return;
      const w = Math.max(260, container.clientWidth);
      const h = Math.max(260, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    const resizeObs = global.ResizeObserver ? new ResizeObserver(onResize) : null;
    if (resizeObs) resizeObs.observe(container);

    // Loop animasi halus 60fps
    const clock = new THREE.Clock();
    function animate() {
      if (disposed) return;
      animFrameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Animasi Smooth Scale setiap proyek & batang arus kas
      projectNodes.forEach((node, idx) => {
        const curCf0 = node.cf0Bar.scale.y;
        const nextCf0 = curCf0 + (node.targetCf0H - curCf0) * 0.14;
        node.cf0Bar.scale.y = nextCf0;
        node.cf0Bar.position.y = -nextCf0 / 2 - 0.12;

        const curBS = node.buildingGroup.scale.y;
        const nextBS = curBS + (node.targetBuildingScale - curBS) * 0.1;
        node.buildingGroup.scale.set(1, nextBS, 1);

        node.yearBars.forEach((yb) => {
          const curPv = yb.pvMesh.scale.y;
          const nextPv = curPv + (yb.targetPvH - curPv) * 0.16;
          yb.pvMesh.scale.y = nextPv;
          yb.pvMesh.position.y = 0.24 + nextPv / 2;

          const curNom = yb.nomMesh.scale.y;
          const nextNom = curNom + (yb.targetNomH - curNom) * 0.16;
          yb.nomMesh.scale.y = nextNom;
          yb.nomMesh.position.y = 0.24 + nextNom / 2;
        });

        const curNpv = node.npvBar.scale.y;
        const nextNpv = curNpv + (node.targetNpvH - curNpv) * 0.14;
        node.npvBar.scale.y = nextNpv;
        node.npvBar.position.y = node.npvBar.userData.isNeg ? -nextNpv / 2 - 0.1 : 0.24 + nextNpv / 2;

        // Animasi mikro sektor (turbin, kristal, crane, beacon)
        node.animatedParts.forEach((p) => {
          if (p.type === 'spinZ') p.obj.rotation.z = t * p.speed + idx;
          if (p.type === 'spinY') p.obj.rotation.y = t * p.speed + idx;
          if (p.type === 'hover') p.obj.position.y = p.baseY + Math.sin(t * p.speed + idx) * p.amp;
          if (p.type === 'slideX') p.obj.position.x = Math.sin(t * p.speed + idx) * p.amp;
          if (p.type === 'pulse') {
            const s = 0.85 + Math.sin(t * p.speed + idx) * 0.22;
            p.obj.scale.setScalar(s);
          }
        });
      });

      // Animasi partikel arus kas
      const posAttr = partGeo.attributes.position;
      const dir = currentMood === 'storm' ? -1 : 1;
      for (let i = 0; i < particleCount; i++) {
        let y = posAttr.getY(i) + partSpeeds[i] * dir;
        if (y > 7.8) y = 0.2;
        if (y < 0.1) y = 7.6;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;

      // Interpolasi kamera saat berpindah preset modul
      if (cameraLerp && controls) {
        cameraLerp.alpha += 0.055;
        camera.position.lerp(cameraLerp.pos, 0.12);
        controls.target.lerp(cameraLerp.target, 0.12);
        if (cameraLerp.alpha >= 1 || camera.position.distanceTo(cameraLerp.pos) < 0.12) {
          cameraLerp = null;
        }
      }

      if (controls) {
        controls.update();
      } else {
        camera.position.set(
          Math.sin(manualYaw) * Math.cos(manualPitch) * manualDist,
          Math.sin(manualPitch) * manualDist + 1.5,
          Math.cos(manualYaw) * Math.cos(manualPitch) * manualDist
        );
        camera.lookAt(0, 1.5, -0.5);
      }

      renderer.render(scene, camera);
    }
    animate();

    return {
      mode: 'webgl-three',
      updateState,
      setCameraPreset,
      setARMode,
      setARTransform,
      getCanvas: () => renderer.domElement,
      getDataURL: () => renderer.domElement.toDataURL('image/png'),
      dispose: () => {
        disposed = true;
        cancelAnimationFrame(animFrameId);
        window.removeEventListener('resize', onResize);
        if (resizeObs) resizeObs.disconnect();
        renderer.dispose();
      }
    };
  }

  /**
   * Fallback Isometrik 2.5D (Canvas 2D) — menjamin visual tetap hidup,
   * beranimasi, dan dapat diklik bahkan saat offline / tanpa WebGL!
   */
  function createFallbackScene(container, callbacks) {
    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.cursor = 'pointer';
    container.innerHTML = '';
    container.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    let state = null;
    let yaw = 0;
    let isAR = false;
    let hitBoxes = [];
    let dragging = false;
    let lastX = 0;
    let downX = 0;
    let animId = null;

    function resize() {
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      canvas.width = Math.max(300, container.clientWidth) * dpr;
      canvas.height = Math.max(300, container.clientHeight) * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    canvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      downX = e.clientX;
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      yaw += (e.clientX - lastX) * 0.008;
      yaw = Math.max(-0.5, Math.min(0.5, yaw));
      lastX = e.clientX;
    });
    canvas.addEventListener('pointerup', (e) => {
      dragging = false;
      if (Math.abs(e.clientX - downX) > 6) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      for (const box of hitBoxes) {
        if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
          if (callbacks.onSelectProject) callbacks.onSelectProject(box.projectId);
          break;
        }
      }
    });

    function draw() {
      animId = requestAnimationFrame(draw);
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 500;
      ctx.clearRect(0, 0, w, h);

      if (!isAR) {
        const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.35, 30, w * 0.5, h * 0.5, w * 0.7);
        bgGrad.addColorStop(0, '#0f2744');
        bgGrad.addColorStop(1, '#060f1c');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);
      }

      if (!state) return;
      const FE = CapBudXR.FinanceEngine;

      // Platform isometrik
      const cx = w * 0.48 + yaw * 80;
      const cy = h * 0.62;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy + 40, Math.min(w * 0.43, 390), 86, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(14, 34, 62, 0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      hitBoxes = [];
      const maxNpv = Math.max(250, ...state.evaluations.map((e) => Math.abs(e.npv)));
      const gap = Math.min(w * 0.25, 220);

      state.evaluations.forEach((ev, idx) => {
        const proj = state.scenario.projects[idx];
        const px = cx + (idx - 1) * gap;
        const py = cy + (idx === 1 ? 18 : -8);
        const towerH = Math.max(40, (Math.max(0, ev.npv) / maxNpv) * 145 + 32);
        const isSel = state.portfolioSelectedIds.includes(ev.projectId);
        const isFoc = state.focusedProjectId === ev.projectId;

        // Fondasi CF0 ke bawah
        const cfH = Math.max(24, (ev.initialInvestment / 1300) * 58);
        ctx.fillStyle = 'rgba(225, 29, 72, 0.78)';
        ctx.fillRect(px - 28, py, 56, cfH);

        // Menara proyek
        const grad = ctx.createLinearGradient(px, py - towerH, px, py);
        grad.addColorStop(0, proj.accent);
        grad.addColorStop(1, proj.buildingColor);
        ctx.fillStyle = grad;
        ctx.fillRect(px - 42, py - towerH, 84, towerH);

        ctx.lineWidth = isSel ? 4 : isFoc ? 3 : 1.5;
        ctx.strokeStyle = isSel ? '#facc15' : '#e0f2fe';
        ctx.strokeRect(px - 42, py - towerH, 84, towerH);

        // Kartu metrik atas
        const cardW = 156;
        const cardH = 68;
        ctx.fillStyle = 'rgba(9, 18, 34, 0.92)';
        ctx.beginPath();
        ctx.roundRect(px - cardW / 2, py - towerH - cardH - 12, cardW, cardH, 10);
        ctx.fill();
        ctx.strokeStyle = ev.statusColor;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 13px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${proj.code} • ${proj.shortName}`, px, py - towerH - cardH + 10);
        ctx.fillStyle = ev.npv >= 0 ? '#6ee7b7' : '#fca5a5';
        ctx.font = 'bold 14px "Segoe UI", sans-serif';
        ctx.fillText(FE.formatIDR(ev.npv, true), px, py - towerH - cardH + 31);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '11px "Segoe UI", sans-serif';
        ctx.fillText(`IRR ${FE.formatPct(ev.irr, 1)} | ${ev.status}`, px, py - towerH - cardH + 49);

        hitBoxes.push({ x: px - 78, y: py - towerH - cardH - 12, w: 156, h: towerH + cardH + cfH + 20, projectId: ev.projectId });
      });

      ctx.restore();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
      ctx.font = '11px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Mode Isometrik 2.5D (Offline Fallback) — Klik proyek atau geser layar', 14, h - 14);
    }
    draw();

    return {
      mode: 'canvas-fallback',
      updateState: (s) => (state = s),
      setCameraPreset: () => {},
      setARMode: (v) => (isAR = Boolean(v)),
      setARTransform: () => {},
      getCanvas: () => canvas,
      getDataURL: () => canvas.toDataURL('image/png'),
      dispose: () => {
        cancelAnimationFrame(animId);
        window.removeEventListener('resize', resize);
      }
    };
  }

  function create(container, callbacks = {}) {
    if (global.THREE && global.THREE.WebGLRenderer) {
      try {
        return createThreeScene(container, callbacks);
      } catch (err) {
        console.warn('WebGL Three.js gagal, beralih ke fallback 2.5D:', err);
      }
    }
    return createFallbackScene(container, callbacks);
  }

  CapBudXR.Scene3D = { create, CAMERA_PRESETS };
})(window);
