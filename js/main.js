import { CONFIG } from "./config.js";
import { AssetManager } from "./assets.js";
import { InputManager } from "./input.js";
import { Engine } from "./engine.js";
import { Game } from "./game.js";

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

  loadingOverlay.classList.add("hidden");
  engine.start();
}

bootstrap().catch((err) => {
  console.error("Failed to initialize Monsoon Autoclave:", err);
  const loadingStatus = document.getElementById("loading-status");
  if (loadingStatus) {
    loadingStatus.textContent = `Error: ${err.message}`;
  }
});
