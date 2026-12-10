/* The layout desk: the Glitch Layout program, full screen, where Lumi drags the looks onto the pages of issue 08.
   The gallery game opens it twice: before the Archive (mode "blind": she places each look with her eyes only)
   and after the labels are back (mode "knowing": the real makers are shown, she keeps or changes her layout and rates each look).
   It lives in its own shadow root, so none of the game's styles reach it and none of its styles reach the game.

   LAYDESK.open({ mode, clock, looks: [{ id, title, src, maker, verdict, place, rate0 }], memo: { head, rows, lines, btn }, done(looks, seconds) })
   done gets [{ id, place, rate, moves }], place being cover | full | quarter | none */
(() => {
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const WHO = { ai: 'AI', human: 'a human', both: 'a human and AI' }, CHIP = { ai: 'AI', human: 'human', both: 'human + AI' };
const PLACE_S = { cover: 'on the cover', full: 'full page', quarter: 'quarter page', none: 'left out' };
const starTxt = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const CSS = `
:host{all:initial}
*{box-sizing:border-box}[hidden]{display:none!important}button{font:inherit;color:inherit;cursor:pointer}
#stage{position:fixed;inset:0;overflow:hidden;background:#0b0b10;font-family:"Montserrat","Helvetica Neue",Arial,sans-serif;line-height:1.5;-webkit-tap-highlight-color:transparent;animation:deskIn .35s ease-out}
@keyframes deskIn{0%{opacity:0}}
#app{position:absolute;left:0;top:0;width:1120px;height:640px;transform-origin:0 0;background:#1b1c22;color:#d8dce6;font-size:12px;display:grid;grid-template-rows:30px 42px 1fr 24px;overflow:hidden;user-select:none;-webkit-user-select:none}
#app .mb{display:flex;align-items:center;gap:18px;padding:0 14px;background:#121318;border-bottom:1px solid #2a2d38;font-size:12px;color:#c3c8d4}
#app .mb .lg{font-weight:900;letter-spacing:.06em;color:#eef1f5;margin-right:8px}#app .mb .lg b{font-weight:400;color:#8ff0ff;margin-left:4px}
#app .mb .docn{margin-left:auto;font-size:11px;color:#8a8f9c}#app .mb .clk{font-size:11px;color:#8a8f9c}
#app .strip{display:flex;gap:12px;align-items:center;padding:0 10px 0 14px;background:#17181e;border-bottom:1px solid #2a2d38}
#app .stepn{flex:none;font-weight:700;font-size:9px;letter-spacing:.2em;text-transform:uppercase;color:#06121a;background:#8ff0ff;border-radius:2px;padding:3px 7px}
#app .stept{flex:1;min-width:0;font-size:12.5px;font-weight:600;color:#eef1f5;line-height:1.3}
#app .need{flex:none;font-size:10.5px;color:#9aa0b0}
#app .go{flex:none;font-weight:700;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#07070c;background:linear-gradient(180deg,#fff,#cfd5df 45%,#8c94a3 52%,#e9edf3);border:0;border-radius:3px;padding:8px 14px}
#app .go:disabled{opacity:.35;cursor:default}#app .go:not(:disabled){animation:goPulse 1.4s ease-in-out infinite}
@keyframes goPulse{50%{box-shadow:0 0 0 4px rgba(143,240,255,.35)}}
#app .cols{display:grid;grid-template-columns:210px 1fr 232px;min-height:0}
#app .pages{padding:10px 12px;border-right:1px solid #2a2d38;background:#17181e;display:grid;gap:6px;align-content:start;overflow:hidden}
#app .ph{font-size:9px;letter-spacing:.2em;text-transform:uppercase;color:#6f7484;margin-top:6px}
#app .looks{display:grid;gap:6px}
#app .lk{display:grid;grid-template-columns:52px 1fr;gap:9px;align-items:center;padding:5px;border:1px solid #2a2d38;border-radius:3px;background:#1d1e26;cursor:grab;touch-action:none}
#app .lk.on{border-color:#8ff0ff;background:#1f2a33}
#app .lk img{width:52px;height:70px;object-fit:cover;object-position:50% 10%;display:block;background:#1a1c25;border-radius:1px;pointer-events:none}
#app .lt{display:grid;gap:2px;min-width:0}#app .lt b{font-size:12px;color:#eef1f5}
#app .where{font-size:10px;color:#9aa0b0}#app .lk.todo .where{color:#ffb07a}
#app .mini{font-size:10px;color:#8ff0ff;letter-spacing:.04em}#app .mini.no{color:#7a7f8e}
#app .chip{display:inline-block;justify-self:start;padding:2px 6px;border-radius:2px;border:1px solid #3a3e4c;font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:#d8dce6;white-space:nowrap}
#app .chip[data-m=human]{border-color:#ffb07a;color:#ffb07a}#app .chip[data-m=ai]{border-color:#8ad6ff;color:#8ad6ff}#app .chip[data-m=both]{border-color:#c9a9ff;color:#c9a9ff}
#app .canvas{background:#2a2b33;display:grid;place-items:center;padding:14px;min-height:0}
#app .spread{display:grid;grid-template-columns:1fr 1fr;gap:2px;width:100%;height:100%;box-shadow:0 20px 50px rgba(0,0,0,.6)}
#app .page{position:relative;background:#fff;overflow:hidden;color:#1b1b1f}
#app .page .kick{position:absolute;left:34px;top:30px;font-size:8px;letter-spacing:.24em;text-transform:uppercase;color:#777}
#app .page .hdl{position:absolute;left:34px;top:46px;right:34px;font-weight:900;font-size:33px;line-height:.95;letter-spacing:-.02em;text-transform:uppercase}
#app .page .sf{position:absolute;left:34px;top:122px;right:60px;font-size:10px;line-height:1.45;color:#333;font-weight:500}
#app .page .cols2{position:absolute;left:34px;right:34px;bottom:26px;height:62px;overflow:hidden;column-count:2;column-gap:14px;font-size:6.6px;line-height:1.5;color:#2a2a2e;text-align:justify}
#app .page .cols2 p{margin:0 0 6px}
#app .page .pn{position:absolute;right:10px;bottom:8px;font-size:9px;color:#777;z-index:5}
#app .slot{outline:1.5px dashed #a9aebb;outline-offset:-1.5px;background-color:#f0f0f3;cursor:pointer}
#app .slot .sl{position:absolute;inset:0;display:grid;place-items:center;align-content:center;gap:4px;text-align:center;font-weight:700;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#6d7280;pointer-events:none}
#app .slot .sl small{font-weight:500;font-size:9px;letter-spacing:.04em;text-transform:none;color:#8a8f9c}
#app .slot.has{outline-color:transparent}#app .slot.has>.sl{display:none}
#app.dragging .slot{outline:2px dashed #19b5cf;background-color:#dff5f9}
#app.dragging .slot.out{background-color:#14262b}
#app .slot.over{outline:3px solid #19b5cf!important}
#app .slot.full{position:absolute;left:34px;top:160px;width:150px;height:250px}
#app .slot.quarter{position:absolute;left:198px;top:160px;width:93px;height:155px}
#app .in{position:absolute;inset:0;background:#ddd 50% 10%/cover no-repeat;cursor:grab;touch-action:none;z-index:1}
#app .in.on{box-shadow:inset 0 0 0 3px #19b5cf}
#app .in i{position:absolute;left:0;right:0;bottom:0;padding:3px 5px;background:#fff;font:600 7px/1.3 "Montserrat",Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#444;font-style:normal;pointer-events:none}
#app .cover{background:#fff}
#app .cover .scrim{position:absolute;left:0;right:0;bottom:0;height:52%;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.82));z-index:2;pointer-events:none;display:none}
#app .cover .mast{position:absolute;left:0;right:0;top:14px;text-align:center;font-weight:900;font-size:80px;line-height:.9;letter-spacing:-.05em;color:#17171b;z-index:3;pointer-events:none}
#app .cover .iss{position:absolute;left:0;right:0;top:92px;text-align:center;font-size:7.5px;letter-spacing:.3em;text-transform:uppercase;font-weight:600;color:#17171b;z-index:3;pointer-events:none}
#app .cover .lines{position:absolute;left:22px;right:22px;bottom:22px;display:none;gap:5px;z-index:3;color:#fff;pointer-events:none}
#app .cover .lines b{font-weight:900;font-size:27px;line-height:.95;letter-spacing:-.02em;text-transform:uppercase}#app .cover .lines span{font-size:9px;font-weight:500;color:#d9dde6}
#app .cover.has .scrim{display:block}#app .cover.has .lines{display:grid}#app .cover.has .mast,#app .cover.has .iss{color:#fff;mix-blend-mode:difference}
#app .cover .in i{display:none}
#app .cover>.sl{inset:130px 26px 60px;border:1.5px dashed #a9aebb}
#app .slot.cover{outline:none}#app.dragging .slot.cover>.sl{border-color:#19b5cf}
#app .slot.out{position:relative;min-height:112px;display:flex;flex-wrap:wrap;gap:6px;align-content:flex-start;padding:8px;background-color:#111217;outline-color:#3a3e4c;border-radius:3px}
#app .slot.out .sl{font-size:9px;font-weight:500;letter-spacing:.04em;text-transform:none;color:#7a7f8e;padding:0 14px}
#app .slot.out .in{position:relative;inset:auto;width:54px;height:72px;filter:grayscale(1);opacity:.75;border-radius:1px}
#app .slot.out .in i{font-size:6px;padding:2px 3px}
#app .props{padding:10px 12px 12px;border-left:1px solid #2a2d38;background:#17181e;display:grid;gap:5px;align-content:start;font-size:11px;overflow:hidden}
#app .pv{position:relative;display:block;width:100%;height:250px;padding:0;border:1px solid #2a2d38;border-radius:2px;background:#0e0f13;overflow:hidden;cursor:zoom-in}
#app .pv img{width:100%;height:100%;object-fit:cover;object-position:50% 10%;display:block}
#app .pv span{position:absolute;right:6px;bottom:6px;font-size:8.5px;letter-spacing:.12em;text-transform:uppercase;color:#fff;background:rgba(0,0,0,.6);padding:3px 6px;border-radius:2px}
#app .nm{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:13px;font-weight:700;color:#eef1f5}#app .nm span{font-size:10px;font-weight:500;color:#9aa0b0}
#app .q{font-size:12.5px;font-weight:700;color:#eef1f5;margin-top:8px;line-height:1.3}
#app .stars{display:flex;gap:2px}#app .stars button{background:none;border:0;padding:0 2px;font-size:27px;line-height:1.1;color:#3d4150}#app .stars button.on{color:#8ff0ff}#app .stars button:hover{color:#c9f7ff}
#app .v{font-size:11px;color:#c3c8d4;line-height:1.4}#app .v.ok{color:#62f5b4}#app .v.no{color:#ff8fa0}
#app .st{display:flex;align-items:center;padding:0 14px;background:#121318;border-top:1px solid #2a2d38;font-size:10.5px;color:#8a8f9c;white-space:nowrap;overflow:hidden}
#app .memo{position:absolute;inset:0;z-index:8;display:grid;place-items:center;background:rgba(8,9,13,.74)}
#app .mc{width:540px;background:#17181e;border:1px solid rgba(143,240,255,.5);box-shadow:0 30px 80px rgba(0,0,0,.8),0 0 40px rgba(143,240,255,.15);animation:msgin .3s cubic-bezier(.2,.9,.3,1.2)}
@keyframes msgin{0%{transform:translateY(10px) scale(.95);opacity:0}}
#app .mc .mh{padding:9px 16px;background:#8ff0ff;color:#06121a;font-weight:700;font-size:11px;letter-spacing:.14em;text-transform:uppercase}
#app .mc .mbd{padding:16px 18px 6px;display:grid;gap:10px;font-size:14px;line-height:1.6;color:#e6eaf0}#app .mc .mbd p{margin:0}
#app .mc .mf{display:flex;justify-content:flex-end;padding:12px 18px 16px}
#app .rv{display:grid;grid-template-columns:46px 1fr;gap:12px;align-items:center;padding:6px 0;border-top:1px solid #2a2d38}#app .rv:first-of-type{border-top:0}
#app .rv img{width:46px;height:60px;object-fit:cover;object-position:50% 10%;display:block}
#app .rv div{display:grid;gap:2px;font-size:13px;line-height:1.35}#app .rv b{font-size:13px}#app .rv .ok{color:#62f5b4}#app .rv .no{color:#ff8fa0}
#ghost{position:fixed;z-index:6;width:72px;height:98px;margin:-49px 0 0 -36px;background:#ddd 50% 10%/cover no-repeat;border:2px solid #8ff0ff;border-radius:2px;box-shadow:0 14px 30px rgba(0,0,0,.6);pointer-events:none;transform:rotate(-3deg)}
#zoom{position:fixed;inset:0;z-index:7;display:grid;place-items:center;gap:10px;align-content:center;padding:20px;background:rgba(4,4,8,.93);cursor:zoom-out;font-family:"Montserrat",Arial,sans-serif}
#zoom img{max-width:100%;max-height:calc(100vh - 90px);display:block;box-shadow:0 30px 80px rgba(0,0,0,.8)}#zoom span{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#9a9db3}
#turn{position:fixed;left:12px;right:12px;bottom:12px;z-index:5;display:flex;gap:12px;align-items:center;justify-content:space-between;padding:10px 12px 10px 14px;border-radius:6px;border:1px solid rgba(143,240,255,.4);background:rgba(12,13,18,.95);font:13px/1.45 "Montserrat",Arial,sans-serif;color:#f1f3f8}
#turn button{flex:none;background:none;border:1px solid rgba(214,220,235,.18);border-radius:4px;padding:4px 10px;font-size:12px}
@media (prefers-reduced-motion:reduce){#stage,#app .go,#app .mc{animation:none!important}}`;
const HTML = `<div id="stage"><div id="app">
  <div class="mb"><span class="lg">GLITCH<b>LAYOUT</b></span><span>File</span><span>Edit</span><span>Layout</span><span>Type</span><span>Object</span><span>View</span><span>Window</span><span>Help</span><span class="docn">issue-08_2090.glay · cover + page 7 · 100%</span><span class="clk"></span></div>
  <div class="strip"><span class="stepn"></span><span class="stept"></span><span class="need"></span><button class="go" id="goBtn" type="button" disabled></button></div>
  <div class="cols">
    <aside class="pages"><div class="ph">Looks · 3 assets</div><div class="looks"></div>
      <div class="ph">Not in this issue</div><div class="slot out" data-slot="none" tabindex="0"><span class="sl">Drop a look here to leave it out</span></div></aside>
    <main class="canvas"><div class="spread">
      <div class="page cover slot" data-slot="cover" tabindex="0"><div class="scrim"></div><div class="mast">GLITCH</div><div class="iss">Issue 08 · the future issue</div><span class="sl">Cover<small>drop a look here</small></span><div class="lines"><b>The new couture</b><span class="ccred"></span></div><span class="pn">01</span></div>
      <div class="page"><div class="kick">Issue 08 · the looks</div><div class="hdl">The new couture</div><div class="sf">Lace, drape and red silk: the looks for the season ahead.</div>
        <div class="slot full" data-slot="full" tabindex="0"><span class="sl">Full page<small>drop a look here</small></span></div>
        <div class="slot quarter" data-slot="quarter" tabindex="0"><span class="sl">Quarter page<small>drop here</small></span></div>
        <div class="cols2"><p>Couture has always been a promise about time: hours of a hand, kept in cloth. This season the promise is harder to read. A seam can be drawn by a person, by a machine, or by both at once, and on the page they sit side by side.</p><p>We asked three ateliers for one finished look each and gave them the same brief. What came back is on these pages. Look first. The credit lines come after.</p></div><span class="pn">07</span></div>
    </div></main>
    <aside class="props"></aside>
  </div>
  <div class="st"></div>
  <div class="memo" hidden><div class="mc"><div class="mh"></div><div class="mbd"></div><div class="mf"><button class="go" id="memoBtn" type="button"></button></div></div></div>
</div></div>
<div id="turn" hidden><span>The layout is small on this screen. Make the window wider, or turn your phone sideways.</span><button type="button" id="turnOff">Close</button></div>
<div id="ghost" hidden></div>
<div id="zoom" hidden><img alt=""><span></span></div>`;

let host = null, R = null, O = null, LOOKS = [], SEL = null, T0 = 0, TURN_OFF = false, DRAG = null;
const $ = s => R.querySelector(s), $$ = s => R.querySelectorAll(s), byId = id => LOOKS.find(l => l.id === id), count = f => LOOKS.filter(f).length;
const knowing = () => O.mode === 'knowing', isOpen = () => !!host && host.style.display !== 'none';
const ready = () => LOOKS.every(l => l.place) && (!knowing() || LOOKS.every(l => l.rate));

function fit(){ if (!isOpen()) return; const s = Math.min(innerWidth / 1120, innerHeight / 640), tall = innerHeight > innerWidth;
  $('#app').style.transform = `translate(${(innerWidth - 1120 * s) / 2}px,${tall ? 0 : (innerHeight - 640 * s) / 2}px) scale(${s})`; $('#turn').hidden = TURN_OFF || s >= .7; }
/* a page holds one look: the look that was there swaps to where the new one came from */
function put(l, slot){ if (l.place !== slot){ if (slot !== 'none'){ const o = LOOKS.find(x => x !== l && x.place === slot); if (o) o.place = l.place; } l.place = slot; l.moves++; } SEL = l; render(); }
function starRow(val, set){ const r = el('div', 'stars'); for (let i = 1; i <= 5; i++){ const b = el('button', i <= val ? 'on' : '', '★'); b.type = 'button'; b.setAttribute('aria-label', i + ' of 5'); b.onclick = () => set(i); r.append(b); } return r; }
function zoom(l){ $('#zoom img').src = l.src; $('#zoom span').textContent = l.title + (knowing() ? ' · made by ' + WHO[l.maker] : '') + ' · click to close'; $('#zoom').hidden = false; }

function render(){ const K = knowing();
  const L = $('.looks'); L.replaceChildren();
  LOOKS.forEach(l => { const b = el('div', 'lk' + (l === SEL ? ' on' : '') + (l.place ? '' : ' todo')); b.dataset.look = l.id; const im = el('img'); im.src = l.src; im.alt = ''; im.draggable = false;
    const t = el('div', 'lt'); t.append(el('b', null, l.title), el('span', 'where', l.place ? PLACE_S[l.place] : 'not placed yet'));
    if (K){ const c = el('span', 'chip', CHIP[l.maker]); c.dataset.m = l.maker; t.append(c, el('span', 'mini' + (l.rate ? '' : ' no'), l.rate ? starTxt(l.rate) : 'not rated yet')); }
    b.append(im, t); L.append(b); });
  $$('[data-slot]').forEach(s => { s.querySelectorAll('.in').forEach(n => n.remove()); const ins = LOOKS.filter(l => l.place === s.dataset.slot); s.classList.toggle('has', ins.length > 0);
    ins.forEach(l => { const d = el('div', 'in' + (l === SEL ? ' on' : '')); d.dataset.look = l.id; d.style.backgroundImage = `url("${l.src}")`; d.append(el('i', null, K ? `${l.title} · ${WHO[l.maker]}` : l.title)); s.prepend(d); }); });
  const cv = LOOKS.find(l => l.place === 'cover'); $('.ccred').textContent = cv ? `On the cover: ${cv.title}` + (K ? ` · made by ${WHO[cv.maker]}` : '') : '';
  const P = $('.props'), l = SEL; P.replaceChildren(); P.append(el('div', 'ph', 'Selected look'));
  const pv = el('button', 'pv'), pim = el('img'); pv.type = 'button'; pim.src = l.src; pim.alt = l.title; pim.draggable = false; pv.append(pim, el('span', null, 'click to enlarge')); pv.onclick = () => zoom(l);
  const nm = el('div', 'nm', l.title); nm.append(el('span', null, l.place ? PLACE_S[l.place] : 'not placed yet')); P.append(pv, nm);
  if (!K) P.append(el('div', 'q', l.place ? 'Placed. Drag it somewhere else to move it.' : 'Where does this look go?'), el('div', 'v', l.place ? 'Click another look to see it here.' : 'Drag it onto the cover, a page, or into “Not in this issue”.'));
  else { const c = el('span', 'chip', 'made by ' + WHO[l.maker]); c.dataset.m = l.maker; const ok = l.verdict === l.maker; P.append(c, el('div', 'v ' + (ok ? 'ok' : 'no'), `You said ${l.verdict ? WHO[l.verdict] : 'nothing'} ${ok ? '✓' : '✗'}`));
    P.append(el('div', 'q', 'Now you know. How much do you like it?'), starRow(l.rate, v => { l.rate = v; render(); const n = LOOKS.find(x => !x.rate); if (n) setTimeout(() => { if (LOOKS.find(x => !x.rate) === n){ SEL = n; render(); } }, 420); }));
    if (l.rate0) P.append(el('div', 'v', `At first glance: ${starTxt(l.rate0)}`)); }
  const placed = count(x => x.place), rated = count(x => x.rate), moved = count(x => x.place !== x.start);
  $('.stepn').textContent = K ? 'Last check' : 'Issue 08';
  $('.stept').textContent = K ? 'Now you know who made them. Keep your layout or change it, and rate each look.' : 'Lay out the issue. Drag each look onto the cover or a page, or leave it out.';
  $('.need').textContent = K ? (placed < LOOKS.length ? `placed ${placed}/${LOOKS.length} · ` : '') + `rated ${rated}/${LOOKS.length}` : `placed ${placed}/${LOOKS.length}`;
  $('#goBtn').textContent = K ? 'Print issue 08 ▶' : 'Save the layout ▶'; $('#goBtn').disabled = !ready();
  $('.st').textContent = K ? `labels restored · printer waiting · ${moved} of ${LOOKS.length} looks moved since you knew` : `issue-08 · ${placed} of ${LOOKS.length} looks placed · maker forms: not received`; }

function dragEnd(){ $('#ghost').hidden = true; $('#app').classList.remove('dragging'); $$('.slot.over').forEach(s => s.classList.remove('over')); }
const slotAt = (x, y) => { const e = R.elementFromPoint(x, y); return (e && e.closest && e.closest('[data-slot]')) || null; };
function build(){ host = document.createElement('div'); host.id = 'layHost'; host.style.cssText = 'position:fixed;inset:0;z-index:80;display:none'; R = host.attachShadow({ mode: 'open' }); R.innerHTML = `<style>${CSS}</style>${HTML}`; document.body.appendChild(host);
  /* a press without moving selects the look; a press and move carries it to a page. Mouse or finger */
  R.addEventListener('pointerdown', e => { const t = e.target.closest && e.target.closest('[data-look]'); if (!t || !$('.memo').hidden) return; DRAG = { l: byId(t.dataset.look), x: e.clientX, y: e.clientY, on: false, id: e.pointerId }; });
  addEventListener('pointermove', e => { if (!DRAG || e.pointerId !== DRAG.id) return;
    if (!DRAG.on){ if (Math.hypot(e.clientX - DRAG.x, e.clientY - DRAG.y) < 7) return; DRAG.on = true; const g = $('#ghost'); g.style.backgroundImage = `url("${DRAG.l.src}")`; g.hidden = false; $('#app').classList.add('dragging'); }
    const g = $('#ghost'); g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px'; const s = slotAt(e.clientX, e.clientY); $$('.slot').forEach(x => x.classList.toggle('over', x === s)); });
  addEventListener('pointerup', e => { if (!DRAG || e.pointerId !== DRAG.id) return; const d = DRAG; DRAG = null;
    if (d.on){ const s = slotAt(e.clientX, e.clientY); dragEnd(); if (s) put(d.l, s.dataset.slot); else render(); } else { SEL = d.l; render(); } });
  addEventListener('pointercancel', () => { if (DRAG){ DRAG = null; dragEnd(); } });
  /* without dragging: select a look, then click (or press Enter on) the place it should go */
  const pick = s => { if (SEL && $('.memo').hidden) put(SEL, s.dataset.slot); };
  $$('[data-slot]').forEach(s => { s.addEventListener('click', e => { if (!e.target.closest('[data-look]')) pick(s); }); s.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); pick(s); } }); });
  $('#zoom').addEventListener('click', () => { $('#zoom').hidden = true; });
  $('#turnOff').addEventListener('click', () => { TURN_OFF = true; fit(); });
  $('#goBtn').addEventListener('click', () => { if (!ready()) return; const o = O, out = LOOKS.map(l => ({ id: l.id, place: l.place, rate: l.rate || 0, moves: l.moves })); host.style.display = 'none'; o.done(out, Math.round((Date.now() - T0) / 1000)); });
  addEventListener('resize', fit); }

window.LAYDESK = {
  open(o){ if (!host) build(); O = o; LOOKS = o.looks.map(l => ({ id: l.id, title: l.title, src: l.src, maker: l.maker, verdict: l.verdict || null, place: l.place || null, start: l.place || null, rate0: l.rate0 || 0, rate: 0, moves: 0 }));
    SEL = LOOKS[0]; T0 = Date.now(); $('.clk').textContent = o.clock || ''; $('#zoom').hidden = true; host.style.display = 'block'; fit(); render();
    const m = o.memo; if (!m){ $('.memo').hidden = true; return; }
    const B = $('.mbd'); B.replaceChildren(); $('.mh').textContent = m.head;
    if (m.rows) LOOKS.forEach(l => { const r = el('div', 'rv'), im = el('img'), d = el('div'), ok = l.verdict === l.maker; im.src = l.src; im.alt = '';
      d.append(el('b', null, `${l.title} · made by ${WHO[l.maker]}`), el('span', ok ? 'ok' : 'no', `You said ${l.verdict ? WHO[l.verdict] : 'nothing'} ${ok ? '✓' : '✗'}`)); r.append(im, d); B.append(r); });
    (m.lines || []).forEach(t => B.append(el('p', null, t))); $('#memoBtn').textContent = m.btn || 'OK'; $('#memoBtn').onclick = () => { $('.memo').hidden = true; T0 = Date.now(); }; $('.memo').hidden = false; },
  get isOpen(){ return isOpen(); },
  /* for testing by hand in the console */
  get looks(){ return LOOKS; }, put(id, slot){ put(byId(id), slot); }, rate(id, n){ byId(id).rate = n; render(); } };
})();
