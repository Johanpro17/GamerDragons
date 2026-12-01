(() => {
  'use strict';

  if (!window.THREE) {
    const root = document.getElementById('world3d');
    const loading = document.getElementById('worldLoading');
    const exit = document.getElementById('worldExit');
    const button = document.getElementById('btnWorld');
    const openUnavailable = () => {
      root.classList.add('is-open');
      root.setAttribute('aria-hidden', 'false');
      document.body.classList.add('is-world');
      window.dragonGame.suspendArcade();
      loading.hidden = false;
      loading.textContent = 'NO SE PUDO CARGAR THREE.JS.\nREVISA TU CONEXIÓN A INTERNET Y RECARGA LA PÁGINA.';
      exit.focus({ preventScroll: true });
    };
    button.addEventListener('click', openUnavailable);
    exit.addEventListener('click', () => {
      root.classList.remove('is-open');
      root.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('is-world');
      window.dragonGame.showTitle();
      button.focus({ preventScroll: true });
    });
    return;
  }

  const root = document.getElementById('world3d');
  const canvas = document.getElementById('worldCanvas');
  const loading = document.getElementById('worldLoading');
  const regionLabel = document.getElementById('worldRegion');
  const positionLabel = document.getElementById('worldPosition');
  const exitButton = document.getElementById('worldExit');
  const menuButton = document.getElementById('btnWorld');
  const lobby = document.getElementById('worldLobby');
  const lobbyBack = document.getElementById('worldLobbyBack');
  const botStartButton = document.getElementById('worldBotStart');
  const localStartButton = document.getElementById('worldLocalStart');
  const createRoomButton = document.getElementById('worldCreateRoom');
  const joinForm = document.getElementById('worldJoinForm');
  const roomCodeInput = document.getElementById('worldRoomCode');
  const networkStatus = document.getElementById('worldNetworkStatus');
  const invitePanel = document.getElementById('worldInvite');
  const inviteCodeOutput = document.getElementById('worldInviteCode');
  const inviteStatus = document.getElementById('worldInviteStatus');
  const inviteCancelButton = document.getElementById('worldInviteCancel');
  const modeLabel = document.getElementById('worldModeLabel');
  const worldHint = document.getElementById('worldHint');
  const talkLabel = document.getElementById('worldTalk');
  const voiceButton = document.getElementById('worldVoice');
  const pauseToggle = document.getElementById('worldPauseButton');
  const pausePanel = document.getElementById('worldPause');
  const pauseResumeButton = document.getElementById('worldPauseResume');
  const pauseMapButton = document.getElementById('worldPauseMap');
  const pauseExitButton = document.getElementById('worldPauseExit');
  const touchFireButton = document.getElementById('worldTouchFire');
  const touchFire2Button = document.getElementById('worldTouchFire2');
  const touchTalkButton = document.getElementById('worldTouchTalk');
  const touchTalkLabel = touchTalkButton ? touchTalkButton.querySelector('small') : null;
  const heldKeys = new Set();
  const touchButtons = new Set();
  const playerCharacters = ['toothless', 'light'];
  const CHUNK_SIZE = 32;
  const CELL_SIZE = 2;
  const CELLS_PER_CHUNK = CHUNK_SIZE / CELL_SIZE;
  const VISIBLE_RADIUS = 3;
  const BIOME_LENGTH = 176;
  const MAX_FLIGHT_HEIGHT = 14;
  const UP = new THREE.Vector3(0, 1, 0);
  const tempObject = new THREE.Object3D();
  const tempColor = new THREE.Color();
  const wildlifeGeometry = new THREE.BoxGeometry(1, 1, 1);

  const BIOMES = [
    { name: 'ISLAS DEL ALBA', ground: '#527b49', grass: '#78a953', soil: '#71543e', rock: '#777774', leaves: '#347147' },
    { name: 'BOSQUE ESMERALDA', ground: '#397760', grass: '#66aa82', soil: '#50463b', rock: '#617378', leaves: '#235c49' },
    { name: 'VALLE DE OBSIDIANA', ground: '#61565e', grass: '#997a6d', soil: '#403640', rock: '#302c39', leaves: '#624655' },
    { name: 'CUMBRES DE CRISTAL', ground: '#7795a0', grass: '#bbd7bd', soil: '#526475', rock: '#96b1c2', leaves: '#407f8d' }
  ];

  const WILDLIFE_COLORS = [
    { bird: '#f5d477', belly: '#fff1cb', beak: '#ec8d49', animal: '#bd7044', dark: '#593c36' },
    { bird: '#8fe0cc', belly: '#e5fff0', beak: '#e9a54c', animal: '#9b7655', dark: '#453d39' },
    { bird: '#d8a8dc', belly: '#f8e8f4', beak: '#edaa6b', animal: '#b58a75', dark: '#52434c' },
    { bird: '#d8edff', belly: '#ffffff', beak: '#eca35f', animal: '#d2e0e0', dark: '#586e7b' }
  ];

  const controls = [
    { forward: false, back: false, left: false, right: false, jump: false, fly: false },
    { forward: false, back: false, left: false, right: false, jump: false, fly: false }
  ];

  let renderer;
  let scene;
  let camera;
  let terrainMaterial;
  let foliageMaterial;
  let trunkMaterial;
  let sharedBlock;
  let water;
  let skyDome;
  let sunGlow;
  let light;
  let crystalGeometry;
  let crystalMaterial;
  let isOpen = false;
  let frame = 0;
  let lastTime = 0;
  let hudTimer = 0;
  let cameraYaw = 0;
  let cameraTilt = 21;
  let crystalsFound = 0;
  let pointerId = null;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let playMode = 'lobby';
  let peer = null;
  let roomConnection = null;
  let peerLoader;
  let worldPaused = false;
  let freeFireCooldown = 0;
  let networkTimer = 0;
  let networkSent = 0;
  let networkReceived = 0;
  let remoteCameraYaw = 0;

  /* ---------- voz online (WebRTC por PeerJS) ---------- */
  const voice = {
    local: null,
    remote: null,
    audio: null,
    calls: [],
    pendingCalls: [],
    roomCode: null,
    started: false,
    asking: false,
    callActive: false,
    muted: false,
    error: false,
    remoteKnown: false,
    remoteHasMic: false
  };

  const chunks = new Map();
  const crystals = new Set();
  const clouds = [];
  const wildlife = new Set();
  let wildlifeMaterials = [];
  const players = [];
  const remoteStates = [null, null];
  const npcs3d = [];
  const npcMaterials = new Map();
  let nearNpc = null;
  let talkTimer = 0;
  let talkText = '';
  let pointerStartX = 0;
  let pointerStartY = 0;

  function hash(x, z) {
    const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
    return value - Math.floor(value);
  }

  function positiveModulo(value, divisor) {
    return ((value % divisor) + divisor) % divisor;
  }

  function biomeAt(x, z) {
    const band = Math.floor((BIOME_LENGTH / 2 - z) / BIOME_LENGTH);
    const crossBand = Math.floor((x + BIOME_LENGTH / 2) / BIOME_LENGTH);
    return BIOMES[positiveModulo(band + crossBand * 2, BIOMES.length)];
  }

  function heightAt(x, z) {
    const gridX = Math.floor(x / CELL_SIZE);
    const gridZ = Math.floor(z / CELL_SIZE);
    const hills = Math.sin(gridX * 0.21) + Math.cos(gridZ * 0.18) + Math.sin((gridX + gridZ) * 0.12);
    return THREE.MathUtils.clamp(Math.floor(1.7 + hills * 0.57 + hash(gridX, gridZ) * 0.8), 0, 3);
  }

  function groundAt(x, z) {
    return 2 + heightAt(x, z) * 2 - 0.18;
  }

  function colorAt(hex, seed, amount = 0.09) {
    return tempColor.set(hex).offsetHSL(0, 0, (seed - 0.5) * amount);
  }

  function setInstance(mesh, index, x, y, z, sx, sy, sz, color) {
    tempObject.position.set(x, y, z);
    tempObject.scale.set(sx, sy, sz);
    tempObject.rotation.set(0, 0, 0);
    tempObject.updateMatrix();
    mesh.setMatrixAt(index, tempObject.matrix);
    if (color) mesh.setColorAt(index, color);
  }

  function makeMaterial(color, options = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: 0.86,
      metalness: 0.02,
      ...options
    });
  }

  /* Cielo con degradado realista y sol con halo, todo generado por código. */
  function makeSkyMaterial() {
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 4;
    skyCanvas.height = 256;
    const context = skyCanvas.getContext('2d');
    const gradient = context.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, '#2f7fc4');
    gradient.addColorStop(0.42, '#79bde0');
    gradient.addColorStop(0.72, '#c6e6ee');
    gradient.addColorStop(1, '#eef6f1');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 4, 256);
    const texture = new THREE.CanvasTexture(skyCanvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    return new THREE.MeshBasicMaterial({
      map: texture,
      side: THREE.BackSide,
      fog: false
    });
  }

  function makeSunGlow() {
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 128;
    glowCanvas.height = 128;
    const context = glowCanvas.getContext('2d');
    const gradient = context.createRadialGradient(64, 64, 3, 64, 64, 62);
    gradient.addColorStop(0, 'rgba(255,252,238,1)');
    gradient.addColorStop(0.24, 'rgba(255,241,200,.86)');
    gradient.addColorStop(0.56, 'rgba(255,228,164,.3)');
    gradient.addColorStop(1, 'rgba(255,228,164,0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(64, 64, 62, 0, Math.PI * 2);
    context.fill();
    const texture = new THREE.CanvasTexture(glowCanvas);
    texture.encoding = THREE.sRGBEncoding;
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(190, 190, 1);
    return sprite;
  }

  let contactShadowTexture = null;

  function getContactShadowTexture() {
    if (contactShadowTexture) return contactShadowTexture;
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const context = shadowCanvas.getContext('2d');
    const gradient = context.createRadialGradient(64, 64, 6, 64, 64, 62);
    gradient.addColorStop(0, 'rgba(0,0,0,.62)');
    gradient.addColorStop(0.55, 'rgba(0,0,0,.3)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(64, 64, 62, 0, Math.PI * 2);
    context.fill();
    contactShadowTexture = new THREE.CanvasTexture(shadowCanvas);
    return contactShadowTexture;
  }

  function makeContactShadow(radius) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2, radius * 2),
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.62
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 3;
    return mesh;
  }

  /* Sombra de contacto para personajes apoyados en el suelo. */
  function addGroundShadow(group, radius, localY = 0.21) {
    const shadow = makeContactShadow(radius);
    shadow.position.y = localY;
    group.add(shadow);
    return shadow;
  }

  function buildWorld() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#b7dbe6');
    scene.fog = new THREE.Fog('#b7dbe6', 120, 430);

    camera = new THREE.PerspectiveCamera(50, 1, 0.1, 640);
    camera.position.set(0, 13, 23);

    /* Calidad adaptada: en móvil se mantiene fluido y en escritorio se
       activan sombras suaves, antialias y mayor resolución. */
    const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const highQuality = !coarsePointer && !reducedMotion;

    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: highQuality,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, highQuality ? 2 : 1.6));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = highQuality;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    sharedBlock = new THREE.BoxGeometry(2, 2, 2);
    terrainMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0 });
    foliageMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.94 });
    trunkMaterial = makeMaterial('#ffffff');
    crystalGeometry = new THREE.OctahedronGeometry(0.62, 0);
    crystalMaterial = makeMaterial('#8af6ef', {
      emissive: '#32b5a7',
      emissiveIntensity: 0.72,
      roughness: 0.27,
      metalness: 0.16
    });
    wildlifeMaterials = WILDLIFE_COLORS.map((colors) => ({
      bird: makeMaterial(colors.bird, { roughness: 0.78 }),
      belly: makeMaterial(colors.belly, { roughness: 0.88 }),
      beak: makeMaterial(colors.beak, { roughness: 0.72 }),
      animal: makeMaterial(colors.animal, { roughness: 0.92 }),
      dark: makeMaterial(colors.dark, { roughness: 0.92 })
    }));

    const hemisphere = new THREE.HemisphereLight('#dff2ff', '#59694f', 0.72);
    scene.add(hemisphere);

    light = new THREE.DirectionalLight('#fff1cf', 1.08);
    light.position.set(-60, 88, 52);
    light.castShadow = highQuality;
    if (highQuality) {
      light.shadow.mapSize.set(1536, 1536);
      const shadowSpan = 62;
      light.shadow.camera.left = -shadowSpan;
      light.shadow.camera.right = shadowSpan;
      light.shadow.camera.top = shadowSpan;
      light.shadow.camera.bottom = -shadowSpan;
      light.shadow.camera.near = 20;
      light.shadow.camera.far = 230;
      light.shadow.bias = -0.0005;
      light.shadow.normalBias = 0.035;
    }
    scene.add(light);
    scene.add(light.target);

    const waterMaterial = makeMaterial('#3f8ea1', {
      transparent: true,
      opacity: 0.84,
      roughness: 0.16,
      metalness: 0.34
    });
    water = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.85;
    water.receiveShadow = highQuality;
    scene.add(water);

    skyDome = new THREE.Mesh(new THREE.SphereGeometry(540, 32, 20), makeSkyMaterial());
    scene.add(skyDome);
    sunGlow = makeSunGlow();
    scene.add(sunGlow);

    createClouds();
    players.push(createDragon(0), createDragon(1));
    buildNpcs();
    buildNearbyChunks(true);
    updateBiomeColors(0, 0);
    resize();
  }

  function addBox(parent, material, position, size, castShadow = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...position);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  }

  const DRAGON_APPEARANCES = {
    toothless: {
      body: '#263449',
      dark: '#111c2c',
      belly: '#627b79',
      wing: '#416f65',
      eye: '#c1ff69',
      claw: '#dce4cb',
      marker: '#ff985b',
      fin: '#e66c58',
      glow: '#86efff'
    },
    light: {
      body: '#e8f4ec',
      dark: '#9eb9c4',
      belly: '#ffffff',
      wing: '#77b9c9',
      eye: '#48dded',
      claw: '#405667',
      marker: '#85efff',
      fin: '#83dce4',
      glow: '#86efff'
    }
  };

  function applyDragonAppearance(player, character) {
    const appearance = DRAGON_APPEARANCES[character];
    const materials = player.group.userData.appearanceMaterials;
    if (!appearance || !materials || player.group.userData.character === character) return;
    for (const key of ['body', 'dark', 'belly', 'wing', 'eye', 'claw', 'marker', 'fin', 'collar']) {
      materials[key].color.set(key === 'collar' ? appearance.marker : appearance[key]);
    }
    materials.eye.emissive.set(appearance.eye);
    materials.marker.emissive.set(appearance.marker);
    player.group.userData.glow.visible = character === 'light';
    player.group.userData.glow.color.set(appearance.glow);
    player.group.userData.character = character;
  }

  function createDragon(id) {
    const group = new THREE.Group();
    scene.add(group);

    const primary = id === 0 ? '#263449' : '#e8f4ec';
    const dark = id === 0 ? '#111c2c' : '#9eb9c4';
    const bellyColor = id === 0 ? '#627b79' : '#ffffff';
    const wingColor = id === 0 ? '#416f65' : '#77b9c9';
    const eyeColor = id === 0 ? '#c1ff69' : '#48dded';
    const body = makeMaterial(primary, { roughness: 0.69 });
    const darkMaterial = makeMaterial(dark, { roughness: 0.73 });
    const belly = makeMaterial(bellyColor, { roughness: 0.82 });
    const wing = makeMaterial(wingColor, { roughness: 0.7, side: THREE.DoubleSide });
    const eye = makeMaterial(eyeColor, { emissive: eyeColor, emissiveIntensity: 0.55 });
    const white = makeMaterial('#fff9dc', { roughness: 0.35 });
    const claw = makeMaterial(id === 0 ? '#dce4cb' : '#405667', { roughness: 0.5 });

    const markerColor = id === 0 ? '#ff985b' : '#85efff';
    const markerMaterial = makeMaterial(markerColor, {
      emissive: markerColor,
      emissiveIntensity: 0.7,
      roughness: 0.36
    });
    const marker = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.075, 7, 18),
      markerMaterial
    );
    marker.rotation.x = Math.PI / 2;
    marker.position.set(0, 0.12, 0);
    marker.castShadow = false;
    group.add(marker);

    /* ------- torso: pecho ancho, caderas y panza clara ------- */
    const bodyMesh = addBox(group, body, [0, 0.95, -0.35], [0.95, 0.7, 1.1]);
    addBox(group, body, [0, 0.93, 0.5], [0.86, 0.66, 0.8]);
    addBox(group, belly, [0, 0.6, 0.0], [0.7, 0.5, 1.6], false);
    addBox(group, darkMaterial, [0, 1.24, 0.05], [0.6, 0.14, 1.5]);
    for (const sign of [-1, 1]) {
      addBox(group, body, [sign * 0.42, 1.14, -0.15], [0.3, 0.34, 0.55]);
    }

    /* ------- cuello largo de dragón ------- */
    addBox(group, body, [0, 1.15, -0.95], [0.62, 0.5, 0.5]);
    addBox(group, body, [0, 1.32, -1.28], [0.52, 0.46, 0.45]);
    addBox(group, body, [0, 1.45, -1.55], [0.44, 0.42, 0.4]);
    addBox(group, belly, [0, 0.98, -1.12], [0.4, 0.3, 0.62], false);

    /* ------- cabeza: cráneo, hocico, mandíbula, ojos y cuernos ------- */
    addBox(group, body, [0, 1.5, -1.85], [0.58, 0.5, 0.5]);
    addBox(group, body, [0, 1.4, -2.2], [0.4, 0.3, 0.45]);
    addBox(group, darkMaterial, [0, 1.23, -2.13], [0.34, 0.1, 0.44]);
    addBox(group, body, [0, 1.14, -2.15], [0.34, 0.13, 0.42]);
    addBox(group, darkMaterial, [0, 1.5, -2.39], [0.2, 0.09, 0.1], false);
    for (const sign of [-1, 1]) {
      addBox(group, white, [sign * 0.26, 1.6, -1.95], [0.2, 0.24, 0.16], false);
      addBox(group, eye, [sign * 0.3, 1.6, -2.0], [0.1, 0.16, 0.08], false);
      addBox(group, darkMaterial, [sign * 0.24, 1.75, -1.9], [0.26, 0.1, 0.34], false);
      for (let i = 0; i < 3; i++) {
        addBox(group, white, [sign * 0.16, 1.19, -2.02 - i * 0.12], [0.07, 0.1, 0.07], false);
      }
      const horn = addBox(group, darkMaterial, [sign * 0.18, 1.78, -1.66], [0.14, 0.42, 0.16]);
      horn.rotation.x = 0.6;
      const smallHorn = addBox(group, darkMaterial, [sign * 0.3, 1.66, -1.72], [0.1, 0.26, 0.11]);
      smallHorn.rotation.x = 0.8;
      const ear = addBox(group, darkMaterial, [sign * 0.34, 1.56, -1.7], [0.18, 0.22, 0.06]);
      ear.rotation.y = sign * 0.6;
    }

    /* ------- espinas del cuello y el lomo ------- */
    const backSpikes = [
      [0, 1.68, -1.5, 0.14, 0.24, 0.14],
      [0, 1.56, -1.24, 0.15, 0.24, 0.15],
      [0, 1.42, -0.92, 0.16, 0.24, 0.16],
      [0, 1.36, -0.55, 0.17, 0.24, 0.17],
      [0, 1.36, 0.85, 0.15, 0.2, 0.15]
    ];
    for (const [sx, sy, sz, sw, sh, sd] of backSpikes) {
      addBox(group, darkMaterial, [sx, sy, sz], [sw, sh, sd]).rotation.x = 0.5;
    }

    /* ------- alas de verdadero dragón: brazo, dedos y membrana ------- */
    for (const sign of [-1, 1]) {
      const wingRoot = new THREE.Group();
      wingRoot.position.set(sign * 0.5, 1.28, -0.15);
      group.add(wingRoot);
      const wingPart = (material, x, y, z, w, h, d, shadow = true) =>
        addBox(wingRoot, material, [sign * x, y, z], [w, h, d], shadow);
      // brazo: hombro → codo → muñeca → garra
      const humerus = wingPart(darkMaterial, 0.4, 0.12, 0, 0.75, 0.18, 0.24);
      humerus.rotation.z = sign * 0.12;
      wingPart(darkMaterial, 0.78, 0.17, 0, 0.16, 0.16, 0.18);
      const forearm = wingPart(darkMaterial, 1.12, 0.2, 0, 0.6, 0.15, 0.2);
      forearm.rotation.z = sign * 0.08;
      wingPart(darkMaterial, 1.44, 0.22, 0, 0.14, 0.14, 0.16);
      wingPart(claw, 1.6, 0.24, -0.1, 0.18, 0.1, 0.14);
      // membrana en capas con borde posterior festoneado
      wingPart(wing, 1.45, 0, 0.4, 0.5, 0.06, 0.8, false);
      wingPart(wing, 1.05, 0.02, 0.55, 0.55, 0.06, 1.1, false);
      wingPart(wing, 0.6, 0.04, 0.55, 0.5, 0.06, 1.05, false);
      wingPart(wing, 0.4, 0.06, 0.4, 0.3, 0.06, 0.8, false);
      // dedos del ala que abren el abanico
      const fingers = [
        [1.375, 0.495, 1.0, -0.15],
        [1.09, 0.571, 1.3, -0.5],
        [0.737, 0.495, 1.5, -0.85],
        [0.684, 0.181, 1.0, -1.2]
      ];
      for (const [fx, fz, flen, fa] of fingers) {
        const finger = wingPart(darkMaterial, fx, 0.16, fz, 0.13, 0.09, flen);
        finger.rotation.y = sign * fa;
      }
      group.userData[sign < 0 ? 'leftWing' : 'rightWing'] = wingRoot;
    }

    /* ------- cuatro patas: traseras y delanteras ------- */
    const legDefs = [
      ['leftLeg', -0.45, 0.55, true],
      ['rightLeg', 0.45, 0.55, true],
      ['frontLeftLeg', -0.44, -0.55, false],
      ['frontRightLeg', 0.44, -0.55, false]
    ];
    for (const [key, lx, lz, hind] of legDefs) {
      const leg = new THREE.Group();
      leg.position.set(lx, 0.9, lz);
      group.add(leg);
      if (hind) {
        addBox(leg, body, [0, -0.05, 0], [0.36, 0.55, 0.6]);
        addBox(leg, darkMaterial, [0, -0.45, 0.05], [0.26, 0.4, 0.3]);
        addBox(leg, darkMaterial, [0, -0.8, 0], [0.3, 0.2, 0.45]);
        for (const toe of [-1, 0, 1]) {
          addBox(leg, claw, [toe * 0.1, -0.84, -0.25], [0.08, 0.1, 0.14], false);
        }
      } else {
        addBox(leg, body, [0, -0.1, 0], [0.3, 0.5, 0.45]);
        addBox(leg, darkMaterial, [0, -0.5, 0.02], [0.22, 0.45, 0.26]);
        addBox(leg, darkMaterial, [0, -0.8, 0.02], [0.26, 0.18, 0.4]);
        for (const toe of [-1, 0, 1]) {
          addBox(leg, claw, [toe * 0.09, -0.83, -0.22], [0.07, 0.09, 0.13], false);
        }
      }
      group.userData[key] = leg;
    }

    /* ------- cola larga con aleta ------- */
    const tail = new THREE.Group();
    tail.position.set(0, 1.0, 0.85);
    group.add(tail);
    addBox(tail, body, [0, -0.05, 0.35], [0.5, 0.45, 0.7]);
    addBox(tail, body, [0, -0.1, 0.95], [0.36, 0.34, 0.55]);
    addBox(tail, body, [0, -0.14, 1.42], [0.26, 0.26, 0.45]);
    addBox(tail, darkMaterial, [0, -0.17, 1.8], [0.18, 0.18, 0.35]);
    const finMaterial = makeMaterial(id === 0 ? '#e66c58' : '#83dce4');
    const fin = addBox(tail, finMaterial, [0, -0.14, 2.1], [0.6, 0.16, 0.4]);
    fin.rotation.y = Math.PI / 4;
    for (const [sy, sz, sh] of [[0.24, 0.35, 0.16], [0.16, 0.9, 0.14], [0.08, 1.35, 0.12]]) {
      addBox(tail, darkMaterial, [0, sy, sz], [0.13, sh, 0.13]).rotation.x = 0.5;
    }

    const collarMaterial = makeMaterial(markerColor);
    const collar = addBox(group, collarMaterial, [0, 1.3, -0.6], [0.58, 0.16, 0.26]);
    collar.rotation.x = -0.12;
    group.userData.tail = tail;
    group.userData.body = bodyMesh;
    group.userData.appearanceMaterials = {
      body,
      dark: darkMaterial,
      belly,
      wing,
      eye,
      claw,
      marker: markerMaterial,
      fin: finMaterial,
      collar: collarMaterial
    };

    const glow = new THREE.PointLight('#86efff', 0.8, 8);
    glow.position.set(0, 1.5, 0);
    group.add(glow);
    group.userData.glow = glow;

    group.scale.setScalar(1.22);
    const x = id === 0 ? -2.4 : 2.4;
    const z = 0;
    group.position.set(x, groundAt(x, z), z);

    const shadow = makeContactShadow(1.9);
    shadow.position.set(x, groundAt(x, z) + 0.22, z);
    scene.add(shadow);

    return {
      id,
      group,
      shadow,
      velocityX: 0,
      velocityZ: 0,
      velocityY: 0,
      yaw: 0,
      grounded: true,
      jumpWasDown: false,
      walkTime: 0,
      x,
      z
    };
  }

  /* ---------------- personajes NPC: Hipo y Astrid ---------------- */
  const NPC_DEFS = [
    {
      id: 'hipo',
      name: 'HIPO',
      x: -5.5,
      z: -4,
      lines: [
        'Hipo: «Los dragones no son armas… son amigos.»',
        'Hipo: «La inteligencia vence a la fuerza, siempre.»',
        'Hipo: «Chimuelo confía en ti. No lo hagas mentir.»',
        'Hipo saca un boceto de invento y lo guarda rápido.'
      ]
    },
    {
      id: 'astrid',
      name: 'ASTRID',
      x: 5.5,
      z: -4,
      lines: [
        'Astrid: «Valentía es hacer lo correcto, aunque dé miedo.»',
        'Astrid: «Entrena hoy para vencer mañana.»',
        'Astrid afila su hacha y te saluda con la cabeza.',
        'Astrid: «Tormenta me dijo que te viera… tiene buen ojo.»'
      ]
    }
  ];

  function npcMat(color, options) {
    const key = color + JSON.stringify(options || {});
    if (!npcMaterials.has(key)) npcMaterials.set(key, makeMaterial(color, options));
    return npcMaterials.get(key);
  }

  function makeNameTag(text) {
    const tagCanvas = document.createElement('canvas');
    tagCanvas.width = 256;
    tagCanvas.height = 64;
    const ctx = tagCanvas.getContext('2d');
    ctx.fillStyle = 'rgba(10,6,18,0.8)';
    ctx.fillRect(6, 8, 244, 48);
    ctx.strokeStyle = 'rgba(165,255,224,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 8, 244, 48);
    ctx.font = 'bold 30px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(text, 128, 34);
    const texture = new THREE.CanvasTexture(tagCanvas);
    texture.minFilter = THREE.NearestFilter;
    texture.magFilter = THREE.NearestFilter;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false
    }));
    sprite.scale.set(2.4, 0.6, 1);
    sprite.position.set(0, 3.1, 0);
    return sprite;
  }

  function buildHipo(group) {
    const skin = npcMat('#f2c9a0');
    const hair = npcMat('#5a3a1e');
    const top = npcMat('#6e4a2c');
    const dark = npcMat('#4c3220');
    const boots = npcMat('#33241a');
    const metal = npcMat('#9aa3ad');
    const steel = npcMat('#3d4149');
    const pack = npcMat('#57636f');
    const strap = npcMat('#3a2816');
    const screen = npcMat('#4fc3f7', { emissive: '#4fc3f7', emissiveIntensity: 0.55 });
    const redLight = npcMat('#ff5a5a', { emissive: '#ff5a5a', emissiveIntensity: 0.5 });

    /* pierna izquierda con bota */
    addBox(group, boots, [-0.17, 0.13, 0.03], [0.3, 0.26, 0.42]);
    addBox(group, dark, [-0.17, 0.7, 0], [0.3, 0.9, 0.32]);
    /* pierna derecha protésica: encaje, segmentos, correas y pie metálico */
    addBox(group, dark, [0.17, 0.98, 0], [0.3, 0.42, 0.32]);
    addBox(group, steel, [0.17, 0.74, 0], [0.32, 0.1, 0.34]);
    addBox(group, metal, [0.17, 0.56, 0], [0.24, 0.3, 0.26]);
    addBox(group, strap, [0.17, 0.42, 0], [0.3, 0.07, 0.32]);
    addBox(group, metal, [0.17, 0.28, 0], [0.24, 0.24, 0.26]);
    addBox(group, steel, [0.17, 0.12, 0.05], [0.3, 0.14, 0.44]);

    /* torso + cinturón con hebilla */
    addBox(group, top, [0, 1.56, 0], [0.72, 0.9, 0.44]);
    addBox(group, npcMat('#2f2013'), [0, 1.14, 0], [0.76, 0.14, 0.48]);
    addBox(group, metal, [0, 1.14, 0.25], [0.16, 0.14, 0.05]);
    /* arnés de vuelo cruzado con hebilla */
    const strapA = addBox(group, strap, [0, 1.58, 0.24], [0.1, 1.0, 0.05]);
    strapA.rotation.z = 0.52;
    const strapB = addBox(group, strap, [0, 1.58, 0.24], [0.1, 1.0, 0.05]);
    strapB.rotation.z = -0.52;
    addBox(group, metal, [0, 1.58, 0.28], [0.15, 0.17, 0.05]);
    /* mochila de vuelo */
    addBox(group, pack, [0, 1.6, -0.33], [0.54, 0.74, 0.24]);
    addBox(group, steel, [0, 1.96, -0.33], [0.4, 0.1, 0.2]);

    /* brazos */
    for (const sign of [-1, 1]) {
      addBox(group, top, [sign * 0.47, 1.66, 0], [0.22, 0.6, 0.26]);
      addBox(group, skin, [sign * 0.47, 1.3, 0], [0.2, 0.16, 0.22]);
    }
    /* invento con pantalla cian, antena y luz roja */
    addBox(group, metal, [0.6, 1.2, 0.08], [0.3, 0.26, 0.16]);
    addBox(group, screen, [0.6, 1.22, 0.17], [0.2, 0.12, 0.03]);
    addBox(group, steel, [0.6, 1.36, 0.08], [0.3, 0.06, 0.16]);
    addBox(group, metal, [0.69, 1.5, 0.08], [0.04, 0.24, 0.04]);
    addBox(group, redLight, [0.69, 1.64, 0.08], [0.08, 0.07, 0.08]);

    /* cabeza: cuello, ojos verdes, pecas y pelo despeinado */
    addBox(group, skin, [0, 2.06, 0], [0.26, 0.16, 0.26]);
    addBox(group, skin, [0, 2.36, 0], [0.6, 0.56, 0.54]);
    addBox(group, skin, [-0.32, 2.34, 0], [0.08, 0.16, 0.1]);
    addBox(group, skin, [0.32, 2.34, 0], [0.08, 0.16, 0.1]);
    for (const sign of [-1, 1]) {
      addBox(group, npcMat('#ffffff'), [sign * 0.14, 2.42, 0.27], [0.15, 0.14, 0.04], false);
      addBox(group, npcMat('#3fae5a', { emissive: '#3fae5a', emissiveIntensity: 0.35 }),
        [sign * 0.14, 2.42, 0.29], [0.09, 0.1, 0.03], false);
    }
    addBox(group, npcMat('#c98d6b'), [0.05, 2.24, 0.28], [0.16, 0.05, 0.03], false);
    addBox(group, npcMat('#d9a877'), [0.2, 2.3, 0.28], [0.05, 0.05, 0.03], false);
    addBox(group, npcMat('#d9a877'), [0.24, 2.24, 0.28], [0.05, 0.05, 0.03], false);
    addBox(group, npcMat('#d9a877'), [-0.2, 2.3, 0.28], [0.05, 0.05, 0.03], false);
    /* pelo castaño con mechones puntiagudos */
    addBox(group, hair, [0, 2.68, 0], [0.64, 0.2, 0.58]);
    addBox(group, hair, [0, 2.56, 0.22], [0.6, 0.14, 0.14]);
    const spikeA = addBox(group, hair, [-0.18, 2.84, 0], [0.16, 0.26, 0.16]);
    spikeA.rotation.z = 0.5;
    const spikeB = addBox(group, hair, [0.04, 2.88, 0], [0.16, 0.3, 0.16]);
    spikeB.rotation.z = -0.15;
    const spikeC = addBox(group, hair, [0.24, 2.8, 0], [0.16, 0.24, 0.16]);
    spikeC.rotation.z = -0.55;
  }

  function buildAstrid(group) {
    const skin = npcMat('#f2c9a0');
    const hair = npcMat('#f4d774');
    const braid = npcMat('#d9b84a');
    const armor = npcMat('#8fa0b8');
    const armorDark = npcMat('#61748d');
    const ridge = npcMat('#aab8c8');
    const fur = npcMat('#e8dcc8');
    const bracer = npcMat('#5a3a1e');
    const skirt = npcMat('#7a4a2f');
    const boots = npcMat('#6b4a2f');
    const axeHead = npcMat('#c3ccd6');

    /* botas altas con pelaje */
    for (const sign of [-1, 1]) {
      addBox(group, boots, [sign * 0.17, 0.24, 0.03], [0.32, 0.48, 0.44]);
      addBox(group, fur, [sign * 0.17, 0.52, 0.03], [0.34, 0.14, 0.46]);
      addBox(group, skin, [sign * 0.17, 0.78, 0], [0.26, 0.4, 0.28]);
    }
    /* falda de cuero con pliegues */
    addBox(group, skirt, [0, 1.14, 0], [0.8, 0.3, 0.52]);
    addBox(group, skirt, [0, 0.98, 0], [0.9, 0.12, 0.58]);
    addBox(group, npcMat('#5f3822'), [0, 0.92, 0], [0.92, 0.06, 0.6]);

    /* armadura con nervadura y estrías */
    addBox(group, armor, [0, 1.72, 0], [0.7, 0.84, 0.44]);
    addBox(group, ridge, [0, 1.72, 0.24], [0.1, 0.84, 0.04]);
    addBox(group, armorDark, [0, 1.9, 0.235], [0.6, 0.07, 0.03]);
    addBox(group, armorDark, [0, 1.6, 0.235], [0.6, 0.07, 0.03]);

    /* hombreras de pelaje, brazos con brazaletes y manos */
    for (const sign of [-1, 1]) {
      addBox(group, fur, [sign * 0.45, 2.08, 0], [0.32, 0.26, 0.48]);
      addBox(group, npcMat('#c9b99a'), [sign * 0.45, 1.96, 0], [0.3, 0.1, 0.44]);
      addBox(group, armor, [sign * 0.47, 1.76, 0], [0.22, 0.44, 0.26]);
      addBox(group, bracer, [sign * 0.47, 1.4, 0], [0.24, 0.34, 0.28]);
      addBox(group, skin, [sign * 0.47, 1.18, 0], [0.2, 0.14, 0.22]);
    }

    /* hacha vikinga: mango largo, envoltura, hoja y filo */
    addBox(group, boots, [0.66, 1.5, 0.02], [0.1, 1.9, 0.1]);
    addBox(group, npcMat('#4a3524'), [0.66, 1.06, 0.02], [0.13, 0.34, 0.13]);
    addBox(group, axeHead, [0.78, 2.36, 0.02], [0.34, 0.34, 0.12]);
    addBox(group, npcMat('#f4f7fa'), [0.98, 2.36, 0.02], [0.08, 0.3, 0.1]);
    addBox(group, axeHead, [0.72, 2.14, 0.02], [0.2, 0.14, 0.1]);

    /* cabeza: cuello, ojos azules, pelo rubio y trenza */
    addBox(group, skin, [0, 2.14, 0], [0.24, 0.16, 0.24]);
    addBox(group, skin, [0, 2.44, 0], [0.58, 0.54, 0.52]);
    addBox(group, skin, [-0.31, 2.42, 0], [0.08, 0.16, 0.1]);
    addBox(group, skin, [0.31, 2.42, 0], [0.08, 0.16, 0.1]);
    for (const sign of [-1, 1]) {
      addBox(group, npcMat('#ffffff'), [sign * 0.14, 2.5, 0.26], [0.15, 0.14, 0.04], false);
      addBox(group, npcMat('#4aa3f0', { emissive: '#4aa3f0', emissiveIntensity: 0.35 }),
        [sign * 0.14, 2.5, 0.28], [0.09, 0.1, 0.03], false);
    }
    addBox(group, npcMat('#c98d6b'), [-0.04, 2.32, 0.27], [0.16, 0.05, 0.03], false);
    addBox(group, hair, [0, 2.76, 0], [0.62, 0.2, 0.56]);
    addBox(group, hair, [0, 2.64, 0.21], [0.58, 0.14, 0.14]);
    addBox(group, hair, [-0.3, 2.48, 0], [0.12, 0.44, 0.52]);
    addBox(group, hair, [0.3, 2.48, 0], [0.12, 0.44, 0.52]);
    /* trenza trasera con segmentos y atado */
    for (let i = 0; i < 4; i++) {
      addBox(group, i % 2 === 0 ? hair : braid,
        [-0.3 - i * 0.03, 2.4 - i * 0.24, -0.26 - i * 0.03],
        [0.17 - i * 0.02, 0.26, 0.17 - i * 0.02]);
    }
    addBox(group, npcMat('#2f2013'), [-0.4, 1.4, -0.36], [0.14, 0.1, 0.14]);
  }

  function buildNpcs() {
    for (const def of NPC_DEFS) {
      const group = new THREE.Group();
      const baseY = groundAt(def.x, def.z);
      group.position.set(def.x, baseY, def.z);
      group.scale.setScalar(0.78);
      group.userData.npcId = def.id;
      if (def.id === 'hipo') buildHipo(group);
      else buildAstrid(group);
      group.add(makeNameTag(def.name));
      const shadow = addGroundShadow(group, 1.05, 0.27);
      scene.add(group);
      npcs3d.push({
        id: def.id,
        name: def.name,
        lines: def.lines,
        x: def.x,
        z: def.z,
        baseY,
        phase: def.id === 'hipo' ? 0 : 1.6,
        distance: Infinity,
        group,
        shadow
      });
    }
  }

  function updateNpcs(elapsed, dt) {
    if (!npcs3d.length) return;
    /* Fuera del lobby los NPCs montan a su dragón: Hipo sobre el jugador 1
       (Chimuelo) y Astrid sobre el jugador 2 (Furia Luminosa). */
    const riding = playMode !== 'lobby';
    let nearest = null;
    let nearestDistance = Infinity;
    for (const npc of npcs3d) {
      if (riding) {
        const rider = players[npc.id === 'hipo' ? 0 : 1];
        if (!rider) continue;
        const yaw = rider.group.rotation.y;
        const back = 0.35;
        npc.group.position.set(
          rider.x + Math.sin(yaw) * back,
          rider.group.position.y + 1.52,
          rider.z + Math.cos(yaw) * back
        );
        npc.group.rotation.y = yaw + Math.PI;
        npc.group.scale.setScalar(0.6);
        if (npc.shadow) npc.shadow.visible = false;
        npc.x = rider.x;
        npc.z = rider.z;
        npc.baseY = npc.group.position.y;
        /* Solo ofrecen diálogo con E cuando su dragón está en tierra y quieto */
        const moving = Math.hypot(rider.velocityX, rider.velocityZ) > 0.9;
        npc.distance = !moving && rider.grounded ? 0.1 : Infinity;
        if (npc.distance < nearestDistance) {
          nearestDistance = npc.distance;
          nearest = npc;
        }
        continue;
      }
      npc.group.scale.setScalar(0.78);
      if (npc.shadow) npc.shadow.visible = true;
      npc.group.position.y = npc.baseY + Math.sin(elapsed * 1.7 + npc.phase) * 0.04;
      let targetX = npc.x;
      let targetZ = npc.z;
      let best = Infinity;
      for (const player of players) {
        const distance = Math.hypot(player.x - npc.x, player.z - npc.z);
        if (distance < best) {
          best = distance;
          targetX = player.x;
          targetZ = player.z;
        }
      }
      npc.distance = best;
      const wanted = Math.atan2(targetX - npc.x, targetZ - npc.z);
      const delta = Math.atan2(
        Math.sin(wanted - npc.group.rotation.y),
        Math.cos(wanted - npc.group.rotation.y)
      );
      npc.group.rotation.y += delta * Math.min(1, dt * 4.5);
      if (best < nearestDistance) {
        nearestDistance = best;
        nearest = npc;
      }
    }

    nearNpc = playMode !== 'lobby' && nearestDistance < 4.2 ? nearest : null;
    if (touchTalkButton) {
      touchTalkButton.classList.toggle('is-ready', Boolean(nearNpc));
      touchTalkButton.disabled = !nearNpc;
    }
    if (touchTalkLabel) touchTalkLabel.textContent = nearNpc ? nearNpc.name : 'HABLAR';
    talkTimer = Math.max(0, talkTimer - dt);
    if (!talkLabel) return;
    if (talkTimer > 0 && talkText) {
      talkLabel.hidden = false;
      talkLabel.textContent = talkText;
    } else if (nearNpc) {
      talkLabel.hidden = false;
      talkLabel.textContent = 'PULSA E · HABLAR CON ' + nearNpc.name;
    } else {
      talkLabel.hidden = true;
    }
  }

  function talkNpc(npc) {
    if (!npc) return null;
    let text = '';
    const adventure = window.dragonAdventure;
    if (adventure && typeof adventure.talkToNpc === 'function') {
      const before = adventure.state ? adventure.state.fish : 0;
      adventure.talkToNpc(npc.id);
      const gained = (adventure.state ? adventure.state.fish : 0) - before;
      const bubble = document.getElementById('advBubble');
      const line = bubble ? bubble.textContent : '';
      text = gained > 0 ? '+' + gained + ' PECES · ' + line : line;
    }
    if (!text) text = npc.lines[Math.floor(Math.random() * npc.lines.length)];
    talkText = text;
    talkTimer = 6.5;
    if (talkLabel) {
      talkLabel.hidden = false;
      talkLabel.textContent = text;
    }
    return text;
  }

  function talkTo(id) {
    return talkNpc(npcs3d.find((npc) => npc.id === id));
  }

  const npcRaycaster = new THREE.Raycaster();
  const npcPointer = new THREE.Vector2();

  function npcAtScreen(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height || !npcs3d.length) return null;
    camera.updateMatrixWorld();
    for (const npc of npcs3d) npc.group.updateMatrixWorld(true);
    npcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    npcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    npcRaycaster.setFromCamera(npcPointer, camera);
    const hits = npcRaycaster.intersectObjects(npcs3d.map((npc) => npc.group), true);
    if (!hits.length) return null;
    let object = hits[0].object;
    while (object && !object.userData.npcId) object = object.parent;
    return object ? npcs3d.find((npc) => npc.id === object.userData.npcId) : null;
  }

  function npcScreenPosition(npc) {
    if (!camera) return null;
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    const point = new THREE.Vector3(npc.x, npc.baseY + 1.7, npc.z).project(camera);
    return {
      x: point.x * 0.5 + 0.5,
      y: -point.y * 0.5 + 0.5,
      behind: point.z > 1
    };
  }

  function makeLeafMesh(x, y, z, scale, color, array) {
    array.push({ x, y, z, scale, color });
  }

  function makeWildlifeBox(parent, material, position, size) {
    const mesh = new THREE.Mesh(wildlifeGeometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...size);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  }

  function createBird(x, y, z, materials, phase) {
    const group = new THREE.Group();
    group.scale.setScalar(2.2);
    group.position.set(x, y, z);
    makeWildlifeBox(group, materials.bird, [0, 0, 0], [0.42, 0.31, 0.72]);
    makeWildlifeBox(group, materials.belly, [0, -0.1, -0.09], [0.31, 0.14, 0.47]);
    makeWildlifeBox(group, materials.bird, [0, 0.16, -0.34], [0.3, 0.3, 0.3]);
    makeWildlifeBox(group, materials.beak, [0, 0.1, -0.55], [0.11, 0.09, 0.18]);

    const wings = [];
    for (const sign of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sign * 0.16, 0.08, 0.02);
      group.add(pivot);
      makeWildlifeBox(pivot, materials.bird, [sign * 0.34, 0, 0.02], [0.72, 0.1, 0.32]);
      wings.push(pivot);
    }

    scene.add(group);
    const bird = {
      type: 'bird',
      group,
      wings,
      originX: x,
      originY: y,
      originZ: z,
      phase,
      speed: 0.38 + hash(x, z) * 0.3,
      radius: 2.4 + hash(z, x) * 3.4
    };
    wildlife.add(bird);
    return bird;
  }

  function createGroundAnimal(x, z, materials, phase, scale) {
    const group = new THREE.Group();
    group.scale.setScalar(scale);
    makeWildlifeBox(group, materials.animal, [0, 0.48, 0], [0.53, 0.43, 0.78]);
    makeWildlifeBox(group, materials.belly, [0, 0.4, -0.1], [0.38, 0.27, 0.42]);
    makeWildlifeBox(group, materials.animal, [0, 0.65, -0.43], [0.37, 0.4, 0.38]);
    makeWildlifeBox(group, materials.dark, [-0.12, 0.72, -0.6], [0.055, 0.07, 0.045]);
    makeWildlifeBox(group, materials.dark, [0.12, 0.72, -0.6], [0.055, 0.07, 0.045]);
    makeWildlifeBox(group, materials.belly, [0, 0.59, -0.63], [0.17, 0.13, 0.14]);
    makeWildlifeBox(group, materials.belly, [0, 0.85, 0.38], [0.2, 0.2, 0.2]);

    const legs = [];
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(side * 0.17, 0.36, end * 0.24);
        group.add(leg);
        makeWildlifeBox(leg, materials.animal, [0, -0.16, 0], [0.13, 0.4, 0.15]);
        makeWildlifeBox(leg, materials.dark, [0, -0.34, -0.015], [0.16, 0.09, 0.2]);
        legs.push(leg);
      }
    }

    const floor = groundAt(x, z);
    group.position.set(x, floor + 0.18, z);
    scene.add(group);
    const animal = {
      type: 'animal',
      group,
      legs,
      originX: x,
      originZ: z,
      floor,
      phase,
      speed: 0.18 + hash(x, z + 19) * 0.2,
      radius: 0.9 + hash(z - 7, x + 3) * 1.6
    };
    wildlife.add(animal);
    return animal;
  }

  function createChunkWildlife(chunkX, chunkZ, biome) {
    const creatures = [];
    const originX = chunkX * CHUNK_SIZE;
    const originZ = chunkZ * CHUNK_SIZE;
    const biomeIndex = BIOMES.indexOf(biome);
    const materials = wildlifeMaterials[biomeIndex];
    const seed = hash(chunkX + 401, chunkZ - 271);
    const animalSeed = hash(chunkX - 181, chunkZ + 397);

    if (seed > 0.84 || (chunkX === 0 && chunkZ === -1)) {
      const startingFlock = chunkX === 0 && chunkZ === -1;
      const x = startingFlock
        ? 2
        : originX + 5 + hash(chunkX + 13, chunkZ + 31) * (CHUNK_SIZE - 10);
      const z = startingFlock
        ? -9
        : originZ + 5 + hash(chunkX - 17, chunkZ + 7) * (CHUNK_SIZE - 10);
      const y = groundAt(x, z) + 2.7 + hash(x + 2, z - 5) * 1.6;
      const count = startingFlock || seed > 0.91 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * 1.8;
        creatures.push(createBird(
          x + offset,
          y + hash(x + i, z - i) * 0.8,
          z + offset * 0.55,
          materials,
          hash(x + 23 + i, z - 19) * Math.PI * 2
        ));
      }
    }

    if (animalSeed > 0.9 || (chunkX === -1 && chunkZ === -1)) {
      const startingAnimal = chunkX === -1 && chunkZ === -1;
      const x = startingAnimal
        ? -7
        : originX + 6 + hash(chunkX + 43, chunkZ - 23) * (CHUNK_SIZE - 12);
      const z = startingAnimal
        ? -7
        : originZ + 6 + hash(chunkX - 37, chunkZ + 29) * (CHUNK_SIZE - 12);
      creatures.push(createGroundAnimal(
        x,
        z,
        materials,
        hash(x - 11, z + 17) * Math.PI * 2,
        startingAnimal ? 1.5 : 1 + hash(chunkX + 61, chunkZ + 3) * 0.22
      ));
    }

    return creatures;
  }

  function createChunk(chunkX, chunkZ) {
    const key = chunkX + ',' + chunkZ;
    if (chunks.has(key)) return;

    const blocks = [];
    const leaves = [];
    const trunks = [];
    const chunkCrystals = [];
    const chunkWildlife = [];
    const chunkCenterZ = chunkZ * CHUNK_SIZE + CHUNK_SIZE / 2;
    const biome = biomeAt(chunkX * CHUNK_SIZE + CHUNK_SIZE / 2, chunkCenterZ);

    for (let cellX = 0; cellX < CELLS_PER_CHUNK; cellX++) {
      for (let cellZ = 0; cellZ < CELLS_PER_CHUNK; cellZ++) {
        const x = chunkX * CHUNK_SIZE + cellX * CELL_SIZE + CELL_SIZE / 2;
        const z = chunkZ * CHUNK_SIZE + cellZ * CELL_SIZE + CELL_SIZE / 2;
        const surface = heightAt(x, z);
        const seed = hash(x, z);
        const accentChance = hash(x + 410, z - 220);

        for (let level = 0; level <= surface; level++) {
          const groundColor = level === surface
            ? (biome.grass)
            : (level === surface - 1 ? biome.soil : biome.rock);
          blocks.push({
            x, z, y: 1 + level * 2,
            color: colorAt(groundColor, hash(x + level * 9, z - level * 13)).clone()
          });
        }

        if (seed > 0.945 && (cellX > 1 && cellX < CELLS_PER_CHUNK - 2) &&
          (cellZ > 1 && cellZ < CELLS_PER_CHUNK - 2)) {
          const top = (surface + 1) * 2;
          const trunkX = x + (hash(x + 9, z) - 0.5) * 0.75;
          const trunkZ = z + (hash(x, z + 9) - 0.5) * 0.75;
          makeLeafMesh(trunkX, top + 1.2, trunkZ, [0.25, 0.8, 0.25], '#76513d', trunks);
          makeLeafMesh(trunkX, top + 2.55, trunkZ, [0.92, 0.83, 0.91], biome.leaves, leaves);
          makeLeafMesh(trunkX - 0.65, top + 2.05, trunkZ + 0.15, [0.59, 0.57, 0.61], biome.leaves, leaves);
          makeLeafMesh(trunkX + 0.63, top + 2.1, trunkZ - 0.1, [0.57, 0.6, 0.59], biome.leaves, leaves);
          makeLeafMesh(trunkX + 0.03, top + 3.25, trunkZ + 0.05, [0.6, 0.59, 0.65], biome.grass, leaves);
        } else if (accentChance > 0.976) {
          const top = (surface + 1) * 2;
          makeLeafMesh(x, top + 0.38, z, [0.29, 0.39, 0.29], biome.grass, leaves);
        }
      }
    }

    const shardCount = 1 + (hash(chunkX + 61, chunkZ - 39) > 0.54 ? 1 : 0);
    for (let shard = 0; shard < shardCount; shard++) {
      const localX = Math.floor(hash(chunkX + 190 + shard * 7, chunkZ + 3) * CELLS_PER_CHUNK);
      const localZ = Math.floor(hash(chunkX - 10, chunkZ + 260 + shard * 11) * CELLS_PER_CHUNK);
      const x = chunkX * CHUNK_SIZE + localX * CELL_SIZE + CELL_SIZE / 2;
      const z = chunkZ * CHUNK_SIZE + localZ * CELL_SIZE + CELL_SIZE / 2;
      const crystal = new THREE.Mesh(crystalGeometry, crystalMaterial);
      crystal.position.set(x, (heightAt(x, z) + 1) * 2 + 0.95, z);
      crystal.rotation.x = hash(x, z) * 0.5;
      crystal.userData.baseY = crystal.position.y;
      crystal.userData.phase = hash(z + 71, x - 13) * Math.PI * 2;
      crystal.castShadow = false;
      scene.add(crystal);
      crystals.add(crystal);
      chunkCrystals.push(crystal);
    }

    const terrain = makeChunkMesh(blocks, terrainMaterial);
    const foliage = makeChunkMesh(leaves, foliageMaterial);
    const trunksMesh = makeChunkMesh(trunks, trunkMaterial);
    chunkWildlife.push(...createChunkWildlife(chunkX, chunkZ, biome));
    scene.add(terrain, foliage, trunksMesh);
    chunks.set(key, {
      chunkX,
      chunkZ,
      meshes: [terrain, foliage, trunksMesh],
      crystals: chunkCrystals,
      wildlife: chunkWildlife
    });
  }

  function makeChunkMesh(instances, material) {
    const mesh = new THREE.InstancedMesh(sharedBlock, material, Math.max(instances.length, 1));
    mesh.count = instances.length;
    for (let i = 0; i < instances.length; i++) {
      const item = instances[i];
      setInstance(
        mesh,
        i,
        item.x,
        item.y,
        item.z,
        item.scale ? item.scale[0] : 1,
        item.scale ? item.scale[1] : 1,
        item.scale ? item.scale[2] : 1,
        colorAt(item.color, hash(item.x + i * 7, item.z - i * 11), 0.08)
      );
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    return mesh;
  }

  function buildNearbyChunks(force = false) {
    if (!players.length) return;
    const centerX = players.reduce((sum, player) => sum + player.x, 0) / players.length;
    const centerZ = players.reduce((sum, player) => sum + player.z, 0) / players.length;
    const baseChunkX = Math.floor(centerX / CHUNK_SIZE);
    const baseChunkZ = Math.floor(centerZ / CHUNK_SIZE);
    const required = new Set();

    for (let dx = -VISIBLE_RADIUS; dx <= VISIBLE_RADIUS; dx++) {
      for (let dz = -VISIBLE_RADIUS; dz <= VISIBLE_RADIUS; dz++) {
        const chunkX = baseChunkX + dx;
        const chunkZ = baseChunkZ + dz;
        const key = chunkX + ',' + chunkZ;
        required.add(key);
        createChunk(chunkX, chunkZ);
      }
    }

    for (const [key, chunk] of chunks) {
      if (required.has(key)) continue;
      for (const mesh of chunk.meshes) {
        scene.remove(mesh);
        mesh.dispose();
      }
      for (const crystal of chunk.crystals) {
        scene.remove(crystal);
        crystals.delete(crystal);
      }
      for (const creature of chunk.wildlife) {
        scene.remove(creature.group);
        wildlife.delete(creature);
      }
      chunks.delete(key);
    }
  }

  function createClouds() {
    const cloudMaterial = makeMaterial('#fff8e9', { transparent: true, opacity: 0.74, roughness: 1 });
    for (let i = 0; i < 13; i++) {
      const group = new THREE.Group();
      group.position.set((hash(i, 8) - 0.5) * 260, 25 + hash(i, 13) * 26, (hash(i, 19) - 0.5) * 310);
      group.scale.setScalar(1.6 + hash(i + 4, 2) * 3);
      for (let puff = 0; puff < 4; puff++) {
        const shape = addBox(
          group,
          cloudMaterial,
          [(puff - 1.5) * 0.9, hash(puff, i) * 0.22, hash(i, puff) * 0.4],
          [1.35, 0.38 + hash(i + puff, 1) * 0.18, 1.05],
          false
        );
        shape.castShadow = false;
      }
      scene.add(group);
      clouds.push({ group, baseX: group.position.x, baseY: group.position.y, phase: i * 0.8 });
    }
  }

  function updateBiomeColors(x, z) {
    const biome = biomeAt(x, z);
    const fogColor = new THREE.Color(biome.grass).lerp(new THREE.Color('#a8d7e5'), 0.58);
    scene.fog.color.copy(fogColor);
    scene.background.copy(fogColor);
    skyDome.material.color.copy(fogColor).lerp(new THREE.Color('#e3f7ff'), 0.28);
    water.material.color.set(biome.ground).lerp(new THREE.Color('#317b9c'), 0.72);
    light.color.set(biome.grass).lerp(new THREE.Color('#fff1d2'), 0.65);
    regionLabel.textContent = biome.name;
  }

  function resize() {
    if (!renderer || !camera) return;
    const width = Math.max(1, root.clientWidth);
    const height = Math.max(1, root.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function loadPeerJs() {
    if (window.Peer) return Promise.resolve(window.Peer);
    if (peerLoader) return peerLoader;
    peerLoader = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
      script.async = true;
      script.onload = () => {
        if (window.Peer) resolve(window.Peer);
        else reject(new Error('PeerJS se cargó, pero no está disponible.'));
      };
      script.onerror = () => reject(new Error('No se pudo cargar PeerJS. Revisa tu conexión a Internet.'));
      document.head.appendChild(script);
    }).catch((error) => {
      peerLoader = null;
      throw error;
    });
    return peerLoader;
  }

  function startPlay(mode) {
    playMode = mode;
    lobby.hidden = true;
    invitePanel.hidden = mode !== 'online-host';
    networkStatus.textContent = '';
    if (mode === 'online-client') remoteStates.fill(null);
    root.classList.remove('world3d--bot', 'world3d--online-host', 'world3d--online-client');
    if (mode === 'bot') {
      applyDragonAppearance(players[0], playerCharacters[0]);
      applyDragonAppearance(players[1], playerCharacters[0] === 'toothless' ? 'light' : 'toothless');
      root.classList.add('world3d--bot');
      modeLabel.textContent = '1 JUGADOR · COMPAÑERO BOT';
      worldHint.innerHTML = '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> + <kbd>ESPACIO</kbd> · <kbd>F</kbd> VOLAR';
    } else if (mode === 'online-host') {
      applyDragonAppearance(players[0], playerCharacters[0]);
      applyDragonAppearance(players[1], playerCharacters[1]);
      root.classList.add('world3d--online-host');
      modeLabel.textContent = 'SALA ONLINE · ERES EL JUGADOR 1';
      worldHint.innerHTML = '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> + <kbd>ESPACIO</kbd> · <kbd>F</kbd> VOLAR';
    } else if (mode === 'online-client') {
      applyDragonAppearance(players[0], playerCharacters[0]);
      applyDragonAppearance(players[1], playerCharacters[1]);
      root.classList.add('world3d--online-client');
      modeLabel.textContent = 'SALA ONLINE · ERES EL JUGADOR 2';
      worldHint.innerHTML = '<kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> + <kbd>ENTER</kbd> · <kbd>R</kbd> VOLAR';
    } else {
      applyDragonAppearance(players[0], playerCharacters[0]);
      applyDragonAppearance(players[1], playerCharacters[1]);
      modeLabel.textContent = 'COOPERATIVO LOCAL · 2 JUGADORES';
      worldHint.innerHTML = '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> + <kbd>ESPACIO</kbd> · <kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> + <kbd>ENTER</kbd> · <kbd>F/R</kbd>';
    }
    if (mode === 'online-host') inviteStatus.textContent = 'Esperando al jugador 2…';
    if (worldMapButton) worldMapButton.hidden = false;
    if (worldHint) worldHint.innerHTML += ' · <kbd>Q</kbd>/<kbd>X</kbd> FUEGO · <kbd>M</kbd> MAPA · <kbd>P</kbd> PAUSA';

    root.classList.add('world3d--playing');
    root.classList.toggle('world3d--duo', mode === 'local');
    if (touchFire2Button) touchFire2Button.hidden = mode !== 'local';
    setWorldPaused(false);

    if (mode === 'online-host' || mode === 'online-client') {
      resetRemoteVoice();
      setVoiceUi();
      startVoice();
    } else {
      voiceButton.hidden = true;
    }
  }

  function showNetworkError(error) {
    const message = error && error.message ? error.message : String(error);
    const destination = playMode === 'online-host' ? inviteStatus : networkStatus;
    destination.textContent = `Error de conexión: ${message}`;
    console.error('Error de conexión de la sala:', error);
  }

  function closeOnlineSession() {
    const connection = roomConnection;
    const activePeer = peer;
    roomConnection = null;
    peer = null;
    if (connection) connection.close();
    if (activePeer && !activePeer.destroyed) activePeer.destroy();
    stopVoice();
  }

  /* ---------------- voz online ---------------- */
  function setVoiceUi() {
    const online = playMode === 'online-host' || playMode === 'online-client';
    voiceButton.hidden = !online;
    if (!online) return;

    let label = 'VOZ';
    let state = 'idle';
    if (voice.error) { label = 'SIN MICRÓFONO'; state = 'error'; }
    else if (!voice.local) { label = 'ACTIVANDO VOZ…'; state = 'pending'; }
    else if (voice.muted) { label = 'MICRÓFONO OFF'; state = 'off'; }
    else if (voice.callActive) { label = 'VOZ CONECTADA'; state = 'live'; }
    else if (voice.remoteKnown && !voice.remoteHasMic) { label = 'EL OTRO SIN MICRÓFONO'; state = 'remote-off'; }
    else { label = 'ESPERANDO AL OTRO…'; state = 'waiting'; }

    voiceButton.textContent = label;
    voiceButton.dataset.state = state;
    voiceButton.setAttribute('aria-pressed', String(state === 'off'));
    voiceButton.classList.toggle('is-live', state === 'live');
    voiceButton.classList.toggle('is-error', state === 'error');
    voiceButton.classList.toggle('is-off', state === 'off' || state === 'remote-off');
  }

  async function startVoice() {
    if (voice.local) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      voice.error = true;
      setVoiceUi();
      return false;
    }
    voice.asking = true;
    setVoiceUi();
    try {
      voice.local = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      voice.error = false;
      for (const track of voice.local.getTracks()) track.enabled = !voice.muted;
      // Contestar las llamadas que llegaron mientras esperábamos el permiso.
      for (const call of voice.pendingCalls.splice(0)) {
        try {
          call.answer(voice.local);
          trackVoiceCall(call);
        } catch (error) {
          console.warn('No se pudo contestar la llamada de voz:', error);
        }
      }
    } catch (error) {
      voice.error = true;
      console.warn('No se pudo activar el micrófono:', error);
      for (const call of voice.pendingCalls.splice(0)) {
        try { call.close(); } catch (closeError) { /* ya cerrada */ }
      }
    }
    voice.asking = false;
    sendVoiceReady();
    maybeStartVoiceCall();
    setVoiceUi();
    return Boolean(voice.local);
  }

  function sendVoiceReady() {
    if (!roomConnection || !roomConnection.open) return;
    try {
      roomConnection.send({ type: 'voice-ready', hasMic: Boolean(voice.local) });
    } catch (error) { /* la conexión aún no está lista */ }
  }

  function attachRemoteVoice(stream) {
    if (!stream || voice.remote) return;
    voice.remote = stream;
    const audio = document.createElement('audio');
    audio.autoplay = true;
    audio.playsInline = true;
    audio.setAttribute('aria-hidden', 'true');
    audio.srcObject = stream;
    document.body.appendChild(audio);
    voice.audio = audio;
    const play = () => audio.play().catch(() => {});
    play();
    stream.addEventListener('addtrack', play);
    voice.callActive = true;
    setVoiceUi();
  }

  function trackVoiceCall(call) {
    voice.calls.push(call);
    call.on('stream', attachRemoteVoice);
    call.on('close', () => {
      voice.calls = voice.calls.filter((item) => item !== call);
      if (!voice.calls.length) {
        voice.callActive = false;
        setVoiceUi();
      }
    });
    call.on('error', (error) => console.warn('Error en la llamada de voz:', error));
  }

  function maybeStartVoiceCall() {
    if (voice.started || !voice.local || !voice.remoteKnown || !voice.remoteHasMic) return;
    if (playMode !== 'online-client' || !peer || !voice.roomCode) return;
    // Solo el jugador 2 inicia: así nunca hay dos llamadas y el audio no se duplica.
    try {
      const call = peer.call(`dragon-${voice.roomCode}`, voice.local);
      if (!call) return;
      voice.started = true;
      trackVoiceCall(call);
      setVoiceUi();
    } catch (error) {
      console.warn('No se pudo iniciar la voz:', error);
    }
  }

  function resetRemoteVoice() {
    for (const call of voice.calls) {
      try { call.close(); } catch (error) { /* ya cerrada */ }
    }
    for (const call of voice.pendingCalls.splice(0)) {
      try { call.close(); } catch (error) { /* ya cerrada */ }
    }
    voice.calls = [];
    if (voice.audio) voice.audio.remove();
    voice.audio = null;
    voice.remote = null;
    voice.callActive = false;
    voice.remoteKnown = false;
    voice.remoteHasMic = false;
    voice.started = false;
    setVoiceUi();
  }

  function stopVoice() {
    resetRemoteVoice();
    if (voice.local) {
      for (const track of voice.local.getTracks()) track.stop();
    }
    voice.local = null;
    voice.muted = false;
    voice.error = false;
    voice.roomCode = null;
    voiceButton.hidden = true;
    voiceButton.textContent = 'VOZ';
    voiceButton.dataset.state = '';
  }

  function answerVoiceCall(call) {
    if (!voice.local) {
      if (voice.asking) {
        // El permiso sigue en curso: contestaremos en cuanto llegue el stream.
        voice.pendingCalls.push(call);
        call.on('close', () => {
          voice.pendingCalls = voice.pendingCalls.filter((item) => item !== call);
        });
        return;
      }
      try { call.close(); } catch (error) { /* sin micrófono no contestamos */ }
      return;
    }
    try {
      call.answer(voice.local);
      trackVoiceCall(call);
      setVoiceUi();
    } catch (error) {
      console.warn('No se pudo contestar la llamada de voz:', error);
    }
  }

  function registerConnection(connection, role) {
    roomConnection = connection;
    connection.on('open', () => {
      if (role === 'client') {
        startPlay('online-client');
        invitePanel.hidden = true;
      } else {
        remoteCameraYaw = cameraYaw;
        controls[1].forward = false;
        controls[1].back = false;
        controls[1].left = false;
        controls[1].right = false;
        controls[1].jump = false;
        controls[1].fly = false;
        inviteStatus.textContent = '¡Jugador 2 conectado! Ya pueden jugar.';
        invitePanel.hidden = true;
      }
      sendVoiceReady();
      maybeStartVoiceCall();
    });
    connection.on('data', (data) => {
      networkReceived += 1;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'voice-ready') {
        voice.remoteKnown = true;
        voice.remoteHasMic = data.hasMic === true;
        if (!voice.remoteHasMic) voice.started = false;
        maybeStartVoiceCall();
        setVoiceUi();
        return;
      }

      if (role === 'host' && data.type === 'input' && data.controls) {
        if (Number.isFinite(data.cameraYaw)) remoteCameraYaw = data.cameraYaw;
        if (data.character === 'toothless' || data.character === 'light') {
          applyDragonAppearance(players[1], data.character);
        }
        for (const action of ['forward', 'back', 'left', 'right', 'jump', 'fly']) {
          controls[1][action] = data.controls[action] === true;
        }
      } else if (role === 'client' && data.type === 'state' && Array.isArray(data.players)) {
        for (const state of data.players) {
          if (!Number.isInteger(state.id)) continue;
          const player = players[state.id];
          if (!player || ![state.x, state.y, state.z, state.yaw].every(Number.isFinite)) continue;
          remoteStates[state.id] = {
            x: state.x,
            y: state.y,
            z: state.z,
            yaw: state.yaw,
            grounded: state.grounded === true,
            wing: Number.isFinite(state.wing) ? state.wing : 0
          };
          if (state.character === 'toothless' || state.character === 'light') {
            applyDragonAppearance(player, state.character);
          }
        }
      }
    });
    connection.on('close', () => {
      if (roomConnection !== connection) return;
      roomConnection = null;
      resetRemoteVoice();
      if (role === 'host') {
        controls[1].forward = false;
        controls[1].back = false;
        controls[1].left = false;
        controls[1].right = false;
        controls[1].jump = false;
        controls[1].fly = false;
        invitePanel.hidden = false;
        inviteStatus.textContent = 'El jugador 2 se desconectó. Esperando que vuelva a unirse…';
      } else {
        playMode = 'lobby';
        controls[1].forward = false;
        controls[1].back = false;
        controls[1].left = false;
        controls[1].right = false;
        controls[1].jump = false;
        controls[1].fly = false;
        lobby.hidden = false;
        networkStatus.textContent = 'Se perdió la conexión con la sala. Intenta unirte de nuevo.';
      }
    });
    connection.on('error', showNetworkError);
  }

  function keepPeerConnected(activePeer) {
    // Si el peer se desconecta del servidor de señalización (pestaña en segundo
    // plano, red inestable), volvemos a registrarnos para que la sala siga viva.
    activePeer.on('disconnected', () => {
      if (activePeer.destroyed) return;
      try { activePeer.reconnect(); } catch (error) { /* se reintentará al volver a fallar */ }
    });
  }

  async function createRoom() {
    createRoomButton.disabled = true;
    networkStatus.textContent = 'Creando sala online…';
    try {
      const PeerClient = await loadPeerJs();
      const randomValue = new Uint32Array(1);
      window.crypto.getRandomValues(randomValue);
      const code = String(randomValue[0] % 1000000).padStart(6, '0');
      peer = new PeerClient(`dragon-${code}`, { debug: 0 });
      voice.roomCode = code;
      keepPeerConnected(peer);
      peer.on('call', answerVoiceCall);
      peer.on('open', () => {
        startPlay('online-host');
        inviteCodeOutput.textContent = code;
      });
      peer.on('connection', (connection) => {
        if (roomConnection) {
          connection.close();
          return;
        }
        registerConnection(connection, 'host');
      });
      peer.on('error', (error) => {
        if (error.type === 'unavailable-id') {
          showNetworkError(new Error('Ese código ya está ocupado. Cierra la sala e inténtalo otra vez.'));
          closeOnlineSession();
          return;
        }
        showNetworkError(error);
      });
    } catch (error) {
      showNetworkError(error);
    } finally {
      createRoomButton.disabled = false;
    }
  }

  async function joinRoom(event) {
    event.preventDefault();
    const code = roomCodeInput.value.trim();
    if (!/^\d{6}$/.test(code)) {
      networkStatus.textContent = 'Escribe el código de sala de seis dígitos.';
      roomCodeInput.focus();
      return;
    }
    const joinButton = joinForm.querySelector('button[type="submit"]');
    joinButton.disabled = true;
    networkStatus.textContent = 'Conectando con el jugador 1…';
    try {
      const PeerClient = await loadPeerJs();
      peer = new PeerClient({ debug: 0 });
      voice.roomCode = code;
      keepPeerConnected(peer);
      peer.on('call', answerVoiceCall);
      peer.on('open', () => {
        const connection = peer.connect(`dragon-${code}`, { reliable: true });
        registerConnection(connection, 'client');
      });
      peer.on('error', (error) => {
        if (error.type === 'peer-unavailable') {
          networkStatus.textContent = 'No se encontró esa sala. Revisa el código o espera a que el jugador 1 la cree.';
          closeOnlineSession();
          return;
        }
        showNetworkError(error);
      });
    } catch (error) {
      showNetworkError(error);
    } finally {
      joinButton.disabled = false;
    }
  }

  function openWorld() {
    if (isOpen) return;
    if (!window.THREE) {
      loading.hidden = false;
      loading.textContent = 'NO SE PUDO CARGAR THREE.JS.\nREVISA TU CONEXIÓN A INTERNET Y RECARGA LA PÁGINA.';
      return;
    }
    try {
      if (!renderer) buildWorld();
      resetCampaignUi();
      resetPlayerSpawns();
      isOpen = true;
      root.classList.add('is-open');
      lobby.hidden = false;
      invitePanel.hidden = true;
      networkStatus.textContent = '';
      root.classList.remove('world3d--bot', 'world3d--online-host', 'world3d--online-client');
      root.classList.remove('world3d--playing', 'world3d--duo');
      playMode = 'lobby';
      worldPaused = false;
      if (pausePanel) pausePanel.hidden = true;
      if (pauseToggle) {
        pauseToggle.classList.remove('is-active');
        pauseToggle.setAttribute('aria-pressed', 'false');
      }
      if (touchFire2Button) touchFire2Button.hidden = true;
      if (touchTalkButton) {
        touchTalkButton.disabled = true;
        touchTalkButton.classList.remove('is-ready');
      }
      root.classList.toggle('world3d--touch', navigator.maxTouchPoints > 0 || 'ontouchstart' in window);
      root.setAttribute('aria-hidden', 'false');
      document.body.classList.add('is-world');
      window.dragonGame.suspendArcade();
      loading.hidden = true;
      resize();
      lastTime = performance.now();
      updateBiomeColors(
        players.reduce((sum, player) => sum + player.x, 0) / players.length,
        players.reduce((sum, player) => sum + player.z, 0) / players.length
      );
      updateCamera(1);
      frame = requestAnimationFrame(animate);
      canvas.focus({ preventScroll: true });
      talkTimer = 0;
      talkText = '';
      nearNpc = null;
      if (talkLabel) talkLabel.hidden = true;
    } catch (error) {
      root.classList.add('is-open');
      root.setAttribute('aria-hidden', 'false');
      document.body.classList.add('is-world');
      window.dragonGame.suspendArcade();
      loading.hidden = false;
      loading.textContent = 'NO SE PUDO CREAR EL MUNDO 3D. RECARGA LA PÁGINA E INTÉNTALO DE NUEVO.';
      console.error('Error al crear el mundo 3D:', error);
    }
  }

  function closeWorld() {
    if (!isOpen) return;
    isOpen = false;
    worldPaused = false;
    cancelAnimationFrame(frame);
    resetCampaignUi();
    closeOnlineSession();
    heldKeys.clear();
    touchButtons.clear();
    clearControls();
    if (pausePanel) pausePanel.hidden = true;
    if (pauseToggle) {
      pauseToggle.classList.remove('is-active');
      pauseToggle.setAttribute('aria-pressed', 'false');
    }
    root.classList.remove('is-open', 'world3d--playing', 'world3d--duo');
    root.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-world');
    window.dragonGame.showTitle();
    if (menuButton) menuButton.focus({ preventScroll: true });
  }

  function clearControls() {
    for (const input of controls) {
      input.forward = false;
      input.back = false;
      input.left = false;
      input.right = false;
      input.jump = false;
      input.fly = false;
    }
    root.querySelectorAll('.is-pressed').forEach((button) => button.classList.remove('is-pressed'));
  }

  /* ---------------- pausa del mundo ---------------- */
  function setWorldPaused(paused) {
    if (!isOpen) return;
    worldPaused = Boolean(paused) && playMode !== 'lobby';
    if (pauseToggle) {
      pauseToggle.classList.toggle('is-active', worldPaused);
      pauseToggle.setAttribute('aria-pressed', String(worldPaused));
    }
    if (pausePanel) pausePanel.hidden = !worldPaused;
    if (worldPaused) {
      heldKeys.clear();
      touchButtons.clear();
      clearControls();
      if (pauseResumeButton) pauseResumeButton.focus({ preventScroll: true });
    } else if (campaign) {
      campaign.attackCd = 0;
    }
    lastTime = performance.now();
  }

  function toggleWorldPause() {
    if (playMode === 'lobby') return;
    if (campaignMapOpen) {
      closeCampaignMap();
      return;
    }
    if (resultPanel && !resultPanel.hidden) return;
    setWorldPaused(!worldPaused);
  }

  function setControl(player, action, enabled) {
    if (!controls[player] || !Object.hasOwn(controls[player], action)) return;
    controls[player][action] = enabled;
  }

  function updateKeyboardControls() {
    const keyMappings = [
      { player: 0, forward: ['KeyW'], back: ['KeyS'], left: ['KeyA'], right: ['KeyD'], jump: ['Space'], fly: ['KeyF'] },
      { player: 1, forward: ['ArrowUp'], back: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['Enter'], fly: ['KeyR'] }
    ];
    for (const mapping of keyMappings) {
      if ((playMode === 'online-host' && mapping.player === 1) ||
        (playMode === 'online-client' && mapping.player === 0)) continue;
      for (const action of ['forward', 'back', 'left', 'right', 'jump', 'fly']) {
        const keys = mapping[action];
        setControl(mapping.player, action,
          touchButtons.has(`${mapping.player}:${action}`) || keys.some((key) => heldKeys.has(key)));
      }
    }
  }

  function updateGamepadControls() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let index = 0; index < 2; index++) {
      const pad = pads[index];
      if (!pad || !pad.connected) continue;
      if ((playMode === 'online-host' && index === 1) ||
        (playMode === 'online-client' && index === 0)) continue;
      const axisX = pad.axes[0] || 0;
      const axisY = pad.axes[1] || 0;
      const trigger = (button) => Boolean(pad.buttons[button] && pad.buttons[button].pressed);
      const dead = 0.22;
      const player = controls[index];
      player.left ||= axisX < -dead || trigger(14);
      player.right ||= axisX > dead || trigger(15);
      player.forward ||= axisY < -dead || trigger(12);
      player.back ||= axisY > dead || trigger(13);
      player.jump ||= trigger(0);
      player.fly ||= trigger(1);
    }
  }

  function updateBotControls() {
    if (playMode !== 'bot') return;
    const leader = players[0];
    const bot = players[1];
    const targetX = leader.x + Math.sin(leader.yaw) * 2.4;
    const targetZ = leader.z + Math.cos(leader.yaw) * 2.4;
    const deltaX = targetX - bot.x;
    const deltaZ = targetZ - bot.z;
    const distance = Math.hypot(deltaX, deltaZ);
    if (distance <= 1.8) {
      controls[1].forward = false;
      controls[1].back = false;
      controls[1].left = false;
      controls[1].right = false;
      controls[1].jump = false;
      controls[1].fly = false;
      return;
    }
    const sin = Math.sin(cameraYaw);
    const cos = Math.cos(cameraYaw);
    const localRight = deltaX * cos - deltaZ * sin;
    const localForward = -deltaX * sin - deltaZ * cos;
    const deadZone = 0.35;
    controls[1].right = localRight > deadZone;
    controls[1].left = localRight < -deadZone;
    controls[1].forward = localForward > deadZone;
    controls[1].back = localForward < -deadZone;
    controls[1].jump = false;
    controls[1].fly = false;
  }

  function movementVector(input, yaw = cameraYaw) {
    let right = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let forward = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
    const length = Math.hypot(right, forward);
    if (length > 1) {
      right /= length;
      forward /= length;
    }
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    return {
      x: right * cos - forward * sin,
      z: -right * sin - forward * cos,
      moving: length > 0
    };
  }

  function updatePlayer(player, dt, elapsed) {
    const input = controls[player.id];
    const controlYaw = playMode === 'online-host' && player.id === 1 ? remoteCameraYaw : cameraYaw;
    const direction = movementVector(input, controlYaw);
    const targetSpeed = direction.moving ? 7.3 : 0;
    const acceleration = 1 - Math.exp(-11 * dt);
    const targetX = direction.x * targetSpeed;
    const targetZ = direction.z * targetSpeed;
    player.velocityX += (targetX - player.velocityX) * acceleration;
    player.velocityZ += (targetZ - player.velocityZ) * acceleration;

    player.x += player.velocityX * dt;
    player.z += player.velocityZ * dt;
    player.grounded = false;

    const floor = groundAt(player.x, player.z);
    if (input.fly) player.velocityY = Math.min(5.2, player.velocityY + 18 * dt);
    else player.velocityY -= 21 * dt;
    player.group.position.y += player.velocityY * dt;
    if (player.group.position.y <= floor) {
      player.group.position.y = floor;
      player.velocityY = 0;
      player.grounded = true;
    }

    const ceiling = floor + MAX_FLIGHT_HEIGHT;
    if (player.group.position.y >= ceiling) {
      player.group.position.y = ceiling;
      if (player.velocityY > 0) player.velocityY = 0;
    }

    if (input.jump && !player.jumpWasDown && player.grounded) {
      player.velocityY = 8.5;
      player.grounded = false;
    }
    player.jumpWasDown = input.jump;

    const moving = Math.hypot(player.velocityX, player.velocityZ) > 0.55;
    if (moving) {
      player.yaw = Math.atan2(-player.velocityX, -player.velocityZ);
      player.walkTime += dt * Math.min(1.5, Math.hypot(player.velocityX, player.velocityZ) / 5.2);
    }
    player.group.rotation.y = player.yaw;
    player.group.position.x = player.x;
    player.group.position.z = player.z;
    player.group.position.y += player.grounded ? Math.abs(Math.sin(elapsed * 2.8 + player.id)) * 0.028 : 0;

    if (player.shadow) {
      const height = Math.max(0, player.group.position.y - floor);
      const spread = 1 + Math.min(1.5, height * 0.085);
      player.shadow.position.set(player.x, floor + 0.22, player.z);
      player.shadow.scale.setScalar(spread);
      player.shadow.material.opacity = Math.max(0.07, 0.62 - height * 0.05);
    }
    for (const crystal of crystals) {
      const distance = Math.hypot(crystal.position.x - player.x, crystal.position.z - player.z);
      if (distance < 1.55 && Math.abs(crystal.position.y - player.group.position.y - 0.75) < 2.35) {
        crystalsFound += 1;
        scene.remove(crystal);
        crystals.delete(crystal);
        break;
      }
    }

    const wingMotion = Math.sin(elapsed * (moving || input.fly ? 11 : 2.3) + player.id * Math.PI) *
      (moving || input.fly ? 0.55 : 0.14);
    /* Aleteo real: rotation.z sube/baja las alas (espejado en cada lado) y
       rotation.x inclina el ala al batir, como un dragón de verdad. */
    const wingLift = wingMotion + (moving ? 0.1 : 0);
    player.group.userData.leftWing.rotation.z = -wingLift;
    player.group.userData.rightWing.rotation.z = wingLift;
    player.group.userData.leftWing.rotation.x = wingMotion * 0.3;
    player.group.userData.rightWing.rotation.x = wingMotion * 0.3;
    const swing = moving ? Math.sin(player.walkTime * 8) * 0.4 : 0;
    player.group.userData.leftLeg.rotation.x = swing;
    player.group.userData.rightLeg.rotation.x = -swing;
    player.group.userData.frontLeftLeg.rotation.x = -swing;
    player.group.userData.frontRightLeg.rotation.x = swing;
    player.group.userData.tail.rotation.y = Math.sin(elapsed * 2.2 + player.id) * 0.2;
    player.group.userData.body.scale.y = 1 + Math.sin(elapsed * 2.3 + player.id * 1.6) * 0.018;
  }

  function updateRemotePlayers(dt) {
    const smooth = 1 - Math.exp(-14 * dt);
    for (const player of players) {
      const state = remoteStates[player.id];
      if (!state) continue;
      player.x += (state.x - player.x) * smooth;
      player.z += (state.z - player.z) * smooth;
      player.group.position.x = player.x;
      player.group.position.y += (state.y - player.group.position.y) * smooth;
      player.group.position.z = player.z;
      const angleDelta = Math.atan2(Math.sin(state.yaw - player.yaw), Math.cos(state.yaw - player.yaw));
      player.yaw += angleDelta * smooth;
      player.group.rotation.y = player.yaw;
      player.grounded = state.grounded;
      player.group.userData.leftWing.rotation.z +=
        (state.wing - player.group.userData.leftWing.rotation.z) * smooth;
      player.group.userData.rightWing.rotation.z = -player.group.userData.leftWing.rotation.z;
      player.group.userData.leftWing.rotation.x = -player.group.userData.leftWing.rotation.z * 0.3;
      player.group.userData.rightWing.rotation.x = player.group.userData.leftWing.rotation.x;
    }
  }

  function updateCamera(dt) {
    const midpointX = (players[0].x + players[1].x) / 2;
    const midpointZ = (players[0].z + players[1].z) / 2;
    const separation = Math.hypot(players[0].x - players[1].x, players[0].z - players[1].z);
    const distance = THREE.MathUtils.clamp(14 + separation * 0.55, 14, 40);
    const pitch = THREE.MathUtils.degToRad(cameraTilt);
    const horizontal = Math.cos(pitch) * distance;
    const averageHeight = (players[0].group.position.y + players[1].group.position.y) / 2;
    const target = new THREE.Vector3(midpointX, averageHeight + 1.6 + separation * 0.035, midpointZ);
    const desiredPosition = new THREE.Vector3(
      midpointX + Math.sin(cameraYaw) * horizontal,
      target.y + Math.sin(pitch) * distance,
      midpointZ + Math.cos(cameraYaw) * horizontal
    );
    const smooth = 1 - Math.exp(-4.2 * dt);
    camera.position.lerp(desiredPosition, smooth);
    camera.lookAt(target);

    light.position.set(midpointX - 58, 92, midpointZ + 56);
    light.target.position.set(midpointX, 0, midpointZ);
    if (water) water.position.set(midpointX, -0.85, midpointZ);
    if (skyDome) skyDome.position.set(midpointX, 0, midpointZ);
    if (sunGlow) sunGlow.position.set(midpointX - 310, 205, midpointZ + 300);

    const region = biomeAt(midpointX, midpointZ);
    const targetFog = new THREE.Color(region.grass).lerp(new THREE.Color('#a8d7e5'), 0.62);
    scene.fog.color.lerp(targetFog, Math.min(1, dt * 0.75));
    scene.background.copy(scene.fog.color);
    if (skyDome) skyDome.material.color.copy(scene.fog.color).lerp(new THREE.Color('#ffffff'), 0.6);
    if (water) water.material.color.set(region.ground).lerp(new THREE.Color('#2d7d99'), 0.76);
    light.color.set(region.grass).lerp(new THREE.Color('#fff1d2'), 0.7);
    regionLabel.textContent = region.name;

    return { midpointX, midpointZ };
  }

  function updateClouds(elapsed) {
    for (const cloud of clouds) {
      cloud.group.position.x = cloud.baseX + Math.sin(elapsed * 0.035 + cloud.phase) * 12;
      cloud.group.position.y = cloud.baseY + Math.sin(elapsed * 0.2 + cloud.phase) * 0.8;
    }
    if (water) {
      water.position.y = -0.85 + Math.sin(elapsed * 0.7) * 0.025;
      water.material.opacity = 0.84 + Math.sin(elapsed * 0.9) * 0.03;
    }
  }

  function updateWildlife(elapsed, dt) {
    for (const creature of wildlife) {
      const angle = elapsed * creature.speed + creature.phase;
      if (creature.type === 'bird') {
        creature.group.position.set(
          creature.originX + Math.cos(angle) * creature.radius,
          creature.originY + Math.sin(angle * 1.7) * 1.15,
          creature.originZ + Math.sin(angle) * creature.radius
        );
        creature.group.rotation.y = Math.atan2(Math.sin(angle), -Math.cos(angle));
        const flap = Math.sin(elapsed * 8 + creature.phase) * 0.72;
        creature.wings[0].rotation.z = -flap;
        creature.wings[1].rotation.z = flap;
        continue;
      }

      const nextX = creature.originX + Math.cos(angle) * creature.radius;
      const nextZ = creature.originZ + Math.sin(angle) * creature.radius;
      const directionX = nextX - creature.group.position.x;
      const directionZ = nextZ - creature.group.position.z;
      creature.floor = groundAt(nextX, nextZ);
      creature.group.position.set(nextX, creature.floor + 0.18 + Math.abs(Math.sin(angle * 8)) * 0.045, nextZ);
      creature.group.rotation.y = Math.atan2(-directionX, -directionZ);
      const step = Math.sin(elapsed * 9 + creature.phase) * Math.min(0.55, dt * 10);
      creature.legs[0].rotation.x = step;
      creature.legs[3].rotation.x = step;
      creature.legs[1].rotation.x = -step;
      creature.legs[2].rotation.x = -step;
    }
  }

  function updateCrystals(elapsed, dt) {
    for (const crystal of crystals) {
      crystal.rotation.y += dt * 1.4;
      crystal.position.y = crystal.userData.baseY + Math.sin(elapsed * 2.1 + crystal.userData.phase) * 0.22;
    }
  }

  function sendNetworkFrame(dt) {
    if (!roomConnection || !roomConnection.open) return;
    networkTimer += dt;
    if (networkTimer < 1 / 15) return;
    networkTimer = 0;
    if (playMode === 'online-host') {
      roomConnection.send({
        type: 'state',
        players: players.map((player) => ({
          id: player.id,
          x: player.x,
          y: player.group.position.y,
          z: player.z,
          yaw: player.yaw,
          grounded: player.grounded,
          wing: player.group.userData.leftWing.rotation.z,
          character: player.group.userData.character
        }))
      });
      networkSent += 1;
    } else if (playMode === 'online-client') {
      roomConnection.send({
        type: 'input',
        controls: { ...controls[1] },
        cameraYaw,
        character: playerCharacters[1]
      });
      networkSent += 1;
    }
  }

  function animate(now) {
    if (!isOpen) return;
    frame = requestAnimationFrame(animate);
    const dt = Math.min(0.04, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    const elapsed = now / 1000;

    if (!worldPaused) {
      updateKeyboardControls();
      updateGamepadControls();
      updateBotControls();
      if (playMode === 'online-client') updateRemotePlayers(dt);
      else for (const player of players) updatePlayer(player, dt, elapsed);
      sendNetworkFrame(dt);
      const center = updateCamera(dt);
      buildNearbyChunks();
      updateClouds(elapsed);
      updateWildlife(elapsed, dt);
      updateCrystals(elapsed, dt);
      updateNpcs(elapsed, dt);
      updateCampaign(dt, elapsed);

      hudTimer += dt;
      if (hudTimer >= 0.14) {
        hudTimer = 0;
        positionLabel.textContent =
          `X ${Math.round(center.midpointX)} · Z ${Math.round(center.midpointZ)} · CRISTALES ${crystalsFound}`;
      }
    }

    renderer.render(scene, camera);
  }

  menuButton.addEventListener('click', openWorld);
  exitButton.addEventListener('click', closeWorld);
  if (pauseToggle) pauseToggle.addEventListener('click', toggleWorldPause);
  if (pauseResumeButton) pauseResumeButton.addEventListener('click', () => setWorldPaused(false));
  if (pauseMapButton) {
    pauseMapButton.addEventListener('click', () => {
      setWorldPaused(false);
      if (!campaignMapOpen) toggleCampaignMap();
    });
  }
  if (pauseExitButton) pauseExitButton.addEventListener('click', closeWorld);
  voiceButton.addEventListener('click', () => {
    if (!voice.local) {
      // Sin micrófono (permiso denegado o aún no activado): reintentar.
      voice.error = false;
      startVoice();
      return;
    }
    voice.muted = !voice.muted;
    for (const track of voice.local.getTracks()) track.enabled = !voice.muted;
    setVoiceUi();
  });
  root.querySelectorAll('.world3d__character-option').forEach((button) => {
    button.addEventListener('click', () => {
      const player = Number(button.dataset.player);
      const character = button.dataset.character;
      if (!Number.isInteger(player) || player < 0 || player > 1 || !DRAGON_APPEARANCES[character]) return;
      playerCharacters[player] = character;
      root.querySelectorAll(`.world3d__character-option[data-player="${player}"]`).forEach((option) => {
        const selected = option === button;
        option.classList.toggle('is-selected', selected);
        option.setAttribute('aria-pressed', String(selected));
      });
    });
  });
  botStartButton.addEventListener('click', () => startPlay('bot'));
  localStartButton.addEventListener('click', () => startPlay('local'));
  createRoomButton.addEventListener('click', createRoom);
  joinForm.addEventListener('submit', joinRoom);
  lobbyBack.addEventListener('click', closeWorld);
  inviteCancelButton.addEventListener('click', () => {
    closeOnlineSession();
    playMode = 'lobby';
    controls[1].forward = false;
    controls[1].back = false;
    controls[1].left = false;
    controls[1].right = false;
    controls[1].jump = false;
    controls[1].fly = false;
    invitePanel.hidden = true;
    lobby.hidden = false;
    networkStatus.textContent = 'Sala cancelada.';
  });
  window.addEventListener('resize', resize);
  window.addEventListener('blur', () => {
    heldKeys.clear();
    touchButtons.clear();
    clearControls();
  });

  window.addEventListener('keydown', (event) => {
    if (!isOpen) return;
    const allowed = [
      'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'Space', 'KeyF', 'KeyR',
      'KeyM', 'KeyQ', 'KeyX', 'KeyP',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape'
    ];
    if (!allowed.includes(event.code)) return;
    event.preventDefault();
    if (event.code === 'Escape') {
      if (campaignMapOpen) {
        closeCampaignMap();
        return;
      }
      if (resultPanel && !resultPanel.hidden) {
        hideCampaignResult();
        return;
      }
      if (event.repeat) return;
      if (worldPaused) {
        setWorldPaused(false);
        return;
      }
      if (playMode === 'lobby') {
        closeWorld();
        return;
      }
      setWorldPaused(true);
      return;
    }
    if (event.code === 'KeyP') {
      if (!event.repeat) toggleWorldPause();
      return;
    }
    if (event.code === 'KeyM') {
      if (!worldPaused && !event.repeat && (!resultPanel || resultPanel.hidden)) toggleCampaignMap();
      return;
    }
    if (event.code === 'KeyQ' || event.code === 'KeyX') {
      if (!event.repeat && campaign) {
        campaignAttack(event.code === 'KeyX' ? 1 : 0);
      }
      return;
    }
    if (event.code === 'KeyE') {
      if (nearNpc && !event.repeat) talkNpc(nearNpc);
      return;
    }
    heldKeys.add(event.code);
  }, { passive: false });

  window.addEventListener('keyup', (event) => {
    heldKeys.delete(event.code);
  });

  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointerId = event.pointerId;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    pointerStartX = event.clientX;
    pointerStartY = event.clientY;
    if (event.isTrusted) canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointerId) return;
    const deltaX = event.clientX - lastPointerX;
    const deltaY = event.clientY - lastPointerY;
    cameraYaw -= deltaX * 0.008;
    cameraTilt = THREE.MathUtils.clamp(cameraTilt + deltaY * 0.16, 8, 78);
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
  });

  const releaseLook = (event) => {
    if (event.pointerId !== pointerId) return;
    /* toque sin arrastrar: hablar con el NPC pulsado */
    const moved = Math.hypot(event.clientX - pointerStartX, event.clientY - pointerStartY);
    if (moved < 8 && playMode !== 'lobby' && lobby.hidden) {
      const npc = npcAtScreen(event.clientX, event.clientY);
      if (npc) talkNpc(npc);
    }
    pointerId = null;
  };
  canvas.addEventListener('pointerup', releaseLook);
  canvas.addEventListener('pointercancel', releaseLook);
  canvas.addEventListener('lostpointercapture', releaseLook);

  root.querySelectorAll('.world3d__pads [data-move]').forEach((button) => {
    const player = Number(button.closest('[data-player]').dataset.player);
    const action = button.dataset.move;
    const key = `${player}:${action}`;

    const press = (event) => {
      event.preventDefault();
      touchButtons.add(key);
      button.classList.add('is-pressed');
      if (button.setPointerCapture && event.isTrusted && event.pointerId !== undefined) {
        button.setPointerCapture(event.pointerId);
      }
    };

    const release = (event) => {
      if (event) event.preventDefault();
      touchButtons.delete(key);
      button.classList.remove('is-pressed');
    };

    button.addEventListener('pointerdown', press);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  });

  window.addEventListener('gamepadconnected', () => {
    document.getElementById('worldHint').textContent = playMode === 'bot'
      ? 'MANDO 1 + BOT · MOUSE: GIRAR CÁMARA'
      : 'MANDOS · MOUSE: GIRAR CÁMARA';
  });

  window.addEventListener('gamepaddisconnected', () => {
    document.getElementById('worldHint').textContent = 'W A S D + ESPACIO · F VOLAR';
  });

  /* ============================================================
     CAMPAÑA 3D · 100 NIVELES (jefes y rescate de ovejas)
     ============================================================ */
  const CAMPAIGN_KEY = 'dragon.campaign.v1';
  const CAMPAIGN_TOTAL = 100;
  const CAMPAIGN_REGIONS = [
    { name: 'Islas del Alba', color: '#8fd6a0', boss: 'Gronckle de Musgo' },
    { name: 'Bosque Susurrante', color: '#6fbf73', boss: 'Nadder Sombrío' },
    { name: 'Cañón de Jade', color: '#63c6a5', boss: 'Terrible de Jade' },
    { name: 'Pantano de Niebla', color: '#7fa6c9', boss: 'Zippleback de Niebla' },
    { name: 'Picos Helados', color: '#9ad9ee', boss: 'Yeti Alahelada' },
    { name: 'Desierto de Brasas', color: '#e2b56b', boss: 'Monstruo de Arena' },
    { name: 'Ruinas Antiguas', color: '#b79bd6', boss: 'Guardián de Piedra' },
    { name: 'Mar de Nubes', color: '#8bc8e8', boss: 'Rayo de Tormenta' },
    { name: 'Volcán Dormido', color: '#e58b63', boss: 'Furia de Magma' },
    { name: 'Reino del Dragón', color: '#ffd166', boss: 'Rey Ala de Fuego' }
  ];
  const CAMPAIGN_A = ['Claro', 'Cañón', 'Lago', 'Colina', 'Cueva', 'Valle', 'Costa', 'Bosque', 'Pico', 'Isla'];
  const CAMPAIGN_B = ['del Alba', 'de Cristal', 'de los Susurros', 'de Jade', 'de Niebla', 'de Hielo', 'de Brasas', 'de las Ruinas', 'de las Nubes', 'del Dragón'];

  function campaignPlaceName(index) {
    return `${CAMPAIGN_A[index % 10]} ${CAMPAIGN_B[Math.floor(index / 10)]}`;
  }

  function campaignLevel(index) {
    const i = Math.max(0, Math.min(CAMPAIGN_TOTAL - 1, Math.floor(index)));
    const regionIndex = Math.floor(i / 10);
    const region = CAMPAIGN_REGIONS[regionIndex];
    const within = i % 10;
    const isBoss = within === 4 || within === 9;
    const t = (i + 1) / CAMPAIGN_TOTAL;
    const angle = t * Math.PI * 6.4 + 0.4;
    const radius = 26 + t * 430;
    return {
      index: i,
      number: i + 1,
      regionIndex,
      region,
      name: campaignPlaceName(i),
      type: isBoss ? 'boss' : 'sheep',
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius - 220,
      bossHp: 80 + i * 13 + regionIndex * 40,
      sheep: Math.min(9, 3 + (i % 4) + Math.floor(i / 18)),
      reward: 2 + Math.floor(i / 12) + (isBoss ? 3 : 1)
    };
  }

  const campaignLevels = Array.from({ length: CAMPAIGN_TOTAL }, (_, i) => campaignLevel(i));
  const campaignBounds = (() => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const level of campaignLevels) {
      minX = Math.min(minX, level.x);
      maxX = Math.max(maxX, level.x);
      minZ = Math.min(minZ, level.z);
      maxZ = Math.max(maxZ, level.z);
    }
    return { minX, maxX, minZ, maxZ };
  })();

  function loadCampaignState() {
    const base = { v: 1, unlocked: 1, completed: {}, fish: 0 };
    try {
      const raw = localStorage.getItem(CAMPAIGN_KEY);
      if (!raw) return base;
      const data = JSON.parse(raw);
      if (!data || data.v !== 1) return base;
      base.unlocked = Math.max(1, Math.min(CAMPAIGN_TOTAL, Math.floor(data.unlocked) || 1));
      base.fish = Math.max(0, Math.floor(data.fish) || 0);
      if (data.completed && typeof data.completed === 'object') {
        for (const key of Object.keys(data.completed)) {
          const number = Math.floor(Number(key));
          if (number >= 1 && number <= CAMPAIGN_TOTAL && data.completed[key]) {
            base.completed[number] = true;
          }
        }
      }
    } catch (e) { /* datos corruptos: empezar de cero */ }
    return base;
  }

  const campaignState = loadCampaignState();

  function saveCampaignState() {
    campaignState.v = 1;
    try {
      localStorage.setItem(CAMPAIGN_KEY, JSON.stringify(campaignState));
    } catch (e) { /* modo privado */ }
  }

  function campaignCompleted(level) {
    return Boolean(campaignState.completed[level.number]);
  }

  function campaignUnlocked(level) {
    return level.number <= campaignState.unlocked;
  }

  let campaign = null;
  let campaignEntities = [];
  let campaignFlames = [];
  let campaignMarker = null;
  let campaignSelected = null;
  let campaignMapOpen = false;

  const campaignHud = document.getElementById('worldCampaign');
  const campaignLevelLabel = document.getElementById('worldCampaignLevel');
  const campaignRegionLabel = document.getElementById('worldCampaignRegion');
  const campaignNameLabel = document.getElementById('worldCampaignName');
  const campaignObjective = document.getElementById('worldCampaignObjective');
  const campaignBarWrap = document.querySelector('.world3d__campaign-bar');
  const campaignBar = document.getElementById('worldCampaignBar');
  const campaignArrow = document.getElementById('worldCampaignArrow');
  const campaignGuideText = document.getElementById('worldCampaignGuide');
  const campaignNotice = document.getElementById('worldCampaignNotice');
  const worldMapButton = document.getElementById('worldMapButton');
  const campaignStartButton = document.getElementById('worldCampaignStart');
  const campaignAttackButton1 = document.getElementById('worldCampaignAttack1');
  const campaignAttackButton2 = document.getElementById('worldCampaignAttack2');
  const mapPanel = document.getElementById('worldMap');
  const mapCanvas = document.getElementById('worldMapCanvas');
  const mapCloseButton = document.getElementById('worldMapClose');
  const mapLevelTitle = document.getElementById('worldMapLevelTitle');
  const mapInfo = document.getElementById('worldMapInfo');
  const mapPlayButton = document.getElementById('worldMapPlay');
  const resultPanel = document.getElementById('worldResult');
  const resultEyebrow = document.getElementById('worldResultEyebrow');
  const resultTitle = document.getElementById('worldResultTitle');
  const resultText = document.getElementById('worldResultText');
  const resultReward = document.getElementById('worldResultReward');
  const resultNextButton = document.getElementById('worldResultNext');
  const resultMapButton = document.getElementById('worldResultMap');
  const resultContinueButton = document.getElementById('worldResultContinue');

  function disposeGroup(group) {
    group.traverse((object) => {
      if (!object.isMesh) return;
      if (object.geometry) object.geometry.dispose();
      const material = object.material;
      if (Array.isArray(material)) material.forEach((item) => item && item.dispose());
      else if (material) material.dispose();
    });
  }

  function makeCampaignBoss(level, x, z) {
    const palettes = [
      ['#3d6b4f', '#254734', '#d8ff8a', '#c8b273'],
      ['#4a6b3a', '#2c4423', '#c1ff69', '#8f7a4a'],
      ['#3a6b6b', '#224040', '#85efff', '#9fd6c0'],
      ['#4a5f7a', '#2b3b4e', '#a5d8ff', '#7f96b3'],
      ['#6b7f9a', '#3e4d63', '#c1f0ff', '#b9d9ec'],
      ['#8a6b3a', '#5a4522', '#ffd166', '#d9b36b'],
      ['#6b5a7a', '#42324e', '#ff9de2', '#a88fc0'],
      ['#3a5f7a', '#223b4e', '#9dff8a', '#7aa9c9'],
      ['#7a3f2f', '#4e2419', '#ff985b', '#e07a4a'],
      ['#7a3a3a', '#4e1f1f', '#ffe066', '#e8b34a']
    ];
    const palette = palettes[level.regionIndex % palettes.length];
    const main = makeMaterial(palette[0], { roughness: 0.72 });
    const dark = makeMaterial(palette[1], { roughness: 0.78 });
    const eye = makeMaterial(palette[2], { emissive: palette[2], emissiveIntensity: 0.85, roughness: 0.3 });
    const spike = makeMaterial(palette[3], { roughness: 0.55 });
    const white = makeMaterial('#fff6d8', { roughness: 0.4 });
    const claw = makeMaterial('#e9e3c8', { roughness: 0.5 });
    const group = new THREE.Group();
    scene.add(group);

    /* torso y placas del pecho */
    addBox(group, main, [0, 2.35, 0.2], [2.4, 1.9, 3.0]);
    addBox(group, main, [0, 2.7, -0.95], [2.7, 1.7, 1.6]);
    addBox(group, dark, [0, 1.45, 0.2], [2.05, 0.5, 2.8], false);
    for (let i = 0; i < 3; i++) {
      addBox(group, spike, [0, 1.5 - i * 0.12, 1.0 - i * 0.6], [1.6 - i * 0.2, 0.16, 0.42], false);
    }

    /* cuello y cabeza con cuernos */
    addBox(group, main, [0, 3.05, -2.05], [1.5, 1.4, 1.4]);
    addBox(group, main, [0, 3.55, -2.9], [1.15, 1.1, 1.15]);
    addBox(group, main, [0, 3.95, -3.65], [1.55, 1.2, 1.5]);
    addBox(group, main, [0, 3.75, -4.55], [0.95, 0.68, 0.9]);
    addBox(group, dark, [0, 3.42, -4.6], [0.98, 0.34, 0.94], false);
    addBox(group, white, [0, 3.62, -4.99], [0.5, 0.18, 0.1], false);
    for (const sign of [-1, 1]) {
      addBox(group, eye, [sign * 0.42, 4.05, -4.18], [0.2, 0.24, 0.12], false);
      addBox(group, dark, [sign * 0.5, 4.35, -3.9], [0.22, 0.28, 0.34], false);
      const horn = addBox(group, spike, [sign * 0.55, 4.3, -3.35], [0.2, 0.7, 0.22]);
      horn.rotation.z = sign * 0.5;
      horn.rotation.x = 0.4;
      const ear = addBox(group, dark, [sign * 0.68, 4.05, -3.5], [0.28, 0.3, 0.1]);
      ear.rotation.y = sign * 0.7;
    }

    /* espinas del lomo */
    for (let i = 0; i < 7; i++) {
      addBox(group, spike, [0, 3.45 + i * 0.16, 1.35 - i * 0.55], [0.26, 0.55 - i * 0.03, 0.26])
        .rotation.x = 0.45;
    }

    /* cuatro patas */
    const legs = [];
    for (const [lx, lz] of [[-0.95, 1.05], [0.95, 1.05], [-0.95, -0.85], [0.95, -0.85]]) {
      const leg = new THREE.Group();
      leg.position.set(lx, 1.35, lz);
      group.add(leg);
      addBox(leg, main, [0, -0.35, 0], [0.6, 1.3, 0.7]);
      addBox(leg, dark, [0, -1.15, 0], [0.5, 0.5, 0.62]);
      addBox(leg, claw, [0, -1.38, -0.12], [0.62, 0.2, 0.85], false);
      legs.push(leg);
    }

    /* cola */
    addBox(group, main, [0, 2.0, 2.1], [1.1, 0.9, 1.5]);
    addBox(group, main, [0, 1.7, 3.15], [0.75, 0.65, 1.1]);
    addBox(group, dark, [0, 1.45, 3.9], [0.5, 0.45, 0.8]);
    addBox(group, spike, [0, 1.55, 4.4], [0.9, 0.2, 0.6]);

    /* alas cortas de jefe */
    const wings = [];
    for (const sign of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(sign * 1.0, 3.05, -0.5);
      group.add(wing);
      addBox(wing, dark, [sign * 0.55, 0.15, 0], [1.15, 0.24, 0.32]);
      addBox(wing, dark, [sign * 1.15, 0.25, -0.35], [0.9, 0.2, 0.26]);
      addBox(wing, main, [sign * 0.9, 0.05, 0.55], [1.5, 0.16, 1.4], false);
      addBox(wing, main, [sign * 1.35, 0.08, 0.95], [0.7, 0.14, 0.8], false);
      wings.push(wing);
    }

    const scale = 0.95 + level.regionIndex * 0.05;
    group.scale.setScalar(scale);
    group.position.set(x, groundAt(x, z), z);
    addGroundShadow(group, 2.9, 0.21 / scale);
    return {
      kind: 'boss',
      name: level.region.boss,
      group,
      x,
      z,
      hp: level.bossHp,
      maxHp: level.bossHp,
      radius: 3.2 * scale,
      height: 5.4 * scale,
      attackCd: 1.6,
      dead: false,
      legs,
      wings
    };
  }

  function makeCampaignSheep(x, z, seed) {
    const group = new THREE.Group();
    scene.add(group);
    const wool = makeMaterial('#f7f3e6', { roughness: 0.94 });
    const woolShade = makeMaterial('#d9d3c0', { roughness: 0.95 });
    const face = makeMaterial('#3b3f46', { roughness: 0.8 });
    const hoof = makeMaterial('#2a2d33', { roughness: 0.7 });
    addBox(group, wool, [0, 0.95, 0], [1.0, 0.85, 1.35]);
    addBox(group, woolShade, [0, 1.35, 0.1], [0.86, 0.4, 1.05], false);
    addBox(group, wool, [0, 1.05, 0.62], [0.72, 0.6, 0.5]);
    addBox(group, face, [0, 1.0, -0.78], [0.6, 0.6, 0.6]);
    addBox(group, face, [0, 0.78, -0.86], [0.44, 0.2, 0.4], false);
    addBox(group, wool, [-0.34, 1.18, -0.72], [0.2, 0.24, 0.16], false);
    addBox(group, wool, [0.34, 1.18, -0.72], [0.2, 0.24, 0.16], false);
    for (const [lx, lz] of [[-0.3, 0.42], [0.3, 0.42], [-0.3, -0.42], [0.3, -0.42]]) {
      addBox(group, hoof, [lx, 0.3, lz], [0.18, 0.6, 0.2], false);
    }
    const baseY = groundAt(x, z);
    group.position.set(x, baseY, z);
    group.rotation.y = seed * Math.PI * 2;
    addGroundShadow(group, 1.0);
    return { kind: 'sheep', group, x, z, baseY, phase: seed * 6.28, rescued: false };
  }

  function makeCampaignVillager(x, z, tunicHex, helmetHex) {
    const group = new THREE.Group();
    scene.add(group);
    const skin = makeMaterial('#f2c9a0', { roughness: 0.8 });
    const tunic = makeMaterial(tunicHex, { roughness: 0.85 });
    const dark = makeMaterial('#3a2a1c', { roughness: 0.9 });
    const helmet = makeMaterial(helmetHex, { roughness: 0.45 });
    addBox(group, tunic, [0, 1.0, 0], [0.75, 1.0, 0.45]);
    addBox(group, dark, [-0.18, 0.35, 0], [0.24, 0.7, 0.26]);
    addBox(group, dark, [0.18, 0.35, 0], [0.24, 0.7, 0.26]);
    addBox(group, skin, [-0.44, 1.05, 0], [0.18, 0.7, 0.2]);
    addBox(group, skin, [0.44, 1.05, 0], [0.18, 0.7, 0.2]);
    addBox(group, skin, [0, 2.25, 0], [0.42, 0.42, 0.4], false);
    addBox(group, helmet, [0, 2.48, 0], [0.5, 0.22, 0.48], false);
    addBox(group, helmet, [0, 2.32, -0.2], [0.36, 0.18, 0.08], false);
    group.position.set(x, groundAt(x, z), z);
    group.rotation.y = (x + z) * 0.7;
    addGroundShadow(group, 0.72);
    return { kind: 'villager', group, x, z };
  }

  function ensureCampaignMarker() {
    if (campaignMarker) return campaignMarker;
    const group = new THREE.Group();
    const material = makeMaterial('#ffd166', {
      emissive: '#ffb347',
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.09, 8, 20), material);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.8, 6), material);
    cone.rotation.x = Math.PI;
    cone.position.y = 0.9;
    group.add(cone);
    group.visible = false;
    scene.add(group);
    campaignMarker = group;
    return group;
  }

  function clearCampaignEntities() {
    for (const entity of campaignEntities) {
      const group = entity && entity.group;
      if (!group) continue;
      if (group.parent) scene.remove(group);
      disposeGroup(group);
    }
    campaignEntities = [];
    for (const flame of campaignFlames) {
      if (flame.parent) scene.remove(flame);
      disposeGroup(flame);
    }
    campaignFlames = [];
    if (campaignMarker) campaignMarker.visible = false;
    campaign = null;
  }

  function updateCampaignFlames(dt) {
    for (let i = campaignFlames.length - 1; i >= 0; i--) {
      const flame = campaignFlames[i];
      flame.userData.life -= dt;
      const ratio = Math.max(0, flame.userData.life / flame.userData.maxLife);
      flame.scale.setScalar(0.35 + ratio * 0.9);
      for (const material of flame.userData.materials) material.opacity = ratio;
      if (flame.userData.life <= 0) {
        if (flame.parent) scene.remove(flame);
        disposeGroup(flame);
        campaignFlames.splice(i, 1);
      }
    }
  }

  function spawnCampaignFlame(player) {
    const group = new THREE.Group();
    scene.add(group);
    const core = makeMaterial('#ffd166', {
      emissive: '#ffb347', emissiveIntensity: 1, transparent: true, opacity: 0.92
    });
    const ember = makeMaterial('#ff5a3d', {
      emissive: '#ff3d1f', emissiveIntensity: 0.9, transparent: true, opacity: 0.82
    });
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      addBox(group, i % 2 ? core : ember, [0, 0.12 * Math.sin(i), -t * 4.2],
        [1.15 - t * 0.7, 0.95 - t * 0.6, 1.2], false);
    }
    const dirX = -Math.sin(player.yaw);
    const dirZ = -Math.cos(player.yaw);
    group.position.set(
      player.x + dirX * 1.6,
      player.group.position.y + 1.2,
      player.z + dirZ * 1.6
    );
    group.rotation.y = player.yaw;
    group.userData.life = 0.4;
    group.userData.maxLife = 0.4;
    group.userData.materials = [core, ember];
    campaignFlames.push(group);
  }

  function showCampaignNotice(text) {
    if (!campaignNotice || !campaign) return;
    campaignNotice.textContent = text;
    campaignNotice.hidden = false;
    campaign.noticeTimer = 3.2;
  }

  function grantCampaignFish(amount) {
    const adventure = window.dragonAdventure;
    if (!adventure || !adventure.state) return;
    const current = Number(adventure.state.fish) || 0;
    adventure.state.fish = Math.min(999, Math.max(0, current + amount));
    try { adventure.save(); } catch (e) { /* sin guardado */ }
    try { adventure.refreshUI(); } catch (e) { /* sin UI */ }
  }

  function campaignAttack(playerIndex) {
    if (!campaign || campaign.done || campaign.paused || campaignMapOpen) return;
    const player = players[playerIndex] || players[0];
    if (!player) return;
    if (campaign.attackCd > 0) return;
    campaign.attackCd = 0.45;
    spawnCampaignFlame(player);
    try {
      if (window.dragonGame && window.dragonGame.sfx) window.dragonGame.sfx.fire();
    } catch (e) { /* audio bloqueado */ }
    if (campaign.boss && !campaign.boss.dead) {
      const boss = campaign.boss;
      const dx = boss.x - player.x;
      const dz = boss.z - player.z;
      const distance = Math.hypot(dx, dz) || 1;
      const dirX = -Math.sin(player.yaw);
      const dirZ = -Math.cos(player.yaw);
      const facing = (dx * dirX + dz * dirZ) / distance;
      if (distance <= 7.6 + boss.radius && facing > 0.3) {
        const damage = 12 + Math.floor(Math.random() * 5);
        boss.hp = Math.max(0, boss.hp - damage);
        boss.hitFlash = 0.22;
        showCampaignNotice('¡Impacto! -' + damage + ' de vida al jefe');
        try {
          if (window.dragonGame && window.dragonGame.sfx) window.dragonGame.sfx.hit();
        } catch (e) { /* audio bloqueado */ }
        if (boss.hp <= 0) defeatCampaignBoss(boss);
      }
    }
    updateCampaignHud();
  }

  function defeatCampaignBoss(boss) {
    if (!campaign || boss.dead) return;
    boss.dead = true;
    boss.deadTimer = 1.1;
    showCampaignNotice('¡' + boss.name + ' ha caído!');
    try {
      if (window.dragonGame && window.dragonGame.sfx) window.dragonGame.sfx.enemy();
    } catch (e) { /* audio bloqueado */ }
    campaign.finishDelay = 0.9;
  }

  function rescueCampaignSheep(sheep) {
    if (!campaign || sheep.rescued) return;
    sheep.rescued = true;
    if (sheep.group.parent) scene.remove(sheep.group);
    disposeGroup(sheep.group);
    campaign.rescued += 1;
    showCampaignNotice('¡Oveja rescatada! ' + campaign.rescued + '/' + campaign.level.sheep);
    try {
      if (window.dragonGame && window.dragonGame.sfx) window.dragonGame.sfx.gem(campaign.rescued);
    } catch (e) { /* audio bloqueado */ }
    updateCampaignHud();
    if (campaign.rescued >= campaign.level.sheep) {
      campaign.finishDelay = 0.7;
    }
  }

  function updateCampaignBoss(dt, elapsed) {
    const boss = campaign.boss;
    if (!boss) return;
    if (boss.dead) {
      boss.group.rotation.z = Math.min(1.35, boss.group.rotation.z + dt * 1.8);
      boss.group.position.y -= dt * 0.7;
      return;
    }
    let target = players[0];
    let best = Infinity;
    for (const player of players) {
      const distance = Math.hypot(player.x - boss.x, player.z - boss.z);
      if (distance < best) { best = distance; target = player; }
    }
    const dx = target.x - boss.x;
    const dz = target.z - boss.z;
    const distance = Math.hypot(dx, dz) || 1;
    const speed = 2.1 + campaign.level.regionIndex * 0.09;
    if (distance > 3.8) {
      boss.x += (dx / distance) * speed * dt;
      boss.z += (dz / distance) * speed * dt;
    }
    boss.group.position.set(
      boss.x,
      groundAt(boss.x, boss.z) + Math.abs(Math.sin(elapsed * 2.4)) * 0.06,
      boss.z
    );
    boss.group.rotation.y = Math.atan2(-dx, -dz);
    const moving = distance > 3.8;
    const swing = moving ? Math.sin(elapsed * 6) * 0.36 : 0;
    boss.legs.forEach((leg, i) => { leg.rotation.x = i % 2 ? -swing : swing; });
    const flap = Math.sin(elapsed * 3.2) * 0.28;
    boss.wings.forEach((wing, i) => { wing.rotation.z = i % 2 ? -flap : flap; });
    boss.attackCd = Math.max(0, boss.attackCd - dt);
    if (distance <= 4.4 && boss.attackCd <= 0) {
      boss.attackCd = 1.8;
      target.velocityX = (dx / distance) * 12;
      target.velocityZ = (dz / distance) * 12;
      target.velocityY = 5;
      target.grounded = false;
      showCampaignNotice('¡' + boss.name + ' te embistió! Vuela y escupe fuego');
      try {
        if (window.dragonGame && window.dragonGame.sfx) window.dragonGame.sfx.hit();
      } catch (e) { /* audio bloqueado */ }
    }
    if (boss.hitFlash > 0) boss.hitFlash -= dt;
  }

  function updateCampaignSheep(elapsed) {
    for (const sheep of campaign.sheep) {
      if (sheep.rescued) continue;
      sheep.group.position.y = sheep.baseY + Math.abs(Math.sin(elapsed * 2.1 + sheep.phase)) * 0.05;
      sheep.group.rotation.y = sheep.phase + Math.sin(elapsed * 1.3 + sheep.phase) * 0.4;
      for (const player of players) {
        if (Math.hypot(player.x - sheep.x, player.z - sheep.z) < 2.9) {
          rescueCampaignSheep(sheep);
          break;
        }
      }
    }
  }

  function updateCampaignGuide() {
    if (!campaign) return;
    let target = null;
    let label = '';
    if (campaign.boss && !campaign.boss.dead) {
      target = {
        x: campaign.boss.x,
        z: campaign.boss.z,
        y: campaign.boss.group.position.y + campaign.boss.height + 0.7
      };
      label = 'JEFE';
    } else {
      let best = Infinity;
      for (const sheep of campaign.sheep) {
        if (sheep.rescued) continue;
        const distance = Math.hypot(players[0].x - sheep.x, players[0].z - sheep.z);
        if (distance < best) {
          best = distance;
          target = { x: sheep.x, z: sheep.z, y: sheep.baseY + 3.1 };
        }
      }
      label = 'OVEJA';
    }
    if (!target) {
      if (campaignMarker) campaignMarker.visible = false;
      return;
    }
    const marker = ensureCampaignMarker();
    marker.visible = true;
    marker.position.set(target.x, target.y + Math.sin(performance.now() / 450) * 0.14, target.z);
    marker.rotation.y += 0.02;
    const player = players[0];
    const dx = target.x - player.x;
    const dz = target.z - player.z;
    const distance = Math.hypot(dx, dz) || 0.001;
    const forwardX = -Math.sin(cameraYaw);
    const forwardZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);
    const angle = Math.atan2(
      (dx * rightX + dz * rightZ) / distance,
      (dx * forwardX + dz * forwardZ) / distance
    ) * 180 / Math.PI;
    if (campaignArrow) campaignArrow.style.transform = `rotate(${angle.toFixed(1)}deg)`;
    if (campaignGuideText) campaignGuideText.textContent = `${label} MÁS CERCANO · ${Math.round(distance)} m`;
  }

  function updateCampaignHud() {
    if (!campaign || !campaignHud) return;
    const level = campaign.level;
    if (campaignLevelLabel) campaignLevelLabel.textContent = `NIVEL ${level.number} · ${CAMPAIGN_TOTAL}`;
    if (campaignRegionLabel) campaignRegionLabel.textContent = level.region.name.toUpperCase();
    if (campaignNameLabel) campaignNameLabel.textContent = level.name.toUpperCase();
    if (level.type === 'boss') {
      const boss = campaign.boss;
      const ratio = boss ? boss.hp / boss.maxHp : 0;
      if (campaignObjective) {
        campaignObjective.textContent = `DERROTA A ${(boss ? boss.name : 'EL JEFE').toUpperCase()} · ${Math.round(ratio * 100)}%`;
      }
      if (campaignBar) campaignBar.style.width = (ratio * 100).toFixed(1) + '%';
      if (campaignBarWrap) campaignBarWrap.classList.add('is-boss');
    } else {
      if (campaignObjective) {
        campaignObjective.textContent = `RESCATA LAS OVEJAS · ${campaign.rescued}/${level.sheep}`;
      }
      if (campaignBar) campaignBar.style.width = ((campaign.rescued / level.sheep) * 100).toFixed(1) + '%';
      if (campaignBarWrap) campaignBarWrap.classList.remove('is-boss');
    }
  }

  function updateCampaign(dt, elapsed) {
    freeFireCooldown = Math.max(0, freeFireCooldown - dt);
    if (campaignFlames.length) updateCampaignFlames(dt);
    if (!campaign) return;
    if (campaign.noticeTimer > 0) {
      campaign.noticeTimer -= dt;
      if (campaign.noticeTimer <= 0 && campaignNotice) campaignNotice.hidden = true;
    }
    if (campaign.done) return;
    if (campaign.finishDelay !== undefined) {
      campaign.finishDelay -= dt;
      if (campaign.finishDelay <= 0) finishCampaignLevel();
      return;
    }
    if (campaign.paused) return;
    campaign.attackCd = Math.max(0, campaign.attackCd - dt);
    if (campaign.boss) updateCampaignBoss(dt, elapsed);
    if (campaign.sheep.length) updateCampaignSheep(elapsed);
    updateCampaignGuide();
    updateCampaignHud();
  }

  function resetPlayerSpawns() {
    players.forEach((player, i) => {
      const x = i === 0 ? -2.4 : 2.4;
      const z = 0;
      player.x = x;
      player.z = z;
      player.velocityX = 0;
      player.velocityY = 0;
      player.velocityZ = 0;
      player.yaw = 0;
      player.grounded = true;
      player.jumpWasDown = false;
      player.group.position.set(x, groundAt(x, z), z);
      player.group.rotation.y = 0;
    });
    cameraYaw = 0;
    buildNearbyChunks(true);
    updateBiomeColors(0, 0);
    updateCamera(1);
  }

  function campaignTeleport(level) {
    const baseZ = level.z + 7;
    players.forEach((player, i) => {
      const px = level.x + (i === 0 ? -2.4 : 2.4);
      const pz = baseZ;
      player.x = px;
      player.z = pz;
      player.velocityX = 0;
      player.velocityY = 0;
      player.velocityZ = 0;
      player.yaw = 0;
      player.grounded = true;
      player.jumpWasDown = true;
      player.group.position.set(px, groundAt(px, pz), pz);
      player.group.rotation.y = 0;
    });
    cameraYaw = 0;
    buildNearbyChunks(true);
    updateBiomeColors(level.x, level.z);
    updateCamera(1);
  }

  function startCampaignLevel(index) {
    const level = campaignLevels[index];
    if (!level || !campaignUnlocked(level)) return;
    if (playMode === 'online-host' || playMode === 'online-client') return;
    closeCampaignMap();
    hideCampaignResult();
    clearCampaignEntities();
    if (playMode === 'lobby') startPlay('bot');
    campaign = {
      level,
      boss: null,
      sheep: [],
      villagers: [],
      rescued: 0,
      done: false,
      paused: false,
      attackCd: 0,
      noticeTimer: 0,
      startedAt: performance.now()
    };
    campaignTeleport(level);
    if (level.type === 'boss') {
      const boss = makeCampaignBoss(level, level.x, level.z - 9);
      campaign.boss = boss;
      campaignEntities.push(boss);
    } else {
      for (let i = 0; i < level.sheep; i++) {
        const angle = (i / level.sheep) * Math.PI * 2 + level.index * 0.61;
        const radius = 9 + ((i * 5 + level.index) % 4) * 1.7;
        const sheep = makeCampaignSheep(
          level.x + Math.cos(angle) * radius,
          level.z + Math.sin(angle) * radius,
          ((level.index * 13 + i * 7) % 97) / 97
        );
        campaign.sheep.push(sheep);
        campaignEntities.push(sheep);
      }
      campaign.villagers.push(makeCampaignVillager(level.x + 5.5, level.z + 3, '#7a4a2f', '#8fa0b8'));
      campaign.villagers.push(makeCampaignVillager(level.x - 5.5, level.z + 3, '#4a5b7a', '#b9c4d0'));
      campaignEntities.push(...campaign.villagers);
    }
    if (campaignNotice) campaignNotice.hidden = true;
    if (campaignHud) campaignHud.hidden = false;
    if (worldMapButton) worldMapButton.hidden = false;
    if (campaignAttackButton2) campaignAttackButton2.hidden = playMode !== 'local';
    ensureCampaignMarker();
    updateCampaignGuide();
    updateCampaignHud();
    showCampaignNotice(level.type === 'boss'
      ? '¡Derrota al jefe! Pulsa Q para escupir fuego'
      : 'Rescata a las ovejas acercándote a ellas');
  }

  function endCampaignKeepWorld() {
    clearCampaignEntities();
    if (campaignHud) campaignHud.hidden = true;
  }

  function resetCampaignUi() {
    clearCampaignEntities();
    campaignMapOpen = false;
    campaignSelected = null;
    if (campaignHud) campaignHud.hidden = true;
    if (worldMapButton) worldMapButton.hidden = true;
    if (mapPanel) mapPanel.hidden = true;
    if (resultPanel) resultPanel.hidden = true;
    if (campaignNotice) campaignNotice.hidden = true;
  }

  function finishCampaignLevel() {
    if (!campaign || campaign.done) return;
    campaign.done = true;
    const level = campaign.level;
    const first = !campaignCompleted(level);
    const fishReward = first ? level.reward : 1;
    campaignState.completed[level.number] = true;
    campaignState.fish += fishReward;
    campaignState.unlocked = Math.max(campaignState.unlocked, Math.min(CAMPAIGN_TOTAL, level.number + 1));
    campaignSelected = Math.min(CAMPAIGN_TOTAL - 1, level.index + 1);
    saveCampaignState();
    grantCampaignFish(fishReward);
    if (campaignHud) campaignHud.hidden = true;
    if (campaignMarker) campaignMarker.visible = false;
    showCampaignResult(level, first, fishReward);
    try {
      if (window.dragonGame && window.dragonGame.sfx) window.dragonGame.sfx.gem(5);
    } catch (e) { /* audio bloqueado */ }
  }

  function showCampaignResult(level, first, fishReward) {
    if (!resultPanel) return;
    const complete = level.number >= CAMPAIGN_TOTAL;
    if (resultEyebrow) resultEyebrow.textContent = complete ? 'CAMPAÑA COMPLETA' : 'NIVEL COMPLETADO';
    if (resultTitle) {
      resultTitle.textContent = complete
        ? '¡REINO SALVADO!'
        : level.type === 'boss' ? '¡JEFE DERROTADO!' : '¡OVEJAS A SALVO!';
    }
    if (resultText) {
      resultText.textContent = complete
        ? `Completaste los 100 niveles. ${level.name} vuelve a brillar y todos los vikingos celebran contigo.`
        : `Nivel ${level.number} · ${level.name}. ${level.type === 'boss'
          ? 'El camino al siguiente lugar está abierto.'
          : 'Los vikingos recuperaron su rebaño.'}`;
    }
    if (resultReward) {
      resultReward.textContent = first
        ? `+${fishReward} PECES PARA TU CESTA`
        : `NIVEL REPETIDO · +${fishReward} PEZ`;
    }
    if (resultNextButton) {
      resultNextButton.disabled = complete;
      resultNextButton.textContent = complete ? 'CAMPAÑA COMPLETA' : 'SIGUIENTE NIVEL';
    }
    resultPanel.hidden = false;
  }

  function hideCampaignResult() {
    if (resultPanel) resultPanel.hidden = true;
  }

  function campaignMapPoint(level) {
    if (!mapCanvas) return { x: 0, y: 0 };
    const width = mapCanvas.width;
    const height = mapCanvas.height;
    const pad = 70;
    const spanX = campaignBounds.maxX - campaignBounds.minX || 1;
    const spanZ = campaignBounds.maxZ - campaignBounds.minZ || 1;
    const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanZ);
    const offsetX = (width - spanX * scale) / 2;
    const offsetY = (height - spanZ * scale) / 2;
    return {
      x: offsetX + (level.x - campaignBounds.minX) * scale,
      y: offsetY + (level.z - campaignBounds.minZ) * scale
    };
  }

  function hexToRgba(hex, alpha) {
    const value = hex.replace('#', '');
    const number = parseInt(value.length === 3
      ? value.split('').map((c) => c + c).join('')
      : value, 16);
    const r = (number >> 16) & 255;
    const g = (number >> 8) & 255;
    const b = number & 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function renderCampaignMap() {
    if (!mapCanvas) return;
    const context = mapCanvas.getContext('2d');
    const width = mapCanvas.width;
    const height = mapCanvas.height;
    context.clearRect(0, 0, width, height);
    const sea = context.createLinearGradient(0, 0, width, height);
    sea.addColorStop(0, '#0d3040');
    sea.addColorStop(0.55, '#0a2233');
    sea.addColorStop(1, '#061724');
    context.fillStyle = sea;
    context.fillRect(0, 0, width, height);
    context.strokeStyle = 'rgba(130,220,210,.06)';
    context.lineWidth = 1;
    for (let x = 0; x < width; x += 46) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, height);
      context.stroke();
    }
    for (let y = 0; y < height; y += 46) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }

    /* islas por región */
    for (let r = 0; r < CAMPAIGN_REGIONS.length; r++) {
      const levels = campaignLevels.slice(r * 10, r * 10 + 10);
      let cx = 0;
      let cy = 0;
      for (const level of levels) {
        const point = campaignMapPoint(level);
        cx += point.x;
        cy += point.y;
      }
      cx /= levels.length;
      cy /= levels.length;
      const region = CAMPAIGN_REGIONS[r];
      context.beginPath();
      context.arc(cx, cy, 62, 0, Math.PI * 2);
      context.fillStyle = hexToRgba(region.color, 0.075);
      context.fill();
      context.strokeStyle = hexToRgba(region.color, 0.26);
      context.lineWidth = 1.5;
      context.stroke();
      context.fillStyle = hexToRgba(region.color, 0.88);
      context.font = 'bold 14px monospace';
      context.textAlign = 'center';
      context.textBaseline = 'alphabetic';
      context.fillText(region.name.toUpperCase(), cx, cy - 68);
    }

    /* camino */
    for (let i = 0; i < campaignLevels.length - 1; i++) {
      const from = campaignMapPoint(campaignLevels[i]);
      const to = campaignMapPoint(campaignLevels[i + 1]);
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.lineTo(to.x, to.y);
      context.strokeStyle = campaignCompleted(campaignLevels[i])
        ? 'rgba(255,209,102,.6)'
        : 'rgba(165,255,224,.2)';
      context.lineWidth = 2.4;
      context.stroke();
    }

    /* nodos */
    for (const level of campaignLevels) {
      const point = campaignMapPoint(level);
      const done = campaignCompleted(level);
      const unlocked = campaignUnlocked(level);
      const boss = level.type === 'boss';
      const radius = boss ? 8.5 : 6.4;
      if (campaignSelected === level.index) {
        context.beginPath();
        context.arc(point.x, point.y, radius + 6, 0, Math.PI * 2);
        context.strokeStyle = '#fff5da';
        context.lineWidth = 2;
        context.setLineDash([3, 3]);
        context.stroke();
        context.setLineDash([]);
      }
      context.beginPath();
      if (boss) {
        context.moveTo(point.x, point.y - radius);
        context.lineTo(point.x + radius, point.y);
        context.lineTo(point.x, point.y + radius);
        context.lineTo(point.x - radius, point.y);
        context.closePath();
      } else {
        context.arc(point.x, point.y, radius, 0, Math.PI * 2);
      }
      context.fillStyle = done ? '#ffd166' : unlocked ? '#a5ffe0' : 'rgba(150,175,165,.28)';
      context.fill();
      context.strokeStyle = done ? '#fff1c2' : unlocked ? '#eafff6' : 'rgba(150,175,165,.46)';
      context.lineWidth = 1.6;
      context.stroke();
      if (level.index % 5 === 4 || level.index === 0) {
        context.fillStyle = done ? '#3a2a04' : unlocked ? '#0b2b25' : 'rgba(8,24,30,.82)';
        context.font = 'bold 10px monospace';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(String(level.number), point.x, point.y + 0.5);
      }
    }

    /* nivel actual */
    if (campaign && !campaign.done) {
      const point = campaignMapPoint(campaign.level);
      context.beginPath();
      context.arc(point.x, point.y, 17, 0, Math.PI * 2);
      context.strokeStyle = 'rgba(255,152,91,.9)';
      context.lineWidth = 3;
      context.stroke();
    }
  }

  function updateCampaignMapDetail() {
    if (!mapCanvas) return;
    if (campaignSelected === null || !campaignLevels[campaignSelected]) {
      if (mapLevelTitle) mapLevelTitle.textContent = 'ELIGE UN NIVEL';
      if (mapInfo) mapInfo.textContent = 'Avanza por el archipiélago: derrota jefes y rescata ovejas para desbloquear los siguientes niveles.';
      if (mapPlayButton) { mapPlayButton.disabled = true; mapPlayButton.textContent = 'JUGAR'; }
      return;
    }
    const level = campaignLevels[campaignSelected];
    const done = campaignCompleted(level);
    const unlocked = campaignUnlocked(level);
    const typeText = level.type === 'boss'
      ? `JEFE · ${level.region.boss.toUpperCase()}`
      : `RESCATE · ${level.sheep} OVEJAS`;
    const state = done ? 'COMPLETADO' : unlocked ? 'DISPONIBLE' : 'BLOQUEADO';
    if (mapLevelTitle) {
      mapLevelTitle.textContent = `NIVEL ${level.number} · ${level.name.toUpperCase()}`;
    }
    if (mapInfo) {
      mapInfo.textContent = `${level.region.name} · ${typeText} · Recompensa +${level.reward} peces · ${state}`;
    }
    const online = playMode === 'online-host' || playMode === 'online-client';
    const isActive = campaign && campaign.level.index === level.index && !campaign.done;
    if (mapPlayButton) {
      mapPlayButton.disabled = !unlocked || online;
      if (online) mapPlayButton.textContent = 'SOLO LOCAL';
      else if (!unlocked) mapPlayButton.textContent = 'BLOQUEADO';
      else if (isActive) mapPlayButton.textContent = 'VOLVER AL NIVEL';
      else if (done) mapPlayButton.textContent = `REPETIR ${level.number}`;
      else mapPlayButton.textContent = `JUGAR NIVEL ${level.number}`;
    }
    if (online && mapInfo) {
      mapInfo.textContent += ' · La campaña se juega en modo local.';
    }
  }

  function openCampaignMap() {
    if (!isOpen) return;
    if (campaignSelected === null) {
      campaignSelected = Math.min(CAMPAIGN_TOTAL - 1, Math.max(0, campaignState.unlocked - 1));
    }
    campaignMapOpen = true;
    if (campaign && !campaign.done) campaign.paused = true;
    if (mapPanel) mapPanel.hidden = false;
    renderCampaignMap();
    updateCampaignMapDetail();
  }

  function closeCampaignMap() {
    campaignMapOpen = false;
    if (mapPanel) mapPanel.hidden = true;
    if (campaign && !campaign.done) campaign.paused = false;
  }

  function toggleCampaignMap() {
    if (campaignMapOpen) closeCampaignMap();
    else openCampaignMap();
  }

  function campaignMapPick(event) {
    if (!mapCanvas) return;
    const rect = mapCanvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (mapCanvas.width / rect.width);
    const y = (event.clientY - rect.top) * (mapCanvas.height / rect.height);
    let closest = null;
    let best = Infinity;
    for (const level of campaignLevels) {
      const point = campaignMapPoint(level);
      const distance = Math.hypot(point.x - x, point.y - y);
      if (distance < best) { best = distance; closest = level; }
    }
    if (closest && best <= 22) {
      campaignSelected = closest.index;
      renderCampaignMap();
      updateCampaignMapDetail();
    }
  }

  if (worldMapButton) worldMapButton.addEventListener('click', toggleCampaignMap);
  if (campaignStartButton) campaignStartButton.addEventListener('click', openCampaignMap);

  /* Botones táctiles: fuego e interactuar con Hipo o Astrid. */
  function activeLocalPlayerIndex() {
    return playMode === 'online-client' ? 1 : 0;
  }

  function touchFire(playerIndex) {
    if (worldPaused || playMode === 'lobby') return;
    if (campaign) {
      campaignAttack(playerIndex);
      return;
    }
    if (freeFireCooldown > 0) return;
    freeFireCooldown = 0.5;
    const player = players[playerIndex] || players[0];
    if (!player) return;
    spawnCampaignFlame(player);
    try {
      if (window.dragonGame && window.dragonGame.sfx) window.dragonGame.sfx.fire();
    } catch (e) { /* audio bloqueado */ }
  }

  if (touchFireButton) {
    touchFireButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      touchFireButton.classList.add('is-pressed');
      touchFire(activeLocalPlayerIndex());
    });
    const releaseFire = () => touchFireButton.classList.remove('is-pressed');
    touchFireButton.addEventListener('pointerup', releaseFire);
    touchFireButton.addEventListener('pointercancel', releaseFire);
    touchFireButton.addEventListener('pointerleave', releaseFire);
  }
  if (touchFire2Button) {
    touchFire2Button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      touchFire2Button.classList.add('is-pressed');
      touchFire(1);
    });
    const releaseFire2 = () => touchFire2Button.classList.remove('is-pressed');
    touchFire2Button.addEventListener('pointerup', releaseFire2);
    touchFire2Button.addEventListener('pointercancel', releaseFire2);
    touchFire2Button.addEventListener('pointerleave', releaseFire2);
  }
  if (touchTalkButton) {
    touchTalkButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (worldPaused || playMode === 'lobby') return;
      touchTalkButton.classList.add('is-pressed');
      if (nearNpc) talkNpc(nearNpc);
    });
    const releaseTalk = () => touchTalkButton.classList.remove('is-pressed');
    touchTalkButton.addEventListener('pointerup', releaseTalk);
    touchTalkButton.addEventListener('pointercancel', releaseTalk);
    touchTalkButton.addEventListener('pointerleave', releaseTalk);
  }

  if (campaignAttackButton1) {
    campaignAttackButton1.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      campaignAttack(0);
    });
  }
  if (campaignAttackButton2) {
    campaignAttackButton2.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      campaignAttack(1);
    });
  }
  if (mapCloseButton) mapCloseButton.addEventListener('click', closeCampaignMap);
  if (mapCanvas) {
    mapCanvas.addEventListener('click', campaignMapPick);
    mapCanvas.addEventListener('dblclick', (event) => {
      campaignMapPick(event);
      const level = campaignSelected !== null ? campaignLevels[campaignSelected] : null;
      if (level && campaignUnlocked(level)) startCampaignLevel(level.index);
    });
  }
  if (mapPlayButton) {
    mapPlayButton.addEventListener('click', () => {
      const level = campaignSelected !== null ? campaignLevels[campaignSelected] : null;
      if (!level || !campaignUnlocked(level)) return;
      if (campaign && campaign.level.index === level.index && !campaign.done) {
        closeCampaignMap();
        return;
      }
      startCampaignLevel(level.index);
    });
  }
  if (resultNextButton) {
    resultNextButton.addEventListener('click', () => {
      const nextIndex = campaign ? campaign.level.index + 1 : campaignSelected !== null ? campaignSelected + 1 : 0;
      hideCampaignResult();
      if (nextIndex < CAMPAIGN_TOTAL) startCampaignLevel(nextIndex);
      else openCampaignMap();
    });
  }
  if (resultMapButton) {
    resultMapButton.addEventListener('click', () => {
      hideCampaignResult();
      openCampaignMap();
    });
  }
  if (resultContinueButton) {
    resultContinueButton.addEventListener('click', () => {
      hideCampaignResult();
      endCampaignKeepWorld();
    });
  }

  window.dragonWorld = {
    open: openWorld,
    close: closeWorld,
    get players() {
      return players.map(({ id, x, z, grounded, group }) => ({
        id,
        x,
        y: group.position.y,
        z,
        grounded,
        character: group.userData.character
      }));
    },
    get chunkCount() { return chunks.size; },
    get wildlifeCount() {
      let birds = 0;
      let animals = 0;
      for (const creature of wildlife) {
        if (creature.type === 'bird') birds += 1;
        else animals += 1;
      }
      return { birds, animals, total: wildlife.size };
    },
    get isOpen() { return isOpen; },
    get network() {
      return {
        mode: playMode,
        connected: Boolean(roomConnection && roomConnection.open),
        sent: networkSent,
        received: networkReceived,
        remoteControls: { ...controls[1] }
      };
    },
    setControl,
    talkTo,
    get camera() {
      return { yaw: cameraYaw, tilt: cameraTilt };
    },
    openMap: openCampaignMap,
    closeMap: closeCampaignMap,
    startLevel(index) { startCampaignLevel(index); },
    attack(playerIndex = 0) { campaignAttack(playerIndex); },
    get campaign() {
      return {
        mapOpen: campaignMapOpen,
        selected: campaignSelected,
        unlocked: campaignState.unlocked,
        completed: Object.keys(campaignState.completed).map(Number),
        savedFish: campaignState.fish,
        level: campaign ? {
          number: campaign.level.number,
          name: campaign.level.name,
          type: campaign.level.type,
          region: campaign.level.region.name,
          x: campaign.level.x,
          z: campaign.level.z
        } : null,
        boss: campaign && campaign.boss ? {
          name: campaign.boss.name,
          hp: campaign.boss.hp,
          maxHp: campaign.boss.maxHp,
          x: campaign.boss.x,
          z: campaign.boss.z,
          dead: campaign.boss.dead
        } : null,
        sheep: campaign ? {
          total: campaign.sheep.length,
          rescued: campaign.rescued,
          positions: campaign.sheep.filter((sheep) => !sheep.rescued)
            .map((sheep) => ({ x: sheep.x, z: sheep.z }))
        } : null,
        done: campaign ? campaign.done : false,
        paused: campaign ? campaign.paused : false
      };
    },
    campaignLevels: campaignLevels.map((level) => ({
      number: level.number,
      name: level.name,
      type: level.type,
      region: level.region.name,
      x: level.x,
      z: level.z,
      reward: level.reward,
      bossHp: level.bossHp,
      sheep: level.sheep
    })),
    capture() {
      if (!renderer) return null;
      renderer.render(scene, camera);
      return canvas.toDataURL('image/png');
    },
    get npcs() {
      return npcs3d.map((npc) => ({
        id: npc.id,
        name: npc.name,
        x: npc.x,
        z: npc.z,
        y: npc.group.position.y,
        yaw: npc.group.rotation.y,
        distance: npc.distance,
        screen: npcScreenPosition(npc)
      }));
    },
    step(dt) {
      updateKeyboardControls();
      updateGamepadControls();
      updateBotControls();
      const elapsed = performance.now() / 1000;
      if (playMode === 'online-client') updateRemotePlayers(dt);
      else for (const player of players) updatePlayer(player, dt, elapsed);
      sendNetworkFrame(dt);
      const center = updateCamera(dt);
      buildNearbyChunks();
      updateClouds(elapsed);
      updateWildlife(elapsed, dt);
      updateCrystals(elapsed, dt);
      updateNpcs(elapsed, dt);
      updateCampaign(dt, elapsed);
      return center;
    }
  };
})();
