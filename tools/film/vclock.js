// Virtual clock for frame-exact capture: time only moves when the recorder says so.
(() => {
  window.__realTimeout = window.setTimeout.bind(window);
  let VT = 0;
  const dateBase = Date.now();
  performance.now = () => VT;
  Date.now = () => dateBase + VT;
  // requestAnimationFrame: queued, flushed by __render()
  let rafQ = [], rafId = 0;
  window.requestAnimationFrame = cb => { rafQ.push([++rafId, cb]); return rafId; };
  window.cancelAnimationFrame = id => { rafQ = rafQ.filter(x => x[0] !== id); };
  // timers on virtual time
  let timers = [], tid = 0;
  const add = (cb, d, rep, a) => { if (typeof cb !== 'function') return 0; const id = ++tid; d = Math.max(0, +d || 0); timers.push({ id, at: VT + d, cb, rep: rep ? Math.max(1, d) : 0, a }); return id; };
  window.setTimeout = (cb, d, ...a) => add(cb, d, false, a);
  window.setInterval = (cb, d, ...a) => add(cb, d, true, a);
  window.clearTimeout = window.clearInterval = id => { timers = timers.filter(t => t.id !== id); };
  // media: the page sees a virtual clock; the real element stays paused and is seeked before each frame
  delete HTMLVideoElement.prototype.requestVideoFrameCallback;   // three.js then refreshes video textures every frame
  const P = HTMLMediaElement.prototype, g = n => Object.getOwnPropertyDescriptor(P, n);
  const CT = g('currentTime'), S = new WeakMap(), all = new Set();
  const st = v => { let s = S.get(v); if (!s) { s = { t: 0, rate: 1, paused: true, ended: false }; S.set(v, s); all.add(v); } return s; };
  Object.defineProperty(P, 'currentTime', { configurable: true, get() { return st(this).t; }, set(x) { const s = st(this); s.t = Math.max(0, +x || 0); s.ended = false; } });
  Object.defineProperty(P, 'playbackRate', { configurable: true, get() { return st(this).rate; }, set(x) { st(this).rate = +x; } });
  Object.defineProperty(P, 'paused', { configurable: true, get() { return st(this).paused; } });
  Object.defineProperty(P, 'ended', { configurable: true, get() { return st(this).ended; } });
  P.play = function () { const s = st(this); if (s.ended) { s.t = 0; s.ended = false; } if (s.paused) { s.paused = false; this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing')); } return Promise.resolve(); };
  P.pause = function () { const s = st(this); if (!s.paused) { s.paused = true; this.dispatchEvent(new Event('pause')); } };
  window.__media = () => [...all].filter(v => v.isConnected || v.src).map(v => { const s = st(v); return [(v.currentSrc || v.src || '').split('/').pop().split('?')[0], +s.t.toFixed(3), s.paused || s.ended ? 1 : 0, v.muted ? 1 : 0, +(+v.volume).toFixed(3), +s.rate.toFixed(3)]; });
  const yLog = [];
  window.__yLog = yLog;
  // 1) move time: timers, media
  window.__tick = ms => {
    const end = VT + ms;
    for (;;) {   // fire due timers in order
      timers.sort((a, b) => a.at - b.at);
      const t = timers[0]; if (!t || t.at > end) break;
      VT = t.at; if (t.rep) t.at += t.rep; else timers.shift();
      try { t.cb(...(t.a || [])); } catch (e) { console.error(e); }
    }
    VT = end;
    for (const v of all) {
      const s = st(v); if (s.paused || s.ended) continue;
      const d = v.duration; s.t += ms / 1000 * s.rate;
      if (d && s.t >= d) { if (v.loop) s.t %= d; else { s.t = d; s.ended = true; v.dispatchEvent(new Event('ended')); } }
      if (/yanis-gs/.test(v.currentSrc || v.src)) yLog.push([VT, s.t, s.rate, v.muted ? 0 : v.volume]);
    }
    return VT;
  };
  // 2) put the real video frames where the virtual clock says
  window.__sync = () => Promise.all([...all].filter(v => v instanceof HTMLVideoElement && v.readyState >= 1).map(v => new Promise(r => {
    const d = v.duration || 0, want = Math.min(Math.max(0, st(v).t), Math.max(0, d - 0.03));
    if (Math.abs(CT.get.call(v) - want) < 0.004 && v.readyState >= 2) return r();
    const done = () => { v.removeEventListener('seeked', done); r(); };
    v.addEventListener('seeked', done); CT.set.call(v, want);
    window.__realTimeout(r, 4000);
  })));
  // 3) draw: run the frame callbacks, then pin every CSS animation to virtual time
  const born = new WeakMap();
  window.__render = () => {
    const q = rafQ; rafQ = [];
    for (const [, cb] of q) { try { cb(VT); } catch (e) { console.error(e); } }
    for (const a of document.getAnimations()) {
      if (!born.has(a)) born.set(a, VT);
      try { a.pause(); a.currentTime = VT - born.get(a); } catch (e) {}
    }
  };
})();
