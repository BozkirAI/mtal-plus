export type AmbientMode = "off" | "brown" | "rain";

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private mode: AmbientMode = "off";

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public stop(): void {
    try {
      this.source?.stop();
    } catch {
      // already stopped
    }
    this.source?.disconnect();
    this.filter?.disconnect();
    this.gain?.disconnect();
    this.source = null;
    this.filter = null;
    this.gain = null;
    this.mode = "off";
  }

  public start(mode: AmbientMode): AmbientMode {
    this.stop();
    if (mode === "off") return "off";
    const ctx = this.ensureContext();
    if (!ctx) return "off";

    const seconds = 3;
    const bufferSize = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Synthesize zero-asset soft noise buffer once (minimal CPU)
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (mode === "brown") {
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 2.6;
      } else {
        // Gentle filtered rain texture
        lastOut = lastOut * 0.72 + white * 0.28;
        data[i] = lastOut * 0.55;
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = mode === "brown" ? "lowpass" : "bandpass";
    filter.frequency.value = mode === "brown" ? 360 : 1200;
    filter.Q.value = mode === "brown" ? 0.7 : 0.45;

    const gain = ctx.createGain();
    gain.gain.value = mode === "brown" ? 0.14 : 0.09;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.source = src;
    this.filter = filter;
    this.gain = gain;
    this.mode = mode;
    return mode;
  }

  public playChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(528, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.18);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.7);
  }

  public getMode(): AmbientMode {
    return this.mode;
  }
}

export const ambientAudio = new AmbientAudioEngine();
