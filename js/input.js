import { CONFIG } from "./config.js";

/**
 * Keyboard and pointer input manager mapped to logical canvas coordinates.
 */
export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keysDown = new Set();
    this.keysPressed = new Set();

    this.pointer = {
      x: CONFIG.WIDTH / 2,
      y: CONFIG.HEIGHT / 2,
      isDown: false,
      justPressed: false,
    };

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener("keydown", (e) => {
      if (!this.keysDown.has(e.code)) {
        this.keysPressed.add(e.code);
      }
      this.keysDown.add(e.code);
    });

    window.addEventListener("keyup", (e) => {
      this.keysDown.delete(e.code);
    });

    window.addEventListener("blur", () => {
      this.keysDown.clear();
      this.pointer.isDown = false;
    });

    this.canvas.addEventListener("pointermove", (e) => this._updatePointer(e));
    this.canvas.addEventListener("pointerdown", (e) => {
      this._updatePointer(e);
      this.pointer.isDown = true;
      this.pointer.justPressed = true;
    });
    window.addEventListener("pointerup", () => {
      this.pointer.isDown = false;
    });
  }

  _updatePointer(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = CONFIG.WIDTH / rect.width;
    const scaleY = CONFIG.HEIGHT / rect.height;
    this.pointer.x = (e.clientX - rect.left) * scaleX;
    this.pointer.y = (e.clientY - rect.top) * scaleY;
  }

  isKeyDown(code) {
    return this.keysDown.has(code);
  }

  wasKeyPressed(code) {
    return this.keysPressed.has(code);
  }

  /**
   * Call at the end of every frame to clear one-shot input flags.
   */
  endFrame() {
    this.keysPressed.clear();
    this.pointer.justPressed = false;
  }
}
