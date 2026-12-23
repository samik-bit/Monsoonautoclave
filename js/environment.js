import { CONFIG } from "./config.js";

/**
 * 2D Hillside Paddy Sluice Environment:
 * - Monsoon sky, drifting mist, distant hills, lightning, parallax rain
 * - Stepped paddy terraces with stone bunds, water reflections, and swaying rice
 * - Water channels, cascades, and interactive sluice gates
 * - Hillside autoclave machines with pressure gauges, pipes, and steam plumes
 */
export class MonsoonEnvironment {
  constructor() {
    this.time = 0;

    // Lightning state
    this.lightningTimer = 4 + Math.random() * 5;
    this.lightningAlpha = 0;

    // Raindrops (layered for depth)
    this.rain = Array.from({ length: 180 }, () => this._createDrop(true));

    // Ripples on paddy water
    this.ripples = [];

    // Steam particles emitted by autoclaves
    this.steam = [];

    // Clouds / mist bands
    this.mistBands = [
      { x: -100, y: 175, w: 520, h: 46, speed: 10, alpha: 0.2 },
      { x: 420, y: 205, w: 600, h: 52, speed: 7, alpha: 0.16 },
      { x: 880, y: 165, w: 460, h: 40, speed: 12, alpha: 0.14 },
      { x: 180, y: 270, w: 580, h: 44, speed: 5, alpha: 0.12 },
    ];

    // Stepped paddy terraces (from highest/back to lowest/front)
    this.terraces = [
      { y: 315, height: 68, left: 0, right: 980, waterColor: "#24474e", soilColor: "#33392b", riceCount: 28, seed: 1.1 },
      { y: 382, height: 80, left: 0, right: 1120, waterColor: "#204148", soilColor: "#2d3326", riceCount: 34, seed: 2.3 },
      { y: 460, height: 92, left: 0, right: 1280, waterColor: "#1d3b42", soilColor: "#282e22", riceCount: 40, seed: 3.7 },
      { y: 550, height: 102, left: 0, right: 1280, waterColor: "#19333a", soilColor: "#23281d", riceCount: 46, seed: 5.2 },
      { y: 650, height: 70, left: 0, right: 1280, waterColor: "#152b31", soilColor: "#1c2118", riceCount: 42, seed: 6.8 },
    ];

    // Interactive sluice gates on the main hillside channels
    this.sluiceGates = [
      { id: 1, x: 350, y: 365, w: 46, h: 38, open: true, openAnim: 1, label: "Sluice 1" },
      { id: 2, x: 640, y: 443, w: 48, h: 40, open: true, openAnim: 1, label: "Sluice 2" },
      { id: 3, x: 920, y: 533, w: 50, h: 42, open: false, openAnim: 0, label: "Sluice 3" },
    ];

    // Hillside autoclave machines on stone/concrete pads
    this.autoclaves = [
      { id: 1, x: 165, y: 274, w: 124, h: 74, pressure: 0.62, targetPressure: 0.72, venting: false, ventTimer: 0, label: "AC-01" },
      { id: 2, x: 830, y: 352, w: 132, h: 78, pressure: 0.84, targetPressure: 0.88, venting: false, ventTimer: 0, label: "AC-02" },
      { id: 3, x: 430, y: 512, w: 138, h: 82, pressure: 0.45, targetPressure: 0.65, venting: false, ventTimer: 0, label: "AC-03" },
    ];
  }

  _createDrop(randomY = false) {
    const depth = Math.random(); // 0 = far, 1 = near
    return {
      x: Math.random() * (CONFIG.WIDTH + 260) - 100,
      y: randomY ? Math.random() * CONFIG.HEIGHT : -20 - Math.random() * 80,
      len: 10 + depth * 18,
      speed: 420 + depth * 420,
      alpha: 0.14 + depth * 0.28,
      depth,
    };
  }

  update(dt, input) {
    this.time += dt;

    // Handle pointer clicks on sluice gates and autoclaves
    if (input.pointer.justPressed) {
      this._handleClick(input.pointer.x, input.pointer.y);
    }

    // Keyboard shortcuts: 1-3 toggle sluice gates, E vents all autoclaves
    if (input.wasKeyPressed("Digit1")) this._toggleGate(0);
    if (input.wasKeyPressed("Digit2")) this._toggleGate(1);
    if (input.wasKeyPressed("Digit3")) this._toggleGate(2);
    if (input.wasKeyPressed("KeyE")) {
      for (const ac of this.autoclaves) this._triggerVent(ac);
    }

    // Update mist bands
    for (const band of this.mistBands) {
      band.x += band.speed * dt;
      if (band.x > CONFIG.WIDTH + 120) {
        band.x = -band.w - 60;
      }
    }

    // Update lightning
    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningAlpha = 0.28 + Math.random() * 0.2;
      this.lightningTimer = 5 + Math.random() * 8;
    }
    this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 1.4);

    // Update rain
    const windX = -150;
    for (let i = 0; i < this.rain.length; i++) {
      const d = this.rain[i];
      d.x += windX * dt * (0.6 + d.depth * 0.6);
      d.y += d.speed * dt;

      if (d.y > CONFIG.HEIGHT + 20 || d.x < -140) {
        // Occasionally spawn a ripple in a terrace
        if (Math.random() < 0.22 && d.y > 320 && d.x > 0 && d.x < CONFIG.WIDTH) {
          this.ripples.push({
            x: Math.random() * CONFIG.WIDTH,
            y: 330 + Math.random() * (CONFIG.HEIGHT - 340),
            r: 2,
            maxR: 12 + Math.random() * 14,
            alpha: 0.45,
          });
        }
        this.rain[i] = this._createDrop(false);
      }
    }

    // Update ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += dt * 28;
      rp.alpha = Math.max(0, 0.45 * (1 - rp.r / rp.maxR));
      if (rp.r >= rp.maxR) {
        this.ripples.splice(i, 1);
      }
    }

    // Smoothly animate sluice gates
    for (const gate of this.sluiceGates) {
      const target = gate.open ? 1 : 0;
      gate.openAnim += (target - gate.openAnim) * Math.min(1, dt * 6);
    }

    // Update autoclaves & spawn steam
    for (const ac of this.autoclaves) {
      if (ac.venting) {
        ac.ventTimer -= dt;
        ac.pressure = Math.max(0.18, ac.pressure - dt * 0.45);
        if (Math.random() < 0.85) {
          this._spawnSteam(ac, 1.8);
        }
        if (ac.ventTimer <= 0) {
          ac.venting = false;
        }
      } else {
        ac.pressure += (ac.targetPressure - ac.pressure) * dt * 0.35;
        ac.pressure += Math.sin(this.time * 1.4 + ac.id) * 0.0012;
        if (Math.random() < 0.25 + ac.pressure * 0.2) {
          this._spawnSteam(ac, 1.0);
        }
      }
    }

    // Update steam particles
    for (let i = this.steam.length - 1; i >= 0; i--) {
      const p = this.steam[i];
      p.x += (p.vx - 18) * dt; // drift with monsoon breeze
      p.y += p.vy * dt;
      p.r += dt * p.grow;
      p.life -= dt;
      if (p.life <= 0) {
        this.steam.splice(i, 1);
      }
    }
  }

  _handleClick(x, y) {
    for (let i = 0; i < this.sluiceGates.length; i++) {
      const g = this.sluiceGates[i];
      if (x >= g.x - 6 && x <= g.x + g.w + 6 && y >= g.y - 26 && y <= g.y + g.h + 6) {
        this._toggleGate(i);
        return;
      }
    }
    for (const ac of this.autoclaves) {
      if (x >= ac.x && x <= ac.x + ac.w && y >= ac.y - 18 && y <= ac.y + ac.h) {
        this._triggerVent(ac);
        return;
      }
    }
  }

  _toggleGate(index) {
    const gate = this.sluiceGates[index];
    if (gate) gate.open = !gate.open;
  }

  _triggerVent(ac) {
    ac.venting = true;
    ac.ventTimer = 1.6;
  }

  _spawnSteam(ac, power) {
    this.steam.push({
      x: ac.x + ac.w - 18 + (Math.random() - 0.5) * 6,
      y: ac.y - 18,
      vx: (Math.random() - 0.5) * 14,
      vy: -(38 + Math.random() * 26) * power,
      r: 5 + Math.random() * 6,
      grow: 18 + Math.random() * 14,
      life: 1.1 + Math.random() * 0.7,
      maxLife: 1.8,
      alpha: Math.min(0.45, 0.22 * power),
    });
  }

  render(ctx) {
    this._drawSky(ctx);
    this._drawDistantHills(ctx);
    this._drawMist(ctx);
    this._drawTerraces(ctx);
    this._drawChannelsAndCascades(ctx);
    this._drawRipples(ctx);
    this._drawSluiceGates(ctx);
    this._drawAutoclaves(ctx);
    this._drawSteam(ctx);
    this._drawRain(ctx);
    this._drawHudHint(ctx);
  }

  _drawSky(ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 340);
    grad.addColorStop(0, "#101b24");
    grad.addColorStop(0.45, "#1c313b");
    grad.addColorStop(1, "#304a52");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

    // Subtle storm cloud bands
    ctx.fillStyle = "rgba(10, 18, 24, 0.32)";
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 390 + this.time * (4 + i)) % (CONFIG.WIDTH + 400)) - 200;
      const cy = 50 + (i % 2) * 38;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 240, 44, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lightning flash overlay on sky
    if (this.lightningAlpha > 0) {
      ctx.fillStyle = `rgba(195, 228, 240, ${this.lightningAlpha})`;
      ctx.fillRect(0, 0, CONFIG.WIDTH, 340);
    }
  }

  _drawDistantHills(ctx) {
    // Far ridge
    ctx.fillStyle = "#1a2d34";
    ctx.beginPath();
    ctx.moveTo(0, 320);
    ctx.lineTo(0, 195);
    ctx.quadraticCurveTo(180, 110, 360, 175);
    ctx.quadraticCurveTo(560, 235, 760, 145);
    ctx.quadraticCurveTo(990, 70, 1280, 165);
    ctx.lineTo(1280, 320);
    ctx.closePath();
    ctx.fill();

    // Mid ridge
    ctx.fillStyle = "#1f3738";
    ctx.beginPath();
    ctx.moveTo(0, 340);
    ctx.lineTo(0, 235);
    ctx.quadraticCurveTo(240, 170, 480, 225);
    ctx.quadraticCurveTo(720, 275, 960, 195);
    ctx.quadraticCurveTo(1140, 145, 1280, 210);
    ctx.lineTo(1280, 340);
    ctx.closePath();
    ctx.fill();
  }

  _drawMist(ctx) {
    for (const band of this.mistBands) {
      const grad = ctx.createRadialGradient(
        band.x + band.w / 2,
        band.y,
        12,
        band.x + band.w / 2,
        band.y,
        band.w / 2
      );
      grad.addColorStop(0, `rgba(185, 214, 218, ${band.alpha})`);
      grad.addColorStop(1, "rgba(185, 214, 218, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(band.x + band.w / 2, band.y, band.w / 2, band.h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawTerraces(ctx) {
    for (const t of this.terraces) {
      // Water surface of terrace
      const wGrad = ctx.createLinearGradient(0, t.y, 0, t.y + t.height);
      wGrad.addColorStop(0, t.waterColor);
      wGrad.addColorStop(1, "#12262c");
      ctx.fillStyle = wGrad;
      ctx.fillRect(t.left, t.y, CONFIG.WIDTH, t.height);

      // Subtle sky reflection sheen across the water
      ctx.fillStyle = "rgba(155, 200, 205, 0.05)";
      for (let s = 0; s < 3; s++) {
        const sx = ((s * 420 + this.time * 18 * (s + 1)) % (CONFIG.WIDTH + 180)) - 90;
        ctx.fillRect(sx, t.y + 10 + s * 18, 130, 3);
      }

      // Stone bund / retaining wall at top edge of terrace
      ctx.fillStyle = t.soilColor;
      ctx.fillRect(t.left, t.y - 10, CONFIG.WIDTH, 14);

      // Mossy highlight line along bund crest
      ctx.fillStyle = "#3f5f3c";
      ctx.fillRect(t.left, t.y - 11, CONFIG.WIDTH, 4);

      // Individual stone blocks for texture
      ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
      for (let bx = 0; bx < CONFIG.WIDTH; bx += 36) {
        ctx.fillRect(bx, t.y - 7, 2, 10);
      }

      // Swaying paddy rice clusters
      this._drawRiceRows(ctx, t);
    }
  }

  _drawRiceRows(ctx, t) {
    const step = CONFIG.WIDTH / t.riceCount;
    ctx.strokeStyle = "#4f7d47";
    ctx.lineWidth = 2;

    for (let i = 0; i < t.riceCount; i++) {
      const rx = i * step + ((i * 19) % 14) + 6;
      // Leave space where main sluice channels cut through
      if (
        Math.abs(rx - 373) < 34 ||
        Math.abs(rx - 664) < 36 ||
        Math.abs(rx - 945) < 36
      ) {
        continue;
      }

      const ry = t.y + 22 + ((i * 23) % Math.max(18, t.height - 34));
      const sway = Math.sin(this.time * 2.6 + i * 0.7 + t.seed) * 4;

      for (let b = -1; b <= 1; b++) {
        ctx.beginPath();
        ctx.moveTo(rx + b * 4, ry);
        ctx.quadraticCurveTo(rx + b * 5 + sway * 0.5, ry - 10, rx + b * 8 + sway, ry - 18);
        ctx.stroke();
      }
    }
  }

  _drawChannelsAndCascades(ctx) {
    // Upper stone feeder channel along the ridge
    ctx.fillStyle = "#263238";
    ctx.fillRect(0, 298, CONFIG.WIDTH, 18);
    this._drawFlowingWater(ctx, 0, 302, CONFIG.WIDTH, 10, true, 1);

    // Vertical sluice spillways down between terraces
    const spillways = [
      { x: 350, y: 312, w: 46, h: 156, flow: this.sluiceGates[0].openAnim },
      { x: 640, y: 382, w: 48, h: 176, flow: this.sluiceGates[1].openAnim },
      { x: 920, y: 460, w: 50, h: 205, flow: this.sluiceGates[2].openAnim },
    ];

    for (const sp of spillways) {
      // Stone channel frame
      ctx.fillStyle = "#202b30";
      ctx.fillRect(sp.x - 6, sp.y, sp.w + 12, sp.h);

      // Water stream inside spillway
      const alpha = 0.25 + sp.flow * 0.7;
      ctx.fillStyle = `rgba(62, 168, 178, ${alpha})`;
      ctx.fillRect(sp.x, sp.y, sp.w, sp.h);

      // Animated falling streaks
      if (sp.flow > 0.05) {
        ctx.fillStyle = `rgba(195, 240, 245, ${0.45 * sp.flow})`;
        for (let k = 0; k < 6; k++) {
          const sy = sp.y + ((this.time * (130 + 90 * sp.flow) + k * 34) % sp.h);
          const sx = sp.x + 6 + ((k * 13) % (sp.w - 14));
          ctx.fillRect(sx, sy, 3, Math.min(20, sp.y + sp.h - sy));
        }

        // Splash foam at base
        const foamY = sp.y + sp.h - 4;
        ctx.fillStyle = `rgba(215, 245, 248, ${0.55 * sp.flow})`;
        for (let f = 0; f < 5; f++) {
          const fx = sp.x + 6 + f * (sp.w - 12) / 4;
          const r = 4 + Math.sin(this.time * 8 + f) * 2;
          ctx.beginPath();
          ctx.arc(fx, foamY, r * sp.flow, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  _drawFlowingWater(ctx, x, y, w, h, horizontal, flow) {
    ctx.fillStyle = `rgba(54, 152, 162, ${0.45 + 0.45 * flow})`;
    ctx.fillRect(x, y, w, h);

    if (horizontal && flow > 0.05) {
      ctx.fillStyle = `rgba(190, 236, 242, ${0.4 * flow})`;
      for (let i = 0; i < 16; i++) {
        const fx = ((i * 95 + this.time * 90) % w) + x;
        ctx.fillRect(fx, y + 3, 28, 2);
      }
    }
  }

  _drawRipples(ctx) {
    ctx.strokeStyle = "rgba(190, 230, 235, 0.45)";
    ctx.lineWidth = 1.2;
    for (const rp of this.ripples) {
      ctx.globalAlpha = rp.alpha;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  _drawSluiceGates(ctx) {
    for (const g of this.sluiceGates) {
      // Gate frame pillars
      ctx.fillStyle = "#37474f";
      ctx.fillRect(g.x - 6, g.y - 22, 6, g.h + 24);
      ctx.fillRect(g.x + g.w, g.y - 22, 6, g.h + 24);
      ctx.fillRect(g.x - 8, g.y - 24, g.w + 16, 6);

      // Sliding iron/wood shutter
      const lift = g.openAnim * (g.h - 10);
      ctx.fillStyle = "#5c4033";
      ctx.fillRect(g.x, g.y - lift, g.w, g.h - 6);
      ctx.strokeStyle = "#2b1d17";
      ctx.lineWidth = 2;
      ctx.strokeRect(g.x, g.y - lift, g.w, g.h - 6);

      // Iron crossbars
      ctx.fillStyle = "#263238";
      ctx.fillRect(g.x, g.y - lift + 8, g.w, 3);
      ctx.fillRect(g.x, g.y - lift + 20, g.w, 3);

      // Status indicator dot on crossbar
      ctx.fillStyle = g.open ? "#3ec1b0" : "#e07a5f";
      ctx.beginPath();
      ctx.arc(g.x + g.w / 2, g.y - 21, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Label
      ctx.fillStyle = "rgba(230, 238, 242, 0.85)";
      ctx.font = "11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(g.open ? "OPEN" : "SHUT", g.x + g.w / 2, g.y - 30);
    }
  }

  _drawAutoclaves(ctx) {
    for (const ac of this.autoclaves) {
      // Concrete mounting pad
      ctx.fillStyle = "#2f383d";
      ctx.fillRect(ac.x - 10, ac.y + ac.h - 8, ac.w + 20, 14);
      ctx.fillStyle = "#414d54";
      ctx.fillRect(ac.x - 10, ac.y + ac.h - 8, ac.w + 20, 3);

      // Exhaust steam stack
      ctx.fillStyle = "#3a464d";
      ctx.fillRect(ac.x + ac.w - 24, ac.y - 20, 12, 26);
      ctx.fillStyle = "#607d8b";
      ctx.fillRect(ac.x + ac.w - 26, ac.y - 22, 16, 4);

      // Water feed pipe down into terrace
      ctx.strokeStyle = "#4f626b";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(ac.x + ac.w - 14, ac.y + ac.h - 24);
      ctx.lineTo(ac.x + ac.w + 18, ac.y + ac.h - 24);
      ctx.lineTo(ac.x + ac.w + 18, ac.y + ac.h + 10);
      ctx.stroke();

      // Main cylindrical pressure chamber
      const bodyGrad = ctx.createLinearGradient(ac.x, ac.y, ac.x, ac.y + ac.h - 6);
      bodyGrad.addColorStop(0, "#7c8d94");
      bodyGrad.addColorStop(0.35, "#4d5e66");
      bodyGrad.addColorStop(1, "#2a353b");
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(ac.x, ac.y, ac.w, ac.h - 6, 14);
      ctx.fill();
      ctx.strokeStyle = "#1c2429";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Brass/steel reinforcement bands
      ctx.fillStyle = "#b08d57";
      ctx.fillRect(ac.x + 28, ac.y, 6, ac.h - 6);
      ctx.fillRect(ac.x + ac.w - 40, ac.y, 6, ac.h - 6);

      // Circular hatch door
      const hatchX = ac.x + 56;
      const hatchY = ac.y + (ac.h - 6) / 2;
      ctx.fillStyle = "#333f45";
      ctx.beginPath();
      ctx.arc(hatchX, hatchY, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#90a4ae";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Valve wheel on hatch
      ctx.strokeStyle = "#c96f4b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hatchX, hatchY, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hatchX - 10, hatchY);
      ctx.lineTo(hatchX + 10, hatchY);
      ctx.moveTo(hatchX, hatchY - 10);
      ctx.lineTo(hatchX, hatchY + 10);
      ctx.stroke();

      // Pressure dial gauge
      const gx = ac.x + ac.w - 22;
      const gy = ac.y + 22;
      ctx.fillStyle = "#e6eef2";
      ctx.beginPath();
      ctx.arc(gx, gy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1c2429";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Animated gauge needle
      const angle = Math.PI * 0.8 + ac.pressure * Math.PI * 1.4;
      ctx.strokeStyle = ac.pressure > 0.78 ? "#d94f3d" : "#223038";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(angle) * 7, gy + Math.sin(angle) * 7);
      ctx.stroke();

      // Status lamp
      const lampColor = ac.venting
        ? "#4fc3f7"
        : ac.pressure > 0.78
          ? "#ef6c57"
          : "#3ec1b0";
      ctx.fillStyle = lampColor;
      ctx.beginPath();
      ctx.arc(ac.x + 16, ac.y + 16, 4, 0, Math.PI * 2);
      ctx.fill();

      // Label
      ctx.fillStyle = "rgba(230, 238, 242, 0.9)";
      ctx.font = "600 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(ac.label, hatchX, ac.y + ac.h + 15);
    }
  }

  _drawSteam(ctx) {
    for (const p of this.steam) {
      const a = (p.life / p.maxLife) * p.alpha;
      ctx.fillStyle = `rgba(220, 235, 238, ${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawRain(ctx) {
    ctx.strokeStyle = "rgba(195, 224, 232, 0.35)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (const d of this.rain) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.len * 0.32, d.y + d.len);
    }
    ctx.stroke();
  }

  _drawHudHint(ctx) {
    ctx.fillStyle = "rgba(11, 16, 20, 0.62)";
    ctx.beginPath();
    ctx.roundRect(14, CONFIG.HEIGHT - 38, 462, 26, 6);
    ctx.fill();

    ctx.fillStyle = "rgba(230, 238, 242, 0.86)";
    ctx.font = "12px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(
      "Click Sluice Gates (or 1–3) to toggle flow  •  Click Autoclaves (or E) to vent steam",
      24,
      CONFIG.HEIGHT - 21
    );
  }
}
