import { CONFIG } from "./config.js";

/**
 * DPR-aware canvas setup and requestAnimationFrame game loop.
 */
export class Engine {
  constructor(canvas, { onUpdate, onRender, onFps } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    this.onUpdate = onUpdate ?? (() => {});
    this.onRender = onRender ?? (() => {});
    this.onFps = onFps ?? (() => {});

    this._rafId = null;
    this._lastTime = 0;
    this._running = false;

    this._fpsTimer = 0;
    this._frameCount = 0;

    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  /**
   * Keep logical coordinates at CONFIG.WIDTH x CONFIG.HEIGHT while
   * backing the canvas at devicePixelRatio for crisp rendering.
   */
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = CONFIG.WIDTH * dpr;
    this.canvas.height = CONFIG.HEIGHT * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame((now) => this._loop(now));
  }

  stop() {
    this._running = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  _loop(now) {
    if (!this._running) return;

    const rawDt = (now - this._lastTime) / 1000;
    this._lastTime = now;
    const dt = Math.min(rawDt, CONFIG.MAX_DT);

    // FPS tracking
    this._fpsTimer += rawDt;
    this._frameCount += 1;
    if (this._fpsTimer >= 0.5) {
      const fps = Math.round(this._frameCount / this._fpsTimer);
      this.onFps(fps);
      this._fpsTimer = 0;
      this._frameCount = 0;
    }

    this.onUpdate(dt);
    this.onRender(this.ctx);

    this._rafId = requestAnimationFrame((next) => this._loop(next));
  }
}
