import { MonsoonEnvironment } from "./environment.js";

/**
 * Main game state, update logic, and canvas rendering.
 */
export class Game {
  constructor(assets, input) {
    this.assets = assets;
    this.input = input;

    this.state = "playing"; // playing | paused
    this.environment = new MonsoonEnvironment();
  }

  update(dt) {
    if (this.input.wasKeyPressed("Space")) {
      this.state = this.state === "playing" ? "paused" : "playing";
    }

    if (this.state === "playing") {
      this.environment.update(dt, this.input);
    }

    // Clear per-frame input flags after processing
    this.input.endFrame();
  }

  render(ctx) {
    this.environment.render(ctx);

    if (this.state === "paused") {
      ctx.fillStyle = "rgba(11, 16, 20, 0.45)";
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }
  }
}
