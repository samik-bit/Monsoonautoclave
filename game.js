(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  // =========================================================================
  // 1. CENTRALIZED GAME STATES (Only one active at a time)
  // =========================================================================
  const GAME_STATES = Object.freeze({
    OPENING: 'OPENING',
    RULES: 'RULES',
    LEVEL_SELECT: 'LEVEL_SELECT',
    GAMEPLAY: 'GAMEPLAY',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETED: 'LEVEL_COMPLETED',
    GAME_OVER: 'GAME_OVER',
    FINAL_VICTORY: 'FINAL_VICTORY'
  });

  const SCREENS = {
    [GAME_STATES.OPENING]: document.getElementById('opening-screen'),
    [GAME_STATES.RULES]: document.getElementById('rules-screen'),
    [GAME_STATES.LEVEL_SELECT]: document.getElementById('level-select-screen'),
    [GAME_STATES.PAUSED]: document.getElementById('pause-screen'),
    [GAME_STATES.LEVEL_COMPLETED]: document.getElementById('level-completed-screen'),
    [GAME_STATES.GAME_OVER]: document.getElementById('game-over-screen'),
    [GAME_STATES.FINAL_VICTORY]: document.getElementById('final-victory-screen')
  };

  // HUD & Text Elements
  const hud = document.getElementById('hud');
  const levelDisplay = document.getElementById('level-display');
  const levelNameEl = document.getElementById('level-name');
  const hpBar = document.getElementById('hp-bar');
  const pressureBar = document.getElementById('pressure-bar');
  const sterileBar = document.getElementById('sterile-bar');
  const sterilePct = document.getElementById('sterile-pct');
  const scoreDisplay = document.getElementById('score-display');
  const muteBtn = document.getElementById('mute-btn');
  const pauseBtn = document.getElementById('pause-btn');
  const levelButtonsContainer = document.getElementById('level-buttons');
  const clearTitle = document.getElementById('clear-title');
  const clearStats = document.getElementById('clear-stats');
  const gameoverStats = document.getElementById('gameover-stats');
  const victoryStats = document.getElementById('victory-stats');

  // =========================================================================
  // 2. 5 PLAYABLE LEVELS CONFIGURATION
  // =========================================================================
  const LEVELS = [
    { id: 1, name: 'Basic Valve Training', targetSterile: 100, safeMin: 35, safeMax: 85, waterRiseInterval: 25, rainCount: 50, windX: 0, puddles: 1, lightningRate: 0, spawnInterval: 2.2, maxEnemies: 5, enemyTypes: ['spore'] },
    { id: 2, name: 'Pressure Management', targetSterile: 140, safeMin: 50, safeMax: 72, waterRiseInterval: 12, rainCount: 130, windX: -25, puddles: 5, lightningRate: 0, spawnInterval: 1.4, maxEnemies: 10, enemyTypes: ['spore', 'mold'] },
    { id: 3, name: 'Rising Monsoon Water', targetSterile: 180, safeMin: 50, safeMax: 82, waterRiseInterval: 10, rainCount: 190, windX: -95, puddles: 5, lightningRate: 0, spawnInterval: 1.2, maxEnemies: 12, enemyTypes: ['spore', 'mold', 'slime'] },
    { id: 4, name: 'Multi-Node Challenge', targetSterile: 220, safeMin: 52, safeMax: 78, waterRiseInterval: 10, rainCount: 240, windX: 75, puddles: 6, lightningRate: 4.5, spawnInterval: 1.05, maxEnemies: 14, enemyTypes: ['mold', 'slime', 'acid'] },
    { id: 5, name: 'Eye of the Monsoon', targetSterile: 260, safeMin: 55, safeMax: 75, waterRiseInterval: 10, rainCount: 300, windX: -115, puddles: 7, lightningRate: 3.2, spawnInterval: 1.1, maxEnemies: 15, enemyTypes: ['spore', 'mold', 'slime', 'acid'], hasBoss: true }
  ];

  // Separate level-specific valve sequence configuration objects
  const LEVEL_CYCLE_CONFIGS = {
    1: {
      showHint: true,
      targetCycles: 2,
      sequence: [
        { valveId: 'AC-1-INLET', action: 'OPEN' },
        { valveId: 'VALVE-A', action: 'OPEN' },
        { valveId: 'AC-1-OUTLET', action: 'OPEN' }
      ]
    },
    2: {
      showHint: false,
      targetCycles: 2,
      sequence: [
        { valveId: 'AC-1-INLET', action: 'OPEN' },
        { valveId: 'VALVE-A', action: 'OPEN' },
        { valveId: 'CORE-LEVER', action: 'OPEN' },
        { valveId: 'AC-1-OUTLET', action: 'OPEN' }
      ]
    },
    3: {
      showHint: false,
      targetCycles: 3,
      sequence: [
        { valveId: 'AC-1-INLET', action: 'OPEN' },
        { valveId: 'AC-2-INLET', action: 'OPEN' },
        { valveId: 'VALVE-B', action: 'OPEN' },
        { valveId: 'AC-1-OUTLET', action: 'OPEN' }
      ]
    },
    4: {
      showHint: false,
      targetCycles: 3,
      sequence: [
        { valveId: 'AC-1-INLET', action: 'OPEN' },
        { valveId: 'VALVE-A', action: 'OPEN' },
        { valveId: 'AC-2-INLET', action: 'OPEN' },
        { valveId: 'AC-2-OUTLET', action: 'OPEN' }
      ]
    },
    5: {
      showHint: false,
      targetCycles: 4,
      sequence: [
        { valveId: 'AC-1-INLET', action: 'OPEN' },
        { valveId: 'AC-2-INLET', action: 'OPEN' },
        { valveId: 'AC-3-INLET', action: 'OPEN' },
        { valveId: 'CORE-LEVER', action: 'OPEN' },
        { valveId: 'AC-3-OUTLET', action: 'OPEN' }
      ]
    }
  };

  let cycleState = {
    currentStep: 0,
    requiredValve: '',
    correctOps: 0,
    incorrectOps: 0,
    completedCycles: 0,
    feedbackText: '',
    feedbackColor: '#00f5d4',
    feedbackTimer: 0
  };

  // =========================================================================
  // 3. CENTRALIZED STATE & ENTITY CONTAINERS
  // =========================================================================
  const STORAGE_KEY = 'monsoon_autoclave_unlocked';
  let maxUnlockedLevel = 1;

  function loadProgress() {
    try {
      const saved = parseInt(localStorage.getItem(STORAGE_KEY), 10);
      if (!isNaN(saved) && saved >= 1 && saved <= LEVELS.length) {
        maxUnlockedLevel = saved;
      }
    } catch (_) {}
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, String(maxUnlockedLevel));
    } catch (_) {}
  }

  loadProgress();

  let currentState = GAME_STATES.OPENING;
  let hasSeenRules = false;
  let currentLevelIdx = 0;
  let score = 0;
  let sterileProgress = 0;
  let spawnTimer = 0;
  let lightningTimer = 0;
  let cellTimer = 0;
  let screenFlash = 0;
  let bossSpawned = false;
  let lastTime = 0;
  let waterLevel = 0;
  let waterCountdown = 15;
  const FLOODING_THRESHOLD = 220;

  const keys = {};
  const mouse = { x: W / 2, y: H / 2, down: false };

  let player = {};
  let projectiles = [];
  let enemies = [];
  let particles = [];
  let puddles = [];
  let lightnings = [];
  let pickups = [];
  let rain = [];
  let floatingTexts = [];

  // Procedural Web Audio
  let audioCtx = null;
  let muted = false;

  function initAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone(freq, type, duration, vol = 0.08, slideTo = null) {
    if (muted || !audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + duration);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  // =========================================================================
  // 4. STATE TRANSITION MANAGER (Enforces single active state)
  // =========================================================================
  function setState(newState) {
    if (!Object.values(GAME_STATES).includes(newState)) return;
    if (newState === GAME_STATES.LEVEL_SELECT && !hasSeenRules) {
      newState = GAME_STATES.RULES;
    }
    if (newState === GAME_STATES.RULES) {
      hasSeenRules = true;
    }
    if (newState === GAME_STATES.LEVEL_SELECT) {
      renderLevelCards();
    }
    currentState = newState;

    // Hide all modal screens, then show only the active state's screen (if any)
    Object.values(SCREENS).forEach(el => el.classList.add('hidden'));
    if (SCREENS[newState]) {
      SCREENS[newState].classList.remove('hidden');
    }

    // HUD is visible during gameplay and pause
    const showHud = newState === GAME_STATES.GAMEPLAY || newState === GAME_STATES.PAUSED;
    hud.classList.toggle('hidden', !showHud);

    // Clear held inputs on state change
    if (newState !== GAME_STATES.GAMEPLAY) {
      mouse.down = false;
      Object.keys(keys).forEach(k => { keys[k] = false; });
    }
  }

  // Obstacles (Walls & Industrial Machinery) + Interactive Control Stations
  const OBSTACLES = [
    { x: 0, y: H - 110, w: 190, h: 110 },       // Left machinery block
    { x: W - 210, y: H - 130, w: 210, h: 130 }, // Right machinery block
    { x: 28, y: H - 175, w: 84, h: 95 }         // Left boiler tank
  ];

  const CONTROL_STATIONS = [
    { id: 'VALVE-A', x: 220, y: 225, label: 'VALVE A', color: '#00f5d4', open: false, angle: 0, enabled: true, cooldown: 0 },
    { id: 'VALVE-B', x: W - 220, y: 225, label: 'VALVE B', color: '#00f5d4', open: false, angle: 0, enabled: true, cooldown: 0 },
    { id: 'CORE-LEVER', x: W / 2, y: 430, label: 'CORE LEVER', color: '#fcbf49', open: false, angle: 0, enabled: true, cooldown: 0 }
  ];
  const INTERACT_RANGE = 58;

  const TRAY_STATUS = Object.freeze({
    WAITING: 'waiting',
    STERILIZING: 'sterilizing',
    STERILIZED: 'successfully sterilized',
    FAILED: 'failed'
  });

  let autoclaveNodes = [];

  function createAutoclaveNode(id, x, y, trayCount = 2, safeMin = 45, safeMax = 80, requiredTime = 6) {
    const trays = [];
    for (let i = 0; i < trayCount; i++) {
      trays.push({ id: i + 1, status: TRAY_STATUS.WAITING, elapsedTime: 0, requiredTime, progress: 0 });
    }
    return {
      id,
      x,
      y,
      w: 120,
      h: 82,
      pressure: 30,
      safeMin,
      safeMax,
      excessiveMax: 95,
      inletOpen: false,
      outletOpen: false,
      chamberStatus: 'IDLE',
      trays,
      inletPos: { id: `${id}-INLET`, x: x - 42, y: y + 52, label: `${id} INLET`, angle: 0, enabled: true },
      outletPos: { id: `${id}-OUTLET`, x: x + 42, y: y + 52, label: `${id} OUTLET`, angle: 0, enabled: true }
    };
  }

  // =========================================================================
  // 5. REUSABLE LEVEL LOADING & RESETTING FUNCTIONS
  // =========================================================================
  function resetPlayer() {
    player = {
      x: W / 2, y: 240, r: 16, speed: 230,
      hp: 100, maxHp: 100, pressure: 100, maxPressure: 100,
      fireCooldown: 0, pulseCooldown: 0, invuln: 0,
      angle: 0, facingX: 1, walkPhase: 0, isMoving: false
    };
    CONTROL_STATIONS.forEach(st => { st.cooldown = 0; });
  }

  function loadLevel(levelIdx) {
    if (levelIdx + 1 > maxUnlockedLevel) return false;
    currentLevelIdx = Math.max(0, Math.min(LEVELS.length - 1, levelIdx));
    const lvl = LEVELS[currentLevelIdx];

    resetPlayer();
    projectiles = [];
    enemies = [];
    particles = [];
    puddles = [];
    lightnings = [];
    pickups = [];
    floatingTexts = [];
    sterileProgress = 0;
    spawnTimer = 0.5;
    lightningTimer = lvl.lightningRate || 5;
    cellTimer = 6;
    screenFlash = 0;
    bossSpawned = false;
    waterLevel = 0;
    waterCountdown = lvl.waterRiseInterval;
    CONTROL_STATIONS.forEach(st => { st.enabled = true; st.open = false; st.angle = 0; });

    for (let i = 0; i < lvl.puddles; i++) {
      let px, py;
      do {
        px = 90 + Math.random() * (W - 180);
        py = 100 + Math.random() * (H - 180);
      } while (Math.hypot(px - W / 2, py - H / 2) < 110);
      puddles.push({ x: px, y: py, rx: 38 + Math.random() * 26, ry: 24 + Math.random() * 16 });
    }

    rain = [];
    for (let i = 0; i < lvl.rainCount; i++) {
      rain.push({ x: Math.random() * W, y: Math.random() * H, len: 10 + Math.random() * 12, speed: 420 + Math.random() * 220 });
    }

    // Spawn reusable autoclave machinery nodes per level
    autoclaveNodes = [];
    if (lvl.id === 1) {
      autoclaveNodes.push(createAutoclaveNode('AC-1', W / 2, 225, 1, lvl.safeMin, lvl.safeMax, 5));
    } else if (lvl.id === 2) {
      autoclaveNodes.push(createAutoclaveNode('AC-1', W / 2, 225, 2, lvl.safeMin, lvl.safeMax));
    } else if (lvl.id <= 4) {
      autoclaveNodes.push(createAutoclaveNode('AC-1', 310, 225, 2, lvl.safeMin, lvl.safeMax));
      autoclaveNodes.push(createAutoclaveNode('AC-2', W - 310, 225, 2, lvl.safeMin, lvl.safeMax));
    } else {
      autoclaveNodes.push(createAutoclaveNode('AC-1', 260, 225, 2, lvl.safeMin, lvl.safeMax));
      autoclaveNodes.push(createAutoclaveNode('AC-2', W / 2, 225, 2, lvl.safeMin, lvl.safeMax));
      autoclaveNodes.push(createAutoclaveNode('AC-3', W - 260, 225, 2, lvl.safeMin, lvl.safeMax));
    }

    // Initialize cycle-driven state for this level
    const cfg = LEVEL_CYCLE_CONFIGS[lvl.id];
    cycleState = {
      currentStep: 0,
      requiredValve: cfg.sequence[0].valveId,
      correctOps: 0,
      incorrectOps: 0,
      completedCycles: 0,
      feedbackText: '',
      feedbackColor: '#00f5d4',
      feedbackTimer: 0
    };

    updateHUD();
  }

  function resetLevel() {
    loadLevel(currentLevelIdx);
    setState(GAME_STATES.GAMEPLAY);
  }

  function startNewMission(levelIdx = 0) {
    if (levelIdx + 1 > maxUnlockedLevel) return;
    initAudio();
    score = 0;
    loadLevel(levelIdx);
    setState(GAME_STATES.GAMEPLAY);
  }

  function updateHUD() {
    const lvl = LEVELS[currentLevelIdx];
    levelDisplay.textContent = `LEVEL ${lvl.id} / ${LEVELS.length}`;
    levelNameEl.textContent = lvl.name;
    hpBar.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
    pressureBar.style.width = `${Math.max(0, (player.pressure / player.maxPressure) * 100)}%`;
    // Check tray completion for overall level progress
    let totalTrays = 0;
    let completedTrays = 0;
    let activeTrayLabel = 'NONE';
    let activeTrayPct = 0;
    for (const node of autoclaveNodes) {
      for (const tr of node.trays) {
        totalTrays += 1;
        if (tr.status === TRAY_STATUS.STERILIZED) completedTrays += 1;
        else if (tr.status === TRAY_STATUS.STERILIZING && activeTrayLabel === 'NONE') {
          activeTrayLabel = `${node.id} T${tr.id}`;
          activeTrayPct = Math.floor(tr.progress);
        }
      }
    }
    const overallPct = totalTrays > 0 ? Math.floor((completedTrays / totalTrays) * 100) : 0;
    sterileBar.style.width = `${overallPct}%`;
    sterilePct.textContent = `${overallPct}% (${completedTrays}/${totalTrays})`;
    scoreDisplay.textContent = score;
  }

  // =========================================================================
  // 6. GAMEPLAY LOGIC (Separated from Rendering)
  // =========================================================================
  function spawnEnemy(forcedType = null) {
    const lvl = LEVELS[currentLevelIdx];
    const type = forcedType || lvl.enemyTypes[Math.floor(Math.random() * lvl.enemyTypes.length)];
    const side = Math.floor(Math.random() * 4);
    let x, y;
    if (side === 0) { x = Math.random() * W; y = -25; }
    else if (side === 1) { x = W + 25; y = Math.random() * H; }
    else if (side === 2) { x = Math.random() * W; y = H + 25; }
    else { x = -25; y = Math.random() * H; }

    const configs = {
      spore: { r: 14, hp: 22, speed: 78, color: '#80ed99', value: 10, dmg: 10 },
      mold:  { r: 20, hp: 45, speed: 55, color: '#c77dff', value: 16, dmg: 15 },
      slime: { r: 15, hp: 30, speed: 120, color: '#ff9f1c', value: 14, dmg: 12 },
      acid:  { r: 17, hp: 38, speed: 92, color: '#e63946', value: 20, dmg: 18 },
      boss:  { r: 42, hp: 360, speed: 52, color: '#ff006e', value: 80, dmg: 28 }
    };
    const c = configs[type];
    enemies.push({ type, x, y, r: c.r, hp: c.hp, maxHp: c.hp, speed: c.speed, color: c.color, value: c.value, dmg: c.dmg, wobble: Math.random() * Math.PI * 2 });
  }

  function addParticles(x, y, color, count = 8, speed = 110) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * speed;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35 + Math.random() * 0.35, maxLife: 0.7, r: 2 + Math.random() * 4, color });
    }
  }

  function addFloatingText(x, y, text, color = '#00f5d4') {
    floatingTexts.push({ x, y, text, color, life: 0.85 });
  }

  function fireSteamJet() {
    if (player.fireCooldown > 0 || player.pressure < 3) return;
    player.fireCooldown = 0.09;
    player.pressure = Math.max(0, player.pressure - 2.6);
    const angle = player.angle + (Math.random() - 0.5) * 0.14;
    projectiles.push({
      x: player.x + Math.cos(player.angle) * 20,
      y: player.y + Math.sin(player.angle) * 20,
      vx: Math.cos(angle) * 460,
      vy: Math.sin(angle) * 460,
      r: 7, life: 0.75, dmg: 14
    });
    playTone(520 + Math.random() * 140, 'triangle', 0.06, 0.04, 240);
  }

  function processCycleStep(valveId, isOpen) {
    const lvl = LEVELS[currentLevelIdx];
    const cfg = LEVEL_CYCLE_CONFIGS[lvl.id];
    const expected = cfg.sequence[cycleState.currentStep];
    const action = isOpen ? 'OPEN' : 'CLOSE';

    if (valveId === expected.valveId && action === expected.action) {
      cycleState.correctOps += 1;
      cycleState.currentStep += 1;
      if (cycleState.currentStep >= cfg.sequence.length) {
        cycleState.completedCycles += 1;
        cycleState.currentStep = 0;
        sterileProgress += 30;
        score += 250;
        cycleState.feedbackText = `CYCLE ${cycleState.completedCycles} COMPLETE! +250`;
        cycleState.feedbackColor = '#06d6a0';
        playTone(620, 'sine', 0.2, 0.09, 880);
      } else {
        cycleState.feedbackText = `STEP OK: ${action} ${valveId}`;
        cycleState.feedbackColor = '#00f5d4';
      }
    } else {
      cycleState.incorrectOps += 1;
      cycleState.currentStep = 0;
      cycleState.feedbackText = `CYCLE INTERRUPTED! Expected ${expected.action} ${expected.valveId}`;
      cycleState.feedbackColor = '#ff4d6d';
      playTone(150, 'sawtooth', 0.25, 0.1, 90);
    }
    cycleState.requiredValve = cfg.sequence[cycleState.currentStep].valveId;
    cycleState.feedbackTimer = 2.4;
  }

  function toggleControlAt(targetX, targetY, range) {
    for (const node of autoclaveNodes) {
      if (node.inletPos.enabled && Math.hypot(targetX - node.inletPos.x, targetY - node.inletPos.y) <= range) {
        node.inletOpen = !node.inletOpen;
        processCycleStep(node.inletPos.id, node.inletOpen);
        addFloatingText(node.inletPos.x, node.inletPos.y - 20, `${node.inletPos.id}: ${node.inletOpen ? 'OPEN' : 'CLOSED'}`, '#00f5d4');
        playTone(460, 'triangle', 0.12, 0.08, 620);
        return true;
      }
      if (node.outletPos.enabled && Math.hypot(targetX - node.outletPos.x, targetY - node.outletPos.y) <= range) {
        node.outletOpen = !node.outletOpen;
        processCycleStep(node.outletPos.id, node.outletOpen);
        addFloatingText(node.outletPos.x, node.outletPos.y - 20, `${node.outletPos.id}: ${node.outletOpen ? 'OPEN' : 'CLOSED'}`, '#fcbf49');
        playTone(340, 'triangle', 0.12, 0.08, 220);
        return true;
      }
    }

    for (const st of CONTROL_STATIONS) {
      if (Math.hypot(targetX - st.x, targetY - st.y) <= range) {
        if (!st.enabled) {
          addFloatingText(st.x, st.y - 24, `${st.label} DISABLED`, '#ff4d6d');
          return true;
        }
        st.open = !st.open;
        processCycleStep(st.id, st.open);
        if (st.open) {
          sterileProgress += 12;
          score += 100;
          player.pressure = Math.min(player.maxPressure, player.pressure + 20);
        }
        addParticles(st.x, st.y, st.color, 14, 140);
        addFloatingText(st.x, st.y - 28, `${st.label} ${st.open ? 'OPEN' : 'CLOSED'}`, st.color);
        playTone(st.open ? 480 : 320, 'triangle', 0.14, 0.09, st.open ? 660 : 220);
        return true;
      }
    }
    return false;
  }

  function interactWithNearbyControl() {
    return toggleControlAt(player.x, player.y, INTERACT_RANGE);
  }

  function resolveObstacleCollision(entity) {
    for (const ob of OBSTACLES) {
      const closestX = Math.max(ob.x, Math.min(entity.x, ob.x + ob.w));
      const closestY = Math.max(ob.y, Math.min(entity.y, ob.y + ob.h));
      const dx = entity.x - closestX;
      const dy = entity.y - closestY;
      const dist = Math.hypot(dx, dy);
      if (dist < entity.r && dist > 0.0001) {
        const overlap = entity.r - dist;
        entity.x += (dx / dist) * overlap;
        entity.y += (dy / dist) * overlap;
      }
    }
  }

  function triggerAutoclavePulse() {
    if (player.pulseCooldown > 0 || player.pressure < 30) return;
    player.pressure -= 30;
    player.pulseCooldown = 2.2;
    addParticles(player.x, player.y, '#00f5d4', 28, 240);
    playTone(220, 'sawtooth', 0.25, 0.1, 80);

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (Math.hypot(e.x - player.x, e.y - player.y) <= 155 + e.r) {
        e.hp -= 55;
        addParticles(e.x, e.y, e.color, 10, 140);
        if (e.hp <= 0) handleEnemyKilled(i);
      }
    }
  }

  function handleEnemyKilled(index) {
    const e = enemies[index];
    score += e.value * 10;
    sterileProgress += e.value;
    addParticles(e.x, e.y, e.color, 14, 150);
    addFloatingText(e.x, e.y - 10, `+${e.value * 10}`, '#ffd166');
    playTone(320, 'sine', 0.12, 0.07, 640);

    if (e.type === 'mold') {
      for (let k = 0; k < 2; k++) {
        enemies.push({ type: 'spore', x: e.x + (k === 0 ? -12 : 12), y: e.y, r: 11, hp: 15, maxHp: 15, speed: 95, color: '#80ed99', value: 6, dmg: 8, wobble: Math.random() * 6 });
      }
    }
    if (Math.random() < 0.28) {
      pickups.push({ x: e.x, y: e.y, type: Math.random() < 0.7 ? 'pressure' : 'repair', r: 10, life: 10 });
    }
    enemies.splice(index, 1);
  }

  function update(dt) {
    if (currentState !== GAME_STATES.GAMEPLAY) return;
    const lvl = LEVELS[currentLevelIdx];

    let mx = 0, my = 0;
    if (keys['KeyW'] || keys['ArrowUp']) my -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) my += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      mx /= len; my /= len;
    }

    const inPuddle = puddles.some(p => {
      const dx = (player.x - p.x) / p.rx;
      const dy = (player.y - p.y) / p.ry;
      return dx * dx + dy * dy <= 1;
    });

    player.isMoving = mx !== 0 || my !== 0;
    if (player.isMoving) {
      player.walkPhase += dt * 12;
      if (mx !== 0) player.facingX = mx > 0 ? 1 : -1;
    }

    const moveSpeed = inPuddle ? player.speed * 0.55 : player.speed;
    player.x += (mx * moveSpeed + lvl.windX * 0.35) * dt;
    player.y += my * moveSpeed * dt;
    resolveObstacleCollision(player);
    player.x = Math.max(player.r, Math.min(W - player.r, player.x));
    player.y = Math.max(player.r, Math.min(H - 36 - player.r, player.y));
    player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

    for (const st of CONTROL_STATIONS) {
      const targetAngle = st.open ? Math.PI / 2 : 0;
      st.angle += (targetAngle - st.angle) * Math.min(1, dt * 10);
      if (st.open && st.enabled && Math.random() < 0.25) {
        particles.push({ x: st.x, y: st.y - 10, vx: (Math.random() - 0.5) * 20, vy: -45 - Math.random() * 25, life: 0.45, maxLife: 0.45, r: 3, color: '#caf0f8' });
      }
    }

    // Update reusable autoclave nodes
    for (const node of autoclaveNodes) {
      node.inletPos.angle += ((node.inletOpen ? Math.PI / 2 : 0) - node.inletPos.angle) * Math.min(1, dt * 10);
      node.outletPos.angle += ((node.outletOpen ? Math.PI / 2 : 0) - node.outletPos.angle) * Math.min(1, dt * 10);
      if (node.inletOpen && Math.random() < 0.25) {
        particles.push({ x: node.inletPos.x, y: node.inletPos.y - 8, vx: 0, vy: -40, life: 0.35, maxLife: 0.35, r: 3, color: '#00f5d4' });
      }
      if (node.outletOpen && Math.random() < 0.25) {
        particles.push({ x: node.outletPos.x, y: node.outletPos.y - 8, vx: 0, vy: -40, life: 0.35, maxLife: 0.35, r: 3, color: '#fcbf49' });
      }
      if (node.inletOpen) node.pressure = Math.min(100, node.pressure + 16 * dt);
      if (node.outletOpen) node.pressure = Math.max(0, node.pressure - 22 * dt);
      if (!node.inletOpen && !node.outletOpen) node.pressure = Math.max(0, node.pressure - 2 * dt);

      const inSafeBand = node.pressure >= node.safeMin && node.pressure <= node.safeMax;
      if (node.pressure >= node.excessiveMax) {
        node.chamberStatus = 'OVERPRESSURE';
        node.trays.forEach(tr => {
          if (tr.status === TRAY_STATUS.WAITING || tr.status === TRAY_STATUS.STERILIZING) {
            tr.status = TRAY_STATUS.FAILED;
            tr.elapsedTime = 0;
            tr.progress = 0;
          }
        });
      } else if (inSafeBand && (cycleState.currentStep > 0 || cycleState.completedCycles > 0)) {
        node.chamberStatus = 'ACTIVE';
        node.trays.forEach(tr => {
          if (tr.status === TRAY_STATUS.WAITING) tr.status = TRAY_STATUS.STERILIZING;
          if (tr.status === TRAY_STATUS.STERILIZING) {
            tr.elapsedTime = Math.min(tr.requiredTime, tr.elapsedTime + dt);
            tr.progress = (tr.elapsedTime / tr.requiredTime) * 100;
            if (tr.elapsedTime >= tr.requiredTime) {
              tr.status = TRAY_STATUS.STERILIZED;
              sterileProgress += 25;
              score += 200;
              addFloatingText(node.x, node.y - 48, `${node.id} T${tr.id} STERILIZED!`, '#06d6a0');
            }
          }
        });
      } else {
        // Pause sterilization when pressure or cycle conditions are not met
        node.chamberStatus = node.trays.every(t => t.status === TRAY_STATUS.STERILIZED) ? 'COMPLETE' : 'IDLE';
      }
    }

    player.pressure = Math.min(player.maxPressure, player.pressure + (inPuddle ? 7 : 13) * dt);
    if (player.fireCooldown > 0) player.fireCooldown -= dt;
    if (player.pulseCooldown > 0) player.pulseCooldown -= dt;
    if (player.invuln > 0) player.invuln -= dt;

    if (mouse.down || keys['Space']) fireSteamJet();

    spawnTimer -= dt;
    if (spawnTimer <= 0 && enemies.length < lvl.maxEnemies) {
      spawnEnemy();
      spawnTimer = lvl.spawnInterval;
    }

    if (lvl.hasBoss && !bossSpawned && sterileProgress >= lvl.targetSterile * 0.55) {
      bossSpawned = true;
      spawnEnemy('boss');
      addFloatingText(W / 2, 90, 'MEGA-PATHOGEN DETECTED!', '#ff006e');
    }

    cellTimer -= dt;
    if (cellTimer <= 0) {
      cellTimer = 7.5;
      pickups.push({ x: 70 + Math.random() * (W - 140), y: 80 + Math.random() * (H - 140), type: 'pressure', r: 10, life: 12 });
    }

    if (lvl.lightningRate > 0) {
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        lightningTimer = lvl.lightningRate * (0.7 + Math.random() * 0.6);
        lightnings.push({ x: 60 + Math.random() * (W - 120), y: 80 + Math.random() * (H - 140), r: 58, timer: 1.1, struck: false });
      }
    }

    for (let i = lightnings.length - 1; i >= 0; i--) {
      const l = lightnings[i];
      l.timer -= dt;
      if (!l.struck && l.timer <= 0) {
        l.struck = true;
        screenFlash = 0.25;
        playTone(90, 'sawtooth', 0.35, 0.14, 40);
        addParticles(l.x, l.y, '#caf0f8', 18, 200);
        if (Math.hypot(player.x - l.x, player.y - l.y) <= l.r + player.r && player.invuln <= 0) {
          player.hp -= 22;
          player.invuln = 0.7;
          addFloatingText(player.x, player.y - 20, '-22 LIGHTNING', '#ff4d6d');
        }
      }
      if (l.timer <= -0.25) lightnings.splice(i, 1);
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.x += (p.vx + lvl.windX * 0.8) * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0 || p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) {
        projectiles.splice(i, 1);
        continue;
      }
      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        if (Math.hypot(p.x - e.x, p.y - e.y) <= p.r + e.r) {
          e.hp -= p.dmg;
          addParticles(p.x, p.y, '#caf0f8', 4, 70);
          projectiles.splice(i, 1);
          if (e.hp <= 0) handleEnemyKilled(j);
          break;
        }
      }
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.wobble += dt * 4;
      const angle = Math.atan2(player.y - e.y, player.x - e.x);
      e.x += (Math.cos(angle) * e.speed + Math.sin(e.wobble) * 14) * dt;
      e.y += (Math.sin(angle) * e.speed + Math.cos(e.wobble) * 14) * dt;
      if (Math.hypot(e.x - player.x, e.y - player.y) <= e.r + player.r && player.invuln <= 0) {
        player.hp -= e.dmg;
        player.invuln = 0.65;
        addParticles(player.x, player.y, '#ff4d6d', 10, 130);
        addFloatingText(player.x, player.y - 18, `-${e.dmg}`, '#ff4d6d');
        playTone(130, 'square', 0.16, 0.09, 65);
      }
    }

    for (let i = pickups.length - 1; i >= 0; i--) {
      const pk = pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) { pickups.splice(i, 1); continue; }
      if (Math.hypot(pk.x - player.x, pk.y - player.y) <= pk.r + player.r) {
        if (pk.type === 'pressure') {
          player.pressure = Math.min(player.maxPressure, player.pressure + 35);
          addFloatingText(pk.x, pk.y, '+35 PRESSURE', '#fcbf49');
        } else {
          player.hp = Math.min(player.maxHp, player.hp + 25);
          addFloatingText(pk.x, pk.y, '+25 INTEGRITY', '#06d6a0');
        }
        playTone(580, 'sine', 0.1, 0.06, 880);
        pickups.splice(i, 1);
      }
    }

    for (const r of rain) {
      r.x += lvl.windX * 1.4 * dt;
      r.y += r.speed * dt;
      if (r.y > H) { r.y = -r.len; r.x = Math.random() * W; }
      if (r.x < 0) r.x += W;
      if (r.x > W) r.x -= W;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    if (screenFlash > 0) screenFlash -= dt;
    if (cycleState.feedbackTimer > 0) cycleState.feedbackTimer -= dt;
    updateHUD();

    // State transitions
    // Level completes ONLY when every required tray is successfully sterilized
    const allTraysSterilized = autoclaveNodes.length > 0 && autoclaveNodes.every(n => n.trays.every(t => t.status === TRAY_STATUS.STERILIZED));
    if (player.hp <= 0) {
      gameoverStats.textContent = `Level ${lvl.id} (${lvl.name}) — Final Score: ${score}`;
      setState(GAME_STATES.GAME_OVER);
    } else if (allTraysSterilized) {
      // Unlock only the next level
      if (lvl.id + 1 > maxUnlockedLevel && lvl.id + 1 <= LEVELS.length) {
        maxUnlockedLevel = lvl.id + 1;
        saveProgress();
      }
      if (currentLevelIdx === LEVELS.length - 1) {
        victoryStats.textContent = `All 5 sectors sterilized! Final Score: ${score}`;
        setState(GAME_STATES.FINAL_VICTORY);
      } else {
        clearTitle.textContent = `LEVEL ${lvl.id} STERILIZED`;
        clearStats.textContent = `${lvl.name} cleared! Current Score: ${score}`;
        setState(GAME_STATES.LEVEL_COMPLETED);
      }
    }
  }

  // =========================================================================
  // 7. REUSABLE 2D CANVAS ENVIRONMENT & RENDERING FUNCTIONS
  // =========================================================================
  function drawRainySky(t) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#07131f');
    sky.addColorStop(0.55, '#0f293d');
    sky.addColorStop(1, '#133b42');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Drifting storm clouds
    ctx.fillStyle = 'rgba(18, 42, 62, 0.55)';
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 230 + t * 14) % (W + 180)) - 90;
      const cy = 58 + (i % 2) * 24;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 95, 28, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHillsidePaddyTerraces(t) {
    const terraceColors = ['#0c2b2e', '#103a38', '#154a42', '#1b5b49'];
    for (let i = 0; i < 4; i++) {
      const baseY = 235 + i * 52;
      ctx.fillStyle = terraceColors[i];
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 40) {
        const wave = Math.sin(x * 0.008 + i * 1.4) * 16 + Math.cos(x * 0.015 - i) * 7;
        ctx.lineTo(x, baseY + wave);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = `rgba(144, 224, 239, ${0.14 + 0.06 * Math.sin(t * 2 + i)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 40) {
        const wave = Math.sin(x * 0.008 + i * 1.4) * 16 + Math.cos(x * 0.015 - i) * 7;
        if (x === 0) ctx.moveTo(x, baseY + wave + 4);
        else ctx.lineTo(x, baseY + wave + 4);
      }
      ctx.stroke();
    }
  }

  function drawStoneWallsAndChannels(t) {
    // Retaining stone wall along mid-ground
    ctx.fillStyle = '#1b2836';
    ctx.fillRect(0, 400, W, 28);
    ctx.strokeStyle = '#2d4256';
    ctx.lineWidth = 1.5;
    for (let x = 0; x < W; x += 36) {
      ctx.strokeRect(x, 400, 36, 14);
      ctx.strokeRect(x - 18, 414, 36, 14);
    }

    // Monsoon water channel at bottom
    ctx.fillStyle = 'rgba(0, 119, 182, 0.38)';
    ctx.fillRect(0, H - 36, W, 36);
    ctx.strokeStyle = 'rgba(144, 224, 239, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x < W; x += 48) {
      const offset = (t * 60 + x) % W;
      ctx.moveTo(offset, H - 20);
      ctx.lineTo(offset + 22, H - 20);
    }
    ctx.stroke();
  }

  function drawSteamPipesAndMachinery(t) {
    // Decorative background industrial machinery (muted slate so controls pop)
    ctx.fillStyle = '#09141c';
    ctx.fillRect(0, H - 110, 190, 110);
    ctx.fillRect(W - 210, H - 130, 210, 130);

    ctx.fillStyle = '#122634';
    ctx.fillRect(28, H - 175, 84, 95);
    ctx.strokeStyle = '#234763';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, H - 175, 84, 95);

    // Overhead & side steam pipes
    ctx.strokeStyle = '#2c4f66';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(70, H - 175); ctx.lineTo(70, H - 245); ctx.lineTo(175, H - 245);
    ctx.moveTo(W - 90, H - 130); ctx.lineTo(W - 90, H - 220); ctx.lineTo(W - 190, H - 220);
    ctx.stroke();

    // Animated steam puffs
    for (let i = 0; i < 6; i++) {
      const phase = (t * 0.6 + i * 0.35) % 1;
      const sx = 175 + phase * 35 + Math.sin(t * 3 + i) * 6;
      const sy = H - 245 - phase * 70;
      ctx.fillStyle = `rgba(202, 240, 248, ${(1 - phase) * 0.24})`;
      ctx.beginPath(); ctx.arc(sx, sy, 8 + phase * 18, 0, Math.PI * 2); ctx.fill();

      const rx = W - 190 - phase * 30;
      const ry = H - 220 - phase * 65;
      ctx.beginPath(); ctx.arc(rx, ry, 7 + phase * 15, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawAutoclaveNode(node, t) {
    const left = node.x - node.w / 2;
    const top = node.y - node.h / 2;

    // Steam Inlet & Outlet pipes
    ctx.strokeStyle = node.inletOpen ? '#00f5d4' : '#335c75';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(node.inletPos.x, node.inletPos.y);
    ctx.lineTo(node.inletPos.x, top + node.h);
    ctx.stroke();

    ctx.strokeStyle = node.outletOpen ? '#fcbf49' : '#335c75';
    ctx.beginPath();
    ctx.moveTo(node.outletPos.x, node.outletPos.y);
    ctx.lineTo(node.outletPos.x, top + node.h);
    ctx.stroke();

    // Sterilization Chamber
    ctx.fillStyle = '#132a3e';
    ctx.fillRect(left, top, node.w, node.h);
    ctx.strokeStyle = node.chamberStatus === 'OVERPRESSURE' ? '#ff4d6d' : '#48cae4';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(left, top, node.w, node.h);

    // Chamber Status Indicator LED
    const ledColor = node.chamberStatus === 'ACTIVE' ? '#06d6a0' : node.chamberStatus === 'OVERPRESSURE' ? '#ff4d6d' : node.chamberStatus === 'COMPLETE' ? '#00f5d4' : '#fcbf49';
    ctx.fillStyle = ledColor;
    ctx.beginPath();
    ctx.arc(left + 12, top + 12, 5, 0, Math.PI * 2);
    ctx.fill();

    // Pressure Gauge (top-right of chamber): Blue = low, Green = safe, Red = dangerous
    const gx = left + node.w - 20;
    const gy = top + 18;
    const gaugeColor = node.pressure < node.safeMin ? '#38bdf8' : node.pressure <= node.safeMax ? '#06d6a0' : '#ff4d6d';
    ctx.fillStyle = '#07131e';
    ctx.beginPath(); ctx.arc(gx, gy, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = gaugeColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(gx, gy, 11, 0, Math.PI * 2); ctx.stroke();
    const needleAngle = -Math.PI * 0.75 + (node.pressure / 100) * Math.PI * 1.5;
    ctx.strokeStyle = gaugeColor;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(needleAngle) * 10, gy + Math.sin(needleAngle) * 10); ctx.stroke();

    // Sealed Trays inside chamber
    const trayColors = {
      [TRAY_STATUS.WAITING]: '#6c8ba3',
      [TRAY_STATUS.STERILIZING]: '#fcbf49',
      [TRAY_STATUS.STERILIZED]: '#06d6a0',
      [TRAY_STATUS.FAILED]: '#ff4d6d'
    };
    node.trays.forEach((tr, idx) => {
      const ty = top + 30 + idx * 22;
      ctx.fillStyle = trayColors[tr.status];
      ctx.fillRect(left + 14, ty, node.w - 50, 14);
      ctx.fillStyle = '#07131e';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`T${tr.id}: ${tr.status.toUpperCase()}`, left + 18, ty + 10);
    });

    // Control Valves (Inlet & Outlet) with rotation animation & enabled state
    [
      { pos: node.inletPos, open: node.inletOpen, color: '#00f5d4', name: 'INLET' },
      { pos: node.outletPos, open: node.outletOpen, color: '#fcbf49', name: 'OUTLET' }
    ].forEach(v => {
      const inRange = Math.hypot(player.x - v.pos.x, player.y - v.pos.y) <= INTERACT_RANGE;
      ctx.save();
      ctx.translate(v.pos.x, v.pos.y);
      ctx.rotate(v.pos.angle);
      ctx.fillStyle = !v.pos.enabled ? '#2b3a47' : v.open ? v.color : '#1b384f';
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = inRange ? '#ffffff' : v.color;
      ctx.lineWidth = inRange ? 2.5 : 1.5;
      ctx.stroke();
      // Valve crossbar for visible rotation
      ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#caf0f8';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(v.name, v.pos.x, v.pos.y + 18);
      if (inRange) {
        ctx.fillStyle = '#ffd166';
        ctx.fillText(`[E] ${v.open ? 'CLOSE' : 'OPEN'}`, v.pos.x, v.pos.y + 29);
      }
    });
  }

  function drawPlatforms() {
    // Upper walkable platform
    ctx.fillStyle = 'rgba(20, 46, 68, 0.88)';
    ctx.fillRect(140, 170, W - 280, 130);
    ctx.strokeStyle = '#00b4d8';
    ctx.lineWidth = 2;
    ctx.strokeRect(140, 170, W - 280, 130);

    // Lower walkable platform
    ctx.fillStyle = 'rgba(18, 40, 60, 0.9)';
    ctx.fillRect(80, 340, W - 160, 180);
    ctx.strokeStyle = '#00b4d8';
    ctx.strokeRect(80, 340, W - 160, 180);

    // Connecting access ramps/walkways
    ctx.fillStyle = 'rgba(28, 62, 88, 0.95)';
    ctx.fillRect(210, 300, 70, 40);
    ctx.fillRect(W - 280, 300, 70, 40);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(210, 300, 70, 40);
    ctx.strokeRect(W - 280, 300, 70, 40);
  }

  function drawInteractiveControls(t) {
    for (const st of CONTROL_STATIONS) {
      const dist = Math.hypot(player.x - st.x, player.y - st.y);
      const inRange = dist <= INTERACT_RANGE;
      const pulse = 0.5 + 0.5 * Math.sin(t * 4);
      ctx.strokeStyle = !st.enabled ? '#4a6478' : st.color;
      ctx.lineWidth = inRange ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.arc(st.x, st.y, 18 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.rotate(st.angle);
      ctx.fillStyle = !st.enabled ? '#2b3a47' : st.open ? st.color : '#1b384f';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke();
      ctx.restore();

      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${st.label} (${st.open ? 'OPEN' : 'CLOSED'})`, st.x, st.y - 26);

      if (inRange) {
        ctx.fillStyle = '#ffd166';
        ctx.fillText(!st.enabled ? 'DISABLED' : `[E] / CLICK`, st.x, st.y + 32);
      }
    }
  }

  function drawOperator() {
    ctx.save();
    ctx.translate(player.x, player.y);
    if (player.invuln > 0 && Math.floor(player.invuln * 16) % 2 === 0) ctx.globalAlpha = 0.45;

    // Animated walking legs
    const legSwing = player.isMoving ? Math.sin(player.walkPhase) * 6 : 0;
    ctx.strokeStyle = '#90e0ef';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-5, 8); ctx.lineTo(-5 + legSwing, 17);
    ctx.moveTo(5, 8); ctx.lineTo(5 - legSwing, 17);
    ctx.stroke();

    // Operator suit body
    ctx.fillStyle = '#0077b6';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#caf0f8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Helmet visor facing direction
    ctx.fillStyle = '#00f5d4';
    ctx.beginPath();
    ctx.arc(player.facingX * 4, -3, 5, 0, Math.PI * 2);
    ctx.fill();

    // Aimed steam nozzle
    ctx.rotate(player.angle);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(10, -4, 12, 8);
    ctx.restore();
  }

  function renderOpeningBackground(t) {
    drawRainySky(t);
    drawHillsidePaddyTerraces(t);
    drawSteamPipesAndMachinery(t);

    // Animated diagonal monsoon rain
    ctx.strokeStyle = 'rgba(173, 232, 244, 0.35)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < 140; i++) {
      const rx = ((i * 73 + t * 180) % (W + 80)) - 40;
      const ry = ((i * 137 + t * 520) % (H + 40)) - 20;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 18);
    }
    ctx.stroke();
  }

  function render() {
    const t = performance.now() / 1000;
    if (currentState === GAME_STATES.OPENING || currentState === GAME_STATES.RULES || currentState === GAME_STATES.LEVEL_SELECT) {
      renderOpeningBackground(t);
      return;
    }

    drawRainySky(t);
    drawHillsidePaddyTerraces(t);
    drawStoneWallsAndChannels(t);
    drawSteamPipesAndMachinery(t);

    if (currentState !== GAME_STATES.GAMEPLAY && currentState !== GAME_STATES.PAUSED) return;

    drawPlatforms();
    if (autoclaveNodes.length >= 2) {
      ctx.strokeStyle = '#335c75';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(autoclaveNodes[0].x, autoclaveNodes[0].y);
      ctx.lineTo(autoclaveNodes[autoclaveNodes.length - 1].x, autoclaveNodes[autoclaveNodes.length - 1].y);
      ctx.stroke();
    }
    autoclaveNodes.forEach(node => drawAutoclaveNode(node, t));
    drawInteractiveControls(t);

    for (const p of puddles) {
      ctx.fillStyle = 'rgba(0, 119, 182, 0.28)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(72, 202, 228, 0.35)'; ctx.stroke();
    }

    for (const l of lightnings) {
      if (!l.struck) {
        ctx.strokeStyle = `rgba(255, 209, 102, ${0.4 + 0.5 * Math.sin(l.timer * 18)})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(202, 240, 248, 0.7)';
        ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.fill();
      }
    }

    for (const pk of pickups) {
      ctx.fillStyle = pk.type === 'pressure' ? '#fcbf49' : '#06d6a0';
      ctx.beginPath(); ctx.arc(pk.x, pk.y, pk.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#07131e';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pk.type === 'pressure' ? 'P' : '+', pk.x, pk.y);
    }

    for (const p of projectiles) {
      ctx.fillStyle = 'rgba(202, 240, 248, 0.85)';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }

    for (const e of enemies) {
      ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#07131e'; ctx.lineWidth = 2; ctx.stroke();
      if (e.hp < e.maxHp || e.type === 'boss') {
        const bw = e.r * 2;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(e.x - bw / 2, e.y - e.r - 10, bw, 5);
        ctx.fillStyle = '#ff4d6d';
        ctx.fillRect(e.x - bw / 2, e.y - e.r - 10, bw * Math.max(0, e.hp / e.maxHp), 5);
      }
    }

    drawOperator();

    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    const wind = LEVELS[currentLevelIdx].windX;
    ctx.strokeStyle = 'rgba(144, 224, 239, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const r of rain) {
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x + wind * 0.03, r.y + r.len);
    }
    ctx.stroke();

    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    for (const ft of floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    if (screenFlash > 0) {
      ctx.fillStyle = `rgba(202, 240, 248, ${screenFlash * 0.9})`;
      ctx.fillRect(0, 0, W, H);
    }

    // Cycle HUD & Beginner Hint Banner
    const cfg = LEVEL_CYCLE_CONFIGS[LEVELS[currentLevelIdx].id];
    const expected = cfg.sequence[cycleState.currentStep];
    ctx.fillStyle = 'rgba(7, 19, 30, 0.78)';
    ctx.fillRect(14, 68, 320, cfg.showHint ? 44 : 26);
    ctx.strokeStyle = '#264b68';
    ctx.lineWidth = 1;
    ctx.strokeRect(14, 68, 320, cfg.showHint ? 44 : 26);

    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#90e0ef';
    const lvl = LEVELS[currentLevelIdx];
    const mainNode = autoclaveNodes[0];
    const pStatus = !mainNode ? 'SAFE PRESSURE' : mainNode.pressure > mainNode.safeMax ? 'PRESSURE TOO HIGH' : mainNode.pressure >= mainNode.safeMin ? 'SAFE PRESSURE' : 'LOW PRESSURE';
    ctx.fillText(`CYCLES: ${cycleState.completedCycles}/${cfg.targetCycles} | STEP: ${cycleState.currentStep + 1}/${cfg.sequence.length} | SAFE: ${lvl.safeMin}-${lvl.safeMax} | ${pStatus}`, 22, 85);
    if (cfg.showHint) {
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`NEXT ACTION: ${expected.action} ${expected.valveId} (Move: WASD | E/Click)`, 22, 103);
    }

    if (cycleState.feedbackTimer > 0) {
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = cycleState.feedbackColor;
      ctx.fillText(cycleState.feedbackText, W / 2, 86);
    }

    // Animated rising monsoon water surface
    const waterSurfaceY = H - 36 - waterLevel;
    ctx.fillStyle = 'rgba(0, 119, 182, 0.36)';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 30) {
      ctx.lineTo(x, waterSurfaceY + Math.sin(x * 0.03 + t * 3.5) * 4);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(144, 224, 239, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Water Rise Countdown HUD badge
    ctx.fillStyle = 'rgba(7, 19, 30, 0.78)';
    ctx.fillRect(W - 210, 68, 196, 26);
    ctx.strokeStyle = waterCountdown <= 3 ? '#ff4d6d' : '#38bdf8';
    ctx.lineWidth = 1;
    ctx.strokeRect(W - 210, 68, 196, 26);
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = waterCountdown <= 3 ? '#ff4d6d' : '#38bdf8';
    ctx.fillText(`WATER: ${waterLevel}px | RISE: ${Math.ceil(waterCountdown)}s`, W - 20, 85);

    if (waterLevel >= FLOODING_THRESHOLD * 0.65) {
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff4d6d';
      ctx.fillText('⚠ OVERFLOW WARNING: MOVE TO UPPER PLATFORM!', W / 2, H - 14);
    }
  }

  // =========================================================================
  // 8. REUSABLE INPUT HANDLER & GAME LOOP
  // =========================================================================
  function handleInput(type, e) {
    if (type === 'keydown') {
      keys[e.code] = true;
      if (e.code === 'KeyE' && currentState === GAME_STATES.GAMEPLAY) {
        if (!interactWithNearbyControl()) triggerAutoclavePulse();
      } else if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && currentState === GAME_STATES.GAMEPLAY) {
        triggerAutoclavePulse();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (currentState === GAME_STATES.GAMEPLAY) setState(GAME_STATES.PAUSED);
        else if (currentState === GAME_STATES.PAUSED) setState(GAME_STATES.GAMEPLAY);
        else if (e.code === 'Escape' && currentState !== GAME_STATES.OPENING) setState(GAME_STATES.OPENING);
      } else if (e.code === 'KeyR') {
        if (currentState === GAME_STATES.GAMEPLAY || currentState === GAME_STATES.PAUSED || currentState === GAME_STATES.GAME_OVER) {
          resetLevel();
        }
      } else if (e.code === 'KeyM') {
        muted = !muted;
        muteBtn.textContent = muted ? '🔇' : '🔊';
      }
    } else if (type === 'keyup') {
      keys[e.code] = false;
    } else if (type === 'mousemove') {
      const rect = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * W;
      mouse.y = ((e.clientY - rect.top) / rect.height) * H;
    } else if (type === 'mousedown') {
      initAudio();
      if (currentState === GAME_STATES.GAMEPLAY) {
        if (!toggleControlAt(mouse.x, mouse.y, 26)) {
          mouse.down = true;
        }
      }
    } else if (type === 'mouseup') {
      mouse.down = false;
    }
  }

  function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  // Bind DOM & Input Events
  window.addEventListener('keydown', e => handleInput('keydown', e));
  window.addEventListener('keyup', e => handleInput('keyup', e));
  canvas.addEventListener('mousemove', e => handleInput('mousemove', e));
  canvas.addEventListener('mousedown', e => handleInput('mousedown', e));
  window.addEventListener('mouseup', e => handleInput('mouseup', e));

  // Build & Refresh 5 Level Selection Cards
  function renderLevelCards() {
    levelButtonsContainer.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const isLocked = lvl.id > maxUnlockedLevel;
      const isCompleted = lvl.id < maxUnlockedLevel;
      const card = document.createElement('button');
      card.className = 'lvl-card' + (isLocked ? ' locked' : '');
      card.disabled = isLocked;
      card.innerHTML = `
        <span class="lvl-card-num">LEVEL ${lvl.id}</span>
        <span class="lvl-card-name">${lvl.name}</span>
        <span class="lvl-card-status">${isLocked ? '🔒' : isCompleted ? '✅' : '▶'}</span>
      `;
      if (!isLocked) {
        card.addEventListener('click', () => startNewMission(idx));
      }
      levelButtonsContainer.appendChild(card);
    });
  }
  renderLevelCards();

  document.getElementById('reset-progress-btn').addEventListener('click', () => {
    if (window.confirm('Reset all progress? Only Level 1 will remain unlocked.')) {
      maxUnlockedLevel = 1;
      saveProgress();
      renderLevelCards();
    }
  });

  // UI Navigation Bindings
  document.getElementById('open-play-btn').addEventListener('click', () => {
    initAudio();
    setState(GAME_STATES.RULES);
  });
  document.getElementById('rules-continue-btn').addEventListener('click', () => setState(GAME_STATES.LEVEL_SELECT));
  document.getElementById('rules-back-btn').addEventListener('click', () => setState(GAME_STATES.OPENING));
  document.getElementById('level-back-btn').addEventListener('click', () => setState(GAME_STATES.OPENING));

  document.getElementById('resume-btn').addEventListener('click', () => setState(GAME_STATES.GAMEPLAY));
  document.getElementById('restart-level-btn').addEventListener('click', resetLevel);
  document.getElementById('pause-levels-btn').addEventListener('click', () => setState(GAME_STATES.LEVEL_SELECT));
  document.getElementById('pause-menu-btn').addEventListener('click', () => setState(GAME_STATES.OPENING));

  document.getElementById('next-level-btn').addEventListener('click', () => {
    loadLevel(currentLevelIdx + 1);
    setState(GAME_STATES.GAMEPLAY);
  });
  document.getElementById('clear-replay-btn').addEventListener('click', resetLevel);
  document.getElementById('clear-levels-btn').addEventListener('click', () => setState(GAME_STATES.LEVEL_SELECT));
  document.getElementById('clear-menu-btn').addEventListener('click', () => setState(GAME_STATES.OPENING));

  document.getElementById('retry-btn').addEventListener('click', resetLevel);
  document.getElementById('gameover-menu-btn').addEventListener('click', () => setState(GAME_STATES.OPENING));

  document.getElementById('victory-replay-btn').addEventListener('click', () => startNewMission(0));
  document.getElementById('victory-menu-btn').addEventListener('click', () => setState(GAME_STATES.OPENING));

  muteBtn.addEventListener('click', () => {
    muted = !muted;
    muteBtn.textContent = muted ? '🔇' : '🔊';
  });
  pauseBtn.addEventListener('click', () => {
    if (currentState === GAME_STATES.GAMEPLAY) setState(GAME_STATES.PAUSED);
  });
  document.getElementById('hud-restart-btn').addEventListener('click', () => {
    if (currentState === GAME_STATES.GAMEPLAY || currentState === GAME_STATES.PAUSED) resetLevel();
  });

  // Initialize on Opening Screen & start loop
  setState(GAME_STATES.OPENING);
  requestAnimationFrame(gameLoop);
})();
