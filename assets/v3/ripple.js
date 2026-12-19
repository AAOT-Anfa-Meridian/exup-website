/* EXUP — a photo that ripples a little where the mouse moves (Why EXUP's first screen).
   A WebGL canvas inside the photo layer redraws its own background image (cover-fitted at the same position),
   with a soft liquid distortion around the pointer: stronger when the mouse moves fast, settling when it stops.
   The photo's gradient (its ::after) stays on top. Computer only (fine pointer), off with reduced motion. */
(() => {
  if (!matchMedia('(pointer:fine)').matches || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const host = document.querySelector('.da-photo .da-img');
  if (!host) return;
  const sec = host.closest('.da-photo');

  const cv = document.createElement('canvas');
  cv.className = 'da-ripple';
  cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl', { antialias: false });
  if (!gl) return;
  host.prepend(cv);

  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}';
  const FS = `precision mediump float;
varying vec2 v;uniform sampler2D t;uniform vec2 res,img,pos,m;uniform float s,time;
void main(){
  vec2 sc=res/img; float k=max(sc.x,sc.y); vec2 sz=img*k; vec2 off=(res-sz)*pos;
  vec2 px=v*res; vec2 d=px-m; float r=length(d); float R=min(res.x,res.y)*.3;
  float fall=exp(-(r*r)/(R*R));
  float wave=sin(r*.04-time*5.)*fall*s;
  px+=(r>0.?d/r:vec2(0.))*wave*28.+vec2(sin(px.y*.018+time*2.),cos(px.x*.018+time*1.7))*fall*s*7.;
  gl_FragColor=texture2D(t,clamp((px-off)/sz,0.,1.));
}`;
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.remove(); return; }
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const ap = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n);
  const uRes = U('res'), uImg = U('img'), uPos = U('pos'), uM = U('m'), uS = U('s'), uT = U('time');

  // the same picture and framing the CSS shows
  const cs = getComputedStyle(host);
  const url = (cs.backgroundImage.match(/url\(["']?(.*?)["']?\)/) || [])[1];
  if (!url) { cv.remove(); return; }
  const bp = cs.backgroundPosition.split(' ').map(x => parseFloat(x) / 100);
  gl.uniform2f(uPos, isNaN(bp[0]) ? .5 : bp[0], isNaN(bp[1]) ? .5 : bp[1]);

  let ready = false;
  const im = new Image();
  im.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    gl.uniform2f(uImg, im.naturalWidth, im.naturalHeight);
    ready = true; cv.classList.add('on');
  };
  im.src = url;

  let W = 0, H = 0, dpr = 1;
  const size = () => {
    const r = host.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 1.5);
    W = Math.round(r.width * dpr); H = Math.round(r.height * dpr);
    cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); gl.uniform2f(uRes, W, H);
  };
  size(); addEventListener('resize', size);

  let mx = W / 2, my = H / 2, tx = mx, ty = my, str = 0, lx = null, ly = null, idle = 0;
  sec.addEventListener('pointermove', e => {
    const r = host.getBoundingClientRect();
    tx = (e.clientX - r.left) * dpr; ty = (e.clientY - r.top) * dpr;
    if (lx != null) str = Math.min(1, str + Math.hypot(e.clientX - lx, e.clientY - ly) / 240);
    lx = e.clientX; ly = e.clientY; idle = 0;
  });

  // draw only while the photo is on screen and something is still moving
  let onScreen = true;
  new IntersectionObserver(es => { onScreen = es[0].isIntersecting; }).observe(sec);
  const t0 = performance.now();
  const frame = now => {
    requestAnimationFrame(frame);
    if (!ready || !onScreen) return;
    if (str < .002 && ++idle > 90) return;
    mx += (tx - mx) * .12; my += (ty - my) * .12; str *= .955;
    gl.uniform2f(uM, mx, my); gl.uniform1f(uS, str); gl.uniform1f(uT, (now - t0) / 1000);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  requestAnimationFrame(frame);
})();
