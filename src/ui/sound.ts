/**
 * Lyd bygget i WebAudio (ingen lydfiler, ingen licenser). Slået fra som standard i indlejret tilstand.
 * Grundtone + små motiver der følger humør og tid på døgnet, samt korte effektlyde (1-bit-bip som i den gamle app).
 */
export type Sfx = 'tap' | 'eat' | 'jingle' | 'sad' | 'sweep' | 'wake' | 'sleep' | 'point' | 'hit' | 'pad0' | 'pad1' | 'pad2' | 'pad3';

export class Sound {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private drone: { o: OscillatorNode[]; g: GainNode } | null = null;
  private motifTimer: ReturnType<typeof setInterval> | null = null;
  enabled = false;
  mood: 'great' | 'ok' | 'low' | 'asleep' = 'ok';

  /** Global nødbremse til tests: window.__SA_MASCOT_MUTE = true. */
  private muted() { return typeof window !== 'undefined' && (window as any).__SA_MASCOT_MUTE === true; }

  setEnabled(on: boolean) {
    this.enabled = on && !this.muted();
    if (!this.enabled) { this.stopDrone(); this.ac?.suspend().catch(() => {}); }
    else { this.ensure(); this.ac?.resume().catch(() => {}); this.startDrone(); }
  }

  private ensure() {
    if (this.ac || typeof window === 'undefined') return;
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    try {
      this.ac = new AC();
      this.master = this.ac!.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ac!.destination);
    } catch { this.ac = null; }
  }

  private bip(freq: number, dur = 0.06, when = 0, type: OscillatorType = 'square', vol = 0.04) {
    if (!this.enabled || !this.ac || !this.master) return;
    const t = this.ac.currentTime + when;
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }

  play(s: Sfx) {
    if (!this.enabled) return;
    this.ensure();
    switch (s) {
      case 'tap': this.bip(980, 0.04); break;
      case 'eat': this.bip(520, 0.05); this.bip(700, 0.05, 0.1); break;
      case 'jingle': this.bip(660, 0.07); this.bip(880, 0.07, 0.09); this.bip(1320, 0.1, 0.18); break;
      case 'sad': this.bip(440, 0.09); this.bip(330, 0.12, 0.11); break;
      case 'sweep': this.bip(300, 0.05); break;
      case 'wake': this.bip(880, 0.08); break;
      case 'sleep': this.bip(330, 0.08); break;
      case 'point': this.bip(1150, 0.04); break;
      case 'hit': this.bip(200, 0.08, 0, 'sawtooth', 0.03); break;
      case 'pad0': this.bip(523, 0.18); break; case 'pad1': this.bip(659, 0.18); break;
      case 'pad2': this.bip(784, 0.18); break; case 'pad3': this.bip(988, 0.18); break;
    }
  }

  setMood(m: Sound['mood'], hour: number) {
    if (m === this.mood && this.drone) return;
    this.mood = m;
    if (this.enabled) { this.stopDrone(); this.startDrone(hour); }
  }

  private startDrone(hour = new Date().getHours()) {
    if (!this.ac || !this.master || this.drone) return;
    const night = hour >= 22 || hour < 8;
    const root = this.mood === 'great' ? 110 : this.mood === 'low' ? 98 : this.mood === 'asleep' ? 73.4 : 103.8;
    const g = this.ac.createGain(); g.gain.value = 0; g.connect(this.master);
    g.gain.linearRampToValueAtTime(night || this.mood === 'asleep' ? 0.012 : 0.018, this.ac.currentTime + 2);
    const o = [root, root * 1.5, root * (this.mood === 'low' ? 1.189 : 1.26)].map((f, i) => {
      const x = this.ac!.createOscillator(); x.type = i ? 'sine' : 'triangle'; x.frequency.value = f; x.detune.value = (i - 1) * 4;
      x.connect(g); x.start(); return x;
    });
    this.drone = { o, g };
    // små motiver hvert 7.-11. sekund
    const scale = this.mood === 'low' ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
    this.motifTimer = setInterval(() => {
      if (!this.enabled || this.mood === 'asleep') return;
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const st = scale[Math.floor(Math.random() * scale.length)] + 12;
        this.bip(root * 2 * Math.pow(2, st / 12), 0.22, i * 0.28, 'sine', 0.012);
      }
    }, 7000 + Math.random() * 4000);
  }

  private stopDrone() {
    if (this.motifTimer) clearInterval(this.motifTimer); this.motifTimer = null;
    if (!this.drone || !this.ac) { this.drone = null; return; }
    const d = this.drone; this.drone = null;
    try {
      d.g.gain.cancelScheduledValues(this.ac.currentTime);
      d.g.gain.linearRampToValueAtTime(0, this.ac.currentTime + 0.4);
      d.o.forEach(o => o.stop(this.ac!.currentTime + 0.5));
    } catch { /* allerede stoppet */ }
  }

  destroy() { this.stopDrone(); this.ac?.close().catch(() => {}); this.ac = null; }
}
