/* Musica di sottofondo: generata nel browser oppure da un file audio.
   Parte solo quando il visitatore tocca il pulsante #music.
   data-preset="lounge"  -> pagina principale: piano elettrico, basso e ritmo leggero
   data-preset="lettura" -> pianoforte lento e pad morbido, senza ritmo
   data-src="file.mp3"   -> usa invece un brano registrato, in loop (data-volume, da 0 a 1; predefinito 0.2) */
{
  const mBtn = document.getElementById('music');
  const mLabel = document.getElementById('music-label');
  if (mBtn && mLabel && mBtn.dataset.src) {
    /* Brano registrato (data-src): parte piano, a volume basso, e gira in loop */
    const VOL = parseFloat(mBtn.dataset.volume || '.2');
    const au = new Audio(mBtn.dataset.src); au.loop = true; au.preload = 'none';
    /* Il volume passa da un nodo Web Audio: su iPhone il volume del lettore non si puo cambiare */
    let ctx = null, gain = null, on = false, offTimer = null;
    const setUi = v => {
      mBtn.setAttribute('aria-pressed', v ? 'true' : 'false');
      mBtn.setAttribute('aria-label', v ? 'Spegni la musica di sottofondo' : 'Attiva la musica di sottofondo');
      mLabel.textContent = v ? 'Pausa' : 'Musica';
    };
    const fail = () => { on = false; setUi(false); mLabel.textContent = 'Audio non disponibile'; };
    const level = (to, sec) => {
      if (gain) {
        const t = ctx.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(gain.gain.value, t);
        gain.gain.linearRampToValueAtTime(to, t + sec);
      } else { au.volume = to; }
    };
    au.addEventListener('error', fail);
    mBtn.addEventListener('click', () => {
      clearTimeout(offTimer);
      if (!on) {
        on = true; setUi(true);
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC && !ctx) {
            ctx = new AC(); gain = ctx.createGain(); gain.gain.value = 0;
            ctx.createMediaElementSource(au).connect(gain); gain.connect(ctx.destination);
          }
          if (ctx) ctx.resume();
        } catch (e) { ctx = null; gain = null; }
        au.play().then(() => level(VOL, 2.5)).catch(fail);
      } else {
        on = false; setUi(false);
        level(0, 1);
        offTimer = setTimeout(() => { if (!on) au.pause(); }, 1100);
      }
    });
  } else if (mBtn && mLabel) {
    const PRESETS = {
      lounge: {
        bpm: 82, drums: true, walk: true, pad: .035, keys: .045, lead: .07, fm: 1.4, wet: .55, revSec: 2.8,
        prog: [
          { bass: 38, keys: [53, 57, 60, 64, 65] },
          { bass: 43, keys: [53, 57, 59, 64] },
          { bass: 36, keys: [52, 55, 59, 62, 64] },
          { bass: 45, keys: [55, 59, 60, 64, 67] }
        ],
        motifs: [
          [[0, 76, 1], [1.5, 74, .5], [2, 72, 1], [3, 69, 1]],
          [[0, 71, 1.5], [2, 74, .5], [2.5, 72, .5], [3, 71, 1]],
          [[.5, 76, .5], [1, 79, 1], [2, 76, .5], [2.5, 74, 1.5]],
          [[0, 72, 2], [2.5, 69, .5], [3, 67, 1]]
        ]
      },
      lettura: {
        bpm: 60, drums: false, walk: false, pad: .03, keys: .035, lead: .055, fm: .6, wet: .75, revSec: 4,
        prog: [
          { bass: 41, keys: [57, 60, 64, 67] },
          { bass: 36, keys: [55, 59, 62, 64] },
          { bass: 45, keys: [55, 60, 64, 67] },
          { bass: 43, keys: [55, 59, 62, 66] }
        ],
        motifs: [
          [[0, 72, 2], [2, 76, 2]],
          [[0, 74, 1], [1, 71, 1], [2, 67, 2]],
          [[0, 76, 1.5], [1.5, 79, .5], [2, 76, 2]],
          [[0, 74, 2], [2, 71, 1], [3, 69, 1]]
        ]
      }
    };
    const P = PRESETS[mBtn.dataset.preset] || PRESETS.lounge;
    const BEAT = 60 / P.bpm, BAR = BEAT * 4;
    const hz = m => 440 * 2 ** ((m - 69) / 12);
    let ctx = null, out = null, rev = null, noiseBuf = null, timer = null, next = 0, bar = 0, playing = false;

    const impulse = sec => {
      const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2.6;
      }
      return b;
    };
    const piano = (m, t, dur, vel) => {
      const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
      car.type = 'sine'; mod.type = 'sine';
      car.frequency.value = hz(m); mod.frequency.value = hz(m) * 2;
      mg.gain.setValueAtTime(hz(m) * P.fm, t);
      mg.gain.exponentialRampToValueAtTime(hz(m) * .03, t + .9);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel, t + .012);
      g.gain.exponentialRampToValueAtTime(vel * .25, t + .8);
      g.gain.exponentialRampToValueAtTime(.0005, t + dur + 1);
      mod.connect(mg); mg.connect(car.frequency); car.connect(g); g.connect(out); g.connect(rev);
      car.start(t); mod.start(t); car.stop(t + dur + 1.1); mod.stop(t + dur + 1.1);
    };
    const pad = (keys, t) => {
      const f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(450, t);
      f.frequency.linearRampToValueAtTime(1000, t + BAR / 2);
      f.frequency.linearRampToValueAtTime(550, t + BAR);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(P.pad, t + 1);
      g.gain.linearRampToValueAtTime(0, t + BAR + .8);
      f.connect(g); g.connect(rev); g.connect(out);
      keys.forEach(k => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = hz(k); o.detune.value = (k % 3 - 1) * 6;
        o.connect(f); o.start(t); o.stop(t + BAR + .9);
      });
    };
    const bass = (m, t, dur, vel) => {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = hz(m);
      f.type = 'lowpass'; f.frequency.value = 400;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel, t + .03);
      g.gain.exponentialRampToValueAtTime(.001, t + dur);
      o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .05);
    };
    const kick = t => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + .18);
      g.gain.setValueAtTime(.32, t); g.gain.exponentialRampToValueAtTime(.001, t + .32);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + .35);
    };
    const shaker = (t, vel) => {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 7000;
      g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(.0005, t + .07);
      s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + .08);
    };
    const schedule = () => {
      while (next < ctx.currentTime + 1.2) {
        const c = P.prog[bar % P.prog.length], t = next;
        pad(c.keys, t);
        c.keys.forEach((k, i) => piano(k, t + i * (P.walk ? .025 : .09), BEAT * 1.6, P.keys));
        if (P.walk) {
          c.keys.forEach((k, i) => piano(k, t + BEAT * 2.5 + i * .02, BEAT * 1.2, P.keys * .7));
          bass(c.bass, t, BEAT * 1.4, .22); bass(c.bass + 7, t + BEAT * 1.5, BEAT * .8, .2); bass(c.bass + 12, t + BEAT * 3, BEAT * .9, .2);
        } else {
          bass(c.bass, t, BAR * .95, .16);
        }
        if (P.drums && bar >= 2) { kick(t); kick(t + BEAT * 2.5); }
        if (P.drums && bar >= 1) for (let i = 0; i < 8; i++) shaker(t + i * BEAT / 2, i % 2 ? .05 : .02);
        if (bar >= (P.drums ? 4 : 2) && bar % 2 === 0) {
          P.motifs[(bar / 2) % P.motifs.length].forEach(([b, n, d]) => piano(n, t + b * BEAT, d * BEAT, P.lead));
        }
        next += BAR; bar++;
      }
    };
    const setUi = on => {
      mBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      mBtn.setAttribute('aria-label', on ? 'Spegni la musica di sottofondo' : 'Attiva la musica di sottofondo');
      mLabel.textContent = on ? 'Pausa' : 'Musica';
    };
    const start = async () => {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { mLabel.textContent = 'Audio non disponibile'; return; }
        ctx = new AC();
        out = ctx.createGain(); out.gain.value = 0;
        const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
        out.connect(comp); comp.connect(ctx.destination);
        rev = ctx.createConvolver(); rev.buffer = impulse(P.revSec);
        const wet = ctx.createGain(); wet.gain.value = P.wet; rev.connect(wet); wet.connect(comp);
        noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .1), ctx.sampleRate);
        const nd = noiseBuf.getChannelData(0);
        for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      }
      await ctx.resume();
      next = ctx.currentTime + .1; bar = 0;
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.setValueAtTime(out.gain.value, ctx.currentTime);
      out.gain.linearRampToValueAtTime(.9, ctx.currentTime + 2);
      schedule();
      timer = setInterval(schedule, 200);
      playing = true; setUi(true);
    };
    const stop = () => {
      clearInterval(timer); timer = null; playing = false;
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + 1);
      setTimeout(() => { if (!playing) ctx.suspend(); }, 1600);
      setUi(false);
    };
    mBtn.addEventListener('click', () => {
      try { playing ? stop() : start().catch(() => { mLabel.textContent = 'Audio non disponibile'; }); }
      catch (e) { mLabel.textContent = 'Audio non disponibile'; }
    });
  }
}
