/* Daynest — Offline Web Audio API Cozy Sound Pack & Ambient Synthesizer */

class CozyAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.ambientMode = 'off';
    this.ambientNodes = null;
    this.rainTimer = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (!this.enabled) {
      this.stopAmbient();
    }
  }

  /* Cute soft kitten "Meow" synthesized with gliding formant oscillators */
  playMeow() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(0.18, now + 0.055);
    master.gain.exponentialRampToValueAtTime(0.14, now + 0.16);
    master.gain.exponentialRampToValueAtTime(0.0008, now + 0.48);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + 0.12);
    filter.frequency.exponentialRampToValueAtTime(1050, now + 0.44);

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(520, now);
    osc1.frequency.exponentialRampToValueAtTime(840, now + 0.11);
    osc1.frequency.exponentialRampToValueAtTime(610, now + 0.45);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1040, now);
    osc2.frequency.exponentialRampToValueAtTime(1680, now + 0.11);
    osc2.frequency.exponentialRampToValueAtTime(1180, now + 0.45);

    const g2 = ctx.createGain();
    g2.gain.value = 0.28;

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(master);
    master.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.5);
    osc2.stop(now + 0.5);
  }

  /* Soft pencil / paper scratch sound on task check-off */
  playScratch() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = 0.11;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(3400, now + duration);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  /* Warm soft chime for Focus Timer completion */
  playChime() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      const start = now + i * 0.16;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.15);
    });
  }

  createPinkNoiseBuffer(ctx, seconds = 3) {
    const size = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < size; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  setAmbient(mode) {
    this.stopAmbient();
    this.ambientMode = mode;
    if (mode === 'off' || !this.enabled) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(mode === 'purr' ? 0.22 : 0.14, ctx.currentTime + 0.5);
    master.connect(ctx.destination);

    const stopList = [];

    if (mode === 'purr') {
      const src = ctx.createBufferSource();
      src.buffer = this.createPinkNoiseBuffer(ctx, 3);
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 140;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 25;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.45;

      const breathLfo = ctx.createOscillator();
      breathLfo.type = 'sine';
      breathLfo.frequency.value = 0.34;
      const breathGain = ctx.createGain();
      breathGain.gain.value = 0.28;

      const modGain = ctx.createGain();
      modGain.gain.value = 0.55;

      lfo.connect(lfoDepth);
      lfoDepth.connect(modGain.gain);
      breathLfo.connect(breathGain);
      breathGain.connect(modGain.gain);

      const hum = ctx.createOscillator();
      hum.type = 'triangle';
      hum.frequency.value = 54;
      const humGain = ctx.createGain();
      humGain.gain.value = 0.08;

      src.connect(lp);
      lp.connect(modGain);
      hum.connect(humGain);
      humGain.connect(modGain);
      modGain.connect(master);

      src.start();
      lfo.start();
      breathLfo.start();
      hum.start();
      stopList.push(src, lfo, breathLfo, hum);
    } else if (mode === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = this.createPinkNoiseBuffer(ctx, 4);
      src.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 340;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;

      src.connect(hp);
      hp.connect(lp);
      lp.connect(master);
      src.start();
      stopList.push(src);

      this.rainTimer = setInterval(() => {
        if (!this.enabled || this.ambientMode !== 'rain' || !this.ctx) return;
        const dropOsc = this.ctx.createOscillator();
        const dropGain = this.ctx.createGain();
        const now = this.ctx.currentTime;
        dropOsc.type = 'sine';
        dropOsc.frequency.setValueAtTime(900 + Math.random() * 900, now);
        dropOsc.frequency.exponentialRampToValueAtTime(520, now + 0.06);
        dropGain.gain.setValueAtTime(0.001, now);
        dropGain.gain.linearRampToValueAtTime(0.018, now + 0.008);
        dropGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.07);
        dropOsc.connect(dropGain);
        dropGain.connect(master);
        dropOsc.start(now);
        dropOsc.stop(now + 0.08);
      }, 650);
    }

    this.ambientNodes = { master, stopList };
  }

  stopAmbient() {
    if (this.rainTimer) {
      clearInterval(this.rainTimer);
      this.rainTimer = null;
    }
    if (this.ambientNodes) {
      const { master, stopList } = this.ambientNodes;
      this.ambientNodes = null;
      try {
        if (this.ctx) {
          master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
        }
        setTimeout(() => {
          stopList.forEach((n) => {
            try { n.stop(); } catch (_) {}
          });
          try { master.disconnect(); } catch (_) {}
        }, 250);
      } catch (_) {}
    }
  }
}

export const audio = new CozyAudio();
