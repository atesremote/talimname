// Giriş (GitHub Gist) ve güncelleme (GitHub Releases)
export const SURUM = __SURUM__;
let ayar;
export const ayarYukle = async () => ayar ||= await (await fetch('config.json')).json();
const oku = (a, y = null) => { try { return JSON.parse(localStorage.getItem(a)) ?? y; } catch (e) { return y; } };
const yaz = (a, v) => { try { v === null ? localStorage.removeItem(a) : localStorage.setItem(a, JSON.stringify(v)); } catch (e) {} };
const zamanli = async (url, o = {}) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); try { return await fetch(url, { cache: 'no-store', credentials: 'omit', signal: c.signal, ...o }); } finally { clearTimeout(t); } };
const h64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const ozet = async s => h64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
export async function sifreOzeti(sifre, tuz, tur) {
  const a = await crypto.subtle.importKey('raw', new TextEncoder().encode(sifre), 'PBKDF2', false, ['deriveBits']);
  return h64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(atob(tuz), c => c.charCodeAt(0)), iterations: tur }, a, 256));
}

export class Hata extends Error {}
// Her satır: kullanıcı: şifre   (# ile başlayan satır yorumdur)
export function listeCoz(m) {
  const r = new Map();
  for (const s of m.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (!s.trim() || s.trim().startsWith('#')) continue;
    const i = s.indexOf(':'); if (i < 1) continue;
    const ad = s.slice(0, i).trim(), sif = s.slice(i + 1).trim(); if (ad && sif) r.set(ad.toLocaleLowerCase('tr'), { ad, sif });
  }
  return r;
}
async function listeGetir() {
  const a = await ayarYukle(); let ham, api;
  try {
    api = await zamanli(a.gistId ? `https://api.github.com/gists/${a.gistId}` : `https://api.github.com/users/${a.github}/gists?per_page=100`);
  } catch (e) { throw new Hata('ag'); }
  if (api.ok) {
    const j = await api.json(), g = a.gistId ? j : j.find(x => x.files?.[a.gistDosya]), f = g?.files?.[a.gistDosya];
    if (!f) throw new Hata('gistyok');
    yaz('gistId', g.id); ham = f.raw_url;
  } else if (api.status === 404) throw new Hata('gistyok');
  else { const id = a.gistId || oku('gistId'); if (!id) throw new Hata('ag'); ham = `https://gist.githubusercontent.com/${a.github}/${id}/raw/${a.gistDosya}`; }
  try { const y = await zamanli(ham); if (!y.ok) throw 0; return listeCoz(await y.text()); } catch (e) { throw new Hata('ag'); }
}
async function dogru(kayit, sifre) {
  const p = kayit.sif.split('$');
  if (p[0] === 'pbkdf2' && p.length === 4) return (await sifreOzeti(sifre, p[2], +p[1])) === p[3];
  return kayit.sif === sifre;
}
export async function girisYap(ad, sifre) {
  const k = (await listeGetir()).get(ad.trim().toLocaleLowerCase('tr'));
  if (!k || !(await dogru(k, sifre))) throw new Hata('yanlis');
  yaz('oturum', { ad: k.ad, iz: await ozet(k.ad + ':' + k.sif), t: Date.now() }); return k.ad;
}
export const oturum = () => oku('oturum');
export const cikis = () => yaz('oturum', null);
// Kayıt gistten silinmiş ya da şifresi değişmişse oturum kapanır; internet yoksa süreli izin
export async function oturumGecerli() {
  const o = oturum(); if (!o) return false;
  try {
    const k = (await listeGetir()).get(o.ad.toLocaleLowerCase('tr'));
    if (!k || (await ozet(k.ad + ':' + k.sif)) !== o.iz) { cikis(); return false; }
    yaz('oturum', { ...o, t: Date.now() }); return true;
  } catch (e) {
    if (e.message === 'gistyok') { cikis(); return false; }
    const gun = (Date.now() - o.t) / 864e5; return gun >= 0 && gun <= ayar.cevrimdisiGun;
  }
}
export const surumBuyuk = (a, b) => { const x = a.replace(/^v/i, '').split('.').map(Number), y = b.replace(/^v/i, '').split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
export async function guncellemeVar() {
  const a = await ayarYukle();
  try {
    const y = await zamanli(`https://api.github.com/repos/${a.github}/${a.repo}/releases/latest`); if (!y.ok) return null;
    const j = await y.json(), apk = j.assets?.find(x => x.name.endsWith('.apk'));
    return apk && surumBuyuk(j.tag_name, SURUM) ? { surum: j.tag_name.replace(/^v/i, ''), not: (j.body || '').trim(), url: apk.browser_download_url, boyut: apk.size } : null;
  } catch (e) { return null; }
}
