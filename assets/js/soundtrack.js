/* =========================================================
   Vanflame generative soundtrack: an original ambient loop synthesized
   live with Web Audio. No audio file, no licensing, ~0 KB to download.

   Layers:
     drone  : detuned saws + sub sine, slow-breathing lowpass
     embers : slow minor-pentatonic plucks through a feedback echo
     fire   : filtered noise with random crackle pops
   Usage: const s = VFSynth.create({ volume: 0.5 }); s.play(); s.pause();
   ========================================================= */
(function () {
  "use strict";

  const ROOT = 55; // A1
  const SCALE = [0, 3, 5, 7, 10, 12, 15, 17]; // A minor pentatonic, 2 octaves
  const hz = (semi) => ROOT * Math.pow(2, semi / 12);

  function create({ volume = 0.5 } = {}) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    let ctx = null, master = null, timer = null, playing = false;

    function build() {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);

      // echo bus
      const delay = ctx.createDelay(2);
      delay.delayTime.value = 0.42;
      const fb = ctx.createGain(); fb.gain.value = 0.45;
      const wet = ctx.createGain(); wet.gain.value = 0.5;
      const dlp = ctx.createBiquadFilter(); dlp.type = "lowpass"; dlp.frequency.value = 2200;
      delay.connect(dlp).connect(fb).connect(delay);
      dlp.connect(wet).connect(master);

      // drone
      const dlpf = ctx.createBiquadFilter(); dlpf.type = "lowpass"; dlpf.frequency.value = 420; dlpf.Q.value = 6;
      const dGain = ctx.createGain(); dGain.gain.value = 0.16;
      dlpf.connect(dGain).connect(master);
      for (const [type, f, det] of [["sawtooth", hz(0), -7], ["sawtooth", hz(0), 7], ["sawtooth", hz(7), 3], ["sine", hz(-12), 0]]) {
        const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det;
        o.connect(dlpf); o.start();
      }
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06;
      const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 260;
      lfo.connect(lfoAmt).connect(dlpf.frequency); lfo.start();

      // fire: looping noise, bandpassed, plus random crackles
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
      const nbp = ctx.createBiquadFilter(); nbp.type = "bandpass"; nbp.frequency.value = 700; nbp.Q.value = 0.6;
      const nGain = ctx.createGain(); nGain.gain.value = 0.025;
      noise.connect(nbp).connect(nGain).connect(master); noise.start();
      const crackleSrc = buf;

      function crackle(t) {
        const s = ctx.createBufferSource(); s.buffer = crackleSrc;
        const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1800 + Math.random() * 3000;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.12 + Math.random() * 0.18, t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.02 + Math.random() * 0.05);
        s.connect(hp).connect(g).connect(master);
        s.start(t, Math.random() * 1.5, 0.1);
      }

      function pluck(t, semi, vel) {
        const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = hz(semi + 24);
        const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 2400;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.09 * vel, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
        o.connect(f).connect(g);
        g.connect(master); g.connect(delay);
        o.start(t); o.stop(t + 2);
      }

      // scheduler: look-ahead so timing stays steady
      const STEP = 0.55;
      let next = ctx.currentTime + 0.1, step = 0, last = 2;
      timer = setInterval(() => {
        while (next < ctx.currentTime + 0.3) {
          if (step % 2 === 0 || Math.random() < 0.35) {
            last = Math.max(0, Math.min(SCALE.length - 1, last + Math.round((Math.random() - 0.5) * 4)));
            pluck(next, SCALE[last], step % 8 === 0 ? 1 : 0.6);
          }
          if (Math.random() < 0.7) crackle(next + Math.random() * STEP);
          next += STEP; step++;
        }
      }, 100);
    }

    function fade(to, sec) {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(to, t + sec);
    }

    return {
      get playing() { return playing; },
      async play() {
        if (!ctx) build();
        await ctx.resume();
        fade(Math.max(0, Math.min(1, volume)) * 0.6, 2.5);
        playing = true;
        return true;
      },
      pause() {
        if (!ctx) return;
        fade(0, 0.6);
        playing = false;
        setTimeout(() => { if (!playing) ctx.suspend(); }, 700);
      },
    };
  }

  window.VFSynth = { create };
})();
