// audio.js — every sound is synthesised with WebAudio, no audio files.
// One job: kick thump, whistle, crowd cheer. Mute with M.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,
    crowdGain: null,
    crowdSource: null,
  };

  function ensure() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return true;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.ctx.destination);
      startCrowdBed(audio);
    } catch {
      return false;
    }
    return true;
  }

  // A quiet looped crowd bed: filtered noise, always on once audio starts.
  function startCrowdBed(a) {
    const len = a.ctx.sampleRate * 2;
    const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = a.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = a.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 500;
    filter.Q.value = 0.6;
    a.crowdGain = a.ctx.createGain();
    a.crowdGain.gain.value = 0.015;
    src.connect(filter).connect(a.crowdGain).connect(a.master);
    src.start();
    a.crowdSource = src;
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
      return audio.muted;
    },
    setCrowd(level) {
      // level 0..1: crowd bed swells with excitement.
      if (audio.crowdGain) {
        audio.crowdGain.gain.setTargetAtTime(
          0.015 + level * 0.09, audio.ctx.currentTime, 0.4,
        );
      }
    },
    kick(power = 1) {
      if (!ensure() || audio.muted) return;
      const t = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      const g = audio.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.09);
      g.gain.setValueAtTime(0.5 * power, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(g).connect(audio.master);
      osc.start(t);
      osc.stop(t + 0.13);
    },
    whistle(long = false) {
      if (!ensure() || audio.muted) return;
      const t0 = audio.ctx.currentTime;
      const blows = long ? [0, 0.28, 0.56] : [0];
      for (const off of blows) {
        const t = t0 + off;
        const osc = audio.ctx.createOscillator();
        const g = audio.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2350, t);
        osc.frequency.setValueAtTime(2650, t + 0.07);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
        g.gain.setValueAtTime(0.12, t + 0.16);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(g).connect(audio.master);
        osc.start(t);
        osc.stop(t + 0.24);
      }
    },
    cheer() {
      // A swell of crowd noise on a goal: white noise through a bandpass,
      // rising fast and fading over ~2.5 seconds.
      if (!ensure() || audio.muted) return;
      const t = audio.ctx.currentTime;
      const len = audio.ctx.sampleRate * 3;
      const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = audio.ctx.createBufferSource();
      src.buffer = buf;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.4;
      const g = audio.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.55, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, t + 2.6);
      src.connect(filter).connect(g).connect(audio.master);
      src.start(t);
    },
  };
}
