/**
 * Optional, subtle ambient evening breeze & water wash synthesized locally with Web Audio API.
 * Strictly OFF by default and only started on explicit user click.
 */
class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private active = false;

  start() {
    if (this.active || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const bufferSize = ctx.sampleRate * 3;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink/brown filtered wash
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i]!;
      data[i]! *= 1.8;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 1.4);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    this.ctx = ctx;
    this.gain = gain;
    this.active = true;
  }

  stop() {
    if (!this.active || !this.ctx || !this.gain) return;
    const ctx = this.ctx;
    const gain = this.gain;
    this.active = false;
    try {
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
      window.setTimeout(() => {
        ctx.close().catch(() => {});
      }, 700);
    } catch {
      ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.gain = null;
  }
}

export const ambientAudio = new AmbientAudioEngine();
