import { esc, fmt, store, rnd, seal, unseal, passKey, connect, qr, joinUrl, scene, board } from './common.js';
import { score, num } from './wertung.js';
const $ = s => document.querySelector(s), app = $('#app'), bar = $('#bar'), dlg = $('#dlg');
const SALT = 'huettenquiz-2026';
let pk, quiz, H, net, online = 0, pubT = 0;
const R = () => quiz.rounds[H.r];
const ids = () => Object.keys(H.teams);
const showBar = h => { bar.hidden = !h; bar.firstElementChild.innerHTML = h || ''; };

/* ---------- Anmeldung ---------- */
async function unlock(pass) {
  const k = await passKey(pass, SALT);
  const r = await fetch('fragen.enc', { cache: 'no-cache' }); if (!r.ok) throw Error('net');
  const text = (await r.text()).trim();
  try { quiz = await unseal(k, text); } catch { throw Error('pass'); }
  pk = k; store.set('pq:pass', pass);
}
function login(msg = '') {
  $('#scene').innerHTML = scene();
  app.innerHTML = `<div class="stack"><h1>Quizleitung</h1><form class="stack"><div><label for="pass">Kennwort</label><input id="pass" autocomplete="off" autocapitalize="none" required></div><button>Öffnen</button><p class="err" role="alert">${msg}</p></form></div>`;
  app.querySelector('form').onsubmit = async e => { e.preventDefault(); const b = app.querySelector('button'); b.disabled = true; b.textContent = 'Einen Moment …';
    try { await unlock($('#pass').value); start(); } catch (x) { login(x.message === 'pass' ? 'Das Kennwort stimmt nicht.' : 'Die Fragen ließen sich nicht laden. Ist das Internet an?'); } };
}
function start() {
  const old = store.get('pq:host');
  if (old?.code) { H = old; return run(); }
  app.innerHTML = `<div class="stack"><h1>Quizleitung</h1><button id="new">Neues Quiz starten</button>
  <details><summary>Laufendes Quiz auf diesem Gerät übernehmen</summary><form class="stack"><div><label for="code">Code des laufenden Quiz</label><input id="code" maxlength="6" autocapitalize="characters" autocomplete="off" required></div><button class="alt">Übernehmen</button><p class="err" id="e"></p></form></details></div>`;
  $('#new').onclick = fresh;
  app.querySelector('form').onsubmit = async e => { e.preventDefault(); const code = $('#code').value.trim().toUpperCase(); $('#e').textContent = 'Suche …';
    let best = null; const n = await connect(code, ['h'], { onMsg: async (t, m) => { try { const h = await unseal(pk, m.x); if (!best || h.v > best.v) best = h; } catch {} } });
    setTimeout(() => { n.end(); if (best) { H = best; save(); run(); } else $('#e').textContent = 'Unter diesem Code wurde kein Quiz gefunden.'; }, 6000); };
}
function fresh() { H = { code: rnd(6), v: 0, phase: 'lobby', r: 0, teams: {}, marks: {}, shown: [], kicked: [], deadline: 0, edits: {} }; save(); run(); }

/* ---------- Zustand ---------- */
const save = () => store.set('pq:host', H);
const ans = (id, r, i) => H.teams[id].answers?.[r]?.a?.[i] || '';
function autoMark(r, keep) {
  const m = keep ? H.marks[r] || {} : {}; for (const id of ids()) m[id] ||= [];
  quiz.rounds[r].qs.forEach((q, i) => { const s = score(q, Object.fromEntries(ids().map(id => [id, ans(id, r, i)]))); for (const id of ids()) if (m[id][i] === undefined) m[id][i] = s[id]; });
  H.marks[r] = m;
}
function ranking() {
  const main = H.shown.filter(r => !quiz.rounds[r].tie), tie = H.shown.find(r => quiz.rounds[r].tie);
  const rows = ids().map(id => { const rounds = quiz.rounds.filter(x => !x.tie).map((_, r) => main.includes(r) ? (H.marks[r]?.[id] || []).reduce((a, b) => a + b, 0) : 0);
    const v = tie === undefined ? null : num(ans(id, tie, 0), 1, quiz.rounds[tie].qs[0].unit);
    return { id, name: H.teams[id].name, rounds, total: rounds.reduce((a, b) => a + b, 0), d: tie === undefined ? 0 : v === null ? 1e12 : Math.abs(v - quiz.rounds[tie].qs[0].n) }; });
  rows.sort((a, b) => b.total - a.total || a.d - b.d || a.name.localeCompare(b.name));
  rows.forEach((t, i) => { const p = rows[i - 1]; t.rank = p && p.total === t.total && p.d === t.d ? p.rank : i + 1; });
  return rows;
}
function publicState() {
  const q = R(), s = { v: H.v, phase: H.phase, r: H.r, name: q.name, tie: !!q.tie, deadline: H.deadline, kicked: H.kicked,
    teams: ids().map(id => ({ id, name: H.teams[id].name, done: !!H.teams[id].answers?.[H.r]?.done })), acks: Object.fromEntries(ids().map(id => [id, H.teams[id].rev])) };
  if (['open', 'grade', 'reveal'].includes(H.phase)) s.qs = q.qs.map(({ q, type, unit, hint }) => ({ q, type, unit, hint }));
  if (H.phase === 'reveal') { s.sol = q.qs.map((x, i) => ({ sol: x.sol, info: x.info, best: 'Richtig: ' + (ids().filter(id => H.marks[H.r][id]?.[i] === 1).map(id => H.teams[id].name).join(', ') || 'niemand') })); s.marks = H.marks[H.r]; }
  if (H.phase === 'reveal' || H.phase === 'final') s.board = ranking().map(({ d, ...x }) => x);
  return s;
}
function commit(redraw = true) {
  H.v = Math.max(Date.now(), H.v + 1); save(); if (redraw) draw();
  clearTimeout(pubT); pubT = setTimeout(send, 120);
}
async function send() { if (!net) return; net.pub('s', publicState()); net.pub('h', { x: await seal(pk, H) }); }

function receive(id, m) {
  if (!/^[A-Z0-9]{10}$/.test(id) || m?.id !== id || H.kicked.includes(id) || typeof m.name !== 'string' || !(m.rev > (H.teams[id]?.rev || 0))) return;
  const t = H.teams[id], a = {};
  quiz.rounds.forEach((q, r) => { const x = m.answers?.[r]; if (x && Array.isArray(x.a)) a[r] = { a: q.qs.map((_, i) => String(x.a[i] ?? '').slice(0, 200)), done: !!x.done }; });
  // Nur die gerade offene Runde nimmt Änderungen an
  const answers = { ...(t?.answers || {}) }; if (H.phase === 'open' && a[H.r]) answers[H.r] = a[H.r];
  H.teams[id] = { name: t?.name || m.name.trim().slice(0, 40) || 'Team', rev: m.rev, answers };
  for (const r of Object.keys(H.marks)) autoMark(r, true);
  commit();
}

/* ---------- Ablauf ---------- */
const go = (phase, r = H.r) => { H.phase = phase; H.r = r; H.deadline = 0; scrollTo(0, 0); commit(); };
const open = r => go('open', r);
const close = () => { autoMark(H.r); go('grade'); };
const reveal = () => { if (!H.shown.includes(H.r)) H.shown.push(H.r); go('reveal'); };
setInterval(() => { if (H?.phase === 'open' && H.deadline) { const l = Math.ceil((H.deadline - Date.now()) / 1000); const e = $('.clock'); if (e) e.textContent = l > 0 ? `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}` : '0:00'; if (l <= -3) close(); } }, 500);

function draw() {
  document.body.dataset.r = H.r;
  const q = R(), last = quiz.rounds.findIndex(x => x.tie) - 1, n = ids().length, low = H.phase !== 'lobby';
  if ($('#scene').dataset.l !== String(low)) { $('#scene').innerHTML = scene(low ? 'low' : ''); $('#scene').dataset.l = low; }
  const head = s => `<div class="head"><span class="disc">${q.tie ? '!' : H.r + 1}</span><div><h2>${esc(q.name)}</h2><p>${s}</p></div></div>`;
  const openDetails = [...app.querySelectorAll('details[open]')].map(d => d.id);
  let h = '', b = '';
  if (H.phase === 'lobby') {
    h = `<div class="stack"><h1>Quizleitung</h1><p>Lasst alle Teams diesen Code scannen.</p><div class="qr">${qr(joinUrl(H.code))}</div><p>Code: <span class="code">${H.code}</span></p>
    <h3>${n} ${n === 1 ? 'Team' : 'Teams'}</h3>${n ? `<ul class="chips">${ids().map(id => `<li>${esc(H.teams[id].name)}</li>`).join('')}</ul>` : '<p class="note">Noch niemand da.</p>'}</div>`;
    b = `<button data-do="next" ${n ? '' : 'disabled'}>Runde 1 starten</button>`;
  }
  if (H.phase === 'open') {
    const done = ids().filter(id => H.teams[id].answers?.[H.r]?.done).length;
    h = head(`${done} von ${n} Teams haben abgegeben`) + `<ul class="chips" style="margin-bottom:24px">${ids().map(id => { const a = H.teams[id].answers?.[H.r]; return `<li class="${a?.done ? 'ok' : ''}">${esc(H.teams[id].name)} · ${a?.done ? 'fertig' : `${(a?.a || []).filter(Boolean).length}/${q.qs.length}`}</li>`; }).join('')}</ul>
    <h3 style="margin-bottom:16px">Zum Vorlesen</h3><ol class="qs">${q.qs.map((x, i) => `<li><span class="disc s">${i + 1}</span><span>${esc(x.q)}</span><details id="d${i}" style="border:0;padding:0"><summary class="note">Lösung</summary><span class="sol">${esc(x.sol)}</span></details></li>`).join('')}</ol>`;
    b = `${H.deadline ? '<span class="clock"></span>' : '<button class="alt" data-do="timer">2-Min.-Uhr</button>'}<button data-do="close">Runde schließen</button>`;
  }
  if (H.phase === 'grade') {
    h = head('Auswertung – nur du siehst das') + `<p>Die Wertung ist ein Vorschlag. Tippe auf eine Punktzahl, um sie zu ändern (0, ½, 1).</p><div class="stack">${q.qs.map((x, i) => `<section class="grade"><p><b>${i + 1}.</b> ${esc(x.q)}</p><p class="sol">${esc(x.sol)}</p><table>${ids().map(id => { const m = H.marks[H.r]?.[id]?.[i] ?? 0; return `<tr><td>${esc(H.teams[id].name)}</td><td class="ans">${esc(ans(id, H.r, i) || '–')}</td><td><button class="mark" data-m="${m}" data-id="${id}" data-i="${i}" aria-label="Punkte ${m}">${fmt(m)}</button></td></tr>`; }).join('')}</table></section>`).join('')}</div>`;
    b = `<button class="alt" data-do="reopen">Wieder öffnen</button><button data-do="reveal">Veröffentlichen</button>`;
  }
  if (H.phase === 'reveal') {
    const rk = ranking(), tieTop = rk.filter(t => t.rank === 1).length > 1;
    h = head('Ergebnis ist bei allen sichtbar') + board(rk) + `<p style="margin-top:16px"><button class="alt small" data-do="regrade">Wertung korrigieren</button></p>`;
    b = H.r < last ? `<button data-do="next">Runde ${H.r + 2} starten</button>` : !q.tie && tieTop ? `<button data-do="tie">Stechfrage</button><button class="alt" data-do="final">Endstand</button>` : `<button data-do="final">Siegerehrung</button>`;
  }
  if (H.phase === 'final') { h = `<div class="stack"><h1>Endstand</h1>${board(ranking())}</div>`; b = `<button class="alt" data-do="reset">Quiz beenden und löschen</button>`; }
  h += `<div style="margin-top:36px"><details id="more"><summary>Teams, Leinwand und Fragen</summary><div class="stack" style="padding-top:14px">
    <a class="btn alt" target="_blank" rel="noopener" href="./#${H.code}-tv">Leinwand-Ansicht öffnen</a>
    ${H.phase !== 'lobby' ? `<div class="qr">${qr(joinUrl(H.code))}</div><p>Code: <span class="code">${H.code}</span></p>` : ''}
    ${ids().map(id => `<div class="row"><span style="flex:1">${esc(H.teams[id].name)}</span><button class="alt small" data-do="kick" data-id="${id}">Entfernen</button></div>`).join('')}
    <button class="alt" data-do="edit">Fragen ansehen und ändern</button>${H.phase !== 'final' ? '<button class="alt" data-do="reset">Neu anfangen</button>' : ''}</div></details>
    <p class="note" id="st"></p></div>`;
  app.innerHTML = h; for (const d of openDetails) if (d) document.getElementById(d)?.setAttribute('open', ''); showBar(b); stat();
}
const stat = () => { const e = $('#st'); if (e) { e.textContent = online ? `Verbunden über ${online} von 3 Vermittlern. Lass diese Seite offen.` : 'Keine Verbindung. Prüfe das Internet – der Spielstand bleibt gespeichert.'; e.classList.toggle('err', !online); } };

function ask(text, yes, fn) { dlg.innerHTML = `<div class="stack"><p>${esc(text)}</p><div class="row"><button id="y">${esc(yes)}</button><button class="alt" id="n">Abbrechen</button></div></div>`; $('#y').onclick = () => { dlg.close(); fn(); }; $('#n').onclick = () => dlg.close(); dlg.showModal(); }
function edit() {
  dlg.innerHTML = `<form class="stack"><h2>Fragen</h2><p class="note">Gilt nur für dieses Quiz auf diesem Gerät.</p>${quiz.rounds.map((r, a) => `<details><summary>${esc(r.name)}</summary><div class="stack">${r.qs.map((q, b) => `<div class="stack" style="padding:12px 0"><label for="q${a}_${b}">Frage ${b + 1}</label><textarea id="q${a}_${b}" rows="3">${esc(q.q)}</textarea><label for="s${a}_${b}">Lösung</label><input id="s${a}_${b}" value="${esc(q.sol)}">${q.type === 'text' ? `<label for="k${a}_${b}">Gilt als richtig (mit Komma trennen)</label><input id="k${a}_${b}" value="${esc(q.a.join(', '))}">` : q.n !== undefined ? `<label for="n${a}_${b}">Richtige Zahl</label><input id="n${a}_${b}" value="${esc(String(q.n).replace('.', ','))}">` : ''}</div>`).join('')}</div></details>`).join('')}<div class="row"><button>Speichern</button><button type="button" class="alt" id="n">Abbrechen</button></div></form>`;
  $('#n').onclick = () => dlg.close();
  dlg.querySelector('form').onsubmit = e => { e.preventDefault();
    quiz.rounds.forEach((r, a) => r.qs.forEach((q, b) => { const v = p => document.getElementById(`${p}${a}_${b}`)?.value.trim(); q.q = v('q') || q.q; q.sol = v('s') || q.sol; if (v('k')) q.a = v('k').split(',').map(x => x.trim()).filter(Boolean); if (v('n')) { const x = parseFloat(v('n').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); if (isFinite(x)) q.n = x; } }));
    H.edits = quiz; dlg.close(); commit(); };
  dlg.showModal();
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || dlg.contains(b)) return;
  if (b.classList.contains('mark')) { const m = H.marks[H.r][b.dataset.id], i = b.dataset.i; m[i] = { 0: 1, 1: .5, .5: 0 }[m[i] ?? 0]; b.dataset.m = m[i]; b.textContent = fmt(m[i]); save(); return; }
  const last = quiz ? quiz.rounds.findIndex(x => x.tie) : 0;
  ({
    next: () => open(H.phase === 'lobby' ? 0 : H.r + 1), tie: () => open(last), close, reveal, reopen: () => go('open'), regrade: () => go('grade'), final: () => go('final'),
    timer: () => { H.deadline = Date.now() + 120000; commit(); }, edit,
    kick: () => ask(`Team „${H.teams[b.dataset.id].name}“ entfernen?`, 'Entfernen', () => { const id = b.dataset.id; H.kicked.push(id); delete H.teams[id]; for (const m of Object.values(H.marks)) delete m[id]; net.clear('t/' + id); commit(); }),
    reset: () => ask('Alle Teams, Antworten und Punkte dieses Quiz werden gelöscht. Das lässt sich nicht rückgängig machen.', 'Löschen', () => { clearTimeout(pubT); for (const id of [...ids(), ...H.kicked]) net.clear('t/' + id); net.clear('s'); net.clear('h'); store.del('pq:host'); setTimeout(() => location.reload(), 1200); })
  })[b.dataset.do]?.();
});

async function run() {
  if (H.edits?.rounds) quiz = H.edits;
  draw(); let ht = 0;
  net = await connect(H.code, ['t/+', 'hello'], {
    onOpen: () => setTimeout(send, 400), onStatus: n => { online = n; stat(); },
    onMsg: (t, m) => { if (t === 'hello') { clearTimeout(ht); ht = setTimeout(send, 250); } else if (t.startsWith('t/')) receive(t.slice(2), m); }
  });
  const lock = async () => { try { if (document.visibilityState === 'visible') await navigator.wakeLock?.request('screen'); } catch {} };
  lock(); document.addEventListener('visibilitychange', lock); document.addEventListener('click', lock, { once: true });
}
const p = store.get('pq:pass');
if (p) { try { await unlock(p); start(); } catch { login(); } } else login();
