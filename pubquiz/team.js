import { esc, fmt, store, rnd, connect, qr, joinUrl, scene, board } from './common.js';
const $ = s => document.querySelector(s), app = $('#app'), bar = $('#bar');
const [, code = '', tv = ''] = location.hash.toUpperCase().match(/^#([A-Z0-9]{6})(-TV)?$/) || [];
addEventListener('hashchange', () => location.reload());
let S = null, me = null, net = null, online = 0, shown = '', slow = false, timer = 0, waitCopy = false;
const pics = {}; // Bilder kommen getrennt vom Spielstand
const pic = i => S.qs[i].img ? `<img class="pic" data-pic="${i}" alt="Bild zu Frage ${i + 1}" ${pics[S.r + '_' + i] ? `src="${pics[S.r + '_' + i]}"` : ''}>` : '';
const K = 'pq:team:' + code;

const setScene = low => { const c = low ? 'low' : ''; if ($('#scene').dataset.c !== c || !$('#scene').innerHTML) { $('#scene').innerHTML = scene(c); $('#scene').dataset.c = c; } };
const showBar = html => { bar.hidden = !html; if (html) bar.firstElementChild.innerHTML = html; };
const roundHead = sub => `<div class="head"><span class="disc">${S.tie ? '!' : S.r + 1}</span><div><h2>${esc(S.name)}</h2><p>${sub}</p></div></div>`;
const left = () => S?.deadline ? Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000)) : null;
const clock = () => { const l = left(); return l === null ? '' : `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}`; };
setInterval(() => document.querySelectorAll('.clock').forEach(e => e.textContent = S?.phase === 'open' ? clock() : ''), 500);

const save = () => { store.set(K, me); };
const push = () => { if (me && net && !waitCopy) net.pub('t/' + me.id, me); };
const change = () => { me.rev = Math.max(Date.now(), me.rev + 1); save(); clearTimeout(timer); timer = setTimeout(push, 500); status(); };
const acked = () => S?.acks?.[me.id] >= me.rev;
// Solange der Quizmaster den Empfang nicht bestätigt hat, wird erneut gesendet.
setInterval(() => { if (me && S && me.rev && !acked()) push(); }, 4000);

function status() {
  const e = $('#sync'); if (!e || !me) return;
  e.textContent = !online ? 'Keine Verbindung – eure Antworten bleiben gespeichert' : acked() ? 'Alles angekommen' : 'Wird gesendet …';
}

function codeForm() {
  setScene();
  app.innerHTML = `<div class="stack"><h1>Hüttenquiz</h1><p>Scannt den QR-Code des Quizmasters oder tippt den Code ein.</p>
  <form class="stack"><div><label for="code">Code (6 Zeichen)</label><input id="code" maxlength="6" autocomplete="off" autocapitalize="characters" required pattern="[A-Za-z0-9]{6}"></div><button>Weiter</button></form></div>`;
  app.querySelector('form').onsubmit = e => { e.preventDefault(); location.hash = $('#code').value.toUpperCase(); };
}

function nameForm() {
  setScene(); showBar('');
  app.innerHTML = `<div class="stack"><h1>Hüttenquiz</h1><p>Fünf Runden, eine davon mit Bildern, Musik und Knobelfragen. Ein Handy pro Team genügt.</p>
  <form class="stack"><div><label for="team">Wie heißt euer Team?</label><input id="team" maxlength="40" autocomplete="off" required></div><button>Mitspielen</button><div id="msg"></div></form></div>`;
  app.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const name = $('#team').value.trim().replace(/\s+/g, ' '); if (!name) return;
    const same = S.teams.find(t => t.name.toLowerCase() === name.toLowerCase());
    if (!same) { me = { id: rnd(10), name, rev: 0, answers: {} }; net.sub('t/' + me.id); change(); shown = ''; return draw(); }
    $('#msg').innerHTML = `<p class="warn">„${esc(same.name)}“ gibt es schon.</p><button type="button" class="alt" id="same">Das sind wir – hier weiterspielen</button>`;
    $('#same').onclick = () => {
      me = { id: same.id, name: same.name, rev: 0, answers: {} }; waitCopy = true; shown = ''; net.sub('t/' + me.id);
      setTimeout(() => { if (waitCopy) { waitCopy = false; draw(); } }, 4000); draw();
    };
  };
}

function field(q, i, v) {
  const num = q.type === 'est' || q.type === 'num';
  const inp = q.type === 'set' ? `<textarea id="a${i}" rows="3" maxlength="200">${esc(v)}</textarea>` : `<input id="a${i}" maxlength="200" autocomplete="off" ${num ? 'inputmode="decimal"' : ''} value="${esc(v)}">`;
  return `<li><span class="disc s">${i + 1}</span><label for="a${i}">${esc(q.q)}</label>${pic(i)}${q.hint ? `<span class="note">${esc(q.hint)}</span>` : ''}${q.unit ? `<div class="unit">${inp}<span>${esc(q.unit)}</span></div>` : inp}</li>`;
}

function openRound() {
  const a = me.answers[S.r] ||= { a: [], done: false };
  app.innerHTML = roundHead(`${S.qs.length} ${S.qs.length > 1 ? 'Fragen' : 'Frage'} · Team ${esc(me.name)}`) + `<ol class="qs">${S.qs.map((q, i) => field(q, i, a.a[i] || '')).join('')}</ol>`;
  app.oninput = e => { const i = +e.target.id.slice(1); a.a[i] = e.target.value; if (a.done) { a.done = false; doneBtn(); } change(); };
  showBar(`<div><div class="clock">${clock()}</div><div class="net" id="sync"></div></div><button id="done"></button>`);
  const doneBtn = () => { $('#done').textContent = a.done ? 'Abgegeben – wieder ändern' : 'Antworten abgeben'; $('#done').classList.toggle('alt', a.done); app.querySelectorAll('input,textarea').forEach(x => x.readOnly = a.done); };
  $('#done').onclick = () => { a.done = !a.done; doneBtn(); change(); };
  doneBtn(); status();
}

const sols = () => S.sol.map((s, i) => { const m = S.marks?.[me?.id]?.[i];
  return `<li><span class="disc s">${i + 1}</span><span>${esc(S.qs[i].q)}</span>${pic(i)}<span class="sol">${esc(s.sol)}</span>${s.info ? `<span class="note">${esc(s.info)}</span>` : ''}${me ? `<span class="ans">Ihr: ${esc(me.answers[S.r]?.a[i] || '–')} · <b>${fmt(m || 0)} P</b></span>` : s.best ? `<span class="note">${esc(s.best)}</span>` : ''}</li>`; }).join('');

function draw() {
  document.body.dataset.r = S ? S.r : 0;
  if (!S) { setScene(); app.innerHTML = `<div class="stack"><h1>Hüttenquiz</h1><p>${slow ? 'Der Quizmaster ist noch nicht online. Sobald er das Quiz öffnet, geht es hier automatisch weiter.' : 'Verbinde …'}</p><p class="note">Code ${esc(code)} · ${online ? 'Verbindung steht' : 'noch keine Verbindung'}</p></div>`; return; }
  if (tv) return drawTv();
  if (me && S.kicked?.includes(me.id)) { me = null; store.del(K); shown = ''; }
  if (!me) { if (shown !== 'name') { shown = 'name'; nameForm(); } return; }
  const key = [S.phase, S.r, me.id, waitCopy].join();
  if (S.phase === 'open' && key === shown) return status();
  app.oninput = null; shown = key; showBar('');
  setScene(S.phase !== 'lobby' && S.phase !== 'final');
  if (waitCopy) { app.innerHTML = '<p>Lade eure Antworten …</p>'; return; }
  if (S.phase === 'open') { openRound(); scrollTo(0, 0); return; }
  if (S.phase === 'lobby') app.innerHTML = `<div class="stack"><h1>${esc(me.name)}</h1><p>Ihr seid dabei. Gleich geht es los – lasst diese Seite offen.</p><h3>Teams bisher</h3><ul class="chips">${S.teams.map(t => `<li>${esc(t.name)}</li>`).join('')}</ul></div>`;
  if (S.phase === 'grade') app.innerHTML = roundHead('Runde beendet') + '<p>Der Quizmaster wertet aus. Das Ergebnis erscheint gleich hier.</p>';
  if (S.phase === 'reveal') { const sum = (S.marks?.[me.id] || []).reduce((a, b) => a + b, 0);
    app.innerHTML = roundHead(S.tie ? 'Auflösung' : `${fmt(sum)} von ${S.qs.length} Punkten`) + `<h3>Zwischenstand</h3>${board(S.board, me.id)}<h3 style="margin:28px 0 16px">Lösungen</h3><ol class="qs">${sols()}</ol>`; scrollTo(0, 0); }
  if (S.phase === 'final') { const t = S.board.find(b => b.id === me.id);
    app.innerHTML = `<div class="stack"><h1>${t?.rank === 1 ? 'Gewonnen!' : t ? `Platz ${t.rank}` : 'Endstand'}</h1>${board(S.board, me.id)}</div>`; scrollTo(0, 0); }
}

function drawTv() {
  document.body.classList.add('tv'); setScene();
  const j = joinUrl(code);
  if (S.phase === 'lobby') app.innerHTML = `<div class="cols"><div class="stack"><h1>Hüttenquiz Les Arcs</h1><p>QR-Code scannen, Teamnamen eingeben, fertig.</p><ul class="chips">${S.teams.map(t => `<li>${esc(t.name)}</li>`).join('') || '<li>Noch kein Team</li>'}</ul>${scene()}</div><div class="stack"><div class="qr">${qr(j)}</div><p>Code: <span class="code">${esc(code)}</span></p></div></div>`;
  if (S.phase === 'open') app.innerHTML = roundHead(`${S.teams.filter(t => t.done).length} von ${S.teams.length} Teams haben abgegeben <span class="clock">${clock()}</span>`) + `<ol class="qs two">${S.qs.map((q, i) => `<li><span class="disc s">${i + 1}</span><span>${esc(q.q)}</span>${pic(i)}</li>`).join('')}</ol>`;
  if (S.phase === 'grade') app.innerHTML = roundHead('Runde beendet – es wird ausgewertet');
  if (S.phase === 'reveal') app.innerHTML = roundHead('Ergebnis der Runde') + `<div class="cols"><ol class="qs">${sols()}</ol><div>${board(S.board)}</div></div>`;
  if (S.phase === 'final') app.innerHTML = `<div class="stack"><h1>Endstand</h1>${board(S.board)}</div>`;
}

if (!code) codeForm();
else {
  if (!tv) { me = store.get(K); if (!me?.id) me = null; }
  draw(); setTimeout(() => { slow = true; if (!S) draw(); }, 6000);
  const hello = () => net?.pub('hello', { t: Date.now() }, false);
  net = await connect(code, ['s', 'm/+', ...(me ? ['t/' + me.id] : [])], {
    onOpen: () => setTimeout(() => { hello(); if (me && S && !acked()) push(); }, 300),
    onStatus: n => { online = n; if (!S) draw(); status(); },
    onMsg: (t, m) => {
      if (t === 's') { if (S && m.v <= S.v) return; S = m; draw(); }
      else if (t.startsWith('m/')) { const i = +t.slice(2); if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(m.src) && Number.isInteger(m.r)) { pics[m.r + '_' + i] = m.src; if (S?.r === m.r) document.querySelectorAll(`[data-pic="${i}"]`).forEach(e => { e.src = m.src; }); } }
      else if (me && t === 't/' + me.id && m.rev > me.rev) { // Zweites Handy im selben Team
        const first = waitCopy; waitCopy = false; me = m; save();
        if (first || S?.phase !== 'open') { shown = ''; draw(); }
        else { const a = me.answers[S.r]; if (a) { shown = ''; const f = document.activeElement?.id; openRound(); shown = [S.phase, S.r, me.id, waitCopy].join(); if (f) $('#' + f)?.focus({ preventScroll: true }); } }
      }
    }
  });
  setInterval(() => { if (!S) hello(); else if (S.qs?.some((q, i) => q.img && !pics[S.r + '_' + i])) net.pub('hello', { img: true }, false); }, 5000);
}
