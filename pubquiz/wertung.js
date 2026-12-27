// Automatische Vorbewertung. Der Quizmaster kann jede Wertung ändern.
export const norm = s => String(s ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function lev(a, b) {
  let p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; }
  return p[b.length];
}
const near = (x, k) => x === k || (k.length >= 6 && x.startsWith(k)) || (k.length >= 5 && lev(x, k) <= (k.length >= 9 ? 2 : 1));
export function hit(ans, keys) {
  const words = norm(ans).split(' ').filter(Boolean);
  return keys.some(raw => { const k = norm(raw), n = k.split(' ').length;
    if (near(words.join(''), k.replace(/ /g, ''))) return true;
    for (let i = 0; i + n <= words.length; i++) if (near(words.slice(i, i + n).join(' '), k)) return true;
    return false; });
}
export function num(s, scale = 1, unit = '') {
  let t = String(s ?? '').toLowerCase().replace(/[\s'’_]/g, '');
  const m = t.match(/\d[\d.,]*/); if (!m) return null;
  let d = m[0].replace(/[.,]+$/, '');
  if (/^\d{1,3}([.,]\d{3})+$/.test(d) && !(scale > 1 && d.split(/[.,]/).length === 2)) d = d.replace(/[.,]/g, '');
  else if (d.includes(',')) d = d.replace(/\./g, '').replace(',', '.');
  let v = parseFloat(d); if (!isFinite(v)) return null;
  const rest = t.slice(m.index + m[0].length);
  if (/^(mio|mill)/.test(rest)) v *= 1e6; else if (/^(tsd|tausend|k(?!m|r))/.test(rest)) v *= 1e3;
  else if (unit === 'Meter' && /^(km|kilom)/.test(rest)) v *= 1e3;
  return scale > 1 && v >= scale / 100 ? v / scale : v;
}
// answers: {teamId: "Antwort"} → {teamId: 0 | 0.5 | 1}
export function score(q, answers) {
  const out = {};
  if (q.type === 'est') {
    const d = Object.entries(answers).map(([id, a]) => { const v = num(a, q.scale, q.unit); return [id, v === null ? Infinity : Math.abs(v - q.n)]; });
    const best = Math.min(...d.map(x => x[1]));
    for (const [id, x] of d) out[id] = x === best && x < Infinity ? 1 : 0;
    return out;
  }
  for (const [id, a] of Object.entries(answers)) {
    if (q.type === 'num') out[id] = num(a) === q.n ? 1 : 0;
    else if (q.type === 'parts') { const v = num(a, 1, q.unit); out[id] = q.items.filter(k => hit(a, k)).length + (v !== null && Math.abs(v - q.n) <= q.tol ? 1 : 0); }
    else if (q.type === 'set') { const c = q.items.filter(k => hit(a, k)).length; out[id] = c >= q.need ? 1 : c >= q.half ? .5 : 0; }
    else out[id] = hit(a, q.a) ? 1 : 0;
  }
  return out;
}
