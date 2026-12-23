import { Arama } from './arama.js';
import { kapak } from './kapak.js';
import { Okuyucu } from './okuyucu.js';
import { sesHazirla, titre } from './ses.js';
import * as H from './hesap.js';

const $ = s => document.querySelector(s), el = (t, c, m) => { const e = document.createElement(t); if (c) e.className = c; if (m != null) e.textContent = m; return e; };
const kok = document.documentElement;
let arama, okur, acikKitap = null, girdi = $('#ara');
const goster = ad => { document.body.dataset.ekran = ad; };

// ---- açılış ----
async function basla() {
  await H.ayarYukle();
  const yazi = Promise.all(['800 40px "Sofia Sans Extra Condensed"', '700 40px "Sofia Sans Extra Condensed"', '400 16px "Sofia Sans"', '600 16px "Sofia Sans"'].map(f => document.fonts.load(f, 'ağşıİ'))).catch(() => {});
  const kitap = Promise.all([fetch('kitaplik/kitaplik.json').then(r => r.json()), yazi]).then(async ([l]) => { arama = await Arama.olustur(l); });
  const bek = new Promise(r => setTimeout(r, 900));
  const gecerli = H.oturum() ? Promise.race([H.oturumGecerli(), new Promise(r => setTimeout(() => r('gec'), 3500))]) : Promise.resolve(false);
  const [, , , g] = await Promise.all([yazi, kitap, bek, gecerli]);
  okur = new Okuyucu($('#tuval'), { sayfa: sayfaDegisti, dokun: panelDegis });
  sesHazirla();
  if (g === 'gec') H.oturumGecerli().then(ok => { if (!ok) girisEkrani('Oturumun kapandı. Yeniden giriş yap.'); });
  g ? anaEkran() : girisEkrani();
  guncelleBak();
}

// ---- giriş ----
const MESAJ = { yanlis: 'Kullanıcı adı ya da şifre yanlış.', ag: 'GitHub’a ulaşılamadı. İnternet bağlantını kontrol edip yeniden dene.',
  gistyok: 'Kullanıcı listesi bulunamadı. Gist’te kullanicilar.txt dosyasını oluşturman gerekiyor.' };
async function girisEkrani(not) { if (acikKitap) await kitapKapat(); $('#hata').textContent = not || ''; $('#sifre').value = ''; goster('giris'); }
$('#giris').addEventListener('submit', async e => {
  e.preventDefault(); const d = $('#girisDugme'), ad = $('#kullanici').value, s = $('#sifre').value;
  if (!ad.trim() || !s) { $('#hata').textContent = 'Kullanıcı adını ve şifreni yaz.'; return; }
  d.disabled = true; d.textContent = 'Kontrol ediliyor'; $('#hata').textContent = '';
  try { await H.girisYap(ad, s); document.activeElement?.blur(); titre(15); anaEkran(); }
  catch (h) { $('#hata').textContent = MESAJ[h.message] || MESAJ.ag; titre(40); $('#giris').animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-9px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(-4px)' }, { transform: 'none' }], 320); }
  d.disabled = false; d.textContent = 'Giriş yap';
});
$('#goz').addEventListener('click', () => { const s = $('#sifre'), a = s.type === 'password'; s.type = a ? 'text' : 'password'; $('#goz').textContent = a ? 'Gizle' : 'Göster'; });

// ---- arama ----
function anaEkran() { goster('ana'); girdi.value = ''; listele(); }
let zaman;
girdi.addEventListener('input', () => { clearTimeout(zaman); zaman = setTimeout(listele, 120); });
$('#araForm').addEventListener('submit', e => { e.preventDefault(); girdi.blur(); });
$('#temizle').addEventListener('click', () => { girdi.value = ''; listele(); girdi.focus(); });

function komut(q) {
  const k = q.toLocaleLowerCase('tr').trim();
  if (k === 'çıkış' || k === 'çıkış yap') return ['Oturumu kapat', () => { H.cikis(); girdi.blur(); girisEkrani(); }];
  if (k === 'sürüm' || k === 'güncelleme') return [`Sürüm ${H.SURUM}. Güncellemeleri denetle`, async e => { e.textContent = 'Denetleniyor'; e.textContent = (await guncelleBak()) ? 'Yeni sürüm bulundu' : 'Yeni sürüm bulunamadı'; }];
}
function listele() {
  const q = girdi.value, kap = $('#sonuc'); document.body.classList.toggle('dolu', !!q.trim()); $('#temizle').hidden = !q;
  if (!q.trim()) { kap.replaceChildren(); $('#duzeltme').textContent = ''; return; }
  const km = komut(q);
  if (km) { const d = el('button', 'komut', km[0]); d.onclick = () => km[1](d); $('#duzeltme').textContent = ''; kap.replaceChildren(d); return; }
  const { sonuc, duzeltme } = arama.ara(q);
  $('#duzeltme').textContent = duzeltme ? `“${duzeltme.join(' ')}” için sonuçlar gösteriliyor` : '';
  const eski = new Map([...kap.children].filter(x => x.dataset.id).map(x => [x.dataset.id, x])), once = new Map([...eski].map(([i, e]) => [i, e.getBoundingClientRect().top]));
  const yeni = sonuc.map((r, i) => satir(r, q, eski.get(r.kitap.id), i));
  if (!yeni.length) { const b = el('p', 'yok', 'Buna benzeyen bir talimname ya da cümle bulunamadı. Daha kısa yaz ya da başka bir kelime dene.'); kap.replaceChildren(b); return; }
  kap.replaceChildren(...yeni);
  yeni.forEach((e, i) => { const y = once.get(e.dataset.id);
    if (y === undefined) e.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 40, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    else { const f = y - e.getBoundingClientRect().top; if (Math.abs(f) > 1) e.animate([{ transform: `translateY(${f}px)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' }); } });
}
function alinti(y, sinif) {
  const s = el('span', sinif), oy = []; if (!y.bastan) s.append('… '); // art arda gelen işaretli kelimeler tek parça
  for (const [w, m] of y.alinti) { const o = oy[oy.length - 1]; if (o && o[1] === m) o[0] += ' ' + w; else oy.push([w, m]); }
  for (const [w, m] of oy) s.append(m ? el('mark', '', w) : w, ' ');
  if (!y.sona) s.append('…'); return s;
}
function satir(r, q, e, i) {
  const k = r.kitap, y = r.yerler[0], icerik = !r.ad && y;
  if (!e) {
    e = el('div', 'kitap'); e.dataset.id = k.id; const ac = el('button', 'ac'), c = el('canvas', 'kapak'), t = kapak(k); c.width = t.width >> 1; c.height = t.height >> 1;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(t, 0, 0, c.width, c.height); ac.append(c, el('span', 'bilgi')); e.append(ac, el('div', 'gecisler'));
  }
  e.classList.toggle('ilk', i === 0);
  const b = e.querySelector('.bilgi'); b.replaceChildren(el('span', 'ad', k.ad));
  if (icerik) b.append(alinti(y, 'alinti'), el('span', 'yer', `Sayfa ${y.si + 1}` + (r.yerler.length > 1 ? `, toplam ${r.yerler.length} sayfada geçiyor` : '')));
  else b.append(el('span', 'yer', `${k.kod}, ${k.sayfa} sayfa`));
  e.querySelector('.ac').onclick = () => kitapAc(r, e, q, icerik ? y : null);
  // En iyi sonuçta, cümlenin geçtiği diğer yerler de tek dokunuşla açılır
  const diger = i === 0 ? r.yerler.slice(icerik ? 1 : 0, icerik ? 4 : 3) : [];
  e.querySelector('.gecisler').replaceChildren(...diger.map(z => { const d = el('button', 'gecis'); d.append(el('span', 'no', `s. ${z.si + 1}`), alinti(z, 'kisa')); d.onclick = () => kitapAc(r, e, q, z); return d; }));
  return e;
}

// ---- kitap ----
let kaynak, gezi = null;
async function kitapAc(r, e, q, yer) {
  if (acikKitap || okur.mesgul) return; const c = e.querySelector('.kapak'), rect = c.getBoundingClientRect(); girdi.blur();
  acikKitap = r.kitap; kaynak = c; const icerik = !!yer;
  gezi = icerik ? { q: q.trim(), liste: [...r.yerler].sort((a, b) => a.si - b.si), i: 0 } : null;
  if (gezi) gezi.i = gezi.liste.indexOf(yer);
  document.body.classList.add('okuyor'); $('#okurAd').textContent = r.kitap.ad;
  $('#kaydir').max = r.kitap.sayfa; $('#kaydir').disabled = r.kitap.sayfa < 2; $('#gezi').hidden = !gezi; geziYaz();
  $('#tuval').hidden = false; c.style.visibility = 'hidden'; okur.k = r.kitap;
  if (gezi) okur.isaretle(gezi.liste);
  await okur.ac(r.kitap, gezi ? gezi.liste[gezi.i].si : 0, rect);
  document.body.classList.add('panel'); clearTimeout(panelZaman); panelZaman = setTimeout(() => document.body.classList.remove('panel'), 2600);
}
async function kitapKapat() {
  if (!acikKitap || okur.mesgul) return; document.body.classList.remove('panel', 'okuyor');
  await okur.kapat(kaynak.isConnected ? kaynak.getBoundingClientRect() : { left: innerWidth / 2 - 45, top: innerHeight, width: 90, height: 127 });
  kaynak.style.visibility = ''; $('#tuval').hidden = true; acikKitap = null; gezi = null;
}
let panelZaman;
function panelDegis() { clearTimeout(panelZaman); document.body.classList.toggle('panel'); }
function sayfaDegisti(s) { $('#kaydir').value = s + 1; sayfaYaz(s + 1); if (gezi) { const i = gezi.liste.findIndex(y => y.si === s); if (i >= 0) gezi.i = i; geziYaz(); } }
const sayfaYaz = n => { $('#sayfaNo').textContent = `${n} / ${acikKitap?.sayfa || 1}`; const m = acikKitap?.sayfa || 1; $('#kaydir').style.setProperty('--o', m > 1 ? (n - 1) / (m - 1) : 1); };
$('#kaydir').addEventListener('input', e => { clearTimeout(panelZaman); sayfaYaz(+e.target.value); });
$('#kaydir').addEventListener('change', e => okur.git(e.target.value - 1));
$('#geri').addEventListener('click', kitapKapat);
function geziYaz() { if (!gezi) return; $('#geziYazi').textContent = `${gezi.i + 1} / ${gezi.liste.length} eşleşme`; $('#onceki').disabled = gezi.i <= 0; $('#sonraki').disabled = gezi.i >= gezi.liste.length - 1; }
const gez = y => { clearTimeout(panelZaman); if (!gezi || okur.mesgul) return; const i = gezi.i + y; if (!gezi.liste[i]) return; gezi.i = i; geziYaz(); okur.git(gezi.liste[i].si); };
$('#onceki').addEventListener('click', () => gez(-1)); $('#sonraki').addEventListener('click', () => gez(1));
addEventListener('keydown', e => { if (!acikKitap) return; if (e.key === 'ArrowRight') okur.cevir(1); if (e.key === 'ArrowLeft') okur.cevir(-1); if (e.key === 'Escape') kitapKapat(); });

// ---- güncelleme ----
let bekleyen;
async function guncelleBak() {
  const g = await H.guncellemeVar(); if (!g) return false; bekleyen = g;
  $('#gSurum').textContent = `Sürüm ${g.surum} hazır`; $('#gNot').textContent = g.not || 'Yeni sürümü indirip kurabilirsin.'; $('#gDugme').textContent = `Güncelle (${(g.boyut / 1048576).toFixed(0)} MB)`; $('#gDugme').disabled = false;
  $('#guncelleme').classList.add('acik'); return true;
}
$('#gSonra').addEventListener('click', () => $('#guncelleme').classList.remove('acik'));
$('#gDugme').addEventListener('click', () => { if (!window.Yerel) { location.href = bekleyen.url; return; } $('#gDugme').disabled = true; $('#gDugme').textContent = 'İndiriliyor'; window.Yerel.guncelle(bekleyen.url); });
// Android tarafının çağırdığı işlevler
window.indirme = y => { $('#gDugme').textContent = `İndiriliyor %${y}`; $('#gDugme').style.setProperty('--i', y + '%'); };
window.indirmeBitti = h => { $('#gDugme').disabled = false; $('#gDugme').style.setProperty('--i', '0%'); $('#gDugme').textContent = h ? 'Yeniden dene' : 'Kur'; if (h) $('#gNot').textContent = h; };
window.kenar = (u, a) => { kok.style.setProperty('--ust', u + 'px'); kok.style.setProperty('--alt', a + 'px'); };
window.geriBas = () => { if ($('#guncelleme').classList.contains('acik')) { $('#guncelleme').classList.remove('acik'); return true; } if (acikKitap) { kitapKapat(); return true; } if (document.body.dataset.ekran === 'ana' && girdi.value) { girdi.value = ''; girdi.blur(); listele(); return true; } return false; };
window.__uyg = { get okur() { return okur; }, kitapAc, get arama() { return arama; } };
basla();
