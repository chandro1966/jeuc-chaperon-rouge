/**
 * Procedural 8-bit chiptune synthesizer using Web Audio API.
 * Emulates classic NES/GameBoy pulse, triangle, and noise channels with zero external files.
 */

type Wave = OscillatorType;

interface MelodyNote {
  freq: number;
  beats: number;
}

// Playful minor-to-major fairy-tale woodland chiptune loop (A minor / C major)
const WOODLAND_MELODY: MelodyNote[] = [
  { freq: 329.63, beats: 1 }, // E4
  { freq: 392.0, beats: 1 },  // G4
  { freq: 440.0, beats: 1 },  // A4
  { freq: 523.25, beats: 1 }, // C5
  { freq: 493.88, beats: 1 }, // B4
  { freq: 440.0, beats: 1 },  // A4
  { freq: 392.0, beats: 2 },  // G4
  { freq: 349.23, beats: 1 }, // F4
  { freq: 440.0, beats: 1 },  // A4
  { freq: 392.0, beats: 1 },  // G4
  { freq: 329.63, beats: 1 }, // E4
  { freq: 293.66, beats: 1 }, // D4
  { freq: 329.63, beats: 1 }, // E4
  { freq: 261.63, beats: 2 }, // C4
];

const WOODLAND_BASS: MelodyNote[] = [
  { freq: 110.0, beats: 2 },  // A2
  { freq: 130.81, beats: 2 }, // C3
  { freq: 146.83, beats: 2 }, // D3
  { freq: 123.47, beats: 2 }, // B2
  { freq: 116.54, beats: 2 }, // Bb2 / F2 feel
  { freq: 130.81, beats: 2 }, // C3
  { freq: 146.83, beats: 2 }, // D3
  { freq: 130.81, beats: 2 }, // C3
];

export class RetroAudio8Bit {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private musicTimer: number | null = null;
  private melodyIdx = 0;
  private bassIdx = 0;
  private musicRunning = false;
  private tempoMultiplier = 1;

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.32;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.32, this.ctx.currentTime, 0.02);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.unlock();
      this.playMenuClick();
    }
    return this.muted;
  }

  public setChaseIntensity(chasing: boolean): void {
    this.tempoMultiplier = chasing ? 1.28 : 1.0;
  }

  public startMusic(): void {
    if (this.musicRunning) return;
    this.unlock();
    this.musicRunning = true;
    this.scheduleNextMusicBeat();
  }

  public stopMusic(): void {
    this.musicRunning = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleNextMusicBeat(): void {
    if (!this.musicRunning) return;

    const beatMs = Math.round(255 / this.tempoMultiplier);
    if (!this.muted && this.ctx && this.ctx.state === 'running') {
      const note = WOODLAND_MELODY[this.melodyIdx % WOODLAND_MELODY.length];
      this.playTone(note.freq, 'square', (beatMs * 0.65) / 1000, 0.065);

      if (this.melodyIdx % 2 === 0) {
        const bass = WOODLAND_BASS[this.bassIdx % WOODLAND_BASS.length];
        this.playTone(bass.freq, 'triangle', (beatMs * 1.45) / 1000, 0.09);
        this.bassIdx = (this.bassIdx + 1) % WOODLAND_BASS.length;
      }
    }
    this.melodyIdx = (this.melodyIdx + 1) % WOODLAND_MELODY.length;

    this.musicTimer = window.setTimeout(() => {
      this.scheduleNextMusicBeat();
    }, beatMs);
  }

  private playTone(
    freq: number,
    wave: Wave,
    durationSec: number,
    volume: number,
    delaySec = 0,
    slideToFreq?: number,
  ): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideToFreq), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playNoiseBurst(durationSec: number, volume: number, delaySec = 0): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const sampleRate = this.ctx.sampleRate;
    const frameCount = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = this.ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    // Stepped 8-bit LFSR-like coarse noise
    let hold = 0;
    for (let i = 0; i < frameCount; i++) {
      if (i % 6 === 0) hold = Math.random() * 2 - 1;
      data[i] = hold;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime + delaySec;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playFootstep(sprinting: boolean): void {
    const jitter = 0.92 + Math.random() * 0.16;
    const base = (sprinting ? 145 : 112) * jitter;
    this.playTone(base, 'triangle', 0.045, 0.11, 0, base * 0.65);
  }

  public playApplePickup(comboCount: number, isGolden: boolean): void {
    this.unlock();
    const pitchBoost = 1 + Math.min(4, Math.max(0, comboCount - 1)) * 0.09;
    if (isGolden) {
      const notes = [587.33, 739.99, 880.0, 1174.66];
      notes.forEach((n, i) => {
        this.playTone(n, 'square', 0.11, 0.22, i * 0.065);
      });
      return;
    }
    this.playTone(523.25 * pitchBoost, 'square', 0.075, 0.2, 0);
    this.playTone(783.99 * pitchBoost, 'square', 0.12, 0.22, 0.065);
  }

  public playWolfHowl(): void {
    this.unlock();
    // Classic retro eerie alert sweep (up then down)
    this.playTone(260, 'sawtooth', 0.16, 0.18, 0, 440);
    this.playTone(440, 'sawtooth', 0.34, 0.18, 0.15, 195);
  }

  public playHurt(): void {
    this.unlock();
    this.playNoiseBurst(0.18, 0.28, 0);
    this.playTone(220, 'square', 0.14, 0.26, 0, 95);
    this.playTone(130, 'sawtooth', 0.2, 0.22, 0.1, 62);
  }

  public playVictoryFanfare(): void {
    this.unlock();
    const melody = [
      { f: 523.25, t: 0.0, d: 0.11 },
      { f: 659.25, t: 0.11, d: 0.11 },
      { f: 783.99, t: 0.22, d: 0.11 },
      { f: 1046.5, t: 0.34, d: 0.32 },
      { f: 783.99, t: 0.48, d: 0.12 },
      { f: 1046.5, t: 0.62, d: 0.42 },
    ];
    for (const m of melody) {
      this.playTone(m.f, 'square', m.d, 0.22, m.t);
      this.playTone(m.f * 0.5, 'triangle', m.d, 0.14, m.t);
    }
  }

  public playGameOverJingle(): void {
    this.unlock();
    const notes = [
      { f: 392.0, t: 0.0, d: 0.18 },
      { f: 369.99, t: 0.19, d: 0.18 },
      { f: 349.23, t: 0.38, d: 0.2 },
      { f: 293.66, t: 0.59, d: 0.45 },
    ];
    for (const n of notes) {
      this.playTone(n.f, 'square', n.d, 0.2, n.t, n.f * 0.96);
      this.playTone(n.f * 0.5, 'triangle', n.d, 0.14, n.t);
    }
  }

  public playMenuClick(): void {
    this.unlock();
    this.playTone(587.33, 'square', 0.06, 0.16, 0);
    this.playTone(880.0, 'square', 0.08, 0.16, 0.05);
  }

  public dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
