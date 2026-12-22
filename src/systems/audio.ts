import { save } from './save';

/**
 * Fully procedural audio (Web Audio API): no audio files needed.
 * Sound effects are synthesised on demand and the music is a small step sequencer.
 */

export type Sfx =
  | 'click' | 'hover' | 'launch' | 'paddle' | 'wall' | 'brick' | 'glassHit' | 'glassBreak'
  | 'chainHit' | 'chainBreak' | 'steel' | 'powerup' | 'powerdown' | 'force' | 'phase1' | 'phase2'
  | 'phase3' | 'missile' | 'cannon' | 'explosion' | 'shield' | 'shieldBreak' | 'lifeLost' | 'win'
  | 'lose' | 'bossHit' | 'bossDie' | 'countdown' | 'go' | 'star' | 'armed' | 'bossPaddle';

export type Theme = 'menu' | 'world1' | 'world2' | 'boss1' | 'boss2';

interface ThemeDef {
  bpm: number;
  root: number; // MIDI note
  prog: number[][]; // chords, semitone offsets from root
  wave: OscillatorType;
  drums: boolean;
  arp: number[];
  vol: number;
}

const THEMES: Record<Theme, ThemeDef> = {
  menu:   { bpm: 88,  root: 57, prog: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-7, -4, 0]], wave: 'triangle', drums: false, arp: [0, 1, 2, 3, 2, 1, 2, 1, 0, 1, 2, 3, 2, 1, 3, 2], vol: 1 },
  world1: { bpm: 120, root: 52, prog: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -2, 2]], wave: 'square', drums: true, arp: [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2], vol: 0.8 },
  world2: { bpm: 128, root: 50, prog: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-1, 3, 6]], wave: 'sawtooth', drums: true, arp: [0, 1, 2, 1, 3, 2, 1, 2, 0, 1, 2, 3, 2, 1, 3, 1], vol: 0.65 },
  boss1:  { bpm: 142, root: 45, prog: [[0, 3, 7], [0, 3, 7], [-2, 1, 5], [-4, -1, 3]], wave: 'sawtooth', drums: true, arp: [0, 3, 2, 3, 0, 3, 2, 1, 0, 3, 2, 3, 1, 2, 3, 2], vol: 0.7 },
  boss2:  { bpm: 152, root: 43, prog: [[0, 3, 6], [-1, 2, 5], [-3, 0, 4], [-6, -3, 1]], wave: 'sawtooth', drums: true, arp: [0, 3, 1, 3, 2, 3, 1, 3, 0, 3, 1, 2, 3, 2, 1, 3], vol: 0.7 }
};

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private noiseBuf!: AudioBuffer;
  private timer: number | null = null;
  private theme: Theme | null = null;
  private wanted: Theme | null = null;
  private step = 0;
  private nextTime = 0;
  private lastPlayed = new Map<string, number>();

  /** Must be called from a user gesture (pointerdown / keydown). */
  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.sfxBus = this.ctx.createGain();
      this.musicBus = this.ctx.createGain();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      this.sfxBus.connect(comp);
      this.musicBus.connect(comp);
      comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.applyVolumes();
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) void this.ctx.suspend();
        else void this.ctx.resume();
      });
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.wanted && !this.timer) this.music(this.wanted);
  }

  applyVolumes(): void {
    if (!this.ctx) return;
    this.sfxBus.gain.value = save.settings.sfx;
    this.musicBus.gain.value = save.settings.music * 0.55;
  }

  // ───────────────────────── primitives ─────────────────────────
  private tone(freq: number, dur: number, o: { type?: OscillatorType; vol?: number; when?: number; to?: number; attack?: number; detune?: number } = {}): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + (o.when ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t + dur);
    if (o.detune) osc.detune.value = o.detune;
    const a = o.attack ?? 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol ?? 0.2), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, o: { vol?: number; when?: number; type?: BiquadFilterType; f0?: number; f1?: number; q?: number; bus?: GainNode } = {}): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + (o.when ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'bandpass';
    f.Q.value = o.q ?? 0.8;
    f.frequency.setValueAtTime(o.f0 ?? 1000, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.vol ?? 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(o.bus ?? this.sfxBus);
    src.start(t, Math.random());
    src.stop(t + dur + 0.02);
  }

  // ───────────────────────── sound effects ─────────────────────────
  play(name: Sfx, arg = 0): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    // Simple rate limit so a flurry of identical sounds never turns to mush.
    const now = ctx.currentTime;
    const last = this.lastPlayed.get(name) ?? -1;
    const gap = name === 'brick' || name === 'steel' || name === 'wall' ? 0.03 : 0.012;
    if (now - last < gap) return;
    this.lastPlayed.set(name, now);

    switch (name) {
      case 'click': this.tone(880, 0.06, { type: 'square', vol: 0.12, to: 1320 }); break;
      case 'hover': this.tone(660, 0.04, { vol: 0.05 }); break;
      case 'launch': this.tone(220, 0.18, { type: 'sawtooth', vol: 0.18, to: 700 }); break;
      case 'paddle':
        this.tone(190, 0.1, { type: 'triangle', vol: 0.4, to: 110 });
        this.noise(0.04, { type: 'highpass', f0: 3000, vol: 0.08 });
        break;
      case 'bossPaddle':
        this.tone(130, 0.14, { type: 'sawtooth', vol: 0.25, to: 70 });
        this.noise(0.05, { type: 'highpass', f0: 2000, vol: 0.1 });
        break;
      case 'wall': this.tone(150, 0.06, { vol: 0.2, to: 100 }); break;
      case 'brick': {
        const n = PENTA[Math.min(arg, PENTA.length - 1)];
        this.tone(mtof(72 + n), 0.09, { type: 'square', vol: 0.12 });
        this.tone(mtof(84 + n), 0.05, { type: 'sine', vol: 0.06 });
        this.noise(0.03, { type: 'highpass', f0: 4000, vol: 0.06 });
        break;
      }
      case 'glassHit':
        this.tone(1900, 0.07, { vol: 0.12, to: 2600 });
        this.noise(0.05, { type: 'bandpass', f0: 5000, vol: 0.08 });
        break;
      case 'glassBreak':
        this.noise(0.28, { type: 'highpass', f0: 3500, f1: 1500, vol: 0.3 });
        [2400, 3100, 3800, 4600].forEach((f, i) => this.tone(f, 0.12, { vol: 0.07, when: i * 0.025 }));
        break;
      case 'chainHit':
        [310, 420, 560].forEach((f, i) => this.tone(f, 0.07, { type: 'square', vol: 0.07, when: i * 0.012, detune: i * 15 }));
        this.noise(0.06, { type: 'bandpass', f0: 1800, vol: 0.1 });
        break;
      case 'chainBreak':
        this.noise(0.22, { type: 'bandpass', f0: 2200, f1: 700, vol: 0.3, q: 1.5 });
        [260, 340, 480, 700].forEach((f, i) => this.tone(f, 0.12, { type: 'square', vol: 0.08, when: i * 0.03 }));
        this.tone(90, 0.2, { type: 'triangle', vol: 0.3, to: 50 });
        break;
      case 'steel':
        this.tone(1350, 0.14, { vol: 0.2, to: 950 });
        this.tone(2700, 0.06, { type: 'triangle', vol: 0.06 });
        this.noise(0.03, { type: 'highpass', f0: 5000, vol: 0.08 });
        break;
      case 'powerup':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.11, { type: 'square', vol: 0.12, when: i * 0.065 }));
        break;
      case 'powerdown':
        this.tone(420, 0.35, { type: 'sawtooth', vol: 0.18, to: 110 });
        this.tone(300, 0.35, { type: 'square', vol: 0.1, to: 80, detune: 25 });
        break;
      case 'armed': this.noise(0.07, { type: 'bandpass', f0: 1200, f1: 3000, vol: 0.05 }); break;
      case 'force':
        this.tone(95, 0.34, { vol: 0.55, to: 38 });
        this.tone(280, 0.26, { type: 'triangle', vol: 0.18, to: 1300 });
        this.noise(0.18, { type: 'lowpass', f0: 3000, f1: 200, vol: 0.3 });
        break;
      case 'phase1': [440, 660].forEach((f, i) => this.tone(f, 0.12, { type: 'triangle', vol: 0.18, when: i * 0.06 })); break;
      case 'phase2': [523, 784, 1047].forEach((f, i) => this.tone(f, 0.12, { type: 'triangle', vol: 0.2, when: i * 0.055 })); break;
      case 'phase3':
        this.noise(0.6, { type: 'bandpass', f0: 400, f1: 4200, vol: 0.35, q: 0.6 });
        this.tone(165, 0.6, { type: 'sawtooth', vol: 0.2, to: 880 });
        [784, 1047, 1568].forEach((f, i) => this.tone(f, 0.16, { type: 'square', vol: 0.12, when: 0.1 + i * 0.07 }));
        break;
      case 'missile':
        this.noise(0.25, { type: 'bandpass', f0: 900, f1: 3200, vol: 0.18 });
        this.tone(300, 0.2, { type: 'sawtooth', vol: 0.1, to: 140 });
        break;
      case 'cannon':
        this.tone(170, 0.14, { type: 'square', vol: 0.22, to: 55 });
        this.noise(0.1, { type: 'lowpass', f0: 2000, f1: 300, vol: 0.2 });
        break;
      case 'explosion':
        this.noise(0.5, { type: 'lowpass', f0: 2400, f1: 150, vol: 0.5 });
        this.tone(95, 0.4, { vol: 0.5, to: 32 });
        break;
      case 'shield':
        this.tone(380, 0.35, { vol: 0.2, to: 980 });
        this.tone(760, 0.35, { type: 'triangle', vol: 0.08, to: 1500 });
        break;
      case 'shieldBreak':
        this.noise(0.4, { type: 'highpass', f0: 5000, f1: 800, vol: 0.35 });
        this.tone(900, 0.35, { type: 'sawtooth', vol: 0.15, to: 90 });
        break;
      case 'lifeLost':
        this.tone(440, 0.6, { type: 'sawtooth', vol: 0.25, to: 70 });
        this.noise(0.4, { type: 'lowpass', f0: 1500, f1: 100, vol: 0.3 });
        break;
      case 'win':
        [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => {
          this.tone(f, 0.28, { type: 'triangle', vol: 0.2, when: i * 0.1 });
          this.tone(f / 2, 0.28, { type: 'square', vol: 0.06, when: i * 0.1 });
        });
        break;
      case 'lose':
        [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.45, { type: 'sawtooth', vol: 0.18, to: f * 0.96, when: i * 0.22 }));
        break;
      case 'bossHit':
        this.noise(0.5, { type: 'lowpass', f0: 3000, f1: 120, vol: 0.55 });
        this.tone(110, 0.5, { vol: 0.55, to: 30 });
        [220, 165, 220, 165].forEach((f, i) => this.tone(f, 0.1, { type: 'square', vol: 0.12, when: i * 0.12 }));
        break;
      case 'bossDie':
        for (let i = 0; i < 8; i++) this.noise(0.5, { type: 'lowpass', f0: 2500, f1: 120, vol: 0.4, when: i * 0.16 });
        this.tone(80, 1.6, { vol: 0.5, to: 25 });
        break;
      case 'countdown': this.tone(660, 0.14, { type: 'triangle', vol: 0.22 }); break;
      case 'go': this.tone(990, 0.28, { type: 'square', vol: 0.18, to: 1320 }); break;
      case 'star': this.tone(mtof(76 + arg * 4), 0.35, { type: 'triangle', vol: 0.25, to: mtof(88 + arg * 4) }); break;
    }
  }

  // ───────────────────────── music ─────────────────────────
  music(theme: Theme): void {
    this.wanted = theme;
    if (!this.ctx) return; // starts on unlock()
    if (this.theme === theme && this.timer) return;
    this.stopMusic(false);
    this.theme = theme;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.pump(), 40);
  }

  stopMusic(forget = true): void {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = null;
    this.theme = null;
    if (forget) this.wanted = null;
  }

  private pump(): void {
    const ctx = this.ctx;
    if (!ctx || !this.theme) return;
    const th = THEMES[this.theme];
    const stepDur = 60 / th.bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.2) {
      this.playStep(th, this.step, this.nextTime, stepDur);
      this.nextTime += stepDur;
      this.step++;
    }
  }

  private mnote(freq: number, t: number, dur: number, type: OscillatorType, vol: number, to?: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.musicBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private playStep(th: ThemeDef, step: number, t: number, sd: number): void {
    const s = step % 16;
    const bar = Math.floor(step / 16);
    const chord = th.prog[bar % th.prog.length];
    const tones = [chord[0], chord[1], chord[2], chord[0] + 12];
    const v = th.vol;

    // pad on the first step of each bar
    if (s === 0) {
      chord.forEach((c) => this.mnote(mtof(th.root + c), t, sd * 15, 'sine', 0.05 * v));
    }
    // bass
    if (s === 0 || s === 6 || s === 8 || s === 14 || (th.drums && s === 11)) {
      this.mnote(mtof(th.root - 12 + chord[0]), t, sd * 1.8, 'triangle', 0.2 * v);
    }
    // arpeggio
    const a = tones[th.arp[s] % 4];
    this.mnote(mtof(th.root + 12 + a), t, sd * 0.9, th.wave, 0.045 * v);
    // lead: sparse pentatonic line (deterministic per bar)
    if (th.drums && (s === 2 || s === 7 || s === 10 || s === 13)) {
      const idx = (bar * 3 + s) % PENTA.length;
      this.mnote(mtof(th.root + 24 + PENTA[idx] - 12), t, sd * 1.5, 'square', 0.03 * v);
    }
    if (th.drums) {
      if (s % 4 === 0) this.mnote(130, t, 0.12, 'sine', 0.3 * v, 45); // kick
      if (s === 4 || s === 12) this.noiseAt(t, 0.12, 'bandpass', 1800, 0.12 * v); // snare
      if (s % 2 === 1) this.noiseAt(t, 0.03, 'highpass', 7000, 0.05 * v); // hat
    }
  }

  private noiseAt(t: number, dur: number, type: BiquadFilterType, f: number, vol: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.musicBus);
    src.start(t, Math.random());
    src.stop(t + dur + 0.02);
  }
}

export const audio = new AudioEngine();
