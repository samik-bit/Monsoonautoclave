/**
 * Main Game Screen:
 * - Central autoclave chamber with hatch, porthole, gauges, and status bar
 * - Interactive steam valves (Inlet, Bleed, Vent) with rotating handwheels
 * - Interactive control levers (Seal, Cycle, Sluice) on an industrial console
 * - Interactive sealed trays rack (T-01 .. T-04)
 */
class AutoclaveStation {
  constructor() {
    this.time = 0;
    this.level = 1;
    this.stageComplete = false;
    this.stageFailed = false;
    this.criticalTimer = 0;

    // Chamber telemetry (Primary Node A)
    this.pressure = 0.22; // 0..1 (maps to 0..30 PSI)
    this.temp = 42; // °C
    this.cycleProgress = 0; // 0..1
    this.status = "IDLE"; // IDLE | PRESSURIZING | STERILIZING | VENTING

    // Secondary Autoclave Node B (active in Level 2 multi-node mode)
    this.nodeB = {
      pressure: 0.28,
      status: "IDLE",
    };

    // Rising monsoon water level system (steps up every 10 seconds)
    this.waterLevel = 0; // 0..1 (0 = dry deck, 1 = console fully submerged)
    this.waterTimer = 10; // countdown to next rise (seconds)
    this.waterStatus = "RISING"; // RISING | DRAINING | FLOODED

    // Steam particles rising inside/around the station
    this.steam = [];

    // Hover state for mouse feedback
    this.hovered = null;

    // Interactive steam valves on overhead & side pipes
    this.valves = [
      { id: "inlet", label: "STEAM IN", key: "Q", x: 320, y: 206, r: 30, open: false, angle: 0, targetAngle: 0, color: "#c95b45" },
      { id: "bleed", label: "BLEED", key: "W", x: 320, y: 368, r: 28, open: false, angle: 0, targetAngle: 0, color: "#d4a14c" },
      { id: "vent", label: "EXHAUST", key: "E", x: 960, y: 206, r: 30, open: false, angle: 0, targetAngle: 0, color: "#4d9aa6" },
    ];

    // Interactive control levers on lower console
    this.levers = [
      { id: "seal", label: "HATCH SEAL", key: "A", x: 310, y: 598, on: false, anim: 0, color: "#3ec1b0" },
      { id: "cycle", label: "CYCLE PWR", key: "S", x: 420, y: 598, on: false, anim: 0, color: "#e5a93c" },
      { id: "sluice", label: "SLUICE FEED", key: "D", x: 530, y: 598, on: true, anim: 1, color: "#4fa8c9" },
    ];

    // Sealed trays on the right-side staging rack with individual sterilization progress
    this.trays = [
      { id: "T-01", key: "1", state: "SEALED", loaded: false, progress: 0, x: 1030, y: 292, w: 170, h: 48 },
      { id: "T-02", key: "2", state: "LOADED", loaded: true, progress: 0, x: 1030, y: 356, w: 170, h: 48 },
      { id: "T-03", key: "3", state: "SEALED", loaded: false, progress: 0, x: 1030, y: 420, w: 170, h: 48 },
      { id: "T-04", key: "4", state: "STERILE", loaded: false, progress: 1, x: 1030, y: 484, w: 170, h: 48 },
    ];
  }

  reset(level = 1) {
    this.level = level;
    this.time = 0;
    this.stageComplete = false;
    this.stageFailed = false;
    this.criticalTimer = 0;
    this.pressure = 0.22;
    this.temp = 42;
    this.cycleProgress = 0;
    this.status = "IDLE";
    this.nodeB = { pressure: 0.28, status: "IDLE" };
    this.waterLevel = 0;
    this.waterTimer = 10;
    this.waterStatus = "RISING";
    this.steam = [];

    for (const v of this.valves) {
      v.open = false;
      v.angle = 0;
      v.targetAngle = 0;
    }

    this.levers[0].on = false;
    this.levers[0].anim = 0;
    this.levers[1].on = false;
    this.levers[1].anim = 0;
    this.levers[2].on = true;
    this.levers[2].anim = 1;

    this.trays[0].state = "SEALED";
    this.trays[0].loaded = false;
    this.trays[0].progress = 0;
    this.trays[1].state = "LOADED";
    this.trays[1].loaded = true;
    this.trays[1].progress = 0;
    this.trays[2].state = "SEALED";
    this.trays[2].loaded = false;
    this.trays[2].progress = 0;
    this.trays[3].state = "STERILE";
    this.trays[3].loaded = false;
    this.trays[3].progress = 1;
  }

  update(dt, input) {
    this.time += dt;

    if (this.stageComplete || this.stageFailed) return;

    // Track critical over-pressure or full console flood failure
    if (this.pressure >= 0.94) {
      this.criticalTimer += dt;
      if (this.criticalTimer >= 3.5) {
        this.stageFailed = true;
        if (typeof window.onStageFailure === "function") {
          window.onStageFailure("Chamber pressure remained in the CRITICAL zone for too long.");
        }
        return;
      }
    } else {
      this.criticalTimer = Math.max(0, this.criticalTimer - dt * 0.5);
    }

    if (this.waterLevel >= 0.98) {
      this.stageFailed = true;
      if (typeof window.onStageFailure === "function") {
        window.onStageFailure("Monsoon floodwater completely submerged the control console.");
      }
      return;
    }

    // Keyboard controls
    this._handleKeyboard(input);

    // Mouse hover + cursor feedback
    this._updateHover(input);

    if (input.pointer.justPressed) {
      this._handleClick(input.pointer.x, input.pointer.y);
    }

    const inlet = this.valves[0].open;
    const bleed = this.valves[1].open;
    const vent = this.valves[2].open;
    const sealed = this.levers[0].on;
    const cycleOn = this.levers[1].on;

    // Smoothly rotate valves
    for (const v of this.valves) {
      v.angle += (v.targetAngle - v.angle) * Math.min(1, dt * 8);
    }

    // Smoothly animate levers
    for (const l of this.levers) {
      const target = l.on ? 1 : 0;
      l.anim += (target - l.anim) * Math.min(1, dt * 10);
    }

    // Update rising monsoon water level (rises every 10 seconds)
    const sluiceOpen = this.levers[2].on;
    this.waterTimer -= dt;
    if (this.waterTimer <= 0) {
      this.waterTimer = 10;
      if (sluiceOpen) {
        const riseStep = this.level === 2 ? 0.28 : 0.2;
        this.waterLevel = Math.min(1, this.waterLevel + riseStep);
      }
    }
    if (!sluiceOpen) {
      this.waterLevel = Math.max(0, this.waterLevel - dt * 0.06);
      this.waterStatus = this.waterLevel > 0.02 ? "DRAINING" : "DRY";
    } else if (this.waterLevel >= 0.72) {
      this.waterStatus = "FLOODED";
    } else {
      this.waterStatus = "RISING";
    }

    // Update pressure & temperature simulation
    let deltaP = 0;
    if (inlet && sealed) deltaP += this.level === 2 ? 0.2 : 0.16;
    if (cycleOn && sealed) deltaP += this.level === 2 ? 0.14 : 0.11;
    if (bleed) deltaP -= 0.12;
    if (vent) deltaP -= 0.28;
    if (!sealed) deltaP -= 0.22;

    // Level 2 monsoon squall pressure gusts
    if (this.level === 2 && sealed) {
      deltaP += Math.sin(this.time * 1.1) * 0.045;
    }

    this.pressure = Math.max(0.05, Math.min(1, this.pressure + deltaP * dt));

    // Level 2: interconnected Node B pressure tracks manifold valves
    if (this.level === 2) {
      let deltaB = 0;
      if (inlet) deltaB += 0.14;
      if (bleed) deltaB -= 0.1;
      if (vent) deltaB -= 0.26;
      // Equalize slightly with Node A through cross-feed pipe
      deltaB += (this.pressure - this.nodeB.pressure) * 0.22;
      this.nodeB.pressure = Math.max(0.05, Math.min(1, this.nodeB.pressure + deltaB * dt));
      this.nodeB.status =
        this.nodeB.pressure >= 0.78
          ? "CRIT"
          : this.nodeB.pressure >= 0.35
            ? "SAFE"
            : "LOW";
    }

    const targetTemp = 32 + this.pressure * 102; // up to ~134°C
    this.temp += (targetTemp - this.temp) * Math.min(1, dt * 1.4);

    // Determine chamber status & update individual tray progress in SAFE zone
    const inSafeZone = this.pressure >= 0.35 && this.pressure < 0.78;
    if (vent) {
      this.status = "VENTING";
    } else if (cycleOn && sealed && inSafeZone) {
      this.status = "STERILIZING";
      const cycleSpeed = this.level === 1 ? 0.14 : 0.09;
      let anyLoaded = false;
      let allLoadedSterile = true;
      for (const t of this.trays) {
        if (t.loaded && t.state !== "STERILE") {
          anyLoaded = true;
          t.progress = Math.min(1, t.progress + dt * cycleSpeed);
          if (t.progress >= 1) {
            t.state = "STERILE";
          } else {
            allLoadedSterile = false;
          }
        }
      }
      this.cycleProgress = Math.min(1, this.cycleProgress + dt * cycleSpeed);
      if (!this.stageComplete && ((anyLoaded && allLoadedSterile) || this.cycleProgress >= 1)) {
        for (const t of this.trays) {
          if (t.loaded) {
            t.progress = 1;
            t.state = "STERILE";
          }
        }
        this.stageComplete = true;
        if (this.level === 1 && typeof window.unlockLevel2 === "function") {
          window.unlockLevel2();
        }
        if (typeof window.onStageVictory === "function") {
          const score = Math.max(500, Math.round(1200 - this.time * 4));
          const performance =
            score >= 1000 ? "EXCELLENT" : score >= 800 ? "GREAT" : "STEADY";
          window.onStageVictory({ level: this.level, score, performance });
        }
      }
    } else if ((inlet || cycleOn) && sealed) {
      this.status = "PRESSURIZING";
    } else {
      this.status = "IDLE";
    }

    // Emit steam when venting or bleeding
    if ((vent || bleed || (inlet && !sealed)) && Math.random() < 0.7) {
      const srcX = vent ? 960 : bleed ? 320 : 640;
      const srcY = vent ? 156 : bleed ? 346 : 330;
      this.steam.push({
        x: srcX + (Math.random() - 0.5) * 18,
        y: srcY,
        vx: (Math.random() - 0.5) * 32 - 14,
        vy: -(48 + Math.random() * 44),
        r: 7 + Math.random() * 8,
        life: 1.0 + Math.random() * 0.7,
        maxLife: 1.7,
      });
    }

    for (let i = this.steam.length - 1; i >= 0; i--) {
      const p = this.steam[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 22;
      p.life -= dt;
      if (p.life <= 0) this.steam.splice(i, 1);
    }
  }

  _handleKeyboard(input) {
    // Valves: Q / W / E
    if (input.wasKeyPressed("KeyQ")) this._toggleValve(this.valves[0]);
    if (input.wasKeyPressed("KeyW")) this._toggleValve(this.valves[1]);
    if (input.wasKeyPressed("KeyE")) this._toggleValve(this.valves[2]);

    // Control levers: A / S / D
    if (input.wasKeyPressed("KeyA")) this._toggleLever(this.levers[0]);
    if (input.wasKeyPressed("KeyS")) this._toggleLever(this.levers[1]);
    if (input.wasKeyPressed("KeyD")) this._toggleLever(this.levers[2]);

    // Sealed trays: 1 / 2 / 3 / 4
    if (input.wasKeyPressed("Digit1")) this._toggleTray(this.trays[0]);
    if (input.wasKeyPressed("Digit2")) this._toggleTray(this.trays[1]);
    if (input.wasKeyPressed("Digit3")) this._toggleTray(this.trays[2]);
    if (input.wasKeyPressed("Digit4")) this._toggleTray(this.trays[3]);

    // Quick-vent / reset cycle: R
    if (input.wasKeyPressed("KeyR")) {
      this.valves[0].open = false;
      this.valves[0].targetAngle = 0;
      this.valves[1].open = false;
      this.valves[1].targetAngle = 0;
      this.valves[2].open = true;
      this.valves[2].targetAngle = Math.PI * 1.25;
      this.levers[1].on = false;
      this.cycleProgress = 0;
    }
  }

  _updateHover(input) {
    const { x, y } = input.pointer;
    let found = null;

    for (const v of this.valves) {
      const dx = x - v.x;
      const dy = y - v.y;
      if (dx * dx + dy * dy <= (v.r + 10) * (v.r + 10)) {
        found = v.id;
        break;
      }
    }

    if (!found) {
      for (const l of this.levers) {
        if (x >= l.x - 36 && x <= l.x + 36 && y >= l.y - 46 && y <= l.y + 46) {
          found = l.id;
          break;
        }
      }
    }

    if (!found && !this.levers[0].on) {
      for (const t of this.trays) {
        if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) {
          found = t.id;
          break;
        }
      }
    }

    this.hovered = found;
    if (input.canvas) {
      input.canvas.style.cursor = found ? "pointer" : "default";
    }
  }

  _toggleValve(v) {
    if (!v) return;
    v.open = !v.open;
    v.targetAngle += v.open ? Math.PI * 1.25 : -Math.PI * 1.25;
    if (typeof sound !== "undefined") {
      sound.playValve();
      if (v.open) sound.playSteam();
    }
  }

  _toggleLever(l) {
    if (!l) return;
    l.on = !l.on;
    if (l.id === "cycle" && l.on) {
      this.cycleProgress = 0;
    }
    if (typeof sound !== "undefined") sound.playLever();
  }

  _toggleTray(t) {
    if (!t || this.levers[0].on) return; // only swap when hatch is unsealed
    t.loaded = !t.loaded;
    if (t.loaded) {
      t.state = "LOADED";
    } else if (t.state === "LOADED") {
      t.state = "SEALED";
    }
    if (typeof sound !== "undefined") sound.playTray();
  }

  _handleClick(x, y) {
    // Check steam valves
    for (const v of this.valves) {
      const dx = x - v.x;
      const dy = y - v.y;
      if (dx * dx + dy * dy <= (v.r + 10) * (v.r + 10)) {
        this._toggleValve(v);
        return;
      }
    }

    // Check control levers
    for (const l of this.levers) {
      if (x >= l.x - 36 && x <= l.x + 36 && y >= l.y - 46 && y <= l.y + 46) {
        this._toggleLever(l);
        return;
      }
    }

    // Check sealed trays (only load/unload if hatch is unsealed)
    if (!this.levers[0].on) {
      for (const t of this.trays) {
        if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) {
          this._toggleTray(t);
          return;
        }
      }
    }
  }

  render(ctx) {
    this._drawStationBackdrop(ctx);
    this._drawPipes(ctx);
    this._drawCentralAutoclave(ctx);
    this._drawPressureMeter(ctx);
    this._drawValves(ctx);
    this._drawConsoleAndLevers(ctx);
    this._drawTrayRack(ctx);
    this._drawFloodWater(ctx);
    this._drawNodeB(ctx);
    this._drawGuidedObjectives(ctx);
    this._drawSteam(ctx);
    this._drawTopTitleBar(ctx);
  }

  _drawFloodWater(ctx) {
    if (this.waterLevel <= 0.005) {
      this._drawWaterGauge(ctx);
      return;
    }

    const maxFloodH = 195; // rises up across the entire lower console
    const floodH = maxFloodH * this.waterLevel;
    const surfaceY = CONFIG.HEIGHT - floodH;

    // Translucent monsoon floodwater overlay
    const wGrad = ctx.createLinearGradient(0, surfaceY, 0, CONFIG.HEIGHT);
    wGrad.addColorStop(0, "rgba(38, 128, 142, 0.52)");
    wGrad.addColorStop(1, "rgba(12, 46, 56, 0.82)");
    ctx.fillStyle = wGrad;
    ctx.fillRect(0, surfaceY, CONFIG.WIDTH, floodH);

    // Rippling animated waterline
    ctx.strokeStyle = "rgba(175, 232, 240, 0.75)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 0; x <= CONFIG.WIDTH; x += 24) {
      const wy = surfaceY + Math.sin(this.time * 3.2 + x * 0.03) * 3;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();

    // Flowing horizontal current streaks inside floodwater
    ctx.fillStyle = "rgba(195, 240, 245, 0.22)";
    for (let i = 0; i < 14; i++) {
      const fx = ((i * 110 + this.time * 85) % (CONFIG.WIDTH + 120)) - 60;
      const fy = surfaceY + 14 + (i % 4) * Math.max(10, (floodH - 20) / 4);
      if (fy < CONFIG.HEIGHT - 6) {
        ctx.fillRect(fx, fy, 42, 2.5);
      }
    }

    // Overflow waterfalls & splash foam when water level is high
    if (this.waterLevel >= 0.6) {
      const overflowAlpha = Math.min(0.75, (this.waterLevel - 0.55) * 1.4);
      ctx.fillStyle = `rgba(120, 210, 224, ${overflowAlpha})`;
      // Left & right deck overflow streams pouring down
      ctx.fillRect(72, 68, 14, CONFIG.HEIGHT - 68);
      ctx.fillRect(CONFIG.WIDTH - 56, 68, 14, CONFIG.HEIGHT - 68);

      // Animated falling overflow streaks
      ctx.fillStyle = `rgba(220, 248, 252, ${overflowAlpha})`;
      for (let k = 0; k < 8; k++) {
        const sy = 68 + ((this.time * 220 + k * 90) % (CONFIG.HEIGHT - 80));
        ctx.fillRect(76, sy, 4, 24);
        ctx.fillRect(CONFIG.WIDTH - 52, sy + 18, 4, 24);
      }

      // Splash foam at water contact points
      ctx.fillStyle = "rgba(220, 245, 248, 0.6)";
      const splashR = 10 + Math.sin(this.time * 9) * 3;
      ctx.beginPath();
      ctx.arc(79, surfaceY, splashR, 0, Math.PI * 2);
      ctx.arc(CONFIG.WIDTH - 49, surfaceY, splashR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Submerged lever warning if water covers the control levers
    if (surfaceY < 626) {
      ctx.fillStyle = "rgba(15, 24, 31, 0.85)";
      ctx.beginPath();
      ctx.roundRect(246, 496, 350, 26, 6);
      ctx.fill();
      ctx.strokeStyle = "#ef6c57";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.font = "700 11px system-ui, sans-serif";
      ctx.fillStyle = "#ef6c57";
      ctx.fillText(
        "⚠ LEVERS SUBMERGED — CLOSE SLUICE FEED [D] TO DRAIN",
        421,
        513
      );
    }

    this._drawWaterGauge(ctx);
  }

  _drawWaterGauge(ctx) {
    const x = 640;
    const y = 556;
    const w = 240;
    const h = 44;

    ctx.fillStyle = "rgba(15, 24, 31, 0.86)";
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 7);
    ctx.fill();
    ctx.strokeStyle = this.waterStatus === "FLOODED" ? "#ef6c57" : "#364752";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = "700 10px system-ui, sans-serif";
    ctx.fillStyle = "#8fa3b0";
    ctx.fillText(`WATER LEVEL • ${this.waterStatus}`, x + 12, y + 16);

    ctx.textAlign = "right";
    ctx.fillStyle = "#4fc3f7";
    ctx.fillText(`+RISE IN ${Math.ceil(this.waterTimer)}s`, x + w - 12, y + 16);

    // Fill bar
    ctx.fillStyle = "#0e151a";
    ctx.fillRect(x + 12, y + 24, w - 24, 10);
    ctx.fillStyle = this.waterLevel >= 0.72 ? "#ef6c57" : "#4fa8c9";
    ctx.fillRect(x + 12, y + 24, (w - 24) * this.waterLevel, 10);
  }

  _drawNodeB(ctx) {
    if (this.level !== 2) return;

    const x = 90;
    const y = 240;
    const w = 152;
    const h = 112;
    const p = this.nodeB.pressure;
    const color = p >= 0.78 ? "#ef6c57" : p >= 0.35 ? "#3ec1b0" : "#4fa8c9";

    // Cross-feed steam pipe to primary valves
    ctx.strokeStyle = "#3e525c";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(x + w, y + 40);
    ctx.lineTo(290, 206);
    ctx.stroke();

    // Node B chamber housing
    ctx.fillStyle = "#1c272e";
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "700 10px system-ui, sans-serif";
    ctx.fillStyle = "#e6eef2";
    ctx.fillText("NODE B • AUX CHAMBER", x + w / 2, y + 20);

    // Node B mini gauge bar
    ctx.fillStyle = "#0e151a";
    ctx.fillRect(x + 18, y + 34, w - 36, 14);
    ctx.fillStyle = color;
    ctx.fillRect(x + 20, y + 36, (w - 40) * p, 10);

    ctx.font = "700 12px monospace";
    ctx.fillStyle = "#e6eef2";
    ctx.fillText(`${(p * 30).toFixed(1)} PSI`, x + w / 2, y + 72);

    ctx.font = "700 10px system-ui, sans-serif";
    ctx.fillStyle = color;
    ctx.fillText(`INTERCONNECTED • ${this.nodeB.status}`, x + w / 2, y + 92);
  }

  _drawGuidedObjectives(ctx) {
    if (this.level === 2) {
      const sterileCount = this.trays.filter((t) => t.state === "STERILE").length;
      const bothSafe =
        this.pressure >= 0.35 &&
        this.pressure < 0.78 &&
        this.nodeB.pressure >= 0.35 &&
        this.nodeB.pressure < 0.78;
      const x = 90;
      const y = 86;
      const w = 216;
      const h = 116;

      ctx.fillStyle = "rgba(15, 24, 31, 0.84)";
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.strokeStyle = "rgba(240, 183, 90, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.fillStyle = "#f0b75a";
      ctx.fillText("STAGE 2 • MULTI-NODE SQUALL", x + 12, y + 18);

      ctx.font = "11px system-ui, sans-serif";
      ctx.fillStyle = bothSafe ? "#3ec1b0" : "#e6eef2";
      ctx.fillText(
        `${bothSafe ? "✓" : "○"} Both Nodes in SAFE PSI`,
        x + 12,
        y + 44
      );
      ctx.fillStyle = sterileCount >= 3 ? "#3ec1b0" : "#e6eef2";
      ctx.fillText(
        `${sterileCount >= 3 ? "✓" : "○"} Sterilize Trays: ${sterileCount}/3`,
        x + 12,
        y + 68
      );
      ctx.fillStyle = "#8fa3b0";
      ctx.font = "10px system-ui, sans-serif";
      ctx.fillText("Storm gusts active! Balance valves.", x + 12, y + 94);
      return;
    }

    if (this.level !== 1) return;

    const sealed = this.levers[0].on;
    const inlet = this.valves[0].open;
    const cycleOn = this.levers[1].on;
    const pressureReady = this.pressure >= 0.72 || this.stageComplete;

    const steps = [
      { label: "Seal Hatch [A]", done: sealed || this.stageComplete },
      { label: "Open Steam In [Q]", done: inlet || pressureReady },
      { label: "Reach 72% PSI", done: pressureReady },
      { label: "Turn Cycle PWR On [S]", done: cycleOn || this.stageComplete },
      { label: "Finish Sterilization", done: this.stageComplete },
    ];

    const firstPending = steps.findIndex((s) => !s.done);

    const x = 90;
    const y = 86;
    const w = 216;
    const h = 158;

    ctx.fillStyle = "rgba(15, 24, 31, 0.82)";
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = this.stageComplete ? "#3ec1b0" : "rgba(62, 193, 176, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = "700 10px system-ui, sans-serif";
    ctx.fillStyle = "#3ec1b0";
    ctx.fillText("STAGE 1 • CALM WATER GUIDE", x + 12, y + 18);

    steps.forEach((s, i) => {
      const sy = y + 40 + i * 22;
      const isCurrent = i === firstPending;

      if (isCurrent) {
        ctx.fillStyle = "rgba(62, 193, 176, 0.14)";
        ctx.fillRect(x + 8, sy - 12, w - 16, 18);
      }

      ctx.font = isCurrent ? "700 11px system-ui, sans-serif" : "11px system-ui, sans-serif";
      ctx.fillStyle = s.done ? "#3ec1b0" : isCurrent ? "#e6eef2" : "#8fa3b0";
      const prefix = s.done ? "✓ " : isCurrent ? "▸ " : "○ ";
      ctx.fillText(prefix + s.label, x + 12, sy);
    });

    if (this.stageComplete) {
      ctx.fillStyle = "rgba(18, 50, 46, 0.9)";
      ctx.beginPath();
      ctx.roundRect(x, y + h + 10, w, 38, 7);
      ctx.fill();
      ctx.strokeStyle = "#3ec1b0";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.font = "700 11px system-ui, sans-serif";
      ctx.fillStyle = "#e6eef2";
      ctx.fillText("COMPLETE! Level 02 Unlocked", x + w / 2, y + h + 28);
      ctx.font = "10px system-ui, sans-serif";
      ctx.fillStyle = "#8fd9cf";
      ctx.fillText("Press Esc for Level Select", x + w / 2, y + h + 41);
    }
  }

  _drawStationBackdrop(ctx) {
    // Subtle dark vignette so the background monsoon paddy scene reads through
    ctx.fillStyle = "rgba(9, 15, 20, 0.56)";
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

    // Industrial steel framing girders (left, right, floor)
    ctx.fillStyle = "#182229";
    ctx.fillRect(0, 0, 70, CONFIG.HEIGHT);
    ctx.fillRect(CONFIG.WIDTH - 40, 0, 40, CONFIG.HEIGHT);
    ctx.fillRect(0, 520, CONFIG.WIDTH, CONFIG.HEIGHT - 520);

    // Concrete deck highlight edge
    ctx.fillStyle = "#2b3942";
    ctx.fillRect(0, 520, CONFIG.WIDTH, 6);

    // Top overhead gantry beam
    ctx.fillStyle = "#1b262e";
    ctx.fillRect(0, 0, CONFIG.WIDTH, 68);
    ctx.fillStyle = "#2c3d47";
    ctx.fillRect(0, 64, CONFIG.WIDTH, 4);
  }

  _drawPipes(ctx) {
    const drawPipe = (x1, y1, x2, y2, width = 18, active = false) => {
      ctx.strokeStyle = "#1d272e";
      ctx.lineWidth = width + 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = active ? "#5e8f96" : "#44545c";
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Animated pressure pulse inside active pipe
      if (active) {
        ctx.strokeStyle = "rgba(210, 245, 248, 0.45)";
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 16]);
        ctx.lineDashOffset = -this.time * 75;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    };

    const inletOn = this.valves[0].open;
    const bleedOn = this.valves[1].open;
    const ventOn = this.valves[2].open;

    // Left steam inlet pipe
    drawPipe(70, 206, 420, 206, 20, inletOn);
    // Left lower bleed pipe
    drawPipe(70, 368, 420, 368, 16, bleedOn);
    // Right exhaust vent pipe
    drawPipe(860, 206, 960, 206, 20, ventOn);
    drawPipe(960, 206, 960, 68, 20, ventOn);
  }

  _drawCentralAutoclave(ctx) {
    const cx = 640;
    const cy = 326;
    const w = 440;
    const h = 330;
    const x = cx - w / 2;
    const y = cy - h / 2;

    // Support legs
    ctx.fillStyle = "#222e36";
    ctx.fillRect(x + 48, y + h - 10, 38, 46);
    ctx.fillRect(x + w - 86, y + h - 10, 38, 46);

    // Outer steel pressure vessel body
    const bodyGrad = ctx.createLinearGradient(x, y, x, y + h);
    bodyGrad.addColorStop(0, "#667882");
    bodyGrad.addColorStop(0.28, "#43535c");
    bodyGrad.addColorStop(0.85, "#253036");
    bodyGrad.addColorStop(1, "#192226");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 36);
    ctx.fill();

    ctx.strokeStyle = "#161f24";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Brass structural bands
    ctx.fillStyle = "#a6854d";
    ctx.fillRect(x + 56, y + 6, 12, h - 12);
    ctx.fillRect(x + w - 68, y + 6, 12, h - 12);

    // Top readout panel (PSI, TEMP, STATUS)
    const panelW = 280;
    const panelH = 62;
    const px = cx - panelW / 2;
    const py = y - 48;
    ctx.fillStyle = "#11181d";
    ctx.beginPath();
    ctx.roundRect(px, py, panelW, panelH, 8);
    ctx.fill();
    ctx.strokeStyle = "#3a4c56";
    ctx.lineWidth = 2;
    ctx.stroke();

    const psi = (this.pressure * 30).toFixed(1);
    const temp = Math.round(this.temp);

    ctx.textAlign = "center";
    ctx.font = "600 10px system-ui, sans-serif";
    ctx.fillStyle = "#8fa3b0";
    ctx.fillText("PRESSURE", px + 56, py + 18);
    ctx.fillText("TEMP", px + 140, py + 18);
    ctx.fillText("STATUS", px + 226, py + 18);

    ctx.font = "700 17px monospace";
    ctx.fillStyle = this.pressure > 0.78 ? "#ef6c57" : "#3ec1b0";
    ctx.fillText(`${psi} PSI`, px + 56, py + 43);

    ctx.fillStyle = "#f0b75a";
    ctx.fillText(`${temp}°C`, px + 140, py + 43);

    const statusColor =
      this.status === "STERILIZING"
        ? "#3ec1b0"
        : this.status === "PRESSURIZING"
          ? "#f0b75a"
          : this.status === "VENTING"
            ? "#4fc3f7"
            : "#9fb3be";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.fillStyle = statusColor;
    ctx.fillText(this.status, px + 226, py + 42);

    // Circular hatch door
    const doorR = 126;
    ctx.fillStyle = "#2b363d";
    ctx.beginPath();
    ctx.arc(cx, cy + 4, doorR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = this.levers[0].on ? "#3ec1b0" : "#6c7f8a";
    ctx.lineWidth = 6;
    ctx.stroke();

    // Radial locking bolts
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const bx = cx + Math.cos(a) * (doorR - 14);
      const by = cy + 4 + Math.sin(a) * (doorR - 14);
      ctx.fillStyle = "#95a7b0";
      ctx.beginPath();
      ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Inner viewing porthole
    const glassR = 72;
    const glassGrad = ctx.createRadialGradient(cx, cy - 8, 8, cx, cy + 4, glassR);
    if (this.status === "STERILIZING") {
      glassGrad.addColorStop(0, "rgba(255, 204, 128, 0.55)");
      glassGrad.addColorStop(1, "#18282e");
    } else {
      glassGrad.addColorStop(0, `rgba(140, 205, 215, ${0.18 + this.pressure * 0.25})`);
      glassGrad.addColorStop(1, "#101a20");
    }
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, glassR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#b08d57";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Show loaded tray count inside porthole
    const loadedCount = this.trays.filter((t) => t.loaded).length;
    ctx.fillStyle = "rgba(230, 238, 242, 0.85)";
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.fillText(
      loadedCount > 0 ? `${loadedCount} TRAY${loadedCount > 1 ? "S" : ""} INSIDE` : "CHAMBER EMPTY",
      cx,
      cy + 8
    );

    // Cycle progress bar under hatch
    const barW = 160;
    const barX = cx - barW / 2;
    const barY = cy + 94;
    ctx.fillStyle = "#10171c";
    ctx.fillRect(barX, barY, barW, 8);
    ctx.fillStyle = "#3ec1b0";
    ctx.fillRect(barX, barY, barW * this.cycleProgress, 8);
  }

  _drawPressureMeter(ctx) {
    const x = 900;
    const y = 266;
    const w = 68;
    const h = 236;

    // Zone thresholds (0..1)
    const lowEnd = 0.35;
    const safeEnd = 0.78;
    const zone =
      this.pressure >= safeEnd
        ? "CRITICAL"
        : this.pressure >= lowEnd
          ? "SAFE"
          : "LOW";
    const zoneColor =
      zone === "CRITICAL" ? "#ef6c57" : zone === "SAFE" ? "#3ec1b0" : "#4fa8c9";

    // Outer housing
    ctx.fillStyle = "#162027";
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle =
      zone === "CRITICAL"
        ? `rgba(239, 108, 87, ${0.55 + Math.sin(this.time * 10) * 0.45})`
        : "#364752";
    ctx.lineWidth = zone === "CRITICAL" ? 2.5 : 2;
    ctx.stroke();

    // Header label
    ctx.textAlign = "center";
    ctx.font = "700 9px system-ui, sans-serif";
    ctx.fillStyle = "#8fa3b0";
    ctx.fillText("PRESSURE", x + w / 2, y + 16);

    // Inner meter track
    const tx = x + 16;
    const ty = y + 26;
    const tw = 22;
    const th = 166;

    const critH = th * (1 - safeEnd);
    const safeH = th * (safeEnd - lowEnd);
    const lowH = th * lowEnd;

    // Zone backgrounds (top = CRITICAL, mid = SAFE, bottom = LOW)
    ctx.fillStyle = "rgba(239, 108, 87, 0.25)";
    ctx.fillRect(tx, ty, tw, critH);
    ctx.fillStyle = "rgba(62, 193, 176, 0.22)";
    ctx.fillRect(tx, ty + critH, tw, safeH);
    ctx.fillStyle = "rgba(79, 168, 201, 0.22)";
    ctx.fillRect(tx, ty + critH + safeH, tw, lowH);

    // Active filled pressure level
    const fillH = Math.max(2, th * this.pressure);
    ctx.fillStyle = zoneColor;
    ctx.fillRect(tx + 3, ty + th - fillH, tw - 6, fillH);

    // Track border
    ctx.strokeStyle = "#2b3b45";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tx, ty, tw, th);

    // Zone labels on right side
    ctx.textAlign = "left";
    ctx.font = "700 8px system-ui, sans-serif";
    ctx.fillStyle = "#ef6c57";
    ctx.fillText("CRIT", tx + tw + 4, ty + critH * 0.5 + 3);
    ctx.fillStyle = "#3ec1b0";
    ctx.fillText("SAFE", tx + tw + 4, ty + critH + safeH * 0.5 + 3);
    ctx.fillStyle = "#4fa8c9";
    ctx.fillText("LOW", tx + tw + 4, ty + critH + safeH + lowH * 0.5 + 3);

    // Bottom zone status badge & PSI readout
    ctx.textAlign = "center";
    ctx.font = "700 11px monospace";
    ctx.fillStyle = "#e6eef2";
    ctx.fillText(`${(this.pressure * 30).toFixed(1)}`, x + w / 2, y + h - 22);
    ctx.font = "700 9px system-ui, sans-serif";
    ctx.fillStyle = zoneColor;
    ctx.fillText(zone, x + w / 2, y + h - 9);
  }

  _drawValves(ctx) {
    for (const v of this.valves) {
      const isHovered = this.hovered === v.id;
      ctx.save();
      ctx.translate(v.x, v.y);

      // Hover highlight ring
      if (isHovered) {
        ctx.strokeStyle = "rgba(230, 238, 242, 0.7)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, v.r + 12, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Backing collar
      ctx.fillStyle = "#1e2930";
      ctx.beginPath();
      ctx.arc(0, 0, v.r + 7, 0, Math.PI * 2);
      ctx.fill();

      // Rotating handwheel
      ctx.rotate(v.angle);
      ctx.strokeStyle = v.color;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, v.r, 0, Math.PI * 2);
      ctx.stroke();

      // Spokes
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * v.r, Math.sin(a) * v.r);
        ctx.stroke();
      }

      // Center brass nut
      ctx.fillStyle = "#c9a76a";
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Label & state pill with live pressure effect
      ctx.textAlign = "center";
      ctx.font = "700 11px system-ui, sans-serif";
      ctx.fillStyle = "#e6eef2";
      ctx.fillText(`${v.label} [${v.key}]`, v.x, v.y + v.r + 22);
      ctx.font = "600 10px system-ui, sans-serif";
      const effect =
        v.id === "inlet" ? "+PSI" : v.id === "bleed" ? "−PSI" : "−−PSI";
      ctx.fillStyle = v.open ? "#3ec1b0" : "#8fa3b0";
      ctx.fillText(v.open ? `OPEN (${effect})` : "CLOSED", v.x, v.y + v.r + 36);
    }
  }

  _drawConsoleAndLevers(ctx) {
    // Control console panel
    ctx.fillStyle = "#1f2a31";
    ctx.beginPath();
    ctx.roundRect(226, 538, 390, 134, 10);
    ctx.fill();
    ctx.strokeStyle = "#364752";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.fillStyle = "#8fa3b0";
    ctx.fillText("CONTROL CONSOLE", 246, 558);

    for (const l of this.levers) {
      const isHovered = this.hovered === l.id;

      // Lever slot
      ctx.fillStyle = "#0e151a";
      ctx.beginPath();
      ctx.roundRect(l.x - 10, l.y - 30, 20, 56, 6);
      ctx.fill();

      // Lever handle position (up = ON, down = OFF)
      const handleY = l.y + 18 - l.anim * 38;
      ctx.strokeStyle = "#95a7b0";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(l.x, handleY);
      ctx.stroke();

      // Handle grip
      ctx.fillStyle = l.on ? l.color : "#5e6e78";
      ctx.beginPath();
      ctx.roundRect(l.x - 20, handleY - 9, 40, 18, 6);
      ctx.fill();
      ctx.strokeStyle = isHovered ? "#e6eef2" : "#10171c";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Status LED
      ctx.fillStyle = l.on ? l.color : "#2f3d45";
      ctx.beginPath();
      ctx.arc(l.x, l.y + 38, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Label with key badge
      ctx.textAlign = "center";
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.fillStyle = "#d9e4ea";
      ctx.fillText(`${l.label} [${l.key}]`, l.x, l.y + 56);
    }
  }

  _drawTrayRack(ctx) {
    const rx = 1010;
    const ry = 250;
    const rw = 210;
    const rh = 304;

    // Rack frame
    ctx.fillStyle = "#1c262d";
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 10);
    ctx.fill();
    ctx.strokeStyle = "#364752";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.fillStyle = "#d9e4ea";
    ctx.fillText("SEALED TRAYS", rx + rw / 2, ry + 26);

    for (const t of this.trays) {
      const isHovered = this.hovered === t.id;
      const bg =
        t.state === "STERILE"
          ? "#1e3d3a"
          : t.loaded
            ? "#243a47"
            : "#2a353d";
      const accent =
        t.state === "STERILE"
          ? "#3ec1b0"
          : t.loaded
            ? "#4fc3f7"
            : "#b08d57";

      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(t.x, t.y, t.w, t.h, 7);
      ctx.fill();
      ctx.strokeStyle = isHovered ? "#e6eef2" : accent;
      ctx.lineWidth = isHovered ? 2.5 : 2;
      ctx.stroke();

      // Side latch clips
      ctx.fillStyle = "#8fa3b0";
      ctx.fillRect(t.x - 4, t.y + 14, 6, 20);
      ctx.fillRect(t.x + t.w - 2, t.y + 14, 6, 20);

      // Tray ID, key badge & status
      ctx.textAlign = "left";
      ctx.font = "700 13px monospace";
      ctx.fillStyle = "#e6eef2";
      ctx.fillText(`${t.id} [${t.key}]`, t.x + 12, t.y + 24);

      ctx.textAlign = "right";
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.fillStyle = accent;
      ctx.fillText(t.state, t.x + t.w - 14, t.y + 23);

      // Individual tray sterilization progress bar
      const pbx = t.x + 12;
      const pby = t.y + 34;
      const pbw = t.w - 24;
      const pbh = 6;
      ctx.fillStyle = "#10171c";
      ctx.fillRect(pbx, pby, pbw, pbh);
      ctx.fillStyle = t.state === "STERILE" ? "#3ec1b0" : "#4fc3f7";
      ctx.fillRect(pbx, pby, pbw * (t.progress || 0), pbh);
    }

    // Small instruction note
    ctx.textAlign = "center";
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillStyle = "#8fa3b0";
    const sealed = this.levers[0].on;
    ctx.fillText(
      sealed ? "Unseal hatch to swap" : "Click tray to load/unload",
      rx + rw / 2,
      ry + rh + 20
    );
  }

  _drawSteam(ctx) {
    for (const p of this.steam) {
      const a = (p.life / p.maxLife) * 0.35;
      ctx.fillStyle = `rgba(220, 238, 242, ${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawTopTitleBar(ctx) {
    ctx.textAlign = "left";
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.fillStyle = "#e6eef2";
    ctx.fillText("MONSOON AUTOCLAVE", 96, 40);

    ctx.font = "12px system-ui, sans-serif";
    ctx.fillStyle = "#8fa3b0";
    ctx.fillText(
      "Click or use keys: Q/W/E Valves  •  A/S/D Levers  •  1–4 Trays  •  R Quick-Vent  •  Space Pause",
      322,
      39
    );
  }
}
