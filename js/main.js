async function bootstrap() {
  const canvas = document.getElementById("game-canvas");
  const fpsEl = document.getElementById("fps-counter");
  const loadingOverlay = document.getElementById("loading-overlay");
  const loadingStatus = document.getElementById("loading-status");
  const loadingBar = document.getElementById("loading-bar");

  if (!CONFIG.SHOW_FPS) {
    fpsEl.style.display = "none";
  }

  const assets = new AssetManager();
  const input = new InputManager(canvas);

  await assets.loadAll((progress, label) => {
    loadingBar.style.width = `${Math.round(progress * 100)}%`;
    loadingStatus.textContent = label;
  });

  const game = new Game(assets, input);

  const engine = new Engine(canvas, {
    onUpdate: (dt) => game.update(dt),
    onRender: (ctx) => game.render(ctx),
    onFps: (fps) => {
      if (CONFIG.SHOW_FPS) {
        fpsEl.textContent = `FPS: ${fps}`;
      }
    },
  });

  const menuOverlay = document.getElementById("menu-overlay");
  const menuPanels = {
    home: document.getElementById("menu-home"),
    levels: document.getElementById("menu-levels"),
    howto: document.getElementById("menu-howto"),
    rules: document.getElementById("menu-rules"),
    briefing: document.getElementById("menu-briefing"),
  };
  const selectedLevelLabel = document.getElementById("selected-level-label");
  const briefingLevelLabel = document.getElementById("briefing-level-label");
  let selectedLevel = 1;
  let selectedLevelName = "Level 1 — Light Drizzle";

  function showPanel(name) {
    Object.entries(menuPanels).forEach(([key, el]) => {
      el.classList.toggle("hidden", key !== name);
    });
  }

  function openBriefing() {
    briefingLevelLabel.textContent = selectedLevelName;
    showPanel("briefing");
  }

  function launchGame() {
    menuOverlay.classList.add("hidden");
    sound.startAmbience();
    game.startLevel(selectedLevel);
  }

  const muteBtn = document.getElementById("btn-mute");
  muteBtn.addEventListener("click", () => {
    const muted = sound.toggleMute();
    muteBtn.textContent = muted ? "SOUND: OFF" : "SOUND: ON";
  });

  document.getElementById("btn-play").addEventListener("click", openBriefing);
  document.getElementById("btn-play-from-levels").addEventListener("click", openBriefing);
  document.getElementById("btn-start-shift").addEventListener("click", launchGame);
  document.getElementById("btn-levels").addEventListener("click", () => showPanel("levels"));
  document.getElementById("btn-howto").addEventListener("click", () => showPanel("howto"));
  document.getElementById("btn-rules").addEventListener("click", () => showPanel("rules"));

  document.querySelectorAll(".btn-back").forEach((btn) => {
    btn.addEventListener("click", () => showPanel("home"));
  });

  const levelCard2 = document.getElementById("level-card-2");
  const level2Badge = document.getElementById("level-2-badge");
  let level2Unlocked = localStorage.getItem("monsoon_autoclave_level2_unlocked") === "true";

  function applyLevelUnlockUI() {
    if (level2Unlocked) {
      levelCard2.classList.remove("locked");
      levelCard2.disabled = false;
      level2Badge.textContent = "LEVEL 02 • UNLOCKED";
      level2Badge.classList.remove("badge-locked");
    }
  }

  window.unlockLevel2 = function () {
    if (!level2Unlocked) {
      level2Unlocked = true;
      localStorage.setItem("monsoon_autoclave_level2_unlocked", "true");
      applyLevelUnlockUI();
    }
  };

  applyLevelUnlockUI();

  document.querySelectorAll(".level-card").forEach((card) => {
    card.addEventListener("click", () => {
      if (card.disabled || card.classList.contains("locked")) return;
      document.querySelectorAll(".level-card").forEach((c) => c.classList.remove("active"));
      card.classList.add("active");
      selectedLevel = Number(card.dataset.level) || 1;
      selectedLevelName = card.dataset.name;
      selectedLevelLabel.textContent = selectedLevelName;
    });
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "Escape" && game.state !== "menu") {
      victoryOverlay.classList.add("hidden");
      failureOverlay.classList.add("hidden");
      game.returnToMenu();
      showPanel("home");
      menuOverlay.classList.remove("hidden");
    } else if (e.code === "KeyR" && e.shiftKey && game.state !== "menu") {
      victoryOverlay.classList.add("hidden");
      failureOverlay.classList.add("hidden");
      game.startLevel(game.level);
    }
  });

  const victoryOverlay = document.getElementById("victory-overlay");
  const victoryScoreEl = document.getElementById("victory-score");
  const victoryPerfEl = document.getElementById("victory-performance");
  const failureOverlay = document.getElementById("failure-overlay");
  const failureReasonEl = document.getElementById("failure-reason");

  window.onStageVictory = function ({ score, performance }) {
    sound.playVictory();
    victoryScoreEl.textContent = score;
    victoryPerfEl.textContent = performance;
    victoryOverlay.classList.remove("hidden");
  };

  window.onStageFailure = function (reason) {
    sound.playFailure();
    failureReasonEl.textContent = reason || "Station safety limits were exceeded.";
    failureOverlay.classList.remove("hidden");
  };

  document.getElementById("btn-victory-menu").addEventListener("click", () => {
    victoryOverlay.classList.add("hidden");
    game.returnToMenu();
    showPanel("home");
    menuOverlay.classList.remove("hidden");
  });

  document.getElementById("btn-victory-replay").addEventListener("click", () => {
    victoryOverlay.classList.add("hidden");
    game.startLevel(game.level);
  });

  document.getElementById("btn-failure-menu").addEventListener("click", () => {
    failureOverlay.classList.add("hidden");
    game.returnToMenu();
    showPanel("home");
    menuOverlay.classList.remove("hidden");
  });

  document.getElementById("btn-failure-retry").addEventListener("click", () => {
    failureOverlay.classList.add("hidden");
    game.startLevel(game.level);
  });

  document.getElementById("btn-victory-continue").addEventListener("click", () => {
    victoryOverlay.classList.add("hidden");
    window.unlockLevel2();
    selectedLevel = 2;
    selectedLevelName = "Level 2 — Monsoon Squall";
    selectedLevelLabel.textContent = selectedLevelName;
    document.querySelectorAll(".level-card").forEach((c) => c.classList.remove("active"));
    levelCard2.classList.add("active");
    openBriefing();
    menuOverlay.classList.remove("hidden");
  });

  loadingOverlay.classList.add("hidden");
  showPanel("home");
  menuOverlay.classList.remove("hidden");
  engine.start();
}

bootstrap().catch((err) => {
  console.error("Failed to initialize Monsoon Autoclave:", err);
  const loadingStatus = document.getElementById("loading-status");
  if (loadingStatus) {
    loadingStatus.textContent = `Error: ${err.message}`;
  }
});
