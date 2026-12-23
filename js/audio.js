/**
 * Procedural Web Audio API sound effects and monsoon ambient music.
 */
class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicPlaying = false;
    this._rainGain = null;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this._rainGain && this.ctx) {
      this._rainGain.gain.setTargetAtTime(this.muted ? 0 : 0.045, this.ctx.currentTime, 0.1);
    }
    return this.muted;
  }

  startAmbience() {
    this._ensureContext();
    if (!this.ctx || this.musicPlaying) return;
    this.musicPlaying = true;

    // Soft filtered pink-ish noise for monsoon rain ambience
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.4;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 650;

    this._rainGain = this.ctx.createGain();
    this._rainGain.gain.value = this.muted ? 0 : 0.045;

    noise.connect(filter);
    filter.connect(this._rainGain);
    this._rainGain.connect(this.ctx.destination);
    noise.start();
  }

  playTone(freq, duration = 0.1, type = "sine", volume = 0.12) {
    if (this.muted) return;
    this._ensureContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  playValve() {
    this.playTone(220, 0.08, "triangle", 0.12);
    setTimeout(() => this.playTone(310, 0.07, "triangle", 0.09), 40);
  }

  playLever() {
    this.playTone(150, 0.06, "square", 0.08);
  }

  playTray() {
    this.playTone(420, 0.07, "sine", 0.1);
  }

  playSteam() {
    if (this.muted) return;
    this._ensureContext();
    if (!this.ctx) return;

    const bufferSize = Math.floor(this.ctx.sampleRate * 0.25);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1800;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.07;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }

  playVictory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.22, "triangle", 0.14), idx * 90);
    });
  }

  playFailure() {
    [240, 190, 140].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.24, "sawtooth", 0.11), idx * 110);
    });
  }
}

const sound = new SoundManager();
