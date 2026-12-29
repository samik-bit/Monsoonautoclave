(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  // UI Elements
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

  const menuScreen = document.getElementById('menu-screen');
  const pauseScreen = document.getElementById('pause-screen');
  const levelClearScreen = document.getElementById('level-clear-screen');
  const gameOverScreen = document.getElementById('game-over-screen');
  const levelButtonsContainer = document.getElementById('level-buttons');
  const clearTitle = document.getElementById('clear-title');
  const clearStats = document.getElementById('clear-stats');
  const nextLevelBtn = document.getElementById('next-level-btn');
  const gameoverTitle = document.getElementById('gameover-title');
  const gameoverStats = document.getElementById('gameover-stats');

  // 5 Playable Levels
  const LEVELS = [
    {
      id: 1,
      name: 'First Drizzle',
      targetSterile: 100,
      rainCount: 70,
      windX: 0,
      puddles: 2,
      lightningRate: 0,
      spawnInterval: 1.7,
      maxEnemies: 7,
      enemyTypes: ['spore']
    },
    {
      id: 2,
      name: 'Rising Damp',
      targetSterile: 140,
      rainCount: 130,
      windX: -25,
      puddles: 5,
      lightningRate: 0,
      spawnInterval: 1.4,
      maxEnemies: 10,
      enemyTypes: ['spore', 'mold']
    },
    {
      id: 3,
      name: 'Gale Force',
      targetSterile: 180,
      rainCount: 190,
      windX: -95,
      puddles: 5,
      lightningRate: 0,
      spawnInterval: 1.2,
      maxEnemies: 12,
      enemyTypes: ['spore', 'mold', 'slime']
    },
    {
      id: 4,
      name: 'Thunderhead',
      targetSterile: 220,
      rainCount: 240,
      windX: 75,
      puddles: 6,
      lightningRate: 4.5,
      spawnInterval: 1.05,
      maxEnemies: 14,
      enemyTypes: ['mold', 'slime', 'acid']
    },
    {
      id: 5,
      name: 'Eye of the Monsoon',
      targetSterile: 260,
      rainCount: 300,
      windX: -115,
      puddles: 7,
      lightningRate: 3.2,
      spawnInterval: 1.1,
      maxEnemies: 15,
      enemyTypes: ['spore', 'mold', 'slime', 'acid'],
      hasBoss: true
    }
  ];

  // Audio Synth (Procedural Web Audio, no external files)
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
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + duration);
      }
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  // Game State
  let state = 'MENU'; // MENU, PLAYING, PAUSED, LEVEL_CLEAR, GAME_OVER
  let selectedStartLevel = 0;
  let currentLevelIdx = 0;
  let score = 0;
  let sterileProgress = 0;
  let spawnTimer = 0;
  let lightningTimer = 0;
  let cellTimer = 0;
  let screenFlash = 0;
  let lastTime = 0;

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
  let bossSpawned = false;

  // Build Level Select Buttons
  LEVELS.forEach((lvl, idx) => {
    const btn = document.createElement('button');
    btn.className = 'lvl-btn' + (idx === 0 ? ' active' : '');
    btn.textContent = `${lvl.id}`;
    btn.title = lvl.name;
    btn.addEventListener('click', () => {
      selectedStartLevel = idx;
      document.querySelectorAll('.lvl-btn').forEach((b, i) => {
        b.classList.toggle('active', i === idx);
      });
    });
    levelButtonsContainer.appendChild(btn);
  });

  function resetPlayer() {
    player = {
      x: W / 2,
      y: H / 2,
      r: 18,
      speed: 230,
      hp: 100,
      maxHp: 100,
      pressure: 100,
      maxPressure: 100,
      fireCooldown: 0,
      pulseCooldown: 0,
      invuln: 0,
      angle: 0
    };
  }

  function initLevel(idx) {
    currentLevelIdx = idx;
    const lvl = LEVELS[idx];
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

    // Create puddles away from center
    for (let i = 0; i < lvl.puddles; i++) {
      let px, py;
      do {
        px = 90 + Math.random() * (W - 180);
        py = 100 + Math.random() * (H - 180);
      } while (Math.hypot(px - W / 2, py - H / 2) < 110);
      puddles.push({
        x: px,
        y: py,
        rx: 38 + Math.random() * 26,
        ry: 24 + Math.random() * 16
      });
    }

    // Create rain
    rain = [];
    for (let i = 0; i < lvl.rainCount; i++) {
      rain.push({
        x: Math.random() * W,
        y: Math.random() * H,
        len: 10 + Math.random() * 12,
        speed: 420 + Math.random() * 220
      });
    }

    updateHUD();
  }

  function startGame(idx) {
    initAudio();
    score = 0;
    initLevel(idx);
    state = 'PLAYING';
    showOnlyScreen(null);
    hud.classList.remove('hidden');
  }

  function showOnlyScreen(screen) {
    [menuScreen, pauseScreen, levelClearScreen, gameOverScreen].forEach(s => {
      s.classList.toggle('hidden', s !== screen);
    });
  }

  function updateHUD() {
    const lvl = LEVELS[currentLevelIdx];
    levelDisplay.textContent = `LEVEL ${lvl.id} / ${LEVELS.length}`;
    levelNameEl.textContent = lvl.name;
    hpBar.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
    pressureBar.style.width = `${Math.max(0, (player.pressure / player.maxPressure) * 100)}%`;
    const pct = Math.min(100, Math.floor((sterileProgress / lvl.targetSterile) * 100));
    sterileBar.style.width = `${pct}%`;
    sterilePct.textContent = `${pct}%`;
    scoreDisplay.textContent = score;
  }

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
    enemies.push({
      type,
      x,
      y,
      r: c.r,
      hp: c.hp,
      maxHp: c.hp,
      speed: c.speed,
      color: c.color,
      value: c.value,
      dmg: c.dmg,
      wobble: Math.random() * Math.PI * 2
    });
  }

  function addParticles(x, y, color, count = 8, speed = 110) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * speed;
      particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        r: 2 + Math.random() * 4,
        color
      });
    }
  }

  function addFloatingText(x, y, text, color = '#00f5d4') {
    floatingTexts.push({ x, y, text, color, life: 0.85 });
  }

  function fireSteamJet() {
    if (player.fireCooldown > 0 || player.pressure < 3) return;
    player.fireCooldown = 0.09;
    player.pressure = Math.max(0, player.pressure - 2.6);
    const spread = (Math.random() - 0.5) * 0.14;
    const angle = player.angle + spread;
    const speed = 460;
    projectiles.push({
      x: player.x + Math.cos(player.angle) * 20,
      y: player.y + Math.sin(player.angle) * 20,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 7,
      life: 0.75,
      dmg: 14
    });
    playTone(520 + Math.random() * 140, 'triangle', 0.06, 0.04, 240);
  }

  function triggerAutoclavePulse() {
    if (player.pulseCooldown > 0 || player.pressure < 30) return;
    player.pressure -= 30;
    player.pulseCooldown = 2.2;
    const pulseRadius = 155;
    addParticles(player.x, player.y, '#00f5d4', 28, 240);
    playTone(220, 'sawtooth', 0.25, 0.1, 80);

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (Math.hypot(e.x - player.x, e.y - player.y) <= pulseRadius + e.r) {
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

    // Mold splits into 2 small spores
    if (e.type === 'mold') {
      for (let k = 0; k < 2; k++) {
        enemies.push({
          type: 'spore',
          x: e.x + (k === 0 ? -12 : 12),
          y: e.y,
          r: 11,
          hp: 15,
          maxHp: 15,
          speed: 95,
          color: '#80ed99',
          value: 6,
          dmg: 8,
          wobble: Math.random() * 6
        });
      }
    }

    if (Math.random() < 0.28) {
      pickups.push({
        x: e.x,
        y: e.y,
        type: Math.random() < 0.7 ? 'pressure' : 'repair',
        r: 10,
        life: 10
      });
    }
    enemies.splice(index, 1);
  }

  function update(dt) {
    if (state !== 'PLAYING') return;
    const lvl = LEVELS[currentLevelIdx];

    // Player movement
    let mx = 0, my = 0;
    if (keys['KeyW'] || keys['ArrowUp']) my -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) my += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      mx /= len; my /= len;
    }

    // Check puddle slowdown
    let inPuddle = false;
    for (const p of puddles) {
      const dx = (player.x - p.x) / p.rx;
      const dy = (player.y - p.y) / p.ry;
      if (dx * dx + dy * dy <= 1) {
        inPuddle = true;
        break;
      }
    }

    const moveSpeed = inPuddle ? player.speed * 0.55 : player.speed;
    player.x += (mx * moveSpeed + lvl.windX * 0.35) * dt;
    player.y += my * moveSpeed * dt;
    player.x = Math.max(player.r, Math.min(W - player.r, player.x));
    player.y = Math.max(player.r, Math.min(H - player.r, player.y));
    player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

    // Pressure regen (slower in puddles)
    player.pressure = Math.min(player.maxPressure, player.pressure + (inPuddle ? 7 : 13) * dt);
    if (player.fireCooldown > 0) player.fireCooldown -= dt;
    if (player.pulseCooldown > 0) player.pulseCooldown -= dt;
    if (player.invuln > 0) player.invuln -= dt;

    if (mouse.down || keys['Space']) {
      fireSteamJet();
    }

    // Spawn enemies
    spawnTimer -= dt;
    if (spawnTimer <= 0 && enemies.length < lvl.maxEnemies) {
      spawnEnemy();
      spawnTimer = lvl.spawnInterval;
    }

    // Level 5 Boss at 60% sterilization
    if (lvl.hasBoss && !bossSpawned && sterileProgress >= lvl.targetSterile * 0.55) {
      bossSpawned = true;
      spawnEnemy('boss');
      addFloatingText(W / 2, 90, 'MEGA-PATHOGEN DETECTED!', '#ff006e');
    }

    // Periodic pressure cell pickup
    cellTimer -= dt;
    if (cellTimer <= 0) {
      cellTimer = 7.5;
      pickups.push({
        x: 70 + Math.random() * (W - 140),
        y: 80 + Math.random() * (H - 140),
        type: 'pressure',
        r: 10,
        life: 12
      });
    }

    // Lightning (Levels 4-5)
    if (lvl.lightningRate > 0) {
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        lightningTimer = lvl.lightningRate * (0.7 + Math.random() * 0.6);
        lightnings.push({
          x: 60 + Math.random() * (W - 120),
          y: 80 + Math.random() * (H - 140),
          r: 58,
          timer: 1.1,
          struck: false
        });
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

    // Update projectiles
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

    // Update enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.wobble += dt * 4;
      const angle = Math.atan2(player.y - e.y, player.x - e.x);
      e.x += (Math.cos(angle) * e.speed + Math.sin(e.wobble) * 14) * dt;
      e.y += (Math.sin(angle) * e.speed + Math.cos(e.wobble) * 14) * dt;

      if (Math.hypot(e.x - player.x, e.y - player.y) <= e.r + player.r) {
        if (player.invuln <= 0) {
          player.hp -= e.dmg;
          player.invuln = 0.65;
          addParticles(player.x, player.y, '#ff4d6d', 10, 130);
          addFloatingText(player.x, player.y - 18, `-${e.dmg}`, '#ff4d6d');
          playTone(130, 'square', 0.16, 0.09, 65);
        }
      }
    }

    // Update pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const pk = pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) {
        pickups.splice(i, 1);
        continue;
      }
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

    // Rain & Particles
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

    updateHUD();

    // Check Win / Loss
    if (player.hp <= 0) {
      state = 'GAME_OVER';
      gameoverTitle.textContent = 'CORE CONTAMINATED';
      gameoverStats.textContent = `Level ${lvl.id} (${lvl.name}) — Final Score: ${score}`;
      showOnlyScreen(gameOverScreen);
    } else if (sterileProgress >= lvl.targetSterile) {
      state = 'LEVEL_CLEAR';
      if (currentLevelIdx === LEVELS.length - 1) {
        clearTitle.textContent = 'FACILITY 100% STERILIZED!';
        clearStats.textContent = `You conquered all 5 levels of the Monsoon! Final Score: ${score}`;
        nextLevelBtn.textContent = 'PLAY AGAIN';
      } else {
        clearTitle.textContent = `LEVEL ${lvl.id} STERILIZED`;
        clearStats.textContent = `${lvl.name} cleared! Current Score: ${score}`;
        nextLevelBtn.textContent = 'NEXT LEVEL';
      }
      showOnlyScreen(levelClearScreen);
    }
  }

  function draw() {
    // Background bio-lab floor
    ctx.fillStyle = '#0b1622';
    ctx.fillRect(0, 0, W, H);

    // Subtle floor grid
    ctx.strokeStyle = 'rgba(30, 65, 95, 0.25)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Puddles
    for (const p of puddles) {
      ctx.fillStyle = 'rgba(0, 119, 182, 0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 202, 228, 0.35)';
      ctx.stroke();
    }

    // Lightning telegraphs
    for (const l of lightnings) {
      if (!l.struck) {
        ctx.strokeStyle = `rgba(255, 209, 102, ${0.4 + 0.5 * Math.sin(l.timer * 18)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(202, 240, 248, 0.7)';
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Pickups
    for (const pk of pickups) {
      ctx.fillStyle = pk.type === 'pressure' ? '#fcbf49' : '#06d6a0';
      ctx.beginPath();
      ctx.arc(pk.x, pk.y, pk.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#07131e';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pk.type === 'pressure' ? 'P' : '+', pk.x, pk.y);
    }

    // Projectiles (Steam)
    for (const p of projectiles) {
      ctx.fillStyle = 'rgba(202, 240, 248, 0.85)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemies
    for (const e of enemies) {
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#07131e';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Health bar for damaged or boss enemies
      if (e.hp < e.maxHp || e.type === 'boss') {
        const bw = e.r * 2;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(e.x - bw / 2, e.y - e.r - 10, bw, 5);
        ctx.fillStyle = '#ff4d6d';
        ctx.fillRect(e.x - bw / 2, e.y - e.r - 10, bw * Math.max(0, e.hp / e.maxHp), 5);
      }
    }

    // Player (Autoclave Unit)
    if (state !== 'MENU') {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);
      if (player.invuln > 0 && Math.floor(player.invuln * 16) % 2 === 0) {
        ctx.globalAlpha = 0.45;
      }
      // Body
      ctx.fillStyle = '#00b4d8';
      ctx.beginPath();
      ctx.arc(0, 0, player.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#caf0f8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Steam Nozzle
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(10, -5, 14, 10);
      ctx.restore();
    }

    // Particles
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Rain overlay
    const wind = LEVELS[currentLevelIdx] ? LEVELS[currentLevelIdx].windX : 0;
    ctx.strokeStyle = 'rgba(144, 224, 239, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const r of rain) {
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x + wind * 0.03, r.y + r.len);
    }
    ctx.stroke();

    // Floating Texts
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    for (const ft of floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // Lightning screen flash
    if (screenFlash > 0) {
      ctx.fillStyle = `rgba(202, 240, 248, ${screenFlash * 0.9})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;

    update(dt);
    draw();
    requestAnimationFrame(gameLoop);
  }

  // Input Listeners
  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      if (state === 'PLAYING') triggerAutoclavePulse();
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (state === 'PLAYING') {
        state = 'PAUSED';
        showOnlyScreen(pauseScreen);
      } else if (state === 'PAUSED') {
        state = 'PLAYING';
        showOnlyScreen(null);
      }
    }
    if (e.code === 'KeyM') {
      muted = !muted;
      muteBtn.textContent = muted ? '🔇' : '🔊';
    }
  });

  window.addEventListener('keyup', e => {
    keys[e.code] = false;
  });

  canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * W;
    mouse.y = ((e.clientY - rect.top) / rect.height) * H;
  });

  canvas.addEventListener('mousedown', () => {
    initAudio();
    mouse.down = true;
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  // Button Listeners
  document.getElementById('start-btn').addEventListener('click', () => startGame(selectedStartLevel));
  document.getElementById('resume-btn').addEventListener('click', () => {
    state = 'PLAYING';
    showOnlyScreen(null);
  });
  document.getElementById('restart-level-btn').addEventListener('click', () => {
    initLevel(currentLevelIdx);
    state = 'PLAYING';
    showOnlyScreen(null);
  });
  document.getElementById('quit-menu-btn').addEventListener('click', () => {
    state = 'MENU';
    hud.classList.add('hidden');
    showOnlyScreen(menuScreen);
  });
  nextLevelBtn.addEventListener('click', () => {
    if (currentLevelIdx < LEVELS.length - 1) {
      initLevel(currentLevelIdx + 1);
      state = 'PLAYING';
      showOnlyScreen(null);
    } else {
      startGame(0);
    }
  });
  document.getElementById('retry-btn').addEventListener('click', () => {
    initLevel(currentLevelIdx);
    state = 'PLAYING';
    showOnlyScreen(null);
  });
  document.getElementById('gameover-menu-btn').addEventListener('click', () => {
    state = 'MENU';
    hud.classList.add('hidden');
    showOnlyScreen(menuScreen);
  });
  muteBtn.addEventListener('click', () => {
    muted = !muted;
    muteBtn.textContent = muted ? '🔇' : '🔊';
  });
  pauseBtn.addEventListener('click', () => {
    if (state === 'PLAYING') {
      state = 'PAUSED';
      showOnlyScreen(pauseScreen);
    }
  });

  // Start loop
  requestAnimationFrame(gameLoop);
})();
