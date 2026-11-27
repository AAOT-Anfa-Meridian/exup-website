/* EXUP · sound design, synthesised in WebAudio (no samples, nothing to license).
   Off until the visitor's first click, then on, with a toggle in the bar. */
(() => {
  'use strict';
  const EX = window.EXUP = window.EXUP || {};
  let ctx = null, master = null, on = false, amb = null;
  const KEY = 'exup-sound';
  let pref = null; try { pref = localStorage.getItem(KEY); } catch (e) {}

  function boot() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3;
    master.disconnect(); master.connect(comp); comp.connect(ctx.destination);
    ambient();
  }
  const noiseBuf = (sec = 2) => { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  function ambient() {
    // sea + wind: two filtered noise beds with slow swells
    const src = ctx.createBufferSource(); src.buffer = noiseBuf(4); src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    const g = ctx.createGain(); g.gain.value = 0.0;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.09; lg.gain.value = 0.035; lfo.connect(lg); lg.connect(g.gain);
    src.connect(lp); lp.connect(g); g.connect(master); src.start(); lfo.start();
    // engine: low sawtooth pair through a lowpass, driven by the arrival scene
    const e1 = ctx.createOscillator(), e2 = ctx.createOscillator(); e1.type = e2.type = 'sawtooth';
    e1.frequency.value = 38; e2.frequency.value = 38.6;
    const ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 180; ef.Q.value = 4;
    const eg = ctx.createGain(); eg.gain.value = 0;
    e1.connect(ef); e2.connect(ef); ef.connect(eg); eg.connect(master); e1.start(); e2.start();
    amb = { g, eg, e1, e2, ef };
  }
  function set(v) {
    on = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) {}
    document.documentElement.classList.toggle('sound-on', v);
    document.querySelectorAll('.snd-toggle').forEach(b => b.setAttribute('aria-pressed', String(v)));
    if (v) { boot(); ctx.resume(); }
    if (master) master.gain.setTargetAtTime(v ? 0.9 : 0, ctx.currentTime, 0.25);
    if (amb) amb.g.gain.setTargetAtTime(v ? 0.05 : 0, ctx.currentTime, 0.8);
  }
  // first click anywhere switches sound on (unless the visitor turned it off before)
  addEventListener('pointerdown', function first(e) {
    removeEventListener('pointerdown', first, true);
    if (e.target.closest && e.target.closest('.snd-toggle')) return;
    if (pref !== '0') set(true);
  }, true);
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.snd-toggle'); if (b) set(!on); });

  const live = () => on && ctx;
  function burst({ dur = 0.2, f = 2000, q = 1, type = 'bandpass', gain = 0.5, attack = 0.002 } = {}) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(dur + 0.1);
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
    const g = ctx.createGain(); const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(flt); flt.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.1);
  }
  function tone({ f = 440, f2 = null, dur = 0.3, type = 'sine', gain = 0.3 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = type;
    o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  EX.sfx = {
    unlock() { if (!on) set(true); },
    // camera: mirror slap + shutter + flash capacitor whine
    flash() { if (!live()) return; burst({ dur: 0.05, f: 3200, q: 0.8, gain: 0.55 }); setTimeout(() => burst({ dur: 0.07, f: 1800, q: 1.2, gain: 0.4 }), 60); tone({ f: 2400, f2: 9000, dur: 0.5, gain: 0.025 }); },
    tear() { if (!live()) return; for (let i = 0; i < 14; i++) setTimeout(() => burst({ dur: 0.04 + Math.random() * 0.05, f: 1500 + Math.random() * 3500, q: 2, gain: 0.18 + Math.random() * 0.2 }), i * 22 + Math.random() * 18); },
    stamp() { if (!live()) return; tone({ f: 120, f2: 45, dur: 0.25, gain: 0.6 }); burst({ dur: 0.12, f: 600, q: 0.7, type: 'lowpass', gain: 0.5 }); },
    drop() { if (!live()) return; tone({ f: 900 + Math.random() * 500, f2: 260, dur: 0.18, gain: 0.08 }); },
    click() { if (!live()) return; burst({ dur: 0.02, f: 4000, q: 3, gain: 0.15 }); },
    engine(level, rpm) { if (!amb) return; const t = ctx.currentTime; amb.eg.gain.setTargetAtTime(on ? level * 0.16 : 0, t, 0.15); const f = 34 + rpm * 46; amb.e1.frequency.setTargetAtTime(f, t, 0.2); amb.e2.frequency.setTargetAtTime(f * 1.012, t, 0.2); amb.ef.frequency.setTargetAtTime(140 + rpm * 520, t, 0.2); }
  };
  if (pref === '1') document.documentElement.classList.add('sound-pending');
})();
