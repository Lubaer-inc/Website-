// Gemeinsame Bausteine: Verschlüsselung, Verbindung, Bild, Rangliste
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const fmt = n => String(n).replace('.5', '½').replace(/^0½/, '½');
export const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
export const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => ABC[b % 32]).join('');

const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u => { let s = ''; for (const b of u) s += String.fromCharCode(b); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function seal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
  return b64(iv) + '.' + b64(new Uint8Array(ct));
}
export async function unseal(key, str) {
  const [iv, ct] = str.split('.');
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(ct))));
}
export async function passKey(pass, salt) {
  const m = await crypto.subtle.importKey('raw', enc.encode(pass.trim().toLowerCase()), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 600000 }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// Drei öffentliche MQTT-Vermittler gleichzeitig: Fällt einer aus, laufen die anderen weiter.
const BROKERS = store.get('pq:brokers') || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];

export async function connect(code, subs, { onMsg, onOpen, onStatus }) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('pubquiz-topic:' + code)));
  const base = 'pq26/' + [...h.slice(0, 12)].map(x => x.toString(16).padStart(2, '0')).join('') + '/';
  const key = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode('pubquiz-key:' + code)), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const list = [...subs];
  const cs = BROKERS.map(u => mqtt.connect(u, { clientId: 'pq' + rnd(14), clean: true, keepalive: 25, reconnectPeriod: 2500, connectTimeout: 9000, queueQoSZero: false }));
  const status = () => onStatus?.(cs.filter(c => c.connected).length);
  for (const c of cs) {
    c.on('connect', () => { c.subscribe(list.map(s => base + s), { qos: 1 }); status(); onOpen?.(); });
    c.on('close', status); c.on('error', () => {});
    c.on('message', async (t, buf) => {
      if (!buf.length || buf.length > 200000) return;
      try { onMsg(t.slice(base.length), await unseal(key, buf.toString())); } catch {}
    });
  }
  const wake = () => { if (document.visibilityState === 'visible') for (const c of cs) if (!c.connected) c.reconnect(); };
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
  return {
    count: () => cs.filter(c => c.connected).length,
    async pub(topic, obj, retain = true) { const m = await seal(key, obj); for (const c of cs) if (c.connected) c.publish(base + topic, m, { qos: 1, retain }); },
    clear(topic) { for (const c of cs) if (c.connected) c.publish(base + topic, '', { qos: 1, retain: true }); },
    sub(topic) { list.push(topic); for (const c of cs) if (c.connected) c.subscribe(base + topic, { qos: 1 }); },
    end() { for (const c of cs) c.end(true); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); }
  };
}

export function qr(url) { const q = qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); }
export const joinUrl = code => new URL('./', location.href).href.split('#')[0] + '#' + code;

export const scene = (cls = '') => `<svg class="scene ${cls}" viewBox="0 0 900 380" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Bergpanorama mit fünf farbigen Abfahrten">
<defs><linearGradient id="hi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f78bd"/><stop offset="1" stop-color="#a8dcf3"/></linearGradient></defs>
<rect width="900" height="380" fill="url(#hi)"/><circle cx="742" cy="82" r="34" fill="#fff3c4"/>
<path d="M0 250 90 176 150 206 250 120 330 186 420 140 520 206 610 150 700 200 790 132 900 214V380H0Z" fill="#8fc4e4"/>
<path d="M0 300 110 226 200 262 330 150 372 172 452 58 506 108 540 96 640 214 716 184 900 300V380H0Z" fill="#f4faff"/>
<path d="M452 58 506 108 540 96 640 214 716 184 900 300V380H560L520 300 548 232 492 176 500 128Z" fill="#bcd9ee"/>
<path d="M330 150 372 172 352 214 380 262 336 320 350 380H250L292 300 270 246Z" fill="#d5e8f5"/>
<path d="M0 338C150 296 260 330 420 322S720 290 900 330V380H0Z" fill="#fff"/>
<g fill="none" stroke-width="7" stroke-linecap="round">
<path d="M440 84C400 150 330 178 300 232S170 300 120 352" stroke="#1565c0"/>
<path d="M448 90C438 160 390 190 398 246S330 320 316 360" stroke="#157a3c"/>
<path d="M458 88C484 160 452 206 484 254S500 330 540 362" stroke="#cf2027"/>
<path d="M463 86C512 150 512 204 548 248S622 314 652 356" stroke="#a84300" stroke-dasharray="2 14"/>
<path d="M466 82C540 130 560 200 610 238S720 300 770 350" stroke="#16181c"/></g>
<g font-family="Barlow Condensed,sans-serif" font-weight="700" font-size="24" fill="#fff" text-anchor="middle" stroke-width="3">
<circle cx="240" cy="284" r="19" fill="#1565c0" stroke="#fff"/><circle cx="380" cy="288" r="19" fill="#157a3c" stroke="#fff"/><circle cx="488" cy="296" r="19" fill="#cf2027" stroke="#fff"/><circle cx="582" cy="290" r="19" fill="#a84300" stroke="#fff"/><circle cx="654" cy="270" r="19" fill="#16181c" stroke="#fff"/>
<text x="240" y="292">1</text><text x="380" y="296">2</text><text x="488" y="304">3</text><text x="582" y="298">5</text><text x="654" y="278">4</text></g>
<g fill="#1d5b4b"><path d="M40 372 62 306 84 372Z"/><path d="M78 376 94 326 110 376Z"/><path d="M806 374 830 300 854 374Z"/><path d="M846 378 864 324 882 378Z"/><path d="M200 378 212 344 224 378Z"/></g></svg>`;

export const board = (rows, meId) => { const max = Math.max(1, ...rows.map(r => r.total));
  return `<ol class="board">${rows.map(t => `<li class="${t.id === meId ? 'me' : ''}"><b>${t.rank}.</b><span class="nm">${esc(t.name)}</span><span class="pts">${fmt(t.total)}</span><div class="track" aria-hidden="true">${t.rounds.map((p, i) => `<i data-r="${i}" style="width:${p / max * 100}%"></i>`).join('')}</div></li>`).join('')}</ol>
<p class="note" style="margin-top:10px">Die Balkenfarben zeigen, in welcher Runde die Punkte geholt wurden.</p>`; };
