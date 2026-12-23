import { CONFIG } from "./config.js";

/**
 * Main game state, update logic, and canvas rendering.
 */
export class Game {
  constructor(assets, input) {
    this.assets = assets;
    this.input = input;

    this.elapsed = 0;
    this.state = "ready"; // ready | playing | paused
  }

  update(dt) {
    this.elapsed += dt;

    if (this.input.wasKeyPressed("Space")) {
      this.state = this.state === "playing" ? "paused" : "playing";
    }

    // Clear per-frame input flags after processing
    this.input.endFrame();
  }

  render(ctx) {
    // Clear background
    ctx.fillStyle = CONFIG.COLORS.BACKGROUND;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

    if (CONFIG.SHOW_GRID) {
      this._drawGrid(ctx);
    }

    this._drawPlaceholderScene(ctx);
  }

  _drawGrid(ctx) {
    const step = 40;
    ctx.lineWidth = 1;

    for (let x = 0; x <= CONFIG.WIDTH; x += step) {
      ctx.strokeStyle =
        x % (step * 4) === 0 ? CONFIG.COLORS.GRID_MAJOR : CONFIG.COLORS.GRID_MINOR;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CONFIG.HEIGHT);
      ctx.stroke();
    }

    for (let y = 0; y <= CONFIG.HEIGHT; y += step) {
      ctx.strokeStyle =
        y % (step * 4) === 0 ? CONFIG.COLORS.GRID_MAJOR : CONFIG.COLORS.GRID_MINOR;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CONFIG.WIDTH, y);
      ctx.stroke();
    }
  }

  _drawPlaceholderScene(ctx) {
    const cx = CONFIG.WIDTH / 2;
    const cy = CONFIG.HEIGHT / 2;
    const pulse = 1 + Math.sin(this.elapsed * 2.5) * 0.08;

    // Animated ring
    ctx.save();
    ctx.translate(cx, cy - 20);
    ctx.strokeStyle = CONFIG.COLORS.ACCENT;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(0, 0, 56 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Pointer indicator
    ctx.fillStyle = "rgba(62, 193, 176, 0.35)";
    ctx.beginPath();
    ctx.arc(this.input.pointer.x, this.input.pointer.y, 8, 0, Math.PI * 2);
    ctx.fill();

    // Title & status
    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.COLORS.TEXT_PRIMARY;
    ctx.font = "600 32px system-ui, sans-serif";
    ctx.fillText("MONSOON AUTOCLAVE", cx, cy + 72);

    ctx.fillStyle = CONFIG.COLORS.TEXT_MUTED;
    ctx.font = "15px system-ui, sans-serif";
    ctx.fillText(
      `Canvas Ready (${CONFIG.WIDTH}×${CONFIG.HEIGHT}) • State: ${this.state} • Press Space to toggle`,
      cx,
      cy + 104
    );
  }
}
