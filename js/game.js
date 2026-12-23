/**
 * Main game state, update logic, and canvas rendering.
 */
class Game {
  constructor(assets, input) {
    this.assets = assets;
    this.input = input;

    this.state = "menu"; // menu | playing | paused
    this.level = 1;
    this.environment = new MonsoonEnvironment();
    this.station = new AutoclaveStation();
  }

  startLevel(level = 1) {
    this.level = level;
    this.station.level = level;
    this.station.stageComplete = false;
    this.station.stageFailed = false;
    this.station.criticalTimer = 0;
    this.station.cycleProgress = 0;
    this.station.pressure = 0.22;
    this.station.waterLevel = 0;
    this.station.waterTimer = 10;
    this.state = "playing";
  }

  returnToMenu() {
    this.state = "menu";
  }

  update(dt) {
    if (this.state === "menu") {
      // Keep the monsoon background alive behind the opening screen
      this.environment.update(dt, this.input);
      this.input.endFrame();
      return;
    }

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

    if (this.state !== "menu") {
      // Foreground: central autoclave station screen
      this.station.render(ctx);
    }

    if (this.state === "paused") {
      ctx.fillStyle = "rgba(11, 16, 20, 0.45)";
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }
  }
}
