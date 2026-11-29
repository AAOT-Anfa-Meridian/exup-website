/* EXUP v3 — homepage chapters. */
(() => {
'use strict';
const { $, $$, clamp, RM, FINE } = window.EXUP;
const DESK = () => matchMedia('(min-width:901px)').matches;
const prog = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };
const sm = t => t * t * (3 - 2 * t);

/* =================== 01 · HERO =================== */
const hero = $('.hero');
if (hero && FINE && !RM) {
  let tx = 50, ty = 45, cx = 50, cy = 45;
  hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width * 100; ty = (e.clientY - r.top) / r.height * 100; });
  (function lp() { cx += (tx - cx) * .08; cy += (ty - cy) * .08; hero.style.setProperty('--mx', cx.toFixed(2) + '%'); hero.style.setProperty('--my', cy.toFixed(2) + '%'); requestAnimationFrame(lp); })();
} else if (hero) { // touch: the light drifts on its own
  let t = 0; const lp = () => { t += .004; hero.style.setProperty('--mx', (50 + Math.sin(t) * 22).toFixed(2) + '%'); hero.style.setProperty('--my', (44 + Math.cos(t * 1.3) * 12).toFixed(2) + '%'); if (!RM) requestAnimationFrame(lp); }; lp();
}

/* split-flap: letters shuffle through the alphabet before landing */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function flap(el, total = 900) {
  if (!el || RM || matchMedia('(max-width: 760px)').matches) return;   // phones: the title shows at once (speed, no layout shift)
  const leaves = [];
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const texts = []; let t; while ((t = w.nextNode())) texts.push(t);
  texts.forEach(tn => {
    const frag = document.createDocumentFragment();
    tn.nodeValue.split(/(\s+)/).forEach(word => {
      if (!word) return;
      if (/^\s+$/.test(word)) { frag.appendChild(document.createTextNode(word)); return; }
      const wd = document.createElement('span'); wd.className = 'flw'; wd.style.whiteSpace = 'nowrap';
      [...word].forEach(ch => { const s = document.createElement('span'); s.className = 'fl'; s.textContent = ch; s._f = ch; wd.appendChild(s); leaves.push(s); });
      frag.appendChild(wd);
    });
    tn.replaceWith(frag);
  });
  leaves.forEach(s => { const w = s.getBoundingClientRect().width; if (w) { s.style.width = w + 'px'; s.style.textAlign = 'center'; } });   // each leaf keeps its letter's width: no layout shift
  const t0 = performance.now();
  leaves.forEach((s, i) => { s._end = 260 + i / leaves.length * (total - 260) + Math.random() * 120; });
  (function step(now) {
    let busy = false;
    leaves.forEach(s => {
      if (now - t0 < s._end) { busy = true; if (/[A-Za-z]/.test(s._f)) s.textContent = GLYPHS[(Math.random() * 26) | 0]; }
      else if (s.textContent !== s._f) s.textContent = s._f;
    });
    if (busy) requestAnimationFrame(step);
  })(t0);
}
window.EXUP.flap = flap;
const heroTitle = $('#heroTitle');
document.addEventListener('exup:booted', () => setTimeout(() => flap(heroTitle, 1100), 150));
document.addEventListener('exup:lang', () => flap(heroTitle, 700));

/* =================== 02 · THE NOISE =================== */
const noise = $('#noise');
if (noise) {
  const SUBJ = [
    ['Growth Desk', 'Quick question, {first_name}'], ['Partnerships', 'Following up on my last email'], ['Outbound Ops', 'Touching base'], ['Sales Team', 'Did you see my message?'],
    ['Account Team', '15 minutes this week?'], ['Revenue', 'Boost your pipeline by 300%'], ['Growth Desk', 'Just circling back'], ['SDR', 'Hi {first_name}, quick intro'],
    ['Lead Gen', 'Last chance this quarter'], ['Partnerships', 'Re: Re: our conversation'], ['Outbound', 'Are you the right person?'], ['Marketing', 'Bumping this to the top'],
    ['Biz Dev', 'Can I steal 10 minutes?'], ['Sales', '{company} + us = growth'], ['Growth', 'One more try'], ['Outreach', 'Thoughts on this?'],
    ['Automation', 'Personalized just for you, {first_name}'], ['Team', 'Free audit for {company}'], ['SDR', 'Should I close your file?'], ['Pipeline', 'Not sure you saw this']
  ];
  const cols = $('#cols');
  for (let c = 0; c < 5; c++) {
    const col = document.createElement('div'); col.className = 'col'; col.style.setProperty('--sp', (38 + c * 9) + 's');
    let h = '';
    for (let k = 0; k < 2; k++) for (let i = 0; i < 14; i++) { const s = SUBJ[(i * 3 + c * 5) % SUBJ.length]; h += `<div class="mail"><b>${s[0]}</b><em>${s[1]}</em></div>`; }
    col.innerHTML = h; cols.appendChild(col);
  }
  const mS = $('#mSent'), mR = $('#mRep');
  const nstep = () => {
    if (!DESK() && innerWidth < 380) {}
    const p = prog(noise);
    const q1 = sm(clamp((p - .02) / .14)) * (1 - sm(clamp((p - .44) / .1)));
    const q2 = sm(clamp((p - .52) / .14));
    noise.style.setProperty('--q1', q1.toFixed(3));
    noise.style.setProperty('--q2', q2.toFixed(3));
    noise.style.setProperty('--b', (sm(clamp((p - .38) / .2)) * 9).toFixed(2));
    noise.style.setProperty('--dim', sm(clamp((p - .38) / .2)).toFixed(3));
    const k = sm(clamp((p - .05) / .35));
    mS.textContent = Math.round(k * 12480).toLocaleString('en-US');
    mR.textContent = Math.round(k * 3);
  };
  addEventListener('scroll', () => requestAnimationFrame(nstep), { passive: true }); nstep();
}

/* =================== 03 · FACE TO FACE — live demo =================== */
const msg = $('#msg');
if (msg) {
  const DM = {
    en: { dir: 'ltr', name: 'Michael Thompson', co: 'Northridge Partners', subject: 'A personal video for you, Michael', msg: 'Hi Michael, I took the time to record a personal video for you. Worth a play.', reply: 'Loved it. Are you free Thursday?' },
    fr: { dir: 'ltr', name: 'Sofia Castellano', co: 'Bellanova Group', subject: 'Une vidéo rien que pour vous, Sofia', msg: 'Bonjour Sofia, j’ai pris le temps d’enregistrer une vidéo rien que pour vous.', reply: 'J’ai adoré. Vous êtes disponible jeudi ?' },
    es: { dir: 'ltr', name: 'Mateo Ruiz', co: 'Avalon Partners', subject: 'Un vídeo solo para ti, Mateo', msg: 'Hola Mateo, me tomé el tiempo de grabar un vídeo solo para ti.', reply: '¡Me encantó! ¿Tienes un hueco el jueves?' },
    ar: { dir: 'rtl', name: 'Youssef Haddad', co: 'Cedar Capital', subject: 'فيديو خاص لك يا يوسف', msg: 'مرحباً يوسف، سجّلت لك فيديو خاصاً بك.', reply: 'أعجبني كثيراً. هل أنت متاح يوم الخميس؟' },
    zh: { dir: 'ltr', name: 'Li Wei', co: 'Hanyu Ventures', subject: '李伟，这是专门给你的视频', msg: '你好，李伟。我专门为你录了一段视频。', reply: '太棒了！你周四有空吗？' },
    ja: { dir: 'ltr', name: 'Haruto Sato', co: 'Kaido Holdings', subject: 'ハルトさんへ、特別な動画です', msg: 'こんにちは、ハルトさん。あなたのために動画を撮りました。', reply: '素晴らしいです！木曜日はご都合いかがですか？' }
  };
  const CH = {
    gmail: { tag: 'GMAIL', icon: 'i-gm', cls: 't-gm', name: 'Gmail', ph: ['Reply…', 'Répondre…'] },
    linkedin: { tag: 'LINKEDIN', icon: 'i-li', cls: 't-li', name: 'LinkedIn', ph: ['Write a message…', 'Écrire un message…'] },
    whatsapp: { tag: 'WHATSAPP', icon: 'i-wa', cls: 't-wa', name: 'WhatsApp', ph: ['Message', 'Message'], online: ['online', 'en ligne'] },
    instagram: { tag: 'INSTAGRAM', icon: 'i-ig', cls: 't-ig', name: 'Instagram', ph: ['Message…', 'Votre message…'], online: ['Active now', 'En ligne'] }
  };
  const ORDER = ['gmail', 'linkedin', 'whatsapp', 'instagram'], LANGS = ['en', 'fr', 'es', 'ar', 'zh', 'ja'];
  const V = 'v=3';
  const mv = $('#mv'), toast = $('#toast'), rep = $('#rep'), typ = $('#typ'), snd = $('#snd');
  const drum = $('#drum'), drumUl = $('ul', drum), lis = $$('li', drum), chans = $$('.chan');
  let ch = 'gmail', lang = 'en', auto = true, T = [], inView = false, sound = false;
  const site = () => (window.EXUP.lang() === 'fr' ? 1 : 0);
  const clear = () => { T.forEach(clearTimeout); T = []; };
  const later = (fn, ms) => T.push(setTimeout(fn, ms));
  function render() {
    const d = DM[lang], c = CH[ch], ini = d.name.split(' ').map(s => s[0]).join('').slice(0, 2);
    msg.dataset.ch = ch; msg.setAttribute('dir', d.dir);
    $('#av').textContent = ini; $('#nm').textContent = d.name;
    $('#co').textContent = c.online ? c.online[site()] : d.co;
    $('#chip').textContent = $('#tag').textContent = c.tag + ' · ' + lang.toUpperCase();
    $('#subj').textContent = d.subject; $('#subj').style.display = ch === 'gmail' ? '' : 'none';
    $('#txt').textContent = d.msg; rep.textContent = d.reply; $('#inp').textContent = c.ph[site()];
    $('#toastIc').className = 'tile ' + c.cls; $('#toastIc').innerHTML = `<svg><use href="#${c.icon}"/></svg>`;
    chans.forEach(b => b.classList.toggle('on', b.dataset.ch === ch));
    lis.forEach(li => li.classList.toggle('on', li.dataset.l === lang));
    const i = LANGS.indexOf(lang);
    if (drum.classList.contains('dep')) {
      const fr = site();
      lis.forEach((li, k) => { const st = $('.st', li); const v = k === i ? (fr ? 'Embarquement' : 'Boarding') : k < i ? (fr ? 'Parti ✓' : 'Departed ✓') : (fr ? 'À l’heure' : 'On time'); if (st.textContent !== v) { st.textContent = v; if (k === i && window.EXUP.flap) window.EXUP.flap(st, 500); } });
    } else drumUl.style.transform = `translateY(${-(i * 66 + 33)}px)`;
  }
  function play(newVideo) {
    clear(); render();
    rep.classList.remove('show'); typ.classList.remove('show'); toast.classList.remove('show');
    const d = DM[lang], c = CH[ch];
    if (newVideo) { mv.src = `assets/video/yanis-${lang}.mp4?${V}`; }
    mv.muted = !sound; mv.currentTime = 0; if (inView) mv.play().catch(() => {});
    $('#toastT').textContent = c.name + ' · EXUP';
    $('#toastS').textContent = window.EXUP.t('Your video was delivered to ', 'Votre vidéo a été livrée à ') + d.name.split(' ')[0];
    later(() => toast.classList.add('show'), 350);
    later(() => toast.classList.remove('show'), 2900);
    later(() => typ.classList.add('show'), 3600);
    later(() => { typ.classList.remove('show'); rep.classList.add('show');
      $('#toastS').textContent = d.name.split(' ')[0] + window.EXUP.t(' replied to your video', ' a répondu à votre vidéo'); toast.classList.add('show'); }, 5600);
    later(() => toast.classList.remove('show'), 7800);
    if (auto) later(next, 9000);
  }
  function next() { const i = ORDER.indexOf(ch); ch = ORDER[(i + 1) % ORDER.length]; if (ch === 'gmail') { lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; play(true); } else play(false); }
  window.EXUP.demo = { set(c, l) { auto = false; const nv = l && l !== lang; if (c) ch = c; if (l) lang = l; play(nv || !mv.src); }, resume() { auto = true; } };
  chans.forEach(b => b.addEventListener('click', () => { auto = false; ch = b.dataset.ch; play(false); }));
  lis.forEach(li => { li.addEventListener('click', () => { auto = false; lang = li.dataset.l; play(true); }); li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); li.click(); } }); });
  drum.addEventListener('wheel', e => { if (!DESK()) return; e.preventDefault(); auto = false; const i = clamp(LANGS.indexOf(lang) + (e.deltaY > 0 ? 1 : -1), 0, 5); if (LANGS[i] !== lang) { lang = LANGS[i]; play(true); } }, { passive: false });
  function setSound(on) { sound = on; mv.muted = !on; snd.setAttribute('aria-pressed', String(on)); if (on) { mv.currentTime = 0; mv.play().catch(() => {}); } }
  snd.addEventListener('click', () => setSound(!sound));
  $('.vid', msg).addEventListener('click', () => setSound(!sound));
  mv.addEventListener('ended', () => { if (!sound) { mv.currentTime = 0; mv.play().catch(() => {}); } });
  mv.loop = false; mv.addEventListener('ended', () => { mv.currentTime = 0; if (inView) mv.play().catch(() => {}); });
  document.addEventListener('exup:lang', () => render());
  // tilt
  if (FINE && !RM) {
    const wrap = $('.msg-wrap');
    wrap.addEventListener('pointermove', e => { const r = wrap.getBoundingClientRect(); msg.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 10 + 'deg'); msg.style.setProperty('--rx', -((e.clientY - r.top) / r.height - .5) * 8 + 'deg'); });
    wrap.addEventListener('pointerleave', () => { msg.style.setProperty('--ry', '0deg'); msg.style.setProperty('--rx', '0deg'); });
  }
  let started = false;
  new IntersectionObserver(es => es.forEach(e => {
    inView = e.isIntersecting;
    if (inView && !started) { started = true; play(true); }
    else if (inView) mv.play().catch(() => {});
    else { mv.pause(); if (sound) setSound(false); }
  }), { threshold: .25 }).observe(msg);
  render();
}

/* =================== 04 · GOLD — iris into the O =================== */
const gold = $('#gold');
if (gold) {
  const sky = $('.sky', gold), pv = $('#planeBg'), title = $('#goldTitle');
  const m = matchMedia('(max-width:900px)').matches;
  if (m) pv.poster = pv.dataset.posterM;
  pv.dataset.src = m ? pv.dataset.srcM : pv.dataset.src;
  window.EXUP.watchVideo(pv);
  let origin = null;
  const measure = () => {
    title.style.setProperty('--zz', 1); title.style.transform = 'none';
    const o = $('.o0', title); if (!o) return;
    const tr = title.getBoundingClientRect(), r = o.getBoundingClientRect(), st = $('.stage', gold).getBoundingClientRect();
    const cx = r.left + r.width * .5, cy = r.top + r.height * .52;
    origin = { tox: cx - tr.left, toy: cy - tr.top, sx: cx - st.left, sy: cy - st.top };
    title.style.transform = '';
    title.style.setProperty('--tox', origin.tox + 'px'); title.style.setProperty('--toy', origin.toy + 'px');
    gold.style.setProperty('--ox', origin.sx + 'px'); gold.style.setProperty('--oy', origin.sy + 'px');
  };
  const gstep = () => {
    if (!DESK()) { gold.style.removeProperty('--ir'); gold.classList.add('live'); return; }
    if (!origin) measure();
    const p = prog(gold);
    const z = clamp((p - .08) / .4);           // zoom into the O
    const zz = 1 + Math.pow(z, 2.6) * 34;
    title.style.setProperty('--zz', zz.toFixed(3));
    title.style.setProperty('--to', (1 - sm(clamp((z - .78) / .2))).toFixed(3));
    const diag = Math.hypot(innerWidth, innerHeight);
    const o = $('.o0', title), base = o ? o.getBoundingClientRect().width * .32 : 20;
    const ir = Math.min(diag, base * (z > 0 ? zz / 1 : 1) * (p > .06 ? 1 : sm(clamp(p / .06))));
    gold.style.setProperty('--ir', (p < .02 ? 0 : ir).toFixed(1) + 'px');
    gold.style.setProperty('--io', z.toFixed(3));
    const ao = sm(clamp((p - .5) / .1)); gold.style.setProperty('--ao', ao.toFixed(3));
    gold.style.setProperty('--fo', sm(clamp((p - .56) / .14)).toFixed(3));
    gold.classList.toggle('live', ao > .5);
  };
  addEventListener('scroll', () => requestAnimationFrame(gstep), { passive: true });
  addEventListener('resize', () => { origin = null; gstep(); });
  document.addEventListener('exup:lang', () => setTimeout(() => { origin = null; gstep(); }, 50));
  document.fonts && document.fonts.ready.then(() => { origin = null; gstep(); });
  gstep();

  // the two films
  const how = $('#howFilm'), hv = $('video', how);
  how.addEventListener('click', () => {
    if (!hv.src) hv.src = hv.dataset.src;
    if (hv.paused) { lv.muted = true; ls.setAttribute('aria-pressed', 'false'); hv.muted = false; hv.controls = true; hv.play().catch(() => {}); how.classList.add('playing'); }
  });
  hv.addEventListener('pause', () => { if (hv.ended) { how.classList.remove('playing'); hv.controls = false; } });
  const lf = $('#letterFilm'), lv = $('video', lf), ls = $('#letterSnd');
  window.EXUP.watchVideo(lv);
  const tog = () => { const on = lv.muted; lv.muted = !on; lv.loop = !on; if (on) { lv.currentTime = 0; if (!hv.paused) hv.pause(); } lv.play().catch(() => {}); ls.setAttribute('aria-pressed', String(on)); };
  ls.addEventListener('click', e => { e.stopPropagation(); tog(); });
  lv.addEventListener('click', tog);
  lv.addEventListener('ended', () => { lv.muted = true; lv.loop = true; ls.setAttribute('aria-pressed', 'false'); lv.play().catch(() => {}); });
  new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) { if (!hv.paused) hv.pause(); if (!lv.muted) { lv.muted = true; lv.loop = true; ls.setAttribute('aria-pressed', 'false'); } } }), { threshold: 0 }).observe($('.films', gold));
  window.EXUP.gold = { playHow(sec) { how.click(); if (sec) setTimeout(() => hv.pause(), sec * 1000); }, stop() { hv.pause(); } };
}

/* =================== 05 · HOW — horizontal flight =================== */
const howS = $('#how');
if (howS) {
  const track = $('#track'), panels = $$('.panel', track), stepLbl = $('#hStep');
  howS.style.setProperty('--panels', panels.length);
  const hstep = () => {
    if (!DESK()) { track.style.removeProperty('--tx'); return; }
    const p = prog(howS);
    const max = track.scrollWidth - innerWidth;
    const e = p; // linear keeps the panels in sync with the scroll wheel
    track.style.setProperty('--tx', (-e * max).toFixed(1) + 'px');
    howS.style.setProperty('--hp', p.toFixed(3));
    const i = Math.min(panels.length - 1, Math.round(p * (panels.length - 1)));
    stepLbl.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(panels.length).padStart(2, '0');
  };
  addEventListener('scroll', () => requestAnimationFrame(hstep), { passive: true }); addEventListener('resize', hstep); hstep();
}

/* =================== 06 · VOICES — split-flap arrivals =================== */
const rowsEl = $('#rows');
if (rowsEl) {
  const P = [
    { img: 'stephane', name: 'Stéphane Ohayon', f: 'sell', role: ['Real Estate Developer', 'Promoteur immobilier'], q: ['“In cold email, I was indistinguishable. No one was replying. With a personal video, I finally stood out.”', '« En cold email, je ne me distinguais pas. Personne ne répondait. Avec une vidéo personnelle, j’ai enfin sorti la tête du lot. »'] },
    { img: 'hubert', name: 'Hubert Taieb', f: 'sell', role: ['Data and Tech', 'Data et tech'], q: ['“EXUP bridges the gap automation left open, transforming prospecting into real interactions in a digital world.”', '« EXUP comble le vide laissé par l’automatisation et transforme la prospection en vraies interactions dans un monde digital. »'] },
    { img: 'emmanuelle', name: 'Emmanuelle Guilcher', f: 'sell', role: ['Entertainment and Broadcasting', 'Divertissement et audiovisuel'], q: ['“The platform allows us to reach producers in a more personal way and discover new projects faster.”', '« La plateforme nous permet de toucher les producteurs de façon plus personnelle et de découvrir de nouveaux projets plus vite. »'] },
    { img: 'saksham', name: 'Saksham Gupta', f: 'retain', role: ['Software Engineering', 'Ingénierie logicielle'], q: ['“An amazing way to reinforce the relationship between leaders and clients who deserve focus and personalization. A meaningful way to stay connected at scale.”', '« Une façon formidable de renforcer la relation entre les dirigeants et les clients qui méritent attention et personnalisation. Une vraie manière de rester proche, à grande échelle. »'] },
    { img: 'chase', name: 'Chase Eiserman', f: 'retain', role: ['Retail Business', 'Commerce de détail'], q: ['“EXUP gives us a powerful way to stay personal with thousands of customers and hundreds of suppliers at scale, strengthening loyalty far beyond traditional marketing.”', '« EXUP nous donne un moyen puissant de rester proches de milliers de clients et de centaines de fournisseurs, et renforce la fidélité bien au-delà du marketing traditionnel. »'] },
    { img: 'marc', name: 'Marc de Longeville', f: 'activate', role: ['Real Estate Broker', 'Agent immobilier'], q: ['“In my business, trust is the key word. EXUP lets me start every conversation with a real connection. A video brings the human in instantly.”', '« Dans mon métier, la confiance est le mot clé. EXUP me permet de commencer chaque conversation par un vrai lien. Une vidéo fait entrer l’humain immédiatement. »'] },
    { img: 'gary', name: 'Gary Guelblum', f: 'activate', role: ['B2B Services', 'Services B2B'], q: ['“By warming up leads through personalized video outreach, we approximately multiplied our conversion by 10.”', '« En réchauffant nos leads avec de la vidéo personnalisée, nous avons multiplié notre conversion par 10 environ. »'] }
  ];
  const CAT = {
    sell: { tag: ['To sell', 'Vendre'], lead: ['Win new revenue. · B2B SaaS', 'Gagner de nouveaux revenus. · SaaS B2B'], pain: ['Reach decision makers with a message they feel. Not another templated email they’ve learned to ignore.', 'Touchez les décideurs avec un message qu’ils ressentent. Pas un énième email template qu’ils ont appris à ignorer.'] },
    retain: { tag: ['To retain', 'Fidéliser'], lead: ['Keep your base loyal. · Event guests & clients', 'Garder votre base fidèle. · Invités & clients'], pain: ['Re-engage with a personal invitation. Not a mass-mailed reminder archived in seconds.', 'Relancez avec une invitation personnelle. Pas un rappel envoyé en masse, archivé en quelques secondes.'] },
    activate: { tag: ['To activate', 'Activer'], lead: ['Get the action you need. · Real estate & security', 'Obtenir l’action voulue. · Immobilier & sécurité'], pain: ['Open conversations a cold email never could. Employees ignore IT emails. They don’t ignore leadership’s face.', 'Ouvrez des conversations qu’un cold email n’ouvrirait jamais. Les salariés ignorent les emails de l’IT. Pas le visage de leur direction.'] }
  };
  const L = () => (window.EXUP.lang() === 'fr' ? 1 : 0);
  const pad = (s, n) => (s.length > n ? s.slice(0, n) : s + ' '.repeat(n - s.length));
  const cellsHTML = (s, n) => [...pad(s.toUpperCase(), n)].map(c => `<span class="cell" data-c="${c === ' ' ? '&nbsp;' : c}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  const rows = P.map((p, i) => {
    const r = document.createElement('div'); r.className = 'row'; r.dataset.f = p.f; r.tabIndex = 0; r.setAttribute('role', 'button');
    r.innerHTML = `<span class="cells c-n"></span><span class="cells c-r"></span><span class="cells c-c"></span><span class="st"></span>`;
    rowsEl.appendChild(r); r.addEventListener('click', () => { stopAuto(); select(i); });
    r.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stopAuto(); select(i); } });
    return r;
  });
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function flipCells(root) {
    if (RM) return;
    $$('.cell', root).forEach((c, k) => {
      const fin = c.dataset.c; if (fin === '&nbsp;' || c.innerHTML === '&nbsp;') { c.innerHTML = fin === '&nbsp;' ? '&nbsp;' : fin; return; }
      c.classList.add('go'); let n = 3 + ((k * 7) % 9);
      const it = setInterval(() => { if (--n <= 0) { clearInterval(it); c.classList.remove('go'); c.textContent = fin; } else c.textContent = chars[(Math.random() * 26) | 0]; }, 55);
    });
  }
  function paint(flip = true) {
    const l = L();
    rows.forEach((r, i) => {
      const p = P[i];
      $('.c-n', r).innerHTML = cellsHTML(p.name, 18);
      $('.c-r', r).innerHTML = cellsHTML(p.role[l], 14);
      $('.c-c', r).innerHTML = cellsHTML(CAT[p.f].tag[l], 10);
      if (flip) flipCells(r);
    });
    rows.forEach((r, i) => { $('.st', r).textContent = r.classList.contains('on') ? (l ? 'OUVERT' : 'OPEN') : (l ? 'ARRIVÉ ✓' : 'LANDED ✓'); });
  }
  const quote = $('#quote');
  let cur = 0;
  function select(i) {
    cur = i; const p = P[i], l = L(), c = CAT[p.f];
    rows.forEach((r, k) => r.classList.toggle('on', k === i));
    rows.forEach((r, k) => { $('.st', r).textContent = k === i ? (l ? 'OUVERT' : 'OPEN') : (l ? 'ARRIVÉ ✓' : 'LANDED ✓'); });
    quote.classList.add('out');
    setTimeout(() => {
      $('#qImg').src = `assets/img/people/${p.img}.jpg`; $('#qImg').alt = p.name;
      $('#qName').textContent = p.name; $('#qRole').textContent = p.role[l];
      $('#qText').textContent = p.q[l]; $('#qTag').textContent = c.tag[l]; $('#qLead').textContent = c.lead[l]; $('#qPain').textContent = c.pain[l];
      quote.classList.remove('out');
    }, 280);
  }
  let filter = 'all', autoT = null;
  $$('#tabs button').forEach(b => b.addEventListener('click', () => {
    stopAuto(); filter = b.dataset.f;
    $$('#tabs button').forEach(x => x.classList.toggle('on', x === b));
    rows.forEach(r => r.classList.toggle('off', filter !== 'all' && r.dataset.f !== filter));
    paint(true);
    const first = rows.findIndex(r => !r.classList.contains('off')); if (first >= 0) select(first);
  }));
  function stopAuto() { clearInterval(autoT); autoT = null; }
  const visible = () => rows.map((r, i) => (r.classList.contains('off') ? -1 : i)).filter(i => i >= 0);
  let shown = false;
  new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && !shown) { shown = true; paint(true); select(0); autoT = setInterval(() => { const v = visible(); select(v[(v.indexOf(cur) + 1) % v.length]); }, 6500); }
  }), { threshold: .3 }).observe(rowsEl);
  paint(false); select(0);
  document.addEventListener('exup:lang', () => { paint(true); select(cur); });
}

/* =================== 09 · BOARDING PASS =================== */
const pass = $('#pass');
if (pass) {
  const stub = $('#stub'), form = $('#miniForm'), inp = $('#mfEmail');
  const board = () => {
    pass.classList.add('done'); stub.classList.add('torn');
    window.EXUP.openCalendly(inp.value.trim());
    setTimeout(() => { pass.classList.remove('done'); stub.classList.remove('torn'); stub.style.setProperty('--dx', '0px'); }, 4200);
  };
  form.addEventListener('submit', e => {
    e.preventDefault();
    const v = inp.value.trim();
    if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { inp.setCustomValidity(window.EXUP.t('Please enter a valid email', 'Entrez un email valide')); inp.reportValidity(); setTimeout(() => inp.setCustomValidity(''), 1500); return; }
    board();
  });
  let sx = null, dx = 0;
  stub.addEventListener('pointerdown', e => { if (!DESK()) return; sx = e.clientX; dx = 0; stub.setPointerCapture(e.pointerId); stub.classList.add('drag'); });
  stub.addEventListener('pointermove', e => { if (sx == null) return; dx = clamp(e.clientX - sx, -10, 260); stub.style.setProperty('--dx', dx + 'px'); });
  const end = () => { if (sx == null) return; sx = null; stub.classList.remove('drag'); if (dx > 120) board(); else if (dx < 6) board(); else stub.style.setProperty('--dx', '0px'); };
  stub.addEventListener('pointerup', end); stub.addEventListener('pointercancel', () => { sx = null; stub.classList.remove('drag'); stub.style.setProperty('--dx', '0px'); });
  stub.addEventListener('click', () => { if (!DESK()) board(); });
  stub.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); board(); } });
}

/* =================== THE EXPERIENCE — guided tour =================== */
const xp = $('#xpBtn');
if (xp) {
  const hud = $('#hud'), lbl = $('#hudLbl'), bar = $('#hudProg'), pauseB = $('#hudPause'), exitB = $('#hudExit');
  const html = document.documentElement;
  const top = el => el.getBoundingClientRect().top + scrollY;
  const range = el => el.offsetHeight - innerHeight;
  let run = 0, paused = false;
  const N = { en: {}, fr: {} };
  const L = (en, fr) => window.EXUP.t(en, fr);
  const wait = (ms, id) => new Promise((res, rej) => {
    let left = ms, last = performance.now();
    const tick = () => { if (id !== run) return rej('stop'); const now = performance.now(); if (!paused) left -= now - last; last = now; if (left <= 0) res(); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  const go = async (y, dur, id) => { if (id !== run) throw 'stop'; while (paused) await wait(200, id); await window.EXUP.scrollTo(y, dur); if (id !== run) throw 'stop'; };
  const chapter = (en, fr, i, n) => { lbl.textContent = L(en, fr); bar.style.setProperty('--tp', ((i + 1) / n * 100).toFixed(0) + '%'); };
  async function tour() {
    const id = ++run; html.classList.add('touring'); paused = false; pauseB.textContent = '❚❚';
    const S = { noise: $('#noise'), demo: $('#departures'), arrival: $('#arrival'), meanwhile: $('#meanwhile'), gold: $('#gold'), how: $('#how'), voices: $('#voices'), trust: $('#trust'), book: $('#book') };
    const n = 15; let i = 0;
    try {
      chapter('The arrival', 'L’arrivée', i++, n); await go(0, 600, id);
      await go(top(S.arrival) + range(S.arrival) * .45, 9000, id); await wait(800, id);
      chapter('A personal video', 'Une vidéo personnelle', i++, n); await go(top(S.arrival) + range(S.arrival) * .6, 1600, id); await wait(6500, id);
      chapter('He was never here', 'Il n’était pas là', i++, n); await go(top(S.arrival) + range(S.arrival) * .84, 2600, id); await wait(3200, id);
      await go(top(S.arrival) + range(S.arrival) * .99, 3000, id); await wait(1500, id);
      chapter('Departures', 'Départs', i++, n); await go(top(S.demo) + 40, 2000, id);
      window.EXUP.demo && window.EXUP.demo.set('gmail', 'en'); await wait(6500, id);
      chapter('WhatsApp, in French', 'WhatsApp, en français', i++, n); window.EXUP.demo && window.EXUP.demo.set('whatsapp', 'fr'); await wait(6500, id);
      chapter('Instagram, in Japanese', 'Instagram, en japonais', i++, n); window.EXUP.demo && window.EXUP.demo.set('instagram', 'ja'); await wait(6000, id);
      window.EXUP.demo && window.EXUP.demo.resume();
      chapter('The noise', 'Le bruit', i++, n); await go(top(S.noise) + range(S.noise) * .3, 2200, id); await wait(1600, id);
      chapter('People answer to people', 'Les gens répondent aux gens', i++, n); await go(top(S.noise) + range(S.noise) * .72, 2000, id); await wait(2400, id);
      chapter('Your network is gold', 'Votre réseau vaut de l’or', i++, n);
      if (DESK()) { await go(top(S.gold) + range(S.gold) * .05, 1600, id); await go(top(S.gold) + range(S.gold) * .62, 4200, id); } else await go(top(S.gold), 1600, id);
      await wait(1200, id);
      chapter('The film', 'Le film', i++, n); window.EXUP.gold && window.EXUP.gold.playHow(14); await wait(14500, id);
      chapter('How we do it', 'Comment on fait', i++, n);
      if (DESK()) { for (let k = 0; k <= 4; k++) { await go(top(S.how) + range(S.how) * (k / 4), k ? 1500 : 1800, id); await wait(k ? 2600 : 3200, id); } }
      else { await go(top(S.how), 1600, id); await wait(3000, id); }
      chapter('Meanwhile, you.', 'Pendant ce temps, vous.', i++, n); await go(top(S.meanwhile), 1800, id); await wait(6000, id);
      chapter('Our clients, in their words', 'Nos clients, avec leurs mots', i++, n); await go(top(S.voices) + 60, 1800, id); await wait(7000, id);
      chapter('Trust', 'Confiance', i++, n); await go(top(S.trust), 1600, id); await wait(3500, id);
      chapter('Book a call', 'Réservez un appel', i++, n); await go(top(S.book) + 30, 1800, id); await wait(2500, id);
      lbl.textContent = L('Your seat is waiting', 'Votre place vous attend'); await wait(2500, id);
    } catch (e) { /* stopped */ }
    if (id === run) end();
  }
  function end() { run++; html.classList.remove('touring'); window.EXUP.stopScroll(); window.EXUP.gold && window.EXUP.gold.stop(); window.EXUP.demo && window.EXUP.demo.resume(); }
  xp.addEventListener('click', tour);
  exitB.addEventListener('click', end);
  pauseB.addEventListener('click', () => { paused = !paused; pauseB.textContent = paused ? '▶' : '❚❚'; if (paused) window.EXUP.stopScroll(); });
  const interrupt = e => { if (!html.classList.contains('touring')) return; if (e.target && e.target.closest && e.target.closest('#hud')) return; if (e.type === 'keydown' && !['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Space', ' ', 'Home', 'End', 'Escape'].includes(e.key)) return; end(); };
  addEventListener('wheel', interrupt, { passive: true }); addEventListener('touchstart', interrupt, { passive: true }); addEventListener('keydown', interrupt);
}
})();
