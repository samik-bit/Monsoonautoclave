import { MonsoonEnvironment } from "./environment.js";
import { AutoclaveStation } from "./station.js";

/**
 * Main game state, update logic, and canvas rendering.
 */
export class Game {
  constructor(assets, input) {
    this.assets = assets;
    this.input = input;

    this.state = "playing"; // playing | paused
    this.environment = new MonsoonEnvironment();
    this.station = new AutoclaveStation();
  }

  update(dt) {
    if (this.input.wasKeyPressed("Space")) {
      this.state = this.state === "playing" ? "paused" : "playing";
    }

    if (this.state === "playing") {
      this.environment.update(dt, this.input);
      this.station.update(dt, this.input);
    }

    // Clear per-frame input flags after processing
    this.input.endFrame();
  }

  render(ctx) {
    // Background: monsoon hillside paddy sluice environment
    this.environment.render(ctx);

    // Foreground: central autoclave station screen
    this.station.render(ctx);

    if (this.state === "paused") {
      ctx.fillStyle = "rgba(11, 16, 20, 0.45)";
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }
  }
}
