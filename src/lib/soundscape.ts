import type { Reality } from "./realities";

/**
 * ELSEWHERE soundscape: one procedural engine, no audio files, no network.
 *
 * A single fixed graph is built once. Switching reality never creates or destroys long-lived nodes:
 * it only glides the layer gains and filter frequencies, so there is never a duplicate oscillator
 * and nothing to leak. Nothing sounds until `start()` is called from a user gesture, and the master
 * gain always fades from / to silence (no clicks).
 *
 *   NOCTURNE  rain on a steel roof, a faint rail hum, an occasional clack and a train far away
 *   VERDANT   wind moving through foliage, a far-off bird
 *   ABYSS     deep water pressure, rising bubbles, a slow sonar ping
 */

type Voice = {
  hum: number; humHz: number;            // sine pair that slowly beats
  low: number; lowCut: number;           // low-passed noise bed
  mid: number; midHz: number; midQ: number; // band-passed noise (wind)
  high: number; highCut: number;         // high-passed noise (rain / leaves)
  gustRate: number; gustDepth: number; gustHz: number; // slow modulation of the mid band
  flutterRate: number; flutterDepth: number;           // fast modulation of the high band (leaves)
  lowpass: number;                       // overall softness of the hum
};

const VOICES: Record<Reality, Voice> = {
  nocturne: { hum: 0.03, humHz: 52, low: 0.09, lowCut: 220, mid: 0.012, midHz: 1700, midQ: 0.8, high: 0.05, highCut: 3800, gustRate: 0.05, gustDepth: 0.004, gustHz: 0, flutterRate: 0.7, flutterDepth: 0.008, lowpass: 240 },
  verdant: { hum: 0, humHz: 98, low: 0.02, lowCut: 160, mid: 0.11, midHz: 520, midQ: 0.9, high: 0.035, highCut: 2600, gustRate: 0.11, gustDepth: 0.055, gustHz: 190, flutterRate: 6.5, flutterDepth: 0.016, lowpass: 200 },
  abyss: { hum: 0.045, humHz: 41.2, low: 0.17, lowCut: 130, mid: 0.018, midHz: 650, midQ: 2.4, high: 0, highCut: 5000, gustRate: 0.07, gustDepth: 0.008, gustHz: 110, flutterRate: 0.4, flutterDepth: 0, lowpass: 160 },
};

const MASTER_SCALE = 0.8;
const NOISE_SECONDS = 6;

/** Smoothly move an AudioParam without leaving stale automation behind (no zipper noise, no clicks). */
function glide(p: AudioParam, value: number, now: number, timeConstant: number) {
  p.cancelScheduledValues(now);
  p.setValueAtTime(p.value, now);
  p.setTargetAtTime(value, now, Math.max(0.01, timeConstant));
}

export class Soundscape {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private analyser!: AnalyserNode;
  private levelBuf = new Uint8Array(32);
  private noiseBuf!: AudioBuffer;
  private echo!: DelayNode;

  private gHum!: GainNode; private humA!: OscillatorNode; private humB!: OscillatorNode; private humC!: OscillatorNode; private humLow!: BiquadFilterNode;
  private gLow!: GainNode; private lowFilter!: BiquadFilterNode;
  private gMid!: GainNode; private midFilter!: BiquadFilterNode;
  private gHigh!: GainNode; private highFilter!: BiquadFilterNode;
  private gustLfo!: OscillatorNode; private gustGain!: GainNode; private gustFreq!: GainNode;
  private flutterLfo!: OscillatorNode; private flutterGain!: GainNode;
  private sources: AudioScheduledSourceNode[] = [];

  private eventTimer: ReturnType<typeof setTimeout> | null = null;
  private suspendTimer: ReturnType<typeof setTimeout> | null = null;
  private reality: Reality = "nocturne";
  private volume = 0.5;
  private active = false;

  get running() { return !!this.ctx && this.ctx.state === "running" && this.active; }

  /** Must be called from a user gesture the first time. Resolves false if the browser refuses audio. */
  async start(reality: Reality, volume: number): Promise<boolean> {
    const Ctor = typeof window !== "undefined" ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined;
    if (!Ctor) return false;
    this.reality = reality; this.volume = volume;
    if (this.suspendTimer) { clearTimeout(this.suspendTimer); this.suspendTimer = null; }
    if (!this.ctx || this.ctx.state === "closed") { this.ctx = null; this.build(new Ctor({ latencyHint: "playback" })); }
    const ctx = this.ctx!;
    // resume() is invoked before any await so it stays inside the user-gesture call stack (Safari/iOS).
    const resumed = ctx.resume();
    this.active = true;
    this.apply(reality, 0.05);
    const now = ctx.currentTime;
    glide(this.master.gain, this.volume * MASTER_SCALE, now, 0.5);
    try { await resumed; } catch { this.active = false; return false; }
    if (ctx.state !== "running") { this.active = false; return false; }
    this.scheduleEvent();
    return true;
  }

  private noiseSource(): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    s.start(0, Math.random() * (NOISE_SECONDS - 1));
    this.sources.push(s);
    return s;
  }

  private build(ctx: AudioContext) {
    this.ctx = ctx;
    // output chain: master → gentle compressor → speakers, with an analyser tap for visuals
    this.master = ctx.createGain(); this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.02; comp.release.value = 0.3;
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 64;
    this.master.connect(comp); comp.connect(ctx.destination); this.master.connect(this.analyser);

    // one pink-noise buffer shared by every noise layer
    const len = Math.floor(ctx.sampleRate * NOISE_SECONDS);
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) { // Paul Kellet's pink-noise filter
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    }

    const bus = ctx.createGain(); bus.connect(this.master);
    this.echo = ctx.createDelay(1.5); this.echo.delayTime.value = 0.46;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const fbTone = ctx.createBiquadFilter(); fbTone.type = "lowpass"; fbTone.frequency.value = 1800;
    this.echo.connect(fbTone); fbTone.connect(fb); fb.connect(this.echo); this.echo.connect(this.master);

    // layer: low rumble / water
    this.lowFilter = ctx.createBiquadFilter(); this.lowFilter.type = "lowpass"; this.lowFilter.frequency.value = 200;
    this.gLow = ctx.createGain(); this.gLow.gain.value = 0;
    this.noiseSource().connect(this.lowFilter); this.lowFilter.connect(this.gLow); this.gLow.connect(bus);

    // layer: wind (band-passed, slow gusts move both its level and its centre frequency)
    this.midFilter = ctx.createBiquadFilter(); this.midFilter.type = "bandpass"; this.midFilter.frequency.value = 600;
    this.gMid = ctx.createGain(); this.gMid.gain.value = 0;
    this.noiseSource().connect(this.midFilter); this.midFilter.connect(this.gMid); this.gMid.connect(bus);
    this.gustLfo = ctx.createOscillator(); this.gustLfo.frequency.value = 0.08;
    this.gustGain = ctx.createGain(); this.gustGain.gain.value = 0;
    this.gustFreq = ctx.createGain(); this.gustFreq.gain.value = 0;
    this.gustLfo.connect(this.gustGain); this.gustGain.connect(this.gMid.gain);
    this.gustLfo.connect(this.gustFreq); this.gustFreq.connect(this.midFilter.frequency);
    this.gustLfo.start(); this.sources.push(this.gustLfo);

    // layer: rain / leaves (high-passed, fluttered)
    this.highFilter = ctx.createBiquadFilter(); this.highFilter.type = "highpass"; this.highFilter.frequency.value = 3000;
    this.gHigh = ctx.createGain(); this.gHigh.gain.value = 0;
    this.noiseSource().connect(this.highFilter); this.highFilter.connect(this.gHigh); this.gHigh.connect(bus);
    this.flutterLfo = ctx.createOscillator(); this.flutterLfo.type = "triangle"; this.flutterLfo.frequency.value = 1;
    this.flutterGain = ctx.createGain(); this.flutterGain.gain.value = 0;
    this.flutterLfo.connect(this.flutterGain); this.flutterGain.connect(this.gHigh.gain);
    this.flutterLfo.start(); this.sources.push(this.flutterLfo);

    // layer: hum — pure sines only, softly low-passed, slow beating instead of a harsh sustained tone
    this.humLow = ctx.createBiquadFilter(); this.humLow.type = "lowpass"; this.humLow.frequency.value = 220;
    this.gHum = ctx.createGain(); this.gHum.gain.value = 0;
    this.humA = ctx.createOscillator(); this.humB = ctx.createOscillator(); this.humC = ctx.createOscillator();
    for (const o of [this.humA, this.humB, this.humC]) { o.type = "sine"; o.connect(this.humLow); o.start(); this.sources.push(o); }
    this.humLow.connect(this.gHum); this.gHum.connect(bus);
  }

  /** Cross-fade to a reality. Safe to call repeatedly; only automates existing params. */
  apply(r: Reality, seconds = 2.5) {
    if (!this.ctx) return;
    this.reality = r;
    const v = VOICES[r], now = this.ctx.currentTime, k = Math.max(0.05, seconds) / 3;
    glide(this.gHum.gain, v.hum, now, k);
    glide(this.humA.frequency, v.humHz, now, k); glide(this.humB.frequency, v.humHz * 1.007, now, k); glide(this.humC.frequency, v.humHz * 2, now, k);
    glide(this.humLow.frequency, v.lowpass, now, k);
    glide(this.gLow.gain, v.low, now, k); glide(this.lowFilter.frequency, v.lowCut, now, k);
    glide(this.gMid.gain, v.mid, now, k); glide(this.midFilter.frequency, v.midHz, now, k); this.midFilter.Q.value = v.midQ;
    glide(this.gHigh.gain, v.high, now, k); glide(this.highFilter.frequency, v.highCut, now, k);
    glide(this.gustLfo.frequency, v.gustRate, now, k); glide(this.gustGain.gain, v.gustDepth, now, k); glide(this.gustFreq.gain, v.gustHz, now, k);
    glide(this.flutterLfo.frequency, v.flutterRate, now, k); glide(this.flutterGain.gain, v.flutterDepth, now, k);
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.ctx && this.active) glide(this.master.gain, v * MASTER_SCALE, this.ctx.currentTime, 0.08);
  }

  /** 0…1 loudness of what is actually being played, for audio-reactive visuals. */
  getLevel(): number {
    if (!this.ctx || !this.active) return 0;
    this.analyser.getByteTimeDomainData(this.levelBuf);
    let sum = 0;
    for (let i = 0; i < this.levelBuf.length; i++) { const x = (this.levelBuf[i] - 128) / 128; sum += x * x; }
    return Math.min(1, Math.sqrt(sum / this.levelBuf.length) * 5);
  }

  // ───── one-shot events: each creates short-lived nodes that disconnect themselves ─────
  private burst(freq: number, q: number, dur: number, peak: number, wet = false) {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = freq; bp.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(this.master); if (wet) g.connect(this.echo);
    src.start(t, Math.random() * (NOISE_SECONDS - 1), dur + 0.05);
    src.onended = () => { src.disconnect(); bp.disconnect(); g.disconnect(); };
  }

  playCue(frequency: number) {
    if (this.running) this.tone(frequency, 0.18, 0.09, 1, false);
  }

  private tone(freq: number, dur: number, peak: number, glideTo = 1, wet = true) {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(freq, t);
    if (glideTo !== 1) o.frequency.exponentialRampToValueAtTime(freq * glideTo, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); if (wet) g.connect(this.echo);
    o.start(t); o.stop(t + dur + 0.05);
    o.onended = () => { o.disconnect(); g.disconnect(); };
  }

  private fire() {
    if (this.reality === "abyss") {
      if (Math.random() < 0.45) this.tone(1180, 3.2, 0.035, 0.985);              // slow sonar ping with its echo
      else { const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) setTimeout(() => this.running && this.tone(260 + Math.random() * 160, 0.14, 0.02, 2.2, false), i * 130); } // bubbles
    } else if (this.reality === "verdant") {
      const f = 2100 + Math.random() * 800;
      this.tone(f, 0.16, 0.014, 1.4, true); setTimeout(() => this.running && this.tone(f * 1.18, 0.12, 0.011, 1.3, true), 170); // a distant bird
    } else if (Math.random() < 0.7) {
      this.burst(950, 5, 0.05, 0.022); setTimeout(() => this.running && this.burst(820, 5, 0.05, 0.016), 190); // a rail clack, then its pair
    } else {
      this.burst(260, 0.7, 5.5, 0.05, true);                                      // a train, far away
    }
  }

  private scheduleEvent() {
    if (this.eventTimer) clearTimeout(this.eventTimer);
    this.eventTimer = setTimeout(() => {
      if (!this.running) return;
      this.fire();
      this.scheduleEvent();
    }, 3800 + Math.random() * 7000);
  }

  /** Fade out and suspend the context so a muted or hidden page uses no audio CPU. */
  async stop() {
    if (!this.ctx) return;
    this.active = false;
    if (this.eventTimer) { clearTimeout(this.eventTimer); this.eventTimer = null; }
    const ctx = this.ctx;
    glide(this.master.gain, 0, ctx.currentTime, 0.1);
    if (this.suspendTimer) clearTimeout(this.suspendTimer);
    this.suspendTimer = setTimeout(() => { this.suspendTimer = null; if (!this.active && ctx.state === "running") void ctx.suspend(); }, 500);
  }

  /** Release everything. The instance can be started again afterwards (a new context is built). */
  dispose() {
    if (this.eventTimer) clearTimeout(this.eventTimer);
    if (this.suspendTimer) clearTimeout(this.suspendTimer);
    this.eventTimer = this.suspendTimer = null; this.active = false;
    const ctx = this.ctx; this.ctx = null;
    for (const s of this.sources) { try { s.stop(); } catch { /* already stopped */ } s.disconnect(); }
    this.sources = [];
    if (ctx && ctx.state !== "closed") void ctx.close();
  }
}
