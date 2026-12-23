/**
 * Central configuration and constants for Monsoon Autoclave.
 */
export const CONFIG = {
  // Logical canvas resolution (16:9). Scaled cleanly to fit the container.
  WIDTH: 1280,
  HEIGHT: 720,

  // Timing
  MAX_DT: 0.05, // Clamp delta time (seconds) to avoid physics spikes on tab switch

  // Debug / HUD
  SHOW_FPS: true,
  SHOW_GRID: true,

  // Palette
  COLORS: {
    BACKGROUND: "#0d151b",
    GRID_MINOR: "rgba(62, 193, 176, 0.06)",
    GRID_MAJOR: "rgba(62, 193, 176, 0.14)",
    ACCENT: "#3ec1b0",
    TEXT_PRIMARY: "#e6eef2",
    TEXT_MUTED: "#8fa3b0",
  },
};
