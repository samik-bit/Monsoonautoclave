/**
 * Asset manifest and loader for images, audio, and JSON data.
 * Add entries to ASSET_MANIFEST as you place files in assets/.
 */
export const ASSET_MANIFEST = {
  images: {
    // player: "assets/images/sprites/player.png",
    // background: "assets/images/backgrounds/bg.png",
  },
  audio: {
    // click: "assets/audio/sfx/click.wav",
    // theme: "assets/audio/music/theme.mp3",
  },
  data: {
    // levels: "assets/data/levels.json",
  },
};

export class AssetManager {
  constructor() {
    this.images = new Map();
    this.audio = new Map();
    this.data = new Map();
  }

  /**
   * Load all assets declared in ASSET_MANIFEST.
   * @param {(progress: number, label: string) => void} [onProgress]
   */
  async loadAll(onProgress = () => {}) {
    const imageEntries = Object.entries(ASSET_MANIFEST.images);
    const audioEntries = Object.entries(ASSET_MANIFEST.audio);
    const dataEntries = Object.entries(ASSET_MANIFEST.data);

    const total = imageEntries.length + audioEntries.length + dataEntries.length;
    if (total === 0) {
      onProgress(1, "Ready");
      return;
    }

    let loaded = 0;
    const tick = (label) => {
      loaded += 1;
      onProgress(loaded / total, label);
    };

    const tasks = [
      ...imageEntries.map(([key, src]) =>
        this.loadImage(key, src).finally(() => tick(`Loaded image: ${key}`))
      ),
      ...audioEntries.map(([key, src]) =>
        this.loadAudio(key, src).finally(() => tick(`Loaded audio: ${key}`))
      ),
      ...dataEntries.map(([key, src]) =>
        this.loadJSON(key, src).finally(() => tick(`Loaded data: ${key}`))
      ),
    ];

    await Promise.all(tasks);
  }

  loadImage(key, src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.images.set(key, img);
        resolve(img);
      };
      img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
      img.src = src;
    });
  }

  loadAudio(key, src) {
    return new Promise((resolve, reject) => {
      const audio = new Audio();
      audio.preload = "auto";
      audio.oncanplaythrough = () => {
        this.audio.set(key, audio);
        resolve(audio);
      };
      audio.onerror = () => reject(new Error(`Failed to load audio: ${src}`));
      audio.src = src;
    });
  }

  async loadJSON(key, src) {
    const res = await fetch(src);
    if (!res.ok) {
      throw new Error(`Failed to load JSON: ${src} (${res.status})`);
    }
    const json = await res.json();
    this.data.set(key, json);
    return json;
  }

  getImage(key) {
    return this.images.get(key) ?? null;
  }

  getAudio(key) {
    return this.audio.get(key) ?? null;
  }

  getData(key) {
    return this.data.get(key) ?? null;
  }
}
