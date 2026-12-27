import { esc, fmt, store, rnd, seal, unseal, passKey, connect, qr, joinUrl, scene, board } from './common.js';
import { score, num } from './wertung.js?v=10';
const $ = s => document.querySelector(s), app = $('#app'), bar = $('#bar'), dlg = $('#dlg');
const SALT = 'huettenquiz-2026';
let pk, base, full, quiz, H, net, online = 0, pubT = 0;
const R = () => quiz.rounds[H.r];
const ids = () => Object.keys(H.teams);
const showBar = h => { bar.hidden = !h; bar.firstElementChild.innerHTML = h || ''; };

/* ---------- Anmeldung ---------- */
async function unlock(pass) {
  const k = await passKey(pass, SALT);
  const r = await fetch('fragen.enc', { cache: 'no-cache' }); if (!r.ok) throw Error('net');
  const text = (await r.text()).trim();
  try { base = await unseal(k, text); } catch { throw Error('pass'); }
  pk = k; store.set('pq:pass', pass);
  load();
}
// Eigene Fragen liegen getrennt vom Spielstand und überleben „Neu anfangen“.
function load() {
  full = structuredClone(base);
  let e = store.get('pq:edits'); const h = store.get('pq:host');
  if (!e && h?.edits?.rounds) { // Änderungen aus der ersten Fassung übernehmen
    e = structuredClone(base); h.edits.rounds.slice(0, 4).forEach((r, a) => r.qs.forEach((q, b) => { if (!(a === 1 && b === 6 && q.n === 630)) e.rounds[a].qs[b] = q; }));
    store.set('pq:edits', e);
  }
  if (e?.ver === 2) { e.ver = 3; // Vorversion ohne Knobelfragen: eigene Einträge behalten
    const n = structuredClone(base), M = n.rounds.findIndex(r => r.media), mine = e.rounds[M].qs.filter(q => q.sol || q.src || q.title || q.artist), free = k => n.rounds[M].qs.filter(q => q.kind === k);
    n.rounds.forEach((r, i) => { if (i !== M) n.rounds[i] = e.rounds[i]; });
    const fill = (k, c) => { const own = mine.filter(q => q.kind === k); return [...own, ...free(k).slice(0, Math.max(0, c - own.length))]; };
    n.rounds[M].qs = [...fill('img', 3), ...fill('song', 2), ...free('knobel')]; e = n; e.ver = 3;
  }
  if (e?.ver === 3 || e?.ver === 4) { // Neue Fragen in Runde 1, alle eigenen Einträge bleiben
    const q = e.rounds[0].qs, neu = i => structuredClone(base.rounds[0].qs[i]), link = q.find(x => x.audio)?.link;
    if (/^Welche sechs Münchner/.test(q[0].q)) q[0] = neu(0);
    if (/Wie viele Schläge/.test(q[2].q)) { q[2] = neu(2); if (link) q[2].link = link; }
    if (/^Schätzfrage|Stoiber/.test(q[3].q)) q[3] = neu(3);
    if (/Söder/.test(q[6].q)) q[6] = neu(6);
    e.ver = 5;
  }
  if (e?.ver === 5) { // Frage 1 ohne halbe Punkte
    const q = e.rounds[0].qs[0]; if (q.type === 'set') { delete q.half; delete q.hint; }
    e.ver = 6;
  }
  if (e?.ver === 6) { // Neue Frage 6 in Runde 1
    if (/Noagerl/.test(e.rounds[0].qs[5].q)) e.rounds[0].qs[5] = structuredClone(base.rounds[0].qs[5]);
    e.ver = 7;
  }
  if (e?.ver === 7) { // Fragen 5 bis 7 in Runde 1 neu
    [[4, /Reinheitsgebot/], [5, /Stadtwappen/], [6, /Weihenstephan/]].forEach(([i, alt]) => { if (alt.test(e.rounds[0].qs[i].q)) e.rounds[0].qs[i] = structuredClone(base.rounds[0].qs[i]); });
    e.ver = 8;
  }
  if (e?.ver === 8) { // Runde 2 komplett neu
    e.rounds[1] = structuredClone(base.rounds[1]);
    e.ver = 9;
  }
  if (e?.ver === 9) { // Mont-Blanc-Frage mit 3 Punkten statt Courmayeur
    const q = e.rounds[3].qs, i = q.findIndex(x => /Mont-Blanc-Tunnel nach Italien/.test(x.q)), neu = structuredClone(base.rounds[3].qs[6]);
    if (i >= 0) q[i] = neu; else if (!q.some(x => x.type === 'parts')) q.push(neu);
    e.ver = base.ver; store.set('pq:edits', e);
  }
  if (e?.ver === base.ver) full = e;
  build();
}
// Leere Plätze der Medienrunde werden ausgelassen.
const ready = q => !q.kind || (q.sol && (q.kind !== 'img' || q.src));
function build() { quiz = { rounds: full.rounds.map(r => ({ ...r, qs: r.qs.filter(ready) })) }; }
const nextRound = r => quiz.rounds.findIndex((x, i) => i > r && !x.tie && x.qs.length);
function login(msg = '') {
  $('#scene').innerHTML = scene();
  app.innerHTML = `<div class="stack"><h1>Quizleitung</h1><form class="stack"><div><label for="pass">Kennwort</label><input id="pass" autocomplete="off" autocapitalize="none" required></div><button>Öffnen</button><p class="err" role="alert">${msg}</p></form></div>`;
  app.querySelector('form').onsubmit = async e => { e.preventDefault(); const b = app.querySelector('button'); b.disabled = true; b.textContent = 'Einen Moment …';
    try { await unlock($('#pass').value); start(); } catch (x) { login(x.message === 'pass' ? 'Das Kennwort stimmt nicht.' : 'Die Fragen ließen sich nicht laden. Ist das Internet an?'); } };
}
function start() {
  const old = store.get('pq:host');
  if (old?.code) { H = old; return run(); }
  app.innerHTML = `<div class="stack"><h1>Quizleitung</h1><button id="new">Neues Quiz starten</button><button class="alt" data-do="edit">Fragen, Bilder und Musik bearbeiten</button>
  <details><summary>Laufendes Quiz auf diesem Gerät übernehmen</summary><form class="stack"><div><label for="code">Code des laufenden Quiz</label><input id="code" maxlength="6" autocapitalize="characters" autocomplete="off" required></div><button class="alt">Übernehmen</button><p class="err" id="e"></p></form></details></div>`;
  $('#new').onclick = fresh;
  app.querySelector('form').onsubmit = async e => { e.preventDefault(); const code = $('#code').value.trim().toUpperCase(); $('#e').textContent = 'Suche …';
    let best = null; const n = await connect(code, ['h'], { onMsg: async (t, m) => { try { const h = await unseal(pk, m.x); if (!best || h.v > best.v) best = h; } catch {} } });
    setTimeout(() => { n.end(); if (best) { H = best; if (H.edits) { full = H.edits; store.set('pq:edits', full); build(); } save(); run(); } else $('#e').textContent = 'Unter diesem Code wurde kein Quiz gefunden.'; }, 6000); };
}
function fresh() { H = { code: rnd(6), v: 0, phase: 'lobby', r: 0, teams: {}, marks: {}, shown: [], kicked: [], deadline: 0 }; save(); run(); }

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
  const q = R(), s = { v: H.v, phase: H.phase, r: H.r, name: q.name, tie: !!q.tie, max: q.qs.reduce((a, x) => a + (x.max || 1), 0), deadline: H.deadline, k: H.k || 0, kicked: H.kicked,
    teams: ids().map(id => ({ id, name: H.teams[id].name, done: !!H.teams[id].answers?.[H.r]?.done })), acks: Object.fromEntries(ids().map(id => [id, H.teams[id].rev])) };
  if (['open', 'grade', 'reveal'].includes(H.phase)) s.qs = q.qs.map(({ q, type, hint, src }, i) => H.phase === 'open' && i >= (H.k || 0) ? { q: '', type } : { q, type, hint, img: !!src });
  if (H.phase === 'reveal') { s.sol = q.qs.map((x, i) => ({ sol: x.sol, info: x.info, best: 'Richtig: ' + (ids().filter(id => H.marks[H.r][id]?.[i] === (x.max || 1)).map(id => H.teams[id].name).join(', ') || 'niemand') })); s.marks = H.marks[H.r]; }
  if (H.phase === 'reveal' || H.phase === 'final') s.board = ranking().map(({ d, ...x }) => x);
  return s;
}
function commit(redraw = true) {
  H.v = Math.max(Date.now(), H.v + 1); save(); if (redraw) draw();
  clearTimeout(pubT); pubT = setTimeout(send, 120);
}
async function send() { if (!net) return; net.pub('s', publicState()); net.pub('h', { x: await seal(pk, { ...H, edits: { ...full, rounds: full.rounds.map(r => ({ ...r, qs: r.qs.map(({ src, ...q }) => q) })) } }) }); }
function sendPics() { if (net && ['open', 'grade', 'reveal'].includes(H.phase)) R().qs.forEach((q, i) => { if (q.src) net.pub('m/' + i, { r: H.r, src: q.src }); }); }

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
const go = (phase, r = H.r) => { H.phase = phase; H.r = r; H.deadline = 0; scrollTo(0, 0); commit(); if (phase === 'open') sendPics(); };
// Folien einer Runde: 0 = Titel, 1…n = Fragen, n+1 = Übersicht mit Uhr
const MIN = 60000, sum = () => R().qs.length + 1;
const open = r => { H.k = 0; if (quiz.rounds[r].tie) H.k = 2; go('open', r); if (quiz.rounds[r].tie) { H.deadline = Date.now() + 2 * MIN; commit(); } };
const step = d => { if (H.phase !== 'open' || R().tie) return; const k = Math.min(sum(), Math.max(0, (H.k || 0) + d)); if (k === H.k) return; H.k = k; if (k === sum() && !H.deadline) H.deadline = Date.now() + 5 * MIN; scrollTo(0, 0); commit(); };
// Pfeiltasten im Leinwand-Fenster desselben Browsers
try { new BroadcastChannel('pq').onmessage = e => { if (H && e.data?.code === H.code && Math.abs(e.data.step) === 1) step(e.data.step); }; } catch {}
const close = () => { autoMark(H.r); go('grade'); };
const reveal = () => { if (!H.shown.includes(H.r)) H.shown.push(H.r); go('reveal'); };
setInterval(() => { if (H?.phase === 'open' && H.deadline) { const l = Math.ceil((H.deadline - Date.now()) / 1000); const e = $('.clock'); if (e) e.textContent = l > 0 ? `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}` : '0:00'; if (l <= -3) close(); } }, 500);

function draw() {
  document.body.dataset.r = H.r;
  const q = R(), nx = nextRound(H.r), n = ids().length, low = H.phase !== 'lobby';
  if ($('#scene').dataset.l !== String(low)) { $('#scene').innerHTML = scene(low ? 'low' : ''); $('#scene').dataset.l = low; }
  const head = s => `<div class="head"><span class="disc">${q.tie ? '!' : H.r + 1}</span><div><h2>${esc(q.name)}</h2><p>${s}</p></div></div>`;
  const openDetails = [...app.querySelectorAll('details[open]')].map(d => d.id);
  let h = '', b = '';
  if (H.phase === 'lobby') {
    h = `<div class="stack"><h1>Quizleitung</h1><p>Öffne die Präsentation auf dem Fernseher oder Laptop. Die Teams scannen dort oder hier den Code.</p><a class="btn alt" target="_blank" rel="noopener" href="./#${H.code}-tv">Präsentation öffnen</a><div class="qr">${qr(joinUrl(H.code))}</div><p>Code: <span class="code">${H.code}</span></p>
    <h3>${n} ${n === 1 ? 'Team' : 'Teams'}</h3>${n ? `<ul class="chips">${ids().map(id => `<li>${esc(H.teams[id].name)}</li>`).join('')}</ul>` : '<p class="note">Noch niemand da.</p>'}</div>`;
    b = `<button data-do="next" ${n ? '' : 'disabled'}>Runde 1 starten</button>`;
  }
  if (H.phase === 'open') {
    const done = ids().filter(id => H.teams[id].answers?.[H.r]?.done).length, k = H.k || 0, all = k >= sum();
    const item = (x, i) => `<li><span class="disc s">${i + 1}</span><span>${esc(x.q)}</span>${x.src ? `<img class="pic" src="${x.src}" alt="">` : ''}${(x.kind === 'song' || x.audio) && /^https:\/\//.test(x.link || '') ? `<a class="btn alt" target="_blank" rel="noopener" href="${esc(x.link)}">${x.audio ? 'Audio' : 'Song'} öffnen</a>` : ''}<details id="d${i}" style="border:0;padding:0"><summary class="note">Lösung</summary><span class="sol">${esc(x.sol)}</span></details></li>`;
    h = head(all ? 'Übersichtsfolie mit allen Fragen' : k ? `Folie: Frage ${k} von ${q.qs.length}` : 'Folie: Rundentitel')
      + (all ? `<ol class="qs">${q.qs.map(item).join('')}</ol>` : k ? `<ol class="qs big">${item(q.qs[k - 1], k - 1)}</ol>` : '<p>Auf der Leinwand steht der Rundentitel. Mit „Weiter“ kommt die erste Frage.</p>')
      + `<h3 style="margin:28px 0 12px">${done} von ${n} Teams haben abgegeben</h3><ul class="chips">${ids().map(id => { const a = H.teams[id].answers?.[H.r]; return `<li class="${a?.done ? 'ok' : ''}">${esc(H.teams[id].name)} · ${a?.done ? 'fertig' : `${(a?.a || []).filter(Boolean).length}/${q.qs.length}`}</li>`; }).join('')}</ul>${all && !q.tie ? '<p style="margin-top:20px"><button class="alt small" data-do="back">Letzte Frage noch einmal zeigen</button></p>' : ''}`;
    b = all ? `${H.deadline ? '<span class="clock"></span><button class="alt" data-do="more">+1 Min.</button>' : '<button class="alt" data-do="timer">5 Min. starten</button>'}<button data-do="close">Runde schließen</button>`
      : `${H.deadline ? '<span class="clock"></span>' : ''}<button class="alt" data-do="back" ${k ? '' : 'disabled'}>Zurück</button><button data-do="fwd">${k < q.qs.length ? 'Weiter' : H.deadline ? 'Zur Übersicht' : 'Übersicht + 5 Min.'}</button>`;
  }
  if (H.phase === 'grade') {
    h = head('Auswertung – nur du siehst das') + `<p>Die Wertung ist ein Vorschlag. Tippe auf eine Punktzahl, um sie zu ändern.</p><div class="stack">${q.qs.map((x, i) => `<section class="grade"><p><b>${i + 1}.</b> ${esc(x.q)}</p><p class="sol">${esc(x.sol)}</p><table>${ids().map(id => { const m = H.marks[H.r]?.[id]?.[i] ?? 0; return `<tr><td>${esc(H.teams[id].name)}</td><td class="ans">${esc(ans(id, H.r, i) || '–')}</td><td><button class="mark" data-m="${m}" data-part="${m > 0 && m < (x.max || 1)}" data-id="${id}" data-i="${i}" aria-label="Punkte ${m}">${fmt(m)}</button></td></tr>`; }).join('')}</table></section>`).join('')}</div>`;
    b = `<button class="alt" data-do="reopen">Wieder öffnen</button><button data-do="reveal">Veröffentlichen</button>`;
  }
  if (H.phase === 'reveal') {
    const rk = ranking(), tieTop = rk.filter(t => t.rank === 1).length > 1;
    h = head('Ergebnis ist bei allen sichtbar') + board(rk) + `<p style="margin-top:16px"><button class="alt small" data-do="regrade">Wertung korrigieren</button></p>`;
    b = nx > 0 && !q.tie ? `<button data-do="next">Runde ${nx + 1} starten</button>` : !q.tie && tieTop ? `<button data-do="tie">Stechfrage</button><button class="alt" data-do="final">Endstand</button>` : `<button data-do="final">Siegerehrung</button>`;
  }
  if (H.phase === 'final') { h = `<div class="stack"><h1>Endstand</h1>${board(ranking())}</div>`; b = `<button class="alt" data-do="reset">Quiz beenden und löschen</button>`; }
  h += `<div style="margin-top:36px"><details id="more"><summary>Teams, Präsentation und Fragen</summary><div class="stack" style="padding-top:14px">
    <a class="btn alt" target="_blank" rel="noopener" href="./#${H.code}-tv">Präsentation öffnen</a>
    ${H.phase !== 'lobby' ? `<div class="qr">${qr(joinUrl(H.code))}</div><p>Code: <span class="code">${H.code}</span></p>` : ''}
    ${ids().map(id => `<div class="row"><span style="flex:1">${esc(H.teams[id].name)}</span><button class="alt small" data-do="kick" data-id="${id}">Entfernen</button></div>`).join('')}
    <button class="alt" data-do="edit">Fragen, Bilder und Musik bearbeiten</button>${H.phase !== 'final' ? '<button class="alt" data-do="reset">Neu anfangen</button>' : ''}</div></details>
    <p class="note" id="st"></p></div>`;
  app.innerHTML = h; for (const d of openDetails) if (d) document.getElementById(d)?.setAttribute('open', ''); showBar(b); stat();
}
const stat = () => { const e = $('#st'); if (e) { e.textContent = online ? `Verbunden über ${online} von 3 Vermittlern. Lass diese Seite offen.` : 'Keine Verbindung. Prüfe das Internet – der Spielstand bleibt gespeichert.'; e.classList.toggle('err', !online); } };

function ask(text, yes, fn) { dlg.innerHTML = `<div class="stack"><p>${esc(text)}</p><div class="row"><button id="y">${esc(yes)}</button><button class="alt" id="n">Abbrechen</button></div></div>`; $('#y').onclick = () => { dlg.close(); fn(); }; $('#n').onclick = () => dlg.close(); dlg.showModal(); }
// Bilder werden auf dem Gerät verkleinert, damit sie schnell bei allen ankommen.
async function shrink(file) {
  const im = new Image(), u = URL.createObjectURL(file);
  try { await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = u; }); } finally { URL.revokeObjectURL(u); }
  for (const [max, ql] of [[1000, .75], [900, .6], [760, .55], [600, .5], [460, .45]]) {
    const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, im.width * k | 0); c.height = Math.max(1, im.height * k | 0);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    const d = c.toDataURL('image/jpeg', ql); if (d.length < 90000) return d;
  }
  throw Error('groß');
}
function edit() {
  const f = structuredClone(full), played = r => H && (H.shown.includes(r) || (H.r === r && H.phase !== 'lobby'));
  const inp = (id, l, v, x = '') => `<label for="${id}">${l}</label><input id="${id}" value="${esc(v)}" ${x}>`;
  const slot = (q, a, b) => { const k = `${a}_${b}`; return `<div class="slot stack" id="slot${k}"><b>Platz ${b + 1}</b>
    <div><label for="t${k}">Art</label><select id="t${k}" data-kind="${k}" style="font:18px Barlow;min-height:48px;width:100%"><option value="img" ${q.kind === 'img' ? 'selected' : ''}>Bild</option><option value="song" ${q.kind === 'song' ? 'selected' : ''}>Musik</option><option value="knobel" ${q.kind === 'knobel' ? 'selected' : ''}>Knobelfrage</option></select></div>
    <div>${inp('q' + k, 'Frage', q.q)}</div>
    ${q.kind !== 'song' ? `<div><label for="f${k}">Bild auswählen${q.kind === 'knobel' ? ' (freiwillig)' : ''}</label><input type="file" id="f${k}" data-file="${k}" accept="image/*"></div><img class="thumb" id="i${k}" alt="Vorschau" ${q.src ? `src="${q.src}"` : 'hidden'}><div>${inp('s' + k, 'Lösung', q.sol)}</div><div>${q.n !== undefined ? inp('n' + k, 'Richtige Zahl', String(q.n).replace('.', ',')) : inp('k' + k, 'Gilt auch als richtig (mit Komma trennen)', (q.a || []).join(', '))}</div>`
    : `<div>${inp('ti' + k, 'Titel', q.title || '')}</div><div>${inp('ar' + k, 'Interpret', q.artist || '')}</div><div>${inp('li' + k, 'Link zum Abspielen (nur für dich)', q.link || '', 'inputmode="url" placeholder="https://open.spotify.com/…"')}</div>`}</div>`; };
  const std = (q, a, b) => { const k = `${a}_${b}`; return `<div class="stack" style="padding:12px 0"><label for="q${k}">Frage ${b + 1}</label><textarea id="q${k}" rows="3">${esc(q.q)}</textarea>${inp('s' + k, 'Lösung', q.sol)}${q.audio ? inp('li' + k, 'Link zum Audio (nur für dich)', q.link || '', 'inputmode="url" placeholder="https://…"') : ''}${q.type === 'text' ? inp('k' + k, 'Gilt als richtig (mit Komma trennen)', q.a.join(', ')) : q.n !== undefined ? inp('n' + k, 'Richtige Zahl', String(q.n).replace('.', ',')) : ''}</div>`; };
  dlg.innerHTML = `<form class="stack"><h2>Fragen bearbeiten</h2><p class="note">Gespeichert wird nur auf diesem Gerät. Leite das Quiz also auch mit diesem Gerät.</p>${f.rounds.map((r, a) => `<details ${r.media ? 'open' : ''}><summary>${esc(r.name)}</summary>${played(a) ? '<p class="warn">Diese Runde läuft schon oder ist gespielt und lässt sich nicht mehr ändern.</p>' : `<div class="stack">${r.media ? '<p class="note">Leere Plätze werden im Quiz ausgelassen. Musik spielst du selbst ab.</p>' : ''}${r.qs.map((q, b) => q.kind ? slot(q, a, b) : std(q, a, b)).join('')}</div>`}</details>`).join('')}<p class="err" id="ee" role="alert"></p><div class="row"><button>Speichern</button><button type="button" class="alt" id="n">Abbrechen</button></div></form>`;
  const form = dlg.querySelector('form'), at = k => { const [a, b] = k.split('_'); return f.rounds[a].qs[b]; };
  $('#n').onclick = () => dlg.close();
  form.onchange = async e => {
    const { kind, file } = e.target.dataset;
    if (kind) { const [a, b] = kind.split('_'), v = e.target.value;
      f.rounds[a].qs[b] = v !== 'song' ? { kind: v, type: 'text', q: v === 'img' ? 'Wer oder was ist hier zu sehen?' : '', a: [], sol: '' } : { kind: 'song', type: 'set', need: 2, half: 1, q: 'Welcher Song läuft gerade?', hint: 'Titel und Interpret: je ½ Punkt', items: [], sol: '' };
      document.getElementById('slot' + kind).outerHTML = slot(f.rounds[a].qs[b], a, +b); document.getElementById('t' + kind).focus(); }
    if (file && e.target.files[0]) { $('#ee').textContent = ''; try { const src = await shrink(e.target.files[0]); at(file).src = src; const im = document.getElementById('i' + file); im.src = src; im.hidden = false; } catch { $('#ee').textContent = 'Dieses Bild ließ sich nicht lesen. Nimm am besten ein JPG, PNG oder einen Screenshot.'; } }
  };
  form.onsubmit = e => { e.preventDefault(); const list = s => s.split(',').map(x => x.trim()).filter(Boolean), miss = [];
    f.rounds.forEach((r, a) => { if (played(a)) return; r.qs.forEach((q, b) => { const v = p => document.getElementById(`${p}${a}_${b}`)?.value.trim() || '';
      q.q = v('q') || q.q;
      if (q.kind === 'song') { q.title = v('ti'); q.artist = v('ar'); q.link = v('li'); if (!q.title !== !q.artist) miss.push(`Platz ${b + 1}: Titel und Interpret fehlen noch`); q.items = [[q.title, q.title.replace(/\s*[([].*$/, '')].filter(Boolean), [q.artist, ...q.artist.split(/\s*(?:,|&| feat\.? | ft\.? )\s*/), ...q.artist.split(/\s*(?:,|&| feat\.? | ft\.? )\s*/).map(x => x.split(' ').pop()).filter(x => x.length > 3)].filter(Boolean)]; q.sol = q.title && q.artist ? `${q.title} – ${q.artist}` : ''; return; }
      if (q.kind === 'img') { q.sol = v('s'); q.a = list(v('k')); if (q.sol && !q.a.includes(q.sol)) q.a.unshift(q.sol); if (!q.sol !== !q.src) miss.push(`Platz ${b + 1}: ${q.src ? 'Lösung' : 'Bild'} fehlt noch`); return; }
      if (q.kind === 'knobel') { q.q = v('q'); q.sol = v('s'); if (q.n === undefined) { q.a = list(v('k')); if (q.sol && !q.a.length) q.a = [q.sol]; } if (q.sol && !q.q) miss.push(`Platz ${b + 1}: Frage fehlt noch`); if (q.n === undefined) return; }
      else
 if (q.audio) q.link = v('li');
      q.sol = v('s') || q.sol; if (v('k')) q.a = list(v('k'));
      if (v('n')) { const x = parseFloat(v('n').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); if (isFinite(x)) q.n = x; } }); });
    if (miss.length) { $('#ee').textContent = miss.join('. ') + '.'; return; }
    store.set('pq:edits', f); if (JSON.stringify(store.get('pq:edits')) !== JSON.stringify(f)) { $('#ee').textContent = 'Speichern ging nicht. Der Speicher des Browsers ist voll oder gesperrt (privater Modus?).'; return; }
    full = f; build(); dlg.close(); if (H) commit(); };
  dlg.showModal();
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || dlg.contains(b)) return;
  if (!H) { if (b.dataset.do === 'edit') edit(); return; }
  if (b.classList.contains('mark')) { const m = H.marks[H.r][b.dataset.id], i = b.dataset.i, max = R().qs[i].max || 1, old = m[i] ?? 0; m[i] = max > 1 ? (old >= max ? 0 : Math.floor(old) + 1) : { 0: 1, 1: .5, .5: 0 }[old]; b.dataset.m = m[i]; b.dataset.part = m[i] > 0 && m[i] < max; b.ariaLabel = `Punkte ${m[i]}`; b.textContent = fmt(m[i]); save(); return; }
  const last = quiz ? quiz.rounds.findIndex(x => x.tie) : 0;
  ({
    next: () => open(nextRound(H.phase === 'lobby' ? -1 : H.r)), tie: () => open(last), close, reveal, reopen: () => { H.k = sum(); go('open'); }, fwd: () => step(1), back: () => step(-1), more: () => { H.deadline = Math.max(H.deadline, Date.now()) + MIN; commit(); }, regrade: () => go('grade'), final: () => go('final'),
    timer: () => { H.deadline = Date.now() + 5 * MIN; commit(); }, edit,
    kick: () => ask(`Team „${H.teams[b.dataset.id].name}“ entfernen?`, 'Entfernen', () => { const id = b.dataset.id; H.kicked.push(id); delete H.teams[id]; for (const m of Object.values(H.marks)) delete m[id]; net.clear('t/' + id); commit(); }),
    reset: () => ask('Alle Teams, Antworten und Punkte dieses Quiz werden gelöscht. Das lässt sich nicht rückgängig machen.', 'Löschen', () => { clearTimeout(pubT); for (const id of [...ids(), ...H.kicked]) net.clear('t/' + id); net.clear('s'); net.clear('h'); for (let i = 0; i < 12; i++) net.clear('m/' + i); store.del('pq:host'); setTimeout(() => location.reload(), 1200); })
  })[b.dataset.do]?.();
});

async function run() {
  delete H.edits; save();
  draw(); let ht = 0, it = 0;
  net = await connect(H.code, ['t/+', 'hello'], {
    onOpen: () => setTimeout(() => { send(); sendPics(); }, 400), onStatus: n => { online = n; stat(); },
    onMsg: (t, m) => { if (t === 'hello') { if (m.img) { clearTimeout(it); it = setTimeout(sendPics, 400); } clearTimeout(ht); ht = setTimeout(send, 250); } else if (t.startsWith('t/')) receive(t.slice(2), m); }
  });
  const lock = async () => { try { if (document.visibilityState === 'visible') await navigator.wakeLock?.request('screen'); } catch {} };
  lock(); document.addEventListener('visibilitychange', lock); document.addEventListener('click', lock, { once: true });
}
const p = store.get('pq:pass');
if (p) { try { await unlock(p); start(); } catch { login(); } } else login();
